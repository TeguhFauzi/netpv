'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from '../providers/TranslationProvider';

export default function RegistrationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const packageId = searchParams.get('package') || '1';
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
    
    // Include package selection
    data.packageId = packageId;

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
      }, 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="text-center py-8">
        <div style={{ margin: '0 auto 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '4rem', width: '4rem', borderRadius: '9999px', backgroundColor: '#d1fae5' }}>
          <svg style={{ height: '2rem', width: '2rem', color: '#059669' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 style={{ fontSize: '1.25rem', fontWeight: 500, marginBottom: '0.5rem' }}>{t.success_title}</h3>
        <p className="text-muted mt-2">
          {t.success_desc}
        </p>
      </div>
    );
  }

  return (
    <form className="flex-col gap-4 mt-4" style={{ display: 'flex' }} onSubmit={handleSubmit}>
      {error && (
        <div style={{ backgroundColor: '#fef2f2', borderLeft: '4px solid #ef4444', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
          <div style={{ display: 'flex' }}>
            <div style={{ flexShrink: 0 }}>
              <svg style={{ height: '1.25rem', width: '1.25rem', color: '#ef4444' }} viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div style={{ marginLeft: '0.75rem' }}>
              <p style={{ color: '#b91c1c', fontSize: '0.875rem', fontWeight: 500, margin: 0 }}>{error}</p>
            </div>
          </div>
        </div>
      )}

      <div style={{ marginBottom: '1rem' }}>
        <label htmlFor="name">{t.name_label}</label>
        <div>
          <input id="name" name="name" type="text" required placeholder={t.name_placeholder} />
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <label htmlFor="email">{t.email_label}</label>
        <div>
          <input id="email" name="email" type="email" autoComplete="email" required placeholder={t.email_placeholder} />
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <label htmlFor="phone">{t.phone_label}</label>
        <div>
          <input id="phone" name="phone" type="tel" required placeholder={t.phone_placeholder} />
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <label htmlFor="address">{t.address_label}</label>
        <div>
          <textarea id="address" name="address" rows={3} required placeholder={t.address_placeholder}></textarea>
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <label htmlFor="password">{t.password_label}</label>
        <div>
          <input id="password" name="password" type="password" autoComplete="new-password" required placeholder={t.password_placeholder} minLength={8} />
        </div>
      </div>

      <div style={{ paddingTop: '0.5rem' }}>
        <button type="submit" disabled={isLoading} className="btn btn-primary w-full">
          {isLoading ? t.loading : t.submit}
        </button>
      </div>
    </form>
  );
}
