import type { SkImage } from '@shopify/react-native-skia';

import { rgba, shade, type Ink } from '../skia/ink';
import { GROUND, H, type Pit, type Thing } from './course';
import { HERO_H, HERO_W, MAX_HEARTS, type RunnerSim } from './sim';
import type { Block, Flyer, WorldTheme } from './worlds';

// ---------- noise: smooth, endless hills from a seed, no stored arrays ----------

function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
}
function ridgeY(wx: number, base: number, amp: number, scale: number, flat = false) {
  let v = 0.65 * noise(wx / scale) + 0.35 * noise(wx / (scale * 0.4) + 50);
  if (flat) v = v > 0.5 ? 0.5 + (v - 0.5) * 0.08 : v * 0.9;
  return base - amp * v;
}

// ---------- the background: sky, sun, clouds and three layers of land ----------

export function drawBackground(ink: Ink, th: WorldTheme, W: number, dist: number, time: number) {
  ink.rect(0, 0, W, H, ink.linear(`sky-${th.id}`, 0, 0, 0, GROUND, th.sky, [0, 0.55, 1]));

  if (th.night) {
    for (let i = 0; i < 46; i++) {
      const x = hash(i * 3.1) * W;
      const y = hash(i * 7.7) * 330;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * (0.8 + hash(i) * 2) + i));
      ink.circle(x, y, 1 + hash(i * 1.3) * 1.6, ink.fill('#FFFFFF', tw));
    }
    // A soft aurora ribbon.
    const p = ink.path();
    p.moveTo(0, 170);
    for (let x = 0; x <= W; x += 20) p.lineTo(x, 150 + Math.sin(x / 90 + time * 0.4) * 30);
    for (let x = W; x >= 0; x -= 20) p.lineTo(x, 210 + Math.sin(x / 70 + time * 0.5) * 24);
    p.close();
    ink.draw(p, ink.glow('#6CFFC4', 18, 0.22));
  }

  // Sun or moon, with a big soft halo.
  const sx = W * th.sun.x;
  const sy = th.sun.y;
  ink.circle(sx, sy, th.sun.r * 3, ink.glow(th.sun.glow, 40, 0.45));
  ink.circle(sx, sy, th.sun.r * 1.5, ink.glow(th.sun.glow, 16, 0.6));
  ink.circle(sx, sy, th.sun.r, ink.fill(th.sun.color));
  if (th.sun.moon) {
    ink.circle(sx - 10, sy - 6, 7, ink.fill('#E4E2D0'));
    ink.circle(sx + 9, sy + 9, 5, ink.fill('#E4E2D0'));
    ink.circle(sx + 6, sy - 13, 3.5, ink.fill('#E4E2D0'));
  }

  // Clouds drift slowly, even while standing.
  const cloudAlpha = th.night ? 0.2 : th.id === 'desert' ? 0.55 : 0.92;
  const off = dist * 0.05 + time * 10;
  const period = 260;
  for (let k = Math.floor(off / period) - 1; k <= Math.floor((off + W) / period) + 1; k++) {
    if (hash(k * 1.7) < 0.25) continue;
    const x = k * period - off + hash(k) * 120;
    const y = 60 + hash(k + 9) * 160;
    const s = 0.7 + hash(k + 3) * 0.7;
    cloud(ink, x, y, s, th.id === 'desert' ? '#FFF1E0' : '#FFFFFF', cloudAlpha);
  }

  // Far mountains: the gradient turns the highest peaks snowy white.
  const far = th.far;
  ridge(ink, W, dist * 0.08, far.base, far.amp, 240, far.flat, () =>
    far.cap
      ? ink.linear(`far-${th.id}`, 0, far.base - far.amp, 0, GROUND, [far.cap, far.cap, far.color, shade(far.color, -0.2)], [0, 0.2, 0.36, 1])
      : ink.linear(`far-${th.id}`, 0, far.base - far.amp, 0, GROUND, [shade(far.color, 0.15), far.color, shade(far.color, -0.25)], [0, 0.4, 1]),
  );
  ink.rect(0, far.base - far.amp * 0.4, W, GROUND, ink.linear(`haze-${th.id}`, 0, far.base - far.amp * 0.4, 0, GROUND, [rgba(th.haze, 0), rgba(th.haze, 0.8)]));

  // Middle hills with trees standing on them.
  const mid = th.mid;
  const midOff = dist * 0.22;
  ridge(ink, W, midOff, mid.base, mid.amp, 180, false, () =>
    ink.linear(`mid-${th.id}`, 0, mid.base - mid.amp, 0, GROUND, [shade(mid.color, 0.1), mid.color, mid.dark], [0, 0.35, 1]),
  );
  const tp = 120;
  for (let k = Math.floor(midOff / tp) - 1; k <= Math.floor((midOff + W) / tp) + 1; k++) {
    if (hash(k * 2.3) < 0.35) continue;
    const wx = k * tp + hash(k * 5.1) * 60;
    const x = wx - midOff;
    const y = ridgeY(wx, mid.base, mid.amp, 180) + 6;
    tree(ink, th, x, y, 0.55 + hash(k * 9.2) * 0.45, time);
  }

  // Near bushes, dunes or drifts.
  const near = th.near;
  ridge(ink, W, dist * 0.5, near.base, 26, 90, false, () =>
    ink.linear(`near-${th.id}`, 0, near.base - 26, 0, GROUND, [shade(near.color, 0.1), near.color, near.dark], [0, 0.5, 1]),
  );
  if (th.id === 'meadow') {
    const off2 = dist * 0.5;
    for (let k = Math.floor(off2 / 70) - 1; k <= Math.floor((off2 + W) / 70) + 1; k++) {
      if (hash(k * 4.4) < 0.55) continue;
      const wx = k * 70;
      const x = wx - off2;
      const y = ridgeY(wx, near.base, 26, 90) + 4;
      // Little flowers in the near grass.
      ink.circle(x, y - 6, 4, ink.fill(['#FF8FC7', '#FFE45C', '#FFFFFF'][k % 3 < 0 ? 0 : k % 3]));
      ink.circle(x, y - 6, 1.6, ink.fill('#FF9F43'));
    }
  }
}

function ridge(ink: Ink, W: number, off: number, base: number, amp: number, scale: number, flat: boolean | undefined, paint: () => ReturnType<Ink['fill']>) {
  const p = ink.path();
  p.moveTo(0, GROUND + 2);
  for (let x = 0; x <= W + 16; x += 16) p.lineTo(x, ridgeY(x + off, base, amp, scale, flat));
  p.lineTo(W + 16, GROUND + 2);
  p.close();
  ink.draw(p, paint());
}

function cloud(ink: Ink, x: number, y: number, s: number, color: string, alpha: number) {
  ink.oval(x + 4 * s, y + 22 * s, 58 * s, 12 * s, ink.glow('#7A8CC8', 6, alpha * 0.25));
  const f = ink.fill(color, alpha);
  ink.circle(x - 30 * s, y + 6 * s, 20 * s, f);
  ink.circle(x, y - 6 * s, 28 * s, f);
  ink.circle(x + 30 * s, y + 4 * s, 22 * s, f);
  ink.rrect(x - 48 * s, y + 2 * s, 100 * s, 22 * s, 11 * s, f);
}

function tree(ink: Ink, th: WorldTheme, x: number, y: number, s: number, time: number) {
  const m = th.mid;
  if (m.tree === 'round') {
    ink.rrect(x - 4 * s, y - 34 * s, 8 * s, 36 * s, 3 * s, ink.fill('#8A5A33'));
    const sway = Math.sin(time * 1.5 + x * 0.05) * 1.5 * s;
    ink.circle(x - 14 * s + sway, y - 40 * s, 17 * s, ink.fill(m.leafDark));
    ink.circle(x + 13 * s + sway, y - 42 * s, 16 * s, ink.fill(m.leafDark));
    ink.circle(x + sway, y - 56 * s, 22 * s, ink.fill(m.leaf));
    ink.circle(x - 7 * s + sway, y - 63 * s, 9 * s, ink.fill(shade(m.leaf, 0.3), 0.8));
  } else if (m.tree === 'cactus') {
    const g = ink.fill(m.leaf);
    ink.rrect(x - 7 * s, y - 62 * s, 14 * s, 64 * s, 7 * s, g);
    ink.rrect(x - 22 * s, y - 44 * s, 10 * s, 24 * s, 5 * s, g);
    ink.rrect(x - 22 * s, y - 26 * s, 18 * s, 9 * s, 4.5 * s, g);
    ink.rrect(x + 12 * s, y - 52 * s, 10 * s, 26 * s, 5 * s, g);
    ink.rrect(x + 4 * s, y - 30 * s, 18 * s, 9 * s, 4.5 * s, g);
    ink.rect(x - 1 * s, y - 58 * s, 2 * s, 56 * s, ink.fill(m.leafDark, 0.6));
  } else {
    ink.rect(x - 3 * s, y - 14 * s, 6 * s, 16 * s, ink.fill('#5B3B2A'));
    const layers: [number, number, string][] = [
      [0, 30, m.leafDark],
      [-18, 24, m.leaf],
      [-34, 18, shade(m.leaf, 0.12)],
    ];
    for (const [dy, half, col] of layers) {
      ink.poly([x, y + (dy - 42) * s, x - half * s, y + (dy - 8) * s, x + half * s, y + (dy - 8) * s], ink.fill(col));
      ink.poly([x, y + (dy - 42) * s, x - half * 0.45 * s, y + (dy - 26) * s, x + half * 0.45 * s, y + (dy - 26) * s], ink.fill('#FFFFFF', 0.9));
    }
  }
}

// ---------- ground, pits and ledges ----------

export function drawGround(ink: Ink, th: WorldTheme, allPits: Pit[], dist: number, W: number) {
  const g = th.ground;
  // Solid stretches between the pits that are on screen.
  const pits = allPits.filter((p) => p.x1 - dist > -20 && p.x0 - dist < W + 20).map((p) => [p.x0 - dist, p.x1 - dist] as const);
  const solids: [number, number][] = [];
  let from = -20;
  for (const [a, b] of pits) {
    if (a > from) solids.push([from, a]);
    from = b;
  }
  solids.push([from, W + 20]);

  for (const [a, b] of pits) {
    ink.rect(a, GROUND + 6, b - a, H - GROUND, ink.linear(`pit-${th.id}`, 0, GROUND, 0, H, [shade(g.dirtDark, -0.4), '#1A1033']));
  }
  for (const [a, b] of solids) {
    const w = b - a;
    ink.rrect(a, GROUND, w, H - GROUND + 30, 14, ink.linear(`dirt-${th.id}`, 0, GROUND, 0, H, [g.dirt, g.dirtDark]));
    // Pebbles in the dirt, scrolling with the ground.
    const sp = 64;
    for (let k = Math.floor((a + dist) / sp); k <= Math.floor((b + dist) / sp); k++) {
      const x = k * sp - dist + hash(k * 3.3) * 40;
      if (x < a + 10 || x > b - 10) continue;
      const y = GROUND + 46 + hash(k * 8.1) * (H - GROUND - 70);
      const r = 5 + hash(k) * 7;
      ink.oval(x, y, r * 1.3, r, ink.fill(g.stone, 0.75));
      ink.oval(x - r * 0.3, y - r * 0.35, r * 0.5, r * 0.3, ink.fill('#FFFFFF', 0.25));
    }
    // A grassy (or sandy, or snowy) top with a scalloped edge.
    ink.rrect(a, GROUND - 6, w, 26, 10, ink.fill(g.topDark));
    ink.rrect(a, GROUND - 8, w, 22, 10, ink.fill(g.top));
    const step = 22;
    for (let k = Math.floor((a + dist) / step); k <= Math.floor((b + dist) / step); k++) {
      const x = k * step - dist;
      if (x < a + 8 || x > b - 8) continue;
      ink.circle(x, GROUND + 14, 9, ink.fill(g.top));
    }
    ink.rrect(a + 6, GROUND - 6, w - 12, 4, 2, ink.fill('#FFFFFF', 0.35));
  }
}

export function drawPlatforms(ink: Ink, th: WorldTheme, sim: RunnerSim, W: number) {
  const g = th.ground;
  for (const p of sim.course.platforms) {
    const x = p.x - sim.dist;
    if (x > W + 20 || x + p.w < -20) continue;
    ink.oval(x + p.w / 2, p.y + 46, p.w * 0.4, 8, ink.glow('#000000', 8, 0.15));
    const p2 = ink.path();
    p2.moveTo(x + 6, p.y + 10);
    p2.lineTo(x + p.w - 6, p.y + 10);
    p2.lineTo(x + p.w * 0.62, p.y + 40);
    p2.lineTo(x + p.w * 0.38, p.y + 40);
    p2.close();
    ink.draw(p2, ink.fill(g.dirtDark));
    ink.rrect(x, p.y - 2, p.w, 22, 10, ink.fill(g.dirt));
    ink.rrect(x, p.y - 8, p.w, 14, 7, ink.fill(g.top));
    ink.rrect(x + 6, p.y - 6, p.w - 12, 3, 1.5, ink.fill('#FFFFFF', 0.4));
    if (th.id === 'snow')
      for (let i = 0; i < 4; i++) ink.poly([x + 20 + i * 32, p.y + 18, x + 28 + i * 32, p.y + 18, x + 24 + i * 32, p.y + 32], ink.fill('#DDF3FF', 0.9));
  }
}

// ---------- things on the course ----------

export function drawThings(ink: Ink, th: WorldTheme, sim: RunnerSim, W: number) {
  const t = sim.time;
  for (const it of sim.course.things) {
    const x = it.x - sim.dist;
    if (x < -120 || x > W + 120) continue;
    switch (it.kind) {
      case 'block':
        drawBlock(ink, it.art, x, it.w, it.h, t);
        break;
      case 'flyer':
        if (!it.hit) drawFlyer(ink, it.art, x, it.y + Math.sin(t * 4 + it.phase) * 8, t + it.phase);
        break;
      case 'spring':
        drawSpring(ink, th.spring, x, it.squash);
        break;
      case 'star':
        if (!it.got) drawStar(ink, x, it.y + Math.sin(t * 3 + it.x * 0.01) * 4, t + it.t, 17);
        break;
      case 'power':
        if (!it.got) drawPower(ink, it, x, t);
        break;
    }
  }
}

function groundShadow(ink: Ink, x: number, w: number) {
  ink.oval(x, GROUND + 2, w * 0.6, 7, ink.glow('#000000', 5, 0.22));
}

function drawBlock(ink: Ink, art: Block, x: number, w: number, h: number, t: number) {
  const cx = x + w / 2;
  groundShadow(ink, cx, w);
  const top = GROUND - h;
  switch (art) {
    case 'rock': {
      const p = ink.path();
      p.moveTo(x, GROUND);
      p.cubicTo(x - 4, top + h * 0.4, x + w * 0.2, top, cx, top);
      p.cubicTo(x + w * 0.85, top, x + w + 6, top + h * 0.45, x + w, GROUND);
      p.close();
      ink.draw(p, ink.fill('#9AA1B8'));
      const p2 = ink.path();
      p2.moveTo(cx + 4, top + 4);
      p2.cubicTo(x + w * 0.9, top + 6, x + w + 4, top + h * 0.5, x + w, GROUND);
      p2.lineTo(cx + w * 0.1, GROUND);
      p2.close();
      ink.draw(p2, ink.fill('#6E7590'));
      ink.oval(cx - w * 0.15, top + h * 0.3, w * 0.18, h * 0.12, ink.fill('#FFFFFF', 0.45));
      ink.c.drawLine(cx - 2, top + h * 0.45, cx + 8, top + h * 0.7, ink.stroke('#5C627A', 2.5));
      break;
    }
    case 'bush': {
      const g = ink.fill('#2F8F45');
      ink.circle(x + w * 0.25, GROUND - h * 0.38, h * 0.42, g);
      ink.circle(x + w * 0.75, GROUND - h * 0.4, h * 0.44, g);
      ink.circle(cx, GROUND - h * 0.6, h * 0.48, ink.fill('#3FA155'));
      // Thorns: tiny pale triangles all around.
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        const r = h * 0.62;
        const px = cx + Math.cos(a) * r * 1.05;
        const py = GROUND - h * 0.45 + Math.sin(a) * r;
        ink.poly([px - 4, py + 2, px + 4, py + 2, px + Math.cos(a) * 9, py + Math.sin(a) * 9], ink.fill('#E8F5C8'));
      }
      ink.circle(cx - h * 0.15, GROUND - h * 0.72, h * 0.12, ink.fill('#FFFFFF', 0.25));
      ink.circle(x + w * 0.3, GROUND - h * 0.5, 3.5, ink.fill('#FF5A6E'));
      ink.circle(x + w * 0.7, GROUND - h * 0.66, 3.5, ink.fill('#FF5A6E'));
      break;
    }
    case 'stump': {
      ink.rrect(x, top + 8, w, h - 8, 8, ink.fill('#9A6A40'));
      ink.rect(x + w * 0.62, top + 10, w * 0.38 - 4, h - 12, ink.fill('#7C522F'));
      for (let i = 0; i < 3; i++) ink.c.drawLine(x + 10 + i * 14, top + 26, x + 10 + i * 14, GROUND - 8, ink.stroke('#7C522F', 2.5));
      ink.oval(cx, top + 10, w / 2, 10, ink.fill('#E8C48E'));
      ink.oval(cx, top + 10, w * 0.3, 6, ink.stroke('#C99A62', 2));
      ink.oval(cx, top + 10, w * 0.12, 2.5, ink.stroke('#C99A62', 2));
      ink.circle(x + 6, top + 40, 8, ink.fill('#5DBB63'));
      break;
    }
    case 'cactus': {
      const g = ink.fill('#4DAA57');
      const d = ink.fill('#357F40');
      const bw = Math.min(w * 0.55, 30);
      ink.rrect(cx - bw / 2, top, bw, h + 4, bw / 2, g);
      ink.rect(cx + bw * 0.12, top + 10, bw * 0.3, h - 10, d);
      if (h > 70) {
        ink.rrect(cx - bw / 2 - 18, top + h * 0.3, 12, h * 0.32, 6, g);
        ink.rrect(cx - bw / 2 - 18, top + h * 0.52, 20, 11, 5.5, g);
        ink.rrect(cx + bw / 2 + 6, top + h * 0.18, 12, h * 0.3, 6, g);
        ink.rrect(cx + bw / 2 - 2, top + h * 0.38, 20, 11, 5.5, g);
      }
      for (let i = 0; i < 5; i++) {
        const yy = top + 12 + (i * (h - 20)) / 5;
        ink.c.drawLine(cx - bw / 2 - 3, yy, cx - bw / 2 + 2, yy + 2, ink.stroke('#FFF6D0', 1.6));
        ink.c.drawLine(cx + bw / 2 + 3, yy + 6, cx + bw / 2 - 2, yy + 8, ink.stroke('#FFF6D0', 1.6));
      }
      ink.circle(cx, top + 3, 6, ink.fill('#FF7BAC'));
      ink.circle(cx, top + 3, 2.5, ink.fill('#FFE45C'));
      break;
    }
    case 'skull': {
      // A rolling tumbleweed.
      const r = h * 0.5;
      ink.c.save();
      ink.c.translate(cx, GROUND - r);
      ink.c.rotate(-t * 220, 0, 0);
      ink.circle(0, 0, r, ink.fill('#C99A5B', 0.55));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ink.c.drawLine(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, Math.cos(a + 2.4) * r * 0.85, Math.sin(a + 2.4) * r * 0.85, ink.stroke('#8E6232', 2.4));
      }
      ink.circle(0, 0, r, ink.stroke('#8E6232', 3));
      ink.c.restore();
      break;
    }
    case 'ice': {
      ink.rrect(x, top, w, h, 8, ink.fill('#9EE6FF', 0.85));
      ink.rrect(x, top, w, h, 8, ink.stroke('#E8FBFF', 3));
      ink.rect(x + w * 0.62, top + 4, w * 0.3, h - 8, ink.fill('#62C3EE', 0.6));
      ink.c.drawLine(x + 10, top + 12, x + 22, top + 30, ink.stroke('#FFFFFF', 4, 0.9));
      ink.c.drawLine(x + 10, top + 26, x + 15, top + 34, ink.stroke('#FFFFFF', 3, 0.7));
      ink.rrect(x - 3, top - 5, w + 6, 10, 5, ink.fill('#FFFFFF'));
      break;
    }
    case 'snowman': {
      const r1 = h * 0.3;
      const r2 = h * 0.21;
      ink.circle(cx, GROUND - r1, r1, ink.fill('#FFFFFF'));
      ink.circle(cx + r1 * 0.3, GROUND - r1 * 0.8, r1 * 0.75, ink.fill('#D7E2FA'));
      ink.circle(cx, GROUND - r1 * 2 - r2 + 6, r2, ink.fill('#FFFFFF'));
      ink.circle(cx - 6, GROUND - r1 * 2 - r2 + 2, 2.6, ink.fill('#2B2D42'));
      ink.circle(cx + 6, GROUND - r1 * 2 - r2 + 2, 2.6, ink.fill('#2B2D42'));
      ink.poly([cx, GROUND - r1 * 2 - r2 + 7, cx - 16, GROUND - r1 * 2 - r2 + 10, cx, GROUND - r1 * 2 - r2 + 12], ink.fill('#FF8A3D'));
      ink.rrect(cx - r2, GROUND - r1 * 2 - 6, r2 * 2, 8, 4, ink.fill('#FF5A6E'));
      ink.rrect(cx - r2 * 0.7, GROUND - r1 * 2 - r2 * 2 - 4, r2 * 1.4, 12, 3, ink.fill('#3B3F99'));
      ink.circle(cx, GROUND - r1 * 1.3, 3, ink.fill('#2B2D42'));
      ink.circle(cx, GROUND - r1 * 0.7, 3, ink.fill('#2B2D42'));
      break;
    }
  }
}

function drawFlyer(ink: Ink, art: Flyer, x: number, y: number, t: number) {
  const flap = Math.sin(t * 22);
  ink.oval(x, GROUND + 2, 16, 4, ink.glow('#000000', 4, 0.12));
  if (art === 'bee') {
    ink.oval(x - 2, y - 14 - flap * 4, 11, 14, ink.fill('#FFFFFF', 0.75));
    ink.oval(x + 8, y - 12 - flap * 4, 9, 12, ink.fill('#FFFFFF', 0.6));
    ink.oval(x, y, 22, 16, ink.fill('#FFC93C'));
    ink.c.save();
    ink.c.clipRRect({ rect: { x: x - 22, y: y - 16, width: 44, height: 32 }, rx: 16, ry: 16 }, 1, true);
    ink.rect(x - 4, y - 16, 7, 32, ink.fill('#2B2D42'));
    ink.rect(x + 9, y - 16, 6, 32, ink.fill('#2B2D42'));
    ink.c.restore();
    ink.poly([x + 21, y - 2, x + 30, y, x + 21, y + 3], ink.fill('#2B2D42'));
    ink.circle(x - 12, y - 4, 5, ink.fill('#FFFFFF'));
    ink.circle(x - 13, y - 4, 2.6, ink.fill('#2B2D42'));
    ink.c.drawLine(x - 18, y - 6, x - 10, y - 9, ink.stroke('#2B2D42', 2));
  } else if (art === 'bird') {
    ink.poly([x - 2, y - 2, x + 18, y - 2, x + 8, y - 24 * flap], ink.fill('#E85D3F'));
    ink.oval(x, y, 20, 15, ink.fill('#FF7B54'));
    ink.oval(x + 3, y + 5, 12, 8, ink.fill('#FFD4A8'));
    ink.poly([x - 18, y - 2, x - 30, y + 2, x - 18, y + 5], ink.fill('#FFC93C'));
    ink.circle(x - 9, y - 5, 4.5, ink.fill('#FFFFFF'));
    ink.circle(x - 10, y - 5, 2.4, ink.fill('#2B2D42'));
    ink.poly([x + 18, y - 4, x + 28, y - 10, x + 26, y + 2], ink.fill('#E85D3F'));
  } else {
    ink.poly([x - 6, y, x - 30, y - 18 * flap, x - 8, y + 10], ink.fill('#C9D6F5'));
    ink.poly([x + 6, y, x + 30, y - 18 * flap, x + 8, y + 10], ink.fill('#C9D6F5'));
    ink.oval(x, y, 18, 20, ink.fill('#F4F7FF'));
    ink.poly([x - 14, y - 14, x - 10, y - 24, x - 5, y - 15], ink.fill('#F4F7FF'));
    ink.poly([x + 14, y - 14, x + 10, y - 24, x + 5, y - 15], ink.fill('#F4F7FF'));
    ink.circle(x - 7, y - 5, 6, ink.fill('#FFD23F'));
    ink.circle(x + 7, y - 5, 6, ink.fill('#FFD23F'));
    ink.circle(x - 7, y - 5, 3, ink.fill('#2B2D42'));
    ink.circle(x + 7, y - 5, 3, ink.fill('#2B2D42'));
    ink.poly([x - 3, y + 2, x + 3, y + 2, x, y + 7], ink.fill('#FF9F43'));
  }
}

function drawSpring(ink: Ink, color: string, x: number, squash: number) {
  const k = 1 - squash * 0.35;
  groundShadow(ink, x, 60);
  ink.rrect(x - 10, GROUND - 22 * k, 20, 22 * k, 6, ink.fill('#FFF3DC'));
  ink.c.save();
  ink.c.translate(x, GROUND - 20 * k);
  ink.c.scale(1 + squash * 0.25, k);
  const p = ink.path();
  p.moveTo(-34, 0);
  p.cubicTo(-34, -34, 34, -34, 34, 0);
  p.close();
  ink.draw(p, ink.fill(color));
  ink.circle(-14, -12, 5.5, ink.fill('#FFFFFF'));
  ink.circle(10, -17, 4.5, ink.fill('#FFFFFF'));
  ink.circle(22, -6, 3.5, ink.fill('#FFFFFF'));
  ink.oval(-12, -19, 9, 4, ink.fill('#FFFFFF', 0.4));
  ink.c.restore();
}

export function drawStar(ink: Ink, x: number, y: number, t: number, r: number) {
  // A slow 3D spin: the star narrows and widens.
  const spin = Math.cos(t * 2.6);
  ink.circle(x, y, r * 1.6, ink.glow('#FFE45C', 10, 0.45));
  ink.c.save();
  ink.c.translate(x, y);
  ink.c.scale(Math.max(0.2, Math.abs(spin)), 1);
  ink.star(0, 0, r + 2, ink.fill('#E89B1F'));
  ink.star(0, 0, r, ink.radial('star', -4, -6, r * 1.4, ['#FFF7B0', '#FFD23F', '#FFB21F'], [0, 0.45, 1]));
  ink.star(-2, -3, r * 0.35, ink.fill('#FFFFFF', 0.55));
  ink.c.restore();
  // A glint now and then.
  const g = (t * 0.7) % 3;
  if (g < 0.3) {
    const a = Math.sin((g / 0.3) * Math.PI);
    ink.star(x + r * 0.6, y - r * 0.6, 7 * a + 0.1, ink.fill('#FFFFFF', a), 4, 0.25);
  }
}

function drawPower(ink: Ink, it: Extract<Thing, { kind: 'power' }>, x: number, t: number) {
  const y = it.y + Math.sin(t * 3 + x * 0.02) * 6;
  const col = it.art === 'shield' ? '#5CD6FF' : it.art === 'magnet' ? '#FF6B6B' : '#FF5A7A';
  ink.circle(x, y, 34, ink.glow(col, 14, 0.5 + 0.2 * Math.sin(t * 6)));
  ink.circle(x, y, 24, ink.fill('#FFFFFF', 0.92));
  ink.circle(x, y, 24, ink.stroke(col, 3));
  if (it.art === 'shield') {
    ink.circle(x, y, 13, ink.fill('#5CD6FF', 0.85));
    ink.oval(x - 4, y - 5, 5, 3, ink.fill('#FFFFFF'));
  } else if (it.art === 'magnet') {
    const p = ink.path();
    p.moveTo(x - 11, y - 10);
    p.lineTo(x - 11, y + 1);
    p.cubicTo(x - 11, y + 14, x + 11, y + 14, x + 11, y + 1);
    p.lineTo(x + 11, y - 10);
    ink.draw(p, ink.stroke('#FF5A6E', 8));
    ink.c.drawLine(x - 11, y - 11, x - 11, y - 6, ink.stroke('#E8EEFF', 8));
    ink.c.drawLine(x + 11, y - 11, x + 11, y - 6, ink.stroke('#E8EEFF', 8));
  } else {
    ink.heart(x, y + 1, 12, ink.fill('#FF5A7A'));
    ink.oval(x - 5, y - 4, 3, 2, ink.fill('#FFFFFF', 0.7));
  }
  ink.oval(x - 9, y - 12, 7, 4, ink.fill('#FFFFFF', 0.8));
}

// ---------- the hero ----------

export function drawHero(ink: Ink, sim: RunnerSim, img: SkImage | null) {
  const h = sim.hero;
  const x = sim.heroX;
  // Shadow on whatever is below.
  const below = shadowFloor(sim);
  if (below !== null && h.y <= below + 2) {
    const k = Math.max(0.25, 1 - (below - h.y) / 260);
    ink.oval(x, below + 2, 30 * k, 7 * k, ink.glow('#000000', 5, 0.28 * k));
  }
  if (sim.hurt > 0 && Math.floor(sim.hurt * 12) % 2 === 0 && sim.state === 'run') return;

  const bob = h.grounded ? -Math.abs(Math.sin(h.run)) * 5 : 0;
  const tilt = h.grounded ? Math.sin(h.run) * 4 : Math.max(-14, Math.min(14, h.vy / 60));
  const { c } = ink;
  c.save();
  c.translate(x, h.y + bob);
  c.scale(h.sx, h.sy);
  c.translate(0, -HERO_H / 2);
  c.rotate(h.spin > 0 ? h.spin * 360 : tilt, 0, 0);
  if (sim.state === 'lost') c.rotate(sim.endTime * 400, 0, 0);
  if (img) ink.image(img, -HERO_W / 2, -HERO_H / 2, HERO_W, HERO_H);
  else {
    ink.circle(0, 0, 30, ink.fill('#B57BFF'));
    ink.circle(-9, -6, 6, ink.fill('#FFFFFF'));
    ink.circle(9, -6, 6, ink.fill('#FFFFFF'));
  }
  c.restore();

  const cy = h.y - HERO_H / 2 + bob;
  if (sim.shield) {
    const pulse = 1 + Math.sin(sim.time * 5) * 0.04;
    c.save();
    c.translate(x, cy);
    c.scale(58 * pulse, 58 * pulse);
    ink.circle(0, 0, 1, ink.radial('shield-in', 0, 0, 1, [rgba('#5CD6FF', 0), rgba('#5CD6FF', 0.4)], [0.55, 1]));
    c.restore();
    ink.circle(x, cy, 58 * pulse, ink.stroke('#BFF1FF', 3, 0.9));
    ink.oval(x - 22, cy - 30, 12, 6, ink.fill('#FFFFFF', 0.7));
  }
  if (h.float > 0) {
    ink.circle(x, cy, 62, ink.fill('#BFE8FF', 0.25));
    ink.circle(x, cy, 62, ink.stroke('#FFFFFF', 3, 0.8));
    ink.oval(x - 24, cy - 32, 13, 7, ink.fill('#FFFFFF', 0.8));
  }
  if (sim.magnet > 0) {
    for (let i = 0; i < 3; i++) {
      const a = sim.time * 4 + (i * Math.PI * 2) / 3;
      ink.star(x + Math.cos(a) * 52, cy + Math.sin(a) * 40, 6, ink.fill('#FF6B6B', sim.magnet < 2 ? 0.5 : 1), 4, 0.35);
    }
  }
}

function shadowFloor(sim: RunnerSim): number | null {
  const cx = sim.heroCourseX;
  let best: number | null = null;
  for (const p of sim.course.platforms) if (cx > p.x && cx < p.x + p.w && p.y >= sim.hero.y - 2) best = best === null ? p.y : Math.min(best, p.y);
  if (best !== null) return best;
  return sim.course.pits.some((p) => cx > p.x0 && cx < p.x1) ? null : GROUND;
}

export function drawFinish(ink: Ink, sim: RunnerSim) {
  const x = sim.course.length - sim.dist;
  if (x < -120 || x > sim.w + 200) return;
  const top = GROUND - 230;
  ink.rrect(x - 70, top, 12, 232, 6, ink.fill('#FFFFFF'));
  ink.rrect(x + 58, top, 12, 232, 6, ink.fill('#FFFFFF'));
  ink.rrect(x - 66, top + 4, 4, 224, 2, ink.fill('#C9D6F5'));
  // A checkered banner that ripples.
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 2; j++) {
      const wave = Math.sin(sim.time * 5 + i * 0.7) * 4;
      ink.rect(x - 60 + i * 15, top + 8 + j * 15 + wave, 15, 15, ink.fill((i + j) % 2 ? '#2B2D42' : '#FFFFFF'));
    }
  ink.circle(x - 64, top - 4, 9, ink.fill('#FFD23F'));
  ink.circle(x + 64, top - 4, 9, ink.fill('#FFD23F'));
  for (let i = 0; i < 6; i++) {
    const a = sim.time * 2 + i;
    ink.star(x + Math.cos(a) * 90, top + 60 + Math.sin(a * 1.3) * 40, 5, ink.fill('#FFFFFF', 0.8), 4, 0.3);
  }
}

// ---------- air, particles, overlays ----------

export function drawAir(ink: Ink, th: WorldTheme, W: number, dist: number, time: number) {
  const n = th.air === 'snow' ? 40 : 18;
  for (let i = 0; i < n; i++) {
    const sx = th.air === 'snow' ? 20 : th.air === 'dust' ? 30 : 25;
    const fall = th.air === 'snow' ? 60 + hash(i) * 50 : th.air === 'petals' ? 30 : 8;
    const x = (((hash(i * 4.1) * (W + 60) - time * sx - dist * 0.7 * (0.5 + hash(i) * 0.5)) % (W + 60)) + W + 60) % (W + 60) - 30;
    const y = ((hash(i * 9.3) * H + time * fall) % H) + Math.sin(time * 2 + i) * 10;
    if (th.air === 'snow') ink.circle(x, y, 1.5 + hash(i * 2.2) * 2.5, ink.fill('#FFFFFF', 0.85));
    else if (th.air === 'dust') ink.circle(x, y, 1.5 + hash(i) * 1.5, ink.fill('#FFF3D0', 0.5));
    else {
      ink.c.save();
      ink.c.translate(x, y);
      ink.c.rotate(time * 90 + i * 40, 0, 0);
      ink.oval(0, 0, 5, 2.6, ink.fill(i % 2 ? '#FFB3D9' : '#FFFFFF', 0.85));
      ink.c.restore();
    }
  }
}

export function drawParticles(ink: Ink, sim: RunnerSim) {
  for (const p of sim.parts) {
    const k = p.life / p.max;
    const a = 1 - k;
    switch (p.kind) {
      case 'puff':
        ink.circle(p.x, p.y, p.size * (0.6 + k), ink.fill(p.color, a * 0.7));
        break;
      case 'dot':
        ink.circle(p.x, p.y, p.size * (1 - k * 0.5), ink.fill(p.color, a));
        break;
      case 'spark':
        ink.star(p.x, p.y, p.size * 2, ink.fill(p.color, a), 4, 0.3, p.spin);
        break;
      case 'ring':
        ink.circle(p.x, p.y, p.size * (0.3 + k), ink.stroke(p.color, 5 * a, a));
        break;
      case 'confetti':
        ink.c.save();
        ink.c.translate(p.x, p.y);
        ink.c.rotate(p.spin * 60, 0, 0);
        ink.rect(-p.size / 2, -p.size / 4, p.size, p.size / 2, ink.fill(p.color, Math.min(1, a * 3)));
        ink.c.restore();
        break;
    }
  }
  for (const p of sim.pops) {
    const a = Math.min(1, 2.2 - p.life * 2.4);
    ink.text(p.text, p.x, p.y, p.size * (0.85 + Math.min(p.life * 5, 0.3)), p.color, 'center', a);
  }
}

export function drawSpeedLines(ink: Ink, sim: RunnerSim) {
  if (sim.boost <= 0) return;
  const a = Math.min(1, sim.boost * 2);
  for (let i = 0; i < 9; i++) {
    const y = 80 + hash(i * 3.7) * (GROUND - 100);
    const len = 60 + hash(i) * 90;
    const x = sim.w - ((sim.time * 1600 + hash(i * 5.5) * 900) % (sim.w + 300));
    ink.c.drawLine(x, y, x + len, y, ink.stroke('#FFFFFF', 3, 0.5 * a));
  }
}

// ---------- the heads-up display ----------

export function drawHud(ink: Ink, sim: RunnerSim, W: number, title: string, hintText: string | null) {
  // Hearts.
  for (let i = 0; i < MAX_HEARTS; i++) {
    const x = 26 + i * 34;
    const full = i < sim.hearts;
    const pop = full && sim.hurt > 1.2 && i === sim.hearts ? 1.3 : 1;
    ink.heart(x, 30, 13 * pop, ink.fill('#2B1D52', 0.35));
    ink.heart(x, 28, 12 * pop, full ? ink.fill('#FF5A7A') : ink.fill('#FFFFFF', 0.45));
    if (full) ink.oval(x - 5, 23, 3.2, 2, ink.fill('#FFFFFF', 0.75));
  }
  // Course progress with a little flag.
  const bw = Math.min(170, W * 0.38);
  const bx = W / 2 - bw / 2;
  ink.rrect(bx, 20, bw, 14, 7, ink.fill('#2B1D52', 0.35));
  ink.rrect(bx + 2, 22, Math.max(10, (bw - 4) * sim.progress), 10, 5, ink.linear('progress', 0, 0, 200, 0, ['#FFE45C', '#FF9F43']));
  ink.circle(bx + 2 + (bw - 4) * sim.progress, 27, 9, ink.fill('#FFFFFF'));
  ink.circle(bx + 2 + (bw - 4) * sim.progress, 27, 5, ink.fill('#B57BFF'));
  ink.rect(bx + bw + 4, 12, 3, 24, ink.fill('#FFFFFF'));
  ink.poly([bx + bw + 7, 12, bx + bw + 22, 17, bx + bw + 7, 22], ink.fill('#FF5A6E'));
  // Stars collected.
  drawStar(ink, W - 92, 27, 0, 13);
  ink.text(`${sim.stars}/${sim.course.stars}`, W - 74, 37, 24, '#FFFFFF', 'left');
  if (sim.combo >= 4) {
    const mult = Math.min(5, 1 + Math.floor(sim.combo / 4));
    ink.text(`x${mult}`, W - 46, 70, 26 + Math.sin(sim.time * 12) * 2, '#FFE45C');
  }

  // The level name, early on.
  if (sim.time < 2.4) {
    const a = Math.min(1, sim.time * 3, (2.4 - sim.time) * 2);
    ink.text(title, W / 2, 200, 40, '#FFFFFF', 'center', a);
  }
  if (hintText && sim.hint) {
    const a = Math.min(1, sim.hint.life * 4, (3.2 - sim.hint.life) * 2);
    const font = ink.font;
    const tw = font ? (font.setSize(22), font.getTextWidth(hintText)) : 200;
    // Long hints shrink to fit the bubble.
    const size = Math.min(22, (22 * (W - 56)) / tw);
    const bw2 = Math.min(W - 24, (tw * size) / 22 + 36);
    ink.rrect(W / 2 - bw2 / 2, 110, bw2, 46, 23, ink.fill('#2B1D52', 0.65 * a));
    ink.text(hintText, W / 2, 133 + size * 0.36, size, '#FFFFFF', 'center', a);
  }
}

export function drawOverlays(ink: Ink, sim: RunnerSim, W: number) {
  if (sim.flash > 0) ink.rect(0, 0, W, H, ink.fill(sim.flashColor, sim.flash * 0.6));
  ink.c.save();
  ink.c.translate(W / 2, H / 2);
  ink.c.scale(Math.max(W, H) * 0.75, Math.max(W, H) * 0.75);
  ink.circle(0, 0, 1.5, ink.radial('vignette', 0, 0, 1, [rgba('#000000', 0), rgba('#000000', 0), rgba('#1A1033', 0.25)], [0, 0.7, 1]));
  ink.c.restore();
}
