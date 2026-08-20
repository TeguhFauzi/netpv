import { createCoverageArea } from '../actions';
import Link from 'next/link';
import MapPicker from '@/app/components/MapPicker';

export default function NewCoveragePage() {
  return (
    <div style={{ maxWidth: '60rem', margin: '0 auto' }}>
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>Add Coverage Area</h3>
        <Link href="/admin/coverage" className="btn btn-secondary">
          Cancel
        </Link>
      </div>

      <div className="card">
        <form action={createCoverageArea} className="flex-col gap-4" style={{ display: 'flex' }}>
          {/* City and District inputs are now handled inside MapPicker for auto-fill functionality */}

          <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Map & Coverage Radius</label>
            <MapPicker />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
            <input type="checkbox" id="isAvailable" name="isAvailable" defaultChecked style={{ width: 'auto' }} />
            <label htmlFor="isAvailable" style={{ margin: 0 }}>Active (Available for registration)</label>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary w-full">
              Save Coverage Area
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
