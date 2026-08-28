'use client';

// Subtitle language selector dropdown. Fully independent per viewer — the
// selection only injects a <track> into THIS client's player and never touches
// the synced session. Responsive: a compact pill that opens an overlay list.

import { useEffect, useRef, useState } from 'react';
import { Captions, Check, ChevronDown, Loader2 } from 'lucide-react';
import type { SubtitleTrack } from '@/lib/watchParty';

interface SubtitleSelectorProps {
  tracks: SubtitleTrack[];
  loading: boolean;
  activeCode: string | null;
  onSelect: (track: SubtitleTrack | null) => void;
  /** Compact (icon only until opened) for tight player toolbars. */
  compact?: boolean;
}

export function SubtitleSelector({
  tracks,
  loading,
  activeCode,
  onSelect,
  compact = false,
}: SubtitleSelectorProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const active = tracks.find((t) => t.languageCode === activeCode) ?? null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 rounded-full text-xs font-semibold transition-colors ${
          activeCode
            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
            : 'bg-white/15 text-white hover:bg-white/25'
        } px-3 py-2`}
        aria-label="Pilih subtitle"
        title="Subtitle"
      >
        <Captions size={16} />
        {!compact && (
          <>
            <span className="max-w-[8rem] truncate">
              {active ? active.label : 'Subtitle'}
            </span>
            <ChevronDown size={14} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
          </>
        )}
      </button>

      {open && (
        <div className="absolute bottom-full mb-2 right-0 w-60 max-h-72 overflow-y-auto rounded-2xl bg-gray-900 border border-white/15 shadow-2xl py-1 z-10">
          <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-white/40 flex items-center justify-between">
            <span>Bahasa Subtitle</span>
            {loading && <Loader2 size={12} className="animate-spin" />}
          </div>

          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setOpen(false);
            }}
            className="w-full flex items-center justify-between px-3 py-2 text-sm text-white/80 hover:bg-white/10 transition-colors"
          >
            <span>Nonaktif</span>
            {!activeCode && <Check size={16} className="text-indigo-400" />}
          </button>

          {tracks.length === 0 && !loading && (
            <p className="px-3 py-3 text-xs text-white/40">
              Tidak ada subtitle tersedia.
            </p>
          )}

          {tracks.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onSelect(t);
                setOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-sm text-white/80 hover:bg-white/10 transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="truncate">{t.label}</span>
                {t.hearingImpaired && (
                  <span className="text-[9px] font-bold bg-white/10 px-1 py-0.5 rounded shrink-0">
                    HI
                  </span>
                )}
              </span>
              {activeCode === t.languageCode && (
                <Check size={16} className="text-indigo-400 shrink-0" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
