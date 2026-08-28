'use client';

// Subtitle Injector Service.
//
// Fetches the list of available subtitle languages for a movie (via our
// /api/dualsync/subtitles proxy) and dynamically injects the chosen language
// into an HTML5 <video> as a <track kind="subtitles">. All remote subtitle
// files are routed through the proxy which converts SRT -> VTT and serves them
// same-origin (so the browser accepts them for the <track src>, avoiding CORS).
//
// Each viewer uses this independently, so one participant can watch with
// Indonesian subs while another uses English — the choice never touches the
// synced session state.

import type { SubtitleTrack } from '@/lib/watchParty';

/** Fetch the available subtitle tracks for a movie by TMDB / IMDb id. */
export async function fetchSubtitleTracks(opts: {
  tmdbId?: number | null;
  imdbId?: string | null;
}): Promise<SubtitleTrack[]> {
  const params = new URLSearchParams({ action: 'list' });
  if (opts.imdbId) params.set('imdb_id', opts.imdbId);
  else if (opts.tmdbId) params.set('tmdb_id', String(opts.tmdbId));
  else return [];

  const res = await fetch(`/api/dualsync/subtitles?${params.toString()}`);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.tracks as SubtitleTrack[]) ?? [];
}

/**
 * Build a same-origin VTT URL for a chosen subtitle. The proxy fetches the
 * remote file, converts SRT->VTT if needed and streams it back as text/vtt.
 */
export function toVttProxyUrl(track: SubtitleTrack): string {
  const params = new URLSearchParams({ action: 'vtt', url: track.url });
  return `/api/dualsync/subtitles?${params.toString()}`;
}

/**
 * Inject (or replace) a subtitle track on an HTML5 <video> element.
 *
 * Strategy: we manage a single "watch-party-sub" <track> element. Selecting a
 * language swaps its `src`; selecting null removes it. We set mode via the
 * TextTrack API because the `default` attribute only applies on first load.
 *
 * @returns a cleanup function that removes the injected track.
 */
export function injectSubtitleTrack(
  video: HTMLVideoElement,
  track: SubtitleTrack | null
): void {
  const MARK = 'data-watch-party-sub';

  // Remove any track we previously injected.
  const existing = video.querySelector(`track[${MARK}]`);
  if (existing) existing.remove();

  // Turn off any native tracks so only ours shows.
  for (let i = 0; i < video.textTracks.length; i++) {
    video.textTracks[i].mode = 'disabled';
  }

  if (!track) return;

  const el = document.createElement('track');
  el.kind = 'subtitles';
  el.label = track.label;
  el.srclang = track.languageCode;
  el.src = toVttProxyUrl(track);
  el.setAttribute(MARK, 'true');
  el.default = true;
  video.appendChild(el);

  // The TextTrack becomes available asynchronously once the cue file loads.
  const enable = () => {
    for (let i = 0; i < video.textTracks.length; i++) {
      const tt = video.textTracks[i];
      if (tt.language === track.languageCode || tt.label === track.label) {
        tt.mode = 'showing';
      }
    }
  };
  el.addEventListener('load', enable);
  // Some browsers populate textTracks before the 'load' fires.
  setTimeout(enable, 300);
}

/**
 * Persist / recall a viewer's preferred subtitle language per movie so their
 * choice sticks across reloads without affecting the shared session.
 */
const PREF_KEY = 'watchparty:sublang';
export function rememberSubLang(tmdbId: number, code: string | null): void {
  try {
    const map = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    if (code) map[tmdbId] = code;
    else delete map[tmdbId];
    localStorage.setItem(PREF_KEY, JSON.stringify(map));
  } catch {
    /* ignore quota / privacy mode */
  }
}
export function recallSubLang(tmdbId: number): string | null {
  try {
    const map = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    return map[tmdbId] ?? null;
  } catch {
    return null;
  }
}
