import { LEVELS, WORLDS, type Block, type Flyer, type LevelDef, type Part } from './worlds';

/** World units: the screen is always 720 tall; the ground line is here. */
export const H = 720;
export const GROUND = 560;

export type Thing =
  | { kind: 'block'; x: number; w: number; h: number; art: Block; hit?: boolean }
  | { kind: 'flyer'; x: number; y: number; art: Flyer; phase: number; hit?: boolean }
  | { kind: 'spring'; x: number; squash: number }
  | { kind: 'star'; x: number; y: number; got?: boolean; t: number }
  | { kind: 'power'; x: number; y: number; art: 'shield' | 'magnet' | 'heart'; got?: boolean };

export type Platform = { x: number; w: number; y: number };
export type Pit = { x0: number; x1: number };
export type Hint = { x: number; part: Part };

export type Course = {
  level: LevelDef;
  things: Thing[];
  platforms: Platform[];
  pits: Pit[];
  hints: Hint[];
  stars: number;
  length: number;
};

/** Same numbers for the same seed: a level is always the same course, so it can be learned. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stars along a jump's arc, starting at x, peaking `top` above the ground. */
function arc(things: Thing[], x: number, span: number, top: number, n: number) {
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0.5 : i / (n - 1);
    const y = GROUND - 60 - Math.sin(k * Math.PI) * top;
    things.push({ kind: 'star', x: x + k * span, y, t: Math.random() * 6 });
  }
}

function line(things: Thing[], x: number, y: number, n: number, gap = 52) {
  for (let i = 0; i < n; i++) things.push({ kind: 'star', x: x + i * gap, y, t: Math.random() * 6 });
}

export function buildCourse(levelIndex: number): Course {
  const level = LEVELS[levelIndex];
  const world = WORLDS[level.world];
  const prev = levelIndex > 0 && LEVELS[levelIndex - 1].world === level.world ? LEVELS[levelIndex - 1].parts : [];
  const fresh = new Set(level.parts.filter((p) => !prev.includes(p)));
  if (levelIndex === 0) fresh.add('single');
  const r = rng(level.seed * 7919);
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
  const things: Thing[] = [];
  const platforms: Platform[] = [];
  const pits: Pit[] = [];
  const hints: Hint[] = [];

  let x = 900;
  let chunk = 0;
  let lastPart: Part | null = null;
  const end = level.length - 600;
  // New ideas come first and alone, each with a hint, before the mix starts.
  const queue: Part[] = [...fresh];

  while (x < end) {
    let part: Part = queue.shift() ?? pick(level.parts);
    if (part === lastPart && part !== 'single' && r() < 0.6) part = 'single';
    if (fresh.has(part) && !hints.some((h) => h.part === part)) hints.push({ x, part });
    // Rarely a quiet stretch with a ribbon of stars, for breathing room.
    if (chunk > 0 && chunk % 5 === 0) {
      line(things, x, GROUND - 40 - r() * 80, 5);
      x += 420;
    }

    switch (part) {
      case 'single': {
        const art = pick(world.small);
        const h = 48 + r() * 14;
        things.push({ kind: 'block', x, w: 54 + r() * 10, h, art });
        if (r() < 0.65) arc(things, x - 90, 240, 150, 4);
        x += 120;
        break;
      }
      case 'tall': {
        things.push({ kind: 'block', x, w: 58, h: 100 + r() * 12, art: world.tall });
        arc(things, x - 100, 260, 210, 3);
        x += 120;
        break;
      }
      case 'double': {
        const gap = 70 + r() * 30;
        things.push({ kind: 'block', x, w: 54, h: 52, art: pick(world.small) });
        things.push({ kind: 'block', x: x + 54 + gap, w: 54, h: 52, art: pick(world.small) });
        arc(things, x - 60, 54 * 2 + gap + 120, 280, 5);
        x += 54 * 2 + gap + 80;
        break;
      }
      case 'flyLow': {
        things.push({ kind: 'flyer', x, y: GROUND - 46, art: world.flyer, phase: r() * 6 });
        arc(things, x - 40, 200, 170, 3);
        x += 140;
        break;
      }
      case 'flyHigh': {
        // Stay on the ground under this one: the stars show the way.
        things.push({ kind: 'flyer', x: x + 100, y: GROUND - 165, art: world.flyer, phase: r() * 6 });
        line(things, x, GROUND - 36, 5, 50);
        x += 300;
        break;
      }
      case 'pit': {
        const w = 150 + r() * 60;
        pits.push({ x0: x, x1: x + w });
        arc(things, x - 50, w + 100, 170, 4);
        x += w + 60;
        break;
      }
      case 'spring': {
        things.push({ kind: 'spring', x, squash: 0 });
        arc(things, x + 60, 520, 360, 7);
        x += 700;
        break;
      }
      case 'stairs': {
        // Ledges over a wide pit: hop from one to the next.
        const pitW = 600;
        pits.push({ x0: x, x1: x + pitW });
        const steps: [number, number][] = [
          [x + 10, 95],
          [x + 220, 165],
          [x + 430, 95],
        ];
        for (const [px, ph] of steps) {
          platforms.push({ x: px, w: 140, y: GROUND - ph });
          line(things, px + 30, GROUND - ph - 40, 2, 70);
        }
        x += pitW + 60;
        break;
      }
    }

    // A power-up now and then, floating in the gap before the next moment.
    const gapAfter = level.speed * (1.0 + r() * 0.6) + (part === 'spring' ? 0 : 60);
    if (chunk % 6 === 3) things.push({ kind: 'power', x: x + gapAfter * 0.45, y: GROUND - 120, art: r() < 0.5 ? 'shield' : 'magnet' });
    if (chunk === 9) things.push({ kind: 'power', x: x + gapAfter * 0.45, y: GROUND - 130, art: 'heart' });
    x += gapAfter;
    lastPart = part;
    chunk++;
  }

  const stars = things.filter((t) => t.kind === 'star').length;
  return { level, things, platforms, pits, hints, stars, length: level.length };
}

/** 1 star for reaching the flag, 2 for half of the stars, 3 for nearly all of them. */
export function levelStars(collected: number, total: number): 1 | 2 | 3 {
  const k = total ? collected / total : 1;
  return k >= 0.85 ? 3 : k >= 0.5 ? 2 : 1;
}
