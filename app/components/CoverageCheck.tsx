'use client';

import { useState } from 'react';
import { MapPin, Search, LocateFixed, Loader2 } from 'lucide-react';
import { useTranslation } from '../providers/TranslationProvider';

export default function CoverageCheck() {
  const [query, setQuery] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [result, setResult] = useState<{ found: boolean; message: string } | null>(null);
  const [locationDetail, setLocationDetail] = useState('');
  const dict = useTranslation();
  const t = dict.coverage;

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      alert(t.geo_not_supported);
      return;
    }

    setIsLocating(true);
    setResult(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          // Reverse geocode using OpenStreetMap Nominatim (free, no API key)
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1`,
            { headers: { 'Accept-Language': 'id' } }
          );
          const data = await res.json();

          const address = data.address || {};
          const suburb = address.suburb || address.village || address.hamlet || '';
          const city = address.city || address.town || address.county || address.municipality || '';
          const state = address.state || '';
          const postcode = address.postcode || '';

          const parts = [suburb, city, state, postcode].filter(Boolean);
          const locationString = parts.join(', ');

          setQuery(locationString || data.display_name || `${latitude}, ${longitude}`);
          setLocationDetail(`📍 ${data.display_name || `${latitude}, ${longitude}`}`);
        } catch {
          setQuery(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
          setLocationDetail(`📍 Koordinat: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
        } finally {
          setIsLocating(false);
        }
      },
      (error) => {
        setIsLocating(false);
        switch (error.code) {
          case error.PERMISSION_DENIED:
            alert(t.geo_denied);
            break;
          case error.POSITION_UNAVAILABLE:
            alert(t.geo_unavailable);
            break;
          case error.TIMEOUT:
            alert(t.geo_timeout);
            break;
          default:
            alert(t.geo_error);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleCheckCoverage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    // Simulate coverage check (in production, this would query the database)
    const coveredAreas = ['jakarta', 'bandung', 'surabaya', 'depok', 'tangerang', 'bekasi', 'bogor', 'semarang', 'yogyakarta', 'malang'];
    const isAvailable = coveredAreas.some((area) => query.toLowerCase().includes(area));

    setResult({
      found: isAvailable,
      message: isAvailable
        ? t.available_msg.replace('%s', query)
        : t.unavailable_msg.replace('%s', query),
    });
  };

  return (
    <div className="mx-auto max-w-3xl text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 mb-6">
        <MapPin className="h-8 w-8 text-blue-600" />
      </div>
      <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{t.title}</h2>
      <p className="mt-4 text-lg text-slate-600">
        {t.desc}
      </p>

      <form className="mt-8 flex flex-col gap-3 max-w-lg mx-auto" onSubmit={handleCheckCoverage}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-auto">
            <input
              type="text"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setResult(null); }}
              placeholder={t.placeholder}
              className="w-full rounded-full border-0 px-5 py-4 pr-12 text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-inset focus:ring-blue-600 text-base"
              required
            />
            <button
              type="button"
              onClick={handleGeolocate}
              disabled={isLocating}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors disabled:opacity-50"
              title={t.detect_location}
            >
              {isLocating ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <LocateFixed className="h-5 w-5" />
              )}
            </button>
          </div>
          <button
            type="submit"
            className="flex-none rounded-full bg-slate-900 px-8 py-4 text-sm font-semibold text-white shadow-sm hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 transition-colors flex items-center justify-center gap-2"
          >
            <Search className="h-4 w-4" />
            {t.check_btn}
          </button>
        </div>

        {locationDetail && (
          <p className="text-sm text-slate-500 text-left px-2 mt-1">{locationDetail}</p>
        )}
      </form>

      {result && (
        <div
          className={`mt-6 max-w-lg mx-auto rounded-2xl p-6 text-left transition-all animate-in fade-in ${
            result.found
              ? 'bg-green-50 border border-green-200'
              : 'bg-amber-50 border border-amber-200'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                result.found ? 'bg-green-100' : 'bg-amber-100'
              }`}
            >
              {result.found ? (
                <svg className="h-5 w-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="h-5 w-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01M12 3a9 9 0 100 18 9 9 0 000-18z" />
                </svg>
              )}
            </div>
            <div>
              <h4 className={`font-semibold ${result.found ? 'text-green-800' : 'text-amber-800'}`}>
                {result.found ? t.available_title : t.unavailable_title}
              </h4>
              <p className={`mt-1 text-sm ${result.found ? 'text-green-700' : 'text-amber-700'}`}>
                {result.message}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
