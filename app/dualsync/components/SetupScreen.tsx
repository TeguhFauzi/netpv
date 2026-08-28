'use client';

import { Heart, ArrowRight, Share2, X } from 'lucide-react';
import Link from 'next/link';

interface SetupScreenProps {
  error: string;
  pairCode: string;
  joinCode: string;
  creating: boolean;
  joining: boolean;
  setJoinCode: (code: string) => void;
  setPairCode: (code: string) => void;
  setShowSetup: (show: boolean) => void;
  createCouple: () => void;
  joinCouple: () => void;
}

export function SetupScreen({
  error,
  pairCode,
  joinCode,
  creating,
  joining,
  setJoinCode,
  setPairCode,
  setShowSetup,
  createCouple,
  joinCouple
}: SetupScreenProps) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-200 mb-6">
            <Heart size={32} className="text-white" fill="currentColor" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">DualSync</h1>
          <p className="text-gray-500 mt-2 font-medium">Hubungkan posisi peta dan chat dengan pasangan</p>
        </div>
        
        {error && (
          <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-xl mb-6 text-sm font-medium flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
            {error}
          </div>
        )}

        {!pairCode ? (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 transition-all hover:border-indigo-200">
              <h2 className="text-lg font-bold text-gray-900 mb-1">Mulai Hubungan Baru</h2>
              <p className="text-sm text-gray-500 mb-6">Buat kode unik untuk dibagikan kepada pasangan Anda.</p>
              <button
                type="button"
                onClick={createCouple}
                disabled={creating}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-6 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {creating ? 'Memproses...' : 'Buat Kode Pairing'}
                {!creating && <ArrowRight size={18} />}
              </button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase font-bold tracking-widest">
                <span className="bg-gray-50 px-3 text-gray-400">Atau</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 transition-all hover:border-indigo-200">
              <h2 className="text-lg font-bold text-gray-900 mb-1">Gabung Pasangan</h2>
              <p className="text-sm text-gray-500 mb-5">Masukkan kode yang Anda terima dari pasangan.</p>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="CONTOH: X1Y2Z3"
                className="w-full border border-gray-200 rounded-xl px-4 py-3.5 mb-4 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50 font-mono text-center text-lg tracking-widest placeholder:text-gray-300 placeholder:font-sans placeholder:tracking-normal transition-all"
                maxLength={6}
              />
              <button
                type="button"
                onClick={joinCouple}
                disabled={joining}
                className="w-full bg-white border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 font-bold py-3 px-6 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {joining ? 'Menghubungkan...' : 'Gabung Sekarang'}
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-xl border border-indigo-100 p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center mx-auto mb-4 text-indigo-600">
              <Share2 size={24} />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Bagikan Kode Pairing</h2>
            <p className="text-sm text-gray-500 mb-8">Berikan kode di bawah ini kepada pasangan Anda untuk mulai sinkronisasi.</p>
            
            <div className="bg-indigo-50 border-2 border-dashed border-indigo-200 text-indigo-600 text-4xl font-mono font-black text-center py-6 rounded-2xl mb-6 tracking-[0.2em]">
              {pairCode}
            </div>
            
            <div className="flex items-center justify-center gap-2 text-sm text-gray-400 mb-8 animate-pulse">
              <div className="w-1.5 h-1.5 rounded-full bg-indigo-400"></div>
              Menunggu pasangan bergabung...
            </div>
            
            <button
              type="button"
              onClick={() => { setPairCode(''); setShowSetup(true); }}
              className="inline-flex items-center gap-2 text-gray-500 hover:text-red-500 font-bold text-xs uppercase tracking-widest transition-colors"
            >
              <X size={14} />
              Batalkan
            </button>
          </div>
        )}

        <div className="mt-12 text-center">
          <Link href="/" className="text-gray-400 hover:text-gray-600 font-bold text-xs uppercase tracking-widest transition-colors inline-flex items-center gap-2">
            ← Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
