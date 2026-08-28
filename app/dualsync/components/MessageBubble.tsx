'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  WifiOff,
  Phone,
  Video as VideoIcon,
  PhoneMissed,
  Reply,
  Trash2,
  Ban,
  Eye,
  Flame,
} from 'lucide-react';
import { MediaKind } from '@/lib/chatMedia';

export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read';

export interface ReplyQuote {
  id: string;
  senderId: string;
  // Short preview text of the quoted message.
  preview: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  content: string;
  createdAt: Date | null;
  mediaUrl?: string | null;
  mediaType?: MediaKind | null;
  pending?: boolean;
  // Soft-delete tombstone ("Pesan ini dihapus").
  deleted?: boolean;
  // Reply / quote metadata.
  replyTo?: ReplyQuote | null;
  // Call-log bubble.
  type?: 'text' | 'call';
  callMode?: 'audio' | 'video';
  callStatus?: 'completed' | 'missed';
  callDurationSec?: number;
  // View-once image ("sekali lihat").
  viewOnce?: boolean;
  viewOnceOpenedBy?: string[];
}

interface MessageBubbleProps {
  msg: ChatMessage;
  mine: boolean;
  myUserId: string;
  status: MessageStatus;
  partnerName: string | null;
  onReply: (msg: ChatMessage) => void;
  onDelete: (msg: ChatMessage) => void;
  onOpenViewOnce: (msg: ChatMessage) => void;
}

function formatTime(ts: Date | null) {
  return ts
    ? ts.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : '';
}

function formatCallDuration(secs: number) {
  if (secs <= 0) return '';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  if (m > 0) return `${m}m ${s}d`;
  return `${s} detik`;
}

function StatusTicks({ status }: { status: MessageStatus }) {
  if (status === 'pending') return <Clock size={12} className="text-indigo-200" />;
  if (status === 'sent') return <Check size={13} className="text-indigo-200" />;
  if (status === 'delivered')
    return <CheckCheck size={13} className="text-indigo-200" />;
  return <CheckCheck size={13} className="text-sky-300" />;
}

export function MessageBubble({
  msg,
  mine,
  myUserId,
  status,
  partnerName,
  onReply,
  onDelete,
  onOpenViewOnce,
}: MessageBubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Dismiss the action menu on outside click.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  const startLongPress = () => {
    longPressTimer.current = setTimeout(() => setMenuOpen(true), 450);
  };
  const cancelLongPress = () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  };

  // ---- Call bubble ---------------------------------------------------------
  if (msg.type === 'call') {
    const missed = msg.callStatus === 'missed';
    const CallIcon = missed
      ? PhoneMissed
      : msg.callMode === 'video'
        ? VideoIcon
        : Phone;
    const label =
      (msg.callMode === 'video' ? 'Panggilan video' : 'Panggilan suara') +
      (missed ? ' tak terjawab' : '');
    return (
      <div className="flex justify-center">
        <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-full px-3 py-1.5 text-xs text-gray-600 shadow-sm">
          <CallIcon
            size={14}
            className={missed ? 'text-red-500' : 'text-indigo-500'}
          />
          <span className="font-medium">{label}</span>
          {!missed && msg.callDurationSec ? (
            <span className="text-gray-400">
              · {formatCallDuration(msg.callDurationSec)}
            </span>
          ) : null}
          <span className="text-gray-300">· {formatTime(msg.createdAt)}</span>
        </div>
      </div>
    );
  }

  // ---- Deleted tombstone ---------------------------------------------------
  if (msg.deleted) {
    return (
      <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
        <div
          className={`max-w-[75%] px-3 py-2 rounded-2xl text-sm italic flex items-center gap-1.5 ${
            mine
              ? 'bg-[#dcf8c6] text-gray-400 rounded-br-sm'
              : 'bg-white border border-gray-200 text-gray-400 rounded-bl-sm'
          }`}
        >
          <Ban size={13} />
          Pesan ini dihapus
        </div>
      </div>
    );
  }

  // View-once state for the current user.
  const alreadyOpened = (msg.viewOnceOpenedBy || []).includes(myUserId);
  const isViewOnceImage =
    msg.viewOnce && msg.mediaType === 'image' && !!msg.mediaUrl;

  return (
    <div className={`group flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className="relative max-w-[75%]">
        <div
          onContextMenu={(e) => {
            e.preventDefault();
            setMenuOpen(true);
          }}
          onTouchStart={startLongPress}
          onTouchEnd={cancelLongPress}
          onTouchMove={cancelLongPress}
          className={`px-2 py-2 rounded-2xl text-sm select-none shadow-sm ${
            mine
              ? `${msg.pending ? 'bg-[#eafbe1]' : 'bg-[#dcf8c6]'} text-gray-800 rounded-br-sm`
              : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm'
          }`}
        >
          {/* Reply quote */}
          {msg.replyTo && (
            <div
              className={`mb-1 px-2 py-1 rounded-lg border-l-2 text-xs ${
                mine
                  ? 'bg-black/5 border-emerald-500 text-gray-600'
                  : 'bg-gray-100 border-emerald-500 text-gray-500'
              }`}
            >
              <p className="font-semibold text-emerald-700">
                {msg.replyTo.senderId === myUserId ? 'Kamu' : partnerName || 'Pasangan'}
              </p>
              <p className="truncate opacity-80">{msg.replyTo.preview}</p>
            </div>
          )}

          {/* View-once image */}
          {isViewOnceImage ? (
            alreadyOpened ? (
              <div className="flex items-center gap-2 px-1 py-0.5 text-xs italic text-gray-400">
                <Flame size={13} /> Foto telah dibuka
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenViewOnce(msg)}
                className="flex items-center gap-2 px-1 py-0.5 text-sm font-medium text-emerald-700"
              >
                <span className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-emerald-100">
                  <Eye size={13} />
                </span>
                <span>Lihat sekali</span>
              </button>
            )
          ) : (
            <>
              {msg.mediaUrl && msg.mediaType === 'image' && (
                <a href={msg.mediaUrl} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={msg.mediaUrl}
                    alt="Gambar"
                    className="rounded-xl max-h-64 w-auto object-cover mb-1"
                  />
                </a>
              )}
              {msg.mediaUrl && msg.mediaType === 'video' && (
                <video
                  src={msg.mediaUrl}
                  controls
                  className="rounded-xl max-h-64 w-auto mb-1"
                />
              )}
              {msg.mediaUrl && msg.mediaType === 'audio' && (
                <audio
                  src={msg.mediaUrl}
                  controls
                  className="mb-1 h-10 w-56 max-w-full"
                />
              )}
            </>
          )}

          {msg.content && (
            <p className="break-words whitespace-pre-wrap px-2">{msg.content}</p>
          )}

          <p
            className={`text-[10px] mt-1 px-2 flex items-center gap-1 text-gray-400 ${
              mine ? 'justify-end' : ''
            }`}
          >
            {msg.pending ? (
              <>
                <WifiOff size={10} /> Menunggu koneksi
              </>
            ) : (
              <>
                {formatTime(msg.createdAt)}
                {mine && <StatusTicks status={status} />}
              </>
            )}
          </p>
        </div>

        {/* Action menu (reply / delete) */}
        {menuOpen && (
          <div
            ref={menuRef}
            className={`absolute z-20 top-full mt-1 ${
              mine ? 'right-0' : 'left-0'
            } bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[9rem] overflow-hidden`}
          >
            <button
              type="button"
              onClick={() => {
                onReply(msg);
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              <Reply size={15} /> Balas
            </button>
            {mine && (
              <button
                type="button"
                onClick={() => {
                  onDelete(msg);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <Trash2 size={15} /> Hapus untuk semua
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
