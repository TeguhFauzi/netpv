'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback
} from 'react';
import { usePathname } from 'next/navigation';
import {
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  onSnapshot,
  collection,
  query,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db, ensureFirebaseAuth } from '@/lib/firebase';
import { ConnectionLog, TrackingType } from '@/types/dualsync';
import { VideoCall, CallMode } from './components/VideoCall';
import { PhoneIncoming, PhoneOff, Phone, Video } from 'lucide-react';

// How long since the last presence write we still treat the partner as online.
const ONLINE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes
// How often we push our own presence to Firestore.
const PRESENCE_INTERVAL_MS = 60 * 1000; // 1 minute

interface Toast {
  id: number;
  title: string;
  body: string;
}

// Local state machine for the video call overlay.
type CallState =
  | { kind: 'idle' }
  | { kind: 'incoming'; mode: CallMode } // partner is calling, not yet accepted
  | { kind: 'active-caller'; mode: CallMode }
  | { kind: 'active-callee'; mode: CallMode };

interface RealtimeContextValue {
  partnerStatus: ConnectionLog | null;
  unreadCount: number;
  clearUnread: () => void;
  startCall: (mode: CallMode) => void;
  callActive: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error('useRealtime must be used within a RealtimeProvider');
  }
  return ctx;
}

interface RealtimeProviderProps {
  coupleId: string;
  myUserId: string;
  partnerId: string | null;
  partnerName: string | null;
  initialPartnerStatus: ConnectionLog | null;
  children: React.ReactNode;
}

export function RealtimeProvider({
  coupleId,
  myUserId,
  partnerId,
  partnerName,
  initialPartnerStatus,
  children
}: RealtimeProviderProps) {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const [partnerStatus, setPartnerStatus] = useState<ConnectionLog | null>(
    initialPartnerStatus
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [, forceTick] = useState(0);

  // ---- Video call state ----------------------------------------------------
  // A couple has at most one active call; we use a fixed doc id per couple.
  const CALL_ID = 'active';
  const [callState, setCallState] = useState<CallState>({ kind: 'idle' });

  const clearUnread = useCallback(() => setUnreadCount(0), []);

  const pushToast = useCallback((title: string, body: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, body }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  // ---- 1. Write my own presence to Firestore -------------------------------
  useEffect(() => {
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | undefined;

    const writePresence = async (data: {
      latitude?: number;
      longitude?: number;
      trackingType: TrackingType;
    }) => {
      let ipInfo: {
        ip?: string;
        org?: string;
        asn?: string;
        city?: string;
        region?: string;
        region_name?: string;
      } | null = null;

      if (data.trackingType === 'PROVIDER') {
        try {
          const res = await fetch('https://ipapi.co/json/');
          if (res.ok) ipInfo = await res.json();
        } catch {
          /* best-effort only */
        }
      }

      try {
        await setDoc(
          doc(db, 'couples', coupleId, 'status', myUserId),
          {
            userId: myUserId,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            trackingType: data.trackingType,
            ipAddress: ipInfo?.ip ?? null,
            ispName: ipInfo?.org ?? ipInfo?.asn ?? null,
            city: ipInfo?.city ?? null,
            region: ipInfo?.region ?? ipInfo?.region_name ?? null,
            isOnline: true,
            lastSeen: serverTimestamp()
          },
          { merge: true }
        );
      } catch (err) {
        console.error('Presence write failed:', err);
      }
    };

    const capture = () => {
      if (!navigator.geolocation) {
        writePresence({ trackingType: 'PROVIDER' });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          writePresence({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            trackingType: 'GPS'
          }),
        () => writePresence({ trackingType: 'PROVIDER' }),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
      );
    };

    (async () => {
      try {
        await ensureFirebaseAuth();
      } catch (err) {
        console.error('Firebase auth failed:', err);
        return;
      }
      if (cancelled) return;

      capture();
      interval = setInterval(capture, PRESENCE_INTERVAL_MS);
    })();

    const onVisible = () => {
      if (document.visibilityState === 'visible') capture();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [coupleId, myUserId]);

  // ---- 2. Subscribe to partner presence (realtime) -------------------------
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
        doc(db, 'couples', coupleId, 'status', partnerId),
        (snap) => {
          if (!snap.exists()) return;
          const d = snap.data();
          const ts = d.lastSeen as Timestamp | null;
          const lastSeen = ts ? ts.toDate() : null;
          const online =
            !!lastSeen && Date.now() - lastSeen.getTime() < ONLINE_WINDOW_MS;

          setPartnerStatus((prev) => ({
            id: prev?.id ?? partnerId,
            userId: partnerId,
            trackingType: (d.trackingType as TrackingType) ?? 'OFFLINE',
            latitude: (d.latitude as number | null) ?? null,
            longitude: (d.longitude as number | null) ?? null,
            ipAddress: (d.ipAddress as string | null) ?? null,
            ispName: (d.ispName as string | null) ?? null,
            city: (d.city as string | null) ?? null,
            region: (d.region as string | null) ?? null,
            isOnline: online,
            lastSeen,
            createdAt: prev?.createdAt ?? new Date(),
            updatedAt: lastSeen ?? new Date()
          }));
        },
        (err) => console.error('Partner status onSnapshot error:', err)
      );
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [coupleId, partnerId]);

  // Re-evaluate the online/offline window periodically so the badge decays.
  useEffect(() => {
    const t = setInterval(() => {
      setPartnerStatus((prev) => {
        if (!prev || !prev.lastSeen) return prev;
        const online =
          Date.now() - new Date(prev.lastSeen).getTime() < ONLINE_WINDOW_MS;
        if (online === prev.isOnline) return prev;
        return { ...prev, isOnline: online };
      });
      forceTick((n) => n + 1);
    }, 30 * 1000);
    return () => clearInterval(t);
  }, []);

  // ---- 3. Realtime message notifications -----------------------------------
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    let initialized = false;

    // Ask for browser notification permission (best-effort).
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().catch(() => {});
    }

    (async () => {
      try {
        await ensureFirebaseAuth();
      } catch {
        return;
      }
      if (cancelled) return;

      const q = query(
        collection(db, 'couples', coupleId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(50)
      );

      unsub = onSnapshot(q, (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const data = change.doc.data();

          // Skip the messages already present on first load.
          if (!initialized) return;
          // Skip our own messages and un-acked local writes.
          if (data.senderId === myUserId) return;
          if (change.doc.metadata.hasPendingWrites) return;

          const rawContent = (data.content as string) ?? '';
          const mediaType = data.mediaType as string | undefined;
          const body =
            rawContent ||
            (mediaType === 'image'
              ? '📷 Foto'
              : mediaType === 'video'
                ? '🎥 Video'
                : mediaType === 'audio'
                  ? '🎤 Pesan suara'
                  : '');
          const title = `Pesan baru dari ${partnerName || 'pasangan'}`;

          // Don't badge/toast if the user is already reading the chat.
          const onChat = pathnameRef.current === '/dualsync/chat';
          if (!onChat) {
            setUnreadCount((c) => c + 1);
            pushToast(title, body.slice(0, 120));
          }

          // Browser notification when tab is hidden or user is elsewhere.
          if (
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted' &&
            (document.visibilityState !== 'visible' || !onChat)
          ) {
            try {
              new Notification(title, { body: body.slice(0, 120) });
            } catch {
              /* ignore */
            }
          }
        });
        initialized = true;
      });
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [coupleId, myUserId, partnerName, pushToast]);

  // ---- 4. Video call signaling watcher -------------------------------------
  // Watch the couple's single call doc. When the partner creates an offer we
  // surface an "incoming call" banner. We also reset our local state when the
  // call doc disappears (either side hung up).
  useEffect(() => {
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
        doc(db, 'couples', coupleId, 'calls', CALL_ID),
        (snap) => {
          const data = snap.data();

          setCallState((prev) => {
            // No call doc -> nothing active. Tear down any local overlay.
            if (!data || data.status === 'ended') {
              return { kind: 'idle' };
            }

            // A ringing offer created by the partner -> incoming call.
            if (
              data.status === 'ringing' &&
              data.callerId &&
              data.callerId !== myUserId
            ) {
              if (prev.kind === 'idle') {
                const mode: CallMode = data.mode === 'audio' ? 'audio' : 'video';
                pushToast(
                  mode === 'audio' ? 'Panggilan suara masuk' : 'Panggilan video masuk',
                  `${partnerName || 'Pasangan'} sedang memanggil…`
                );
                return { kind: 'incoming', mode };
              }
            }

            return prev;
          });
        },
        (err) => console.error('Call watcher error:', err)
      );
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [coupleId, myUserId, partnerName, pushToast]);

  // Start an outgoing call: the VideoCall component (as caller) writes the
  // offer doc. We just flip local state to render it.
  const startCall = useCallback(
    async (mode: CallMode) => {
      if (!partnerId) {
        pushToast('Tidak bisa memanggil', 'Pasangan belum terhubung.');
        return;
      }
      setCallState((prev) =>
        prev.kind === 'idle' ? { kind: 'active-caller', mode } : prev
      );
    },
    [partnerId, pushToast]
  );

  // Accept an incoming call -> become the callee (keeping the same mode).
  const acceptCall = useCallback(() => {
    setCallState((prev) =>
      prev.kind === 'incoming' ? { kind: 'active-callee', mode: prev.mode } : prev
    );
  }, []);

  // Decline / cancel: remove the call doc so the caller stops ringing.
  const declineCall = useCallback(async () => {
    setCallState({ kind: 'idle' });
    try {
      await deleteDoc(doc(db, 'couples', coupleId, 'calls', CALL_ID));
    } catch {
      /* best-effort */
    }
  }, [coupleId]);

  const handleCallEnd = useCallback(() => {
    setCallState({ kind: 'idle' });
  }, []);

  const callActive =
    callState.kind === 'active-caller' || callState.kind === 'active-callee';
  const activeMode: CallMode = callActive ? callState.mode : 'video';

  return (
    <RealtimeContext.Provider
      value={{ partnerStatus, unreadCount, clearUnread, startCall, callActive }}
    >
      {children}

      {/* In-app toast notifications */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-[min(20rem,calc(100vw-2rem))]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="bg-white border border-gray-200 shadow-lg rounded-xl px-4 py-3 animate-in slide-in-from-right"
          >
            <p className="text-sm font-bold text-gray-900">{t.title}</p>
            <p className="text-sm text-gray-600 mt-0.5 break-words">{t.body}</p>
          </div>
        ))}
      </div>

      {/* Incoming call banner */}
      {callState.kind === 'incoming' && (
        <div className="fixed inset-x-0 top-0 z-[60] flex justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 px-5 py-4 w-full max-w-sm flex items-center gap-4 animate-in slide-in-from-top">
            <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              {callState.mode === 'audio' ? (
                <PhoneIncoming size={22} className="animate-pulse" />
              ) : (
                <Video size={22} className="animate-pulse" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-900">
                {callState.mode === 'audio'
                  ? 'Panggilan suara masuk'
                  : 'Panggilan video masuk'}
              </p>
              <p className="text-xs text-gray-500 truncate">
                {partnerName || 'Pasangan'} sedang memanggil…
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={declineCall}
                className="p-2.5 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors"
                aria-label="Tolak"
              >
                <PhoneOff size={18} />
              </button>
              <button
                type="button"
                onClick={acceptCall}
                className="p-2.5 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                aria-label="Terima"
              >
                <Phone size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active call overlay */}
      {callActive && (
        <VideoCall
          coupleId={coupleId}
          callId={CALL_ID}
          role={callState.kind === 'active-caller' ? 'caller' : 'callee'}
          mode={activeMode}
          myUserId={myUserId}
          partnerName={partnerName}
          onEnd={handleCallEnd}
        />
      )}
    </RealtimeContext.Provider>
  );
}
