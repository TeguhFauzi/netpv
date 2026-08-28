// Shared helpers + types for the standalone Movie/TV discovery feature.
//
// This deliberately reuses the existing TMDB image helpers from lib/watchParty
// so we don't duplicate the CDN base, and adds the small amount of extra shape
// (TV support, trending, VidSrc TV embeds) that the discovery UI needs.

import { tmdbPoster, tmdbBackdrop } from '@/lib/watchParty';

export { tmdbPoster, tmdbBackdrop };

export type MediaType = 'movie' | 'tv';

/** A single card in a list (trending / search results). */
export interface DiscoverItem {
  id: number;
  mediaType: MediaType;
  title: string;
  year: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string | null;
  rating: number | null;
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number;
}

export interface EpisodeSummary {
  episodeNumber: number;
  name: string;
  overview: string | null;
  stillPath: string | null;
  airDate: string | null;
}

/** Full detail payload for the detail screen. */
export interface DiscoverDetail extends DiscoverItem {
  genres: string[];
  runtime: number | null; // movies
  tagline: string | null;
  imdbId: string | null;
  /** TV only */
  seasons?: SeasonSummary[];
  numberOfSeasons?: number | null;
}

/**
 * Build a VidSrc embed URL.
 *
 * Follows the URL scheme requested in the brief (vidsrc.me):
 *   movie: https://vidsrc.me/embed/movie/{tmdb_id}
 *   tv:    https://vidsrc.me/embed/tv?tmdb={tmdb_id}&season={s}&episode={e}
 *
 * The base domain is overridable via NEXT_PUBLIC_VIDSRC_BASE in case a mirror
 * needs to be used.
 */
export function vidsrcEmbedUrl(
  mediaType: MediaType,
  tmdbId: number,
  season?: number,
  episode?: number
): string {
  const base = process.env.NEXT_PUBLIC_VIDSRC_BASE || 'https://vidsrc.me';
  if (mediaType === 'tv') {
    const s = season ?? 1;
    const e = episode ?? 1;
    return `${base}/embed/tv?tmdb=${tmdbId}&season=${s}&episode=${e}`;
  }
  return `${base}/embed/movie/${tmdbId}`;
}

/** Human label for a media type. */
export function mediaTypeLabel(t: MediaType): string {
  return t === 'tv' ? 'Serial TV' : 'Film';
}
