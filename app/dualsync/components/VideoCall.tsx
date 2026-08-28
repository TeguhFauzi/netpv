'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  doc,
  setDoc,
  updateDoc,
  onSnapshot,
  collection,
  addDoc,
  deleteDoc,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import { db, ensureFirebaseAuth } from '@/lib/firebase';
import {
  rtcConfig,
  getCameraConstraints,
  getAudioOnlyConstraints,
  SCREEN_CONSTRAINTS,
  tuneVideoSender,
  supportsScreenShare,
} from '@/lib/webrtc';
import { useVideoFilter } from '@/lib/useVideoFilter';
import { useAudioLevel } from '@/lib/useAudioLevel';
import { FILTER_LIST } from '@/lib/videoFilters';
import { DraggablePiP } from './DraggablePiP';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Loader2,
  User,
  Sparkles,
  MonitorUp,
  MonitorX,
  SwitchCamera,
} from 'lucide-react';

export type CallRole = 'caller' | 'callee';
export type CallMode = 'audio' | 'video';

interface VideoCallProps {
  coupleId: string;
  callId: string;
  role: CallRole;
  mode: CallMode;
  myUserId: string;
  partnerName: string | null;
  onEnd: () => void;
}

type CallPhase = 'connecting' | 'ringing' | 'active' | 'ended';

/** Human-readable data size (B / KB / MB / GB). */
function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

/**
 * WebRTC call surface with camera, audio, GPU filters and Zoom-style screen
 * sharing.
 *
 * Signaling model (Firestore `calls/{callId}` doc):
 *  - Uses "perfect negotiation" so either side can add/remove tracks (e.g.
 *    start a screen share) at any time. Each peer writes its own SDP under
 *    `${role}Desc` and reads the other's under `${otherRole}Desc`.
 *  - `${role}ScreenId` records which MediaStream id is that peer's screen share
 *    so the remote can route it to the big stage vs. the camera thumbnail.
 *  - The initial doc still carries `status: 'ringing'`, `callerId`, `mode` so
 *    the RealtimeContext incoming-call watcher keeps working unchanged.
 */
export function VideoCall({
  coupleId,
  callId,
  role,
  mode,
  myUserId,
  partnerName,
  onEnd,
}: VideoCallProps) {
  const isVideo = mode === 'video';
  const otherRole: CallRole = role === 'caller' ? 'callee' : 'caller';
  // The callee is the "polite" peer (yields on offer glare).
  const polite = role === 'callee';

  // --- Media element refs --------------------------------------------------
  const mainStageRef = useRef<HTMLDivElement>(null); // stage container (for fit math)
  const mainVideoRef = useRef<HTMLVideoElement>(null); // big stage (partner / screen share)
  const mainBgVideoRef = useRef<HTMLVideoElement>(null); // blurred backdrop fill
  const localThumbRef = useRef<HTMLVideoElement>(null); // my camera PiP
  const remoteThumbRef = useRef<HTMLVideoElement>(null); // partner camera PiP
  const remoteAudioRef = useRef<HTMLAudioElement>(null); // partner audio sink

  // --- WebRTC refs ---------------------------------------------------------
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const videoSenderRef = useRef<RTCRtpSender | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenSenderRef = useRef<RTCRtpSender | null>(null);

  // Perfect-negotiation bookkeeping.
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);
  const lastRemoteSdpRef = useRef<string | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  // Remote track routing.
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const remoteScreenIdRef = useRef<string | null>(null);

  const unsubsRef = useRef<Array<() => void>>([]);
  const endedRef = useRef(false);
  const callStartRef = useRef<number | null>(null);
  const loggedRef = useRef(false);
  const dataUsedRef = useRef(0);

  // Level-1 GPU video filter pipeline.
  const {
    filterId,
    applyFilter,
    register: registerFilter,
    swapCameraTrack,
    previewStream,
    hiddenVideoRef,
    canvasRef,
  } = useVideoFilter();

  const [phase, setPhase] = useState<CallPhase>('connecting');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(isVideo);
  const [showFilters, setShowFilters] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Front (selfie) vs. back camera on mobile. Desktops keep 'user'.
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  // Whether this device exposes more than one camera (so the flip button is
  // only shown when it actually does something).
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [switchingCam, setSwitchingCam] = useState(false);
  // Auto-hide floating controls (WhatsApp-style): the toolbar + PiP fade out
  // after a few seconds of no interaction and reappear on tap/click/move.
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Screen sharing is unavailable on most mobile browsers; feature-detect once.
  const canShareScreen = supportsScreenShare();

  const [remoteCameraStream, setRemoteCameraStream] = useState<MediaStream | null>(null);
  // Whether the partner has their camera turned off. Signaled over Firestore
  // because WebRTC keeps the (disabled) video track alive, so the stream stays
  // truthy even with no frames — we must be told explicitly.
  const [remoteCamOff, setRemoteCamOff] = useState(false);
  const [remoteScreenStream, setRemoteScreenStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  // How to fit the main video into the stage. We decide dynamically by
  // comparing the video's aspect ratio to the stage's:
  //  - 'cover'   : ratios are close → fill the stage edge-to-edge (nothing
  //                looks empty and only a sliver is cropped).
  //  - 'contain' : ratios differ a lot (e.g. portrait phone shown on a wide
  //                desktop stage) → show the WHOLE frame, no crop, and paint a
  //                blurred copy behind it to fill the leftover space (WA-style).
  const [mainFit, setMainFit] = useState<'cover' | 'contain'>('cover');
  const [elapsed, setElapsed] = useState(0);
  // Total bytes sent + received during this call (WebRTC data usage / "kuota").
  const [dataUsed, setDataUsed] = useState(0);

  const screenSharing = !!localScreenStream;

  const { speaking: iAmSpeaking } = useAudioLevel(localStream, micOn);
  const { speaking: partnerSpeaking } = useAudioLevel(remoteCameraStream, true);

  const formatDuration = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  };

  const callDoc = useCallback(
    () => doc(db, 'couples', coupleId, 'calls', callId),
    [coupleId, callId]
  );

  // Recompute which remote stream is the camera vs. the shared screen.
  const routeRemote = useCallback(() => {
    const screenId = remoteScreenIdRef.current;
    let camera: MediaStream | null = null;
    let screen: MediaStream | null = null;
    remoteStreamsRef.current.forEach((s, id) => {
      if (screenId && id === screenId) screen = s;
      else camera = s;
    });
    setRemoteCameraStream(camera);
    setRemoteScreenStream(screen);
  }, []);

  const logHistory = useCallback(
    async (durationSec: number, status: 'completed' | 'missed') => {
      if (loggedRef.current) return;
      loggedRef.current = true;
      const bytesUsed = dataUsedRef.current;
      try {
        await ensureFirebaseAuth();
        await Promise.all([
          addDoc(collection(db, 'couples', coupleId, 'callHistory'), {
            mode,
            callerId: myUserId,
            initiatedBy: role,
            durationSec,
            status,
            bytesUsed,
            createdAt: serverTimestamp(),
          }),
          addDoc(collection(db, 'couples', coupleId, 'messages'), {
            senderId: myUserId,
            content: '',
            type: 'call',
            callMode: mode,
            callStatus: status,
            callDurationSec: durationSec,
            callBytesUsed: bytesUsed,
            createdAt: serverTimestamp(),
          }),
        ]);
      } catch {
        /* best-effort */
      }
    },
    [coupleId, mode, myUserId, role]
  );

  const cleanup = useCallback(
    async (removeDocs: boolean) => {
      unsubsRef.current.forEach((u) => {
        try {
          u();
        } catch {
          /* ignore */
        }
      });
      unsubsRef.current = [];

      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      videoSenderRef.current = null;
      screenSenderRef.current = null;
      cameraTrackRef.current = null;
      remoteStreamsRef.current.clear();

      if (pcRef.current) {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.onnegotiationneeded = null;
        try {
          pcRef.current.close();
        } catch {
          /* ignore */
        }
        pcRef.current = null;
      }

      if (removeDocs) {
        try {
          const ref = callDoc();
          const caller = collection(ref, 'callerCandidates');
          const callee = collection(ref, 'calleeCandidates');
          const [cs, es] = await Promise.all([getDocs(caller), getDocs(callee)]);
          await Promise.all([
            ...cs.docs.map((d) => deleteDoc(d.ref)),
            ...es.docs.map((d) => deleteDoc(d.ref)),
          ]);
          await deleteDoc(ref);
        } catch {
          /* best-effort */
        }
      }
    },
    [callDoc]
  );

  const hangUp = useCallback(
    async (removeDocs = true) => {
      if (endedRef.current) return;
      endedRef.current = true;
      setPhase('ended');

      if (role === 'caller') {
        const started = callStartRef.current;
        if (started) {
          const durationSec = Math.max(0, Math.round((Date.now() - started) / 1000));
          logHistory(durationSec, 'completed');
        } else {
          logHistory(0, 'missed');
        }
      }

      try {
        await updateDoc(callDoc(), { status: 'ended', endedAt: serverTimestamp() });
      } catch {
        /* ignore */
      }
      await cleanup(removeDocs);
      onEnd();
    },
    [callDoc, cleanup, onEnd, role, logHistory]
  );

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await ensureFirebaseAuth();
      } catch {
        setError('Gagal autentikasi.');
        return;
      }

      // 1. Acquire local camera + microphone (high quality).
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(
          isVideo ? getCameraConstraints() : getAudioOnlyConstraints()
        );
      } catch {
        setError(
          isVideo
            ? 'Tidak bisa mengakses kamera/mikrofon. Cek izin browser.'
            : 'Tidak bisa mengakses mikrofon. Cek izin browser.'
        );
        return;
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);

      // 2. Peer connection.
      const pc = new RTCPeerConnection(rtcConfig);
      pcRef.current = pc;

      const ref = callDoc();
      const myCandidates = collection(ref, `${role}Candidates`);
      const theirCandidates = collection(ref, `${otherRole}Candidates`);

      // --- Perfect negotiation ---------------------------------------------
      pc.onnegotiationneeded = async () => {
        try {
          makingOfferRef.current = true;
          await pc.setLocalDescription();
          const desc = pc.localDescription;
          if (desc) {
            await updateDoc(ref, {
              [`${role}Desc`]: { type: desc.type, sdp: desc.sdp },
            }).catch(() => {});
          }
        } catch {
          /* ignore */
        } finally {
          makingOfferRef.current = false;
        }
      };

      pc.onicecandidate = ({ candidate }) => {
        if (candidate) {
          addDoc(myCandidates, candidate.toJSON()).catch(() => {});
        }
      };

      pc.ontrack = (event) => {
        const [s] = event.streams;
        if (!s) return;
        remoteStreamsRef.current.set(s.id, s);
        event.track.onended = () => routeRemote();
        routeRemote();
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'connected') {
          setPhase('active');
          if (callStartRef.current == null) callStartRef.current = Date.now();
        }
        if (state === 'failed' || state === 'disconnected' || state === 'closed') {
          hangUp(true);
        }
      };

      // Add camera + mic tracks. Triggers onnegotiationneeded -> initial offer.
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      if (isVideo) {
        const videoSender =
          pc.getSenders().find((s) => s.track?.kind === 'video') ?? null;
        videoSenderRef.current = videoSender;
        cameraTrackRef.current = stream.getVideoTracks()[0] ?? null;
        tuneVideoSender(videoSender, 'camera');
        registerFilter(stream, videoSender);
      }

      // The caller seeds the doc so the callee's watcher shows the ring. We
      // also record our initial camera state (`${role}CamOn`) so the partner
      // renders our avatar instead of a blank frame if we join camera-off.
      if (role === 'caller') {
        await setDoc(ref, {
          status: 'ringing',
          callerId: myUserId,
          mode,
          [`${role}CamOn`]: isVideo,
          createdAt: serverTimestamp(),
        }).catch(() => {});
        setPhase('ringing');
      } else {
        // The doc already exists (created by the caller); just add our flag.
        updateDoc(ref, { [`${role}CamOn`]: isVideo }).catch(() => {});
      }

      // --- Apply remote SDP / screen id / status ---------------------------
      const applyRemote = async (data: Record<string, unknown> | undefined) => {
        if (!data || data.status === 'ended') {
          hangUp(false);
          return;
        }

        const theirScreenId = (data[`${otherRole}ScreenId`] as string | null) ?? null;
        if (theirScreenId !== remoteScreenIdRef.current) {
          remoteScreenIdRef.current = theirScreenId;
          routeRemote();
        }

        // Partner's camera on/off flag. A disabled track keeps flowing an empty
        // stream, so we rely on this explicit signal to show their avatar
        // instead of a blank video surface.
        const theirCamOn = data[`${otherRole}CamOn`];
        setRemoteCamOff(theirCamOn === false);

        const description = data[`${otherRole}Desc`] as
          | { type: RTCSdpType; sdp: string }
          | undefined;
        if (!description || !description.sdp) return;
        if (description.sdp === lastRemoteSdpRef.current) return;
        lastRemoteSdpRef.current = description.sdp;

        const offerCollision =
          description.type === 'offer' &&
          (makingOfferRef.current || pc.signalingState !== 'stable');
        ignoreOfferRef.current = !polite && offerCollision;
        if (ignoreOfferRef.current) return;

        try {
          await pc.setRemoteDescription(description);
          const pending = pendingCandidatesRef.current;
          pendingCandidatesRef.current = [];
          for (const c of pending) {
            await pc.addIceCandidate(c).catch(() => {});
          }
          if (description.type === 'offer') {
            await pc.setLocalDescription();
            const answer = pc.localDescription;
            if (answer) {
              await updateDoc(ref, {
                [`${role}Desc`]: { type: answer.type, sdp: answer.sdp },
                ...(role === 'callee' && data.status === 'ringing'
                  ? { status: 'active' }
                  : {}),
              }).catch(() => {});
            }
          }
        } catch {
          /* ignore */
        }
      };

      const unsubDoc = onSnapshot(ref, (snap) => {
        applyRemote(snap.data() as Record<string, unknown> | undefined);
      });
      unsubsRef.current.push(unsubDoc);

      const unsubCand = onSnapshot(theirCandidates, (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const cand = change.doc.data() as RTCIceCandidateInit;
          if (pc.remoteDescription && pc.remoteDescription.type) {
            pc.addIceCandidate(cand).catch(() => {});
          } else {
            pendingCandidatesRef.current.push(cand);
          }
        });
      });
      unsubsRef.current.push(unsubCand);
    })();

    return () => {
      cancelled = true;
      cleanup(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callId, role]);

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicOn(track.enabled);
    }
  };

  const toggleCam = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamOn(track.enabled);
      // Tell the partner so they can swap the blank video for my avatar.
      updateDoc(callDoc(), { [`${role}CamOn`]: track.enabled }).catch(() => {});
    }
  };

  // Detect whether the device has more than one camera (front + back) so we
  // only show the flip button when switching actually does something. Runs
  // after permission is granted (labels/devices are only populated then).
  useEffect(() => {
    if (!isVideo || !localStream) return;
    let cancelled = false;
    (async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = devices.filter((d) => d.kind === 'videoinput');
        if (!cancelled) setHasMultipleCameras(cams.length > 1);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isVideo, localStream]);

  // Flip between the front (selfie) and back camera on mobile. We open a new
  // getUserMedia stream with the opposite facingMode, hand the fresh video
  // track to the filter pipeline (which keeps the outbound sender + preview in
  // sync), and update our on/off + mirror state.
  const switchCamera = useCallback(async () => {
    if (switchingCam) return;
    const next = facingMode === 'user' ? 'environment' : 'user';
    setSwitchingCam(true);
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({
        video: getCameraConstraints(next).video,
        audio: false,
      });
      const newTrack = fresh.getVideoTracks()[0];
      if (!newTrack) {
        fresh.getTracks().forEach((t) => t.stop());
        return;
      }
      // Preserve the current on/off state on the new track.
      newTrack.enabled = camOn;
      cameraTrackRef.current = newTrack;
      await swapCameraTrack(newTrack);
      setFacingMode(next);
    } catch {
      /* denied / no back camera — keep current */
    } finally {
      setSwitchingCam(false);
    }
  }, [switchingCam, facingMode, camOn, swapCameraTrack]);

  // Stop sharing my screen: remove the extra track (renegotiates) and clear my
  // screen-id flag so the partner re-routes.
  const stopScreenShare = useCallback(async () => {
    const pc = pcRef.current;
    const screen = screenStreamRef.current;
    if (screen) screen.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;

    if (pc && screenSenderRef.current) {
      try {
        pc.removeTrack(screenSenderRef.current);
      } catch {
        /* ignore */
      }
    }
    screenSenderRef.current = null;
    setLocalScreenStream(null);

    try {
      await updateDoc(callDoc(), { [`${role}ScreenId`]: null });
    } catch {
      /* ignore */
    }
  }, [callDoc, role]);

  // Start sharing my screen as a SECOND video track (Zoom-style). The camera
  // keeps flowing so the partner still sees my face in the PiP.
  const startScreenShare = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc) return;
    let screen: MediaStream;
    try {
      screen = await navigator.mediaDevices.getDisplayMedia(SCREEN_CONSTRAINTS);
    } catch {
      return; // cancelled / denied
    }
    const screenTrack = screen.getVideoTracks()[0];
    if (!screenTrack) return;

    screenStreamRef.current = screen;
    setLocalScreenStream(screen);

    const sender = pc.addTrack(screenTrack, screen);
    screenSenderRef.current = sender;
    tuneVideoSender(sender, 'screen');

    try {
      await updateDoc(callDoc(), { [`${role}ScreenId`]: screen.id });
    } catch {
      /* ignore */
    }

    screenTrack.onended = () => stopScreenShare();
  }, [callDoc, role, stopScreenShare]);

  const toggleScreenShare = useCallback(() => {
    if (screenSharing) stopScreenShare();
    else startScreenShare();
  }, [screenSharing, startScreenShare, stopScreenShare]);

  // --- Auto-hide floating controls (WhatsApp-style) ------------------------
  // Reveal the toolbar + PiP and (re)start the countdown to hide them again.
  // Any tap / click / mouse-move / key press on the stage calls this.
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    // Only auto-hide while the call is live and no popovers are open.
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 4000);
  }, []);

  // Keep controls pinned while the filter picker is open or the call isn't
  // active yet; otherwise run the auto-hide timer.
  useEffect(() => {
    if (phase !== 'active' || showFilters) {
      setControlsVisible(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      return;
    }
    revealControls();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [phase, showFilters, revealControls]);

  // --- Bind streams to media elements --------------------------------------

  // Main stage: partner's screen > my screen > partner's camera.
  const mainStream = remoteScreenStream || localScreenStream || remoteCameraStream;
  const anyScreen = !!(remoteScreenStream || localScreenStream);
  // Only render actual video on the main stage when there's real content to
  // show. A partner camera whose track is disabled ("camera off") keeps the
  // stream truthy but produces no frames, which made the browser paint its
  // "no media" placeholder icon over a large empty area. In that case we fall
  // back to the partner avatar instead.
  const showMainVideo = anyScreen || (!!remoteCameraStream && !remoteCamOff);
  // Helper: attach a stream to a <video>/<audio> element and (re)start play.
  // Assigning srcObject alone doesn't reliably resume playback after a track
  // swap, which left the main stage showing the browser's "no media" icon.
  const attachStream = (
    el: HTMLMediaElement | null,
    stream: MediaStream | null
  ) => {
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  };

  useEffect(() => {
    attachStream(mainVideoRef.current, mainStream);
    attachStream(mainBgVideoRef.current, mainStream);
    // `mainFit` is included so the blurred backdrop (only mounted in 'contain'
    // mode) gets the stream attached the moment it appears.
  }, [mainStream, mainFit]);

  // Decide 'cover' vs 'contain' for the main stage by comparing the video's
  // aspect ratio to the stage's. This keeps the layout responsive on ANY mix
  // of devices (portrait phone ↔ landscape laptop) and on window resize /
  // orientation change, without ever cropping faces badly or leaving big empty
  // bars. Screen shares always use 'contain' so no content is ever cut off.
  useEffect(() => {
    const video = mainVideoRef.current;
    const stage = mainStageRef.current;
    if (!video || !stage || !mainStream) return;

    const recompute = () => {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const sw = stage.clientWidth;
      const sh = stage.clientHeight;
      if (!vw || !vh || !sw || !sh) return;

      // A shared screen must never be cropped.
      if (anyScreen) {
        setMainFit('contain');
        return;
      }

      const videoRatio = vw / vh;
      const stageRatio = sw / sh;
      // Relative difference between the two aspect ratios.
      const diff = Math.abs(videoRatio - stageRatio) / stageRatio;
      // Within ~35% we 'cover' (fill, tiny crop); beyond that the mismatch is
      // too large (e.g. portrait video on a wide stage) so we 'contain' + blur.
      setMainFit(diff <= 0.35 ? 'cover' : 'contain');
    };

    recompute();
    video.addEventListener('loadedmetadata', recompute);
    video.addEventListener('resize', recompute);
    window.addEventListener('resize', recompute);
    window.addEventListener('orientationchange', recompute);
    return () => {
      video.removeEventListener('loadedmetadata', recompute);
      video.removeEventListener('resize', recompute);
      window.removeEventListener('resize', recompute);
      window.removeEventListener('orientationchange', recompute);
    };
  }, [mainStream, anyScreen]);

  // My camera thumbnail mirrors the (filtered) camera preview.
  useEffect(() => {
    attachStream(localThumbRef.current, previewStream || localStream);
  }, [previewStream, localStream, anyScreen]);

  // Partner camera thumbnail.
  useEffect(() => {
    attachStream(remoteThumbRef.current, remoteCameraStream);
  }, [remoteCameraStream, anyScreen]);

  // Dedicated audio sink so the muted video elements don't drop partner audio.
  useEffect(() => {
    attachStream(remoteAudioRef.current, remoteCameraStream);
  }, [remoteCameraStream]);

  useEffect(() => {
    if (phase !== 'active') return;
    if (callStartRef.current == null) callStartRef.current = Date.now();
    const id = setInterval(() => {
      const started = callStartRef.current;
      if (started) setElapsed(Math.round((Date.now() - started) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Poll WebRTC transport stats to show how much data (kuota) the call uses.
  // `bytesSent` + `bytesReceived` across all transports covers audio, video
  // and screen-share media plus signaling overhead on the peer connection.
  useEffect(() => {
    if (phase !== 'active') return;
    const id = setInterval(async () => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        const stats = await pc.getStats();
        let total = 0;
        stats.forEach((report) => {
          if (report.type === 'transport') {
            total +=
              (report.bytesSent as number || 0) +
              (report.bytesReceived as number || 0);
          }
        });
        // Fallback for browsers that don't expose a `transport` report: sum the
        // inbound/outbound RTP streams instead.
        if (total === 0) {
          stats.forEach((report) => {
            if (report.type === 'outbound-rtp') {
              total += (report.bytesSent as number) || 0;
            } else if (report.type === 'inbound-rtp') {
              total += (report.bytesReceived as number) || 0;
            }
          });
        }
        if (total > 0) setDataUsed(total);
        if (total > 0) dataUsedRef.current = total;
      } catch {
        /* getStats can reject while closing; ignore */
      }
    }, 2000);
    return () => clearInterval(id);
  }, [phase]);

  const phaseLabel =
    phase === 'connecting'
      ? 'Menyiapkan…'
      : phase === 'ringing'
        ? `Memanggil ${partnerName || 'pasangan'}…`
        : phase === 'active'
          ? ''
          : 'Panggilan berakhir';

  const activeStatus = formatDuration(elapsed);
  const showRemoteCamThumb = isVideo && anyScreen && !!remoteCameraStream;
  // Fade the floating chrome (status pill, PiP, toolbar) together.
  const chromeShown = controlsVisible || phase !== 'active';

  return (
    <div
      className="fixed inset-0 z-50 bg-black h-[100dvh] w-screen overflow-hidden select-none"
      style={{ touchAction: 'manipulation' }}
      onPointerDown={revealControls}
      onPointerMove={revealControls}
      onKeyDown={revealControls}
    >
      {/* Off-screen filter pipeline elements */}
      {isVideo && (
        <>
          <video ref={hiddenVideoRef} playsInline muted className="hidden" />
          <canvas ref={canvasRef} className="hidden" />
        </>
      )}

      {/* Hidden audio sink for the partner's voice */}
      <audio ref={remoteAudioRef} autoPlay className="hidden" />

      {/* ============================================================
          MAIN REMOTE VIDEO (z-0): fills the whole viewport (100dvh),
          so on mobile it's full-bleed under the browser chrome. The
          floating self-view and toolbar sit on top via higher z-index.
          ============================================================ */}
      <div ref={mainStageRef} className="absolute inset-0 z-0 overflow-hidden bg-black">
        {isVideo ? (
          showMainVideo ? (
            /* === PARTNER VIDEO / SCREEN SHARE (fully responsive) ===
               `mainFit` is computed live from the video vs. stage aspect ratio
               (see effect above), so this works for ANY device mix and on
               resize / rotate:
                 • 'cover'   → fills the stage edge-to-edge (no empty space),
                               used when the ratios are close.
                 • 'contain' → shows the WHOLE frame uncropped and paints a
                               blurred copy behind it to fill the leftover area
                               (WhatsApp-style), used when ratios differ a lot
                               or a screen is being shared. */
            <>
              {mainFit === 'contain' && (
                <video
                  ref={mainBgVideoRef}
                  autoPlay
                  playsInline
                  muted
                  aria-hidden
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-50"
                />
              )}
              <video
                ref={mainVideoRef}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 w-full h-full ${
                  mainFit === 'cover' ? 'object-cover object-center' : 'object-contain'
                }`}
              />
            </>
          ) : (
            /* Partner video not arrived yet (ringing / camera off). */
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-indigo-900 to-gray-900 text-white/70">
              <div
                className={`w-24 h-24 rounded-full bg-white/10 flex items-center justify-center ${
                  partnerSpeaking ? 'ring-4 ring-emerald-400' : ''
                }`}
              >
                <User size={48} />
              </div>
              <p className="text-sm font-semibold">{partnerName || 'Pasangan'}</p>
            </div>
          )
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-indigo-900 to-gray-900">
            <div
              className={`relative w-28 h-28 rounded-full bg-white/10 flex items-center justify-center text-white/80 ${
                partnerSpeaking ? 'ring-4 ring-emerald-400' : ''
              }`}
            >
              {partnerSpeaking && (
                <>
                  <span className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping" />
                  <span className="absolute -inset-3 rounded-full border border-emerald-400/40 animate-pulse" />
                </>
              )}
              <User size={56} className="relative" />
            </div>
            <p className="text-white text-lg font-semibold">
              {partnerName || 'Pasangan'}
            </p>
            {phase === 'active' && (
              <p className="text-white/60 text-sm font-medium">
                {partnerSpeaking ? 'Sedang berbicara…' : activeStatus}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Connecting / ringing overlay (z-30, above everything) */}
      {phase !== 'active' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center text-white gap-3 bg-gray-900/80">
          {phase !== 'ended' && <Loader2 size={32} className="animate-spin" />}
          <p className="text-sm font-semibold">{phaseLabel}</p>
          {error && <p className="text-sm text-red-300 px-6 text-center">{error}</p>}
        </div>
      )}

      {/* Status pill (z-20) — fades with the rest of the chrome */}
      {phase === 'active' && (
        <div
          className={`absolute z-20 flex items-center gap-2 text-white text-xs sm:text-sm font-semibold bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-full max-w-[90%] transition-opacity duration-300 ${
            chromeShown ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ top: 'max(0.75rem, env(safe-area-inset-top))', left: '50%', transform: 'translateX(-50%)' }}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          {activeStatus}
          {dataUsed > 0 && (
            <span className="text-white/70 font-medium shrink-0">
              • {formatBytes(dataUsed)}
            </span>
          )}
          {remoteScreenStream && (
            <span className="text-emerald-300 truncate">
              • {partnerName || 'Pasangan'} berbagi layar
            </span>
          )}
        </div>
      )}

      {/* ============================================================
          FLOATING SELF-VIEW PiP (z-10): my own camera is ALWAYS
          visible in the corner during a video call, draggable & snaps
          to edges. In screen-share mode the partner's camera floats too.
          ============================================================ */}
      {isVideo && (
        <div
          className={`transition-opacity duration-300 ${
            chromeShown ? 'opacity-100' : 'opacity-60'
          }`}
        >
          {showRemoteCamThumb && (
            <DraggablePiP initialCorner="tr" stackIndex={0}>
              <div className="relative w-20 h-28 xs:w-24 xs:h-32 sm:w-32 sm:h-44 md:w-40 md:h-56 rounded-2xl overflow-hidden border-2 border-white/30 shadow-2xl bg-gray-700">
                <video
                  ref={remoteThumbRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover pointer-events-none"
                />
                {remoteCamOff && (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-800 text-white/60">
                    <VideoOff size={20} />
                  </div>
                )}
                <span className="absolute bottom-1 left-1 text-[10px] font-semibold text-white bg-black/50 px-1.5 py-0.5 rounded">
                  {partnerName || 'Pasangan'}
                </span>
              </div>
            </DraggablePiP>
          )}
          <DraggablePiP
            initialCorner="tr"
            stackIndex={showRemoteCamThumb ? 1 : 0}
          >
            <div
              className={`relative w-20 h-28 xs:w-24 xs:h-32 sm:w-32 sm:h-44 md:w-40 md:h-56 rounded-2xl overflow-hidden shadow-2xl bg-gray-700 ${
                iAmSpeaking ? 'border-2 border-emerald-400' : 'border-2 border-white/30'
              }`}
            >
              <video
                ref={localThumbRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover object-center pointer-events-none ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />
              {!camOn && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-800 text-white/60">
                  <VideoOff size={20} />
                </div>
              )}
            </div>
          </DraggablePiP>
        </div>
      )}

      {/* ============================================================
          FLOATING CONTROL BAR (z-20): glassmorphism toolbar pinned to
          the bottom, auto-hides after inactivity, reappears on tap.
          Sits above the safe-area inset on notched phones.
          ============================================================ */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 px-4 pt-10 pointer-events-none bg-gradient-to-t from-black/70 via-black/30 to-transparent transition-opacity duration-300 ${
          chromeShown ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        aria-hidden={!chromeShown}
      >
        {/* Filter picker floats just above the toolbar */}
        {isVideo && showFilters && phase === 'active' && (
          <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 px-3 py-2">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {FILTER_LIST.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => applyFilter(f.id)}
                  className={`shrink-0 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    filterId === f.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white/10 text-white/80 hover:bg-white/20'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* The glass toolbar itself */}
        <div className="pointer-events-auto flex items-center justify-center flex-wrap gap-2.5 sm:gap-3 rounded-full bg-white/10 backdrop-blur-xl border border-white/15 shadow-2xl px-3 py-2.5">
          {/* 1. Mute / Unmute */}
          <button
            type="button"
            onClick={toggleMic}
            className={`relative flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full transition-colors ${
              micOn ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white text-gray-900'
            }`}
            aria-label={micOn ? 'Matikan mikrofon' : 'Nyalakan mikrofon'}
          >
            {micOn && iAmSpeaking && (
              <span className="absolute inset-0 rounded-full ring-2 ring-emerald-400 animate-pulse" />
            )}
            {micOn ? <Mic size={22} /> : <MicOff size={22} />}
          </button>

          {/* 2. Toggle camera */}
          {isVideo && (
            <button
              type="button"
              onClick={toggleCam}
              className={`flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full transition-colors ${
                camOn ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-white text-gray-900'
              }`}
              aria-label={camOn ? 'Matikan kamera' : 'Nyalakan kamera'}
            >
              {camOn ? <Video size={22} /> : <VideoOff size={22} />}
            </button>
          )}

          {/* 3. Switch / flip camera (mobile, when >1 camera present) */}
          {isVideo && hasMultipleCameras && (
            <button
              type="button"
              onClick={switchCamera}
              disabled={switchingCam || !camOn}
              className="flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Ganti kamera depan/belakang"
              title="Ganti kamera"
            >
              {switchingCam ? (
                <Loader2 size={22} className="animate-spin" />
              ) : (
                <SwitchCamera size={22} />
              )}
            </button>
          )}

          {/* 4. Share screen (desktop only — hidden when unsupported) */}
          {isVideo && canShareScreen && (
            <button
              type="button"
              onClick={toggleScreenShare}
              className={`flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full transition-colors ${
                screenSharing
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              aria-label={screenSharing ? 'Berhenti berbagi layar' : 'Bagikan layar'}
              title={screenSharing ? 'Berhenti berbagi layar' : 'Bagikan layar'}
            >
              {screenSharing ? <MonitorX size={22} /> : <MonitorUp size={22} />}
            </button>
          )}

          {/* Filter picker toggle */}
          {isVideo && (
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full transition-colors ${
                showFilters || filterId !== 'none'
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              aria-label="Filter"
              title="Filter tampilan"
            >
              <Sparkles size={22} />
            </button>
          )}

          {/* 5. End call (prominent red, centre of attention) */}
          <button
            type="button"
            onClick={() => hangUp(true)}
            className="flex items-center justify-center w-14 h-12 sm:w-16 sm:h-14 rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors shadow-lg"
            aria-label="Akhiri panggilan"
          >
            <PhoneOff size={24} />
          </button>
        </div>
      </div>
    </div>
  );
}
