import { noise } from '../skia/hud';
import { DIVE_LEVELS, type DiveLevel, type DivePart } from './worlds';

/** World units: the screen is always 720 tall. The water line is at SURFACE. */
export const H = 720;
export const SURFACE = 96;

/** The sea floor's height at course x: gentle dunes, the same every time. */
export function floorY(x: number) {
  return 646 - 54 * noise(x / 320) - 24 * noise(x / 95 + 13);
}

export type PowerArt = 'shield' | 'magnet' | 'air' | 'heart';

export type Thing =
  | { kind: 'star'; x: number; y: number; t: number; got?: boolean }
  | { kind: 'power'; x: number; y: number; art: PowerArt; got?: boolean }
  | { kind: 'jelly'; x: number; y0: number; amp: number; phase: number }
  | { kind: 'puffer'; x: number; y: number; puff: number }
  | { kind: 'eel'; x: number; phase: number }
  | { kind: 'urchin'; x: number; r: number }
  | { kind: 'current'; x: number; w: number; dir: -1 | 1 };

/** A hint shows when the course reaches x. 'dark' and 'lowAir' are hints that are not course parts. */
export type Hint = { x: number; part: DivePart | 'dark' };

export type Course = { level: DiveLevel; things: Thing[]; hints: Hint[]; stars: number; length: number };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The eel's head height above the floor (0 = hidden in its rock, 1 = all the way out). */
export function eelOut(time: number, phase: number) {
  return Math.max(0, Math.min(1, Math.sin(time * 1.3 + phase) * 1.7 - 0.2));
}

export function jellyY(j: Extract<Thing, { kind: 'jelly' }>, time: number) {
  return j.y0 + Math.sin(time * 1.4 + j.phase) * j.amp;
}

export function buildCourse(levelIndex: number): Course {
  const level = DIVE_LEVELS[levelIndex];
  const prev = levelIndex > 0 && DIVE_LEVELS[levelIndex - 1].world === level.world ? DIVE_LEVELS[levelIndex - 1].parts : [];
  const fresh = level.parts.filter((p) => !prev.includes(p));
  const r = rng(level.seed * 7919);
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
  const things: Thing[] = [];
  const hints: Hint[] = [];
  const star = (x: number, y: number) => things.push({ kind: 'star', x, y, t: r() * 6 });

  // The first level of the dark trench says so right away.
  if (level.world === 2 && prev.length === 0) hints.push({ x: 500, part: 'dark' });

  let x = 900;
  let chunk = 0;
  const end = level.length - 500;
  const queue: DivePart[] = [...fresh];

  while (x < end) {
    const part: DivePart = queue.shift() ?? pick(level.parts);
    if (fresh.includes(part) && !hints.some((h) => h.part === part)) hints.push({ x, part });

    switch (part) {
      case 'swim': {
        // A wave of stars to follow up and down.
        const ph = r() * 6;
        const mid = 260 + r() * 160;
        for (let i = 0; i < 7; i++) star(x + i * 62, mid + Math.sin(i * 0.7 + ph) * 120);
        x += 7 * 62;
        break;
      }
      case 'urchin': {
        const n = 2 + Math.floor(r() * 2);
        for (let i = 0; i < n; i++) things.push({ kind: 'urchin', x: x + i * 130, r: 20 + r() * 6 });
        for (let i = 0; i < n + 1; i++) star(x - 65 + i * 130, floorY(x + i * 130) - 150);
        x += n * 130 + 40;
        break;
      }
      case 'jelly': {
        const y0 = 240 + r() * 220;
        things.push({ kind: 'jelly', x, y0, amp: 60 + r() * 30, phase: r() * 6 });
        const sy = y0 > 360 ? y0 - 190 : y0 + 190;
        for (let i = 0; i < 4; i++) star(x - 90 + i * 60, sy);
        x += 200;
        break;
      }
      case 'puffer': {
        const y = 230 + r() * 260;
        things.push({ kind: 'puffer', x, y, puff: 0 });
        const sy = y > 360 ? y - 170 : y + 170;
        for (let i = 0; i < 4; i++) star(x - 90 + i * 60, sy);
        x += 220;
        break;
      }
      case 'eel': {
        things.push({ kind: 'eel', x, phase: r() * 6 });
        for (let i = 0; i < 4; i++) star(x - 90 + i * 60, floorY(x) - 280 - Math.sin((i / 3) * Math.PI) * 30);
        x += 220;
        break;
      }
      case 'current': {
        const dir: -1 | 1 = r() < 0.5 ? -1 : 1;
        const w = 300;
        things.push({ kind: 'current', x, w, dir });
        // Stars along the way the water pushes.
        for (let i = 0; i < 5; i++) star(x + 30 + i * 60, 360 + dir * (i - 2) * 50);
        x += w + 60;
        break;
      }
      case 'air': {
        const y = 330 + r() * 160;
        things.push({ kind: 'power', x: x + 60, y, art: 'air' });
        star(x, y - 70);
        star(x + 120, y - 70);
        x += 180;
        break;
      }
    }

    const gap = level.speed * (0.9 + r() * 0.5);
    if (chunk % 6 === 3) things.push({ kind: 'power', x: x + gap * 0.5, y: 240 + r() * 200, art: r() < 0.5 ? 'shield' : 'magnet' });
    if (chunk === 9) things.push({ kind: 'power', x: x + gap * 0.5, y: 300, art: 'heart' });
    x += gap;
    chunk++;
  }

  const stars = things.filter((t) => t.kind === 'star').length;
  return { level, things, hints, stars, length: level.length };
}

export function levelStars(collected: number, total: number): 1 | 2 | 3 {
  const k = total ? collected / total : 1;
  return k >= 0.85 ? 3 : k >= 0.5 ? 2 : 1;
}
