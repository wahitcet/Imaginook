import { HOP_LEVELS, type HopLevel, type HopPart } from './worlds';

/** World units: the screen is 720 tall. y grows downward; climbing means y gets smaller (negative). */
export const H = 720;

export type PlatKind = 'cloud' | 'move' | 'break' | 'spring';
export type Plat = {
  x: number;
  y: number;
  w: number;
  kind: PlatKind;
  /** Moving clouds swing around x by this much. */
  range: number;
  phase: number;
  /** 0 = whole; above 0 = seconds since it puffed away. */
  broken: number;
  squash: number;
  /** A rescue cloud after a fall: fades away on its own. */
  rescue?: number;
};

export type HopThing =
  | { kind: 'star'; x: number; y: number; t: number; got?: boolean }
  | { kind: 'flyer'; x: number; y: number; range: number; speed: number; phase: number; hit?: boolean }
  | { kind: 'power'; x: number; y: number; art: 'shield' | 'magnet' | 'heart' | 'bolt'; got?: boolean };

export type Wind = { y0: number; y1: number; dir: 1 | -1 };
export type HopHint = { y: number; part: HopPart };

export type HopCourse = {
  level: HopLevel;
  plats: Plat[];
  things: HopThing[];
  winds: Wind[];
  hints: HopHint[];
  stars: number;
  /** y of the rainbow goal (negative). */
  goal: number;
};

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

/**
 * Builds a level's fixed course for a screen `W` units wide. The same seed always gives the same course,
 * so a level can be learned; every cloud is within an easy reach of the one before.
 */
export function buildHopCourse(levelIndex: number, W: number): HopCourse {
  const level = HOP_LEVELS[levelIndex];
  const prev = levelIndex > 0 && HOP_LEVELS[levelIndex - 1].world === level.world ? HOP_LEVELS[levelIndex - 1].parts : [];
  const fresh = level.parts.filter((p) => !prev.includes(p));
  const r = rng(level.seed * 7907 + Math.round(W));
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
  const plats: Plat[] = [];
  const things: HopThing[] = [];
  const winds: Wind[] = [];
  const hints: HopHint[] = [];
  const goal = -level.height;
  const baseW = Math.max(78, 112 - levelIndex * 2.5);
  const margin = 50;

  // The home cloud: wide and safe.
  plats.push({ x: W / 2, y: 0, w: W * 0.8, kind: 'cloud', range: 0, phase: 0, broken: 0, squash: 0 });
  let y = 0;
  let x = W / 2;

  const gap = () => level.gap[0] + r() * (level.gap[1] - level.gap[0]);
  /** A new cloud above the last, never too far sideways. */
  const next = (kind: PlatKind, dy = gap(), w = baseW): Plat => {
    y -= dy;
    const reach = W * 0.42;
    x = Math.max(margin, Math.min(W - margin, x + (r() * 2 - 1) * reach));
    const p: Plat = { x, y, w, kind, range: 0, phase: r() * 6, broken: 0, squash: 0 };
    plats.push(p);
    return p;
  };
  const star = (sx: number, sy: number) => things.push({ kind: 'star', x: sx, y: sy, t: r() * 6 });
  const column = (sx: number, from: number, n: number, step = 70) => {
    for (let i = 0; i < n; i++) star(sx, from - i * step);
  };

  const queue: HopPart[] = [...fresh];
  let chunk = 0;
  while (y > goal + 380) {
    const part: HopPart = queue.shift() ?? pick(level.parts);
    if (fresh.includes(part) && !hints.some((h) => h.part === part)) hints.push({ y: y - 40, part });

    switch (part) {
      case 'basic':
      case 'float': {
        for (let i = 0; i < 3; i++) {
          const p = next('cloud');
          if (r() < 0.55) star(p.x, p.y - 70);
        }
        break;
      }
      case 'move': {
        for (let i = 0; i < 2; i++) {
          const p = next('move');
          p.range = 50 + r() * 50;
          p.x = Math.max(margin + p.range, Math.min(W - margin - p.range, p.x));
          star(p.x, p.y - 80);
        }
        next('cloud');
        break;
      }
      case 'break': {
        const a = next('break');
        star(a.x, a.y - 70);
        const b = next('break');
        star(b.x, b.y - 70);
        next('cloud');
        break;
      }
      case 'spring': {
        const p = next('spring', gap(), baseW + 10);
        // A tall column of stars to fly through, then the next cloud high above.
        column(p.x, p.y - 110, 5, 80);
        y -= 330;
        next('cloud', gap() * 0.5);
        break;
      }
      case 'flyer': {
        const p = next('cloud');
        const fy = p.y - 95;
        things.push({ kind: 'flyer', x: W / 2, y: fy, range: W * 0.3, speed: 1.1 + r() * 0.5, phase: r() * 6 });
        star(W / 2, fy - 70);
        y -= 60;
        next('cloud');
        break;
      }
      case 'rocket': {
        const p = next('cloud');
        things.push({ kind: 'power', x: p.x, y: p.y - 75, art: 'bolt' });
        // The rocket rushes up a long stretch: stars line its way.
        column(p.x, p.y - 200, 9, 110);
        for (let i = 0; i < 4; i++) next('cloud', 160 + r() * 40);
        break;
      }
      case 'wind': {
        const y0 = y - 30;
        for (let i = 0; i < 3; i++) {
          const p = next('cloud', gap(), baseW + 8);
          if (r() < 0.6) star(p.x, p.y - 70);
        }
        winds.push({ y0, y1: y - 40, dir: r() < 0.5 ? -1 : 1 });
        break;
      }
    }

    // Power-ups now and then, floating over a cloud.
    const last = plats[plats.length - 1];
    if (chunk % 5 === 2) things.push({ kind: 'power', x: last.x, y: last.y - 80, art: r() < 0.5 ? 'shield' : 'magnet' });
    if (chunk === 7) things.push({ kind: 'power', x: last.x, y: last.y - 80, art: 'heart' });
    chunk++;
  }
  // A wide last cloud right under the rainbow.
  y = Math.min(y - 140, goal + 200);
  plats.push({ x: W / 2, y, w: W * 0.6, kind: 'cloud', range: 0, phase: 0, broken: 0, squash: 0 });
  column(W / 2, y - 80, 2, 70);

  const stars = things.filter((t) => t.kind === 'star').length;
  return { level, plats, things, winds, hints, stars, goal };
}

/** 1 star for reaching the rainbow, 2 for half of the stars, 3 for nearly all of them. */
export function hopStars(collected: number, total: number): 1 | 2 | 3 {
  const k = total ? collected / total : 1;
  return k >= 0.85 ? 3 : k >= 0.5 ? 2 : 1;
}
