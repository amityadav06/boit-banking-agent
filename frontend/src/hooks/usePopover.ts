import type { CSSProperties } from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const GAP = 4;
const VIEWPORT_MARGIN = 8;

/**
 * Open/close state and placement for a floating panel anchored to a trigger (select lists,
 * date pickers). The panel is `position: fixed`, so scrolling containers such as the dialog
 * body cannot clip it. It is rendered inline rather than portalled, because content outside a
 * modal `<dialog>` is inert. It opens below the trigger, or above it when there is more room.
 */
export function usePopover<T extends HTMLElement, P extends HTMLElement>() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<T>(null);
  const panelRef = useRef<P>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;
    const r = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const flipUp = spaceBelow < panel.offsetHeight + GAP + VIEWPORT_MARGIN && r.top > spaceBelow;
    setStyle({
      top: flipUp ? r.top - panel.offsetHeight - GAP : r.bottom + GAP,
      left: Math.max(VIEWPORT_MARGIN, Math.min(r.left, window.innerWidth - panel.offsetWidth - VIEWPORT_MARGIN)),
      minWidth: r.width,
    });
  }, []);

  // Measure before paint, and follow the trigger while anything scrolls or resizes.
  useLayoutEffect(() => {
    if (!open) {
      setStyle({ visibility: 'hidden' });
      return;
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place]);

  // Close on a pointer press anywhere outside the trigger and the panel.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!triggerRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  /** Close and hand focus back to the trigger (keyboard users stay where they were). */
  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  return { open, setOpen, close, triggerRef, panelRef, style, reposition: place };
}
