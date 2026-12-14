import type { BufferGeometry } from 'three';

import { model, type Model } from '../world3d/kit';
import type { ParkTheme, RideId, SnackId } from './defs';

/**
 * Low-poly models for the parks, built from the kit: each ride is a static base, a moving part and a rule for where
 * the riders sit at a given moment, so the scene can animate any ride the same way.
 */

const WHITE = '#FAFAF7';
const STEEL = '#B8C2CC';
const DARK = '#37474F';
const WOOD = '#B07A4A';
const WATER = '#29B6F6';
const WATER_DEEP = '#0288D1';
const TAU = Math.PI * 2;

type V3 = [number, number, number];

// ---------------------------------------------------------------- snacks

const SNACK_MAKERS: Record<SnackId, (m: Model) => void> = {
  cotton: (m) => {
    m.cyl(0.012, 0.012, 0.28, WHITE, { p: [0, 0.14, 0] }, 6);
    m.ball(0.14, '#FF9EC7', { p: [0, 0.33, 0] }, 10);
    m.ball(0.1, '#FFB8D6', { p: [0.07, 0.38, 0.03] }, 8);
  },
  popcorn: (m) => {
    m.cyl(0.11, 0.08, 0.22, '#E53935', { p: [0, 0.11, 0] }, 10);
    for (const x of [-0.06, 0, 0.06]) m.box(0.025, 0.222, 0.2, WHITE, { p: [x, 0.11, 0], r: [0, (x * 40) % 1, 0] });
    for (let i = 0; i < 7; i++) m.ball(0.045, '#FFF3C4', { p: [Math.cos(i * 0.9) * 0.06, 0.24 + (i % 3) * 0.02, Math.sin(i * 0.9) * 0.06] }, 6);
  },
  hotdog: (m) => {
    m.capsule(0.05, 0.22, '#E8B26A', { p: [0, 0.06, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 1.5] });
    m.capsule(0.032, 0.26, '#C0392B', { p: [0, 0.1, 0], r: [0, 0, Math.PI / 2] });
    m.box(0.22, 0.012, 0.02, '#FFD54F', { p: [0, 0.135, 0] });
  },
  icecream: (m) => {
    m.cone(0.07, 0.2, '#E0A458', { p: [0, 0.1, 0], r: [Math.PI, 0, 0] }, 10);
    m.ball(0.08, '#FF9EC7', { p: [0, 0.22, 0] }, 10);
    m.ball(0.065, '#FFF3E0', { p: [0, 0.32, 0] }, 10);
    m.ball(0.02, '#E53935', { p: [0, 0.39, 0] }, 6);
  },
  juice: (m) => {
    m.cyl(0.07, 0.06, 0.22, '#FFB300', { p: [0, 0.11, 0] }, 12);
    m.cyl(0.072, 0.072, 0.03, WHITE, { p: [0, 0.2, 0] }, 12);
    m.cyl(0.008, 0.008, 0.14, '#FF4081', { p: [0.02, 0.27, 0], r: [0, 0, 0.2] }, 6);
    m.ball(0.03, '#7CB342', { p: [-0.05, 0.22, 0.04] }, 6);
  },
  melon: (m) => {
    m.cyl(0.16, 0.16, 0.05, '#43A047', { p: [0, 0.08, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 1] }, 14);
    m.cyl(0.14, 0.14, 0.055, '#EF5350', { p: [0, 0.085, 0], r: [Math.PI / 2, 0, 0] }, 14);
    m.box(0.34, 0.08, 0.07, '#FFFFFF', { p: [0, 0.02, 0] });
    for (const x of [-0.06, 0, 0.06]) m.ball(0.012, '#212121', { p: [x, 0.13, 0.03] }, 5);
  },
};

export const snackGeo = (id: SnackId) => model(`snack:${id}`, SNACK_MAKERS[id]);

// ---------------------------------------------------------------- helpers

/** A post-and-rail ring around a ride's footprint. */
function railRing(m: Model, r: number, color: string, posts = 12) {
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * TAU;
    m.box(0.06, 0.55, 0.06, color, { p: [Math.sin(a) * r, 0.28, Math.cos(a) * r] });
    const a2 = ((i + 0.5) / posts) * TAU;
    const len = 2 * r * Math.sin(Math.PI / posts);
    m.box(len, 0.05, 0.05, color, { p: [Math.sin(a2) * r * Math.cos(Math.PI / posts), 0.5, Math.cos(a2) * r * Math.cos(Math.PI / posts)], r: [0, a2 + Math.PI / 2, 0] });
  }
}

/** A straight beam from a to b, thickness t. */
function beam(m: Model, a: V3, b: V3, t: number, color: string) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.atan2(Math.hypot(dx, dz), dy);
  m.box(t, len, t, color, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [pitch, yaw, 0] });
}

/** A striped cone roof. */
function stripedRoof(m: Model, r: number, h: number, y: number, a: string, b: string, n = 8) {
  m.cone(r, h, a, { p: [0, y + h / 2, 0] }, n * 2);
  for (let i = 0; i < n; i++) {
    const ang = ((i + 0.25) / n) * TAU;
    m.box(0.05, h * 1.02, r * 0.5, b, { p: [Math.sin(ang) * r * 0.48, y + h * 0.42, Math.cos(ang) * r * 0.48], r: [0.62, ang, 0] });
  }
  m.ball(0.16, b, { p: [0, y + h + 0.1, 0] }, 10);
}

/** A round pool: tiled wall and a water disc whose top is at y. */
function roundPool(m: Model, r: number, y: number) {
  m.cyl(r, r, y + 0.1, WHITE, { p: [0, (y + 0.1) / 2, 0] }, 28);
  m.cyl(r + 0.08, r + 0.08, 0.08, '#B3E5FC', { p: [0, y + 0.1, 0] }, 28);
  m.cyl(r - 0.18, r - 0.18, 0.04, WATER, { p: [0, y + 0.06, 0] }, 28);
}

/** A ladder up to a platform. */
function tower(m: Model, x: number, z: number, h: number, w: number, color: string) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.1, h, 0.1, color, { p: [x + (sx * w) / 2, h / 2, z + (sz * w) / 2] });
  m.box(w + 0.2, 0.12, w + 0.2, color, { p: [x, h, z] });
  for (let y = 0.4; y < h; y += 0.4) m.box(w, 0.05, 0.05, WHITE, { p: [x, y, z + w / 2 + 0.05] });
  m.box(w + 0.2, 0.4, 0.06, color, { p: [x, h + 0.25, z - w / 2 - 0.08] });
}

/** A U-shaped chute along points, in segments. */
function chute(m: Model, pts: V3[], color: string, w = 0.6) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const flat = Math.hypot(dx, dz);
    const len = Math.hypot(flat, dy);
    const yaw = Math.atan2(dx, dz);
    const pitch = -Math.atan2(dy, flat);
    const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    m.box(w, 0.08, len + 0.06, color, { p: mid, r: [pitch, yaw, 0] });
    // side walls: offset sideways (perpendicular to the direction on the ground)
    const ox = Math.cos(yaw) * (w / 2);
    const oz = -Math.sin(yaw) * (w / 2);
    for (const s of [-1, 1]) m.box(0.06, 0.22, len + 0.06, color, { p: [mid[0] + ox * s, mid[1] + 0.1, mid[2] + oz * s], r: [pitch, yaw, 0] });
  }
}

const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Position along a polyline at u in 0..1. */
function along(pts: V3[], u: number): V3 {
  const n = pts.length - 1;
  const f = Math.max(0, Math.min(0.9999, u)) * n;
  const i = Math.floor(f);
  return lerp3(pts[i], pts[i + 1], f - i);
}

// ---------------------------------------------------------------- the rides

/**
 * How a ride moves at time `phase` (seconds it has been running): rotation of the moving part about its pivot,
 * and where seat i of n sits, in the ride's own space. `t` is the time into the current run (0 when stopped) and
 * `time` its length, for rides where each rider goes through once (slides, the drop tower).
 */
export type RideLook = {
  base: (theme: ParkTheme) => BufferGeometry;
  mover?: (theme: ParkTheme) => BufferGeometry;
  pivot?: V3;
  move?: (phase: number, t: number, time: number) => { rx?: number; ry?: number; rz?: number; y?: number };
  seat: (i: number, n: number, phase: number, t: number, time: number, running: boolean) => { p: V3; ry?: number; inWater?: boolean };
  /** Small separate pieces that move on their own (bumper cars, wheel gondolas, coaster carts). */
  piece?: (theme: ParkTheme) => BufferGeometry;
  pieces?: (phase: number, t: number, time: number) => { p: V3; ry?: number; rz?: number }[];
};

// Coaster track: an oval with two hills.
const coasterAt = (s: number): V3 => [Math.cos(s) * 2.7, 0.9 + 0.8 * (1 + Math.sin(s * 2 + 0.6)), Math.sin(s) * 1.8];
const COASTER_PTS: V3[] = Array.from({ length: 33 }, (_, i) => coasterAt((i / 32) * TAU));

// Slides: the path a rider takes, top to splash.
const SLIDE_PTS: V3[] = [
  [-1.1, 2.3, -0.7],
  [-0.4, 1.8, -0.4],
  [0.4, 1.0, 0.1],
  [1.1, 0.45, 0.6],
];
const TUBE_PTS: V3[] = Array.from({ length: 13 }, (_, i) => {
  const a = Math.PI * 0.9 - (i / 12) * Math.PI * 1.4;
  return [Math.cos(a) * 1.9, 3.1 - (i / 12) * 2.6, Math.sin(a) * 1.9 - 0.2] as V3;
});
const SPIRAL_PTS: V3[] = Array.from({ length: 19 }, (_, i) => {
  const a = (i / 18) * Math.PI * 3;
  const r = i === 18 ? 1.9 : 1.35;
  return [Math.cos(a) * r, 3.4 - (i / 18) * 2.9, Math.sin(a) * r] as V3;
});
const TOWER_PTS = (lane: number): V3[] => [
  [lane * 0.7, 4.6, -1.5],
  [lane * 0.7, 3.4, -0.6],
  [lane * 0.7, 1.4, 0.8],
  [lane * 0.7, 0.45, 1.7],
];

/** Riders of a slide go one after another; before their turn they wait on top, after it they splash below. */
function slideSeat(pts: V3[], i: number, t: number, time: number, running: boolean, gap: number) {
  const slideT = Math.min(2.2, time * 0.55);
  if (!running) return { p: [pts[0][0] - 0.25 * i, pts[0][1] + 0.05, pts[0][2] - 0.3] as V3 };
  const u = (t - i * gap) / slideT;
  if (u < 0) return { p: [pts[0][0] - 0.25 * i, pts[0][1] + 0.05, pts[0][2] - 0.3] as V3 };
  if (u > 1) {
    const end = pts[pts.length - 1];
    return { p: [end[0] + (i % 2) * 0.4 - 0.2, -0.35, end[2] + 0.4] as V3, inWater: true };
  }
  const p = along(pts, u);
  const q = along(pts, Math.min(1, u + 0.05));
  return { p: [p[0], p[1] + 0.05, p[2]] as V3, ry: Math.atan2(q[0] - p[0], q[2] - p[2]) };
}

export const RIDE_LOOKS: Record<RideId, RideLook> = {
  carousel: {
    base: (th) =>
      model(`carousel:${th.brand}`, (m) => {
        m.cyl(2.1, 2.15, 0.3, WHITE, { p: [0, 0.15, 0] }, 28);
        m.cyl(2.16, 2.16, 0.1, th.brand, { p: [0, 0.28, 0] }, 28);
        m.cyl(0.35, 0.35, 3, '#FFE082', { p: [0, 1.6, 0] }, 14);
        for (let i = 0; i < 8; i++) m.cyl(0.05, 0.05, 2.6, '#FFD54F', { p: [Math.sin((i / 8) * TAU) * 2, 1.6, Math.cos((i / 8) * TAU) * 2] }, 6);
        m.cyl(2.25, 2.25, 0.3, th.accent, { p: [0, 3.0, 0] }, 28);
        stripedRoof(m, 2.4, 1.1, 3.15, th.brand, WHITE, 8);
      }),
    mover: (th) =>
      model(`carousel-m:${th.brand}`, (m) => {
        m.cyl(1.95, 1.95, 0.06, '#FFF3E0', { p: [0, 0.34, 0] }, 28);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          const x = Math.sin(a) * 1.4;
          const z = Math.cos(a) * 1.4;
          const col = ['#FFFFFF', '#FFCC80', '#F48FB1', '#90CAF9', '#A5D6A7', '#FFF59D'][i];
          m.cyl(0.035, 0.035, 2.6, '#FFD54F', { p: [x, 1.6, z] }, 6);
          m.box(0.22, 0.32, 0.7, col, { p: [x, 0.85, z], r: [0, a + Math.PI / 2, 0] });
          m.box(0.16, 0.36, 0.18, col, { p: [x + Math.sin(a + Math.PI / 2) * 0.32, 1.15, z + Math.cos(a + Math.PI / 2) * 0.32], r: [0, a + Math.PI / 2, 0] });
          m.box(0.06, 0.25, 0.3, '#795548', { p: [x + Math.sin(a + Math.PI / 2) * 0.3, 1.32, z + Math.cos(a + Math.PI / 2) * 0.3], r: [0, a + Math.PI / 2, 0] });
        }
      }),
    move: (phase) => ({ ry: phase * 1.2 }),
    seat: (i, n, phase) => {
      const a = (i / 6) * TAU + phase * 1.2;
      return { p: [Math.sin(a) * 1.4, 0.55 + Math.sin(phase * 4 + i) * 0.1, Math.cos(a) * 1.4], ry: a + Math.PI / 2 };
    },
  },
  bumper: {
    base: (th) =>
      model(`bumper:${th.brand}`, (m) => {
        m.box(5, 0.16, 4.2, '#455A64', { p: [0, 0.08, 0] });
        m.box(4.6, 0.02, 3.8, '#607D8B', { p: [0, 0.17, 0] });
        for (const s of [-1, 1]) {
          m.box(5, 0.35, 0.2, th.accent, { p: [0, 0.3, s * 2.05] });
          m.box(0.2, 0.35, 4.2, th.accent, { p: [s * 2.45, 0.3, 0] });
        }
        for (const x of [-2.4, 2.4]) for (const z of [-2, 2]) m.box(0.14, 2.8, 0.14, DARK, { p: [x, 1.4, z] });
        m.box(5.1, 0.14, 4.3, th.brand, { p: [0, 2.85, 0] });
        m.box(5.0, 0.04, 4.2, '#263238', { p: [0, 2.78, 0] });
        m.box(2.2, 0.5, 0.08, th.brand, { p: [0, 3.2, 2.1] });
        m.box(1.9, 0.3, 0.09, WHITE, { p: [0, 3.2, 2.1] });
      }),
    piece: () =>
      model('bumper-car', (m) => {
        m.box(0.7, 0.28, 0.95, '#FF5252', { p: [0, 0.32, 0] });
        m.cyl(0.42, 0.42, 0.12, DARK, { p: [0, 0.2, 0], s: [1, 1, 1.25] }, 16);
        m.box(0.58, 0.2, 0.3, '#FF8A80', { p: [0, 0.52, -0.25] });
        m.cyl(0.02, 0.02, 1.9, STEEL, { p: [0, 1.4, -0.3] }, 5);
      }),
    pieces: (phase) =>
      [0, 1, 2, 3].map((i) => {
        const a = phase * (0.9 + i * 0.17) + i * 1.6;
        const x = Math.cos(a) * 1.5;
        const z = Math.sin(a * 1.3) * 1.1;
        return { p: [x, 0, z] as V3, ry: -a + (i % 2) * 3 };
      }),
    seat: (i, n, phase) => {
      const a = phase * (0.9 + i * 0.17) + i * 1.6;
      return { p: [Math.cos(a) * 1.5, 0.25, Math.sin(a * 1.3) * 1.1 + 0.05], ry: -a + (i % 2) * 3 };
    },
  },
  swing: {
    base: (th) =>
      model(`swing:${th.brand}`, (m) => {
        m.cyl(1.2, 1.4, 0.3, WHITE, { p: [0, 0.15, 0] }, 20);
        m.cyl(0.32, 0.4, 3.6, th.accent, { p: [0, 1.95, 0] }, 14);
        m.cyl(0.5, 0.5, 0.3, th.brand, { p: [0, 3.8, 0] }, 14);
        railRing(m, 2.35, WHITE, 16);
      }),
    mover: (th) =>
      model(`swing-m:${th.brand}`, (m) => {
        stripedRoof(m, 2.0, 0.7, 3.9, th.brand, WHITE, 8);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          const x = Math.sin(a) * 1.85;
          const z = Math.cos(a) * 1.85;
          m.cyl(0.015, 0.015, 2.4, STEEL, { p: [x * 0.92, 2.7, z * 0.92], r: [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35] }, 4);
          m.box(0.42, 0.06, 0.38, '#FFC107', { p: [x * 1.12, 1.5, z * 1.12] });
          m.box(0.42, 0.3, 0.05, '#FFC107', { p: [x * 1.12 + Math.sin(a) * 0.18, 1.65, z * 1.12 + Math.cos(a) * 0.18], r: [0, a, 0] });
        }
      }),
    move: (phase) => ({ ry: phase * 1.9 }),
    seat: (i, n, phase) => {
      const a = (i / 6) * TAU + phase * 1.9;
      return { p: [Math.sin(a) * 2.07, 1.18, Math.cos(a) * 2.07], ry: a + Math.PI };
    },
  },
  teacups: {
    base: (th) =>
      model(`teacups:${th.brand}`, (m) => {
        m.cyl(2.2, 2.25, 0.24, WHITE, { p: [0, 0.12, 0] }, 28);
        m.cyl(2.0, 2.0, 0.04, th.accent, { p: [0, 0.25, 0] }, 28);
        m.cyl(0.35, 0.45, 0.6, th.brand, { p: [0, 0.5, 0] }, 14);
        m.ball(0.3, '#FFF59D', { p: [0, 0.95, 0] }, 12);
      }),
    mover: () =>
      model('teacups-m', (m) => {
        const cols = ['#F48FB1', '#81D4FA', '#FFE082', '#A5D6A7'];
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU;
          const x = Math.sin(a) * 1.3;
          const z = Math.cos(a) * 1.3;
          m.cyl(0.5, 0.36, 0.5, cols[i], { p: [x, 0.55, z] }, 16);
          m.cyl(0.52, 0.52, 0.06, WHITE, { p: [x, 0.8, z] }, 16);
          m.torus(0.14, 0.04, cols[i], { p: [x + Math.sin(a) * 0.5, 0.6, z + Math.cos(a) * 0.5], r: [0, a + Math.PI / 2, 0] }, 10);
        }
      }),
    move: (phase) => ({ ry: phase * 1.1 }),
    seat: (i, n, phase) => {
      const a = (i / 4) * TAU + phase * 1.1;
      return { p: [Math.sin(a) * 1.3, 0.35, Math.cos(a) * 1.3], ry: phase * 3 + i };
    },
  },
  wheel: {
    base: (th) =>
      model(`wheel:${th.brand}`, (m) => {
        m.box(3.2, 0.25, 1.8, WHITE, { p: [0, 0.12, 0] });
        for (const z of [-0.55, 0.55]) {
          beam(m, [-1.3, 0.2, z], [0, 3.4, z], 0.16, th.accent);
          beam(m, [1.3, 0.2, z], [0, 3.4, z], 0.16, th.accent);
        }
        m.cyl(0.18, 0.18, 1.3, DARK, { p: [0, 3.4, 0], r: [Math.PI / 2, 0, 0] }, 12);
      }),
    mover: (th) =>
      model(`wheel-m:${th.brand}`, (m) => {
        for (const z of [-0.35, 0.35]) {
          m.torus(2.4, 0.06, th.brand, { p: [0, 0, z] }, 40);
          m.torus(1.2, 0.04, WHITE, { p: [0, 0, z] }, 28);
          for (let i = 0; i < 12; i++) m.box(0.05, 2.4, 0.05, WHITE, { p: [Math.sin((i / 12) * TAU) * 1.2, Math.cos((i / 12) * TAU) * 1.2, z], r: [0, 0, -(i / 12) * TAU] });
        }
        for (let i = 0; i < 12; i++) m.ball(0.07, '#FFF59D', { p: [Math.sin((i / 12) * TAU) * 2.45, Math.cos((i / 12) * TAU) * 2.45, 0.42] }, 6);
      }),
    pivot: [0, 3.4, 0],
    move: (phase) => ({ rz: -phase * 0.5 }),
    piece: (th) =>
      model(`gondola:${th.brand}`, (m) => {
        m.cyl(0.02, 0.02, 0.4, STEEL, { p: [0, -0.2, 0] }, 4);
        m.box(0.62, 0.35, 0.5, th.accent, { p: [0, -0.62, 0] });
        m.box(0.66, 0.06, 0.54, WHITE, { p: [0, -0.44, 0] });
        m.dome(0.34, th.brand, { p: [0, -0.1, 0], s: [1, 0.45, 0.8] }, 12);
      }),
    pieces: (phase) =>
      Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * TAU + phase * 0.5;
        return { p: [Math.sin(a) * 2.4, 3.4 + Math.cos(a) * 2.4, 0] as V3 };
      }),
    seat: (i, n, phase) => {
      const a = (i / 6) * TAU + phase * 0.5;
      return { p: [Math.sin(a) * 2.4, 3.4 + Math.cos(a) * 2.4 - 0.95, 0] };
    },
  },
  ship: {
    base: (th) =>
      model(`ship:${th.brand}`, (m) => {
        m.box(4.6, 0.2, 2.4, WHITE, { p: [0, 0.1, 0] });
        for (const z of [-0.85, 0.85]) {
          beam(m, [-1.6, 0.2, z], [0, 3.8, z], 0.18, DARK);
          beam(m, [1.6, 0.2, z], [0, 3.8, z], 0.18, DARK);
        }
        m.cyl(0.14, 0.14, 1.9, STEEL, { p: [0, 3.8, 0], r: [Math.PI / 2, 0, 0] }, 10);
      }),
    mover: (th) =>
      model(`ship-m:${th.brand}`, (m) => {
        for (const z of [-0.45, 0.45]) {
          beam(m, [0, 0, z], [-0.9, -2.5, z], 0.1, STEEL);
          beam(m, [0, 0, z], [0.9, -2.5, z], 0.1, STEEL);
        }
        m.box(3.2, 0.6, 1.2, '#8D6E63', { p: [0, -2.75, 0] });
        m.box(3.3, 0.12, 1.3, th.brand, { p: [0, -2.42, 0] });
        m.cone(0.6, 0.7, '#8D6E63', { p: [1.9, -2.6, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 1] }, 4);
        m.cone(0.6, 0.7, '#8D6E63', { p: [-1.9, -2.6, 0], r: [0, 0, Math.PI / 2] }, 4);
        m.cyl(0.05, 0.05, 1.6, WOOD, { p: [0, -1.7, 0] }, 6);
        m.box(0.9, 0.7, 0.04, WHITE, { p: [0.4, -1.4, 0] });
        m.box(0.3, 0.2, 0.05, DARK, { p: [0.4, -1.4, 0] });
      }),
    pivot: [0, 3.8, 0],
    move: (phase) => ({ rz: Math.sin(phase * 1.5) * Math.min(1, phase * 0.4) * 0.85 }),
    seat: (i, n, phase) => {
      const a = Math.sin(phase * 1.5) * Math.min(1, phase * 0.4) * 0.85;
      const lx = (i % 3) * 0.9 - 0.9;
      const lz = i < 3 ? -0.25 : 0.25;
      const ly = -2.55;
      return { p: [Math.cos(a) * lx - Math.sin(a) * ly, 3.8 + Math.sin(a) * lx + Math.cos(a) * ly, lz] };
    },
  },
  coaster: {
    base: (th) =>
      model(`coaster:${th.brand}`, (m) => {
        m.cyl(3.3, 3.3, 0.08, '#C5E1A5', { p: [0, 0.04, 0] }, 28);
        for (let i = 0; i < COASTER_PTS.length - 1; i++) {
          const a = COASTER_PTS[i];
          const b = COASTER_PTS[i + 1];
          beam(m, [a[0], a[1] - 0.06, a[2]], [b[0], b[1] - 0.06, b[2]], 0.12, th.brand);
          if (i % 2 === 0) beam(m, [a[0], 0, a[2]], [a[0], a[1] - 0.1, a[2]], 0.08, WHITE);
        }
        m.box(1.2, 0.5, 0.7, th.accent, { p: [2.7, 0.25, 0] });
        m.box(1.3, 0.1, 0.8, WHITE, { p: [2.7, 1.5, 0] });
        for (const z of [-0.3, 0.3]) m.box(0.06, 1, 0.06, WHITE, { p: [2.7, 1.0, z] });
      }),
    piece: (th) =>
      model(`coaster-car:${th.brand}`, (m) => {
        m.box(0.5, 0.28, 0.5, th.accent, { p: [0, 0.12, 0] });
        m.box(0.52, 0.06, 0.52, WHITE, { p: [0, 0.28, 0] });
        m.box(0.5, 0.2, 0.06, th.accent, { p: [0, 0.35, -0.22] });
      }),
    pieces: (phase) =>
      [0, 1, 2, 3].map((k) => {
        const s = phase * 1.3 - k * 0.24;
        const p = coasterAt(s);
        const q = coasterAt(s + 0.05);
        return { p, ry: Math.atan2(q[0] - p[0], q[2] - p[2]) };
      }),
    seat: (i, n, phase) => {
      const s = phase * 1.3 - i * 0.24;
      const p = coasterAt(s);
      const q = coasterAt(s + 0.05);
      return { p: [p[0], p[1] + 0.1, p[2]], ry: Math.atan2(q[0] - p[0], q[2] - p[2]) };
    },
  },
  drop: {
    base: (th) =>
      model(`drop:${th.brand}`, (m) => {
        m.cyl(1.6, 1.8, 0.3, WHITE, { p: [0, 0.15, 0] }, 20);
        m.cyl(0.4, 0.45, 7.2, th.brand, { p: [0, 3.75, 0] }, 14);
        for (let y = 1; y < 7; y += 1) m.cyl(0.47, 0.47, 0.12, WHITE, { p: [0, y, 0] }, 14);
        m.cyl(0.7, 0.5, 0.5, th.accent, { p: [0, 7.5, 0] }, 14);
        m.cone(0.5, 0.6, th.brand, { p: [0, 8.05, 0] }, 14);
        railRing(m, 1.85, WHITE, 14);
      }),
    mover: (th) =>
      model(`drop-m:${th.brand}`, (m) => {
        m.torus(0.75, 0.12, th.accent, { r: [Math.PI / 2, 0, 0] }, 24);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + Math.PI / 4;
          m.box(0.42, 0.06, 0.4, '#FFC107', { p: [Math.sin(a) * 0.85, -0.25, Math.cos(a) * 0.85], r: [0, a, 0] });
          m.box(0.42, 0.55, 0.06, '#FFC107', { p: [Math.sin(a) * 0.68, 0, Math.cos(a) * 0.68], r: [0, a, 0] });
        }
      }),
    move: (_p, t, time) => ({ y: dropY(t, time) }),
    seat: (i, n, _p, t, time) => {
      const a = (i / 4) * TAU + Math.PI / 4;
      return { p: [Math.sin(a) * 0.88, dropY(t, time) - 0.55, Math.cos(a) * 0.88], ry: a };
    },
  },

  // ---------------------------------------------------------------- water

  kiddie: {
    base: (th) =>
      model(`kiddie:${th.brand}`, (m) => {
        roundPool(m, 2.4, 0.4);
        m.cyl(0.12, 0.16, 1.1, '#FFFFFF', { p: [0, 0.8, 0] }, 10);
        m.dome(0.7, th.brand, { p: [0, 1.3, 0], s: [1, 0.5, 1] }, 16);
        for (let i = 0; i < 6; i++) m.ball(0.09, '#FFFFFF', { p: [Math.sin(i) * 0.45, 1.5, Math.cos(i) * 0.45] }, 6);
        m.ball(0.2, '#FFEB3B', { p: [1.2, 0.55, 0.8] }, 10);
        m.ball(0.13, '#FFEB3B', { p: [1.32, 0.75, 0.8] }, 8);
        m.cone(0.05, 0.12, '#FF9800', { p: [1.45, 0.75, 0.8], r: [0, 0, -Math.PI / 2] }, 6);
      }),
    seat: (i, n, phase, _t, _time, running) => {
      const a = (i / Math.max(1, n)) * TAU + phase * 0.25;
      return { p: [Math.sin(a) * 1.35, -0.25 + (running ? Math.sin(phase * 3 + i) * 0.08 : 0), Math.cos(a) * 1.35], ry: a + Math.PI, inWater: true };
    },
  },
  slide: {
    base: (th) =>
      model(`slide:${th.brand}`, (m) => {
        m.box(3.8, 0.35, 1.6, WHITE, { p: [1.0, 0.18, 0.9] });
        m.box(3.5, 0.06, 1.3, WATER, { p: [1.0, 0.36, 0.9] });
        tower(m, -1.2, -0.75, 2.3, 0.9, th.accent);
        chute(m, SLIDE_PTS, th.brand, 0.62);
      }),
    seat: (i, n, _p, t, time, running) => slideSeat(SLIDE_PTS, i, t, time, running, 0.8),
  },
  splash: {
    base: (th) =>
      model(`splash:${th.brand}`, (m) => {
        m.cyl(2.2, 2.2, 0.08, '#81D4FA', { p: [0, 0.04, 0] }, 28);
        for (let i = 0; i < 8; i++) m.cyl(0.18, 0.18, 0.09, th.accent, { p: [Math.sin((i / 8) * TAU) * 1.7, 0.05, Math.cos((i / 8) * TAU) * 1.7] }, 10);
        for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) m.box(0.14, 3, 0.14, th.brand, { p: [x, 1.5, z] });
        m.box(1.2, 0.12, 1.2, th.brand, { p: [0, 3.0, 0] });
        m.cyl(0.08, 0.08, 0.6, '#FFFFFF', { p: [0.9, 0.3, -0.9] }, 8);
        m.dome(0.35, '#FF7043', { p: [0.9, 0.6, -0.9], s: [1, 0.6, 1] }, 12);
      }),
    mover: () =>
      model('splash-m', (m) => {
        m.cyl(0.55, 0.4, 0.7, '#FFC107', { p: [0, 0.35, 0] }, 14);
        m.cyl(0.5, 0.5, 0.05, WATER, { p: [0, 0.66, 0] }, 14);
      }),
    pivot: [0, 3.15, 0],
    move: (phase) => ({ rz: Math.max(0, Math.sin(phase * 0.9)) ** 6 * 1.6 }),
    seat: (i, n, phase, _t, _time, running) => {
      const a = (i / Math.max(1, n)) * TAU + (running ? phase * 0.8 : 0);
      return { p: [Math.sin(a) * 1.4, 0.06 + (running ? Math.abs(Math.sin(phase * 5 + i)) * 0.15 : 0), Math.cos(a) * 1.4], ry: a + Math.PI / 2 };
    },
  },
  tube: {
    base: (th) =>
      model(`tube:${th.brand}`, (m) => {
        m.box(2.2, 0.35, 1.8, WHITE, { p: [1.1, 0.18, 1.4] });
        m.box(1.9, 0.06, 1.5, WATER, { p: [1.1, 0.36, 1.4] });
        tower(m, -1.6, 0.4, 3.1, 1.0, th.accent);
        chute(m, TUBE_PTS, th.brand, 0.7);
      }),
    seat: (i, n, _p, t, time, running) => slideSeat(TUBE_PTS, i, t, time, running, 1.1),
  },
  spiral: {
    base: (th) =>
      model(`spiral:${th.brand}`, (m) => {
        m.cyl(0.45, 0.55, 3.5, th.accent, { p: [0, 1.75, 0] }, 14);
        m.cyl(0.9, 0.9, 0.12, th.accent, { p: [0, 3.5, 0] }, 16);
        m.cyl(0.95, 0.95, 0.4, WHITE, { p: [0, 3.75, 0] }, 16);
        chute(m, SPIRAL_PTS, th.brand, 0.62);
        m.box(1.8, 0.35, 1.6, WHITE, { p: [1.6, 0.18, 1.2] });
        m.box(1.5, 0.06, 1.3, WATER, { p: [1.6, 0.36, 1.2] });
      }),
    seat: (i, n, _p, t, time, running) => slideSeat(SPIRAL_PTS, i, t, time, running, 1.1),
  },
  wave: {
    base: (th) =>
      model(`wave:${th.brand}`, (m) => {
        m.box(6.6, 0.5, 5.4, WHITE, { p: [0, 0.25, 0] });
        m.box(6.8, 0.08, 5.6, '#B3E5FC', { p: [0, 0.5, 0] });
        m.box(6.6, 1.8, 1.0, th.brand, { p: [0, 0.9, -3] });
        m.box(6.0, 0.4, 0.06, WHITE, { p: [0, 1.4, -2.48] });
        for (const x of [-2, 0, 2]) m.box(0.9, 0.6, 0.07, DARK, { p: [x, 0.6, -2.48] });
      }),
    mover: () =>
      model('wave-m', (m) => {
        m.box(6.2, 0.06, 5.0, WATER_DEEP, { p: [0, 0, 0] });
        for (let i = 0; i < 4; i++) m.box(6.0, 0.08, 0.25, WATER, { p: [0, 0.04, -1.8 + i * 1.2] });
      }),
    pivot: [0, 0.44, 0],
    move: (phase) => ({ rx: Math.sin(phase * 1.6) * 0.03, y: Math.sin(phase * 1.6) * 0.04 }),
    seat: (i, n, phase, _t, _time, running) => {
      const x = (i % 4) * 1.4 - 2.1;
      const z = Math.floor(i / 4) * 1.6 - 0.4;
      return { p: [x, -0.2 + (running ? Math.sin(phase * 1.6 + z) * 0.12 : 0), z], inWater: true };
    },
  },
  river: {
    base: (th) =>
      model(`river:${th.brand}`, (m) => {
        m.cyl(3.4, 3.4, 0.45, WHITE, { p: [0, 0.22, 0] }, 32);
        m.cyl(3.15, 3.15, 0.04, WATER, { p: [0, 0.42, 0] }, 32);
        m.cyl(1.9, 1.9, 0.6, '#E8D9B5', { p: [0, 0.3, 0] }, 24);
        m.cyl(1.95, 1.95, 0.08, WHITE, { p: [0, 0.62, 0] }, 24);
        m.cyl(0.1, 0.14, 2.2, '#8D6E63', { p: [0, 1.7, 0] }, 8);
        for (let i = 0; i < 6; i++) m.box(1.4, 0.05, 0.4, '#43A047', { p: [Math.sin(i) * 0.6, 2.8, Math.cos(i) * 0.6], r: [0.3, i, 0] });
        m.box(0.8, 0.4, 0.5, th.brand, { p: [0.8, 0.85, 0.6] });
      }),
    piece: () => model('river-tube', (m) => m.torus(0.3, 0.12, '#FFC107', { r: [Math.PI / 2, 0, 0] }, 14)),
    pieces: (phase) =>
      Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * TAU + phase * 0.45;
        return { p: [Math.sin(a) * 2.55, 0.46, Math.cos(a) * 2.55] as V3 };
      }),
    seat: (i, n, phase) => {
      const a = (i / 6) * TAU + phase * 0.45;
      return { p: [Math.sin(a) * 2.55, 0.0, Math.cos(a) * 2.55], ry: a + Math.PI / 2, inWater: true };
    },
  },
  tower: {
    base: (th) =>
      model(`tower:${th.brand}`, (m) => {
        m.box(3.4, 0.35, 1.8, WHITE, { p: [0, 0.18, 2.0] });
        m.box(3.1, 0.06, 1.5, WATER, { p: [0, 0.36, 2.0] });
        tower(m, 0, -1.9, 4.6, 1.6, th.accent);
        m.cone(1.3, 0.8, th.brand, { p: [0, 5.4, -1.9] }, 4);
        chute(m, TOWER_PTS(-1), th.brand, 0.6);
        chute(m, TOWER_PTS(1), '#FFC107', 0.6);
      }),
    seat: (i, n, _p, t, time, running) => slideSeat(TOWER_PTS(i % 2 ? 1 : -1), Math.floor(i / 2), t, time, running, 1.2),
  },
};

function dropY(t: number, time: number) {
  if (t <= 0) return 0.9;
  const u = t / time;
  if (u < 0.45) return 0.9 + (u / 0.45) * 5.4;
  if (u < 0.62) return 6.3;
  if (u < 0.72) return 6.3 - ((u - 0.62) / 0.1) * 5.0;
  return 1.3 - Math.min(1, (u - 0.72) / 0.1) * 0.4;
}

// ---------------------------------------------------------------- the park around the rides

export const boothGeo = (th: ParkTheme) =>
  model(`booth:${th.brand}`, (m) => {
    m.box(1.7, 1.4, 1.1, WHITE, { p: [0, 0.7, 0] });
    m.box(1.75, 0.2, 1.15, th.brand, { p: [0, 0.1, 0] });
    m.box(1.2, 0.6, 0.06, '#B3E5FC', { p: [0, 1.0, 0.56] });
    m.box(1.3, 0.08, 0.3, th.accent, { p: [0, 0.72, 0.65] });
    m.box(2.0, 0.14, 1.4, th.brand, { p: [0, 1.5, 0] });
    stripedRoof(m, 1.0, 0.5, 1.57, th.brand, WHITE, 6);
    m.box(1.1, 0.35, 0.06, th.accent, { p: [0, 2.35, 0.55] });
    m.box(0.9, 0.2, 0.07, WHITE, { p: [0, 2.35, 0.55] });
  });

export const gateGeo = (th: ParkTheme) =>
  model(`gate:${th.brand}`, (m) => {
    for (const s of [-1, 1]) {
      m.box(0.6, 3.4, 0.6, th.brand, { p: [s * 1.6, 1.7, 0] });
      m.box(0.75, 0.25, 0.75, WHITE, { p: [s * 1.6, 3.5, 0] });
      m.ball(0.3, th.accent, { p: [s * 1.6, 3.85, 0] }, 12);
    }
    m.box(3.8, 0.8, 0.35, th.brand, { p: [0, 3.0, 0] });
    m.box(3.2, 0.5, 0.38, WHITE, { p: [0, 3.0, 0] });
    for (let i = 0; i < 5; i++) m.ball(0.09, ['#FF5A7A', '#FFC93C', '#4CC9F0', '#3DDC97', '#A99BFF'][i], { p: [-1.0 + i * 0.5, 3.0, 0.22] }, 8);
  });

/** A fence piece `len` long along x, centred. */
export const fenceGeo = (color: string, len: number) =>
  model(`fence:${color}:${len}`, (m) => {
    const n = Math.max(1, Math.round(len / 1.2));
    for (let i = 0; i <= n; i++) m.box(0.1, 0.9, 0.1, color, { p: [-len / 2 + (i * len) / n, 0.45, 0] });
    m.box(len, 0.08, 0.06, color, { p: [0, 0.75, 0] });
    m.box(len, 0.08, 0.06, color, { p: [0, 0.4, 0] });
  });

export const standGeo = (th: ParkTheme) =>
  model(`stand:${th.brand}`, (m) => {
    m.box(2.4, 1.0, 1.1, WHITE, { p: [0, 0.5, 0] });
    m.box(2.45, 0.12, 1.15, th.brand, { p: [0, 1.02, 0] });
    for (const x of [-1.15, 1.15]) for (const z of [-0.5, 0.5]) m.box(0.08, 1.4, 0.08, STEEL, { p: [x, 1.7, z] });
    m.box(2.7, 0.1, 1.5, th.brand, { p: [0, 2.42, 0.1] });
    for (let i = 0; i < 6; i++) m.box(0.45, 0.32, 0.06, i % 2 ? WHITE : th.brand, { p: [-1.12 + i * 0.45, 2.24, 0.86], r: [0.3, 0, 0] });
    m.box(1.4, 0.45, 0.08, th.accent, { p: [0, 2.8, 0.1] });
  });

export const cartGeo = (th: ParkTheme) =>
  model(`cart:${th.brand}`, (m) => {
    m.box(1.4, 0.75, 0.8, th.accent, { p: [0, 0.6, 0] });
    m.box(1.45, 0.06, 0.85, WHITE, { p: [0, 0.99, 0] });
    for (const x of [-0.5, 0.5]) m.cyl(0.22, 0.22, 0.08, DARK, { p: [x, 0.22, 0.42], r: [Math.PI / 2, 0, 0] }, 12);
    m.box(0.5, 0.45, 0.4, STEEL, { p: [-0.3, 1.25, -0.15] });
    m.box(0.36, 0.28, 0.02, '#FFE082', { p: [-0.3, 1.25, 0.06] });
    m.cyl(0.03, 0.03, 1.3, STEEL, { p: [0.55, 1.6, -0.2] }, 6);
    m.cone(0.9, 0.4, th.brand, { p: [0.55, 2.3, -0.2] }, 12);
  });

export const benchGeo = () =>
  model('bench', (m) => {
    m.box(1.3, 0.06, 0.4, WOOD, { p: [0, 0.42, 0] });
    m.box(1.3, 0.3, 0.05, WOOD, { p: [0, 0.65, -0.18] });
    for (const x of [-0.55, 0.55]) m.box(0.06, 0.42, 0.4, DARK, { p: [x, 0.21, 0] });
  });

export const binGeo = (color: string) =>
  model(`bin:${color}`, (m) => {
    m.cyl(0.24, 0.2, 0.7, color, { p: [0, 0.35, 0] }, 12);
    m.cyl(0.26, 0.26, 0.06, DARK, { p: [0, 0.71, 0] }, 12);
  });

export const litterGeo = (i: number) =>
  model(`litter:${i % 3}`, (m) => {
    if (i % 3 === 0) m.box(0.18, 0.04, 0.14, '#FF7043', { r: [0, 0.5, 0], p: [0, 0.03, 0] });
    else if (i % 3 === 1) m.cyl(0.05, 0.05, 0.16, '#E53935', { p: [0, 0.05, 0], r: [0, 0, Math.PI / 2] }, 8);
    else m.ball(0.07, '#ECEFF1', { p: [0, 0.06, 0] }, 6);
  });

export const palmGeo = () =>
  model('palm', (m) => {
    for (let i = 0; i < 5; i++) m.cyl(0.13 - i * 0.012, 0.15 - i * 0.012, 0.6, '#A1887F', { p: [i * 0.05, 0.3 + i * 0.58, 0], r: [0, 0, -0.06] }, 8);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      m.box(1.5, 0.05, 0.36, i % 2 ? '#43A047' : '#66BB6A', { p: [0.25 + Math.sin(a) * 0.65, 3.0, Math.cos(a) * 0.65], r: [0, a + Math.PI / 2, -0.35] });
    }
    m.ball(0.12, '#6D4C41', { p: [0.3, 2.9, 0.1] }, 6);
  });

export const lampPostGeo = (th: ParkTheme) =>
  model(`lamppost:${th.brand}`, (m) => {
    m.cyl(0.06, 0.08, 2.6, DARK, { p: [0, 1.3, 0] }, 8);
    m.ball(0.2, '#FFF8E1', { p: [0, 2.7, 0] }, 10);
    m.cyl(0.22, 0.12, 0.12, th.brand, { p: [0, 2.9, 0] }, 10);
  });

export const fountainGeo = (th: ParkTheme) =>
  model(`fountain:${th.brand}`, (m) => {
    m.cyl(1.0, 1.05, 0.45, WHITE, { p: [0, 0.22, 0] }, 24);
    m.cyl(0.88, 0.88, 0.05, WATER, { p: [0, 0.43, 0] }, 24);
    m.cyl(0.14, 0.18, 0.9, WHITE, { p: [0, 0.8, 0] }, 12);
    m.cyl(0.45, 0.3, 0.14, WHITE, { p: [0, 1.25, 0] }, 16);
    m.cyl(0.38, 0.38, 0.03, WATER, { p: [0, 1.32, 0] }, 16);
    m.ball(0.12, th.accent, { p: [0, 1.5, 0] }, 10);
  });

export const flowerBedGeo = () =>
  model('flowers', (m) => {
    m.cyl(0.7, 0.75, 0.25, '#8D6E63', { p: [0, 0.12, 0] }, 16);
    m.cyl(0.66, 0.66, 0.05, '#6D4C41', { p: [0, 0.25, 0] }, 16);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const r = 0.15 + (i % 3) * 0.17;
      m.cyl(0.015, 0.015, 0.2, '#388E3C', { p: [Math.sin(a) * r, 0.35, Math.cos(a) * r] }, 4);
      m.ball(0.07, ['#FF5A7A', '#FFC93C', '#A99BFF'][i % 3], { p: [Math.sin(a) * r, 0.47, Math.cos(a) * r] }, 6);
    }
  });

export const balloonGeo = (color: string) =>
  model(`balloon:${color}`, (m) => {
    m.cyl(0.006, 0.006, 1.2, '#ECEFF1', { p: [0, 0.6, 0] }, 4);
    m.ball(0.22, color, { p: [0, 1.4, 0], s: [1, 1.2, 1] }, 10);
  });

/** Over a broken ride: a wrench (Lunapark) or a lifebuoy (water park). */
export const helpIconGeo = (water: boolean) =>
  model(`help:${water}`, (m) => {
    if (water) {
      m.torus(0.28, 0.1, '#FF5252', { r: [0, 0, 0] }, 16);
      for (let i = 0; i < 4; i++) m.box(0.12, 0.2, 0.22, WHITE, { p: [Math.sin((i / 4) * TAU) * 0.28, Math.cos((i / 4) * TAU) * 0.28, 0], r: [0, 0, -(i / 4) * TAU] });
    } else {
      m.box(0.12, 0.55, 0.06, '#90A4AE', { r: [0, 0, 0.6] });
      m.torus(0.13, 0.05, '#90A4AE', { p: [0.2, 0.28, 0] }, 10);
      m.ball(0.1, '#FF5252', { p: [-0.25, 0.35, 0.05] }, 8);
    }
  });

/** A bubble with a snack or a ride over a visitor. */
export const bubbleGeo = () =>
  model('bubble', (m) => {
    m.ball(0.28, WHITE, { s: [1, 0.85, 0.5] }, 12);
    m.cone(0.08, 0.16, WHITE, { p: [0, -0.26, 0], r: [Math.PI, 0, 0] }, 6);
  });
