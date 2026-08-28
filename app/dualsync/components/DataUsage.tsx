'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { db, ensureFirebaseAuth } from '@/lib/firebase';
import { Database, Phone, Video as VideoIcon, ArrowUpDown } from 'lucide-react';

interface DataUsageProps {
  coupleId: string;
}

interface UsageEntry {
  id: string;
  mode: 'audio' | 'video';
  durationSec: number;
  bytesUsed: number;
  createdAt: Date | null;
}

/** Human-readable data size (B / KB / MB / GB). */
function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function formatWhen(d: Date | null) {
  if (!d) return '';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const time = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Hari ini, ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `Kemarin, ${time}`;
  return (
    d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + `, ${time}`
  );
}

export function DataUsage({ coupleId }: DataUsageProps) {
  const [entries, setEntries] = useState<UsageEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      try {
        await ensureFirebaseAuth();
      } catch {
        setLoading(false);
        return;
      }
      if (cancelled) return;

      const q = query(
        collection(db, 'couples', coupleId, 'callHistory'),
        orderBy('createdAt', 'desc'),
        limit(200)
      );

      unsub = onSnapshot(
        q,
        (snap) => {
          const rows: UsageEntry[] = snap.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt as Timestamp | null;
            return {
              id: d.id,
              mode: data.mode === 'audio' ? 'audio' : 'video',
              durationSec: (data.durationSec as number) ?? 0,
              bytesUsed: (data.bytesUsed as number) ?? 0,
              createdAt: ts ? ts.toDate() : null,
            };
          });
          setEntries(rows);
          setLoading(false);
        },
        () => setLoading(false)
      );
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [coupleId]);

  const { total, videoTotal, audioTotal, callCount } = useMemo(() => {
    let total = 0;
    let videoTotal = 0;
    let audioTotal = 0;
    entries.forEach((e) => {
      total += e.bytesUsed;
      if (e.mode === 'video') videoTotal += e.bytesUsed;
      else audioTotal += e.bytesUsed;
    });
    return {
      total,
      videoTotal,
      audioTotal,
      callCount: entries.length,
    };
  }, [entries]);

  if (loading) {
    return (
      <div className="text-center py-10 text-sm text-gray-400">Menghitung kuota…</div>
    );
  }

  return (
    <div>
      {/* Total headline */}
      <div className="px-5 py-6 text-center border-b border-gray-100">
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-3">
          <Database size={26} className="text-indigo-600" />
        </div>
        <p className="text-3xl font-extrabold text-gray-900 tracking-tight">
          {formatBytes(total)}
        </p>
        <p className="text-xs text-gray-500 font-medium mt-1">
          Total paket terpakai dari {callCount} panggilan
        </p>
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-2 divide-x divide-gray-100 border-b border-gray-100">
        <div className="px-5 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
            <VideoIcon size={16} className="text-emerald-600" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900">{formatBytes(videoTotal)}</p>
            <p className="text-[11px] text-gray-400 font-medium">Video</p>
          </div>
        </div>
        <div className="px-5 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-sky-50 flex items-center justify-center shrink-0">
            <Phone size={16} className="text-sky-600" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900">{formatBytes(audioTotal)}</p>
            <p className="text-[11px] text-gray-400 font-medium">Suara</p>
          </div>
        </div>
      </div>

      {/* Per-call list */}
      {entries.length === 0 ? (
        <div className="text-center py-10">
          <ArrowUpDown size={26} className="text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Belum ada data pemakaian.</p>
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 px-4">
          {entries.map((e) => {
            const ModeIcon = e.mode === 'video' ? VideoIcon : Phone;
            return (
              <li key={e.id} className="flex items-center gap-3 py-3">
                <div className="w-10 h-10 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center shrink-0">
                  <ModeIcon size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900">
                    {e.mode === 'video' ? 'Panggilan video' : 'Panggilan suara'}
                  </p>
                  <p className="text-xs text-gray-400">{formatWhen(e.createdAt)}</p>
                </div>
                <span className="text-sm font-bold text-gray-700 shrink-0">
                  {e.bytesUsed > 0 ? formatBytes(e.bytesUsed) : '—'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
