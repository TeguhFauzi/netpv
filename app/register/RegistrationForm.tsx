'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslation } from '../providers/TranslationProvider';

export default function RegistrationForm() {
  const router = useRouter();
  const dict = useTranslation();
  const t = dict.auth.register;

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || t.error_generic);
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/login?registered=true');
      }, 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.error_generic);
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="py-8 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
          <Check className="h-8 w-8 text-emerald-600" strokeWidth={2.5} />
        </div>
        <h3 className="text-lg font-semibold text-slate-900">{t.success_title}</h3>
        <p className="mt-2 text-sm text-slate-600">{t.success_desc}</p>
      </div>
    );
  }

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10';
  const labelClass = 'mb-2 block text-sm font-medium text-slate-700';

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="m-0 text-sm font-medium text-red-700">{error}</p>
        </div>
      )}

      <div>
        <label htmlFor="name" className={labelClass}>{t.name_label}</label>
        <input id="name" name="name" type="text" required placeholder={t.name_placeholder} className={inputClass} />
      </div>

      <div>
        <label htmlFor="email" className={labelClass}>{t.email_label}</label>
        <input id="email" name="email" type="email" autoComplete="email" required placeholder={t.email_placeholder} className={inputClass} />
      </div>

      <div>
        <label htmlFor="phone" className={labelClass}>{t.phone_label}</label>
        <input id="phone" name="phone" type="tel" required placeholder={t.phone_placeholder} className={inputClass} />
      </div>

      <div>
        <label htmlFor="address" className={labelClass}>{t.address_label}</label>
        <textarea id="address" name="address" rows={3} required placeholder={t.address_placeholder} className={`${inputClass} resize-y`}></textarea>
      </div>

      <div>
        <label htmlFor="password" className={labelClass}>{t.password_label}</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required placeholder={t.password_placeholder} minLength={8} className={inputClass} />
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
