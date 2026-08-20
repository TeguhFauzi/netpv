import Link from 'next/link';
import { CheckCircle2, Wifi } from 'lucide-react';
import CoverageCheck from './components/CoverageCheck';
import { getDictionary, getLocale } from '../lib/i18n';
import LanguageToggle from './components/LanguageToggle';

export default async function LandingPage() {
  const dict = await getDictionary();
  const currentLocale = await getLocale();

  const packages = [
    { id: 1, name: 'Basic Home', speed: 20, price: 250000, features: [dict.packages.features.unlimited, dict.packages.features.router, dict.packages.features.devices_small] },
    { id: 2, name: 'Pro Family', speed: 50, price: 350000, features: [dict.packages.features.unlimited, dict.packages.features.router, dict.packages.features.devices_medium, dict.packages.features.priority_support] },
    { id: 3, name: 'Gamer Pro', speed: 100, price: 550000, features: [dict.packages.features.unlimited, dict.packages.features.router_wifi6, dict.packages.features.low_ping, dict.packages.features.static_ip] },
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-blue-200">
      {/* Navigation */}
      <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Wifi className="h-6 w-6 text-blue-600" />
            <span className="text-xl font-bold tracking-tight text-blue-900">NetProvider</span>
          </div>
          <nav className="hidden md:flex gap-6">
            <Link href="#beranda" className="text-sm font-medium hover:text-blue-600 transition">{dict.nav.home}</Link>
            <Link href="#paket" className="text-sm font-medium hover:text-blue-600 transition">{dict.nav.packages}</Link>
            <Link href="#coverage" className="text-sm font-medium hover:text-blue-600 transition">{dict.nav.coverage}</Link>
          </nav>
          <div className="flex items-center gap-3">
            <LanguageToggle currentLocale={currentLocale} />
            <Link href="/login" className="hidden sm:inline-flex text-sm font-medium hover:text-blue-600 transition">{dict.nav.login}</Link>
            <Link href="/register" className="inline-flex h-9 items-center justify-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-700 disabled:pointer-events-none disabled:opacity-50">
              {dict.nav.register}
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section id="beranda" className="relative overflow-hidden bg-white pb-24 pt-32 sm:pt-40 sm:pb-32 lg:pb-40">
          <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80">
            <div className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-[#93c5fd] to-[#3b82f6] opacity-30 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"></div>
          </div>
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="mx-auto max-w-4xl font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
              {dict.hero.title1} <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">{dict.hero.title2}</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg tracking-tight text-slate-600">
              {dict.hero.desc}
            </p>
            <div className="mt-10 flex justify-center gap-x-6">
              <Link href="/register" className="rounded-full bg-blue-600 px-8 py-3.5 text-sm font-semibold text-white shadow-md hover:bg-blue-700 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-all hover:scale-105">
                {dict.hero.cta_start}
              </Link>
              <Link href="#paket" className="rounded-full px-8 py-3.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-900/10 hover:ring-slate-900/20 hover:bg-slate-50 transition-all hover:scale-105">
                {dict.hero.cta_packages}
              </Link>
            </div>
          </div>
        </section>

        {/* Coverage Check Section */}
        <section id="coverage" className="py-20 bg-gradient-to-b from-blue-50 to-white">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <CoverageCheck />
          </div>
        </section>

        {/* Packages Section */}
        <section id="paket" className="py-24 bg-white">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{dict.packages.title}</h2>
              <p className="mt-4 text-lg text-slate-600">{dict.packages.desc}</p>
            </div>
            <div className="grid md:grid-cols-3 gap-8 max-w-7xl mx-auto">
              {packages.map((pkg) => (
                <div key={pkg.id} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-8 shadow-sm transition-all hover:shadow-xl hover:border-blue-200 hover:-translate-y-1 relative group">
                  <div className="absolute inset-0 rounded-3xl bg-gradient-to-b from-blue-50/50 to-transparent opacity-0 transition-opacity group-hover:opacity-100 pointer-events-none" />
                  <div className="relative z-10">
                    <h3 className="text-xl font-bold text-slate-900">{pkg.name}</h3>
                    <div className="mt-4 flex items-baseline text-5xl font-extrabold tracking-tight text-blue-600">
                      {pkg.speed} <span className="ml-1 text-xl font-semibold text-slate-500">Mbps</span>
                    </div>
                    <p className="mt-4 text-lg font-medium text-slate-600">
                      Rp {pkg.price.toLocaleString('id-ID')} <span className="text-sm font-normal text-slate-500">{dict.packages.month}</span>
                    </p>
                    <ul className="mt-8 space-y-4 flex-grow">
                      {pkg.features.map((feature, i) => (
                         <li key={i} className="flex items-start gap-3">
                           <CheckCircle2 className="h-6 w-6 text-blue-500 flex-shrink-0" />
                           <span className="text-slate-700 leading-tight pt-0.5">{feature}</span>
                         </li>
                      ))}
                    </ul>
                    <div className="mt-8 pt-8 border-t border-slate-100">
                      <Link href={`/register?package=${pkg.id}`} className="block w-full rounded-full bg-blue-50 px-3 py-4 text-center text-sm font-bold text-blue-600 hover:bg-blue-600 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 shadow-sm">
                        {dict.packages.select}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 py-12 text-slate-400">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
             <div className="flex items-center gap-2 mb-4">
                <Wifi className="h-6 w-6 text-blue-500" />
                <span className="text-xl font-bold tracking-tight text-white">NetProvider</span>
              </div>
              <p className="max-w-sm text-sm">{dict.footer.desc}</p>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">{dict.footer.services}</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="#paket" className="hover:text-white transition">{dict.footer.services_personal}</Link></li>
              <li><Link href="#" className="hover:text-white transition">{dict.footer.services_business}</Link></li>
              <li><Link href="#coverage" className="hover:text-white transition">{dict.footer.services_coverage}</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">{dict.footer.help}</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="#" className="hover:text-white transition">{dict.footer.help_center}</Link></li>
              <li><Link href="#" className="hover:text-white transition">{dict.footer.contact}</Link></li>
              <li><Link href="#" className="hover:text-white transition">{dict.footer.terms}</Link></li>
            </ul>
          </div>
        </div>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 mt-12 pt-8 border-t border-slate-800 text-sm text-center">
          &copy; {new Date().getFullYear()} NetProvider. {dict.footer.rights}
        </div>
      </footer>
    </div>
  );
}
