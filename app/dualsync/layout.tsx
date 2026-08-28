'use client';

import { useSession } from 'next-auth/react';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { DualSyncProvider } from './DualSyncContext';
import { RealtimeProvider } from './RealtimeContext';
import { DualSyncNav } from './components/DualSyncNav';
import { SetupScreen } from './components/SetupScreen';
import { DashboardData } from '@/types/dualsync';

export default function DualSyncLayout({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [pairCode, setPairCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dualsync/dashboard');
      if (res.ok) {
        const dashboardData = await res.json();
        setData(dashboardData);
      } else if (res.status === 404) {
        setShowSetup(true);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard:', err);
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

  const createCouple = async () => {
    setCreating(true);
    setError('');
    try {
      const res = await fetch('/api/dualsync/create-couple', { method: 'POST' });
      const result = await res.json();
      if (res.ok) {
        setPairCode(result.pairCode);
        fetchDashboard();
      } else {
        setError(result.error || 'Gagal membuat kode pairing');
      }
    } catch {
      setError('Terjadi kesalahan koneksi');
    } finally {
      setCreating(false);
    }
  };

  const joinCouple = async () => {
    if (!joinCode.trim()) {
      setError('Silakan masukkan kode pairing');
      return;
    }
    setJoining(true);
    setError('');
    try {
      const res = await fetch('/api/dualsync/join-couple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pairCode: joinCode.trim() })
      });
      const result = await res.json();
      if (res.ok) {
        setShowSetup(false);
        fetchDashboard();
      } else {
        setError(result.error || 'Gagal bergabung dengan pasangan');
      }
    } catch {
      setError('Terjadi kesalahan koneksi');
    } finally {
      setJoining(false);
    }
  };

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

  if (showSetup || !data?.partner) {
    return (
      <SetupScreen
        error={error}
        pairCode={pairCode}
        joinCode={joinCode}
        creating={creating}
        joining={joining}
        setJoinCode={setJoinCode}
        setPairCode={setPairCode}
        setShowSetup={setShowSetup}
        createCouple={createCouple}
        joinCouple={joinCouple}
      />
    );
  }

  return (
    <DualSyncProvider data={data}>
      <RealtimeProvider
        coupleId={data.coupleId}
        myUserId={data.myUserId}
        partnerId={data.partner.id}
        partnerName={data.partner.name}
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
