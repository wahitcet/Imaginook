import type { PowerKind } from '../skia/hud';
import { SPACE_LEVELS, type SpaceLevel, type SpacePart } from './worlds';

export type SpawnKind = 'comet' | 'zig' | 'alien' | 'asteroid' | 'swarm' | 'ribbon' | 'power';

/** One thing arriving at time t; x is a fraction of the screen width (the width is only known later). */
export type Spawn = { t: number; kind: SpawnKind; fx: number; goo?: boolean; power?: PowerKind };
export type SpaceHint = { t: number; part: SpacePart };

export type Script = {
  level: SpaceLevel;
  spawns: Spawn[];
  hints: SpaceHint[];
  /** Every star that could be won: dropped by enemies, in ribbons, and by the boss. */
  starsTotal: number;
};

/** Stars each enemy drops when it is popped. */
export const DROPS = { comet: 1, zig: 1, alien: 2, swarm: 1, asteroid: 1, rock: 1, ribbon: 5, boss: 10 } as const;

/** Same numbers for the same seed: a level is always the same, so it can be learned. */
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

export function buildScript(levelIndex: number): Script {
  const level = SPACE_LEVELS[levelIndex];
  const prevLevel = SPACE_LEVELS[levelIndex - 1];
  const prev = prevLevel && prevLevel.world === level.world ? prevLevel.parts : [];
  const fresh = new Set(level.parts.filter((p) => !prev.includes(p)));
  const r = rng(level.seed * 7919);
  const playable = level.parts.filter((p) => p !== 'move' && p !== 'boss');
  const pick = () => playable[Math.floor(r() * playable.length)];
  const spawns: Spawn[] = [];
  const hints: SpaceHint[] = [];
  let starsTotal = 0;

  if (fresh.has('move')) hints.push({ t: 0.4, part: 'move' });
  const queue = playable.filter((p) => fresh.has(p));
  let t = 2.8;
  let chunk = 0;
  const lane = () => 0.15 + r() * 0.7;
  const hasGoo = level.parts.includes('goo');

  while (t < level.length - 3) {
    const part = queue.shift() ?? pick();
    if (fresh.has(part) && !hints.some((h) => h.part === part)) hints.push({ t: Math.max(0.5, t - 1.2), part });
    switch (part) {
      case 'comet': {
        const n = levelIndex === 0 ? 1 + (r() < 0.3 ? 1 : 0) : 1 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) spawns.push({ t: t + i * 0.45, kind: 'comet', fx: lane() });
        starsTotal += n * DROPS.comet;
        break;
      }
      case 'alien':
        spawns.push({ t, kind: 'alien', fx: 0.2 + r() * 0.6, goo: hasGoo && r() < 0.4 });
        starsTotal += DROPS.alien;
        break;
      case 'goo':
        spawns.push({ t, kind: 'alien', fx: 0.2 + r() * 0.6, goo: true });
        starsTotal += DROPS.alien;
        break;
      case 'asteroid':
        spawns.push({ t, kind: 'asteroid', fx: 0.25 + r() * 0.5 });
        starsTotal += DROPS.asteroid + DROPS.rock * 2;
        break;
      case 'swarm': {
        const mid = 0.3 + r() * 0.4;
        for (let k = 0; k < 5; k++) spawns.push({ t: t + Math.abs(k - 2) * 0.18, kind: 'swarm', fx: mid + (k - 2) * 0.12 });
        starsTotal += 5 * DROPS.swarm;
        break;
      }
      case 'zig':
        for (let k = 0; k < 3; k++) spawns.push({ t: t + k * 0.55, kind: 'zig', fx: 0.3 + k * 0.2 });
        starsTotal += 3 * DROPS.zig;
        break;
      default:
        break;
    }
    // A ribbon of loose stars now and then, a power-up every few moments.
    if (chunk % 4 === 2) {
      spawns.push({ t: t + level.gap * 0.5, kind: 'ribbon', fx: lane() });
      starsTotal += DROPS.ribbon;
    }
    if (chunk % 6 === 3) {
      const kinds: PowerKind[] = ['shield', 'bolt', 'magnet'];
      spawns.push({ t: t + level.gap * 0.6, kind: 'power', fx: lane(), power: kinds[Math.floor(r() * 3)] });
    }
    if (chunk === 8) spawns.push({ t: t + level.gap * 0.6, kind: 'power', fx: lane(), power: 'heart' });
    t += level.gap * (0.85 + r() * 0.4) + (part === 'swarm' ? 1 : 0);
    chunk++;
  }
  if (level.boss) {
    starsTotal += DROPS.boss;
    if (fresh.has('boss')) hints.push({ t: level.length, part: 'boss' });
  }
  spawns.sort((a, b) => a.t - b.t);
  return { level, spawns, hints, starsTotal };
}

/** 1 star for finishing, 2 for a good share of the stars, 3 for most of them. */
export function spaceStars(got: number, total: number): 1 | 2 | 3 {
  const k = total ? got / total : 1;
  return k >= 0.75 ? 3 : k >= 0.45 ? 2 : 1;
}
