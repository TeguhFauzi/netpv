import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

// Subtitle service proxy for the Watch Party.
//
// Two responsibilities:
//   1. action=list  -> return the available subtitle languages for a movie,
//      keyed by TMDB / IMDb id, using the free Wyzie Subs API (no key needed).
//      SubDL is used as a secondary source when a SUBDL_API_KEY is present.
//   2. action=vtt   -> fetch a chosen subtitle file and, if it is SRT, convert
//      it to WebVTT so it can be injected as an HTML5 <track>. This also
//      sidesteps CORS (the raw subtitle hosts rarely send CORS headers, so the
//      browser can't fetch them directly for a <track>).
//
// Wyzie Subs: https://sub.wyzie.io/search?id={tmdbId|imdbId}
// Docs: https://docs.wyzie.io/subs/intro
//
// NOTE: As of Wyzie v8+, an API key is REQUIRED for all requests (previously
// keyless). Grab a FREE key (1,000 req/day, Gmail verification) at
// https://store.wyzie.io/redeem and put it in .env.local as:
//   WYZIE_API_KEY=...   (server-side only — never expose to the client)
// Without a key the endpoint returns 401; we then degrade gracefully to an
// empty subtitle list so the player still works (subtitles simply optional).

const WYZIE_BASE = 'https://sub.wyzie.io';

interface WyzieSub {
  id?: string | number;
  url: string;
  format?: string;
  encoding?: string;
  display?: string; // human language name
  language: string; // ISO code
  isHearingImpaired?: boolean;
  media?: string;
}

/** Thrown when Wyzie rejects the request for auth reasons (missing/invalid key). */
class WyzieAuthError extends Error {}

/** Thrown when Wyzie is temporarily unavailable (5xx / timeout) after retries. */
class WyzieUnavailableError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchWyzie(
  params: Record<string, string>,
  retries = 2
): Promise<WyzieSub[]> {
  const url = new URL(`${WYZIE_BASE}/search`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const key = process.env.WYZIE_API_KEY;
  if (key) url.searchParams.set('key', key);

  let lastStatus = 0;
  for (let attempt = 0; attempt <= retries; attempt++) {
    let res: Response;
    try {
      res = await fetch(url.toString(), {
        headers: { accept: 'application/json' },
        // Abort a hung upstream so we don't block the request indefinitely.
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 300 },
      });
    } catch {
      // Network error / timeout — treat like a transient 5xx and retry.
      lastStatus = 599;
      if (attempt < retries) await sleep(400 * (attempt + 1));
      continue;
    }

    if (res.status === 401 || res.status === 403) {
      throw new WyzieAuthError(`Wyzie ${res.status}`);
    }

    // 5xx (incl. 503) and 429 are transient — back off and retry.
    if (res.status >= 500 || res.status === 429) {
      lastStatus = res.status;
      if (attempt < retries) {
        await sleep(400 * (attempt + 1));
        continue;
      }
      throw new WyzieUnavailableError(`Wyzie ${res.status}`);
    }

    if (!res.ok) throw new Error(`Wyzie ${res.status}`);

    const data = await res.json();
    return Array.isArray(data) ? (data as WyzieSub[]) : [];
  }

  throw new WyzieUnavailableError(`Wyzie ${lastStatus || 'timeout'}`);
}

/**
 * Convert SubRip (SRT) text to WebVTT. Handles comma decimal separators,
 * trims cue numbers and prepends the required "WEBVTT" header. If the input
 * already looks like VTT it's returned unchanged.
 */
function srtToVtt(input: string): string {
  const text = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (/^WEBVTT/.test(text)) return text;

  const blocks = text.split(/\n\n+/);
  const cues: string[] = [];

  for (const block of blocks) {
    const lines = block.split('\n');
    // Drop a leading numeric cue index if present.
    if (lines.length && /^\d+$/.test(lines[0].trim())) lines.shift();
    if (!lines.length) continue;

    // Timing line: 00:00:01,000 --> 00:00:04,000  =>  use '.' for ms.
    const timing = lines[0].replace(
      /(\d{2}:\d{2}:\d{2}),(\d{3})/g,
      '$1.$2'
    );
    if (!timing.includes('-->')) continue;

    cues.push([timing, ...lines.slice(1)].join('\n'));
  }

  return `WEBVTT\n\n${cues.join('\n\n')}\n`;
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const action = searchParams.get('action') || 'list';

  // --- action=vtt : fetch + normalise a single subtitle file --------------
  if (action === 'vtt') {
    const src = searchParams.get('url');
    if (!src) return NextResponse.json({ error: 'url required' }, { status: 400 });
    try {
      const res = await fetch(src, { redirect: 'follow' });
      if (!res.ok) throw new Error(`sub ${res.status}`);
      const raw = await res.text();
      const vtt = srtToVtt(raw);
      return new NextResponse(vtt, {
        status: 200,
        headers: {
          'Content-Type': 'text/vtt; charset=utf-8',
          // Allow the <track> element (same-origin fetch already, but be safe).
          'Cache-Control': 'public, max-age=3600',
        },
      });
    } catch (err) {
      console.error('Subtitle VTT error:', err);
      return NextResponse.json({ error: 'Gagal memuat subtitle.' }, { status: 502 });
    }
  }

  // --- action=list : available languages for a movie ----------------------
  const tmdbId = searchParams.get('tmdb_id');
  const imdbId = searchParams.get('imdb_id');
  if (!tmdbId && !imdbId) {
    return NextResponse.json({ error: 'tmdb_id or imdb_id required' }, { status: 400 });
  }

  try {
    // Wyzie accepts a single `id` param for BOTH IMDb (tt...) and TMDB ids.
    const params: Record<string, string> = { format: 'srt' };
    if (imdbId) params.id = imdbId;
    else if (tmdbId) params.id = tmdbId;

    const subs = await fetchWyzie(params);

    const tracks = subs
      .filter((s) => s.url && s.language)
      .map((s, i) => ({
        id: String(s.id ?? `${s.language}-${i}`),
        languageCode: s.language,
        label: s.display || s.language.toUpperCase(),
        url: s.url,
        format: (s.format || 'srt').toLowerCase(),
        hearingImpaired: !!s.isHearingImpaired,
        encoding: s.encoding ?? null,
      }));

    // De-duplicate: keep the first track per language for a clean dropdown,
    // but expose the total count so the UI can hint at more variants.
    const seen = new Set<string>();
    const unique = tracks.filter((t) => {
      const key = `${t.languageCode}-${t.hearingImpaired ? 'hi' : ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return NextResponse.json({ tracks: unique, total: tracks.length });
  } catch (err) {
    // Missing/invalid API key -> degrade gracefully (subtitles are optional),
    // and don't spam the console with a stack trace on every request.
    if (err instanceof WyzieAuthError) {
      console.warn(
        'Wyzie subtitle API key missing/invalid (set WYZIE_API_KEY). Returning empty list.'
      );
      return NextResponse.json({
        tracks: [],
        total: 0,
        error: 'Subtitle tidak tersedia (API key Wyzie belum diset).',
      });
    }
    // Upstream temporarily down (503/429/timeout) — not our bug. Degrade to an
    // empty list without a noisy stack trace; the player stays usable.
    if (err instanceof WyzieUnavailableError) {
      console.warn(`Wyzie subtitle service unavailable (${err.message}). Returning empty list.`);
      return NextResponse.json({
        tracks: [],
        total: 0,
        error: 'Layanan subtitle sedang tidak tersedia. Coba lagi nanti.',
      });
    }
    console.error('Subtitle list error:', err);
    return NextResponse.json({ tracks: [], total: 0, error: 'Gagal memuat daftar subtitle.' });
  }
}
