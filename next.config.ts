import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const nextConfig: NextConfig = {
  // Jangan bundle paket ini ke server bundle. Biarkan di-`require` native saat runtime.
  // Ini memperbaiki "TypeError: bu.mask is not a function" pada driver Neon (ws),
  // karena saat di-bundle webpack, optional dep `bufferutil` yang tidak terpasang
  // menjadi objek kosong {} sehingga `bu.mask` undefined.
  serverExternalPackages: [
    "ws",
    "@neondatabase/serverless",
    "@prisma/adapter-neon",
    "@prisma/client",
  ],
};

const withPWA = withPWAInit({
  dest: "public",
  // Service worker di-nonaktifkan saat development supaya tidak mengganggu HMR.
  disable: process.env.NODE_ENV === "development",
  register: true,
  // Fallback halaman offline ketika navigasi gagal tanpa koneksi.
  fallbacks: {
    document: "/offline",
  },
  workboxOptions: {
    // Jangan cache endpoint API/auth — biarkan Firestore & NextAuth menangani datanya.
    navigateFallbackDenylist: [/^\/api\//],
  },
});

export default withPWA(nextConfig);
