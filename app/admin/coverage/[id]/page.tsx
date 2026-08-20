import prisma from '@/lib/prisma';
import { updateCoverageArea } from '../actions';
import Link from 'next/link';
import MapPicker from '@/app/components/MapPicker';
import { notFound } from 'next/navigation';

export default async function EditCoveragePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const coverageArea = await prisma.coverageArea.findUnique({
    where: { id },
  });

  if (!coverageArea) {
    notFound();
  }

  const updateAction = updateCoverageArea.bind(null, id);

  return (
    <div style={{ maxWidth: '60rem', margin: '0 auto' }}>
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>Edit Coverage Area</h3>
        <Link href="/admin/coverage" className="btn btn-secondary">
          Cancel
        </Link>
      </div>

      <div className="card">
        <form action={updateAction} className="flex-col gap-4" style={{ display: 'flex' }}>
          <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Map & Coverage Radius</label>
            <MapPicker 
              initialCity={coverageArea.city}
              initialDistrict={coverageArea.district}
              initialLat={coverageArea.latitude}
              initialLng={coverageArea.longitude}
              initialRadius={coverageArea.radius || 5000}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
            <input type="checkbox" id="isAvailable" name="isAvailable" defaultChecked={coverageArea.isAvailable} style={{ width: 'auto' }} />
            <label htmlFor="isAvailable" style={{ margin: 0 }}>Active (Available for registration)</label>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary w-full">
              Update Coverage Area
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
