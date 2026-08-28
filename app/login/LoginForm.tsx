'use client';

import { useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useTranslation } from '../providers/TranslationProvider';

export default function LoginForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const dict = useTranslation();
  const t = dict.auth.login;
  const justRegistered = searchParams.get('registered') === 'true';

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    try {
      const res = await signIn('credentials', {
        redirect: false,
        email,
        password,
      });

      if (res?.error) {
        setError(res.error === 'CredentialsSignin' ? t.error_credentials : res.error);
        setIsLoading(false);
      } else {
        router.push('/');
        router.refresh();
      }
    } catch {
      setError(t.error_generic);
      setIsLoading(false);
    }
  };

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10';

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      {justRegistered && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <p className="m-0 text-sm font-medium text-emerald-700">{t.register_success}</p>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="m-0 text-sm font-medium text-red-700">{error}</p>
        </div>
      )}

      <div>
        <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">
          {t.email_label}
        </label>
        <input
          id="email"
          name="email"
          type="text"
          autoComplete="username"
          required
          placeholder="nama@mail.com"
          className={inputClass}
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <label htmlFor="password" className="text-sm font-medium text-slate-700">
            {t.password_label}
          </label>
          <a href="#" className="text-sm font-medium text-slate-500 transition-colors hover:text-slate-900">
            {t.forgot_password}
          </a>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder={t.password_placeholder}
          className={inputClass}
        />
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isLoading ? t.loading : t.submit}
      </button>
    </form>
  );
}
