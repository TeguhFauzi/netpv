'use client';

// Reusable, fully-responsive video "stage" for the Watch Party player.
//
// Why this exists: third-party embeds (VidSrc / SuperEmbed) ship a fixed-size
// iframe that overflows and gets clipped on phones. This component wraps the
// media in a 16:9 box that:
//   • keeps a locked 16:9 aspect ratio (CSS `aspect-ratio`, with a classic
//     `padding-bottom: 56.25%` fallback for old engines);
//   • fits inside BOTH the available width AND height of its parent, centred,
//     so it is never cropped and produces no double scrollbars;
//   • auto-adapts on resize / orientation change (desktop ⇄ mobile) purely in
//     CSS — no JS resize listeners needed.
//
// The heavy lifting lives in the `.player-stage` / `.player-frame` rules in
// app/globals.css (uses container-query units so the fit is relative to the
// stage, not the viewport — correct even with a top bar + controls present).

import type { ReactNode } from 'react';

interface ResponsivePlayerProps {
  /** Embed URL for an iframe provider (VidSrc / SuperEmbed). Ignored when
   *  `children` is provided. */
  src?: string;
  /** Accessible title for the iframe. */
  title?: string;
  /** Custom media to render instead of an iframe (e.g. an HTML5 <video>). */
  children?: ReactNode;
  /** Optional decorative layer painted full-bleed behind the frame — used for
   *  the blurred backdrop that fills the letterbox bars. */
  backdrop?: ReactNode;
  /** Extra classes for the outer stage. */
  className?: string;
}

export function ResponsivePlayer({
  src,
  title,
  children,
  backdrop,
  className,
}: ResponsivePlayerProps) {
  return (
    <div className={`player-stage${className ? ` ${className}` : ''}`}>
      {backdrop && <div className="player-backdrop">{backdrop}</div>}

      <div className="player-frame">
        {children ?? (
          <iframe
            key={src}
            src={src}
            title={title}
            // Let the embedded player use fullscreen, PiP and autoplay.
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="origin"
            loading="lazy"
          />
        )}
      </div>
    </div>
  );
}
