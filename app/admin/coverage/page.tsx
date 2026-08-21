import prisma from '@/lib/prisma';
import { CoverageArea } from '@prisma/client';
import Link from 'next/link';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { toggleCoverageStatus, deleteCoverageArea } from './actions';
import GlobalCoverageMap from '@/app/components/GlobalCoverageMap';

export default async function CoveragePage() {
  const coverageAreas = await prisma.coverageArea.findMany({
    orderBy: [{ city: 'asc' }, { district: 'asc' }]
  });

  return (
    <div className="flex-col gap-4">
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>Coverage Areas</h3>
        <Link href="/admin/coverage/new" className="btn btn-primary" style={{ gap: '0.5rem', display: 'flex', alignItems: 'center' }}>
          <Plus size={16} />
          Add Area
        </Link>
      </div>

      <GlobalCoverageMap areas={coverageAreas} />

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="overflow-x-auto">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '800px' }}>
            <thead style={{ backgroundColor: 'var(--bg-main)', borderBottom: '1px solid var(--border-color)' }}>
              <tr>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>City</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>District</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Status</th>
                <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coverageAreas.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No coverage areas found. Create one to get started.
                  </td>
                </tr>
              ) : (
                coverageAreas.map((area) => (
                  <tr key={area.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '1rem', fontWeight: 500 }}>{area.city}</td>
                    <td style={{ padding: '1rem' }}>{area.district}</td>
                    <td style={{ padding: '1rem' }}>
                      <form action={async () => {
                        'use server';
                        await toggleCoverageStatus(area.id, area.isAvailable);
                      }}>
                        <button 
                          type="submit"
                          style={{
                            backgroundColor: area.isAvailable ? '#d1fae5' : '#fee2e2',
                            color: area.isAvailable ? '#065f46' : '#991b1b',
                            border: 'none',
                            padding: '0.25rem 0.75rem',
                            borderRadius: '9999px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          {area.isAvailable ? 'Available' : 'Unavailable'}
                        </button>
                      </form>
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                        <Link href={`/admin/coverage/${area.id}`} className="btn btn-secondary" style={{ padding: '0.5rem', display: 'flex', alignItems: 'center' }} title="Edit">
                          <Edit size={16} />
                        </Link>
                        <form action={async () => {
                          'use server';
                          await deleteCoverageArea(area.id);
                        }}>
                          <button type="submit" className="btn btn-secondary" style={{ padding: '0.5rem', color: 'var(--danger)', borderColor: 'var(--danger)' }} title="Delete">
                            <Trash2 size={16} />
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
