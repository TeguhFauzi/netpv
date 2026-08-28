// Level 1 video filters for DualSync calls.
//
// Performance note: every filter here is expressed as a CSS filter string that
// the browser applies on the GPU via `CanvasRenderingContext2D.filter`. This is
// dramatically cheaper than per-pixel manipulation in JS and keeps mobile
// devices cool. Heavier effects (virtual background, face AR) would use
// MediaPipe and can be layered on top of this same canvas pipeline later.

export type FilterId =
  | 'none'
  | 'cerah'
  | 'mulus'
  | 'bw'
  | 'sepia'
  | 'vintage'
  | 'dingin'
  | 'hangat';

export interface FilterPreset {
  id: FilterId;
  label: string;
  // CSS filter string. Empty means "pass through" (no processing).
  css: string;
}

export const FILTERS: Record<FilterId, FilterPreset> = {
  none: { id: 'none', label: 'Normal', css: '' },
  cerah: {
    id: 'cerah',
    label: 'Cerah',
    css: 'brightness(1.12) saturate(1.18) contrast(1.03)',
  },
  mulus: {
    // Light blur reads as skin-smoothing ("beauty") while staying cheap.
    id: 'mulus',
    label: 'Mulus',
    css: 'blur(0.8px) brightness(1.1) saturate(1.1) contrast(1.02)',
  },
  bw: { id: 'bw', label: 'B&W', css: 'grayscale(1) contrast(1.1)' },
  sepia: {
    id: 'sepia',
    label: 'Sepia',
    css: 'sepia(0.8) contrast(1.05) brightness(1.05)',
  },
  vintage: {
    id: 'vintage',
    label: 'Vintage',
    css: 'sepia(0.45) saturate(1.4) contrast(1.1) hue-rotate(-12deg)',
  },
  dingin: {
    id: 'dingin',
    label: 'Dingin',
    css: 'saturate(1.15) brightness(1.04) hue-rotate(14deg)',
  },
  hangat: {
    id: 'hangat',
    label: 'Hangat',
    css: 'saturate(1.2) brightness(1.06) sepia(0.2) hue-rotate(-8deg)',
  },
};

export const FILTER_LIST: FilterPreset[] = Object.values(FILTERS);

// Feature-detect GPU canvas filtering. Some older browsers lack ctx.filter;
// in that case we transparently fall back to "no filter processing".
export function supportsCanvasFilter(): boolean {
  if (typeof document === 'undefined') return false;
  const ctx = document.createElement('canvas').getContext('2d');
  return !!ctx && 'filter' in ctx;
}
