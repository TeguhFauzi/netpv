'use client';

import { MapContainer, TileLayer, Circle, Popup, Polyline, SVGOverlay } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css';
import 'leaflet-defaulticon-compatibility';

import L from 'leaflet';

interface CoverageArea {
  id: string;
  city: string;
  district: string;
  latitude: number | null;
  longitude: number | null;
  radius: number | null;
  isAvailable: boolean;
}

type Props = {
  readonly areas: CoverageArea[];
};

export default function GlobalMap({ areas }: Props) {
  // Center of Indonesia
  const defaultCenter: [number, number] = [-2.5489, 118.0149];
  
  const validAreas = areas.filter(a => a.latitude !== null && a.longitude !== null);
  const validArea = validAreas.length > 0 ? validAreas[0] : undefined;
  const center: [number, number] = validArea ? [validArea.latitude!, validArea.longitude!] : defaultCenter;
  
  return (
    <div style={{ height: '500px', width: '100%', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
      <MapContainer 
        center={center} 
        zoom={validArea ? 10 : 5} 
        style={{ height: '100%', width: '100%' }}
        attributionControl={false}
      >
        <TileLayer
          url="https://mt0.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}"
          attribution="&copy; Google Maps"
        />
        <TileLayer
          url="https://mt0.google.com/vt?lyrs=h,traffic|seconds_into_week:-1&style=3&x={x}&y={y}&z={z}"
        />
        {validAreas.length > 1 && (
          <Polyline 
            positions={validAreas.map(a => [a.latitude!, a.longitude!] as [number, number])} 
            pathOptions={{ color: 'blue', weight: 3, dashArray: '5, 10' }} 
          />
        )}
        
        {validAreas.map(area => {
          const latLng = L.latLng(area.latitude!, area.longitude!);
          const bounds = latLng.toBounds(area.radius || 5000);
          
          return (
            <SVGOverlay key={area.id} bounds={bounds}>
              <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <clipPath id={`clip-${area.id}`}>
                    <circle cx="50" cy="50" r="50" />
                  </clipPath>
                </defs>
                
                {/* Background Circle to provide a solid background if logo has transparency */}
                <circle 
                  cx="50" cy="50" r="50" 
                  fill={area.isAvailable ? 'white' : '#fca5a5'} 
                  stroke={area.isAvailable ? 'var(--primary, #4f46e5)' : '#991b1b'} 
                  strokeWidth="2" 
                />
                
                {/* NetProvider Logo clipped to circle */}
                <image 
                  href="/icon.png" 
                  x="0" y="0" width="100" height="100" 
                  preserveAspectRatio="xMidYMid slice" 
                  clipPath={`url(#clip-${area.id})`}
                  opacity={area.isAvailable ? "0.8" : "0.5"}
                />
              </svg>
            </SVGOverlay>
          );
        })}

        {/* Keeping Popup functional by using invisible markers at centers */}
        {validAreas.map(area => (
          <Circle 
            key={`popup-${area.id}`}
            center={[area.latitude!, area.longitude!]} 
            radius={10} 
            pathOptions={{ color: 'transparent', fillColor: 'transparent' }} 
          >
            <Popup>
              <div style={{ fontWeight: 600 }}>{area.district}</div>
              <div style={{ fontSize: '0.875rem' }}>{area.city}</div>
              <div style={{ fontSize: '0.75rem', marginTop: '4px', color: area.isAvailable ? 'green' : 'red' }}>
                {area.isAvailable ? 'Available' : 'Unavailable'}
              </div>
            </Popup>
          </Circle>
        ))}
      </MapContainer>
    </div>
  );
}
