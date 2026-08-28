'use client';

import { useEffect, useRef, useState } from 'react';

// Speaking detection via the Web Audio API.
//
// We tap the stream with an AnalyserNode and compute a smoothed RMS volume.
// This is cheap (no per-sample JS on the audio thread) and lets us light up a
// "speaking" ring like WhatsApp/Zoom. Works for both local mic and the remote
// stream.
//
// `enabled` lets callers pause analysis (e.g. audio muted) to save battery.
export function useAudioLevel(
  stream: MediaStream | null,
  enabled: boolean = true
) {
  const [speaking, setSpeaking] = useState(false);
  const [level, setLevel] = useState(0); // 0..1 smoothed volume
  const rafRef = useRef<number | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const smoothedRef = useRef(0);

  useEffect(() => {
    if (!stream || !enabled) {
      setSpeaking(false);
      setLevel(0);
      return;
    }
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    let cancelled = false;

    type WindowWithWebkitAudio = Window & { webkitAudioContext?: typeof AudioContext };
    const AudioCtx =
      window.AudioContext ||
      (window as WindowWithWebkitAudio).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    ctxRef.current = ctx;
    const source = ctx.createMediaStreamSource(stream);
    sourceRef.current = source;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.6;
    analyserRef.current = analyser;
    source.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);
    // Speaking on/off with hysteresis to avoid flicker.
    const ON = 0.06;
    const OFF = 0.04;

    const tick = () => {
      if (cancelled) return;
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = data[i] / 255;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      // Smooth for a natural-feeling meter.
      smoothedRef.current = smoothedRef.current * 0.8 + rms * 0.2;
      const s = smoothedRef.current;
      setLevel(s);
      setSpeaking((prev) => (prev ? s > OFF : s > ON));
      rafRef.current = requestAnimationFrame(tick);
    };
    // Some browsers start the context suspended until a user gesture.
    ctx.resume().catch(() => {});
    tick();

    return () => {
      cancelled = true;
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      try {
        source.disconnect();
      } catch {
        /* ignore */
      }
      ctx.close().catch(() => {});
      ctxRef.current = null;
      analyserRef.current = null;
      sourceRef.current = null;
      smoothedRef.current = 0;
      setSpeaking(false);
      setLevel(0);
    };
  }, [stream, enabled]);

  return { speaking, level };
}
