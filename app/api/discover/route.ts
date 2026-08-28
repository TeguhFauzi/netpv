import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

// Server-side TMDB proxy for the Movie/TV *discovery* feature.
//
// Kept separate from /api/dualsync/tmdb (which is movie-only and shaped for the
// Watch Party player) so we don't disturb that flow. Reuses the same env keys:
//
//   TMDB_ACCESS_TOKEN=<v4 bearer token>  (preferred), OR
//   TMDB_API_KEY=<v3 api key>
//
// Endpoints (query param `action`):
//   GET ?action=trending                 -> { movies:[...], tv:[...] }
//   GET ?action=search&query=...&page=1  -> { results:[...] } (multi)
//   GET ?action=detail&type=movie|tv&id= -> full detail (+ seasons for tv)

const TMDB_BASE = 'https://api.themoviedb.org/3';

function tmdbHeaders(): HeadersInit | undefined {
  const token = process.env.TMDB_ACCESS_TOKEN;
  return token ? { Authorization: `Bearer ${token}`, accept: 'application/json' } : undefined;
}

function withKey(url: URL): void {
  const key = process.env.TMDB_API_KEY;
  if (key && !process.env.TMDB_ACCESS_TOKEN) url.searchParams.set('api_key', key);
}

/** Per-attempt request timeout (ms). Fails fast instead of hanging on the OS TCP default. */
const TMDB_TIMEOUT_MS = Number(process.env.TMDB_TIMEOUT_MS) || 8000;
/** Total attempts (1 initial + retries) for transient network errors. */
const TMDB_MAX_ATTEMPTS = 3;

/** Raised when TMDB is unreachable (timeout / connection error) after all retries. */
class TmdbUnavailableError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'TmdbUnavailableError';
  }
}

/** True for transient network-level failures (not HTTP status errors) worth retrying. */
function isTransient(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'TimeoutError') return true;
  const code =
    (err as { cause?: { code?: string } })?.cause?.code ??
    (err as { code?: string })?.code;
  return (
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'ECONNREFUSED' ||
    code === 'EAI_AGAIN' ||
    code === 'ENOTFOUND' ||
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    code === 'UND_ERR_HEADERS_TIMEOUT'
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function tmdbFetch(path: string, params: Record<string, string> = {}) {
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set('language', params.language || 'en-US');
  url.searchParams.set('include_adult', 'false');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  withKey(url);

  let lastErr: unknown;
  for (let attempt = 1; attempt <= TMDB_MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url.toString(), {
        headers: tmdbHeaders(),
        // Abort the request if TMDB doesn't respond in time so the route
        // returns quickly instead of hanging until the OS TCP timeout.
        signal: AbortSignal.timeout(TMDB_TIMEOUT_MS),
        next: { revalidate: 60 },
      });
      if (!res.ok) throw new Error(`TMDB ${res.status}`);
      return res.json();
    } catch (err) {
      lastErr = err;
      // Only retry transient network errors; surface HTTP/status errors immediately.
      if (!isTransient(err) || attempt === TMDB_MAX_ATTEMPTS) break;
      await sleep(300 * 2 ** (attempt - 1)); // 300ms, 600ms backoff
    }
  }

  if (isTransient(lastErr)) {
    throw new TmdbUnavailableError(
      `TMDB unreachable after ${TMDB_MAX_ATTEMPTS} attempts`,
      lastErr
    );
  }
  throw lastErr;
}

interface TmdbRaw {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview?: string;
  vote_average?: number;
}

type MediaType = 'movie' | 'tv';

function mapItem(m: TmdbRaw, forcedType?: MediaType) {
  const mediaType: MediaType =
    forcedType ?? (m.media_type === 'tv' ? 'tv' : 'movie');
  const date = mediaType === 'tv' ? m.first_air_date : m.release_date;
  return {
    id: m.id,
    mediaType,
    title: m.title || m.name || 'Untitled',
    year: date ? date.slice(0, 4) : null,
    posterPath: m.poster_path,
    backdropPath: m.backdrop_path,
    overview: m.overview ?? null,
    rating: typeof m.vote_average === 'number' ? Math.round(m.vote_average * 10) / 10 : null,
  };
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!process.env.TMDB_API_KEY && !process.env.TMDB_ACCESS_TOKEN) {
    return NextResponse.json(
      { error: 'TMDB belum dikonfigurasi. Set TMDB_API_KEY atau TMDB_ACCESS_TOKEN.' },
      { status: 500 }
    );
  }

  const { searchParams } = request.nextUrl;
  const action = searchParams.get('action') || 'trending';
  const language = searchParams.get('language') || 'en-US';
  const page = searchParams.get('page') || '1';

  try {
    if (action === 'trending') {
      const [movies, tv] = await Promise.all([
        tmdbFetch('/trending/movie/week', { language }),
        tmdbFetch('/trending/tv/week', { language }),
      ]);
      return NextResponse.json({
        movies: (movies.results as TmdbRaw[]).map((m) => mapItem(m, 'movie')),
        tv: (tv.results as TmdbRaw[]).map((m) => mapItem(m, 'tv')),
      });
    }

    if (action === 'search') {
      const query = searchParams.get('query')?.trim();
      if (!query) return NextResponse.json({ results: [], page: 1, totalPages: 0 });
      const data = await tmdbFetch('/search/multi', { query, page, language });
      const results = (data.results as TmdbRaw[])
        .filter((m) => m.media_type === 'movie' || m.media_type === 'tv')
        .map((m) => mapItem(m));
      return NextResponse.json({
        results,
        page: data.page,
        totalPages: data.total_pages,
      });
    }

    if (action === 'detail') {
      const id = searchParams.get('id');
      const type = (searchParams.get('type') as MediaType) || 'movie';
      if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

      const data = await tmdbFetch(`/${type}/${id}`, {
        append_to_response: 'external_ids',
        language,
      });

      const base = mapItem(data, type);
      const detail = {
        ...base,
        genres: (data.genres ?? []).map((g: { name: string }) => g.name),
        tagline: data.tagline || null,
        imdbId: data.external_ids?.imdb_id ?? data.imdb_id ?? null,
        runtime: type === 'movie' ? data.runtime ?? null : null,
        numberOfSeasons: type === 'tv' ? data.number_of_seasons ?? null : null,
        seasons:
          type === 'tv'
            ? (data.seasons ?? [])
                .filter((s: { season_number: number }) => s.season_number > 0)
                .map((s: { season_number: number; name: string; episode_count: number }) => ({
                  seasonNumber: s.season_number,
                  name: s.name,
                  episodeCount: s.episode_count,
                }))
            : undefined,
      };
      return NextResponse.json(detail);
    }

    if (action === 'season') {
      const id = searchParams.get('id');
      const seasonNumber = searchParams.get('season');
      if (!id || !seasonNumber) {
        return NextResponse.json({ error: 'id and season required' }, { status: 400 });
      }
      const data = await tmdbFetch(`/tv/${id}/season/${seasonNumber}`, { language });
      const episodes = (data.episodes ?? []).map(
        (e: {
          episode_number: number;
          name: string;
          overview: string;
          still_path: string | null;
          air_date: string | null;
        }) => ({
          episodeNumber: e.episode_number,
          name: e.name,
          overview: e.overview || null,
          stillPath: e.still_path,
          airDate: e.air_date,
        })
      );
      return NextResponse.json({ episodes });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('Discover TMDB proxy error:', err);
    return NextResponse.json({ error: 'Gagal mengambil data TMDB.' }, { status: 502 });
  }
}
