// Shared media constraints for the DualSync live chat.
// Keep these in sync with firestore.rules and storage.rules.

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB per image
export const VIDEO_MAX_BYTES = 20 * 1024 * 1024; // 20 MB per video
export const AUDIO_MAX_BYTES = 20 * 1024 * 1024; // 20 MB per voice note

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif'
];

export const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export const ACCEPTED_AUDIO_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/aac'
];

export type MediaKind = 'image' | 'video' | 'audio';

export interface MediaValidationResult {
  ok: boolean;
  kind?: MediaKind;
  error?: string;
}

/** Human-readable size, e.g. "5 MB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/** Validate a file against the per-message type/size limits. */
export function validateMediaFile(file: File): MediaValidationResult {
  const isImage = ACCEPTED_IMAGE_TYPES.includes(file.type);
  const isVideo = ACCEPTED_VIDEO_TYPES.includes(file.type);
  // MediaRecorder often appends codecs, e.g. "audio/webm;codecs=opus".
  const baseType = file.type.split(';')[0].trim();
  const isAudio =
    ACCEPTED_AUDIO_TYPES.includes(file.type) ||
    ACCEPTED_AUDIO_TYPES.includes(baseType);

  if (!isImage && !isVideo && !isAudio) {
    return { ok: false, error: 'Hanya gambar, video, atau audio yang didukung.' };
  }

  if (isImage && file.size > IMAGE_MAX_BYTES) {
    return {
      ok: false,
      error: `Ukuran gambar maksimal ${formatBytes(IMAGE_MAX_BYTES)}.`
    };
  }

  if (isVideo && file.size > VIDEO_MAX_BYTES) {
    return {
      ok: false,
      error: `Ukuran video maksimal ${formatBytes(VIDEO_MAX_BYTES)}.`
    };
  }

  if (isAudio && file.size > AUDIO_MAX_BYTES) {
    return {
      ok: false,
      error: `Ukuran audio maksimal ${formatBytes(AUDIO_MAX_BYTES)}.`
    };
  }

  return {
    ok: true,
    kind: isImage ? 'image' : isVideo ? 'video' : 'audio'
  };
}

/**
 * Pick the first MediaRecorder mime type supported by the browser from a list
 * of candidates. Returns undefined so the browser can fall back to its default.
 */
export function pickSupportedMimeType(candidates: string[]): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return candidates.find((type) => {
    try {
      return MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  });
}
