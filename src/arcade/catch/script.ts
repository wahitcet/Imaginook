import type { PowerKind } from '../skia/hud';
import { LEVELS, WORLDS, type Art, type Idea } from './worlds';

export type DropKind = 'good' | 'gold' | 'bad' | 'power';

/** One planned drop: when, where (0..1 across the screen) and what. */
export type Drop = {
  t: number;
  x: number;
  kind: DropKind;
  art: Art;
  power?: PowerKind;
  /** Multiplies the level's falling speed. */
  speed: number;
  /** Sideways speed for bouncing things (they bounce off the screen edges). */
  vx: number;
  fast: boolean;
};

export type Script = { drops: Drop[]; good: number; duration: number; fresh: Idea[] };

/** Same numbers for the same seed: a level always rains the same way, so it can be learned. */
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

const POWERS: [Idea, PowerKind][] = [
  ['magnet', 'magnet'],
  ['slow', 'slow'],
  ['double', 'double'],
  ['shield', 'shield'],
];

export function buildScript(levelIndex: number): Script {
  const level = LEVELS[levelIndex];
  const world = WORLDS[level.world];
  const prev = levelIndex > 0 ? LEVELS[levelIndex - 1].ideas : [];
  const fresh = level.ideas.filter((i) => !prev.includes(i));
  const has = (i: Idea) => level.ideas.includes(i);
  const r = rng(level.seed * 7919);
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
  const drops: Drop[] = [];
  const powers = POWERS.filter(([idea]) => has(idea)).map(([, p]) => p);

  // New ideas first show up early and on their own, so the hint matches what the child sees.
  const firstAt: Partial<Record<Idea, number>> = {};
  fresh.forEach((idea, i) => (firstAt[idea] = 5 + i * 7));

  let t = 1.6;
  let lastX = 0.5;
  let nextPower = 10 + r() * 4;
  let pattern = 0;
  while (t < level.duration - 2) {
    const k = t / level.duration;
    const gap = level.gap[0] + (level.gap[1] - level.gap[0]) * k;
    // Never further than the basket can comfortably slide in the time between drops.
    const reach = Math.min(0.75, 0.32 + gap * 0.35);
    let x = Math.max(0.1, Math.min(0.9, lastX + (r() * 2 - 1) * reach));
    const base: Omit<Drop, 'kind' | 'art'> = { t, x, speed: 1, vx: 0, fast: false };
    const due = (idea: Idea) => firstAt[idea] !== undefined && t >= firstAt[idea]!;
    const take = (idea: Idea) => {
      delete firstAt[idea];
      return true;
    };

    let drop: Drop;
    if ((due('golden') && take('golden')) || (has('golden') && r() < 0.06)) drop = { ...base, kind: 'gold', art: world.gold };
    else if ((due('bad') && take('bad')) || (has('bad') && r() < 0.16 + k * 0.1)) drop = { ...base, kind: 'bad', art: pick(world.bad) };
    else if (powers.length && (t >= nextPower || POWERS.some(([idea]) => due(idea)))) {
      const forced = POWERS.find(([idea]) => due(idea));
      if (forced) take(forced[0]);
      const power = forced ? forced[1] : pick(powers);
      drop = { ...base, kind: 'power', art: 'apple', power };
      nextPower = t + 11 + r() * 6;
    } else drop = { ...base, kind: 'good', art: pick(world.good) };

    if (drop.kind !== 'power') {
      if (has('fast') && ((due('fast') && take('fast')) || r() < 0.14)) {
        drop.fast = true;
        drop.speed = 1.75;
      } else if (has('bounce') && ((due('bounce') && take('bounce')) || r() < 0.12)) {
        drop.vx = (x < 0.5 ? 1 : -1) * (130 + r() * 60);
      }
    }
    // A bad thing never lands right on top of a good one just before or after it.
    if (drop.kind === 'bad') {
      const near = drops.filter((d) => d.kind !== 'bad' && Math.abs(d.t - t) < 0.9);
      if (near.some((d) => Math.abs(d.x - x) < 0.22)) x = x < 0.5 ? Math.min(0.9, x + 0.35) : Math.max(0.1, x - 0.35);
      drop.x = x;
    }
    drops.push(drop);
    lastX = x;

    // Now and then a row of fruit in a slanted line: a chance for a streak.
    pattern++;
    if (pattern % 9 === 0 && t < level.duration - 6) {
      const dir = x < 0.5 ? 1 : -1;
      for (let i = 1; i <= 3; i++) drops.push({ t: t + i * 0.42, x: Math.max(0.1, Math.min(0.9, x + dir * i * 0.13)), kind: 'good', art: pick(world.good), speed: 1, vx: 0, fast: false });
      t += 1.3;
      lastX = Math.max(0.1, Math.min(0.9, x + dir * 0.39));
    }
    t += gap * (0.8 + r() * 0.4);
  }
  drops.sort((a, b) => a.t - b.t);
  const good = drops.filter((d) => d.kind === 'good' || d.kind === 'gold').length;
  return { drops, good, duration: level.duration, fresh };
}

/** 1 star for lasting to the end, 2 for catching most of the fruit, 3 for nearly all of it. */
export function catchStars(caught: number, total: number): 1 | 2 | 3 {
  const k = total ? caught / total : 1;
  return k >= 0.85 ? 3 : k >= 0.6 ? 2 : 1;
}
