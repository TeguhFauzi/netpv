import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

// Server-side TMDB proxy. Keeps the API key off the client and gives us a
// single place to shape the responses the Watch Party UI needs.
//
// Required env (server-side only — NO NEXT_PUBLIC_ prefix):
//   TMDB_API_KEY=<v3 api key>           (classic key), OR
//   TMDB_ACCESS_TOKEN=<v4 bearer token> (read access token)
//
// Endpoints (query param `action`):
//   GET ?action=popular&page=1
//   GET ?action=search&query=...&page=1
//   GET ?action=detail&id=<tmdbId>      -> includes external_ids (imdb_id)

const TMDB_BASE = 'https://api.themoviedb.org/3';

function tmdbHeaders(): HeadersInit | undefined {
  const token = process.env.TMDB_ACCESS_TOKEN;
  return token ? { Authorization: `Bearer ${token}`, accept: 'application/json' } : undefined;
}

function withKey(url: URL): URL {
  const key = process.env.TMDB_API_KEY;
  if (key && !process.env.TMDB_ACCESS_TOKEN) url.searchParams.set('api_key', key);
  return url;
}

async function tmdbFetch(path: string, params: Record<string, string> = {}) {
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set('language', params.language || 'en-US');
  url.searchParams.set('include_adult', 'false');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  withKey(url);

  const res = await fetch(url.toString(), {
    headers: tmdbHeaders(),
    // Popular list can be cached briefly; search/detail are cheap enough.
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    throw new Error(`TMDB ${res.status}`);
  }
  return res.json();
}

interface TmdbMovieRaw {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview?: string;
  vote_average?: number;
}

function mapMovie(m: TmdbMovieRaw) {
  return {
    tmdbId: m.id,
    title: m.title || m.name || 'Untitled',
    year: m.release_date ? m.release_date.slice(0, 4) : null,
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
  const action = searchParams.get('action') || 'popular';
  const language = searchParams.get('language') || 'en-US';
  const page = searchParams.get('page') || '1';

  try {
    if (action === 'search') {
      const query = searchParams.get('query')?.trim();
      if (!query) return NextResponse.json({ results: [], page: 1, totalPages: 0 });
      const data = await tmdbFetch('/search/movie', { query, page, language });
      return NextResponse.json({
        results: (data.results as TmdbMovieRaw[]).map(mapMovie),
        page: data.page,
        totalPages: data.total_pages,
      });
    }

    if (action === 'detail') {
      const id = searchParams.get('id');
      if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
      const data = await tmdbFetch(`/movie/${id}`, {
        append_to_response: 'external_ids',
        language,
      });
      return NextResponse.json({
        ...mapMovie(data),
        imdbId: data.external_ids?.imdb_id ?? data.imdb_id ?? null,
        runtime: data.runtime ?? null,
        genres: (data.genres ?? []).map((g: { name: string }) => g.name),
      });
    }

    // Default: popular / now playing.
    const endpoint = action === 'now_playing' ? '/movie/now_playing' : '/movie/popular';
    const data = await tmdbFetch(endpoint, { page, language });
    return NextResponse.json({
      results: (data.results as TmdbMovieRaw[]).map(mapMovie),
      page: data.page,
      totalPages: data.total_pages,
    });
  } catch (err) {
    console.error('TMDB proxy error:', err);
    return NextResponse.json({ error: 'Gagal mengambil data TMDB.' }, { status: 502 });
  }
}
