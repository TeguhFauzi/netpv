'use client';

// HTML5 video surface for the Watch Party `html5` provider.
//
// Plays a DIRECT media URL (no iframe, so it's free of X-Frame-Options / CSP
// embedding limits). It transparently supports:
//   • progressive files: .mp4 / .webm / .ogg  -> native <video src>
//   • HTTP Live Streaming: .m3u8              -> hls.js (or Safari native HLS)
//
// The <video> element is exposed via a forwarded ref so the parent
// (WatchPartyPlayer) keeps full ownership of the PLAY/PAUSE/SEEK sync engine,
// subtitle injection and heartbeat — this component only wires the media source.

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type VideoHTMLAttributes,
} from 'react';
import Hls from 'hls.js';

interface Html5VideoPlayerProps
  extends Omit<VideoHTMLAttributes<HTMLVideoElement>, 'src'> {
  /** Direct media URL (.mp4 / .webm / .m3u8 …). */
  src: string | null | undefined;
}

function isHlsSource(url: string): boolean {
  // Strip query/hash before testing the extension.
  const clean = url.split(/[?#]/)[0].toLowerCase();
  return clean.endsWith('.m3u8');
}

export const Html5VideoPlayer = forwardRef<HTMLVideoElement, Html5VideoPlayerProps>(
  function Html5VideoPlayer({ src, ...videoProps }, forwardedRef) {
    const localRef = useRef<HTMLVideoElement>(null);

    // Expose the underlying <video> to the parent's ref (function or object).
    useImperativeHandle(forwardedRef, () => localRef.current as HTMLVideoElement, []);

    useEffect(() => {
      const video = localRef.current;
      if (!video || !src) return;

      // --- HLS (.m3u8) -----------------------------------------------------
      if (isHlsSource(src)) {
        // Safari (and some iOS webviews) play HLS natively — prefer that.
        if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = src;
          return;
        }

        if (Hls.isSupported()) {
          const hls = new Hls({
            // Keep latency low for a shared session; let drift-correction seek.
            enableWorker: true,
            lowLatencyMode: false,
          });
          hls.loadSource(src);
          hls.attachMedia(video);
          return () => {
            hls.destroy();
          };
        }

        // Last resort: hand the URL to the element and hope the OS handles it.
        video.src = src;
        return;
      }

      // --- Progressive file (.mp4 / .webm / …) -----------------------------
      video.src = src;
      return () => {
        // Release the source so switching movies doesn't keep buffering.
        video.removeAttribute('src');
        video.load();
      };
    }, [src]);

    return <video ref={localRef} {...videoProps} />;
  }
);
