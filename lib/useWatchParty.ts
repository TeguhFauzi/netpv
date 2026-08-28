'use client';

// Watch Party synchronisation engine (React hook).
//
// Transport: the couple's single Firestore session doc
//   couples/{coupleId}/watchParty/session
// which every participant subscribes to. Writing a new state == broadcasting an
// event to everyone (Firestore fans it out in realtime). This is the "fallback"
// transport called for in the brief; because the app already leans on Firestore
// for all other realtime features it needs no extra server. The public API here
// (emit* helpers + `state`) is transport-agnostic, so a raw RTCDataChannel
// implementation could be dropped in without touching the UI.
//
// Latency compensation: every write stamps `anchorEpochMs` (sender wall clock)
// and `currentTime` (playhead). Receivers project the expected playhead with
// `projectedPlayhead()` and only hard-seek when drift exceeds SYNC_TOLERANCE_SEC
// (0.5s), so normal playback is never interrupted by micro-corrections.

import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db, ensureFirebaseAuth } from '@/lib/firebase';
import {
  WatchPartyState,
  WatchMovie,
  WatchProvider,
  ControlMode,
  WatchAction,
  WATCH_SESSION_ID,
  emptyWatchState,
  canControl,
} from '@/lib/watchParty';

interface UseWatchPartyOptions {
  coupleId: string;
  myUserId: string;
}

export interface WatchPartyApi {
  state: WatchPartyState | null;
  isHost: boolean;
  canIControl: boolean;
  /** Open the theater with no movie yet (caller becomes host). */
  openParty: () => Promise<void>;
  /** Start a party with a chosen movie (also becomes host if none set). */
  startParty: (movie: WatchMovie, provider: WatchProvider, videoUrl?: string | null) => Promise<void>;
  changeMovie: (movie: WatchMovie, provider: WatchProvider, videoUrl?: string | null) => Promise<void>;
  changeProvider: (provider: WatchProvider, videoUrl?: string | null) => Promise<void>;
  setControlMode: (mode: ControlMode) => Promise<void>;
  emitPlay: (currentTime: number) => Promise<void>;
  emitPause: (currentTime: number) => Promise<void>;
  emitSeek: (currentTime: number) => Promise<void>;
  emitHeartbeat: (currentTime: number, isPlaying: boolean) => Promise<void>;
  closeParty: () => Promise<void>;
}

export function useWatchParty({ coupleId, myUserId }: UseWatchPartyOptions): WatchPartyApi {
  const [state, setState] = useState<WatchPartyState | null>(null);
  const stateRef = useRef<WatchPartyState | null>(null);
  stateRef.current = state;

  const sessionDoc = useCallback(
    () => doc(db, 'couples', coupleId, 'watchParty', WATCH_SESSION_ID),
    [coupleId]
  );

  // Subscribe to the shared session document.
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
      unsub = onSnapshot(sessionDoc(), (snap) => {
        const data = snap.data() as WatchPartyState | undefined;
        setState(data ?? null);
      });
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [sessionDoc]);

  // Core writer: merge a partial change plus the action metadata onto the doc.
  const publish = useCallback(
    async (
      action: WatchAction,
      patch: Partial<WatchPartyState>
    ): Promise<void> => {
      try {
        await ensureFirebaseAuth();
        await setDoc(
          sessionDoc(),
          {
            ...patch,
            lastAction: action,
            lastActionBy: myUserId,
            anchorEpochMs: Date.now(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error('watch-party publish failed:', err);
      }
    },
    [sessionDoc, myUserId]
  );

  const openParty = useCallback(async () => {
    const base = emptyWatchState(myUserId);
    await publish('CHANGE_MOVIE', { ...base, active: true, hostId: myUserId });
  }, [publish, myUserId]);

  const startParty = useCallback(
    async (movie: WatchMovie, provider: WatchProvider, videoUrl: string | null = null) => {
      const base = emptyWatchState(myUserId);
      await publish('CHANGE_MOVIE', {
        ...base,
        active: true,
        movie,
        provider,
        videoUrl,
        isPlaying: false,
        currentTime: 0,
        hostId: myUserId,
      });
    },
    [publish, myUserId]
  );

  const changeMovie = useCallback(
    async (movie: WatchMovie, provider: WatchProvider, videoUrl: string | null = null) => {
      const cur = stateRef.current;
      if (cur && !canControl(cur, myUserId)) return;
      await publish('CHANGE_MOVIE', {
        active: true,
        movie,
        provider,
        videoUrl,
        isPlaying: false,
        currentTime: 0,
      });
    },
    [publish, myUserId]
  );

  const changeProvider = useCallback(
    async (provider: WatchProvider, videoUrl: string | null = null) => {
      const cur = stateRef.current;
      if (cur && !canControl(cur, myUserId)) return;
      await publish('CHANGE_PROVIDER', { provider, videoUrl });
    },
    [publish, myUserId]
  );

  const setControlMode = useCallback(
    async (mode: ControlMode) => {
      const cur = stateRef.current;
      // Only the host may switch who is allowed to control.
      if (cur && cur.hostId !== myUserId) return;
      await publish('CHANGE_CONTROL_MODE', { controlMode: mode });
    },
    [publish, myUserId]
  );

  const guardedPlayback = useCallback(
    (action: WatchAction, currentTime: number, isPlaying: boolean) => {
      const cur = stateRef.current;
      if (cur && !canControl(cur, myUserId)) return null;
      return publish(action, { currentTime, isPlaying });
    },
    [publish, myUserId]
  );

  const emitPlay = useCallback(
    async (currentTime: number) => {
      await guardedPlayback('PLAY', currentTime, true);
    },
    [guardedPlayback]
  );
  const emitPause = useCallback(
    async (currentTime: number) => {
      await guardedPlayback('PAUSE', currentTime, false);
    },
    [guardedPlayback]
  );
  const emitSeek = useCallback(
    async (currentTime: number) => {
      const cur = stateRef.current;
      if (cur && !canControl(cur, myUserId)) return;
      await publish('SEEK', { currentTime, isPlaying: cur?.isPlaying ?? false });
    },
    [publish, myUserId]
  );

  // Heartbeat is only meaningful from the controller; it re-broadcasts the
  // authoritative playhead so late joiners / drifted clients converge.
  const emitHeartbeat = useCallback(
    async (currentTime: number, isPlaying: boolean) => {
      const cur = stateRef.current;
      if (!cur || !canControl(cur, myUserId)) return;
      await publish('HEARTBEAT', { currentTime, isPlaying });
    },
    [publish, myUserId]
  );

  const closeParty = useCallback(async () => {
    // Either participant may end the couple's shared party; removing the doc
    // resets both viewers back to the lobby.
    try {
      await ensureFirebaseAuth();
      await deleteDoc(sessionDoc());
    } catch {
      /* best-effort */
    }
  }, [sessionDoc]);

  const isHost = !!state && state.hostId === myUserId;
  const canIControl = !!state && canControl(state, myUserId);

  return {
    state,
    isHost,
    canIControl,
    openParty,
    startParty,
    changeMovie,
    changeProvider,
    setControlMode,
    emitPlay,
    emitPause,
    emitSeek,
    emitHeartbeat,
    closeParty,
  };
}
