'use client';

import { useTransition, useEffect, useState } from 'react';
import { setLocale } from '../actions/setLocale';

export default function LanguageToggle({ currentLocale: initialLocale }: { currentLocale?: 'en' | 'id' }) {
  const [isPending, startTransition] = useTransition();
  const [locale, setLocaleState] = useState<'en' | 'id'>(initialLocale || 'id');

  useEffect(() => {
    if (!initialLocale) {
      const match = document.cookie.match(/(?:^|; )NEXT_LOCALE=([^;]*)/);
      if (match && (match[1] === 'en' || match[1] === 'id')) {
        setLocaleState(match[1] as 'en' | 'id');
      } else {
        const docLang = document.documentElement.lang;
        if (docLang === 'en' || docLang === 'id') {
          setLocaleState(docLang);
        }
      }
    }
  }, [initialLocale]);

  const toggleLanguage = () => {
    const nextLocale = locale === 'id' ? 'en' : 'id';
    startTransition(() => {
      setLocale(nextLocale).then(() => {
         setLocaleState(nextLocale);
      });
    });
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
      <span style={{ 
        fontSize: '0.875rem', 
        fontWeight: locale === 'id' ? 700 : 500, 
        color: locale === 'id' ? 'var(--primary)' : 'var(--text-muted)',
        transition: 'color 0.2s'
      }}>
        ID
      </span>
      
      <button
        onClick={toggleLanguage}
        disabled={isPending}
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          width: '3.25rem',
          height: '1.75rem',
          backgroundColor: locale === 'en' ? '#10B981' : 'var(--primary)',
          borderRadius: '9999px',
          border: 'none',
          cursor: isPending ? 'wait' : 'pointer',
          opacity: isPending ? 0.7 : 1,
          transition: 'background-color 0.3s ease',
          padding: 0,
        }}
        title={locale === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
        role="switch"
        aria-checked={locale === 'en'}
      >
        <span
          style={{
            display: 'inline-block',
            width: '1.35rem',
            height: '1.35rem',
            backgroundColor: '#ffffff',
            borderRadius: '50%',
            transform: locale === 'en' ? 'translateX(1.7rem)' : 'translateX(0.2rem)',
            transition: 'transform 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)',
            boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
          }}
        />
      </button>

      <span style={{ 
        fontSize: '0.875rem', 
        fontWeight: locale === 'en' ? 700 : 500, 
        color: locale === 'en' ? '#10B981' : 'var(--text-muted)',
        transition: 'color 0.2s'
      }}>
        EN
      </span>
    </div>
  );
}
