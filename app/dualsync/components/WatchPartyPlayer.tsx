'use client';

// Watch Party player surface ("Nonton Bersama").
//
// Responsibilities:
//  - Render the shared film as the PRIMARY canvas (16:9, responsive) — either
//    a third-party iframe embed (VidSrc / SuperEmbed) or a native HTML5 <video>.
//  - Drive + follow synchronised PLAY / PAUSE / SEEK via the useWatchParty
//    engine, with 0.5s latency-tolerant drift correction (HTML5 provider only:
//    cross-origin iframes don't expose their playhead).
//  - Let each viewer independently pick a subtitle language (injected as a
//    <track> for HTML5, or passed through as ?sub_url= for embeds).
//  - Host controls: switch movie, provider and Host-Only vs Everyone control.
//
// The WebRTC video call keeps running underneath (rendered by VideoCall); this
// component is the theater "stage" and the call participants shrink to a
// floating strip which the parent layout positions.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Film,
  X,
  Users,
  Lock,
  Loader2,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import {
  WatchPartyState,
  WatchMovie,
  WatchProvider,
  buildEmbedUrl,
  projectedPlayhead,
  SYNC_TOLERANCE_SEC,
  HEARTBEAT_INTERVAL_MS,
  tmdbBackdrop,
} from '@/lib/watchParty';
import type { WatchPartyApi } from '@/lib/useWatchParty';
import {
  fetchSubtitleTracks,
  injectSubtitleTrack,
  toVttProxyUrl,
  rememberSubLang,
  recallSubLang,
} from '@/lib/subtitleService';
import type { SubtitleTrack } from '@/lib/watchParty';
import { MovieSelectorModal } from './MovieSelectorModal';
import { SubtitleSelector } from './SubtitleSelector';
import { ResponsivePlayer } from './ResponsivePlayer';
import { Html5VideoPlayer } from './Html5VideoPlayer';

interface WatchPartyPlayerProps {
  party: WatchPartyApi;
  onClose: () => void;
}

function fmt(t: number): string {
  if (!isFinite(t) || t < 0) t = 0;
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = Math.floor(t % 60);
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function WatchPartyPlayer({ party, onClose }: WatchPartyPlayerProps) {
  const { state, isHost, canIControl } = party;
  const videoRef = useRef<HTMLVideoElement>(null);

  const [showPicker, setShowPicker] = useState(false);
  const [subTracks, setSubTracks] = useState<SubtitleTrack[]>([]);
  const [subLoading, setSubLoading] = useState(false);
  const [activeSubCode, setActiveSubCode] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [displayTime, setDisplayTime] = useState(0);

  // Suppress the echo: when we programmatically drive the <video> from an
  // incoming synced state we must not immediately re-broadcast that as a new
  // user action. This flag is raised around programmatic play/pause/seek.
  const applyingRemoteRef = useRef(false);

  const movie = state?.movie ?? null;
  const provider: WatchProvider = state?.provider ?? 'vidsrc';
  const isHtml5 = provider === 'html5';

  // ---- Subtitle: fetch available languages when the movie changes ---------
  useEffect(() => {
    if (!movie) return;
    let cancelled = false;
    setSubLoading(true);
    setSubTracks([]);
    fetchSubtitleTracks({ tmdbId: movie.tmdbId, imdbId: movie.imdbId })
      .then((tracks) => {
        if (cancelled) return;
        setSubTracks(tracks);
        // Restore this viewer's remembered language for the movie (independent).
        const remembered = recallSubLang(movie.tmdbId);
        if (remembered && tracks.some((t) => t.languageCode === remembered)) {
          setActiveSubCode(remembered);
        } else {
          setActiveSubCode(null);
        }
      })
      .finally(() => !cancelled && setSubLoading(false));
    return () => {
      cancelled = true;
    };
  }, [movie]);

  // ---- Subtitle: inject the chosen track into the HTML5 <video> -----------
  const applySubtitle = useCallback(
    (code: string | null) => {
      setActiveSubCode(code);
      if (movie) rememberSubLang(movie.tmdbId, code);
      if (isHtml5 && videoRef.current) {
        const track = subTracks.find((t) => t.languageCode === code) ?? null;
        injectSubtitleTrack(videoRef.current, track);
      }
    },
    [isHtml5, subTracks, movie]
  );

  // Re-inject when tracks arrive (HTML5 only) and a language is already active.
  useEffect(() => {
    if (isHtml5 && videoRef.current && activeSubCode) {
      const track = subTracks.find((t) => t.languageCode === activeSubCode) ?? null;
      injectSubtitleTrack(videoRef.current, track);
    }
  }, [isHtml5, subTracks, activeSubCode]);

  // ======================================================================
  //  HTML5 SYNC ENGINE  (only meaningful when provider === 'html5')
  // ======================================================================

  // Apply incoming synced state to the local <video>: latency-compensated seek
  // + play/pause. Guarded so we don't rebroadcast our own programmatic changes.
  useEffect(() => {
    if (!isHtml5 || !state) return;
    const video = videoRef.current;
    if (!video) return;

    const expected = projectedPlayhead(state);
    const drift = Math.abs(video.currentTime - expected);

    applyingRemoteRef.current = true;

    // Correct drift beyond tolerance (0.5s) with a hard seek.
    if (drift > SYNC_TOLERANCE_SEC && isFinite(expected)) {
      try {
        video.currentTime = expected;
      } catch {
        /* seeking may throw before metadata is ready */
      }
    }

    if (state.isPlaying && video.paused) {
      const p = video.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else if (!state.isPlaying && !video.paused) {
      video.pause();
    }

    if (state.playbackRate && video.playbackRate !== state.playbackRate) {
      video.playbackRate = state.playbackRate;
    }

    // Release the guard after the events settle.
    const id = setTimeout(() => {
      applyingRemoteRef.current = false;
    }, 250);
    return () => clearTimeout(id);
  }, [isHtml5, state]);

  // Local <video> event handlers -> broadcast (respecting control permission).
  const onVideoPlay = useCallback(() => {
    if (applyingRemoteRef.current || !canIControl) return;
    party.emitPlay(videoRef.current?.currentTime ?? 0);
  }, [canIControl, party]);

  const onVideoPause = useCallback(() => {
    if (applyingRemoteRef.current || !canIControl) return;
    party.emitPause(videoRef.current?.currentTime ?? 0);
  }, [canIControl, party]);

  const onVideoSeeked = useCallback(() => {
    if (applyingRemoteRef.current || !canIControl) return;
    party.emitSeek(videoRef.current?.currentTime ?? 0);
  }, [canIControl, party]);

  // Track duration + current time for the UI scrubber.
  const onLoadedMeta = useCallback(() => {
    setDuration(videoRef.current?.duration ?? 0);
  }, []);
  const onTimeUpdate = useCallback(() => {
    setDisplayTime(videoRef.current?.currentTime ?? 0);
  }, []);

  // Controller heartbeat: re-broadcast the authoritative playhead so late
  // joiners / drifted peers converge (HTML5 provider only).
  useEffect(() => {
    if (!isHtml5 || !canIControl) return;
    const id = setInterval(() => {
      const video = videoRef.current;
      if (!video) return;
      party.emitHeartbeat(video.currentTime, !video.paused);
    }, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(id);
  }, [isHtml5, canIControl, party]);

  // ---- UI actions ---------------------------------------------------------
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || !canIControl) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }, [canIControl]);

  const seekBy = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video || !canIControl) return;
      video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta));
    },
    [canIControl]
  );

  const onScrub = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const video = videoRef.current;
      if (!video || !canIControl) return;
      video.currentTime = Number(e.target.value);
    },
    [canIControl]
  );

  const handleSelectMovie = useCallback(
    (m: WatchMovie, p: WatchProvider) => {
      if (state?.active) party.changeMovie(m, p);
      else party.startParty(m, p);
    },
    [party, state?.active]
  );

  // Embed URL (pass through selected subtitle as ?sub_url= where supported).
  const activeTrack = subTracks.find((t) => t.languageCode === activeSubCode) ?? null;
  const embedSubUrl = activeTrack ? toVttProxyUrl(activeTrack) : null;
  const embedUrl = movie && !isHtml5 ? buildEmbedUrl(provider, movie, embedSubUrl) : '';

  return (
    <div className="flex flex-col w-full h-full bg-black">
      {/* ===== Top bar: title + host controls ===== */}
      <div className="flex items-center gap-2 px-3 py-2 bg-gray-950/95 border-b border-white/10 shrink-0">
        <Film size={16} className="text-indigo-400 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-white truncate">
            {movie ? movie.title : 'Nonton Bersama'}
            {movie?.year && <span className="text-white/40 font-normal"> · {movie.year}</span>}
          </p>
          {state && (
            <p className="text-[11px] text-white/40 flex items-center gap-1.5">
              {state.controlMode === 'host' ? (
                <><Lock size={10} /> Hanya host</>
              ) : (
                <><Users size={10} /> Semua bisa kontrol</>
              )}
              {!isHtml5 && <span>· Embed ({provider})</span>}
            </p>
          )}
        </div>

        {canIControl && (
          <button
            type="button"
            onClick={() => setShowPicker(true)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
          >
            {movie ? 'Ganti Film' : 'Pilih Film'}
          </button>
        )}

        {/* Host-only: toggle control mode */}
        {isHost && (
          <button
            type="button"
            onClick={() =>
              party.setControlMode(state?.controlMode === 'host' ? 'everyone' : 'host')
            }
            className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            title={state?.controlMode === 'host' ? 'Izinkan semua kontrol' : 'Batasi ke host'}
            aria-label="Ubah mode kontrol"
          >
            {state?.controlMode === 'host' ? <Users size={16} /> : <Lock size={16} />}
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 text-white hover:bg-red-600 transition-colors"
          aria-label="Tutup nonton bersama"
        >
          <X size={16} />
        </button>
      </div>

      {/* ===== PRIMARY CANVAS: responsive 16:9 stage ===== */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        {!movie ? (
          <div className="flex flex-col items-center gap-4 text-white/60 p-6 text-center">
            <Film size={48} className="text-white/20" />
            <p className="text-sm font-semibold">Belum ada film dipilih</p>
            {canIControl && (
              <button
                type="button"
                onClick={() => setShowPicker(true)}
                className="px-5 py-2.5 rounded-full text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
              >
                Pilih Film
              </button>
            )}
          </div>
        ) : (
          <ResponsivePlayer
            src={!isHtml5 ? embedUrl : undefined}
            title={movie.title}
            backdrop={
              movie.backdropPath ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={tmdbBackdrop(movie.backdropPath, 'w780') ?? ''}
                  alt=""
                  aria-hidden
                  className="w-full h-full object-cover blur-2xl opacity-30 scale-110"
                />
              ) : null
            }
          >
            {isHtml5 ? (
              <Html5VideoPlayer
                ref={videoRef}
                src={state?.videoUrl ?? undefined}
                controls={false}
                playsInline
                crossOrigin="anonymous"
                onPlay={onVideoPlay}
                onPause={onVideoPause}
                onSeeked={onVideoSeeked}
                onLoadedMetadata={onLoadedMeta}
                onTimeUpdate={onTimeUpdate}
              />
            ) : undefined}
          </ResponsivePlayer>
        )}
      </div>

      {/* ===== Controls bar (film controls, separate from call controls) ===== */}
      {movie && (
        <div className="shrink-0 bg-gray-950/95 border-t border-white/10 px-3 py-2.5">
          {isHtml5 ? (
            <div className="flex flex-col gap-2">
              {/* Scrubber */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] tabular-nums text-white/60 w-10 text-right">
                  {fmt(displayTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={displayTime}
                  onChange={onScrub}
                  disabled={!canIControl}
                  className="flex-1 accent-indigo-500 disabled:opacity-50 cursor-pointer"
                  aria-label="Posisi film"
                />
                <span className="text-[11px] tabular-nums text-white/60 w-10">
                  {fmt(duration)}
                </span>
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => seekBy(-10)}
                  disabled={!canIControl}
                  className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors disabled:opacity-40"
                  aria-label="Mundur 10 detik"
                >
                  <RotateCcw size={18} />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={!canIControl}
                  className="p-3 rounded-full bg-indigo-600 text-white hover:bg-indigo-700 transition-colors disabled:opacity-40"
                  aria-label={state?.isPlaying ? 'Jeda' : 'Putar'}
                >
                  {state?.isPlaying ? <Pause size={22} /> : <Play size={22} />}
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(10)}
                  disabled={!canIControl}
                  className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors disabled:opacity-40"
                  aria-label="Maju 10 detik"
                >
                  <RotateCw size={18} />
                </button>

                <div className="ml-auto">
                  <SubtitleSelector
                    tracks={subTracks}
                    loading={subLoading}
                    activeCode={activeSubCode}
                    onSelect={(t) => applySubtitle(t?.languageCode ?? null)}
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Embed provider: no frame-accurate control, but subtitle passthrough
               + a note that playback is controlled inside the player. */
            <div className="flex items-center gap-2">
              <p className="text-[11px] text-white/40 flex items-center gap-1.5 flex-1 min-w-0">
                <Loader2 size={12} className="hidden" />
                Kontrol putar/jeda ada di dalam pemutar embed. Subtitle diteruskan
                lewat sumber.
              </p>
              <SubtitleSelector
                tracks={subTracks}
                loading={subLoading}
                activeCode={activeSubCode}
                onSelect={(t) => applySubtitle(t?.languageCode ?? null)}
              />
            </div>
          )}
        </div>
      )}

      <MovieSelectorModal
        open={showPicker}
        onClose={() => setShowPicker(false)}
        onSelect={handleSelectMovie}
        defaultProvider={provider === 'html5' ? 'vidsrc' : provider}
      />
    </div>
  );
}
