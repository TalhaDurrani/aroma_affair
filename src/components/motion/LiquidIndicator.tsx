"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { cn } from '@/lib/utils';

type Box = { a: number; b: number; c: number; d: number }; // start, end, cross-start, cross-end insets

/**
 * A pill that slides to the active item like a drop of water: the leading
 * edge runs ahead (with a little overshoot), the trailing edge follows, so
 * the pill stretches while it travels and settles with a soft wobble.
 *
 * Place it inside the list and mark each item with `data-liquid-item`; the
 * item at index `active` is highlighted. Use -1 to hide the pill. The list is
 * found through the pill's own parent, because a parent's ref is not attached
 * yet when a child's first layout effect runs.
 */
export function LiquidIndicator({
  containerRef,
  active,
  axis = 'x',
  className,
}: {
  /** Optional: defaults to the pill's parent element. */
  containerRef?: RefObject<HTMLElement | null>;
  active: number;
  axis?: 'x' | 'y';
  className?: string;
}) {
  const self = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);

  // Direction and a counter for the settle wobble, worked out during render
  // so the right timings are in place on the frame the pill starts moving.
  const last = useRef(active);
  const dir = useRef<1 | -1>(1);
  const moves = useRef(0);
  if (active !== last.current) {
    if (active >= 0 && last.current >= 0) {
      dir.current = active > last.current ? 1 : -1;
      moves.current += 1;
    }
    last.current = active;
  }

  useLayoutEffect(() => {
    const container = containerRef?.current ?? self.current?.parentElement;
    if (!container) return;

    const measure = () => {
      const items = container.querySelectorAll<HTMLElement>('[data-liquid-item]');
      const el = items[active];
      if (!el) return setBox((b) => b); // keep last position while hidden
      const c = container.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      setBox(
        axis === 'x'
          ? { a: r.left - c.left, b: c.right - r.right, c: r.top - c.top, d: c.bottom - r.bottom }
          : { a: r.top - c.top, b: c.bottom - r.bottom, c: r.left - c.left, d: c.right - r.right }
      );
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    // Turn transitions on only after the first placement.
    const t = requestAnimationFrame(() => setReady(true));
    return () => {
      ro.disconnect();
      cancelAnimationFrame(t);
    };
  }, [active, axis, containerRef]);

  const lead = 'cubic-bezier(0.34, 1.45, 0.55, 1)'; // runs ahead, overshoots a touch
  const trail = 'cubic-bezier(0.7, 0, 0.3, 1)';
  // Moving forward, the "end" edge leads; moving back, the "start" edge leads.
  const startLeads = dir.current === -1;
  const [startProp, endProp, crossA, crossB] =
    axis === 'x' ? ['left', 'right', 'top', 'bottom'] : ['top', 'bottom', 'left', 'right'];

  const transition = ready
    ? [
        `${startProp} ${startLeads ? `0.42s ${lead}` : `0.58s ${trail} 0.06s`}`,
        `${endProp} ${startLeads ? `0.58s ${trail} 0.06s` : `0.42s ${lead}`}`,
        `${crossA} 0.3s ease`,
        `${crossB} 0.3s ease`,
        'opacity 0.25s ease',
      ].join(', ')
    : 'none';

  return (
    <span
      ref={self}
      aria-hidden="true"
      className="liquid-track pointer-events-none absolute"
      style={
        box
          ? {
              [startProp]: box.a,
              [endProp]: box.b,
              [crossA]: box.c,
              [crossB]: box.d,
              opacity: active < 0 ? 0 : 1,
              transition,
            }
          : { visibility: 'hidden' }
      }
    >
      <span
        key={moves.current}
        className={cn(
          'block h-full w-full rounded-full',
          moves.current > 0 && (axis === 'x' ? 'liquid-settle-x' : 'liquid-settle-y'),
          className
        )}
      />
    </span>
  );
}
