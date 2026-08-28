'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { DualSyncProvider } from './DualSyncContext';
import { RealtimeProvider } from './RealtimeContext';
import { DualSyncNav } from './components/DualSyncNav';
import { DashboardData } from '@/types/dualsync';

export default function DualSyncLayout({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dualsync/dashboard');
      if (res.ok) {
        const dashboardData = await res.json();
        setData(dashboardData);
      } else {
        setError('Gagal memuat data');
      }
    } catch (err) {
      console.error('Failed to fetch dashboard:', err);
      setError('Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    } else if (status === 'authenticated') {
      fetchDashboard();
    }
  }, [status, router, fetchDashboard]);

  if (loading || status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500 font-bold text-xs uppercase tracking-widest">Menyiapkan...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600 mb-4">{error || 'Memuat data...'}</p>
          <button 
            onClick={fetchDashboard}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <DualSyncProvider data={data}>
      <RealtimeProvider
        coupleId={data.coupleId}
        myUserId={data.myUserId}
        partnerId={data.partner?.id ?? null}
        partnerName={data.partner?.name ?? null}
        initialPartnerStatus={data.partnerStatus}
      >
        <div className="min-h-screen bg-gray-50">
          <DualSyncNav myName={data.myName} />
          {children}
        </div>
      </RealtimeProvider>
    </DualSyncProvider>
  );
}