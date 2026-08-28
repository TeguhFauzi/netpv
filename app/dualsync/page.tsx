'use client';

import { useDualSync } from './DualSyncContext';
import { useRealtime } from './RealtimeContext';
import { PartnerStatusCard } from './components/PartnerStatusCard';
import { MapsPositionCard } from './components/MapsPositionCard';

export default function DualSyncPage() {
  const data = useDualSync();
  const { partnerStatus } = useRealtime();

  return (
    <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <MapsPositionCard
        partnerStatus={partnerStatus}
        partnerName={data.partner!.name}
      />

      <PartnerStatusCard
        partnerStatus={partnerStatus}
        partnerName={data.partner!.name}
      />
    </main>
  );
}
