// Watch Party ("Nonton Bersama") shared types, payload contracts and helpers.
//
// The synchronised playback state lives in a single Firestore document per
// couple:  couples/{coupleId}/watchParty/session
//
// We deliberately reuse Firestore (the same realtime backbone already used for
// presence, chat and WebRTC signaling) as the state-sync transport. The brief
// allows a WebSocket / DataChannel primary with a Socket-style fallback; in
// this codebase Firestore *is* the realtime fallback and requires zero extra
// infrastructure, so it's the pragmatic choice. The engine below is written
// against a transport-agnostic payload, so swapping to a raw RTCDataChannel
// later only means changing where `publish()` / `subscribe()` send bytes.

/** Which embed/video backend renders the film. */
export type WatchProvider = 'vidsrc' | 'superembed' | 'html5';

/** Who is allowed to drive playback for everyone. */
export type ControlMode = 'host' | 'everyone';

/** The set of synchronised actions exchanged between peers. */
export type WatchAction =
  | 'PLAY'
  | 'PAUSE'
  | 'SEEK'
  | 'CHANGE_MOVIE'
  | 'CHANGE_PROVIDER'
  | 'CHANGE_CONTROL_MODE'
  | 'HEARTBEAT' // periodic keep-alive so late joiners / drifted peers resync
  | 'CLOSE';

/** Minimal movie metadata carried in the synced state (from TMDB). */
export interface WatchMovie {
  tmdbId: number;
  imdbId: string | null;
  title: string;
  year: string | null;
  posterPath: string | null; // TMDB relative path, e.g. "/abc.jpg"
  backdropPath: string | null;
  overview?: string | null;
}

/**
 * The full synchronised session document. This is exactly the JSON shape stored
 * in Firestore and broadcast to every participant.
 *
 * Time model: `currentTime` is the playhead (seconds) captured at
 * `anchorEpochMs` (client wall clock of the sender). Receivers project the
 * expected playhead as:
 *     expected = currentTime + (isPlaying ? (Date.now() - anchorEpochMs)/1000 : 0)
 * and only hard-seek when |local - expected| exceeds SYNC_TOLERANCE_SEC.
 */
export interface WatchPartyState {
  active: boolean;
  movie: WatchMovie | null;
  provider: WatchProvider;
  /** Direct media URL for the html5 provider (mp4/hls). Ignored for embeds. */
  videoUrl: string | null;

  isPlaying: boolean;
  currentTime: number;
  playbackRate: number;

  controlMode: ControlMode;
  hostId: string;

  /** Diagnostics / echo-suppression: who emitted the last change and why. */
  lastAction: WatchAction;
  lastActionBy: string;
  /** Sender wall-clock (ms since epoch) used for latency-compensated seeking. */
  anchorEpochMs: number;
}

/**
 * The event payload broadcast for a single action. In the Firestore transport
 * we simply merge the relevant fields onto the session doc; this interface
 * documents the logical wire format (and is what a DataChannel build would
 * JSON.stringify).
 */
export interface WatchEventPayload {
  action: WatchAction;
  timestamp: number; // playhead position in seconds ("currentTime")
  senderId: string;
  anchorEpochMs: number;
  movie?: WatchMovie | null;
  provider?: WatchProvider;
  videoUrl?: string | null;
  controlMode?: ControlMode;
  playbackRate?: number;
}

/**
 * Per-participant subtitle selection. This is intentionally NOT part of the
 * synced session — each viewer picks their own language independently without
 * affecting anyone else (persisted to localStorage per movie).
 */
export interface SubtitleTrack {
  id: string;
  /** ISO 639 language code (e.g. "id", "en", "es"). */
  languageCode: string;
  /** Human label, e.g. "Indonesia", "English". */
  label: string;
  /** Source URL of the subtitle file (may be .srt or .vtt). */
  url: string;
  format: 'srt' | 'vtt' | string;
  hearingImpaired?: boolean;
  encoding?: string | null;
}

// Max acceptable drift before we hard-seek a receiver back into sync (seconds).
export const SYNC_TOLERANCE_SEC = 0.5;

// How often the controller re-broadcasts its authoritative playhead so late
// joiners and drifted clients converge even without explicit user actions.
export const HEARTBEAT_INTERVAL_MS = 4000;

/** Fixed Firestore doc id for the couple's single watch-party session. */
export const WATCH_SESSION_ID = 'session';

/** TMDB image CDN helpers (public base, safe to expose). */
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p';
export function tmdbPoster(path: string | null, size: 'w185' | 'w342' | 'w500' = 'w342'): string | null {
  return path ? `${TMDB_IMG_BASE}/${size}${path}` : null;
}
export function tmdbBackdrop(path: string | null, size: 'w780' | 'w1280' | 'original' = 'w1280'): string | null {
  return path ? `${TMDB_IMG_BASE}/${size}${path}` : null;
}

/**
 * Build the embed URL for an iframe-based provider.
 *
 * VidSrc and SuperEmbed accept a TMDB id (VidSrc also an IMDb id). Some VidSrc
 * mirrors accept a `sub_url` param to preload an external subtitle track — we
 * pass the (already VTT) subtitle URL through when the viewer has one selected.
 * NOTE: third-party embeds run in a cross-origin iframe, so we cannot read
 * their playhead for per-second sync — only the *movie selection* and
 * *subtitle passthrough* are synchronised for embeds. Use the `html5` provider
 * for true frame-accurate PLAY/PAUSE/SEEK sync + injected <track>s.
 */
export function buildEmbedUrl(
  provider: WatchProvider,
  movie: WatchMovie,
  subUrl?: string | null
): string {
  const id = movie.imdbId || String(movie.tmdbId);
  switch (provider) {
    case 'vidsrc': {
      const base = `https://vidsrc.sbs/embed/movie/${id}`;
      return subUrl ? `${base}?sub_url=${encodeURIComponent(subUrl)}` : base;
    }
    case 'superembed': {
      // SuperEmbed multi-server player keyed by TMDB id.
      return `https://multiembed.mov/?video_id=${movie.tmdbId}&tmdb=1`;
    }
    default:
      return '';
  }
}

/** Default/empty session used before anyone starts a party. */
export function emptyWatchState(hostId: string): WatchPartyState {
  return {
    active: false,
    movie: null,
    provider: 'vidsrc',
    videoUrl: null,
    isPlaying: false,
    currentTime: 0,
    playbackRate: 1,
    controlMode: 'everyone',
    hostId,
    lastAction: 'CLOSE',
    lastActionBy: hostId,
    anchorEpochMs: Date.now(),
  };
}

/**
 * Project the authoritative playhead of a session onto the current wall clock,
 * compensating for the latency since the anchor was captured.
 */
export function projectedPlayhead(state: WatchPartyState, now = Date.now()): number {
  if (!state.isPlaying) return state.currentTime;
  const elapsed = Math.max(0, (now - state.anchorEpochMs) / 1000) * (state.playbackRate || 1);
  return state.currentTime + elapsed;
}

/** Whether `userId` is allowed to drive playback under the current control mode. */
export function canControl(state: WatchPartyState, userId: string): boolean {
  return state.controlMode === 'everyone' || state.hostId === userId;
}
