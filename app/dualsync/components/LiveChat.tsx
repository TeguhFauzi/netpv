'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Send,
  MessageCircle,
  WifiOff,
  Paperclip,
  X,
  Loader2,
  Mic,
  Video,
  Phone,
  Video as VideoCam,
  Reply,
  Eye
} from 'lucide-react';
import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  addDoc,
  doc,
  setDoc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db, ensureFirebaseAuth } from '@/lib/firebase';
import { uploadToCloudinary } from '@/lib/cloudinary';
import {
  validateMediaFile,
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_VIDEO_TYPES,
  IMAGE_MAX_BYTES,
  VIDEO_MAX_BYTES,
  formatBytes,
  MediaKind
} from '@/lib/chatMedia';
import { ShortVideoRecorder } from './ShortVideoRecorder';
import { VoiceNoteRecorder } from './VoiceNoteRecorder';
import { MessageBubble, ChatMessage, ReplyQuote } from './MessageBubble';
import { useRealtime } from '../RealtimeContext';

interface LiveChatProps {
  coupleId: string;
  myUserId: string;
  partnerId: string | null;
  partnerName: string | null;
}

// Partner's read/delivery receipts, used to render WA-style check marks.
interface PartnerReceipts {
  lastDeliveredAt: Date | null;
  lastReadAt: Date | null;
}

type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read';

const ACCEPT_ATTR = [...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_VIDEO_TYPES].join(',');

// How long a typing signal stays "fresh" before we treat it as stale.
const TYPING_TTL_MS = 6000;
// Stop broadcasting "typing" after this idle period.
const TYPING_IDLE_MS = 2500;

export function LiveChat({ coupleId, myUserId, partnerId, partnerName }: LiveChatProps) {
  const { startCall } = useRealtime();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isOnline, setIsOnline] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileKind, setFileKind] = useState<MediaKind | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [showVideoRecorder, setShowVideoRecorder] = useState(false);
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  // The message currently being replied to (quote composer).
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  // When attaching an image, allow marking it "view once".
  const [viewOnce, setViewOnce] = useState(false);
  // Partner is currently typing (fresh signal within TYPING_TTL_MS).
  const [partnerTyping, setPartnerTyping] = useState(false);
  // Partner's delivery / read receipts for rendering my message check marks.
  const [partnerReceipts, setPartnerReceipts] = useState<PartnerReceipts>({
    lastDeliveredAt: null,
    lastReadAt: null
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Tracks whether we've already broadcast an active "typing" flag, so we
  // don't spam Firestore on every keystroke.
  const typingActiveRef = useRef(false);
  const typingIdleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Track browser online/offline status. Firestore's persistent local cache
  // (configured in lib/firebase.ts) queues writes offline and replays them on
  // reconnect; here we just surface the connectivity state in the UI.
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    setIsOnline(navigator.onLine);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Revoke object URLs to avoid memory leaks.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Realtime subscription — replaces the previous 4s polling loop.
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      try {
        await ensureFirebaseAuth();
      } catch (err) {
        console.error('Firebase auth failed:', err);
        return;
      }
      if (cancelled) return;

      const q = query(
        collection(db, 'couples', coupleId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(500)
      );

      unsub = onSnapshot(
        q,
        { includeMetadataChanges: true },
        (snap) => {
          const docs: ChatMessage[] = snap.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt as Timestamp | null;
            const reply = data.replyTo as
              | { id: string; senderId: string; preview: string }
              | undefined;
            return {
              id: d.id,
              senderId: data.senderId as string,
              content: (data.content as string) ?? '',
              createdAt: ts ? ts.toDate() : null,
              mediaUrl: (data.mediaUrl as string | null) ?? null,
              mediaType: (data.mediaType as MediaKind | null) ?? null,
              deleted: !!data.deleted,
              type: (data.type as 'text' | 'call' | undefined) ?? 'text',
              callMode: data.callMode as 'audio' | 'video' | undefined,
              callStatus: data.callStatus as 'completed' | 'missed' | undefined,
              callDurationSec: (data.callDurationSec as number) ?? 0,
              viewOnce: !!data.viewOnce,
              viewOnceOpenedBy: (data.viewOnceOpenedBy as string[]) ?? [],
              replyTo: reply
                ? {
                    id: reply.id,
                    senderId: reply.senderId,
                    preview: reply.preview
                  }
                : null,
              // hasPendingWrites = written locally, not yet acked by the server
              pending: d.metadata.hasPendingWrites
            };
          });
          setMessages(docs);
          setIsOnline(!snap.metadata.fromCache);
        },
        (err) => {
          console.error('onSnapshot error:', err);
          setIsOnline(false);
        }
      );
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [coupleId]);

  // Auto-scroll to newest
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  // ---- Typing indicator: subscribe to partner's typing flag ----------------
  useEffect(() => {
    if (!partnerId) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    let staleTimer: ReturnType<typeof setTimeout> | undefined;

    const scheduleDecay = (updatedMs: number) => {
      if (staleTimer) clearTimeout(staleTimer);
      const remaining = updatedMs + TYPING_TTL_MS - Date.now();
      if (remaining <= 0) {
        setPartnerTyping(false);
        return;
      }
      staleTimer = setTimeout(() => setPartnerTyping(false), remaining);
    };

    (async () => {
      try {
        await ensureFirebaseAuth();
      } catch {
        return;
      }
      if (cancelled) return;

      unsub = onSnapshot(
        doc(db, 'couples', coupleId, 'typing', partnerId),
        (snap) => {
          const data = snap.data();
          if (!data) {
            setPartnerTyping(false);
            return;
          }
          const ts = data.updatedAt as Timestamp | null;
          const updated = ts ? ts.toDate().getTime() : 0;
          const fresh = Date.now() - updated < TYPING_TTL_MS;
          const typing = !!data.isTyping && fresh;
          setPartnerTyping(typing);
          // Auto-clear the indicator if no fresh signal arrives.
          if (typing) scheduleDecay(updated);
        },
        (err) => console.error('Typing onSnapshot error:', err)
      );
    })();

    return () => {
      cancelled = true;
      unsub?.();
      if (staleTimer) clearTimeout(staleTimer);
    };
  }, [coupleId, partnerId]);

  // ---- Read receipts: subscribe to partner's delivery/read timestamps ------
  useEffect(() => {
    if (!partnerId) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      try {
        await ensureFirebaseAuth();
      } catch {
        return;
      }
      if (cancelled) return;

      unsub = onSnapshot(
        doc(db, 'couples', coupleId, 'reads', partnerId),
        (snap) => {
          const data = snap.data();
          const deliveredTs = data?.lastDeliveredAt as Timestamp | null;
          const readTs = data?.lastReadAt as Timestamp | null;
          setPartnerReceipts({
            lastDeliveredAt: deliveredTs ? deliveredTs.toDate() : null,
            lastReadAt: readTs ? readTs.toDate() : null
          });
        },
        (err) => console.error('Reads onSnapshot error:', err)
      );
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [coupleId, partnerId]);

  // ---- Mark incoming messages as delivered + read -------------------------
  // Because the chat screen is only mounted when the user is viewing it, any
  // partner message we can see here is both delivered and read. We stamp both
  // timestamps whenever new partner messages arrive.
  useEffect(() => {
    const hasPartnerMsg = messages.some(
      (m) => m.senderId !== myUserId && !m.pending
    );
    if (!hasPartnerMsg) return;

    let cancelled = false;
    (async () => {
      try {
        await ensureFirebaseAuth();
      } catch {
        return;
      }
      if (cancelled) return;
      try {
        await setDoc(
          doc(db, 'couples', coupleId, 'reads', myUserId),
          {
            userId: myUserId,
            lastDeliveredAt: serverTimestamp(),
            lastReadAt: serverTimestamp()
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Failed to write read receipt:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [messages, coupleId, myUserId]);

  // Broadcast my own "typing" state (throttled). Called on input change.
  const broadcastTyping = useCallback(
    (typing: boolean) => {
      const write = async () => {
        try {
          await ensureFirebaseAuth();
          await setDoc(
            doc(db, 'couples', coupleId, 'typing', myUserId),
            { userId: myUserId, isTyping: typing, updatedAt: serverTimestamp() },
            { merge: true }
          );
        } catch (err) {
          console.error('Failed to write typing state:', err);
        }
      };

      if (typing) {
        if (!typingActiveRef.current) {
          typingActiveRef.current = true;
          write();
        }
        // Reset the idle timer on each keystroke.
        if (typingIdleTimer.current) clearTimeout(typingIdleTimer.current);
        typingIdleTimer.current = setTimeout(() => {
          typingActiveRef.current = false;
          write();
        }, TYPING_IDLE_MS);
      } else {
        if (typingIdleTimer.current) clearTimeout(typingIdleTimer.current);
        if (typingActiveRef.current) {
          typingActiveRef.current = false;
          write();
        }
      }
    },
    [coupleId, myUserId]
  );

  // Clear the typing flag when leaving the chat.
  useEffect(() => {
    return () => {
      if (typingIdleTimer.current) clearTimeout(typingIdleTimer.current);
      if (typingActiveRef.current) {
        typingActiveRef.current = false;
        setDoc(
          doc(db, 'couples', coupleId, 'typing', myUserId),
          { userId: myUserId, isTyping: false, updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(() => {});
      }
    };
  }, [coupleId, myUserId]);

  // Compute WA-style status for one of my own messages.
  const getMessageStatus = useCallback(
    (msg: ChatMessage): MessageStatus => {
      if (msg.pending || !msg.createdAt) return 'pending';
      const sentAt = msg.createdAt.getTime();
      if (
        partnerReceipts.lastReadAt &&
        partnerReceipts.lastReadAt.getTime() >= sentAt
      ) {
        return 'read';
      }
      if (
        partnerReceipts.lastDeliveredAt &&
        partnerReceipts.lastDeliveredAt.getTime() >= sentAt
      ) {
        return 'delivered';
      }
      return 'sent';
    },
    [partnerReceipts]
  );

  const clearAttachment = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setFileKind(null);
    setAttachError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const result = validateMediaFile(selected);
    if (!result.ok) {
      setAttachError(result.error || 'File tidak didukung.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setFileKind(result.kind || null);
    setPreviewUrl(URL.createObjectURL(selected));
    setAttachError(null);
  };

  // Build a short preview string used in reply quotes.
  const previewOf = useCallback((msg: ChatMessage): string => {
    if (msg.content) return msg.content;
    if (msg.mediaType === 'image') return '📷 Foto';
    if (msg.mediaType === 'video') return '🎥 Video';
    if (msg.mediaType === 'audio') return '🎤 Pesan suara';
    if (msg.type === 'call') return '📞 Panggilan';
    return 'Pesan';
  }, []);

  // Upload an optional media file to Cloudinary then write the message doc.
  // Shared by the text composer, the short-video recorder and the voice-note
  // recorder.
  const uploadAndSend = useCallback(
    async (opts: {
      caption: string;
      media?: { file: File; kind: MediaKind };
      replyQuote?: ReplyQuote | null;
      isViewOnce?: boolean;
    }) => {
      const { caption, media, replyQuote, isViewOnce } = opts;

      let mediaFields: {
        mediaUrl: string;
        mediaType: MediaKind;
        mediaPath: string;
        mediaSize: number;
      } | null = null;

      if (media) {
        setUploadProgress(0);
        const folder = `couples/${coupleId}/chat`;
        const uploaded = await uploadToCloudinary(media.file, folder, (percent) =>
          setUploadProgress(percent)
        );

        mediaFields = {
          mediaUrl: uploaded.url,
          // Prefer the kind we know locally (Cloudinary reports audio as 'video').
          mediaType: media.kind,
          mediaPath: uploaded.publicId,
          mediaSize: uploaded.bytes
        };
      }

      setUploadProgress(null);

      await addDoc(collection(db, 'couples', coupleId, 'messages'), {
        senderId: myUserId,
        content: caption.slice(0, 2000),
        type: 'text',
        createdAt: serverTimestamp(),
        ...(mediaFields || {}),
        ...(replyQuote
          ? {
              replyTo: {
                id: replyQuote.id,
                senderId: replyQuote.senderId,
                preview: replyQuote.preview.slice(0, 120)
              }
            }
          : {}),
        // View-once only makes sense for images.
        ...(isViewOnce && media?.kind === 'image'
          ? { viewOnce: true, viewOnceOpenedBy: [] }
          : {})
      });
    },
    [coupleId, myUserId]
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = input.trim();
    // Nothing to send.
    if (!content && !file) return;
    // Block double-send while an upload is running.
    if (uploadProgress !== null) return;

    const outgoingFile = file;
    const outgoingKind = fileKind;
    const caption = content;
    const outgoingReply: ReplyQuote | null = replyTo
      ? { id: replyTo.id, senderId: replyTo.senderId, preview: previewOf(replyTo) }
      : null;
    const outgoingViewOnce = viewOnce;

    setInput('');
    broadcastTyping(false);

    try {
      if (outgoingFile && outgoingKind) {
        // Re-validate right before upload (defensive).
        const check = validateMediaFile(outgoingFile);
        if (!check.ok) {
          setAttachError(check.error || 'File tidak didukung.');
          setInput(caption);
          return;
        }
      }

      clearAttachment();
      setReplyTo(null);
      setViewOnce(false);

      await uploadAndSend({
        caption,
        media:
          outgoingFile && outgoingKind
            ? { file: outgoingFile, kind: outgoingKind }
            : undefined,
        replyQuote: outgoingReply,
        isViewOnce: outgoingViewOnce
      });
    } catch (err) {
      console.error('Failed to send message:', err);
      setUploadProgress(null);
      setAttachError('Gagal mengirim. Coba lagi.');
      // Restore caption so the user doesn't lose it.
      setInput(caption);
    }
  };

  // ---- Message actions -----------------------------------------------------

  // Soft-delete ("hapus untuk semua"): keep the doc but strip its content and
  // mark it as a tombstone so both sides render "Pesan ini dihapus".
  const handleDelete = useCallback(
    async (msg: ChatMessage) => {
      try {
        await ensureFirebaseAuth();
        await updateDoc(doc(db, 'couples', coupleId, 'messages', msg.id), {
          deleted: true,
          content: '',
          mediaUrl: null,
          mediaType: null,
          replyTo: null,
          viewOnce: false
        });
      } catch (err) {
        console.error('Failed to delete message:', err);
      }
    },
    [coupleId]
  );

  // Open a view-once image: record that this user has seen it. Once both the
  // sender and viewer have opened it, the image can no longer be re-viewed.
  const handleOpenViewOnce = useCallback(
    async (msg: ChatMessage) => {
      if (msg.mediaUrl) {
        window.open(msg.mediaUrl, '_blank', 'noopener,noreferrer');
      }
      try {
        await ensureFirebaseAuth();
        await updateDoc(doc(db, 'couples', coupleId, 'messages', msg.id), {
          viewOnceOpenedBy: arrayUnion(myUserId)
        });
      } catch (err) {
        console.error('Failed to mark view-once opened:', err);
      }
    },
    [coupleId, myUserId]
  );

  // Called by the ShortVideoRecorder when the user confirms a clip.
  const handleVideoCapture = useCallback(
    async (videoFile: File) => {
      setShowVideoRecorder(false);
      try {
        await uploadAndSend({ caption: '', media: { file: videoFile, kind: 'video' } });
      } catch (err) {
        console.error('Failed to send short video:', err);
        setUploadProgress(null);
        setAttachError('Gagal mengirim video. Coba lagi.');
      }
    },
    [uploadAndSend]
  );

  // Called by the VoiceNoteRecorder when the user confirms a recording.
  const handleVoiceCapture = useCallback(
    async (audioFile: File) => {
      setShowVoiceRecorder(false);
      try {
        await uploadAndSend({ caption: '', media: { file: audioFile, kind: 'audio' } });
      } catch (err) {
        console.error('Failed to send voice note:', err);
        setUploadProgress(null);
        setAttachError('Gagal mengirim voice note. Coba lagi.');
      }
    },
    [uploadAndSend]
  );

  const formatTime = (ts: Date | null) =>
    ts ? ts.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '';

  // Preview text for the reply composer bar.
  const replyPreviewText = replyTo ? previewOf(replyTo) : '';

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col h-[calc(100vh-10rem)] min-h-[24rem]">
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
        <h2 className="text-sm font-bold text-gray-900 tracking-wide flex items-center gap-2">
          <MessageCircle size={16} className="text-indigo-600" />
          {partnerName || 'Pasangan'}
        </h2>
        <div className="flex items-center gap-2">
          {partnerTyping ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
              <span className="flex gap-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-bounce" />
              </span>
              mengetik…
            </span>
          ) : isOnline ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Online
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600">
              <WifiOff size={12} />
              Offline
            </span>
          )}
          <button
            type="button"
            onClick={() => startCall('audio')}
            className="ml-1 p-2 rounded-full text-indigo-600 hover:bg-indigo-50 transition-colors"
            aria-label="Panggilan suara"
            title="Mulai panggilan suara"
          >
            <Phone size={18} />
          </button>
          <button
            type="button"
            onClick={() => startCall('video')}
            className="p-2 rounded-full text-indigo-600 hover:bg-indigo-50 transition-colors"
            aria-label="Panggilan video"
            title="Mulai panggilan video"
          >
            <VideoCam size={18} />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50/30">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            <MessageCircle size={28} className="text-gray-300 mb-2" />
            <p className="text-sm text-gray-500">Belum ada pesan. Mulai percakapan!</p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              mine={msg.senderId === myUserId}
              myUserId={myUserId}
              status={getMessageStatus(msg)}
              partnerName={partnerName}
              onReply={setReplyTo}
              onDelete={handleDelete}
              onOpenViewOnce={handleOpenViewOnce}
            />
          ))
        )}
      </div>

      {!isOnline && (
        <div className="px-4 py-2 bg-amber-50 border-t border-amber-100 text-xs text-amber-700 flex items-center gap-2">
          <WifiOff size={12} />
          Mode offline — pesan akan terkirim otomatis saat kembali online.
        </div>
      )}

      {/* Attachment preview */}
      {previewUrl && (
        <div className="px-3 pt-3 border-t border-gray-100">
          <div className="flex items-start gap-3">
            <div className="relative inline-block">
              {fileKind === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="Pratinjau" className="h-24 rounded-xl object-cover" />
              ) : (
                <video src={previewUrl} className="h-24 rounded-xl" />
              )}
              <button
                type="button"
                onClick={clearAttachment}
                className="absolute -top-2 -right-2 bg-gray-900 text-white rounded-full p-1 shadow"
                aria-label="Hapus lampiran"
              >
                <X size={12} />
              </button>
              {uploadProgress !== null && (
                <div className="absolute inset-0 bg-black/50 rounded-xl flex flex-col items-center justify-center text-white">
                  <Loader2 size={18} className="animate-spin" />
                  <span className="text-xs mt-1 font-semibold">{uploadProgress}%</span>
                </div>
              )}
            </div>
            <div>
              {file && (
                <p className="text-[11px] text-gray-400 mb-2">{formatBytes(file.size)}</p>
              )}
              {/* View-once toggle (images only) */}
              {fileKind === 'image' && (
                <button
                  type="button"
                  onClick={() => setViewOnce((v) => !v)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-colors ${
                    viewOnce
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                  title="Foto hanya bisa dibuka satu kali"
                >
                  <Eye size={13} />
                  Lihat sekali
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {attachError && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-100 text-xs text-red-600">
          {attachError}
        </div>
      )}

      {/* Reply composer bar */}
      {replyTo && (
        <div className="px-3 pt-2 border-t border-gray-100 flex items-center gap-2">
          <div className="flex-1 min-w-0 border-l-2 border-indigo-500 bg-indigo-50/60 rounded-lg px-3 py-1.5">
            <p className="text-[11px] font-semibold text-indigo-600 flex items-center gap-1">
              <Reply size={11} />
              Membalas {replyTo.senderId === myUserId ? 'diri sendiri' : partnerName || 'pasangan'}
            </p>
            <p className="text-xs text-gray-500 truncate">{replyPreviewText}</p>
          </div>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100"
            aria-label="Batal balas"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <form onSubmit={handleSend} className="p-3 border-t border-gray-100 flex items-center gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT_ATTR}
          onChange={handleFileSelect}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadProgress !== null}
          className="text-gray-500 hover:text-indigo-600 disabled:opacity-40 p-2.5 rounded-xl hover:bg-gray-100 transition-colors"
          aria-label="Lampirkan gambar atau video"
          title={`Gambar maks ${formatBytes(IMAGE_MAX_BYTES)}, video maks ${formatBytes(
            VIDEO_MAX_BYTES
          )}`}
        >
          <Paperclip size={18} />
        </button>
        <button
          type="button"
          onClick={() => {
            setAttachError(null);
            setShowVoiceRecorder(true);
          }}
          disabled={uploadProgress !== null || showVoiceRecorder}
          className="text-gray-500 hover:text-indigo-600 disabled:opacity-40 p-2.5 rounded-xl hover:bg-gray-100 transition-colors"
          aria-label="Rekam pesan suara"
          title="Rekam pesan suara (voice note)"
        >
          <Mic size={18} />
        </button>
        <button
          type="button"
          onClick={() => {
            setAttachError(null);
            setShowVideoRecorder(true);
          }}
          disabled={uploadProgress !== null}
          className="text-gray-500 hover:text-indigo-600 disabled:opacity-40 p-2.5 rounded-xl hover:bg-gray-100 transition-colors"
          aria-label="Rekam short video"
          title="Rekam short video dari kamera"
        >
          <Video size={18} />
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            broadcastTyping(e.target.value.trim().length > 0);
          }}
          onBlur={() => broadcastTyping(false)}
          placeholder={`Kirim pesan ke ${partnerName || 'pasangan'}...`}
          className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50"
        />
        <button
          type="submit"
          disabled={(!input.trim() && !file) || uploadProgress !== null}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white p-2.5 rounded-xl transition-colors"
          aria-label="Kirim pesan"
        >
          {uploadProgress !== null ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Send size={18} />
          )}
        </button>
      </form>

      {/* Voice-note recorder (inline, above the composer) */}
      {showVoiceRecorder && (
        <VoiceNoteRecorder
          onCapture={handleVoiceCapture}
          onClose={() => setShowVoiceRecorder(false)}
        />
      )}

      {/* Short-video recorder (full-screen overlay) */}
      {showVideoRecorder && (
        <ShortVideoRecorder
          onCapture={handleVideoCapture}
          onClose={() => setShowVideoRecorder(false)}
        />
      )}
    </div>
  );
}
