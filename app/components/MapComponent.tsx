'use client';

import { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMapEvents, useMap } from 'react-leaflet';
import { GeoSearchControl, OpenStreetMapProvider } from 'leaflet-geosearch';
import 'leaflet/dist/leaflet.css';
import 'leaflet-geosearch/dist/geosearch.css';
import L from 'leaflet';
import 'leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css';
import 'leaflet-defaulticon-compatibility';

interface MapComponentProps {
  initialLat?: number;
  initialLng?: number;
  initialRadius?: number;
  onLocationChange?: (lat: number, lng: number) => void;
  onRadiusChange?: (radius: number) => void;
  onAddressChange?: (addressData: { display_name: string; city: string; district: string }) => void;
  readOnly?: boolean;
}

const fetchAddress = async (lat: number, lng: number) => {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`);
    const data = await res.json();
    if (data && data.display_name) {
      return {
        display_name: data.display_name,
        city: data.address?.city || data.address?.county || data.address?.town || '',
        district: data.address?.municipality || data.address?.suburb || data.address?.city_district || data.address?.village || ''
      };
    }
    return null;
  } catch (error) {
    console.error("Failed to fetch address:", error);
    return null;
  }
};

// Map event handler to allow users to click and set a pin
function MapEvents({ setPosition, readOnly }: { setPosition: (pos: [number, number]) => void, readOnly?: boolean }) {
  useMapEvents({
    click(e) {
      if (!readOnly) {
        setPosition([e.latlng.lat, e.latlng.lng]);
      }
    },
  });
  return null;
}

// Search Control
function SearchField({ setPosition }: { setPosition: (pos: [number, number]) => void }) {
  const map = useMap();
  const setPositionRef = useRef(setPosition);

  useEffect(() => {
    setPositionRef.current = setPosition;
  }, [setPosition]);

  useEffect(() => {
    const provider = new OpenStreetMapProvider();
    const searchControl = GeoSearchControl({
      provider: provider,
      style: 'bar',
      showMarker: false,
      showPopup: false,
      autoClose: true,
      retainZoomLevel: false,
      animateZoom: true,
      keepResult: true,
      searchLabel: 'Search location...',
    });

    map.addControl(searchControl);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    map.on('geosearch/showlocation', (result: any) => {
      if (result && result.location) {
        setPositionRef.current([result.location.y, result.location.x]);
      }
    });

    return () => {
      map.removeControl(searchControl);
      map.off('geosearch/showlocation');
    };
  }, [map]);

  return null;
}

export default function MapComponent({
  initialLat,
  initialLng,
  initialRadius = 5000,
  onLocationChange,
  onRadiusChange: _onRadiusChange,
  onAddressChange,
  readOnly = false,
}: MapComponentProps) {
  // Default to Indonesia center if no initial coordinates
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _radius = initialRadius;
  const defaultCenter: [number, number] = [-2.5489, 118.0149];
  const [position, setPositionState] = useState<[number, number] | null>(
    initialLat && initialLng ? [initialLat, initialLng] : null
  );
  
  useEffect(() => {
    if (initialLat && initialLng && onAddressChange) {
      fetchAddress(initialLat, initialLng).then(address => {
        if (address) onAddressChange(address);
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  
  const setPosition = async (pos: [number, number]) => {
    setPositionState(pos);
    if (onLocationChange) {
      onLocationChange(pos[0], pos[1]);
    }
    if (onAddressChange) {
      const address = await fetchAddress(pos[0], pos[1]);
      if (address) {
        onAddressChange(address);
      }
    }
  };

  const markerRef = useRef<L.Marker | null>(null);
  
  const markerEventHandlers = {
    dragend() {
      const marker = markerRef.current;
      if (marker != null) {
        const pos = marker.getLatLng();
        setPosition([pos.lat, pos.lng]);
      }
    },
  };

  return (
    <div style={{ height: '400px', width: '100%', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
      <MapContainer 
        center={position || defaultCenter} 
        zoom={position ? 13 : 5} 
        style={{ height: '100%', width: '100%' }}
        attributionControl={false}
      >
        <TileLayer
          url="http://mt0.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}"
          attribution="&copy; Google Maps"
        />
        <TileLayer
          url="https://mt0.google.com/vt?lyrs=h,traffic|seconds_into_week:-1&style=3&x={x}&y={y}&z={z}"
        />
        
        {!readOnly && <SearchField setPosition={setPosition} />}
        <MapEvents setPosition={setPosition} readOnly={readOnly} />

        {position && (
          <>
            <Marker 
              position={position}
              draggable={!readOnly}
              eventHandlers={markerEventHandlers}
              ref={markerRef}
            />
            <Circle 
              center={position} 
              radius={initialRadius} 
              pathOptions={{ color: 'var(--primary)', fillColor: 'var(--primary)', fillOpacity: 0.2 }} 
            />
          </>
        )}
      </MapContainer>
    </div>
  );
}
