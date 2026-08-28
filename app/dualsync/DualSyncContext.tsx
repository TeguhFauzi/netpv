'use client';

import { createContext, useContext } from 'react';
import { DashboardData } from '@/types/dualsync';

const DualSyncContext = createContext<DashboardData | null>(null);

export function DualSyncProvider({
  data,
  children
}: {
  data: DashboardData;
  children: React.ReactNode;
}) {
  return <DualSyncContext.Provider value={data}>{children}</DualSyncContext.Provider>;
}

export function useDualSync(): DashboardData {
  const ctx = useContext(DualSyncContext);
  if (!ctx) {
    throw new Error('useDualSync must be used within a DualSyncProvider');
  }
  return ctx;
}
