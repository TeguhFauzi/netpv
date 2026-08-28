'use client';

import { useEffect, useState, useTransition } from 'react';
import { setLocale } from '../actions/setLocale';

interface LanguageToggleProps {
  currentLocale?: 'en' | 'id';
}

export default function LanguageToggle({ currentLocale: initialLocale }: Readonly<LanguageToggleProps>) {
  const [isPending, startTransition] = useTransition();
  const [locale, setLocaleState] = useState<'en' | 'id'>(initialLocale || 'id');

  useEffect(() => {
    if (!initialLocale) {
      const match = /(?:^|; )NEXT_LOCALE=([^;]*)/.exec(document.cookie);
      if (match && (match[1] === 'en' || match[1] === 'id')) {
        setLocaleState(match[1] as 'en' | 'id');
      } else {
        const docLang = document.documentElement.lang;
        if (docLang === 'en' || docLang === 'id') {
          setLocaleState(docLang as 'en' | 'id');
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

  const isEnglish = locale === 'en';

  return (
    <div className="inline-flex items-center gap-2 text-sm">
      <span className={locale === 'id' ? 'font-semibold text-slate-900' : 'font-medium text-slate-400'}>
        ID
      </span>

      <button
        type="button"
        onClick={toggleLanguage}
        disabled={isPending}
        title={locale === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
        role="switch"
        aria-checked={isEnglish}
        className="relative inline-flex h-7 w-12 items-center rounded-full border border-slate-300 bg-white p-0.5 transition-all disabled:cursor-wait disabled:opacity-70"
      >
        <span
          className={`absolute h-5 w-5 rounded-full bg-slate-900 shadow-sm transition-transform duration-200 ${isEnglish ? 'translate-x-5' : 'translate-x-0'}`}
        />
      </button>

      <span className={isEnglish ? 'font-semibold text-slate-900' : 'font-medium text-slate-400'}>
        EN
      </span>
    </div>
  );
}
