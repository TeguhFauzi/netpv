'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, Square, Trash2, Send, Loader2 } from 'lucide-react';
import { pickSupportedMimeType, AUDIO_MAX_BYTES, formatBytes } from '@/lib/chatMedia';

// Keep voice notes short enough to stay under the upload limit.
const MAX_DURATION_SEC = 120;

interface VoiceNoteRecorderProps {
  /** Fired with the recorded audio file when the user taps send. */
  onCapture: (file: File) => void;
  /** Cancel and close the recorder. */
  onClose: () => void;
}

type Phase = 'recording' | 'preview';

/**
 * Compact voice-note recorder shown inline above the chat composer.
 * Starts recording immediately on mount (mic permission permitting).
 */
export function VoiceNoteRecorder({ onCapture, onClose }: VoiceNoteRecorderProps) {
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [phase, setPhase] = useState<Phase>('recording');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const beginRecording = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType([
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg'
      ]);

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        clearTimer();
        stopStream();
        const type = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type });

        if (file.size > AUDIO_MAX_BYTES) {
          setError(`Rekaman terlalu besar (maks ${formatBytes(AUDIO_MAX_BYTES)}).`);
          return;
        }
        setRecordedFile(file);
        setPreviewUrl(URL.createObjectURL(blob));
        setPhase('preview');
      };

      recorderRef.current = recorder;
      recorder.start();
      setElapsed(0);
      setPhase('recording');

      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          const next = prev + 1;
          if (next >= MAX_DURATION_SEC && recorderRef.current?.state === 'recording') {
            recorderRef.current.stop();
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      console.error('Mic getUserMedia failed:', err);
      setError('Tidak bisa mengakses mikrofon. Berikan izin lalu coba lagi.');
    }
  }, [clearTimer, stopStream]);

  // Start on mount.
  useEffect(() => {
    beginRecording();
    return () => {
      clearTimer();
      stopStream();
      if (recorderRef.current?.state === 'recording') {
        recorderRef.current.stop();
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopRecording = useCallback(() => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    }
  }, []);

  const discard = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    onClose();
  }, [previewUrl, onClose]);

  const send = useCallback(() => {
    if (recordedFile) onCapture(recordedFile);
  }, [recordedFile, onCapture]);

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  if (error) {
    return (
      <div className="px-4 py-3 border-t border-red-100 bg-red-50 flex items-center justify-between gap-2">
        <span className="text-xs text-red-600">{error}</span>
        <button
          type="button"
          onClick={discard}
          className="text-xs font-semibold text-red-700 hover:underline"
        >
          Tutup
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 py-3 border-t border-gray-100 bg-gray-50 flex items-center gap-3">
      {phase === 'recording' ? (
        <>
          <span className="flex items-center gap-2 text-sm text-gray-700 font-medium flex-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            Merekam suara… {fmt(elapsed)}
          </span>
          <button
            type="button"
            onClick={discard}
            className="p-2 rounded-full text-gray-500 hover:bg-gray-200"
            aria-label="Batal"
          >
            <Trash2 size={18} />
          </button>
          <button
            type="button"
            onClick={stopRecording}
            className="p-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white"
            aria-label="Berhenti merekam"
          >
            <Square size={16} fill="currentColor" />
          </button>
        </>
      ) : (
        <>
          {previewUrl && (
            <audio src={previewUrl} controls className="flex-1 h-9" />
          )}
          <button
            type="button"
            onClick={discard}
            className="p-2 rounded-full text-gray-500 hover:bg-gray-200"
            aria-label="Hapus rekaman"
          >
            <Trash2 size={18} />
          </button>
          <button
            type="button"
            onClick={send}
            className="p-2.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white"
            aria-label="Kirim voice note"
          >
            <Send size={16} />
          </button>
        </>
      )}
    </div>
  );
}

export const MicIcon = Mic;
export const VoiceNoteLoading = () => <Loader2 className="animate-spin" size={16} />;
