'use client';

import { Database } from 'lucide-react';
import { useDualSync } from '../DualSyncContext';
import { DataUsage } from '../components/DataUsage';

export default function DataUsagePage() {
  const data = useDualSync();

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2 bg-gray-50/50">
          <Database size={16} className="text-indigo-600" />
          <h2 className="text-sm font-bold text-gray-900 tracking-wide">
            Pemakaian Paket Data
          </h2>
        </div>
        <DataUsage coupleId={data.coupleId} />
      </div>
    </main>
  );
}
