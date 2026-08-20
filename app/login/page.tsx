import LoginForm from './LoginForm';
import { Wifi } from 'lucide-react';
import Link from 'next/link';
import { getDictionary } from '@/lib/i18n';
import LanguageToggle from '../components/LanguageToggle';

export default async function LoginPage() {
  const dict = await getDictionary();
  const t = dict.auth.login;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '3rem 1rem', position: 'relative' }}>
      <div style={{ position: 'absolute', top: '1.5rem', right: '1.5rem' }}>
        <LanguageToggle />
      </div>
      <div style={{ margin: '0 auto', width: '100%', maxWidth: '28rem' }}>
        <Link href="/" className="flex justify-center items-center gap-2">
          <Wifi size={40} color="var(--primary)" />
          <span style={{ fontSize: '1.875rem', fontWeight: 800, color: 'var(--primary-hover)' }}>NetProvider</span>
        </Link>
        <h2 className="text-center mt-4">
          {t.title}
        </h2>
        <p className="text-center text-muted text-sm mt-4">
          {t.no_account}{' '}
          <Link href="/register" style={{ fontWeight: 500 }}>
            {t.register_link}
          </Link>
        </p>
      </div>

      <div style={{ margin: '2rem auto 0', width: '100%', maxWidth: '28rem' }}>
        <div className="card">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
