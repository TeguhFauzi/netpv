import prisma from '@/lib/prisma';
import Link from 'next/link';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { togglePackageStatus } from './actions';

export default async function PackagesPage() {
  const packages = await prisma.package.findMany({
    orderBy: { price: 'asc' }
  });

  return (
    <div className="flex-col gap-4">
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>Internet Packages</h3>
        <Link href="/admin/packages/new" className="btn btn-primary" style={{ gap: '0.5rem' }}>
          <Plus size={16} />
          Add Package
        </Link>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ backgroundColor: 'var(--bg-main)', borderBottom: '1px solid var(--border-color)' }}>
            <tr>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Package Name</th>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Speed</th>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Price / Month</th>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem' }}>Status</th>
              <th style={{ padding: '1rem', fontWeight: 600, fontSize: '0.875rem', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {packages.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No packages found. Create one to get started.
                </td>
              </tr>
            ) : (
              packages.map((pkg) => (
                <tr key={pkg.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 500 }}>{pkg.name}</div>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>{pkg.description || '-'}</div>
                  </td>
                  <td style={{ padding: '1rem' }}>{pkg.speedMbps} Mbps</td>
                  <td style={{ padding: '1rem' }}>Rp {pkg.price.toLocaleString('id-ID')}</td>
                  <td style={{ padding: '1rem' }}>
                    <form action={async () => {
                      'use server';
                      await togglePackageStatus(pkg.id, pkg.isActive);
                    }}>
                      <button 
                        type="submit"
                        style={{
                          backgroundColor: pkg.isActive ? '#d1fae5' : '#fee2e2',
                          color: pkg.isActive ? '#065f46' : '#991b1b',
                          border: 'none',
                          padding: '0.25rem 0.75rem',
                          borderRadius: '9999px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        {pkg.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </form>
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                      <Link href={`/admin/packages/${pkg.id}`} className="btn btn-secondary" style={{ padding: '0.5rem' }}>
                        <Edit size={16} />
                      </Link>
                      {/* We won't allow deletion here directly to avoid breaking referential integrity. Setting to Inactive is preferred. */}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
