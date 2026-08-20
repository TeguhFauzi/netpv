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
        // Successful login, wait for router push
        router.push('/');
        router.refresh();
      }
    } catch (err: any) {
      setError(t.error_generic);
      setIsLoading(false);
    }
  };

  return (
    <form className="flex-col gap-4 mt-4" style={{ display: 'flex' }} onSubmit={handleSubmit}>
      {justRegistered && (
        <div style={{ backgroundColor: '#ecfdf5', borderLeft: '4px solid #10b981', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
          <p style={{ color: '#047857', fontSize: '0.875rem', fontWeight: 500 }}>
            {t.register_success}
          </p>
        </div>
      )}

      {error && (
        <div style={{ backgroundColor: '#fef2f2', borderLeft: '4px solid #ef4444', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
          <p style={{ color: '#b91c1c', fontSize: '0.875rem', fontWeight: 500 }}>{error}</p>
        </div>
      )}

      <div style={{ marginBottom: '1rem' }}>
        <label htmlFor="email">{t.email_label}</label>
        <div>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder={t.email_placeholder}
          />
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <div className="flex justify-between items-center" style={{ marginBottom: '0.375rem' }}>
          <label htmlFor="password" style={{ marginBottom: 0 }}>{t.password_label}</label>
          <a href="#" style={{ fontSize: '0.875rem', fontWeight: 500 }}>{t.forgot_password}</a>
        </div>
        <div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder={t.password_placeholder}
          />
        </div>
      </div>

      <div>
        <button
          type="submit"
          disabled={isLoading}
          className="btn btn-primary w-full"
        >
          {isLoading ? t.loading : t.submit}
        </button>
      </div>
    </form>
  );
}
