import type { SkImage } from '@shopify/react-native-skia';

import { creatureH, drawCreature, drawShadow, drawStar, hash, noise } from '../skia/hud';
import { shade, type Ink } from '../skia/ink';
import { BASE_Y, FLOOR_H, H, HERO_W, ROPE, type Floor, type StackSim } from './sim';
import type { StackTheme } from './worlds';

// ---------- sky and scenery (screen space; `a` = how high the camera has climbed) ----------

export function drawSky(ink: Ink, th: StackTheme, W: number, a: number, time: number) {
  ink.rect(0, 0, W, H, ink.linear(`stack-sky-${th.id}`, 0, 0, 0, H, th.sky, [0, 0.6, 1]));
  // The higher the tower, the deeper the sky.
  const k = Math.min(1, a / 900);
  if (k > 0) ink.rect(0, 0, W, H, ink.fill(th.high, k * th.highAlpha));

  if (a > th.starsFrom - 200) {
    const sa = Math.min(1, (a - th.starsFrom + 200) / 400);
    for (let i = 0; i < 50; i++) {
      const x = hash(i * 3.1) * W;
      const y = (hash(i * 7.7) * H * 1.2 + a * 0.05) % H;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * (0.8 + hash(i) * 2) + i));
      ink.circle(x, y, 1 + hash(i * 1.3) * 1.6, ink.fill('#FFFFFF', tw * sa));
    }
  }

  const sx = W * th.sun.x;
  const sy = th.sun.y + a * 0.08;
  ink.circle(sx, sy, th.sun.r * 3, ink.glow(th.sun.glow, 40, 0.45));
  ink.circle(sx, sy, th.sun.r * 1.5, ink.glow(th.sun.glow, 16, 0.6));
  ink.circle(sx, sy, th.sun.r, ink.fill(th.sun.color));
  if (th.sun.moon) {
    ink.circle(sx - 8, sy - 5, 6, ink.fill('#E4E2D0'));
    ink.circle(sx + 8, sy + 8, 4, ink.fill('#E4E2D0'));
  }

  // Far scenery sinks slowly as the camera rises.
  const farY = 470 + a * 0.25;
  if (farY < H + 40) {
    if (th.id === 'village') hills(ink, W, farY, th.far, th.farDark);
    else if (th.id === 'city') skyline(ink, W, farY, th.far, th.farDark, time);
    else islands(ink, W, farY, th.far, th.farDark, time);
  }

  // Floating islands keep drifting by in the cloud castle sky.
  if (th.id === 'castle') {
    for (let i = 0; i < 6; i++) {
      const y0 = 160 - i * 330 + a * 0.5;
      if (y0 < -80 || y0 > H + 80) continue;
      const x = ((hash(i * 4.3) * (W + 160) + time * 8 * (i % 2 ? 1 : -1)) % (W + 160) + W + 160) % (W + 160) - 80;
      island(ink, x, y0, 0.6 + hash(i) * 0.5, th);
    }
  }

  // A band of clouds the tower climbs through.
  for (let i = 0; i < 14; i++) {
    const y0 = 230 - i * 210 + a * 0.6;
    if (y0 < -60 || y0 > H + 60) continue;
    const s = 0.6 + hash(i * 2.7) * 0.8;
    const x = ((hash(i * 9.1) * (W + 200) + time * (6 + hash(i) * 10)) % (W + 200)) - 100;
    cloud(ink, x, y0, s, th.cloud, th.id === 'city' ? 0.7 : 0.9);
  }

  // Birds flap by in the middle heights (not on the night castle).
  if (th.id !== 'castle') {
    for (let i = 0; i < 6; i++) {
      const y0 = 140 - i * 360 + a * 0.8;
      if (y0 < -40 || y0 > H) continue;
      const dir = i % 2 ? 1 : -1;
      const x = ((hash(i * 5.3) * (W + 100) + time * 40 * dir) % (W + 100) + W + 100) % (W + 100) - 50;
      for (let b = 0; b < 3; b++) bird(ink, x + b * 22 * -dir, y0 + (b % 2) * 10, time * 8 + b, th.id === 'city' ? '#3E3170' : '#2B4A6F');
    }
  }
}

function hills(ink: Ink, W: number, y: number, color: string, dark: string) {
  const p = ink.path();
  p.moveTo(0, H + 60);
  for (let x = 0; x <= W + 20; x += 20) p.lineTo(x, y - 60 * (0.6 * noise(x / 150) + 0.4 * noise(x / 60 + 9)));
  p.lineTo(W + 20, H + 60);
  p.close();
  ink.draw(p, ink.fill(color));
  const p2 = ink.path();
  p2.moveTo(0, H + 60);
  for (let x = 0; x <= W + 20; x += 20) p2.lineTo(x, y + 40 - 40 * noise(x / 90 + 30));
  p2.lineTo(W + 20, H + 60);
  p2.close();
  ink.draw(p2, ink.fill(dark));
}

function skyline(ink: Ink, W: number, y: number, color: string, dark: string, time: number) {
  for (let i = 0; i * 34 < W + 40; i++) {
    const h = 60 + hash(i * 3.3) * 120;
    const x = i * 34 - 10;
    ink.rect(x, y - h + 40, 30, h + 200, ink.fill(i % 2 ? color : dark));
    for (let k = 0; k < 6; k++)
      if (hash(i * 11 + k) > 0.55) ink.rect(x + 6 + (k % 2) * 12, y - h + 52 + Math.floor(k / 2) * 18, 6, 8, ink.fill('#FFD98A', 0.6 + 0.3 * Math.sin(time + i + k)));
  }
}

function islands(ink: Ink, W: number, y: number, color: string, dark: string, time: number) {
  for (let i = 0; i < 4; i++) {
    const x = (i + 0.5) * (W / 4) + Math.sin(time * 0.5 + i) * 6;
    const yy = y + (i % 2) * 30;
    ink.oval(x, yy, 40, 14, ink.fill(color));
    ink.poly([x - 36, yy, x + 36, yy, x, yy + 40], ink.fill(dark));
  }
}

function island(ink: Ink, x: number, y: number, s: number, th: StackTheme) {
  ink.poly([x - 50 * s, y, x + 50 * s, y, x + 10 * s, y + 46 * s, x - 14 * s, y + 38 * s], ink.fill(th.farDark));
  ink.oval(x, y, 54 * s, 12 * s, ink.fill('#9FE3B8'));
  ink.oval(x - 8 * s, y - 2 * s, 30 * s, 6 * s, ink.fill('#C6F2D3'));
  ink.rect(x + 14 * s, y - 30 * s, 4 * s, 28 * s, ink.fill('#8A5A33'));
  ink.circle(x + 16 * s, y - 34 * s, 12 * s, ink.fill('#5DBB8A'));
}

function cloud(ink: Ink, x: number, y: number, s: number, color: string, alpha: number) {
  const f = ink.fill(color, alpha);
  ink.circle(x - 30 * s, y + 6 * s, 20 * s, f);
  ink.circle(x, y - 6 * s, 28 * s, f);
  ink.circle(x + 30 * s, y + 4 * s, 22 * s, f);
  ink.rrect(x - 48 * s, y + 2 * s, 100 * s, 22 * s, 11 * s, f);
}

function bird(ink: Ink, x: number, y: number, t: number, color: string) {
  const f = Math.sin(t) * 6;
  const p = ink.path();
  p.moveTo(x - 9, y - f);
  p.quadTo(x - 4, y - 4, x, y);
  p.quadTo(x + 4, y - 4, x + 9, y - f);
  ink.draw(p, ink.stroke(color, 2.4));
}

// ---------- the ground around the tower base (world space) ----------

export function drawGround(ink: Ink, th: StackTheme, W: number, base: Floor, time: number) {
  const y = BASE_Y + FLOOR_H;
  if (th.id === 'castle') {
    // A cloud island holds the castle.
    for (let i = 0; i < 9; i++) ink.circle(W * (i / 8), y + 40 + hash(i) * 30, 50 + hash(i * 2) * 20, ink.fill(i % 2 ? '#FFFFFF' : '#EDE8FF'));
    ink.rect(0, y + 60, W, 400, ink.fill('#EDE8FF'));
  } else {
    ink.rect(0, y, W, 400, ink.linear(`stack-ground-${th.id}`, 0, BASE_Y, 0, BASE_Y + 300, [th.ground, th.groundDark]));
    ink.rect(0, y - 4, W, 10, ink.fill(shade(th.ground, 0.2)));
  }
  // Little things on both sides of the tower.
  const left = base.x - base.w / 2 - 20;
  const right = base.x + base.w / 2 + 20;
  for (let i = 0; i < 4; i++) {
    const sideX = i < 2 ? left - 30 - i * 56 : right + 30 + (i - 2) * 56;
    if (sideX < -40 || sideX > W + 40) continue;
    if (th.id === 'village') {
      if (i % 2 === 0) house(ink, sideX, y, hash(i) > 0.5 ? '#FF8A65' : '#FFD166');
      else tree(ink, sideX, y, time);
    } else if (th.id === 'city') {
      ink.rect(sideX - 3, y - 70, 6, 70, ink.fill('#4A4D63'));
      ink.circle(sideX, y - 72, 9, ink.glow('#FFE7A0', 8, 0.9));
      ink.circle(sideX, y - 72, 5, ink.fill('#FFF6D6'));
    } else {
      ink.rect(sideX - 2, y - 50, 4, 50, ink.fill('#C9B8FF'));
      ink.poly([sideX + 2, y - 50, sideX + 24, y - 43 + Math.sin(time * 4 + i) * 3, sideX + 2, y - 36], ink.fill(i % 2 ? '#FF8FC7' : '#7FDBFF'));
    }
  }
}

function house(ink: Ink, x: number, y: number, roof: string) {
  ink.rect(x - 22, y - 34, 44, 34, ink.fill('#FFF3DC'));
  ink.poly([x - 28, y - 32, x, y - 58, x + 28, y - 32], ink.fill(roof));
  ink.rect(x - 6, y - 18, 12, 18, ink.fill('#B5763F'));
  ink.rect(x + 9, y - 28, 9, 9, ink.fill('#8FD6FF'));
}

function tree(ink: Ink, x: number, y: number, time: number) {
  ink.rect(x - 4, y - 30, 8, 30, ink.fill('#8A5A33'));
  const sway = Math.sin(time * 1.5 + x) * 1.5;
  ink.circle(x + sway, y - 42, 20, ink.fill('#3FA155'));
  ink.circle(x - 6 + sway, y - 50, 9, ink.fill('#6FD36A', 0.8));
}

// ---------- floors ----------

const CASTLE = ['#FFC6D9', '#C9B8FF', '#B8F0D8', '#FFE3B0'];

/** One floor of the tower in the world's style; (x, y) = center top. */
export function drawFloor(ink: Ink, th: StackTheme, x: number, y: number, w: number, kind: number, opts: { squash?: number; star?: boolean; glow?: number; time: number }) {
  const sq = opts.squash ?? 0;
  const h = FLOOR_H * (1 - sq * 0.18);
  const top = y + (FLOOR_H - h);
  const { c } = ink;
  if (kind === -1) {
    drawBase(ink, th, x, y, w);
    return;
  }
  const ws = w * (1 + sq * 0.06);
  const lx = x - ws / 2;
  if (opts.glow) ink.rrect(lx - 6, top - 6, ws + 12, h + 12, 10, ink.glow('#FFE45C', 12, opts.glow * 0.8));

  if (th.id === 'village') {
    const wood = kind % 2 === 1;
    ink.rrect(lx, top, ws, h, 4, ink.fill(wood ? '#C98B4F' : '#D9614C'));
    if (wood) {
      for (let i = 1; i < 3; i++) c.drawLine(lx + 3, top + (i * h) / 3, lx + ws - 3, top + (i * h) / 3, ink.stroke('#A8703A', 1.5));
    } else {
      for (let r = 0; r < 3; r++)
        for (let k = (r % 2) * 9; k < ws; k += 18) c.drawLine(lx + k, top + r * (h / 3), lx + k, top + (r + 1) * (h / 3), ink.stroke('#B84A38', 1.4));
      for (let r = 1; r < 3; r++) c.drawLine(lx, top + (r * h) / 3, lx + ws, top + (r * h) / 3, ink.stroke('#B84A38', 1.4));
    }
    windows(ink, lx, top, ws, h, (wx, wy) => {
      ink.rrect(wx - 1.5, wy - 1.5, 17, 19, 3, ink.fill('#FFF3DC'));
      ink.rect(wx, wy, 14, 16, ink.fill('#FFE7A0'));
      c.drawLine(wx + 7, wy, wx + 7, wy + 16, ink.stroke('#FFF3DC', 2));
      c.drawLine(wx, wy + 8, wx + 14, wy + 8, ink.stroke('#FFF3DC', 2));
      if (!wood) {
        ink.rrect(wx - 3, wy + 18, 20, 6, 2, ink.fill('#3FA155'));
        ink.circle(wx + 2, wy + 17, 2.5, ink.fill('#FF8FC7'));
        ink.circle(wx + 8, wy + 16, 2.5, ink.fill('#FFE45C'));
        ink.circle(wx + 13, wy + 17, 2.5, ink.fill('#FF5A6E'));
      }
    });
  } else if (th.id === 'city') {
    c.save();
    c.translate(0, top);
    ink.rrect(lx, 0, ws, h, 3, ink.linear('stack-glass', 0, 0, 0, FLOOR_H, ['#6FD6FF', '#2E8BC0']));
    c.restore();
    for (let k = 16; k < ws - 4; k += 16) {
      const lit = hash(kind * 13.7 + k) > 0.5;
      ink.rect(lx + k - 12, top + 9, 10, h - 16, ink.fill(lit ? '#FFE08A' : '#1F5F8C', lit ? 0.9 : 0.5));
      c.drawLine(lx + k, top + 4, lx + k, top + h - 3, ink.stroke('#D7E6F2', 1.6));
    }
    ink.rect(lx, top, ws, 5, ink.fill('#C3CCD9'));
    ink.rect(lx, top + h - 4, ws, 4, ink.fill('#8C96A8'));
    // A shine sweeping across the glass.
    const sh = ((opts.time * 0.5 + kind * 0.37) % 2) * ws * 1.5 - ws * 0.25;
    if (sh > 0 && sh < ws - 8) ink.poly([lx + sh, top + 5, lx + sh + 10, top + 5, lx + sh + 2, top + h - 4, lx + sh - 8, top + h - 4], ink.fill('#FFFFFF', 0.35));
  } else {
    const col = CASTLE[kind % CASTLE.length];
    ink.rrect(lx, top, ws, h, 5, ink.fill(col));
    const dark = shade(col, -0.12);
    for (let r = 0; r < 2; r++)
      for (let k = (r % 2) * 13; k < ws - 4; k += 26) ink.rrect(lx + k + 2, top + 3 + r * (h / 2), 22, h / 2 - 5, 4, ink.stroke(dark, 1.4));
    windows(ink, lx, top, ws, h, (wx, wy) => {
      ink.rrect(wx, wy - 2, 14, 20, 7, ink.fill('#5B3FA8'));
      ink.rrect(wx + 2, wy, 10, 16, 5, ink.fill('#FFD98A', 0.6 + 0.3 * Math.sin(opts.time * 2 + wx)));
    });
  }
  // Light from the top-left, shade on the right side.
  ink.rect(lx + ws - 10, top + 2, 8, h - 4, ink.fill('#000000', 0.12));
  ink.rect(lx + 3, top + 1, ws - 6, 2.5, ink.fill('#FFFFFF', 0.35));
  ink.rect(lx, top + h - 2, ws, 2, ink.fill('#000000', 0.18));

  if (opts.star) drawStar(ink, x, top + h / 2, opts.time + kind, 13);
}

/** Evenly spaced windows across a floor. */
function windows(ink: Ink, lx: number, top: number, w: number, h: number, draw: (x: number, y: number) => void) {
  const n = Math.max(1, Math.floor((w - 12) / 42));
  const gap = w / n;
  for (let i = 0; i < n; i++) draw(lx + gap * i + gap / 2 - 7, top + (h - 16) / 2 - 3);
}

function drawBase(ink: Ink, th: StackTheme, x: number, y: number, w: number) {
  const l = x - w / 2;
  if (th.id === 'village') {
    ink.rrect(l, y, w, FLOOR_H + 10, 6, ink.fill('#9AA1B8'));
    for (let k = 0; k < w; k += 26) ink.rrect(l + k + 2, y + 4, 22, 18, 4, ink.fill('#B4BACB'));
    for (let k = 13; k < w - 10; k += 26) ink.rrect(l + k + 2, y + 25, 22, 18, 4, ink.fill('#B4BACB'));
    ink.rect(l, y - 4, w, 6, ink.fill('#6FD36A'));
  } else if (th.id === 'city') {
    ink.rrect(l, y, w, FLOOR_H + 10, 4, ink.fill('#B8BDCF'));
    ink.rect(l, y, w, 6, ink.fill('#E8ECF5'));
    for (let k = 10; k < w; k += 30) ink.rect(l + k, y + 14, 4, FLOOR_H - 6, ink.fill('#8C93A8'));
  } else {
    ink.rrect(l, y, w, FLOOR_H + 10, 10, ink.fill('#F4F1FF'));
    for (let k = 0; k < w; k += 30) ink.circle(l + k + 15, y + FLOOR_H + 8, 16, ink.fill('#FFFFFF'));
    ink.rect(l, y, w, 5, ink.fill('#FFFFFF'));
  }
}

/** A roof, an antenna or battlements crowning the finished tower. */
export function drawCrown(ink: Ink, th: StackTheme, f: Floor, time: number) {
  const { x, y, w } = f;
  if (th.id === 'village') {
    ink.poly([x - w / 2 - 8, y + 2, x, y - 46, x + w / 2 + 8, y + 2], ink.fill('#E8504A'));
    ink.poly([x - w / 2 - 8, y + 2, x, y - 46, x - w / 4, y + 2], ink.fill('#FF7A6E'));
    ink.rect(x + w / 4, y - 34, 10, 22, ink.fill('#9A6A40'));
  } else if (th.id === 'city') {
    ink.rect(x - 2, y - 60, 4, 60, ink.fill('#C3CCD9'));
    const blink = Math.sin(time * 6) > 0;
    ink.circle(x, y - 62, 6, ink.glow('#FF5A6E', 8, blink ? 1 : 0.3));
    ink.circle(x, y - 62, 3.5, ink.fill('#FF5A6E'));
  } else {
    for (let k = 0; k < 5; k++) ink.rect(x - w / 2 + (k * (w - 14)) / 4, y - 14, 14, 14, ink.fill(CASTLE[k % 4]));
    ink.rect(x - 2, y - 64, 4, 50, ink.fill('#FFFFFF'));
    ink.poly([x + 2, y - 64, x + 34, y - 55 + Math.sin(time * 5) * 4, x + 2, y - 46], ink.fill('#FF8FC7'));
  }
}

// ---------- the tower, the falling block and the creature ----------

export function drawTower(ink: Ink, th: StackTheme, sim: StackSim) {
  const n = sim.floors.length;
  for (let i = 0; i < n; i++) {
    const f = sim.floors[i];
    if (f.y - sim.camY > H + 60 || f.y - sim.camY < -80) continue;
    // A bad drop makes the top of the tower sway a little.
    const sway = sim.wobble * Math.sin(sim.time * 14) * 6 * (i / Math.max(1, n - 1));
    drawFloor(ink, th, f.x + sway, f.y, f.w, f.kind, { squash: f.squash, star: f.star, glow: f.glow, time: sim.time });
  }
  if (sim.state === 'won' && sim.endTime > 0.2) drawCrown(ink, th, sim.top, sim.time);
}

export function drawGoal(ink: Ink, sim: StackSim) {
  const y = sim.goalY;
  if (sim.placed >= sim.level.goal) return;
  for (let x = 0; x < sim.w; x += 22) ink.rect(x, y - 1.5, 12, 3, ink.fill('#FFFFFF', 0.75));
  ink.rect(sim.w - 30, y - 34, 3, 34, ink.fill('#FFFFFF'));
  ink.poly([sim.w - 27, y - 34, sim.w - 8, y - 28 + Math.sin(sim.time * 5) * 2, sim.w - 27, y - 22], ink.fill('#FF5A6E'));
}

export function drawMover(ink: Ink, th: StackTheme, sim: StackSim) {
  const m = sim.mover;
  if (!m) return;
  const { c } = ink;
  if (m.mode === 'crane') {
    const hookY = m.y - ROPE * 0.95;
    // The crane arm across the top, with a trolley.
    ink.rect(0, hookY - 16, sim.w, 10, ink.fill('#FFC93C'));
    for (let x = 0; x < sim.w; x += 18) c.drawLine(x, hookY - 16, x + 9, hookY - 6, ink.stroke('#E0A21F', 2));
    ink.rrect(m.trolley - 16, hookY - 22, 32, 18, 4, ink.fill('#4A4D63'));
    if (!m.falling) {
      c.drawLine(m.trolley, hookY - 6, m.x, m.y - 4, ink.stroke('#4A4D63', 2.5));
      ink.circle(m.x, m.y - 4, 5, ink.stroke('#4A4D63', 3));
    }
  } else if (!m.falling) {
    // Guide lines show where the block will land.
    const ty = sim.top.y;
    for (const ex of [m.x - m.w / 2, m.x + m.w / 2]) for (let y = m.y + FLOOR_H + 6; y < ty - 4; y += 14) ink.rect(ex - 1, y, 2, 7, ink.fill('#FFFFFF', 0.4));
  }
  c.save();
  c.translate(m.x, m.y + FLOOR_H / 2);
  c.rotate(m.rot, 0, 0);
  c.translate(-m.x, -(m.y + FLOOR_H / 2));
  drawFloor(ink, th, m.x, m.y, m.w, m.kind, { star: m.star, time: sim.time });
  c.restore();
}

export function drawDebris(ink: Ink, th: StackTheme, sim: StackSim) {
  const { c } = ink;
  for (const d of sim.debris) {
    c.save();
    c.translate(d.x, d.y + FLOOR_H / 2);
    c.rotate(d.rot, 0, 0);
    drawFloor(ink, th, 0, -FLOOR_H / 2, d.w, d.kind, { time: sim.time });
    c.restore();
  }
}

export function drawHero(ink: Ink, sim: StackSim, img: SkImage | null) {
  const h = sim.hero;
  const hh = creatureH(HERO_W);
  if (h.hop < 0) drawShadow(ink, h.x, h.y + 1, 20, 0.22);
  if (sim.hurt > 0 && Math.floor(sim.hurt * 12) % 2 === 0) return;
  const cheer = Math.sin(h.cheer * Math.PI * 3) * h.cheer;
  const rot = Math.sin(sim.time * 18) * 12 * h.wob + (h.hop >= 0 ? Math.sin(h.hop * Math.PI) * -10 : 0);
  drawCreature(ink, img, {
    x: h.x,
    y: h.y - hh * 0.42 - Math.abs(cheer) * 14,
    w: HERO_W,
    sx: 1 + cheer * 0.12,
    sy: 1 - cheer * 0.1,
    rot,
  });
  if (h.cheer > 0.4) {
    for (let i = 0; i < 3; i++) {
      const a = sim.time * 5 + (i * Math.PI * 2) / 3;
      ink.star(h.x + Math.cos(a) * 40, h.y - hh * 0.5 + Math.sin(a) * 26, 5, ink.fill('#FFE45C', h.cheer), 4, 0.35);
    }
  }
}

/** Wind streaks blowing across the screen (screen space). */
export function drawWind(ink: Ink, sim: StackSim) {
  if (!sim.wind || sim.state !== 'run') return;
  const dir = Math.sign(sim.wind);
  const a = Math.min(1, Math.abs(sim.wind) / 90);
  for (let i = 0; i < 8; i++) {
    const y = 120 + hash(i * 3.7) * 460;
    const len = 40 + hash(i) * 50;
    const span = sim.w + 200;
    const p = ((sim.time * 380 * (0.7 + hash(i * 2) * 0.6) + hash(i * 5.5) * span) % span) - 100;
    const x = dir > 0 ? p : sim.w - p;
    ink.c.drawLine(x, y, x - dir * len, y, ink.stroke('#FFFFFF', 2.5, 0.35 * a));
  }
  for (let i = 0; i < 4; i++) {
    const span = sim.w + 100;
    const p = ((sim.time * 160 + hash(i * 8.1) * span) % span) - 50;
    const x = dir > 0 ? p : sim.w - p;
    const y = 200 + hash(i * 6.6) * 300 + Math.sin(sim.time * 3 + i) * 20;
    ink.c.save();
    ink.c.translate(x, y);
    ink.c.rotate(sim.time * 200 + i * 60, 0, 0);
    ink.oval(0, 0, 6, 3, ink.fill(i % 2 ? '#7BD389' : '#FFB86B', 0.8));
    ink.c.restore();
  }
}

/** A wind arrow for the HUD. */
export function drawWindArrow(ink: Ink, W: number, wind: number) {
  if (!wind) return;
  const dir = Math.sign(wind);
  const x = W - 46;
  const y = 66;
  ink.rrect(x - 26, y - 14, 52, 28, 14, ink.fill('#2B1D52', 0.35));
  const len = 10 + Math.min(1, Math.abs(wind) / 90) * 10;
  ink.c.drawLine(x - dir * len, y, x + dir * len, y, ink.stroke('#FFFFFF', 4));
  ink.poly([x + dir * (len + 8), y, x + dir * len, y - 7, x + dir * len, y + 7], ink.fill('#FFFFFF'));
}

