'use client';

import type { CoverageArea } from '@prisma/client';
import dynamic from 'next/dynamic';

const GlobalMap = dynamic(() => import('./GlobalMap'), {
  ssr: false,
  loading: () => <div style={{ height: '500px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-main)', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>Loading global map...</div>
});

export default function GlobalCoverageMap({ areas }: { areas: CoverageArea[] }) {
  return (
    <div style={{ marginBottom: '2rem' }}>
      <h4 style={{ marginBottom: '1rem', marginTop: 0 }}>Network Map Overview</h4>
      <GlobalMap areas={areas} />
    </div>
  );
}
