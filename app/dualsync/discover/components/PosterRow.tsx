'use client';

// A titled horizontal-scrolling row of poster cards (trending movies / TV).

import { PosterCard } from './PosterCard';
import type { DiscoverItem } from '@/lib/discover';

interface PosterRowProps {
  title: string;
  icon?: React.ReactNode;
  items: DiscoverItem[];
  loading?: boolean;
}

export function PosterRow({ title, icon, items, loading }: PosterRowProps) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 px-4 sm:px-0">
        {icon}
        <h2 className="text-sm font-bold text-gray-900 tracking-wide">{title}</h2>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2 px-4 sm:px-0 snap-x scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {loading &&
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="shrink-0 w-[128px] aspect-[2/3] rounded-xl bg-gray-200 animate-pulse"
              style={{ height: 192 }}
            />
          ))}

        {!loading &&
          items.map((item) => (
            <div key={`${item.mediaType}-${item.id}`} className="snap-start">
              <PosterCard item={item} width={128} />
            </div>
          ))}

        {!loading && items.length === 0 && (
          <p className="text-sm text-gray-400 py-8">Tidak ada data.</p>
        )}
      </div>
    </section>
  );
}
