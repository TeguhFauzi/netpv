'use client';

// Movie selector modal: search TMDB + browse popular titles, then load the
// chosen film into the shared Watch Party player. Fully responsive (grid of
// posters on desktop, comfortable touch targets on mobile).

import { useCallback, useEffect, useRef, useState } from 'react';
import { Search, X, Loader2, Film, Star } from 'lucide-react';
import { tmdbPoster, WatchMovie, WatchProvider } from '@/lib/watchParty';

interface TmdbListItem {
  tmdbId: number;
  title: string;
  year: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string | null;
  rating: number | null;
}

interface MovieSelectorModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (movie: WatchMovie, provider: WatchProvider) => void;
  defaultProvider?: WatchProvider;
}

const PROVIDERS: { id: WatchProvider; label: string }[] = [
  { id: 'vidsrc', label: 'VidSrc' },
  { id: 'superembed', label: 'SuperEmbed' },
];

export function MovieSelectorModal({
  open,
  onClose,
  onSelect,
  defaultProvider = 'vidsrc',
}: MovieSelectorModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TmdbListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<WatchProvider>(defaultProvider);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams(
        q.trim()
          ? { action: 'search', query: q.trim() }
          : { action: 'popular' }
      );
      const res = await fetch(`/api/dualsync/tmdb?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat film');
      setResults(data.results ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat film');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load popular list when opened.
  useEffect(() => {
    if (open) load('');
  }, [open, load]);

  // Debounced search-as-you-type.
  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => load(query), 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, open, load]);

  // Resolve full detail (imdb id) before handing the movie to the player.
  const pick = useCallback(
    async (item: TmdbListItem) => {
      setLoadingId(item.tmdbId);
      try {
        const res = await fetch(`/api/dualsync/tmdb?action=detail&id=${item.tmdbId}`);
        const detail = await res.json();
        const movie: WatchMovie = {
          tmdbId: item.tmdbId,
          imdbId: res.ok ? detail.imdbId ?? null : null,
          title: item.title,
          year: item.year,
          posterPath: item.posterPath,
          backdropPath: item.backdropPath,
          overview: item.overview,
        };
        onSelect(movie, provider);
        onClose();
      } catch {
        // Fall back to TMDB-only id if detail lookup fails.
        onSelect(
          {
            tmdbId: item.tmdbId,
            imdbId: null,
            title: item.title,
            year: item.year,
            posterPath: item.posterPath,
            backdropPath: item.backdropPath,
            overview: item.overview,
          },
          provider
        );
        onClose();
      } finally {
        setLoadingId(null);
      }
    },
    [provider, onSelect, onClose]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center">
      <button
        type="button"
        aria-label="Tutup"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />
      <div className="relative w-full sm:max-w-3xl bg-gray-900 text-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-white/10 flex flex-col max-h-[92dvh] sm:max-h-[85dvh]">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-white/10">
          <Film size={20} className="text-indigo-400 shrink-0" />
          <h2 className="text-base font-bold flex-1">Pilih Film</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 transition-colors"
            aria-label="Tutup"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search + provider selector */}
        <div className="px-4 sm:px-6 py-3 space-y-3 border-b border-white/10">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul film…"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white placeholder-white/40 focus:border-indigo-400 focus:ring-0"
              autoFocus
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/50 font-semibold">Sumber:</span>
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProvider(p.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  provider === p.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Results grid */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {error && (
            <p className="text-sm text-red-300 text-center py-8">{error}</p>
          )}
          {loading && (
            <div className="flex items-center justify-center py-12 text-white/60">
              <Loader2 className="animate-spin" size={28} />
            </div>
          )}
          {!loading && !error && results.length === 0 && (
            <p className="text-sm text-white/50 text-center py-12">
              Tidak ada film ditemukan.
            </p>
          )}
          {!loading && results.length > 0 && (
            <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 gap-3">
              {results.map((item) => {
                const poster = tmdbPoster(item.posterPath, 'w342');
                return (
                  <button
                    key={item.tmdbId}
                    type="button"
                    onClick={() => pick(item)}
                    disabled={loadingId !== null}
                    className="group relative text-left rounded-xl overflow-hidden bg-white/5 border border-white/10 hover:border-indigo-400 transition-colors disabled:opacity-60"
                  >
                    <div className="aspect-[2/3] bg-gray-800 relative">
                      {poster ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={poster}
                          alt={item.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/30">
                          <Film size={28} />
                        </div>
                      )}
                      {loadingId === item.tmdbId && (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                          <Loader2 className="animate-spin" size={22} />
                        </div>
                      )}
                      {item.rating ? (
                        <span className="absolute top-1.5 right-1.5 flex items-center gap-0.5 text-[10px] font-bold bg-black/60 px-1.5 py-0.5 rounded-full">
                          <Star size={10} className="text-amber-400 fill-amber-400" />
                          {item.rating}
                        </span>
                      ) : null}
                    </div>
                    <div className="p-2">
                      <p className="text-xs font-semibold line-clamp-2 leading-tight">
                        {item.title}
                      </p>
                      {item.year && (
                        <p className="text-[10px] text-white/40 mt-0.5">{item.year}</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
