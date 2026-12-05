import type { SkImage } from '@shopify/react-native-skia';

import { drawCorner, drawCreature, drawHearts, drawHint, drawPower, drawProgress, drawShieldBubble, drawStar, drawStarCount, drawTitle, hash, HUD_INK, noise } from '../skia/hud';
import { rgba, shade, type Ink } from '../skia/ink';
import { eelOut, floorY, H, jellyY, SURFACE } from './course';
import { HERO_W, MAX_HEARTS, type DiveSim } from './sim';
import type { DiveTheme } from './worlds';

// ---------- water, light and scenery ----------

export function drawWater(ink: Ink, th: DiveTheme, W: number, dist: number, time: number) {
  ink.rect(0, 0, W, SURFACE, ink.linear(`dsky-${th.id}`, 0, 0, 0, SURFACE, th.sky));
  ink.rect(0, SURFACE, W, H - SURFACE, ink.linear(`dwater-${th.id}`, 0, SURFACE, 0, H, th.water, [0, 0.45, 1]));

  // Far rock silhouettes drift slowly.
  const off = dist * 0.18;
  const p = ink.path();
  p.moveTo(0, H);
  for (let x = 0; x <= W + 20; x += 20) p.lineTo(x, 470 - 150 * noise((x + off) / 230) - 40 * noise((x + off) / 70 + 3));
  p.lineTo(W + 20, H);
  p.close();
  ink.draw(p, ink.linear(`dfar-${th.id}`, 0, 300, 0, H, [rgba(th.far, 0.55), rgba(th.far, 0.95)]));

  // Light rays slanting down from the surface, swaying gently.
  if (!th.dark) {
    for (let i = 0; i < 5; i++) {
      const base = ((hash(i * 3.3) * (W + 200) - dist * 0.08 + time * 6) % (W + 200) + W + 200) % (W + 200) - 120;
      const a = 0.5 + 0.5 * Math.sin(time * 0.7 + i * 1.7);
      ink.c.save();
      ink.c.translate(base, SURFACE);
      ink.poly([0, 0, 50 + hash(i) * 30, 0, 230, 520, 110, 520], ink.linear('dray', 0, 0, 0, 520, [rgba('#FFFFFF', 0.22), rgba('#FFFFFF', 0)], undefined, a));
      ink.c.restore();
    }
  }

  // The surface: a wavy bright band.
  const s = ink.path();
  s.moveTo(0, SURFACE + 10);
  for (let x = 0; x <= W + 12; x += 12) s.lineTo(x, SURFACE + Math.sin(x / 34 + time * 2.4) * 4);
  s.lineTo(W + 12, SURFACE + 10);
  s.close();
  ink.draw(s, ink.fill('#FFFFFF', th.dark ? 0.25 : 0.55));
  // Caustic shimmer just under the surface.
  if (!th.dark)
    for (let k = 0; k < 3; k++) {
      const c = ink.path();
      const y0 = SURFACE + 22 + k * 16;
      c.moveTo(0, y0);
      for (let x = 0; x <= W + 10; x += 10) c.lineTo(x, y0 + Math.sin(x / (20 + k * 9) + time * (1.6 + k * 0.4) + k) * 4);
      ink.draw(c, ink.stroke('#FFFFFF', 2, 0.12));
    }
}

export function drawScenery(ink: Ink, th: DiveTheme, W: number, dist: number, time: number) {
  const off = dist * 0.55;
  const period = 110;
  for (let k = Math.floor(off / period) - 1; k <= Math.floor((off + W) / period) + 1; k++) {
    if (hash(k * 2.7) < 0.3) continue;
    const wx = k * period + hash(k * 5.3) * 50;
    const x = wx - off;
    const y = floorY(wx * 1.7) - 18;
    const s = 0.7 + hash(k * 9.1) * 0.5;
    if (th.deco === 'coral') coral(ink, x, y, s, k, time);
    else if (th.deco === 'kelp') kelp(ink, x, y, s, k, time);
    else rocks(ink, x, y, s, k, time);
  }
}

function coral(ink: Ink, x: number, y: number, s: number, k: number, time: number) {
  const colors = ['#FF7BAC', '#FF9F5C', '#B57BFF', '#FFD23F'];
  const col = colors[((k % 4) + 4) % 4];
  if (hash(k * 1.9) < 0.5) {
    // Branching coral.
    const g = ink.stroke(col, 9 * s);
    ink.c.drawLine(x, y, x, y - 70 * s, g);
    ink.c.drawLine(x, y - 30 * s, x - 22 * s, y - 62 * s, g);
    ink.c.drawLine(x, y - 40 * s, x + 24 * s, y - 80 * s, g);
    ink.c.drawLine(x - 22 * s, y - 62 * s, x - 30 * s, y - 84 * s, ink.stroke(col, 7 * s));
    for (const [dx, dy] of [[0, -70], [-30, -84], [24, -80]] as const) ink.circle(x + dx * s, y + dy * s, 5 * s, ink.fill(shade(col, 0.35)));
  } else {
    // A sea fan swaying, with an anemone at its foot.
    const sway = Math.sin(time * 1.2 + k) * 4 * s;
    const p = ink.path();
    p.moveTo(x, y);
    p.cubicTo(x - 50 * s + sway, y - 30 * s, x - 40 * s + sway, y - 90 * s, x + sway, y - 95 * s);
    p.cubicTo(x + 40 * s + sway, y - 90 * s, x + 50 * s + sway, y - 30 * s, x, y);
    ink.draw(p, ink.fill(col, 0.85));
    for (let i = -2; i <= 2; i++) ink.c.drawLine(x, y, x + i * 16 * s + sway, y - 85 * s, ink.stroke(shade(col, -0.2), 2));
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + (i / 5) * Math.PI;
      ink.c.drawLine(x + 26 * s, y, x + 26 * s + Math.cos(a) * 16 * s + Math.sin(time * 3 + i) * 2, y + Math.sin(a) * 16 * s, ink.stroke('#FF5FB0', 4 * s));
    }
  }
}

function kelp(ink: Ink, x: number, y: number, s: number, k: number, time: number) {
  for (let j = 0; j < 2; j++) {
    const bx = x + j * 18 * s;
    const len = (180 + hash(k * 3 + j) * 160) * s;
    const p = ink.path();
    p.moveTo(bx, y);
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      p.lineTo(bx + Math.sin(time * 1.3 + k + t * 3) * 18 * t * s, y - len * t);
    }
    ink.draw(p, ink.stroke(j ? '#2FA36B' : '#3DBA7A', 9 * s));
    for (let i = 2; i <= 7; i += 2) {
      const t = i / 8;
      const lx = bx + Math.sin(time * 1.3 + k + t * 3) * 18 * t * s;
      ink.oval(lx + 10 * s, y - len * t, 12 * s, 5 * s, ink.fill('#5BD18E'));
    }
  }
}

function rocks(ink: Ink, x: number, y: number, s: number, k: number, time: number) {
  ink.rrect(x - 20 * s, y - 90 * s, 40 * s, 92 * s, 16 * s, ink.fill('#1B2650'));
  ink.rrect(x - 4 * s, y - 86 * s, 18 * s, 84 * s, 9 * s, ink.fill('#26346A'));
  // Glowing mushrooms and tube worms.
  for (let i = 0; i < 3; i++) {
    const gx = x + (i - 1) * 16 * s;
    const gy = y - (20 + hash(k * 7 + i) * 50) * s;
    const a = 0.6 + 0.4 * Math.sin(time * 2 + i + k);
    ink.circle(gx, gy, 9 * s, ink.glow('#5CFFE0', 8, 0.5 * a));
    ink.circle(gx, gy, 3.5 * s, ink.fill('#B8FFF2', a));
  }
}

export function drawFloor(ink: Ink, th: DiveTheme, W: number, dist: number) {
  const p = ink.path();
  p.moveTo(-10, H);
  for (let x = -10; x <= W + 16; x += 16) p.lineTo(x, floorY(x + dist));
  p.lineTo(W + 16, H);
  p.close();
  ink.draw(p, ink.linear(`dsand-${th.id}`, 0, 560, 0, H, th.sand));
  // Ripples, shells and pebbles on the sand.
  const sp = 46;
  for (let k = Math.floor(dist / sp) - 1; k <= Math.floor((dist + W) / sp) + 1; k++) {
    const wx = k * sp + hash(k * 4.1) * 30;
    const x = wx - dist;
    const y = floorY(wx) + 14 + hash(k * 2.2) * 40;
    if (hash(k * 6.6) < 0.5) ink.oval(x, y, 9, 3, ink.fill(shade(th.sand[1], -0.15), 0.6));
    else if (hash(k * 6.6) < 0.62 && !th.dark) {
      ink.c.save();
      ink.c.translate(x, y - 6);
      for (let i = 0; i < 5; i++) ink.c.drawLine(0, 4, (i - 2) * 3.5, -4, ink.stroke('#FFB8C8', 2));
      ink.oval(0, 2, 8, 4, ink.fill('#FFD0DA'));
      ink.c.restore();
    }
  }
  ink.draw(edge(ink, W, dist), ink.stroke('#FFFFFF', 3, th.dark ? 0.1 : 0.35));
}

function edge(ink: Ink, W: number, dist: number) {
  const p = ink.path();
  p.moveTo(-10, floorY(dist - 10));
  for (let x = -10; x <= W + 16; x += 16) p.lineTo(x, floorY(x + dist) + 1);
  return p;
}

export function drawPlankton(ink: Ink, th: DiveTheme, W: number, dist: number, time: number) {
  for (let i = 0; i < 30; i++) {
    const x = (((hash(i * 4.1) * (W + 40) - dist * 0.7 * (0.4 + hash(i) * 0.6) - time * 8) % (W + 40)) + W + 40) % (W + 40) - 20;
    const y = SURFACE + 20 + ((hash(i * 9.3) * (H - SURFACE) - time * (6 + hash(i * 2) * 10)) % (H - SURFACE) + H - SURFACE) % (H - SURFACE);
    const r = 1.2 + hash(i * 2.2) * 1.8;
    if (th.dark) ink.circle(x, y, r * 2.4, ink.glow(th.plankton, 3, 0.5));
    ink.circle(x, y, r, ink.fill(th.plankton, th.dark ? 0.9 : 0.5));
  }
}

// ---------- things ----------

export function drawThings(ink: Ink, th: DiveTheme, sim: DiveSim, W: number) {
  const t = sim.time;
  for (const it of sim.course.things) {
    const x = it.x - sim.dist;
    if (x < -160 || x > W + 160) continue;
    switch (it.kind) {
      case 'star':
        if (!it.got) drawStar(ink, x, it.y + Math.sin(t * 2.4 + it.x * 0.01) * 5, t + it.t, 16);
        break;
      case 'power':
        if (!it.got) drawPower(ink, it.art, x, it.y + Math.sin(t * 2.5 + x * 0.02) * 7, t);
        break;
      case 'jelly':
        drawJelly(ink, th, x, jellyY(it, t), t + it.phase);
        break;
      case 'puffer':
        drawPuffer(ink, x, it.y, it.puff, t);
        break;
      case 'eel':
        drawEel(ink, x, floorY(it.x), eelOut(t, it.phase), t);
        break;
      case 'urchin':
        drawUrchin(ink, x, floorY(it.x), it.r, t);
        break;
      case 'current':
        drawCurrent(ink, x, it.w, it.dir, t);
        break;
    }
  }
}

function drawJelly(ink: Ink, th: DiveTheme, x: number, y: number, t: number) {
  const pulse = 1 + Math.sin(t * 4) * 0.08;
  if (th.dark) ink.circle(x, y, 46, ink.glow(th.jelly[0], 18, 0.55));
  for (let i = 0; i < 5; i++) {
    const tx = x - 16 + i * 8;
    const p = ink.path();
    p.moveTo(tx, y + 4);
    for (let j = 1; j <= 6; j++) p.lineTo(tx + Math.sin(t * 3 + i + j * 0.9) * 4, y + 4 + j * 7);
    ink.draw(p, ink.stroke(th.jelly[1], 3, 0.8));
  }
  ink.c.save();
  ink.c.translate(x, y);
  ink.c.scale(pulse, 2 - pulse);
  const d = ink.path();
  d.moveTo(-26, 4);
  d.cubicTo(-26, -30, 26, -30, 26, 4);
  d.cubicTo(14, 0, -14, 0, -26, 4);
  ink.draw(d, ink.fill(th.jelly[0], 0.9));
  ink.oval(-9, -12, 7, 4, ink.fill('#FFFFFF', 0.6));
  ink.circle(-7, -2, 2.6, ink.fill(HUD_INK));
  ink.circle(7, -2, 2.6, ink.fill(HUD_INK));
  ink.c.restore();
}

function drawPuffer(ink: Ink, x: number, y: number, puff: number, t: number) {
  const r = 20 + 22 * puff;
  const wob = Math.sin(t * 5) * 2;
  ink.poly([x + r - 4, y, x + r + 16, y - 12 + wob, x + r + 16, y + 12 - wob], ink.fill('#FFB21F'));
  if (puff > 0.2)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ink.c.drawLine(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, x + Math.cos(a) * (r + 9 * puff), y + Math.sin(a) * (r + 9 * puff), ink.stroke('#E07B00', 3));
    }
  ink.circle(x, y, r, ink.fill('#FFD23F'));
  ink.oval(x + 2, y + r * 0.35, r * 0.75, r * 0.45, ink.fill('#FFF3C2'));
  ink.circle(x - r * 0.35, y - r * 0.25, 5 + puff * 2, ink.fill('#FFFFFF'));
  ink.circle(x - r * 0.4, y - r * 0.25, 2.8 + puff, ink.fill(HUD_INK));
  ink.oval(x - r * 0.75, y + 3, 4, 3 + puff * 2, ink.fill('#E07B00'));
  ink.oval(x - r * 0.2, y - r * 0.55, r * 0.25, r * 0.12, ink.fill('#FFFFFF', 0.6));
  ink.poly([x + 2, y + 2, x + 14, y - 8 + wob, x + 12, y + 8], ink.fill('#FFB21F'));
}

function drawEel(ink: Ink, x: number, floor: number, out: number, t: number) {
  // Its rock home.
  ink.oval(x, floor - 6, 40, 22, ink.fill('#5B5F7A'));
  ink.oval(x - 8, floor - 14, 20, 9, ink.fill('#7A7F9C'));
  ink.oval(x, floor - 8, 16, 9, ink.fill('#1A1433'));
  if (out < 0.03) return;
  const top = floor - 24 - out * 180;
  const p = ink.path();
  p.moveTo(x, floor - 8);
  for (let i = 1; i <= 8; i++) {
    const k = i / 8;
    p.lineTo(x + Math.sin(t * 6 + k * 5) * 8 * k, floor - 8 + (top - floor + 8) * k);
  }
  ink.draw(p, ink.stroke('#3FAF6B', 20));
  ink.draw(p, ink.stroke('#8FE08A', 7, 0.7));
  const hx = x + Math.sin(t * 6 + 5) * 8;
  ink.oval(hx, top - 4, 16, 13, ink.fill('#3FAF6B'));
  ink.circle(hx - 5, top - 8, 4.5, ink.fill('#FFFFFF'));
  ink.circle(hx - 6, top - 8, 2.2, ink.fill(HUD_INK));
  ink.c.drawLine(hx - 12, top + 2, hx + 4, top + 4, ink.stroke(HUD_INK, 2));
}

function drawUrchin(ink: Ink, x: number, floor: number, r: number, t: number) {
  const y = floor - r * 0.6;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.sin(t * 2 + i) * 0.04;
    const len = r + 10 + (i % 2) * 6;
    ink.c.drawLine(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, ink.stroke('#3A1E5C', 3));
  }
  ink.circle(x, y, r, ink.fill('#6A3FA0'));
  ink.circle(x - r * 0.3, y - r * 0.3, r * 0.3, ink.fill('#FFFFFF', 0.25));
  ink.circle(x - 6, y - 2, 2.8, ink.fill('#FFFFFF'));
  ink.circle(x + 6, y - 2, 2.8, ink.fill('#FFFFFF'));
}

function drawCurrent(ink: Ink, x: number, w: number, dir: -1 | 1, t: number) {
  ink.rect(x, SURFACE + 20, w, H - SURFACE, ink.fill('#FFFFFF', 0.07));
  // Chevrons flowing the way the water pushes.
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 7; j++) {
      const cx = x + w * (0.2 + i * 0.3);
      const span = H - SURFACE - 60;
      const cy = SURFACE + 40 + ((((j / 7) * span + dir * t * 120) % span) + span) % span;
      ink.c.drawLine(cx - 12, cy - dir * 8, cx, cy, ink.stroke('#FFFFFF', 3, 0.35));
      ink.c.drawLine(cx + 12, cy - dir * 8, cx, cy, ink.stroke('#FFFFFF', 3, 0.35));
    }
}

export function drawChest(ink: Ink, sim: DiveSim, th: DiveTheme) {
  const x = sim.chestX();
  if (x < -120 || x > sim.w + 160) return;
  const y = floorY(sim.course.length) - 8;
  const open = sim.chestOpen;
  ink.circle(x, y - 40, 80, ink.glow('#FFD23F', 30, (th.dark ? 0.55 : 0.3) + open * 0.4));
  ink.rrect(x - 44, y - 52, 88, 52, 8, ink.fill('#9A5B2E'));
  ink.rect(x - 44, y - 30, 88, 8, ink.fill('#6E3E1C'));
  ink.rect(x - 6, y - 52, 12, 52, ink.fill('#FFC93C'));
  if (open > 0) {
    // Gold inside, shining up.
    ink.oval(x, y - 52, 40, 10, ink.fill('#FFE45C'));
    for (let i = 0; i < 5; i++) ink.circle(x - 24 + i * 12, y - 56 - (i % 2) * 5, 6, ink.fill('#FFD23F'));
  }
  ink.c.save();
  ink.c.translate(x - 44, y - 52);
  ink.c.rotate(-open * 110, 0, 0);
  ink.rrect(0, -26, 88, 28, 12, ink.fill('#B36A35'));
  ink.rect(38, -26, 12, 28, ink.fill('#FFC93C'));
  ink.c.restore();
  ink.circle(x, y - 34, 5, ink.fill('#6E3E1C'));
}

// ---------- the hero ----------

export function drawHero(ink: Ink, sim: DiveSim, img: SkImage | null) {
  const h = sim.hero;
  const x = sim.heroX;
  const blink = sim.hurt > 0 && Math.floor(sim.hurt * 12) % 2 === 0 && sim.state === 'run';
  const rot = sim.state === 'lost' ? sim.endTime * 300 : Math.max(-18, Math.min(18, h.vy / 14));
  const bob = sim.state === 'run' ? Math.sin(sim.time * 3) * 3 : 0;
  const y = h.y + bob;
  if (!blink) {
    // The round diving bubble around the creature.
    ink.c.save();
    ink.c.translate(x, y);
    ink.c.scale(h.sx, h.sy);
    ink.circle(0, 0, 56, ink.fill('#CFF6FF', 0.18));
    ink.c.restore();
    drawCreature(ink, img, { x, y: y + 4, w: HERO_W, sx: h.sx, sy: h.sy, rot });
    ink.c.save();
    ink.c.translate(x, y);
    ink.c.scale(h.sx, h.sy);
    ink.circle(0, 0, 56, ink.stroke('#FFFFFF', 3, 0.75));
    ink.oval(-24, -30, 13, 7, ink.fill('#FFFFFF', 0.7));
    ink.circle(26, 22, 4, ink.fill('#FFFFFF', 0.5));
    ink.c.restore();
  }
  if (sim.shield) drawShieldBubble(ink, x, y, 70, sim.time);
  if (sim.magnet > 0)
    for (let i = 0; i < 3; i++) {
      const a = sim.time * 4 + (i * Math.PI * 2) / 3;
      ink.star(x + Math.cos(a) * 66, y + Math.sin(a) * 50, 6, ink.fill('#FF6B6B', sim.magnet < 2 ? 0.5 : 1), 4, 0.35);
    }
}

// ---------- the dark trench ----------

/** Darkness everywhere except a soft circle of light around the creature. */
export function drawDarkness(ink: Ink, sim: DiveSim, W: number) {
  const x = sim.heroX;
  const y = sim.hero.y;
  const R = 230 + Math.sin(sim.time * 2) * 6;
  ink.c.save();
  ink.c.translate(x, y);
  ink.c.scale(R, R);
  ink.rect(-x / R - 1, -y / R - 1, W / R + 2, H / R + 2, ink.radial('ddark', 0, 0, 1, [rgba('#020615', 0), rgba('#020615', 0.35), rgba('#020615', 0.9)], [0, 0.5, 1]));
  ink.c.restore();
}

/** Things that glow on their own, drawn again over the darkness. */
export function drawGlows(ink: Ink, th: DiveTheme, sim: DiveSim, W: number) {
  const t = sim.time;
  for (const it of sim.course.things) {
    const x = it.x - sim.dist;
    if (x < -120 || x > W + 120) continue;
    if (it.kind === 'jelly') {
      const y = jellyY(it, t);
      ink.circle(x, y - 6, 40, ink.glow(th.jelly[0], 16, 0.45));
      ink.circle(x, y - 8, 14, ink.fill(th.jelly[0], 0.7));
    } else if (it.kind === 'star' && !it.got) {
      const y = it.y + Math.sin(t * 2.4 + it.x * 0.01) * 5;
      ink.circle(x, y, 22, ink.glow('#FFE45C', 10, 0.55));
      ink.star(x, y, 9, ink.fill('#FFF3A0', 0.85));
    } else if (it.kind === 'power' && !it.got) {
      ink.circle(x, it.y, 28, ink.glow('#FFFFFF', 12, 0.4));
    } else if (it.kind === 'urchin') {
      const y = floorY(it.x) - it.r * 0.6;
      ink.circle(x - 6, y - 2, 3, ink.fill('#FF7BD8', 0.9));
      ink.circle(x + 6, y - 2, 3, ink.fill('#FF7BD8', 0.9));
    } else if (it.kind === 'eel') {
      const out = eelOut(t, it.phase);
      if (out > 0.05) ink.circle(x - 5, floorY(it.x) - 32 - out * 180, 4, ink.fill('#FFE45C', 0.9));
    }
  }
}

// ---------- heads-up display ----------

export function drawHud(ink: Ink, sim: DiveSim, W: number, title: string, hintText: string | null) {
  drawHearts(ink, sim.hearts, MAX_HEARTS, sim.hurt > 1.2);
  // The air tank: a bubble icon and a bar that turns red when low.
  const k = Math.max(0, sim.air / sim.airMax);
  const low = k < 0.25;
  const blink = low && Math.floor(sim.time * 4) % 2 === 0;
  ink.circle(22, 58, 9, ink.stroke('#FFFFFF', 2.5));
  ink.circle(19, 55, 2.5, ink.fill('#FFFFFF'));
  ink.rrect(36, 51, 80, 14, 7, ink.fill(HUD_INK, 0.35));
  ink.rrect(38, 53, Math.max(6, 76 * k), 10, 5, ink.fill(low ? (blink ? '#FF5A6E' : '#FF9F9F') : '#7FE8FF'));
  drawProgress(ink, W, sim.progress, '#3FC8FF');
  drawStarCount(ink, W, sim.stars, sim.course.stars);
  if (sim.combo >= 4) drawCorner(ink, W, `x${Math.min(5, 1 + Math.floor(sim.combo / 4))}`, '#FFE45C', 70, 26 + Math.sin(sim.time * 12) * 2);
  drawTitle(ink, W, title, sim.time);
  if (hintText && sim.hint) drawHint(ink, W, hintText, sim.hint.life, 250);
}

