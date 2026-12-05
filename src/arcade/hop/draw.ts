import type { SkImage } from '@shopify/react-native-skia';

import { drawCreature, drawHearts, drawHint, drawPower, drawProgress, drawCorner, drawShieldBubble, drawStar, drawStarCount, drawTitle, hash } from '../skia/hud';
import { rgba, shade, type Ink } from '../skia/ink';
import { H, type HopThing, type Plat, type Wind } from './course';
import { HERO_W, MAX_HEARTS, type HopSim } from './sim';
import type { HopWorld } from './worlds';

// ---------- background: drawn in screen units, layers drift slower than the climb ----------

/** Visible world tiles of a parallax layer: calls fn(k, screenY) for every tile on screen. */
function layer(camY: number, f: number, period: number, fn: (k: number, sy: number) => void) {
  const off = camY * f;
  for (let k = Math.floor((off - 160) / period); k <= Math.floor((off + H + 160) / period); k++) fn(k, k * period - off);
}

export function drawHopBackground(ink: Ink, w: HopWorld, W: number, camY: number, time: number, progress: number) {
  ink.rect(0, 0, W, H, ink.linear(`hop-sky-${w.id}`, 0, 0, 0, H, w.sky, [0, 0.55, 1]));
  // The higher the climb, the deeper the sky.
  if (progress > 0) ink.rect(0, 0, W, H, ink.linear(`hop-high-${w.id}`, 0, 0, 0, H, [rgba(w.high, 0.75), rgba(w.high, 0)], [0, 1], Math.min(1, progress) * 0.7));

  if (w.id === 'space') drawSpace(ink, W, camY, time);
  else drawDaySky(ink, w, W, camY, time);
}

function softCloud(ink: Ink, x: number, y: number, s: number, color: string, alpha: number) {
  const f = ink.fill(color, alpha);
  ink.circle(x - 34 * s, y + 6 * s, 22 * s, f);
  ink.circle(x, y - 8 * s, 32 * s, f);
  ink.circle(x + 34 * s, y + 4 * s, 24 * s, f);
  ink.rrect(x - 56 * s, y + 2 * s, 112 * s, 24 * s, 12 * s, f);
}

function drawDaySky(ink: Ink, w: HopWorld, W: number, camY: number, time: number) {
  const sunset = w.id === 'sunset';
  // Sun: high and small by day, big and low at sunset; it sinks slowly as the creature climbs.
  const sx = sunset ? W * 0.28 : W * 0.8;
  const sy = (sunset ? 470 : 110) - camY * 0.03;
  const sr = sunset ? 70 : 44;
  ink.circle(sx, sy, sr * 3, ink.glow(sunset ? '#FFB36B' : '#FFF3A8', 40, 0.45));
  ink.circle(sx, sy, sr * 1.5, ink.glow(sunset ? '#FFD27A' : '#FFF3A8', 16, 0.6));
  ink.circle(sx, sy, sr, ink.fill(sunset ? '#FFF0B0' : '#FFE45C'));

  // Mountains far below, only near the start.
  const base = 620 - camY * 0.25;
  if (base < H + 200) {
    const p = ink.path();
    p.moveTo(0, H + 10);
    for (let x = 0; x <= W + 20; x += 20) p.lineTo(x, base - 120 * (0.5 + 0.5 * Math.sin(x / 70) * Math.cos(x / 130)));
    p.lineTo(W + 20, H + 10);
    p.close();
    ink.draw(p, ink.fill(sunset ? '#B0587A' : '#8DB7E8', 0.85));
  }

  // Far clouds.
  layer(camY, 0.3, 230, (k, y) => {
    if (hash(k * 1.3) < 0.3) return;
    const x = hash(k * 4.7) * W + Math.sin(time * 0.2 + k) * 10;
    softCloud(ink, x, y, 0.6 + hash(k * 2.1) * 0.6, sunset ? '#FFE1D6' : '#FFFFFF', sunset ? 0.55 : 0.7);
  });

  if (sunset) {
    // Hot air balloons and kites drift by in the distance.
    layer(camY, 0.45, 520, (k, y) => {
      if (hash(k * 3.3) < 0.4) return;
      const x = 40 + hash(k * 6.1) * (W - 80) + Math.sin(time * 0.5 + k) * 14;
      const cols = ['#FF5A6E', '#FFC93C', '#3DDC97', '#4CC9F0', '#B57BFF'];
      const c1 = cols[Math.abs(k) % cols.length];
      const c2 = cols[(Math.abs(k) + 2) % cols.length];
      ink.circle(x, y, 26, ink.fill(c1));
      ink.c.save();
      ink.c.clipRRect({ rect: { x: x - 26, y: y - 26, width: 52, height: 52 }, rx: 26, ry: 26 }, 1, true);
      ink.rect(x - 8, y - 30, 16, 60, ink.fill(c2));
      ink.c.restore();
      ink.oval(x - 9, y - 10, 6, 9, ink.fill('#FFFFFF', 0.35));
      ink.c.drawLine(x - 12, y + 22, x - 6, y + 40, ink.stroke('#6B4A3A', 1.5));
      ink.c.drawLine(x + 12, y + 22, x + 6, y + 40, ink.stroke('#6B4A3A', 1.5));
      ink.rrect(x - 8, y + 38, 16, 11, 3, ink.fill('#9A6A40'));
    });
    layer(camY, 0.6, 610, (k, y) => {
      if (hash(k * 8.8) < 0.5) return;
      const x = 30 + hash(k * 2.9) * (W - 60);
      const sway = Math.sin(time * 1.4 + k) * 6;
      ink.poly([x + sway, y - 24, x + 16 + sway, y, x + sway, y + 26, x - 16 + sway, y], ink.fill(Math.abs(k) % 2 ? '#FF8FC7' : '#FFE45C'));
      ink.c.drawLine(x + sway, y - 24, x + sway, y + 26, ink.stroke('#FFFFFF', 1.5, 0.7));
      const tail = ink.path();
      tail.moveTo(x + sway, y + 26);
      for (let i = 1; i <= 6; i++) tail.lineTo(x + sway + Math.sin(time * 4 + i + k) * 8, y + 26 + i * 12);
      ink.draw(tail, ink.stroke('#FFFFFF', 2, 0.8));
    });
  } else {
    // Little bird flocks.
    layer(camY, 0.55, 480, (k, y) => {
      if (hash(k * 5.5) < 0.5) return;
      const x = ((hash(k) * W + time * 30) % (W + 80)) - 40;
      for (let i = 0; i < 3; i++) {
        const bx = x + i * 18;
        const by = y + (i % 2) * 10;
        const flap = Math.sin(time * 8 + i) * 4;
        const p = ink.path();
        p.moveTo(bx - 7, by - flap);
        p.quadTo(bx - 3, by - 4, bx, by);
        p.quadTo(bx + 3, by - 4, bx + 7, by - flap);
        ink.draw(p, ink.stroke('#4A5A8A', 2, 0.5));
      }
    });
  }
}

function drawSpace(ink: Ink, W: number, camY: number, time: number) {
  // Stars in two depths.
  layer(camY, 0.08, 180, (k, y) => {
    for (let i = 0; i < 9; i++) {
      const x = hash(k * 13 + i) * W;
      const yy = y + hash(k * 7 + i * 3) * 180;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * (0.8 + hash(i + k)) + i));
      ink.circle(x, yy, 0.8 + hash(k + i * 2) * 1.6, ink.fill('#FFFFFF', tw));
    }
  });
  // Soft nebula glows.
  layer(camY, 0.15, 700, (k, y) => {
    const x = hash(k * 2.2) * W;
    ink.circle(x, y + 200, 140, ink.glow(Math.abs(k) % 2 ? '#B57BFF' : '#4CC9F0', 60, 0.25));
  });
  // A ringed planet and a moon now and then.
  layer(camY, 0.22, 900, (k, y) => {
    if (hash(k * 9.1) < 0.35) return;
    const x = 50 + hash(k * 3.9) * (W - 100);
    const yy = y + 300;
    const col = ['#FF9F43', '#3DDC97', '#FF8FC7', '#4CC9F0'][Math.abs(k) % 4];
    ink.circle(x, yy, 46, ink.glow(col, 20, 0.4));
    ink.circle(x, yy, 38, ink.fill(col));
    ink.circle(x + 10, yy + 8, 30, ink.fill(shade(col, -0.25), 0.6));
    ink.circle(x - 12, yy - 12, 10, ink.fill('#FFFFFF', 0.25));
    ink.oval(x, yy, 66, 14, ink.stroke('#FFFFFF', 3, 0.6));
  });
  // The earth far below at the start.
  const ey = 980 - camY * 0.3;
  if (ey < H + 400) {
    ink.circle(W / 2, ey, 360, ink.glow('#4CC9F0', 30, 0.5));
    ink.circle(W / 2, ey, 340, ink.fill('#2E86DE'));
    ink.circle(W / 2 - 90, ey - 260, 60, ink.fill('#3DDC97', 0.9));
    ink.circle(W / 2 + 110, ey - 230, 45, ink.fill('#3DDC97', 0.9));
    ink.circle(W / 2, ey, 340, ink.stroke('#BFF1FF', 4, 0.6));
  }
}

// ---------- the course, drawn in world units (the caller translates by -camY) ----------

export function drawWinds(ink: Ink, winds: Wind[], W: number, camY: number, time: number) {
  for (const wd of winds) {
    if (wd.y1 > camY + H + 40 || wd.y0 < camY - 40) continue;
    ink.rect(0, wd.y1, W, wd.y0 - wd.y1, ink.fill('#FFFFFF', 0.06));
    for (let i = 0; i < 10; i++) {
      const y = wd.y1 + hash(i * 3.3) * (wd.y0 - wd.y1);
      const len = 40 + hash(i) * 60;
      const span = W + len + 40;
      let x = (hash(i * 7.1) * span + time * 260) % span;
      if (wd.dir < 0) x = span - x;
      x -= len;
      ink.c.drawLine(x, y, x + len, y, ink.stroke('#FFFFFF', 3, 0.45));
    }
    // Arrows show which way it blows.
    for (let i = 0; i < 3; i++) {
      const y = wd.y1 + ((i + 0.5) * (wd.y0 - wd.y1)) / 3;
      const x = W / 2 + wd.dir * ((time * 60 + i * 40) % 80 - 40);
      ink.poly([x + wd.dir * 14, y, x - wd.dir * 6, y - 10, x - wd.dir * 6, y + 10], ink.fill('#FFFFFF', 0.5));
    }
  }
}

export function drawPlats(ink: Ink, sim: HopSim) {
  const w = sim.world;
  for (const p of sim.course.plats) {
    if (p.y < sim.camY - 60 || p.y > sim.camY + H + 60) continue;
    let alpha = 1;
    if (p.broken > 0) {
      alpha = 1 - p.broken * 3;
      if (alpha <= 0) continue;
    }
    if (p.rescue !== undefined) {
      if (p.rescue <= 0) continue;
      alpha = Math.min(1, p.rescue);
    }
    const x = sim.platX(p);
    if (w.platform === 'rock') drawRock(ink, p, x, alpha, sim.time);
    else drawCloud(ink, w, p, x, alpha, sim.time);
    if (p.kind === 'spring') drawSpring(ink, w.springColor, x, p.y - 6, p.squash);
  }
}

function drawCloud(ink: Ink, w: HopWorld, p: Plat, x: number, alpha: number, time: number) {
  const sq = 1 - p.squash * 0.18;
  const hw = p.w / 2;
  const top = p.y;
  const grey = p.kind === 'break';
  const col = grey ? '#C9CFDC' : p.rescue !== undefined ? '#DDF3FF' : w.cloud.top;
  const shadeCol = grey ? '#9AA3B8' : w.cloud.shade;
  ink.c.save();
  ink.c.translate(x, top);
  ink.c.scale(1 + p.squash * 0.08, sq);
  ink.oval(0, 24, hw * 0.9, 8, ink.glow('#000000', 6, 0.12 * alpha));
  // Underside shade, then the fluffy top.
  ink.rrect(-hw, 2, p.w, 20, 10, ink.fill(shadeCol, alpha));
  const f = ink.fill(col, alpha);
  ink.rrect(-hw, -4, p.w, 18, 9, f);
  const bumps = Math.max(3, Math.round(p.w / 34));
  for (let i = 0; i < bumps; i++) {
    const bx = -hw + 14 + (i * (p.w - 28)) / (bumps - 1);
    const r = 12 + hash(i + p.phase * 10) * 7;
    ink.circle(bx, -2 - r * 0.35, r, f);
  }
  ink.oval(-hw * 0.35, -12, hw * 0.3, 4, ink.fill('#FFFFFF', 0.7 * alpha));
  if (grey) {
    ink.c.drawLine(-8, -6, 2, 6, ink.stroke('#6E7690', 2, alpha));
    ink.c.drawLine(2, 6, -4, 14, ink.stroke('#6E7690', 2, alpha));
    ink.c.drawLine(14, -4, 20, 8, ink.stroke('#6E7690', 2, alpha));
  }
  if (p.kind === 'move') {
    // Little wings: this cloud travels.
    const flap = Math.sin(time * 10) * 4;
    ink.oval(-hw - 8, -4 - flap, 10, 5, ink.fill('#FFFFFF', 0.9 * alpha));
    ink.oval(hw + 8, -4 - flap, 10, 5, ink.fill('#FFFFFF', 0.9 * alpha));
    ink.oval(-hw - 8, -4 - flap, 10, 5, ink.stroke(w.cloud.rim, 1.5, alpha));
    ink.oval(hw + 8, -4 - flap, 10, 5, ink.stroke(w.cloud.rim, 1.5, alpha));
  }
  ink.c.restore();
}

function drawRock(ink: Ink, p: Plat, x: number, alpha: number, time: number) {
  const hw = p.w / 2;
  const sq = 1 - p.squash * 0.12;
  const crystal = p.kind === 'break';
  ink.c.save();
  ink.c.translate(x, p.y);
  ink.c.scale(1, sq);
  ink.oval(0, 6, hw + 10, 12, ink.glow(crystal ? '#7FDBFF' : '#B57BFF', 12, 0.35 * alpha));
  const body = ink.path();
  body.moveTo(-hw, 0);
  body.lineTo(hw, 0);
  body.lineTo(hw * 0.75, 16);
  body.lineTo(hw * 0.3, 30);
  body.lineTo(-hw * 0.2, 34);
  body.lineTo(-hw * 0.7, 18);
  body.close();
  ink.draw(body, ink.fill(crystal ? '#5FB8E8' : '#6A58B0', alpha));
  ink.rrect(-hw, -8, p.w, 14, 7, ink.fill(crystal ? '#A8ECFF' : '#9C8AE0', alpha));
  ink.rrect(-hw + 6, -6, p.w - 12, 3, 1.5, ink.fill('#FFFFFF', 0.4 * alpha));
  if (crystal) {
    for (let i = 0; i < 3; i++) ink.poly([-hw * 0.5 + i * hw * 0.5, -6, -hw * 0.5 + i * hw * 0.5 + 6, -18, -hw * 0.5 + i * hw * 0.5 + 12, -6], ink.fill('#DDF8FF', alpha));
  } else {
    ink.circle(-hw * 0.4, 10, 5, ink.fill('#4E3F8E', alpha));
    ink.circle(hw * 0.3, 16, 3.5, ink.fill('#4E3F8E', alpha));
  }
  if (p.kind === 'move') {
    // A tiny thruster glow underneath.
    ink.circle(0, 36, 6 + Math.sin(time * 20) * 2, ink.glow('#FFC93C', 6, alpha));
  }
  ink.c.restore();
}

function drawSpring(ink: Ink, color: string, x: number, y: number, squash: number) {
  const k = 1 - squash * 0.35;
  ink.rrect(x - 9, y - 18 * k, 18, 18 * k, 5, ink.fill('#FFF3DC'));
  ink.c.save();
  ink.c.translate(x, y - 16 * k);
  ink.c.scale(1 + squash * 0.25, k);
  const p = ink.path();
  p.moveTo(-30, 0);
  p.cubicTo(-30, -30, 30, -30, 30, 0);
  p.close();
  ink.draw(p, ink.fill(color));
  ink.circle(-12, -10, 5, ink.fill('#FFFFFF'));
  ink.circle(9, -15, 4, ink.fill('#FFFFFF'));
  ink.circle(20, -5, 3, ink.fill('#FFFFFF'));
  ink.c.restore();
}

export function drawHopThings(ink: Ink, sim: HopSim) {
  const t = sim.time;
  for (const it of sim.course.things) {
    if (it.y < sim.camY - 80 || it.y > sim.camY + H + 80) continue;
    switch (it.kind) {
      case 'star':
        if (!it.got) drawStar(ink, it.x, it.y + Math.sin(t * 3 + it.x * 0.02) * 4, t + it.t, 17);
        break;
      case 'power':
        if (!it.got) drawPower(ink, it.art, it.x, it.y + Math.sin(t * 3 + it.x) * 5, t);
        break;
      case 'flyer':
        if (!it.hit) drawFlyer(ink, sim, it);
        break;
    }
  }
}

function drawFlyer(ink: Ink, sim: HopSim, f: Extract<HopThing, { kind: 'flyer' }>) {
  const [x, y] = sim.flyerPos(f);
  const t = sim.time + f.phase;
  const dir = Math.cos(sim.time * f.speed + f.phase) >= 0 ? 1 : -1;
  const flap = Math.sin(t * 22);
  ink.c.save();
  ink.c.translate(x, y);
  ink.c.scale(dir, 1);
  switch (sim.world.flyer) {
    case 'bee':
      ink.oval(-2, -14 - flap * 4, 11, 14, ink.fill('#FFFFFF', 0.75));
      ink.oval(8, -12 - flap * 4, 9, 12, ink.fill('#FFFFFF', 0.6));
      ink.oval(0, 0, 22, 16, ink.fill('#FFC93C'));
      ink.c.save();
      ink.c.clipRRect({ rect: { x: -22, y: -16, width: 44, height: 32 }, rx: 16, ry: 16 }, 1, true);
      ink.rect(-4, -16, 7, 32, ink.fill('#2B2D42'));
      ink.rect(9, -16, 6, 32, ink.fill('#2B2D42'));
      ink.c.restore();
      ink.poly([-21, -2, -30, 0, -21, 3], ink.fill('#2B2D42'));
      ink.circle(12, -4, 5, ink.fill('#FFFFFF'));
      ink.circle(13, -4, 2.6, ink.fill('#2B2D42'));
      break;
    case 'bird':
      ink.poly([-18, -2, 2, -2, -8, -24 * flap], ink.fill('#E85D3F'));
      ink.oval(0, 0, 20, 15, ink.fill('#FF7B54'));
      ink.oval(-3, 5, 12, 8, ink.fill('#FFD4A8'));
      ink.poly([18, -2, 30, 2, 18, 5], ink.fill('#FFC93C'));
      ink.circle(9, -5, 4.5, ink.fill('#FFFFFF'));
      ink.circle(10, -5, 2.4, ink.fill('#2B2D42'));
      ink.poly([-18, -4, -28, -10, -26, 2], ink.fill('#E85D3F'));
      break;
    case 'ufo':
      ink.oval(0, 8, 30, 12, ink.glow('#7FDBFF', 10, 0.5));
      ink.oval(0, -6, 14, 12, ink.fill('#BFF1FF', 0.85));
      ink.circle(-4, -8, 3, ink.fill('#3DDC97'));
      ink.circle(4, -8, 3, ink.fill('#3DDC97'));
      ink.oval(0, 2, 30, 9, ink.fill('#9AA1B8'));
      ink.oval(0, 0, 30, 5, ink.fill('#C9D6F5'));
      for (let i = 0; i < 4; i++) ink.circle(-18 + i * 12, 4, 2.5, ink.fill(Math.floor(sim.time * 6 + i) % 2 ? '#FFE45C' : '#FF5A6E'));
      break;
  }
  ink.c.restore();
}

/** The rainbow goal across the top of the course. */
export function drawGoal(ink: Ink, sim: HopSim, W: number) {
  const gy = sim.course.goal;
  if (gy < sim.camY - 300 || gy > sim.camY + H + 100) return;
  const cx = W / 2;
  const cy = gy + 40;
  const colors = ['#FF5A6E', '#FF9F43', '#FFE45C', '#3DDC97', '#4CC9F0', '#B57BFF'];
  const R = Math.min(W * 0.48, 220);
  ink.circle(cx, cy, R + 20, ink.glow('#FFFFFF', 30, 0.35 + 0.1 * Math.sin(sim.time * 3)));
  colors.forEach((col, i) => {
    const p = ink.path();
    p.addArc({ x: cx - (R - i * 12), y: cy - (R - i * 12), width: (R - i * 12) * 2, height: (R - i * 12) * 2 }, 180, 180);
    ink.draw(p, ink.stroke(col, 12));
  });
  // Cloud feet on both ends.
  for (const side of [-1, 1]) {
    const fx = cx + side * (R - 30);
    ink.circle(fx - 22, cy + 4, 22, ink.fill('#FFFFFF'));
    ink.circle(fx + 18, cy + 2, 24, ink.fill('#FFFFFF'));
    ink.circle(fx, cy - 12, 26, ink.fill('#FFFFFF'));
  }
  for (let i = 0; i < 8; i++) {
    const a = sim.time * 1.5 + i * 0.8;
    ink.star(cx + Math.cos(a) * R * 0.7, cy - R * 0.5 + Math.sin(a * 1.3) * 50, 5, ink.fill('#FFFFFF', 0.85), 4, 0.3);
  }
}

// ---------- the creature ----------

export function drawHopHero(ink: Ink, sim: HopSim, img: SkImage | null) {
  const h = sim.hero;
  if (sim.hurt > 0 && Math.floor(sim.hurt * 12) % 2 === 0 && sim.state === 'run') return;
  const hh = HERO_W * (250 / 320);
  const tilt = Math.max(-16, Math.min(16, h.vx / 28));
  const cy = h.y - hh / 2;
  if (h.rocket > 0) {
    // Flames under the creature.
    const fl = 1 + Math.sin(sim.time * 40) * 0.2;
    ink.oval(h.x, h.y + 18 * fl, 14, 30 * fl, ink.glow('#FF9F43', 10, 0.9));
    ink.oval(h.x, h.y + 10 * fl, 8, 18 * fl, ink.fill('#FFF3B0'));
  }
  // Squash and stretch about the feet.
  ink.c.save();
  ink.c.translate(h.x, h.y);
  ink.c.scale(h.sx, h.sy);
  drawCreature(ink, img, { x: 0, y: -hh / 2, w: HERO_W, rot: sim.state === 'lost' ? sim.endTime * 400 : tilt, flip: h.face < 0 });
  ink.c.restore();
  // Wrap-around ghost: when near an edge, the other side shows the creature peeking in.
  if (h.x < HERO_W / 2) drawCreature(ink, img, { x: h.x + sim.W + 48, y: cy, w: HERO_W, rot: tilt, flip: h.face < 0 });
  else if (h.x > sim.W - HERO_W / 2) drawCreature(ink, img, { x: h.x - sim.W - 48, y: cy, w: HERO_W, rot: tilt, flip: h.face < 0 });
  if (sim.shield) drawShieldBubble(ink, h.x, cy, 56, sim.time);
  if (sim.magnet > 0)
    for (let i = 0; i < 3; i++) {
      const a = sim.time * 4 + (i * Math.PI * 2) / 3;
      ink.star(h.x + Math.cos(a) * 50, cy + Math.sin(a) * 38, 6, ink.fill('#FF6B6B', sim.magnet < 2 ? 0.5 : 1), 4, 0.35);
    }
}

// ---------- HUD ----------

export function drawHopHud(ink: Ink, sim: HopSim, W: number, title: string, hintText: string | null) {
  drawHearts(ink, sim.hearts, MAX_HEARTS, sim.hurt > 1.2);
  drawProgress(ink, W, sim.progress);
  drawStarCount(ink, W, sim.stars, sim.course.stars);
  if (sim.combo >= 4) drawCorner(ink, W, `x${Math.min(5, 1 + Math.floor(sim.combo / 4))}`, '#FFE45C', 70, 26 + Math.sin(sim.time * 12) * 2);
  drawTitle(ink, W, title, sim.time);
  if (hintText && sim.hint) drawHint(ink, W, hintText, sim.hint.life);
}
