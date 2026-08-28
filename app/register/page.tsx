import RegistrationForm from './RegistrationForm';
import { Heart } from 'lucide-react';
import Link from 'next/link';
import { getDictionary } from '@/lib/i18n';
import LanguageToggle from '../components/LanguageToggle';

export default async function RegisterPage() {
  const dict = await getDictionary();
  const t = dict.auth.register;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex justify-end">
          <LanguageToggle />
        </div>

        <div className="flex flex-1 items-center justify-center py-8 sm:py-12">
          <div className="w-full max-w-md">
            <div className="mb-8 text-center">
              <Link href="/" className="inline-flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-600">
                  <Heart className="h-4 w-4" fill="currentColor" />
                </span>
                <span className="text-xl font-semibold tracking-tight text-slate-950">DualSync</span>
              </Link>
              <h1 className="mt-6 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
                {t.title}
              </h1>
              <p className="mt-3 text-sm text-slate-600 sm:text-base">
                Buat akun baru dengan tampilan yang lebih tenang dan mudah dipakai.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                {t.has_account}{' '}
                <Link href="/login" className="font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900">
                  {t.login_link}
                </Link>
              </p>
            </div>

            <div className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <RegistrationForm />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
