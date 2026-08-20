import { updatePackage } from '../actions';
import prisma from '@/lib/prisma';
import Link from 'next/link';
import { notFound } from 'next/navigation';

export default async function EditPackagePage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const pkg = await prisma.package.findUnique({
    where: { id: params.id }
  });

  if (!pkg) {
    notFound();
  }

  // Pre-bind the action with the package id
  const updatePackageWithId = updatePackage.bind(null, pkg.id);

  return (
    <div style={{ maxWidth: '40rem', margin: '0 auto' }}>
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>Edit Package</h3>
        <Link href="/admin/packages" className="btn btn-secondary">
          Cancel
        </Link>
      </div>

      <div className="card">
        <form action={updatePackageWithId} className="flex-col gap-4" style={{ display: 'flex' }}>
          <div>
            <label htmlFor="name">Package Name</label>
            <input type="text" id="name" name="name" required defaultValue={pkg.name} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label htmlFor="speedMbps">Speed (Mbps)</label>
              <input type="number" id="speedMbps" name="speedMbps" required defaultValue={pkg.speedMbps} min="1" />
            </div>
            <div>
              <label htmlFor="price">Price (Rp) / Month</label>
              <input type="number" id="price" name="price" required defaultValue={pkg.price} min="0" step="1000" />
            </div>
          </div>

          <div>
            <label htmlFor="description">Description (Optional)</label>
            <textarea id="description" name="description" rows={3} defaultValue={pkg.description || ''} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
            <input type="checkbox" id="isActive" name="isActive" defaultChecked={pkg.isActive} style={{ width: 'auto' }} />
            <label htmlFor="isActive" style={{ margin: 0 }}>Active and available for subscription</label>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary w-full">
              Update Package
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
