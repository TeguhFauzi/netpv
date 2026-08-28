'use client';

// Search screen: debounced multi-search (movies + TV) rendered in a responsive
// poster grid.

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, Loader2, SearchX } from 'lucide-react';
import { useSearch } from '@/lib/useDiscover';
import { PosterCard } from '../components/PosterCard';

export default function DiscoverSearchPage() {
  const [query, setQuery] = useState('');
  const { results, loading, error } = useSearch(query);
  const trimmed = query.trim();

  return (
    <main className="max-w-4xl mx-auto py-6 sm:px-4">
      {/* Header + search input */}
      <div className="px-4 sm:px-0 space-y-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dualsync/discover"
            className="p-2 -ml-2 rounded-full text-gray-500 hover:bg-gray-100 transition-colors"
            aria-label="Kembali"
          >
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-lg font-bold text-gray-900 tracking-tight">
            Cari Film & TV
          </h1>
        </div>

        <div className="relative">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik judul film atau serial…"
            autoFocus
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-900 placeholder-gray-400 focus:border-indigo-400"
          />
          {loading && (
            <Loader2
              size={18}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-indigo-500 animate-spin"
            />
          )}
        </div>
      </div>

      {/* Results */}
      <div className="mt-6 px-4 sm:px-0">
        {error && <p className="text-sm text-red-600 py-8 text-center">{error}</p>}

        {!error && trimmed && !loading && results.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-16 text-gray-400">
            <SearchX size={40} />
            <p className="text-sm font-semibold">
              Tidak ada hasil untuk &ldquo;{trimmed}&rdquo;
            </p>
          </div>
        )}

        {!trimmed && (
          <p className="text-sm text-gray-400 text-center py-16">
            Mulai ketik untuk mencari.
          </p>
        )}

        {results.length > 0 && (
          <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 gap-3 sm:gap-4">
            {results.map((item) => (
              <PosterCard key={`${item.mediaType}-${item.id}`} item={item} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
