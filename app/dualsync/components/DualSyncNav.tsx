'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { Heart, Map, MessageCircle, Menu, X, LogOut, History, Database, Popcorn, Clapperboard } from 'lucide-react';
import { signOut } from 'next-auth/react';
import { useRealtime } from '../RealtimeContext';

interface DualSyncNavProps {
  myName: string | null;
}

const NAV_ITEMS = [
  { href: '/dualsync', label: 'Dashboard', icon: Map },
  { href: '/dualsync/chat', label: 'Live Chat', icon: MessageCircle },
  { href: '/dualsync/watch', label: 'Nonton Bersama', icon: Popcorn },
  { href: '/dualsync/discover', label: 'Jelajah Film', icon: Clapperboard },
  { href: '/dualsync/history', label: 'Riwayat Panggilan', icon: History },
  { href: '/dualsync/data-usage', label: 'Pemakaian Paket', icon: Database }
];

export function DualSyncNav({ myName }: DualSyncNavProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { unreadCount } = useRealtime();

  const isActive = (href: string) =>
    pathname === href ||
    (href === '/dualsync/discover' && pathname.startsWith('/dualsync/discover'));

  const Brand = (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
        <Heart size={20} className="text-indigo-600" fill="currentColor" />
      </div>
      <div>
        <h1 className="text-xl font-bold text-gray-900 tracking-tight">DualSync</h1>
        <p className="text-xs text-gray-500 font-medium">
          {myName || 'Pengguna'}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* ===== WEB: Top Navbar (md and up) ===== */}
      <header className="hidden md:block bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          {Brand}
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={`relative flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  isActive(href)
                    ? 'bg-indigo-50 text-indigo-600'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <Icon size={16} />
                {label}
                {href === '/dualsync/chat' && unreadCount > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-red-500 rounded-full">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-gray-900 px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <LogOut size={16} />
              Keluar
            </button>
          </nav>
        </div>
      </header>

      {/* ===== MOBILE: Top bar with hamburger (below md) ===== */}
      <header className="md:hidden bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="px-4 py-4 flex items-center justify-between">
          {Brand}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="relative p-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label="Buka menu"
          >
            <Menu size={22} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full" />
            )}
          </button>
        </div>
      </header>

      {/* ===== MOBILE: Sidebar drawer ===== */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-40">
          {/* Overlay */}
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          {/* Panel */}
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[80%] bg-white shadow-xl flex flex-col animate-in slide-in-from-left">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              {Brand}
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                aria-label="Tutup menu"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setDrawerOpen(false)}
                  className={`relative flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                    isActive(href)
                      ? 'bg-indigo-50 text-indigo-600'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Icon size={18} />
                  {label}
                  {href === '/dualsync/chat' && unreadCount > 0 && (
                    <span className="ml-auto inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-bold text-white bg-red-500 rounded-full">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
              ))}
            </nav>

            <div className="p-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <LogOut size={18} />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
