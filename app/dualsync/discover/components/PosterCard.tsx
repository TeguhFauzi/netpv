'use client';

// A single poster tile used across trending rows and search results.

import Link from 'next/link';
import { Film, Star, Tv } from 'lucide-react';
import { tmdbPoster, type DiscoverItem } from '@/lib/discover';

interface PosterCardProps {
  item: DiscoverItem;
  /** Fixed width for horizontal rows; omit to let a grid control the size. */
  width?: number;
}

export function PosterCard({ item, width }: PosterCardProps) {
  const poster = tmdbPoster(item.posterPath, 'w342');
  const href = `/dualsync/discover/${item.mediaType}/${item.id}`;

  return (
    <Link
      href={href}
      className="group block shrink-0"
      style={width ? { width } : undefined}
    >
      <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-gray-800 border border-white/10 group-hover:border-indigo-400 transition-colors">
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
            {item.mediaType === 'tv' ? <Tv size={28} /> : <Film size={28} />}
          </div>
        )}

        {item.rating ? (
          <span className="absolute top-1.5 right-1.5 flex items-center gap-0.5 text-[10px] font-bold bg-black/70 text-white px-1.5 py-0.5 rounded-full">
            <Star size={10} className="text-amber-400 fill-amber-400" />
            {item.rating}
          </span>
        ) : null}

        <span className="absolute top-1.5 left-1.5 flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide bg-black/70 text-white/90 px-1.5 py-0.5 rounded-full">
          {item.mediaType === 'tv' ? <Tv size={9} /> : <Film size={9} />}
          {item.mediaType === 'tv' ? 'TV' : 'Film'}
        </span>
      </div>

      <p className="mt-1.5 text-xs font-semibold text-gray-900 line-clamp-2 leading-tight">
        {item.title}
      </p>
      {item.year && <p className="text-[11px] text-gray-400">{item.year}</p>}
    </Link>
  );
}
