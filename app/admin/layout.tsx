'use client';

import { useState, useEffect } from 'react';
import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Users, 
  Ticket, 
  LogOut,
  Menu,
  X
} from 'lucide-react';

import LanguageToggle from '../components/LanguageToggle';
import { useTranslation } from '../providers/TranslationProvider';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const dict = useTranslation();
  const t = dict.admin.sidebar;
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  const navItems = [
    { href: '/admin', label: t.dashboard, icon: LayoutDashboard },
    { href: '/admin/users', label: t.users, icon: Users },
    { href: '/admin/tickets', label: t.tickets, icon: Ticket },
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-main)', position: 'relative' }}>
      
      {/* Mobile Sidebar Overlay */}
      <button
        type="button"
        className={`sidebar-overlay ${isMobileMenuOpen ? 'open' : ''}`}
        onClick={() => setIsMobileMenuOpen(false)}
        aria-label="Close menu"
        style={{ border: 'none', cursor: 'pointer' }}
      />

      {/* Sidebar */}
      <aside 
        className={`sidebar-container ${isMobileMenuOpen ? 'open' : ''}`}
        style={{ 
          width: '16rem', 
          backgroundColor: 'var(--bg-card)', 
          borderRight: '1px solid var(--border-color)', 
          display: 'flex', 
          flexDirection: 'column',
          position: 'fixed',
          top: 0,
          left: 0,
          height: '100vh',
          zIndex: 100,
        }}
      >
        <div style={{ padding: '1.25rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ margin: 0, fontSize: '1.125rem', color: 'var(--primary)', fontWeight: 800 }}>{t.title}</h1>
          <button 
            onClick={() => setIsMobileMenuOpen(false)}
            style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
            className="mobile-close-btn"
          >
            <X size={20} />
          </button>
        </div>
        
        <nav style={{ flex: 1, padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', overflowY: 'auto' }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: isActive ? 'var(--primary-light)' : 'transparent',
                  color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                  fontWeight: isActive ? 600 : 500,
                  textDecoration: 'none',
                  transition: 'all var(--transition-fast)',
                  fontSize: '0.875rem',
                }}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)' }}>
          <div style={{ marginBottom: '0.75rem' }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: '0.8125rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {session?.user?.name || 'Admin'}
            </p>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {session?.user?.email}
            </p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="btn btn-secondary w-full"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', padding: '0.5rem', fontSize: '0.8125rem' }}
          >
            <LogOut size={14} />
            {t.logout}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        overflow: 'hidden',
        width: '100%',
        marginLeft: 0,
      }}>
        <header style={{ 
          backgroundColor: 'var(--bg-card)', 
          borderBottom: '1px solid var(--border-color)', 
          padding: '0.75rem 1rem', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button 
              className="hamburger-btn" 
              onClick={() => setIsMobileMenuOpen(true)}
              style={{ display: 'flex', background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.5rem', borderRadius: 'var(--radius-md)' }}
            >
              <Menu size={22} />
            </button>
            <h2 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600 }}>
              {navItems.find((i) => i.href === pathname)?.label || t.dashboard}
            </h2>
          </div>
          <LanguageToggle />
        </header>
        <div className="mobile-p-4" style={{ flex: 1, padding: '1rem', overflowY: 'auto', width: '100%' }}>
          {children}
        </div>
      </main>
    </div>
  );
}