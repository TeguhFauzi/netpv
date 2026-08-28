'use client';

import { History } from 'lucide-react';
import { useDualSync } from '../DualSyncContext';
import { CallHistory } from '../components/CallHistory';

export default function CallHistoryPage() {
  const data = useDualSync();

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2 bg-gray-50/50">
          <History size={16} className="text-indigo-600" />
          <h2 className="text-sm font-bold text-gray-900 tracking-wide">
            Riwayat Panggilan
          </h2>
        </div>
        <div className="px-4">
          <CallHistory coupleId={data.coupleId} myUserId={data.myUserId} />
        </div>
      </div>
    </main>
  );
}
