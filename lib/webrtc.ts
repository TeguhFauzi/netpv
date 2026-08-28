// WebRTC configuration for DualSync video calls.
//
// We use free public STUN servers only. STUN is enough for peers on the same
// network / permissive NATs (e.g. two people on home WiFi). For strict mobile
// NATs a TURN relay would be required — that can be added later purely via env
// vars, without touching the calling code.
//
// To enable TURN later, set these in `.env.local`:
//   NEXT_PUBLIC_TURN_URL=turn:host:3478
//   NEXT_PUBLIC_TURN_USERNAME=...
//   NEXT_PUBLIC_TURN_CREDENTIAL=...

export function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
      ],
    },
  ];

  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  const turnUser = process.env.NEXT_PUBLIC_TURN_USERNAME;
  const turnCred = process.env.NEXT_PUBLIC_TURN_CREDENTIAL;

  if (turnUrl && turnUser && turnCred) {
    servers.push({
      urls: turnUrl,
      username: turnUser,
      credential: turnCred,
    });
  }

  return servers;
}

export const rtcConfig: RTCConfiguration = {
  iceServers: getIceServers(),
  iceCandidatePoolSize: 10,
  // Let the browser bundle all media on a single transport for efficiency.
  bundlePolicy: 'max-bundle',
};

// High-quality capture constraints for the camera. We ask for 720p@30 by
// default (good balance of clarity vs. bandwidth) but allow up to 1080p.
//
// NOTE: this static object is landscape (width > height). Prefer
// `getCameraConstraints()` below, which adapts to the device orientation so a
// portrait phone captures a portrait frame (fills the screen, no black bars)
// while a desktop keeps a landscape frame.
export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: {
    facingMode: 'user',
    width: { ideal: 1280, max: 1920 },
    height: { ideal: 720, max: 1080 },
    frameRate: { ideal: 30, max: 30 },
  },
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
};

// Shared audio processing config (echo cancellation etc.).
const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

/**
 * Build camera constraints that match the current device orientation.
 *
 * The core fix for "black bars / cropped frame": a phone held in portrait must
 * capture a *portrait* video (e.g. 720×1280) so it naturally fills a portrait
 * screen. A desktop/laptop keeps the usual landscape 16:9. We derive the target
 * aspect ratio from the actual screen so the captured frame lines up with the
 * viewport and `object-cover` never has to crop much.
 */
export function getCameraConstraints(
  facingMode: 'user' | 'environment' = 'user'
): MediaStreamConstraints {
  let portrait = false;
  if (typeof window !== 'undefined') {
    if (typeof window.matchMedia === 'function') {
      portrait = window.matchMedia('(orientation: portrait)').matches;
    } else {
      portrait = window.innerHeight >= window.innerWidth;
    }
  }

  const video: MediaTrackConstraints = portrait
    ? {
        facingMode,
        width: { ideal: 720, max: 1080 },
        height: { ideal: 1280, max: 1920 },
        aspectRatio: { ideal: 9 / 16 },
        frameRate: { ideal: 30, max: 30 },
      }
    : {
        facingMode,
        width: { ideal: 1280, max: 1920 },
        height: { ideal: 720, max: 1080 },
        aspectRatio: { ideal: 16 / 9 },
        frameRate: { ideal: 30, max: 30 },
      };

  return { video, audio: AUDIO_CONSTRAINTS };
}

/**
 * Feature-detect screen sharing. `getDisplayMedia` is absent on most mobile
 * browsers (iOS Safari, Android Chrome), so callers can hide the Share Screen
 * control instead of showing a button that throws when tapped.
 */
export function supportsScreenShare(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getDisplayMedia === 'function'
  );
}

/** Audio-only constraints (used for voice calls). */
export function getAudioOnlyConstraints(): MediaStreamConstraints {
  return { video: false, audio: AUDIO_CONSTRAINTS };
}

// Screen-share capture: prioritise resolution/detail and a higher frame rate so
// text and motion stay crisp.
export const SCREEN_CONSTRAINTS: DisplayMediaStreamOptions = {
  video: {
    frameRate: { ideal: 30, max: 60 },
    width: { ideal: 1920, max: 2560 },
    height: { ideal: 1080, max: 1440 },
  },
  audio: true,
};

// Target max bitrates (bits per second). Generous values keep the video sharp
// with minimal compression; the browser scales down only if the network can't
// keep up.
const CAMERA_MAX_BITRATE = 2_500_000; // ~2.5 Mbps for 720p camera
const SCREEN_MAX_BITRATE = 6_000_000; // ~6 Mbps for crisp screen share

/**
 * Apply high-quality encoding parameters to an outbound video sender.
 * - Raises the max bitrate so the browser stops over-compressing.
 * - For screen share we hint `content-hint: detail` + prioritise resolution
 *   (keep text readable); for camera we prioritise a smooth frame rate.
 */
export async function tuneVideoSender(
  sender: RTCRtpSender | null,
  kind: 'camera' | 'screen'
): Promise<void> {
  if (!sender) return;

  // Content hints steer the encoder toward the right tradeoff.
  if (sender.track) {
    // 'detail' preserves sharpness (great for screen text); 'motion' keeps
    // camera video fluid.
    (sender.track as MediaStreamTrack & { contentHint?: string }).contentHint =
      kind === 'screen' ? 'detail' : 'motion';
  }

  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    const maxBitrate = kind === 'screen' ? SCREEN_MAX_BITRATE : CAMERA_MAX_BITRATE;
    params.encodings.forEach((enc) => {
      enc.maxBitrate = maxBitrate;
      // Don't let the browser drop resolution to save bandwidth; we favour
      // clarity. (For screen share especially.)
      if (kind === 'screen') {
        enc.scaleResolutionDownBy = 1;
      }
      enc.networkPriority = 'high';
    });
    // Prefer maintaining resolution over frame rate for screen share, and the
    // reverse for camera, so quality degrades gracefully under load.
    params.degradationPreference =
      kind === 'screen' ? 'maintain-resolution' : 'maintain-framerate';
    await sender.setParameters(params);
  } catch {
    /* setParameters can throw on some browsers; ignore and use defaults */
  }
}
