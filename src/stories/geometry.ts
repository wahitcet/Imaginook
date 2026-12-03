import type { Point, Stroke } from './types';

/**
 * Helpers for working with drawn strokes. Stroke paths only ever use commands whose numbers are all
 * absolute x/y pairs (M, L, Q, C, Z), so a path can be read, moved and scaled pair by pair.
 */

const r1 = (n: number) => Math.round(n * 10) / 10;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Every x/y pair in a path, in order (curve control points included). */
export function pathPoints(d: string): Point[] {
  const nums = d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi)?.map(Number) ?? [];
  const points: Point[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) points.push({ x: nums[i], y: nums[i + 1] });
  return points;
}

/** Rewrites every x/y pair of a path. */
export function mapPath(d: string, fn: (p: Point) => Point): string {
  // Commands are letters other than "e", which only appears inside numbers like 1e-5.
  const tokens = d.match(/[A-DF-Za-df-z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const out: string[] = [];
  let pending: number | null = null;
  for (const token of tokens) {
    if (/[A-Za-z]/.test(token)) {
      out.push(token);
    } else if (pending === null) {
      pending = Number(token);
    } else {
      const p = fn({ x: pending, y: Number(token) });
      out.push(`${r1(p.x)} ${r1(p.y)}`);
      pending = null;
    }
  }
  return out.join(' ');
}

export type Box = { x: number; y: number; w: number; h: number };

export function boundsOf(points: Point[]): Box {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function moveStroke(stroke: Stroke, dx: number, dy: number): Stroke {
  return { ...stroke, d: mapPath(stroke.d, (p) => ({ x: p.x + dx, y: p.y + dy })) };
}

export function scaleStroke(stroke: Stroke, center: Point, factor: number): Stroke {
  return { ...stroke, d: mapPath(stroke.d, (p) => ({ x: center.x + (p.x - center.x) * factor, y: center.y + (p.y - center.y) * factor })) };
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (len2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2));
  return dist(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
}

export function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Whether a stroke goes round and comes back near where it started, so it has an inside. */
export function isClosed(points: Point[], d: string): boolean {
  if (/z\s*$/i.test(d)) return true;
  if (points.length < 4) return false;
  const box = boundsOf(points);
  const diag = Math.hypot(box.w, box.h);
  return diag > 8 && dist(points[0], points[points.length - 1]) < diag * 0.3;
}

/** The top-most drawn line under a finger (tolerant, because fingers are wide). */
export function strokeAt(strokes: Stroke[], p: Point, tolerance = 8): number | null {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    if (s.erase) continue;
    const points = pathPoints(s.d);
    if (s.fill) {
      if (pointInPolygon(p, points)) return i;
      continue;
    }
    const reach = s.width / 2 + tolerance;
    if (points.length === 1 && dist(p, points[0]) <= reach) return i;
    for (let j = 1; j < points.length; j++) {
      if (distanceToSegment(p, points[j - 1], points[j]) <= reach) return i;
    }
  }
  return null;
}

/** The top-most closed outline that a tap falls inside, for the paint bucket. */
export function outlineAround(strokes: Stroke[], p: Point): number | null {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const s = strokes[i];
    if (s.erase || s.fill) continue;
    const points = pathPoints(s.d);
    if (isClosed(points, s.d) && pointInPolygon(p, points)) return i;
  }
  return null;
}

/** Shortens a line to its corners (Douglas–Peucker). */
function simplify(points: Point[], epsilon: number): Point[] {
  if (points.length < 3) return points;
  let maxD = 0;
  let index = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i], first, last);
    if (d > maxD) {
      maxD = d;
      index = i;
    }
  }
  if (maxD <= epsilon) return [first, last];
  const left = simplify(points.slice(0, index + 1), epsilon);
  const right = simplify(points.slice(index), epsilon);
  return [...left.slice(0, -1), ...right];
}

const polygonPath = (corners: Point[]) => `M${corners.map((c) => `${r1(c.x)} ${r1(c.y)}`).join(' L')} Z`;

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  const k = 0.5523; // makes four curves look like a true ellipse
  const p = (x: number, y: number) => `${r1(x)} ${r1(y)}`;
  return (
    `M${p(cx + rx, cy)} ` +
    `C${p(cx + rx, cy + ry * k)} ${p(cx + rx * k, cy + ry)} ${p(cx, cy + ry)} ` +
    `C${p(cx - rx * k, cy + ry)} ${p(cx - rx, cy + ry * k)} ${p(cx - rx, cy)} ` +
    `C${p(cx - rx, cy - ry * k)} ${p(cx - rx * k, cy - ry)} ${p(cx, cy - ry)} ` +
    `C${p(cx + rx * k, cy - ry)} ${p(cx + rx, cy - ry * k)} ${p(cx + rx, cy)} Z`
  );
}

/**
 * Turns a wobbly line, circle, triangle or rectangle into a neat one. Returns null when the drawing
 * does not look like any of them, so it is kept just as the child drew it.
 */
export function neatShape(points: Point[]): string | null {
  if (points.length < 3) return null;
  const box = boundsOf(points);
  const diag = Math.hypot(box.w, box.h);
  if (diag < 15) return null;
  let length = 0;
  for (let i = 1; i < points.length; i++) length += dist(points[i - 1], points[i]);
  const first = points[0];
  const last = points[points.length - 1];

  // A line: start and end are almost as far apart as the whole stroke is long.
  if (dist(first, last) / length > 0.9) return `M${r1(first.x)} ${r1(first.y)} L${r1(last.x)} ${r1(last.y)}`;

  if (dist(first, last) > diag * 0.3) return null; // not closed: some other drawing

  // How much of its box the shape fills tells shapes apart: about 1 for a rectangle,
  // 0.79 for a circle and 0.5 for a triangle.
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) area += (points[j].x + points[i].x) * (points[j].y - points[i].y);
  const fill = Math.abs(area / 2) / Math.max(1, box.w * box.h);

  const corners = simplify([...points, first], length * 0.05).slice(0, -1);
  if (corners.length === 3 && fill < 0.68) return polygonPath(corners);

  const rectangle = polygonPath([
    { x: box.x, y: box.y }, { x: box.x + box.w, y: box.y }, { x: box.x + box.w, y: box.y + box.h }, { x: box.x, y: box.y + box.h },
  ]);
  if (fill >= 0.86) return rectangle;

  // A circle or oval: every point is about the same distance from the middle.
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const radii = points.map((p) => Math.hypot((p.x - cx) / Math.max(1, box.w / 2), (p.y - cy) / Math.max(1, box.h / 2)));
  const mean = radii.reduce((a, b) => a + b, 0) / radii.length;
  const spread = Math.sqrt(radii.reduce((a, b) => a + (b - mean) ** 2, 0) / radii.length) / mean;
  if (spread < 0.2) {
    const round = Math.abs(box.w - box.h) / Math.max(box.w, box.h) < 0.2;
    const r = (box.w + box.h) / 4;
    return round ? ellipsePath(cx, cy, r, r) : ellipsePath(cx, cy, box.w / 2, box.h / 2);
  }

  // A tilted four-sided shape keeps its own corners.
  if (corners.length === 4) return polygonPath(corners);
  return null;
}
