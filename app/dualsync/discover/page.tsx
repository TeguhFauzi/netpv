'use client';

// Discovery home: trending movies + trending TV shows in horizontal rows,
// with a shortcut into the search screen. Reuses the DualSync auth/layout shell
// (this route lives under /dualsync so it inherits the existing session guard
// and navigation without any refactor).

import Link from 'next/link';
import { Clapperboard, Film, Tv, Search, RefreshCw } from 'lucide-react';
import { useTrending } from '@/lib/useDiscover';
import { PosterRow } from './components/PosterRow';

export default function DiscoverHomePage() {
  const { movies, tv, loading, error, reload } = useTrending();

  return (
    <main className="max-w-4xl mx-auto py-6 sm:px-4 space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 sm:px-0">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
          <Clapperboard size={20} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-gray-900 tracking-tight">
            Jelajah Film & TV
          </h1>
          <p className="text-xs text-gray-500">Tren minggu ini dari TMDb</p>
        </div>
        <Link
          href="/dualsync/discover/search"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
        >
          <Search size={16} />
          <span className="hidden sm:inline">Cari</span>
        </Link>
      </div>

      {error && (
        <div className="mx-4 sm:mx-0 rounded-xl bg-red-50 border border-red-100 px-4 py-3 flex items-center justify-between gap-3">
          <p className="text-sm text-red-600">{error}</p>
          <button
            type="button"
            onClick={reload}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:text-red-800"
          >
            <RefreshCw size={14} />
            Coba lagi
          </button>
        </div>
      )}

      <PosterRow
        title="Film Trending"
        icon={<Film size={16} className="text-indigo-600" />}
        items={movies}
        loading={loading}
      />

      <PosterRow
        title="Serial TV Trending"
        icon={<Tv size={16} className="text-indigo-600" />}
        items={tv}
        loading={loading}
      />
    </main>
  );
}
