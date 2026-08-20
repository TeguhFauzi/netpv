'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';

// Dynamically import MapComponent with ssr: false to avoid window is not defined errors
const MapComponent = dynamic(() => import('./MapComponent'), {
  ssr: false,
  loading: () => <div style={{ height: '400px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-main)', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>Loading map...</div>
});

interface MapPickerProps {
  initialCity?: string;
  initialDistrict?: string;
  initialLat?: number | null;
  initialLng?: number | null;
  initialRadius?: number;
  initialAddress?: string;
}

export default function MapPicker({
  initialCity = '',
  initialDistrict = '',
  initialLat = null,
  initialLng = null,
  initialRadius = 5000,
  initialAddress = '',
}: MapPickerProps = {}) {
  const [lat, setLat] = useState<number | null>(initialLat);
  const [lng, setLng] = useState<number | null>(initialLng);
  const [radius, setRadius] = useState<number>(initialRadius);
  const [address, setAddress] = useState<string>(initialAddress);
  const [city, setCity] = useState<string>(initialCity);
  const [district, setDistrict] = useState<string>(initialDistrict);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '0.5rem' }}>
        <div>
          <label htmlFor="city" style={{ display: 'block', marginBottom: '0.5rem' }}>City / Kabupaten</label>
          <input 
            type="text" 
            id="city" 
            name="city" 
            required 
            placeholder="e.g. Jakarta Selatan" 
            value={city}
            onChange={(e) => setCity(e.target.value)}
            style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-main)' }}
          />
        </div>

        <div>
          <label htmlFor="district" style={{ display: 'block', marginBottom: '0.5rem' }}>District / Kecamatan</label>
          <input 
            type="text" 
            id="district" 
            name="district" 
            required 
            placeholder="e.g. Kebayoran Baru" 
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-main)' }}
          />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
        <div>
          <label htmlFor="radius">Coverage Radius: {radius / 1000} KM</label>
          <input 
            type="range" 
            id="radius" 
            name="radius" 
            min="1000" 
            max="50000" 
            step="1000" 
            value={radius} 
            onChange={(e) => setRadius(parseInt(e.target.value))}
            style={{ width: '100%' }}
          />
        </div>
      </div>
      
      <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-muted)' }}>
        Cari alamat pada kotak pencarian di peta atau klik pada peta untuk menentukan titik pusat (pinpoint) cakupan.
      </p>

      <MapComponent 
        initialLat={initialLat || undefined}
        initialLng={initialLng || undefined}
        initialRadius={radius}
        onLocationChange={(newLat, newLng) => {
          setLat(newLat);
          setLng(newLng);
        }}
        onAddressChange={(addressData) => {
          setAddress(addressData.display_name);
          if (addressData.city) setCity(addressData.city);
          if (addressData.district) setDistrict(addressData.district);
        }}
      />

      {address && (
        <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: '0.5rem', marginTop: '0.5rem', fontSize: '0.875rem' }}>
          <strong>Detail Lokasi:</strong> {address}
        </div>
      )}

      {/* Hidden inputs to pass data to the Server Action form */}
      <input type="hidden" name="latitude" value={lat || ''} />
      <input type="hidden" name="longitude" value={lng || ''} />
      <input type="hidden" name="address" value={address || ''} />
    </div>
  );
}
