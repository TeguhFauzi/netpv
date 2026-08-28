'use client';

// Detail screen for a movie or TV show.
//   /dualsync/discover/[type]/[id]   (type = 'movie' | 'tv')
//
// Shows backdrop, poster, title, rating, year, genres and synopsis, plus a
// prominent "Watch Now" action. For TV shows the user picks a season +
// episode before watching.

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Play,
  Star,
  Clock,
  Calendar,
  Loader2,
  Film,
  Tv,
  ExternalLink,
} from 'lucide-react';
import { useDetail, useSeason } from '@/lib/useDiscover';
import {
  tmdbPoster,
  tmdbBackdrop,
  mediaTypeLabel,
  vidsrcEmbedUrl,
  type MediaType,
} from '@/lib/discover';

export default function DetailPage() {
  const params = useParams<{ type: string; id: string }>();
  const router = useRouter();
  const type: MediaType = params.type === 'tv' ? 'tv' : 'movie';
  const id = params.id;

  const { detail, loading, error } = useDetail(type, id);

  // TV: season + episode selection.
  const [season, setSeason] = useState<number>(1);
  const [episode, setEpisode] = useState<number>(1);
  const { episodes, loading: epLoading } = useSeason(id, type === 'tv' ? season : null);

  const backdrop = detail ? tmdbBackdrop(detail.backdropPath, 'w1280') : null;
  const poster = detail ? tmdbPoster(detail.posterPath, 'w342') : null;

  // VidSrc blocks being embedded inside a sandboxed iframe, so instead of an
  // in-app player we open its embed URL directly in a new browser tab. This is
  // free (no backend/hosting) and avoids the "can't be embedded" error.
  const watchUrl = useMemo(
    () =>
      vidsrcEmbedUrl(
        type,
        Number(id),
        type === 'tv' ? season : undefined,
        type === 'tv' ? episode : undefined
      ),
    [type, id, season, episode]
  );

  const goWatch = () => {
    if (typeof window !== 'undefined') {
      window.open(watchUrl, '_blank', 'noopener,noreferrer');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-indigo-500">
        <Loader2 size={32} className="animate-spin" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-sm text-red-600">{error || 'Detail tidak ditemukan.'}</p>
        <Link
          href="/dualsync/discover"
          className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600"
        >
          <ArrowLeft size={16} /> Kembali
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto pb-16">
      {/* Backdrop header */}
      <div className="relative h-52 sm:h-72 w-full overflow-hidden bg-gray-900">
        {backdrop && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={backdrop}
            alt=""
            aria-hidden
            className="w-full h-full object-cover opacity-60"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/30 to-transparent" />
        <button
          type="button"
          onClick={() => router.back()}
          className="absolute top-4 left-4 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
          aria-label="Kembali"
        >
          <ArrowLeft size={20} />
        </button>
      </div>

      {/* Poster + meta */}
      <div className="px-4 -mt-24 relative flex gap-4">
        <div className="w-28 sm:w-36 shrink-0 aspect-[2/3] rounded-xl overflow-hidden bg-gray-800 border border-white/20 shadow-lg">
          {poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={poster} alt={detail.title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/30">
              {type === 'tv' ? <Tv size={28} /> : <Film size={28} />}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 pt-24 sm:pt-28">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
            {type === 'tv' ? <Tv size={10} /> : <Film size={10} />}
            {mediaTypeLabel(type)}
          </span>
          <h1 className="mt-1.5 text-xl font-bold text-gray-900 leading-tight">
            {detail.title}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
            {detail.rating ? (
              <span className="flex items-center gap-1">
                <Star size={12} className="text-amber-400 fill-amber-400" />
                {detail.rating}
              </span>
            ) : null}
            {detail.year && (
              <span className="flex items-center gap-1">
                <Calendar size={12} /> {detail.year}
              </span>
            )}
            {detail.runtime ? (
              <span className="flex items-center gap-1">
                <Clock size={12} /> {detail.runtime} mnt
              </span>
            ) : null}
            {detail.numberOfSeasons ? (
              <span>{detail.numberOfSeasons} musim</span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Genres */}
      {detail.genres.length > 0 && (
        <div className="px-4 mt-4 flex flex-wrap gap-2">
          {detail.genres.map((g) => (
            <span
              key={g}
              className="text-[11px] font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full"
            >
              {g}
            </span>
          ))}
        </div>
      )}

      {/* TV: season + episode pickers */}
      {type === 'tv' && detail.seasons && detail.seasons.length > 0 && (
        <div className="px-4 mt-6 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-gray-500">Musim</span>
              <select
                value={season}
                onChange={(e) => {
                  setSeason(Number(e.target.value));
                  setEpisode(1);
                }}
                className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"
              >
                {detail.seasons.map((s) => (
                  <option key={s.seasonNumber} value={s.seasonNumber}>
                    {s.name} ({s.episodeCount} ep)
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-gray-500">Episode</span>
              <select
                value={episode}
                onChange={(e) => setEpisode(Number(e.target.value))}
                disabled={epLoading}
                className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm disabled:opacity-60"
              >
                {epLoading && <option>Memuat…</option>}
                {!epLoading &&
                  episodes.map((ep) => (
                    <option key={ep.episodeNumber} value={ep.episodeNumber}>
                      {ep.episodeNumber}. {ep.name}
                    </option>
                  ))}
                {!epLoading && episodes.length === 0 && (
                  <option value={1}>Episode 1</option>
                )}
              </select>
            </label>
          </div>
        </div>
      )}

      {/* Watch Now — opens the VidSrc player in a new browser tab */}
      <div className="px-4 mt-6">
        <button
          type="button"
          onClick={goWatch}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-base font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-600/20"
        >
          <Play size={20} fill="currentColor" />
          Tonton Sekarang
          <ExternalLink size={16} className="opacity-80" />
        </button>
        <p className="mt-2 text-[11px] text-gray-400 text-center">
          Pemutar dibuka di tab baru (disediakan VidSrc, pihak ketiga).
        </p>
      </div>

      {/* Synopsis */}
      {detail.overview && (
        <div className="px-4 mt-6 space-y-2">
          <h2 className="text-sm font-bold text-gray-900">Sinopsis</h2>
          <p className="text-sm leading-relaxed text-gray-600">{detail.overview}</p>
        </div>
      )}
    </main>
  );
}
