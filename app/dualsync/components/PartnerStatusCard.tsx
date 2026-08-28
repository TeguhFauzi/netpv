'use client';

import { ConnectionLog } from '@/types/dualsync';
import { Wifi, MapPin, Clock, Globe, Shield } from 'lucide-react';

interface PartnerStatusCardProps {
  partnerStatus: ConnectionLog | null;
  partnerName: string | null;
}

export function PartnerStatusCard({ partnerStatus, partnerName }: PartnerStatusCardProps) {
  const formatLastSeen = (lastSeen: Date | string | null) => {
    if (!lastSeen) return 'Tidak diketahui';
    const date = new Date(lastSeen);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Baru saja';
    if (diffMins < 60) return `${diffMins} mnt lalu`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    return `${Math.floor(diffHours / 24)} hari lalu`;
  };

  const getTrackingLabel = (type: string) => {
    switch (type) {
      case 'GPS': return 'Presisi (GPS)';
      case 'PROVIDER': return 'Estimasi Jaringan';
      default: return 'Offline';
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
          Status Pasangan
        </h2>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${partnerStatus?.isOnline ? 'bg-emerald-500' : 'bg-gray-300'}`}></span>
          <span className={`text-xs font-semibold ${partnerStatus?.isOnline ? 'text-emerald-600' : 'text-gray-500'}`}>
            {partnerStatus?.isOnline ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>
      
      <div className="p-6">
        {partnerStatus ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-8">
            <StatusItem 
              icon={<Shield size={16} />} 
              label="Nama" 
              value={partnerName || 'Pasangan'} 
            />
            <StatusItem 
              icon={<Clock size={16} />} 
              label="Terakhir Terlihat" 
              value={formatLastSeen(partnerStatus.lastSeen)} 
            />
            <StatusItem 
              icon={<Wifi size={16} />} 
              label="Jaringan" 
              value={partnerStatus.ispName || 'Tidak diketahui'} 
            />
            <StatusItem 
              icon={<MapPin size={16} />} 
              label="Lokasi" 
              value={`${partnerStatus.city || '-'}, ${partnerStatus.region || '-'}`} 
            />
            <StatusItem 
              icon={<Globe size={16} />} 
              label="IP Address" 
              value={partnerStatus.ipAddress || '-'} 
            />
            <StatusItem 
              icon={<MapPin size={16} className="text-indigo-500" />} 
              label="Tracking" 
              value={getTrackingLabel(partnerStatus.trackingType)}
              valueClassName="text-indigo-600 font-semibold"
            />
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-sm text-gray-500">Belum ada data status pasangan</p>
          </div>
        )}
      </div>
    </div>
  );
}

function StatusItem({ 
  icon, 
  label, 
  value, 
  valueClassName = "text-gray-900 font-medium" 
}: { 
  icon: React.ReactNode; 
  label: string; 
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-gray-400">
        {icon}
      </div>
      <div>
        <p className="text-[11px] font-bold text-gray-400 uppercase tracking-tight mb-0.5">{label}</p>
        <p className={`text-sm ${valueClassName}`}>{value}</p>
      </div>
    </div>
  );
}
