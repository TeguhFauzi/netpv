'use client';

import dynamic from 'next/dynamic';
import { MapPin, Navigation } from 'lucide-react';
import { ConnectionLog } from '@/types/dualsync';

const PartnerMap = dynamic(() => import('./PartnerMap'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-gray-50 text-gray-400 text-sm">
      Memuat peta...
    </div>
  )
});

interface MapsPositionCardProps {
  partnerStatus: ConnectionLog | null;
  partnerName: string | null;
}

export function MapsPositionCard({ partnerStatus, partnerName }: MapsPositionCardProps) {
  const hasCoords =
    partnerStatus?.latitude != null && partnerStatus?.longitude != null;
  const isPrecise = partnerStatus?.trackingType === 'GPS';

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
          <MapPin size={16} className="text-indigo-600" />
          Posisi Peta
        </h2>
        {hasCoords && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <Navigation size={12} />
            {isPrecise ? 'GPS Presisi' : 'Estimasi Jaringan'}
          </span>
        )}
      </div>

      <div className="h-64 sm:h-72">
        {hasCoords ? (
          <PartnerMap
            latitude={partnerStatus!.latitude as number}
            longitude={partnerStatus!.longitude as number}
            partnerName={partnerName}
            isPrecise={isPrecise}
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center text-center px-6 bg-gray-50">
            <div className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center mb-3 border border-gray-100">
              <MapPin size={26} className="text-gray-300" />
            </div>
            <p className="text-sm font-semibold text-gray-700">Lokasi belum tersedia</p>
            <p className="text-xs text-gray-500 mt-1 max-w-[220px]">
              Posisi pasangan akan muncul di sini setelah lokasi berhasil dibagikan.
            </p>
          </div>
        )}
      </div>

      {hasCoords && (
        <div className="px-6 py-3 border-t border-gray-100 text-xs text-gray-500 flex items-center gap-2">
          <MapPin size={12} className="text-gray-400" />
          {partnerStatus?.city || '-'}, {partnerStatus?.region || '-'}
        </div>
      )}
    </div>
  );
}
