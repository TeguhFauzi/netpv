import Link from 'next/link';
import { ArrowRight, Heart, MessageCircle, MapPin, Shield, Smartphone } from 'lucide-react';
import LanguageToggle from './components/LanguageToggle';
import { getLocale } from '../lib/i18n';

export default async function LandingPage() {
  const currentLocale = await getLocale();

  const features = [
    {
      icon: MapPin,
      title: 'Posisi di peta',
      desc: 'Lihat posisi pasangan langsung di peta lewat GPS dan jaringan ISP.',
    },
    {
      icon: MessageCircle,
      title: 'Live chat',
      desc: 'Percakapan real-time yang tetap bisa dipakai walau sedang offline.',
    },
    {
      icon: Shield,
      title: 'Privasi terjaga',
      desc: 'Dirancang khusus untuk dua akun yang saling terhubung.',
    },
    {
      icon: Smartphone,
      title: 'Status real-time',
      desc: 'Perubahan status dan koneksi tampil cepat tanpa elemen yang mengganggu.',
    },
  ];

  const steps = [
    {
      number: '01',
      title: 'Daftar',
      desc: 'Buat akun dan dapatkan kode pairing pribadi.',
    },
    {
      number: '02',
      title: 'Hubungkan',
      desc: 'Pasangan memasukkan kode yang sama untuk mulai sinkron.',
    },
    {
      number: '03',
      title: 'Gunakan',
      desc: 'Pantau posisi peta, status, dan chat dari satu tempat.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-600">
              <Heart className="h-4 w-4" fill="currentColor" />
            </span>
            <span className="text-base font-semibold tracking-tight text-slate-950 sm:text-lg">DualSync</span>
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <Link href="#fitur" className="text-sm font-medium text-slate-500 transition-colors hover:text-slate-900">Fitur</Link>
            <Link href="#cara-kerja" className="text-sm font-medium text-slate-500 transition-colors hover:text-slate-900">Cara kerja</Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-4">
            <LanguageToggle currentLocale={currentLocale} />
            <Link href="/login" className="hidden text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 sm:inline-flex">Masuk</Link>
            <Link href="/register" className="inline-flex h-10 items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800">
              Daftar
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="overflow-hidden">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:px-8 lg:py-24">
            <div className="max-w-2xl">
              <div className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 sm:text-sm">
                Sinkron untuk pasangan, tetap sederhana
              </div>

              <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
                UI yang lebih tenang untuk hubungan yang tetap terhubung.
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                Posisi peta, live chat, dan status harian dikemas dalam tampilan yang rapi, ringan, dan nyaman dipakai di web maupun mobile.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row">
                <Link href="/register" className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-900 px-6 text-sm font-medium text-white transition-colors hover:bg-slate-800">
                  Mulai sekarang
                </Link>
                <Link href="#fitur" className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100">
                  Lihat fitur
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-2 gap-4 sm:mt-12 sm:max-w-2xl sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <div className="text-2xl font-semibold tracking-tight text-slate-950">2 akun</div>
                  <div className="mt-1 text-sm text-slate-500">khusus satu pasangan</div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                  <div className="text-2xl font-semibold tracking-tight text-slate-950">GPS + ISP</div>
                  <div className="mt-1 text-sm text-slate-500">pelacakan lebih stabil</div>
                </div>
                <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-1 sm:p-5">
                  <div className="text-2xl font-semibold tracking-tight text-slate-950">Real-time</div>
                  <div className="mt-1 text-sm text-slate-500">status selalu diperbarui</div>
                </div>
              </div>
            </div>

            <div className="lg:justify-self-end">
              <div className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="rounded-[24px] bg-slate-950 p-5 text-white sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm text-slate-300">Ringkasan pasangan</div>
                      <div className="mt-1 text-xl font-semibold">Aman, cepat, dan fokus</div>
                    </div>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-slate-200">Live</span>
                  </div>

                  <div className="mt-8 space-y-3">
                    <div className="rounded-2xl bg-white/5 p-4">
                      <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Posisi</div>
                      <div className="mt-2 text-base font-medium">Tampil di peta</div>
                      <div className="mt-1 text-sm text-slate-400">GPS aktif dan status online terlihat jelas.</div>
                    </div>
                    <div className="rounded-2xl bg-white/5 p-4">
                      <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Live chat</div>
                      <div className="mt-2 text-base font-medium">Tetap terhubung</div>
                      <div className="mt-1 text-sm text-slate-400">Pesan tetap terkirim walau sempat offline.</div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-sm font-medium text-slate-500">Privasi</div>
                    <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">100%</div>
                    <div className="mt-1 text-sm text-slate-500">akses terbatas untuk dua akun</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-sm font-medium text-slate-500">Responsif</div>
                    <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Adaptive</div>
                    <div className="mt-1 text-sm text-slate-500">tetap nyaman di layar kecil</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="fitur" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-[0.72fr_1fr] lg:gap-16">
            <div>
              <div className="text-sm font-medium text-indigo-600">Fitur inti</div>
              <h2 className="mt-3 max-w-md text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Yang penting saja, ditata dengan lebih matang.
              </h2>
              <p className="mt-4 max-w-md text-base leading-7 text-slate-600">
                Komponen dibuat lebih bersih, lebih lega, dan lebih jelas supaya tampilan terasa profesional, bukan sekadar ramai warna.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              {features.map((feature, i) => (
                <div key={i} className="group rounded-3xl border border-slate-200 bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-600">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-slate-950">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{feature.desc}</p>
                  <div className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition-colors group-hover:text-slate-900">
                    Ringkas dan jelas
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="cara-kerja" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
            <div className="mx-auto max-w-2xl text-center">
              <div className="text-sm font-medium text-indigo-600">Cara kerja</div>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Tiga langkah, langsung dipakai.
              </h2>
              <p className="mt-4 text-base text-slate-600">
                Sederhana saat dibuka pertama kali, tetap nyaman ketika dipakai setiap hari.
              </p>
            </div>

            <div className="mt-12 grid gap-4 md:grid-cols-3 md:gap-6">
              {steps.map((step) => (
                <div key={step.number} className="rounded-3xl border border-slate-200 bg-slate-50 p-6">
                  <div className="text-sm font-medium text-indigo-600">{step.number}</div>
                  <h3 className="mt-4 text-lg font-semibold text-slate-950">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="rounded-[32px] border border-slate-200 bg-slate-950 px-6 py-10 text-center text-white sm:px-10 sm:py-14 lg:px-16">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Siap untuk web dan mobile.
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              Struktur, spasi, dan ukuran elemen sudah dibuat lebih stabil agar tampilan tetap elegan di layar besar maupun kecil.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/register" className="inline-flex h-11 items-center justify-center rounded-xl bg-white px-6 text-sm font-medium text-slate-950 transition-colors hover:bg-slate-100">
                Coba DualSync
              </Link>
              <Link href="/login" className="inline-flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-6 text-sm font-medium text-white transition-colors hover:bg-white/10">
                Masuk
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-600">
              <Heart className="h-4 w-4" fill="currentColor" />
            </span>
            <div>
              <div className="text-sm font-semibold text-slate-950">DualSync</div>
              <div className="text-sm text-slate-500">Antarmuka yang lebih bersih untuk dua orang.</div>
            </div>
          </div>

          <div className="flex flex-col gap-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:gap-6">
            <Link href="#" className="transition-colors hover:text-slate-900">Tentang</Link>
            <Link href="#" className="transition-colors hover:text-slate-900">Privasi</Link>
            <div className="text-xs text-slate-400 sm:ml-2">© {new Date().getFullYear()} DualSync</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
