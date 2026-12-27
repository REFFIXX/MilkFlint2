// A live view that can grow out of the page and fill the window. It is the same element all the time,
// so what moves in it goes on, and a zoom or a turn stays.
import { Maximize2Icon, Minimize2Icon } from 'lucide-react';
import { type ReactElement, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Room around it while it fills the window. */
const EDGE = 12;
const MOVE_MS = 420;
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

const at = (rect: DOMRect): Keyframe => ({
  left: `${String(rect.left)}px`,
  top: `${String(rect.top)}px`,
  width: `${String(rect.width)}px`,
  height: `${String(rect.height)}px`,
});
const full = (): Keyframe =>
  at(new DOMRect(EDGE, EDGE, document.documentElement.clientWidth - EDGE * 2, window.innerHeight - EDGE * 2));
const focusedIn = (box: HTMLElement): HTMLElement | null =>
  document.activeElement instanceof HTMLElement && box.contains(document.activeElement) ? document.activeElement : null;
const moveMs = (): number => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : MOVE_MS);

export function PopOut({
  label,
  className,
  ownKeys = false,
  children,
}: {
  /** What it is: "globe", "map" */
  label: string;
  /** its size in the page */
  className: string;
  /** Esc and Tab belong to what is in it: a terminal */
  ownKeys?: boolean;
  /** or a function that puts the button in a place of its own */
  children: ReactNode | ((button: { out: boolean; toggle: () => void }) => ReactNode);
}): ReactElement {
  /** Its place in the page, which stays free while it is out. */
  const placeRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<'in' | 'out' | 'closing'>('in');
  const out = state !== 'in';

  // before the first picture, so it never jumps
  useLayoutEffect(() => {
    const box = boxRef.current;
    const place = placeRef.current;
    const button = buttonRef.current;
    if (!out || box === null || place === null) return;
    const from = at(place.getBoundingClientRect());
    // with a button of its own, the keyboard stays where it was: in the terminal
    const had = focusedIn(box);
    // the top layer: over the menu, and no parent can cut it off
    box.setAttribute('popover', 'manual');
    box.showPopover();
    (button ?? had)?.focus({ preventScroll: true });
    box.animate([from, full()], { duration: moveMs(), easing: EASE });
    return () => {
      const focused = focusedIn(box);
      if (box.matches(':popover-open')) box.hidePopover();
      box.removeAttribute('popover');
      if (focused !== null) (button ?? focused).focus({ preventScroll: true });
    };
  }, [out]);

  const close = useCallback(() => {
    setState((now) => (now === 'out' ? 'closing' : now));
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    const place = placeRef.current;
    if (state !== 'closing' || box === null || place === null) return;
    // from where it is now, also when it was still growing
    const from = at(box.getBoundingClientRect());
    const back = box.animate([from, at(place.getBoundingClientRect())], { duration: moveMs(), easing: EASE, fill: 'forwards' });
    back.onfinish = () => {
      setState('in');
    };
    return () => {
      back.onfinish = null;
      back.cancel();
    };
  }, [state]);

  useEffect(() => {
    if (state !== 'out') return;
    const box = boxRef.current;
    const outside = (e: Event): boolean => e.target instanceof Node && box?.contains(e.target) !== true;
    const onKey = (e: KeyboardEvent): void => {
      if (ownKeys) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab' || box === null) return;
      // the page behind it is not in use now
      const stops = [...box.querySelectorAll<HTMLElement>('button')];
      const next =
        stops[(stops.indexOf(document.activeElement as HTMLElement) + (e.shiftKey ? -1 : 1) + stops.length) % stops.length];
      e.preventDefault();
      next?.focus();
    };
    const onClick = (e: MouseEvent): void => {
      if (!outside(e)) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    const hold = (e: WheelEvent): void => {
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick, true);
    document.addEventListener('wheel', hold, { passive: false });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('wheel', hold);
    };
  }, [state, close, ownKeys]);

  const toggle = (): void => {
    if (out) close();
    else setState('out');
  };

  return (
    <div ref={placeRef} className={className}>
      <div
        ref={boxRef}
        {...(out ? { role: 'dialog', 'aria-modal': true, 'aria-label': `Live ${label}, full page` } : {})}
        className={cn(
          'h-full',
          out &&
            'fixed top-3 left-3 m-0 h-[calc(100dvh-1.5rem)] max-h-none w-[calc(100vw-1.5rem)] max-w-none overflow-visible border-0 bg-transparent p-0 text-foreground backdrop:bg-black/70 backdrop:transition-opacity backdrop:duration-300 starting:backdrop:opacity-0',
          out && !ownKeys && 'touch-none',
          state === 'closing' && 'backdrop:opacity-0',
        )}
      >
        <div className="relative h-full">
          {typeof children === 'function' ? (
            children({ out, toggle })
          ) : (
            <>
              {children}
              <Button
                ref={buttonRef}
                size="icon"
                variant="outline"
                className="absolute right-3 bottom-3 size-8 bg-popover/80 backdrop-blur-sm"
                aria-label={out ? `Close the full page ${label}` : `Show the ${label} on the full page`}
                title={out ? 'Close (Esc)' : 'Fill the page'}
                onClick={toggle}
              >
                {out ? <Minimize2Icon /> : <Maximize2Icon />}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
