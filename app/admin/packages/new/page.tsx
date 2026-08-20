import { createPackage } from '../actions';
import Link from 'next/link';

export default function NewPackagePage() {
  return (
    <div style={{ maxWidth: '40rem', margin: '0 auto' }}>
      <div className="flex justify-between items-center mb-4">
        <h3 style={{ margin: 0 }}>Create New Package</h3>
        <Link href="/admin/packages" className="btn btn-secondary">
          Cancel
        </Link>
      </div>

      <div className="card">
        <form action={createPackage} className="flex-col gap-4" style={{ display: 'flex' }}>
          <div>
            <label htmlFor="name">Package Name</label>
            <input type="text" id="name" name="name" required placeholder="e.g. Basic Home 30Mbps" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label htmlFor="speedMbps">Speed (Mbps)</label>
              <input type="number" id="speedMbps" name="speedMbps" required placeholder="30" min="1" />
            </div>
            <div>
              <label htmlFor="price">Price (Rp) / Month</label>
              <input type="number" id="price" name="price" required placeholder="250000" min="0" step="1000" />
            </div>
          </div>

          <div>
            <label htmlFor="description">Description (Optional)</label>
            <textarea id="description" name="description" rows={3} placeholder="Features, FUP details, etc." />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
            <input type="checkbox" id="isActive" name="isActive" defaultChecked style={{ width: 'auto' }} />
            <label htmlFor="isActive" style={{ margin: 0 }}>Active and available for subscription</label>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary w-full">
              Create Package
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
