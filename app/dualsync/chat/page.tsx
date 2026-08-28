'use client';

import { useEffect } from 'react';
import { useDualSync } from '../DualSyncContext';
import { useRealtime } from '../RealtimeContext';
import { LiveChat } from '../components/LiveChat';

export default function ChatPage() {
  const data = useDualSync();
  const { clearUnread } = useRealtime();

  // Entering the chat clears the unread badge.
  useEffect(() => {
    clearUnread();
  }, [clearUnread]);

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <LiveChat
        coupleId={data.coupleId}
        myUserId={data.myUserId}
        partnerId={data.partner!.id}
        partnerName={data.partner!.name}
      />
    </main>
  );
}
