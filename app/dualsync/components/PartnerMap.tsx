'use client';

import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css';
import 'leaflet-defaulticon-compatibility';

interface PartnerMapProps {
  latitude: number;
  longitude: number;
  partnerName: string | null;
  isPrecise: boolean;
}

export default function PartnerMap({ latitude, longitude, partnerName, isPrecise }: PartnerMapProps) {
  const position: [number, number] = [latitude, longitude];

  return (
    <div style={{ height: '100%', width: '100%' }}>
      <MapContainer
        center={position}
        zoom={isPrecise ? 15 : 11}
        style={{ height: '100%', width: '100%' }}
        attributionControl={false}
      >
        <TileLayer
          url="http://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}"
          attribution="&copy; Google Maps"
        />
        <Marker position={position}>
          <Popup>{partnerName || 'Pasangan'}</Popup>
        </Marker>
        {!isPrecise && (
          <Circle
            center={position}
            radius={1500}
            pathOptions={{ color: '#4f46e5', fillColor: '#4f46e5', fillOpacity: 0.15 }}
          />
        )}
      </MapContainer>
    </div>
  );
}
