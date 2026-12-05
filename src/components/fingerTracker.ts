import type { GestureResponderEvent } from 'react-native';

type XY = { x: number; y: number };

/**
 * Follows the one finger that started a drawing, in the drawing view's own pixels.
 *
 * Android tablets break the simple `locationX/Y` approach in two ways: a resting palm or second
 * finger sends its own move events (the line then jumps to the palm, usually at the bottom of the
 * screen), and `locationX/Y` is sometimes measured against another view. So we remember where the
 * view sits on screen when the finger lands, follow that finger by its id, and use page positions.
 */
export class FingerTracker {
  private id: string | number | null = null;
  private originX = 0;
  private originY = 0;
  private last: XY | null = null;
  /** Largest believable move between two events, in view pixels; anything larger is a glitch. */
  private maxJump = Infinity;

  /** Call on grant. Returns where the finger landed, in view pixels. */
  start(e: GestureResponderEvent, viewWidth: number): XY {
    const n = e.nativeEvent;
    this.id = n.identifier;
    this.originX = n.pageX - n.locationX;
    this.originY = n.pageY - n.locationY;
    this.maxJump = Math.max(120, viewWidth * 0.35);
    this.last = { x: n.locationX, y: n.locationY };
    return this.last;
  }

  /** Call on move. Returns the drawing finger's position, or null when this event should be ignored. */
  move(e: GestureResponderEvent): XY | null {
    if (this.id === null) return null;
    const n = e.nativeEvent;
    const finger = n.touches?.find((t) => t.identifier === this.id) ?? (n.identifier === this.id ? n : null);
    if (!finger) return null;
    const p = { x: finger.pageX - this.originX, y: finger.pageY - this.originY };
    if (this.last && Math.hypot(p.x - this.last.x, p.y - this.last.y) > this.maxJump) return null;
    this.last = p;
    return p;
  }

  /** Whether more than one finger is on the screen right now (a pinch, or a palm). */
  static multiTouch(e: GestureResponderEvent): boolean {
    return (e.nativeEvent.touches?.length ?? 1) > 1;
  }

  end() {
    this.id = null;
    this.last = null;
  }
}

/**
 * Runs `fn` at most once per screen frame. Drawing re-renders the whole picture, and on a slow
 * tablet doing that for every touch event (120+ a second) clogs the app and delays the notes.
 */
export function frameThrottle(fn: () => void): { schedule: () => void; flush: () => void; cancel: () => void } {
  let pending: number | null = null;
  return {
    schedule() {
      if (pending !== null) return;
      pending = requestAnimationFrame(() => {
        pending = null;
        fn();
      });
    },
    flush() {
      if (pending !== null) cancelAnimationFrame(pending);
      pending = null;
      fn();
    },
    cancel() {
      if (pending !== null) cancelAnimationFrame(pending);
      pending = null;
    },
  };
}
