'use client';

import { useEffect, useState, useCallback } from 'react';

interface LocationData {
  latitude?: number;
  longitude?: number;
  trackingType: 'GPS' | 'PROVIDER' | 'OFFLINE';
}

export function DualSyncHeartbeat() {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const sendHeartbeat = useCallback(async (locationData: LocationData) => {
    try {
      let ipInfo = null;

      if (locationData.trackingType === 'PROVIDER') {
        try {
          const ipRes = await fetch('https://ipapi.co/json/');
          if (ipRes.ok) {
            ipInfo = await ipRes.json();
          }
        } catch (e) {
          console.error('IP lookup failed:', e);
        }
      }

      await fetch('/api/dualsync/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: locationData.latitude,
          longitude: locationData.longitude,
          trackingType: locationData.trackingType,
          ipAddress: ipInfo?.ip || null,
          ispName: ipInfo?.org || ipInfo?.asn || null,
          city: ipInfo?.city || null,
          region: ipInfo?.region || ipInfo?.region_name || null
        })
      });
    } catch (e) {
      console.error('Heartbeat failed:', e);
    }
  }, []);

  const getLocation = useCallback(() => {
    if (!navigator.geolocation) {
      // No GPS available, use IP-based tracking
      sendHeartbeat({ trackingType: 'PROVIDER' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        sendHeartbeat({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          trackingType: 'GPS'
        });
      },
      (error) => {
        console.log('GPS error:', error.message);
        // Fall back to IP-based tracking
        sendHeartbeat({ trackingType: 'PROVIDER' });
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes cache
      }
    );
  }, [sendHeartbeat]);

  useEffect(() => {
    if (!isClient) return;

    // Initial heartbeat
    getLocation();

    // Periodic heartbeat every 5 minutes
    const interval = setInterval(getLocation, 5 * 60 * 1000);

    // Also update when app comes to foreground
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        getLocation();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isClient, getLocation]);

  return null; // This component doesn't render anything
}