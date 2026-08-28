'use client';

import { useEffect, useState } from 'react';
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { db, ensureFirebaseAuth } from '@/lib/firebase';
import {
  Phone,
  Video as VideoIcon,
  PhoneMissed,
  PhoneOutgoing,
  PhoneIncoming,
} from 'lucide-react';

interface CallHistoryProps {
  coupleId: string;
  myUserId: string;
}

interface CallEntry {
  id: string;
  mode: 'audio' | 'video';
  callerId: string;
  durationSec: number;
  status: 'completed' | 'missed';
  createdAt: Date | null;
}

function formatDuration(secs: number) {
  if (secs <= 0) return '—';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}j ${m}m`;
  if (m > 0) return `${m}m ${s}d`;
  return `${s} detik`;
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

export function CallHistory({ coupleId, myUserId }: CallHistoryProps) {
  const [entries, setEntries] = useState<CallEntry[]>([]);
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
        limit(100)
      );

      unsub = onSnapshot(
        q,
        (snap) => {
          const rows: CallEntry[] = snap.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt as Timestamp | null;
            return {
              id: d.id,
              mode: data.mode === 'audio' ? 'audio' : 'video',
              callerId: (data.callerId as string) ?? '',
              durationSec: (data.durationSec as number) ?? 0,
              status: data.status === 'missed' ? 'missed' : 'completed',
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

  if (loading) {
    return (
      <div className="text-center py-10 text-sm text-gray-400">Memuat riwayat…</div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="text-center py-10">
        <Phone size={28} className="text-gray-300 mx-auto mb-2" />
        <p className="text-sm text-gray-500">Belum ada riwayat panggilan.</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-gray-100">
      {entries.map((e) => {
        const outgoing = e.callerId === myUserId;
        const missed = e.status === 'missed';
        const ModeIcon = e.mode === 'video' ? VideoIcon : Phone;
        return (
          <li key={e.id} className="flex items-center gap-3 py-3">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                missed ? 'bg-red-50 text-red-500' : 'bg-indigo-50 text-indigo-600'
              }`}
            >
              <ModeIcon size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                {missed ? (
                  <>
                    <PhoneMissed size={13} className="text-red-500" />
                    {e.mode === 'video' ? 'Panggilan video' : 'Panggilan suara'} tak terjawab
                  </>
                ) : outgoing ? (
                  <>
                    <PhoneOutgoing size={13} className="text-emerald-500" />
                    {e.mode === 'video' ? 'Panggilan video' : 'Panggilan suara'} keluar
                  </>
                ) : (
                  <>
                    <PhoneIncoming size={13} className="text-emerald-500" />
                    {e.mode === 'video' ? 'Panggilan video' : 'Panggilan suara'} masuk
                  </>
                )}
              </p>
              <p className="text-xs text-gray-400">{formatWhen(e.createdAt)}</p>
            </div>
            <span className="text-xs font-medium text-gray-500 shrink-0">
              {missed ? 'Tak terjawab' : formatDuration(e.durationSec)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
