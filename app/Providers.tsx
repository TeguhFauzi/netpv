'use client';

import { SessionProvider } from 'next-auth/react';
import { DualSyncHeartbeat } from '@/components/DualSyncStatus';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <DualSyncHeartbeat />
      {children}
    </SessionProvider>
  );
}
