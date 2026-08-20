import RegistrationForm from './RegistrationForm';
import { Wifi } from 'lucide-react';
import Link from 'next/link';
import { getDictionary } from '@/lib/i18n';
import LanguageToggle from '../components/LanguageToggle';
import ParticleNetwork from '../components/ParticleNetwork';

export default async function RegisterPage() {
  const dict = await getDictionary();
  const t = dict.auth.register;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '3rem 1rem', position: 'relative', overflow: 'hidden' }}>
      <ParticleNetwork />
      <div style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', zIndex: 10 }}>
        <LanguageToggle />
      </div>
      <div style={{ margin: '0 auto', width: '100%', maxWidth: '36rem', position: 'relative', zIndex: 10 }}>
        <Link href="/" className="flex justify-center items-center gap-2">
          <Wifi size={40} color="var(--primary)" />
          <span style={{ fontSize: '1.875rem', fontWeight: 800, color: 'var(--primary-hover)', letterSpacing: '-0.03em' }}>NetProvider</span>
        </Link>
        <h2 className="text-center mt-4">
          {t.title}
        </h2>
        <p className="text-center text-muted text-sm mt-4">
          {t.has_account}{' '}
          <Link href="/login" style={{ fontWeight: 500 }}>
            {t.login_link}
          </Link>
        </p>
      </div>

      <div style={{ margin: '2rem auto 0', width: '100%', maxWidth: '36rem', position: 'relative', zIndex: 10 }}>
        <div className="card" style={{
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          backgroundColor: 'rgba(255, 255, 255, 0.75)',
          border: '1px solid rgba(229, 231, 235, 0.6)',
          boxShadow: '0 8px 32px rgba(79, 70, 229, 0.08), 0 0 0 1px rgba(255,255,255,0.5) inset',
        }}>
          <RegistrationForm />
        </div>
      </div>
    </div>
  );
}

