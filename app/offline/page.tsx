import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline",
  description: "Kamu sedang offline.",
};

export default function OfflinePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-6 text-center bg-gray-50">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
        <WifiOff size={28} />
      </div>
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-gray-900">Kamu sedang offline</h1>
        <p className="max-w-sm text-sm text-gray-500">
          Halaman ini belum tersimpan di perangkat. Pesan &amp; posisi yang sudah
          dibuka tetap bisa dilihat, dan aksi baru akan otomatis tersinkron saat
          koneksi kembali.
        </p>
      </div>
      <Link
        href="/dualsync"
        className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
      >
        Coba lagi
      </Link>
    </main>
  );
}
