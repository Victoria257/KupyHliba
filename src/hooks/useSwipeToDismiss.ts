import { useEffect, useRef } from 'react';

interface UseSwipeToDismissOptions {
  enabled: boolean;
  onClose: () => void;
}

function getScrollableAncestor(
  target: EventTarget | null,
  boundary: HTMLElement
): HTMLElement | null {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    if (node.scrollHeight > node.clientHeight + 2) {
      const overflowY = window.getComputedStyle(node).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        return node;
      }
    }
    node = node.parentElement;
  }
  return null;
}

export function useSwipeToDismiss<T extends HTMLElement = HTMLDivElement>({
  enabled,
  onClose,
}: UseSwipeToDismissOptions) {
  const sheetRef = useRef<T | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const el = sheetRef.current;
    if (!enabled || !el) return;

    el.style.transform = '';
    el.style.transition = '';

    let tracking = false;
    let dragging = false;
    let cancelled = false;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let currentDy = 0;
    let scrollableAncestor: HTMLElement | null = null;
    let closeTimer: number | null = null;
    let resetTimer: number | null = null;
    let closing = false;

    const clearTimers = () => {
      if (closeTimer !== null) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }
      if (resetTimer !== null) {
        window.clearTimeout(resetTimer);
        resetTimer = null;
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (closing || e.touches.length !== 1) return;
      clearTimers();

      const touch = e.touches[0];
      scrollableAncestor = getScrollableAncestor(e.target, el);
      if (scrollableAncestor && scrollableAncestor.scrollTop > 2) {
        tracking = false;
        return;
      }

      tracking = true;
      dragging = false;
      cancelled = false;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = Date.now();
      currentDy = 0;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!tracking || cancelled || closing || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (!dragging) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
          cancelled = true;
          tracking = false;
          return;
        }
        if (dy < -6) {
          cancelled = true;
          tracking = false;
          return;
        }
        if (scrollableAncestor && scrollableAncestor.scrollTop > 2) {
          cancelled = true;
          tracking = false;
          return;
        }
        if (dy > 8 && dy > Math.abs(dx) * 1.15) {
          dragging = true;
        } else {
          return;
        }
      }

      if (e.cancelable) {
        e.preventDefault();
      }
      currentDy = Math.max(0, dy);
      el.style.transition = 'none';
      el.style.transform = `translateY(${currentDy}px)`;
    };

    const finishDrag = () => {
      if (!tracking) return;
      tracking = false;

      if (!dragging) return;
      dragging = false;

      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = currentDy / elapsed;
      const shouldDismiss =
        currentDy > 85 || (currentDy > 35 && velocity > 0.45);

      if (shouldDismiss) {
        closing = true;
        if (
          document.activeElement instanceof HTMLElement &&
          el.contains(document.activeElement)
        ) {
          document.activeElement.blur();
        }
        el.style.transition = 'transform 180ms ease-out';
        el.style.transform = 'translateY(100%)';
        closeTimer = window.setTimeout(() => {
          onCloseRef.current();
        }, 165);
      } else {
        el.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'translateY(0px)';
        resetTimer = window.setTimeout(() => {
          if (sheetRef.current) {
            sheetRef.current.style.transition = '';
            sheetRef.current.style.transform = '';
          }
        }, 220);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', finishDrag, { passive: true });
    el.addEventListener('touchcancel', finishDrag, { passive: true });

    return () => {
      clearTimers();
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', finishDrag);
      el.removeEventListener('touchcancel', finishDrag);
      el.style.transition = '';
      el.style.transform = '';
    };
  }, [enabled]);

  return sheetRef;
}
