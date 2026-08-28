'use client';

// Standalone "Nonton Bersama" (Watch Party) page.
//
// This is its OWN feature with its own sidebar route (/dualsync/watch) — it is
// intentionally NOT coupled to the WebRTC video call. Both participants of a
// couple open this page and share a synchronised film session backed by the
// couple's Firestore watch-party doc. Theater/cinema layout: the film is the
// primary 16:9 canvas, responsive across desktop & mobile using dvh units.

import { useState } from 'react';
import { Popcorn, Play, Users, Lock, Loader2 } from 'lucide-react';
import { useDualSync } from '../DualSyncContext';
import { useWatchParty } from '@/lib/useWatchParty';
import { WatchPartyPlayer } from '../components/WatchPartyPlayer';

export default function WatchPartyPage() {
  const data = useDualSync();
  const party = useWatchParty({ coupleId: data.coupleId, myUserId: data.myUserId });
  const [starting, setStarting] = useState(false);

  const { state } = party;
  const active = !!state?.active;

  const handleStart = async () => {
    setStarting(true);
    try {
      await party.openParty();
    } finally {
      setStarting(false);
    }
  };

  // ---- Active session: full theater layout ----
  if (active) {
    return (
      <div className="fixed inset-0 top-0 z-30 bg-black flex flex-col h-[100dvh]">
        <WatchPartyPlayer party={party} onClose={() => party.closeParty()} />
      </div>
    );
  }

  // ---- Idle: lobby / start screen ----
  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2 bg-gray-50/50">
          <Popcorn size={16} className="text-indigo-600" />
          <h2 className="text-sm font-bold text-gray-900 tracking-wide">
            Nonton Bersama
          </h2>
        </div>

        <div className="p-6 sm:p-10 flex flex-col items-center text-center gap-5">
          <div className="w-20 h-20 rounded-3xl bg-indigo-50 flex items-center justify-center">
            <Popcorn size={40} className="text-indigo-600" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-gray-900">
              Tonton film bareng {data.partner?.name || 'pasangan'}
            </h3>
            <p className="text-sm text-gray-500 max-w-md">
              Mulai sesi nonton bersama yang tersinkronisasi. Play, pause, dan
              geser durasi akan otomatis selaras di kedua perangkat. Setiap orang
              bisa memilih bahasa subtitle sendiri.
            </p>
          </div>

          <ul className="text-xs text-gray-500 space-y-2 text-left">
            <li className="flex items-center gap-2">
              <Play size={14} className="text-indigo-500" />
              Sinkronisasi PLAY / PAUSE / SEEK real-time (toleransi 0.5 dtk)
            </li>
            <li className="flex items-center gap-2">
              <Users size={14} className="text-indigo-500" />
              Mode kontrol: semua bisa kontrol atau hanya host
            </li>
            <li className="flex items-center gap-2">
              <Lock size={14} className="text-indigo-500" />
              Subtitle multi-bahasa dinamis (independen per penonton)
            </li>
          </ul>

          <button
            type="button"
            onClick={handleStart}
            disabled={starting}
            className="mt-2 inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors disabled:opacity-60"
          >
            {starting ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Popcorn size={18} />
            )}
            Mulai Nonton Bersama
          </button>
        </div>
      </div>
    </main>
  );
}
