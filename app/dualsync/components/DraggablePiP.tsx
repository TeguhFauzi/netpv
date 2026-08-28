'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface DraggablePiPProps {
  /** Corner to start docked at. */
  initialCorner?: 'tl' | 'tr' | 'bl' | 'br';
  /** Margin (px) from the container edges when docked / clamped. */
  margin?: number;
  /** Unique key so multiple PiPs docked to the same corner stack nicely. */
  stackIndex?: number;
  children: React.ReactNode;
  className?: string;
}

interface Pos {
  x: number;
  y: number;
}

/**
 * A floating, draggable Picture-in-Picture container (WhatsApp-style). The user
 * can drag it anywhere within the nearest positioned ancestor; on release it
 * snaps to the closest horizontal edge and stays within bounds. Works with both
 * touch and mouse via Pointer Events.
 */
export function DraggablePiP({
  initialCorner = 'tr',
  margin = 12,
  stackIndex = 0,
  children,
  className = '',
}: DraggablePiPProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const getBounds = () => {
    const el = elRef.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent) return null;
    return {
      parentW: parent.clientWidth,
      parentH: parent.clientHeight,
      elW: el.offsetWidth,
      elH: el.offsetHeight,
    };
  };

  const clamp = useCallback(
    (x: number, y: number) => {
      const b = getBounds();
      if (!b) return { x, y };
      const maxX = Math.max(margin, b.parentW - b.elW - margin);
      const maxY = Math.max(margin, b.parentH - b.elH - margin);
      return {
        x: Math.min(Math.max(margin, x), maxX),
        y: Math.min(Math.max(margin, y), maxY),
      };
    },
    [margin]
  );

  // Compute the initial docked position once the element has a size.
  useEffect(() => {
    const b = getBounds();
    if (!b) return;
    const stackOffset = stackIndex * (b.elH + 8);
    const right = b.parentW - b.elW - margin;
    const bottom = b.parentH - b.elH - margin;
    const byCorner: Record<string, Pos> = {
      tl: { x: margin, y: margin + stackOffset },
      tr: { x: right, y: margin + stackOffset },
      bl: { x: margin, y: bottom - stackOffset },
      br: { x: right, y: bottom - stackOffset },
    };
    setPos(clamp(byCorner[initialCorner].x, byCorner[initialCorner].y));
    // Only run on mount / when corner changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCorner, stackIndex]);

  // Keep the PiP inside the frame when the viewport / container resizes.
  useEffect(() => {
    const onResize = () => {
      setPos((p) => (p ? clamp(p.x, p.y) : p));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [clamp]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!pos) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragState.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const st = dragState.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) st.moved = true;
    setPos(clamp(st.originX + dx, st.originY + dy));
  };

  const endDrag = (e: React.PointerEvent) => {
    const st = dragState.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragState.current = null;
    setDragging(false);

    // Snap to nearest horizontal edge (like WhatsApp).
    const b = getBounds();
    setPos((p) => {
      if (!p || !b) return p;
      const centerX = p.x + b.elW / 2;
      const snapX =
        centerX < b.parentW / 2 ? margin : b.parentW - b.elW - margin;
      return clamp(snapX, p.y);
    });
  };

  return (
    <div
      ref={elRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        transform: pos ? `translate(${pos.x}px, ${pos.y}px)` : undefined,
        touchAction: 'none',
        transition: dragging ? 'none' : 'transform 0.2s ease-out',
        // Hide until the initial position is computed to avoid a flash at 0,0.
        visibility: pos ? 'visible' : 'hidden',
        cursor: dragging ? 'grabbing' : 'grab',
      }}
      className={`absolute top-0 left-0 z-20 ${className}`}
    >
      {children}
    </div>
  );
}
