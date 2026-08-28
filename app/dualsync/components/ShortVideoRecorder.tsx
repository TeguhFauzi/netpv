'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Video,
  X,
  Circle,
  Square,
  RefreshCw,
  Send,
  Loader2,
  SwitchCamera
} from 'lucide-react';
import { pickSupportedMimeType, VIDEO_MAX_BYTES, formatBytes } from '@/lib/chatMedia';

// Hard cap on short-video length so we stay well under the 20 MB upload limit.
const MAX_DURATION_SEC = 30;

interface ShortVideoRecorderProps {
  /** Called with the finished recording. Parent handles the upload/send. */
  onCapture: (file: File) => void;
  /** Close the recorder without sending. */
  onClose: () => void;
}

type Phase = 'idle' | 'recording' | 'preview';

/**
 * Full-screen overlay that opens the camera (front-facing by default),
 * records a short video, then lets the user review + send or re-record.
 */
export function ShortVideoRecorder({ onCapture, onClose }: ShortVideoRecorderProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [phase, setPhase] = useState<Phase>('idle');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Open (or re-open) the camera stream for the current facing mode.
  const openCamera = useCallback(async () => {
    setError(null);
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
        audio: true
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        await videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      console.error('getUserMedia failed:', err);
      setError(
        'Tidak bisa mengakses kamera. Pastikan izin kamera & mikrofon diberikan.'
      );
    }
  }, [facingMode, stopStream]);

  // Open the live preview whenever we are in idle phase / switch cameras.
  useEffect(() => {
    if (phase === 'idle') {
      openCamera();
    }
    return () => {
      // On unmount only.
    };
  }, [phase, openCamera]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      clearTimer();
      stopStream();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) return;

    chunksRef.current = [];
    const mimeType = pickSupportedMimeType([
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4'
    ]);

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );
    } catch (err) {
      console.error('MediaRecorder init failed:', err);
      setError('Perekaman video tidak didukung di browser ini.');
      return;
    }

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      clearTimer();
      const type = recorder.mimeType || 'video/webm';
      const blob = new Blob(chunksRef.current, { type });
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      const file = new File([blob], `short-video-${Date.now()}.${ext}`, { type });

      if (file.size > VIDEO_MAX_BYTES) {
        setError(`Video terlalu besar (maks ${formatBytes(VIDEO_MAX_BYTES)}).`);
        setPhase('idle');
        return;
      }

      const url = URL.createObjectURL(blob);
      setRecordedFile(file);
      setPreviewUrl(url);
      setPhase('preview');
      // Stop the live camera; we now show the recorded clip.
      stopStream();
    };

    recorderRef.current = recorder;
    recorder.start();
    setElapsed(0);
    setPhase('recording');

    timerRef.current = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1;
        if (next >= MAX_DURATION_SEC) {
          // Auto-stop at the limit.
          if (recorderRef.current?.state === 'recording') {
            recorderRef.current.stop();
          }
        }
        return next;
      });
    }, 1000);
  }, [clearTimer, stopStream]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    }
  }, []);

  const retake = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setRecordedFile(null);
    setElapsed(0);
    setPhase('idle');
  }, [previewUrl]);

  const send = useCallback(() => {
    if (recordedFile) {
      onCapture(recordedFile);
    }
  }, [recordedFile, onCapture]);

  const flipCamera = useCallback(() => {
    setFacingMode((m) => (m === 'user' ? 'environment' : 'user'));
  }, []);

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Video size={16} /> Short Video
        </span>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full hover:bg-white/10"
          aria-label="Tutup"
        >
          <X size={20} />
        </button>
      </div>

      {/* Camera / preview area */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        {error ? (
          <div className="px-6 text-center text-white">
            <p className="text-sm text-red-300">{error}</p>
            <button
              type="button"
              onClick={openCamera}
              className="mt-4 inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl text-sm"
            >
              <RefreshCw size={14} /> Coba lagi
            </button>
          </div>
        ) : phase === 'preview' && previewUrl ? (
          <video
            src={previewUrl}
            controls
            autoPlay
            playsInline
            className="max-h-full max-w-full"
          />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            // Mirror the front camera like a selfie view.
            className={`max-h-full max-w-full ${
              facingMode === 'user' ? 'scale-x-[-1]' : ''
            }`}
          />
        )}

        {/* Recording indicator */}
        {phase === 'recording' && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/50 text-white px-3 py-1.5 rounded-full text-xs font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            {fmt(elapsed)} / {fmt(MAX_DURATION_SEC)}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="px-6 py-6 flex items-center justify-center gap-8">
        {phase === 'idle' && !error && (
          <>
            <div className="w-12" />
            <button
              type="button"
              onClick={startRecording}
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center ring-4 ring-white/30"
              aria-label="Mulai merekam"
            >
              <Circle size={28} className="text-white" fill="white" />
            </button>
            <button
              type="button"
              onClick={flipCamera}
              className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              aria-label="Ganti kamera"
            >
              <SwitchCamera size={20} />
            </button>
          </>
        )}

        {phase === 'recording' && (
          <button
            type="button"
            onClick={stopRecording}
            className="w-16 h-16 rounded-full bg-white flex items-center justify-center ring-4 ring-red-500/50"
            aria-label="Berhenti merekam"
          >
            <Square size={26} className="text-red-600" fill="currentColor" />
          </button>
        )}

        {phase === 'preview' && (
          <>
            <button
              type="button"
              onClick={retake}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-5 py-3 rounded-xl text-sm font-semibold"
            >
              <RefreshCw size={16} /> Rekam ulang
            </button>
            <button
              type="button"
              onClick={send}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-3 rounded-xl text-sm font-semibold"
            >
              <Send size={16} /> Kirim
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// Re-export for optional standalone loading states.
export const ShortVideoRecorderLoading = () => (
  <div className="fixed inset-0 z-50 bg-black flex items-center justify-center text-white">
    <Loader2 className="animate-spin" />
  </div>
);
