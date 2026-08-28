'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FilterId, FILTERS, supportsCanvasFilter } from './videoFilters';

// Cap the processing resolution. Filtering a 1080p frame every tick is wasteful
// on phones; 640px on the long edge looks fine for a video call and stays cheap.
const MAX_DIM = 640;
// Target capture FPS for the filtered canvas stream.
const CAPTURE_FPS = 30;

// Minimal typings for the (still non-standard) rVFC API.
type RVFCVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

/**
 * Manages an optional GPU-accelerated video filter on top of the local camera
 * track for a WebRTC call.
 *
 * Design for performance:
 *  - When the active filter is 'none' we send the *raw* camera track directly
 *    and run no processing at all (zero CPU cost).
 *  - When a filter is active we draw the camera frames onto a canvas using
 *    `ctx.filter` (handled by the GPU), capture that canvas as a stream, and
 *    swap it onto the RTCRtpSender via `replaceTrack` (no renegotiation).
 *  - The draw loop uses `requestVideoFrameCallback` so we only paint when the
 *    camera actually produces a new frame, falling back to rAF elsewhere.
 */
export function useVideoFilter() {
  const [filterId, setFilterId] = useState<FilterId>('none');
  // The stream the local <video> preview should display (raw or filtered).
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);

  const rawStreamRef = useRef<MediaStream | null>(null);
  const senderRef = useRef<RTCRtpSender | null>(null);
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const processedStreamRef = useRef<MediaStream | null>(null);

  const runningRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const rvfcRef = useRef<number | null>(null);
  const filterCssRef = useRef('');

  const drawOnce = useCallback(() => {
    const v = hiddenVideoRef.current;
    const canvas = canvasRef.current;
    if (!v || !canvas) return;
    const vw = v.videoWidth;
    const vh = v.videoHeight;
    if (!vw || !vh) return;

    const scale = Math.min(1, MAX_DIM / Math.max(vw, vh));
    const cw = Math.round(vw * scale);
    const ch = Math.round(vh * scale);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.filter = filterCssRef.current || 'none';
    ctx.drawImage(v, 0, 0, cw, ch);
  }, []);

  const schedule = useCallback(() => {
    const v = hiddenVideoRef.current as RVFCVideo | null;
    if (!runningRef.current || !v) return;
    if (typeof v.requestVideoFrameCallback === 'function') {
      rvfcRef.current = v.requestVideoFrameCallback(() => {
        drawOnce();
        schedule();
      });
    } else {
      rafRef.current = requestAnimationFrame(() => {
        drawOnce();
        schedule();
      });
    }
  }, [drawOnce]);

  const stopLoop = useCallback(() => {
    runningRef.current = false;
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const v = hiddenVideoRef.current as RVFCVideo | null;
    if (v && rvfcRef.current != null && typeof v.cancelVideoFrameCallback === 'function') {
      v.cancelVideoFrameCallback(rvfcRef.current);
      rvfcRef.current = null;
    }
  }, []);

  const startLoop = useCallback(() => {
    if (runningRef.current) return;
    runningRef.current = true;
    schedule();
  }, [schedule]);

  // Wire the hook to the live call: the raw camera stream and the outbound
  // video sender. Call once the RTCPeerConnection is set up.
  const register = useCallback(
    (rawStream: MediaStream, sender: RTCRtpSender | null) => {
      rawStreamRef.current = rawStream;
      senderRef.current = sender;
      const v = hiddenVideoRef.current;
      if (v) {
        v.srcObject = rawStream;
        v.muted = true;
        v.play().catch(() => {});
      }
      setPreviewStream(rawStream);
    },
    []
  );

  const applyFilter = useCallback(
    async (id: FilterId) => {
      setFilterId(id);

      const raw = rawStreamRef.current;
      const sender = senderRef.current;
      if (!raw) return;
      const rawVideoTrack = raw.getVideoTracks()[0];
      if (!rawVideoTrack) return;

      // No filter (or unsupported browser) -> send raw camera, stop processing.
      if (id === 'none' || !supportsCanvasFilter()) {
        stopLoop();
        filterCssRef.current = '';
        if (sender && sender.track !== rawVideoTrack) {
          await sender.replaceTrack(rawVideoTrack).catch(() => {});
        }
        setPreviewStream(raw);
        return;
      }

      // Filter active -> run the canvas pipeline and send the canvas track.
      filterCssRef.current = FILTERS[id].css;
      startLoop();

      if (!processedStreamRef.current) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        processedStreamRef.current = canvas.captureStream(CAPTURE_FPS);
      }

      const canvasTrack = processedStreamRef.current.getVideoTracks()[0];
      if (sender && canvasTrack && sender.track !== canvasTrack) {
        await sender.replaceTrack(canvasTrack).catch(() => {});
      }
      setPreviewStream(processedStreamRef.current);
    },
    [startLoop, stopLoop]
  );

  // Swap the underlying camera track (e.g. front ↔ back on mobile) while
  // keeping the filter pipeline intact. The raw stream object identity is
  // preserved so callers holding a ref to it (localStreamRef) stay valid.
  const swapCameraTrack = useCallback(
    async (newTrack: MediaStreamTrack) => {
      const raw = rawStreamRef.current;
      const sender = senderRef.current;
      if (!raw) return;

      const old = raw.getVideoTracks()[0];
      if (old) {
        raw.removeTrack(old);
        old.stop();
      }
      raw.addTrack(newTrack);

      // Re-point the hidden processing video at the (same) raw stream so the
      // canvas loop keeps drawing the new track.
      const v = hiddenVideoRef.current;
      if (v) {
        v.srcObject = raw;
        v.muted = true;
        v.play().catch(() => {});
      }

      // No active filter → the sender was carrying the raw track directly, so
      // point it at the new one. With a filter active the sender carries the
      // canvas track, which now paints the new camera automatically.
      if (filterId === 'none' || !supportsCanvasFilter()) {
        if (sender && sender.track !== newTrack) {
          await sender.replaceTrack(newTrack).catch(() => {});
        }
        setPreviewStream(raw);
      }
    },
    [filterId]
  );

  // Tear down on unmount.
  useEffect(() => {
    return () => {
      stopLoop();
      processedStreamRef.current?.getTracks().forEach((t) => t.stop());
      processedStreamRef.current = null;
    };
  }, [stopLoop]);

  return {
    filterId,
    applyFilter,
    register,
    swapCameraTrack,
    previewStream,
    hiddenVideoRef,
    canvasRef,
  };
}
