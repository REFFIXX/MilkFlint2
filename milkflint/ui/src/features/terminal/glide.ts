// Soft scrolling for xterm.js, which moves by whole lines. This moves the picture by the part of a
// line that is left, so it glides under the wheel or a finger, and always rests on a whole line.
import type { Terminal } from '@xterm/xterm';

/** The time to come most of the way, in ms. */
const EASE_MS = 55;
/** Without a new turn of the wheel it settles on a line. */
const REST_MS = 110;
/** How far a finger that lets go throws it: ms at the last speed. */
const THROW_MS = 260;

/** Where it is after `ms`, on its way to `target`. */
export function glideStep(now: number, target: number, ms: number): number {
  const next = target + (now - target) * Math.exp(-ms / EASE_MS);
  return Math.abs(next - target) < 0.02 ? target : next;
}

/** Needs `term.open()` first, and `smoothScrollDuration: 0`. Gives back how to stop it. */
export function glide(term: Terminal): () => void {
  const screen = term.element?.querySelector<HTMLElement>('.xterm-screen');
  if (screen === null || screen === undefined) return () => undefined;
  let at = 0;
  let target = 0;
  let frame = 0;
  let last = 0;
  let turned = 0;
  let line = -1;
  let shift = 0;
  /** The first line of what is on the screen now, which follows a moment later. */
  let drawnLine = -1;

  const lineHeight = (): number => screen.clientHeight / term.rows;
  const show = (): void => {
    screen.style.transform = shift === 0 ? '' : `translateY(${String(-shift)}px)`;
  };
  const stop = (): void => {
    cancelAnimationFrame(frame);
    frame = 0;
    line = -1;
    shift = 0;
    show();
  };
  const step = (time: number): void => {
    // new output pushed the lines on, or a key went to the bottom: that wins
    if (line !== -1 && term.buffer.active.viewportY !== line) {
      stop();
      return;
    }
    if (time - turned > REST_MS) target = Math.round(target);
    // the time of a picture can be before the turn of the wheel that asked for it
    at = glideStep(at, target, Math.min(50, Math.max(0, time - last)));
    last = time;
    const next = Math.floor(at);
    shift = (at - next) * lineHeight();
    // it counts in whole pixels, so it can end up one line off, and then needs a second try
    for (let i = 0; i < 3 && term.buffer.active.viewportY !== next; i++) term.scrollToLine(next);
    line = term.buffer.active.viewportY;
    // otherwise when the new lines are drawn, or it would jump for one picture
    if (drawnLine === line) show();
    if (at === target && time - turned > REST_MS) {
      frame = 0;
      line = -1;
      return;
    }
    frame = requestAnimationFrame(step);
  };
  const by = (lines: number): void => {
    const buffer = term.buffer.active;
    if (frame === 0) {
      at = target = buffer.viewportY;
      last = turned = performance.now();
      frame = requestAnimationFrame(step);
    }
    turned = performance.now();
    target = Math.min(buffer.baseY, Math.max(0, target + lines));
  };
  /** A program with the full screen, such as vi or top, gets the wheel itself. */
  const own = (): boolean => term.buffer.active.type === 'normal' && term.modes.mouseTrackingMode === 'none';

  const drawn = term.onRender(() => {
    drawnLine = term.buffer.active.viewportY;
    show();
  });
  // before xterm.js, which takes the wheel itself and does not ask its own wheel handler here
  const root = term.element;
  const wheel = (e: WheelEvent): void => {
    if (!own() || e.ctrlKey || e.deltaY === 0) return;
    e.preventDefault();
    e.stopPropagation();
    by(e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY : e.deltaY / lineHeight());
  };
  root?.addEventListener('wheel', wheel, { capture: true, passive: false });

  let finger: { y: number; time: number; speed: number } | undefined;
  const down = (e: TouchEvent): void => {
    const touch = e.touches[0];
    finger =
      touch !== undefined && e.touches.length === 1 && own() ? { y: touch.clientY, time: e.timeStamp, speed: 0 } : undefined;
  };
  const move = (e: TouchEvent): void => {
    const touch = e.touches[0];
    if (finger === undefined || touch === undefined) return;
    const lines = (finger.y - touch.clientY) / lineHeight();
    const ms = Math.max(1, e.timeStamp - finger.time);
    finger = { y: touch.clientY, time: e.timeStamp, speed: finger.speed * 0.6 + (lines / ms) * 0.4 };
    e.preventDefault();
    by(lines);
  };
  const up = (): void => {
    if (finger !== undefined && Math.abs(finger.speed) > 0.01) by(finger.speed * THROW_MS);
    finger = undefined;
  };
  screen.addEventListener('touchstart', down, { passive: true });
  screen.addEventListener('touchmove', move, { passive: false });
  screen.addEventListener('touchend', up);
  return () => {
    stop();
    drawn.dispose();
    root?.removeEventListener('wheel', wheel, { capture: true });
    screen.removeEventListener('touchstart', down);
    screen.removeEventListener('touchmove', move);
    screen.removeEventListener('touchend', up);
  };
}
