import type { SkImage } from '@shopify/react-native-skia';

import { drawCreature, drawPower, drawShieldBubble, drawStar, hash } from '../skia/hud';
import { shade, type Ink } from '../skia/ink';
import { H, type Boss, type Enemy, type SpaceSim } from './sim';
import type { SpaceTheme } from './worlds';

// ---------- deep space: gradient, nebulas, three star layers, a passing planet ----------

export function drawSpace(ink: Ink, th: SpaceTheme, W: number, scroll: number, time: number) {
  ink.rect(0, 0, W, H, ink.linear(`space-${th.id}`, 0, 0, 0, H, th.sky, [0, 0.55, 1]));

  // Nebula glows drift down slowly.
  for (let i = 0; i < 5; i++) {
    const period = H * 1.8;
    const y = ((hash(i * 3.3) * period + scroll * 0.12) % period) - H * 0.4;
    const x = hash(i * 7.1) * W;
    const r = 140 + hash(i * 1.9) * 140;
    ink.circle(x, y, r, ink.glow(th.nebula[i % th.nebula.length], 70, 0.22));
  }

  // Far planet, passing every so often.
  const pp = H + 900;
  const py = ((scroll * 0.05 + 420) % pp) - 300;
  drawPlanet(ink, th, W * 0.76, py, 110, time);

  // Stars in three depths: small and slow far away, big and quick close by.
  const layers: [number, number, number][] = [
    [46, 0.18, 1.1],
    [30, 0.45, 1.7],
    [16, 0.95, 2.4],
  ];
  layers.forEach(([n, speed, size], li) => {
    for (let i = 0; i < n; i++) {
      const seed = i * 13.7 + li * 101;
      const x = hash(seed) * W;
      const y = (hash(seed + 5) * H + scroll * speed) % H;
      const tw = li === 0 ? 0.4 + 0.6 * Math.abs(Math.sin(time * (1 + hash(seed) * 2) + i)) : 0.9;
      ink.circle(x, y, size * (0.7 + hash(seed + 2) * 0.6), ink.fill('#FFFFFF', tw));
    }
  });

  // The ring world flies through a belt of dust and pebbles.
  if (th.id === 'ring') {
    for (let i = 0; i < 18; i++) {
      const x = ((hash(i * 4.4) * (W + 80) + scroll * 0.25) % (W + 80)) - 40;
      const y = (hash(i * 8.8) * H + scroll * 0.7) % H;
      const r = 2 + hash(i * 2.1) * 5;
      ink.circle(x, y, r, ink.fill(th.rockDark, 0.7));
      ink.circle(x - r * 0.3, y - r * 0.3, r * 0.4, ink.fill(th.planet.light, 0.4));
    }
  }

  // Thin speed streaks sell the motion.
  for (let i = 0; i < 6; i++) {
    const x = hash(i * 5.5 + 9) * W;
    const y = (hash(i * 2.2 + 3) * H + scroll * 2.4) % (H + 120) - 60;
    ink.c.drawLine(x, y, x, y + 60, ink.stroke('#FFFFFF', 1.5, 0.18));
  }
}

function drawPlanet(ink: Ink, th: SpaceTheme, x: number, y: number, r: number, time: number) {
  if (y < -r * 2 || y > H + r * 2) return;
  const p = th.planet;
  ink.circle(x, y, r * 1.25, ink.glow(p.light, 30, 0.25));
  if (p.ring) {
    // The back half of the ring, behind the planet.
    ink.oval(x, y, r * 1.9, r * 0.45, ink.stroke(p.ring, 10, 0.55));
  }
  ink.c.save();
  ink.c.translate(x, y);
  ink.c.scale(r, r);
  ink.circle(0, 0, 1, ink.radial(`planet-${th.id}`, -0.35, -0.4, 1.4, [p.light, p.color, p.dark], [0, 0.45, 1]));
  ink.c.restore();
  ink.c.save();
  ink.c.clipRRect({ rect: { x: x - r, y: y - r, width: r * 2, height: r * 2 }, rx: r, ry: r }, 1, true);
  if (p.stripes) {
    for (let i = -3; i <= 3; i++) {
      const sy = y + i * r * 0.32 + Math.sin(time * 0.3 + i) * 3;
      ink.rect(x - r, sy, r * 2, r * 0.1, ink.fill(p.stripes, 0.35));
    }
  } else if (th.id === 'moon') {
    const craters: [number, number, number][] = [
      [-0.35, -0.2, 0.22],
      [0.3, 0.25, 0.16],
      [0.1, -0.5, 0.1],
      [-0.1, 0.5, 0.13],
      [0.55, -0.2, 0.09],
    ];
    for (const [cx, cy, cr] of craters) {
      ink.circle(x + cx * r, y + cy * r, cr * r, ink.fill(p.dark, 0.7));
      ink.circle(x + cx * r + cr * r * 0.2, y + cy * r + cr * r * 0.2, cr * r * 0.8, ink.fill(shade(p.color, -0.08), 0.8));
    }
  } else {
    for (let i = -2; i <= 2; i++) ink.rect(x - r, y + i * r * 0.36, r * 2, r * 0.14, ink.fill(p.dark, 0.35));
  }
  // Night side shadow.
  ink.circle(x + r * 0.45, y + r * 0.4, r * 1.05, ink.fill('#000000', 0.18));
  ink.c.restore();
  if (p.ring) {
    // The front half of the ring, over the planet.
    ink.c.save();
    ink.c.clipRect({ x: x - r * 2, y, width: r * 4, height: r }, 1, true);
    ink.oval(x, y, r * 1.9, r * 0.45, ink.stroke(p.ring, 10, 0.9));
    ink.oval(x, y, r * 1.6, r * 0.36, ink.stroke(shade(p.ring, -0.15), 4, 0.7));
    ink.c.restore();
  }
}

// ---------- the rocket with the creature in its window ----------

export function drawShip(ink: Ink, sim: SpaceSim, img: SkImage | null) {
  const s = sim.ship;
  const { c } = ink;
  // Engine flames trail behind.
  for (const f of sim.flames) {
    const k = f.life / 0.32;
    ink.circle(f.x, f.y, f.size * (1 - k * 0.6), ink.fill(k < 0.3 ? '#FFF3B0' : k < 0.6 ? '#FFB347' : '#FF6B4A', 1 - k));
  }
  if (sim.state === 'lost') return;
  const blink = sim.hurt > 0 && Math.floor(sim.hurt * 12) % 2 === 0;
  c.save();
  c.translate(s.x, s.y);
  c.rotate(s.tilt, 0, 0);
  // Flame cone.
  const fl = 26 + Math.random() * 14;
  ink.poly([-13, 40, 13, 40, 0, 40 + fl], ink.glow('#FF9F43', 6, 0.9));
  ink.poly([-7, 40, 7, 40, 0, 40 + fl * 0.6], ink.fill('#FFF3B0'));
  const alpha = blink ? 0.35 : 1;
  // Fins.
  ink.poly([-26, 8, -44, 40, -40, 50, -18, 38], ink.fill('#FF5A6E', alpha));
  ink.poly([26, 8, 44, 40, 40, 50, 18, 38], ink.fill('#E8455B', alpha));
  // Hull.
  const body = ink.path();
  body.moveTo(0, -64);
  body.cubicTo(30, -46, 32, -6, 26, 42);
  body.lineTo(-26, 42);
  body.cubicTo(-32, -6, -30, -46, 0, -64);
  body.close();
  ink.draw(body, ink.linear('hull', -30, 0, 30, 0, ['#FFFFFF', '#F1F0FA', '#C8C4DC'], [0, 0.5, 1], alpha));
  // Nose cap.
  const nose = ink.path();
  nose.moveTo(0, -64);
  nose.cubicTo(14, -56, 22, -46, 25, -36);
  nose.lineTo(-25, -36);
  nose.cubicTo(-22, -46, -14, -56, 0, -64);
  nose.close();
  ink.draw(nose, ink.fill('#FF5A6E', alpha));
  ink.rect(-27, 28, 54, 7, ink.fill('#FF5A6E', alpha));
  ink.poly([-4, 42, 4, 42, 2, 48, -2, 48], ink.fill('#8E8AA8', alpha));
  // The round window with the child's creature inside.
  const wy = -6;
  const wr = 22;
  ink.circle(0, wy, wr + 4, ink.fill('#8E8AA8', alpha));
  ink.circle(0, wy, wr, ink.fill('#1B2459', alpha));
  c.save();
  c.clipRRect({ rect: { x: -wr, y: wy - wr, width: wr * 2, height: wr * 2 }, rx: wr, ry: wr }, 1, true);
  drawCreature(ink, img, { x: 0, y: wy + 6, w: 66, alpha });
  c.restore();
  ink.oval(-8, wy - 10, 8, 4, ink.fill('#FFFFFF', 0.55 * alpha));
  ink.circle(0, wy, wr, ink.stroke('#FFFFFF', 1.5, 0.35 * alpha));
  c.restore();

  if (sim.muzzle > 0) {
    ink.circle(s.x, s.y - 64, 12, ink.glow('#FFF3B0', 8, 0.9));
  }
  if (sim.shield) drawShieldBubble(ink, s.x, s.y, 66, sim.time);
  if (sim.magnet > 0)
    for (let i = 0; i < 3; i++) {
      const a = sim.time * 4 + (i * Math.PI * 2) / 3;
      ink.star(s.x + Math.cos(a) * 56, s.y + Math.sin(a) * 56, 6, ink.fill('#FF6B6B', sim.magnet < 2 ? 0.5 : 1), 4, 0.35);
    }
  if (sim.bolt > 0) ink.circle(s.x, s.y + 10, 52, ink.stroke('#FFC93C', 2, 0.35 + 0.25 * Math.sin(sim.time * 10)));
}

// ---------- shots, goo, loot ----------

export function drawShots(ink: Ink, sim: SpaceSim) {
  for (const sh of sim.shots) {
    ink.c.drawLine(sh.x - sh.vx * 0.03, sh.y + 26, sh.x, sh.y, ink.stroke('#FFE45C', 5, 0.35));
    ink.circle(sh.x, sh.y, 10, ink.glow('#FFE45C', 6, 0.7));
    ink.star(sh.x, sh.y, 8, ink.fill('#FFF7C2'), 4, 0.45, sim.time * 8);
  }
  for (const g of sim.goos) {
    const wob = 1 + Math.sin(g.t * 12) * 0.1;
    ink.circle(g.x, g.y, g.r * 1.7, ink.glow(sim.theme.goo, 8, 0.55));
    ink.oval(g.x, g.y, g.r * wob, g.r / wob, ink.fill(sim.theme.goo));
    ink.circle(g.x - g.r * 0.35, g.y - g.r * 0.35, g.r * 0.3, ink.fill('#FFFFFF', 0.7));
  }
  for (const l of sim.loose) drawStar(ink, l.x, l.y, l.t, 15);
  for (const p of sim.pickups) drawPower(ink, p.kind, p.x + Math.sin(p.t * 3) * 6, p.y, p.t);
}

// ---------- enemies ----------

export function drawEnemies(ink: Ink, sim: SpaceSim) {
  const th = sim.theme;
  for (const e of sim.enemies) {
    switch (e.kind) {
      case 'comet':
      case 'zig':
        drawComet(ink, e, th.comet);
        break;
      case 'alien':
      case 'swarm':
        drawAlien(ink, e, th.alien, sim.time);
        break;
      case 'asteroid':
      case 'rock':
        drawRock(ink, e, th);
        break;
    }
    if (e.flash > 0) ink.circle(e.x, e.y, e.r, ink.fill('#FFFFFF', e.flash * 6));
  }
}

function drawComet(ink: Ink, e: Enemy, color: string) {
  // A tail of fading puffs behind its motion.
  const dir = Math.atan2(-(e.vy || 1), -(e.kind === 'zig' ? Math.cos(e.t * 2.6 + e.phase) * 160 : e.vx));
  for (let i = 6; i >= 1; i--) {
    const d = i * e.r * 0.55;
    ink.circle(e.x + Math.cos(dir) * d, e.y + Math.sin(dir) * d, e.r * (1 - i * 0.12), ink.fill(color, 0.5 - i * 0.07));
  }
  ink.circle(e.x, e.y, e.r * 1.6, ink.glow(color, 10, 0.6));
  ink.circle(e.x, e.y, e.r, ink.fill(shade(color, -0.15)));
  ink.circle(e.x - e.r * 0.15, e.y - e.r * 0.15, e.r * 0.75, ink.fill(shade(color, 0.35)));
  // Cheeky little face, so it's a character, not a danger sign.
  ink.circle(e.x - 6, e.y - 2, 3, ink.fill('#2B2D42'));
  ink.circle(e.x + 6, e.y - 2, 3, ink.fill('#2B2D42'));
  ink.c.drawLine(e.x - 4, e.y + 6, e.x + 4, e.y + 6, ink.stroke('#2B2D42', 2));
}

function drawAlien(ink: Ink, e: Enemy, color: string, time: number) {
  const s = e.kind === 'swarm' ? 0.85 : 1;
  const x = e.x;
  const y = e.y;
  // The little pilot in a glass dome.
  ink.circle(x, y - 8 * s, 17 * s, ink.fill('#BFF4FF', 0.55));
  ink.circle(x, y - 6 * s, 11 * s, ink.fill(color));
  ink.circle(x, y - 8 * s, 5 * s, ink.fill('#FFFFFF'));
  ink.circle(x + Math.sin(time * 2) * 1.5, y - 8 * s, 2.6 * s, ink.fill('#2B2D42'));
  ink.c.drawLine(x, y - 17 * s, x + 4 * s, y - 26 * s, ink.stroke(color, 2.4));
  ink.circle(x + 4 * s, y - 27 * s, 3 * s, ink.fill('#FFE45C'));
  ink.oval(x - 5 * s, y - 20 * s, 5 * s, 2.5 * s, ink.fill('#FFFFFF', 0.6));
  // The saucer.
  ink.oval(x, y + 6 * s, 30 * s, 10 * s, ink.fill('#8E8AA8'));
  ink.oval(x, y + 3 * s, 30 * s, 8 * s, ink.fill('#D9D5EA'));
  for (let i = -2; i <= 2; i++) {
    const on = Math.floor(time * 6 + i + e.phase) % 2 === 0;
    ink.circle(x + i * 11 * s, y + 7 * s, 2.6 * s, ink.fill(on ? '#FFE45C' : '#FF8FC7'));
  }
  if (e.goo) ink.circle(x, y + 16 * s, 5 * s, ink.glow('#9DFF7A', 4, 0.6 + 0.3 * Math.sin(time * 8)));
}

function drawRock(ink: Ink, e: Enemy, th: SpaceTheme) {
  const p = ink.path();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (e.spin * Math.PI) / 180;
    const rr = e.r * (0.8 + hash(i * 3.1 + e.phase) * 0.3);
    if (i === 0) p.moveTo(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr);
    else p.lineTo(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr);
  }
  p.close();
  ink.draw(p, ink.fill(th.rock));
  ink.circle(e.x + e.r * 0.25, e.y + e.r * 0.25, e.r * 0.65, ink.fill(th.rockDark, 0.6));
  const ca = (e.spin * Math.PI) / 180;
  ink.circle(e.x + Math.cos(ca) * e.r * 0.35, e.y + Math.sin(ca) * e.r * 0.35, e.r * 0.2, ink.fill(th.rockDark));
  ink.circle(e.x + Math.cos(ca + 2.4) * e.r * 0.4, e.y + Math.sin(ca + 2.4) * e.r * 0.4, e.r * 0.13, ink.fill(th.rockDark));
  ink.oval(e.x - e.r * 0.35, e.y - e.r * 0.4, e.r * 0.25, e.r * 0.14, ink.fill('#FFFFFF', 0.35));
}

// ---------- the silly boss ----------

export function drawBoss(ink: Ink, sim: SpaceSim) {
  const b = sim.boss;
  if (!b) return;
  const th = sim.theme.boss;
  const dead = b.mode === 'dead';
  const alpha = dead ? Math.max(0, 1 - b.t * 1.2) : 1;
  if (alpha <= 0) return;
  const { c } = ink;
  c.save();
  c.translate(b.x, b.y);
  if (dead) c.rotate(b.t * 200, 0, 0);
  const sq = 1 + Math.sin(b.t * 3) * 0.04;
  c.scale(sq, 2 - sq);
  ink.circle(0, 0, 120, ink.glow(th.body, 30, 0.35 * alpha));
  if (th.kind === 'jelly' || th.kind === 'octo') {
    // Wavy legs underneath.
    const legs = th.kind === 'octo' ? 6 : 5;
    for (let i = 0; i < legs; i++) {
      const lx = -70 + (i * 140) / (legs - 1);
      const p = ink.path();
      p.moveTo(lx - 12, 40);
      for (let k = 1; k <= 6; k++) p.lineTo(lx + Math.sin(b.t * 4 + i + k * 0.8) * 10 - 12 + k * 0.5, 40 + k * 14);
      for (let k = 6; k >= 1; k--) p.lineTo(lx + Math.sin(b.t * 4 + i + k * 0.8) * 10 + 12 - k * 2, 40 + k * 14);
      p.close();
      ink.draw(p, ink.fill(th.dark, alpha));
    }
  }
  if (th.kind === 'octo') {
    ink.oval(0, -10, 92, 82, ink.fill(th.body, alpha));
  } else if (th.kind === 'jelly') {
    const dome = ink.path();
    dome.moveTo(-95, 45);
    dome.cubicTo(-100, -90, 100, -90, 95, 45);
    dome.cubicTo(60, 60, -60, 60, -95, 45);
    dome.close();
    ink.draw(dome, ink.fill(th.body, alpha * 0.92));
    ink.oval(-40, -40, 22, 12, ink.fill('#FFFFFF', 0.4 * alpha));
  } else {
    ink.circle(0, 0, 92, ink.fill(th.body, alpha));
    for (const [cx, cy, cr] of [
      [-50, -40, 16],
      [55, -25, 12],
      [40, 55, 14],
      [-60, 35, 10],
    ] as const)
      ink.circle(cx, cy, cr, ink.fill(th.dark, 0.6 * alpha));
  }
  ink.oval(0, 30, 50, 26, ink.fill(th.belly, 0.5 * alpha));
  // Big eyes that follow the rocket.
  const look = Math.max(-1, Math.min(1, (sim.ship.x - b.x) / 150));
  for (const ex of [-32, 32]) {
    ink.oval(ex, -16, 20, 24, ink.fill('#FFFFFF', alpha));
    ink.circle(ex + look * 7, -10, 10, ink.fill('#2B2D42', alpha));
    ink.circle(ex + look * 7 - 3, -14, 3.5, ink.fill('#FFFFFF', alpha));
  }
  // Grumpy brows when it is losing.
  if (b.hp < b.max / 2 && !dead) {
    ink.c.drawLine(-50, -46, -16, -38, ink.stroke('#2B2D42', 5, alpha));
    ink.c.drawLine(50, -46, 16, -38, ink.stroke('#2B2D42', 5, alpha));
  }
  ink.circle(-58, 14, 10, ink.fill('#FF8FB3', 0.6 * alpha));
  ink.circle(58, 14, 10, ink.fill('#FF8FB3', 0.6 * alpha));
  if (b.mouth > 0 || dead) ink.oval(0, 24, 16, 14, ink.fill('#5A1E3A', alpha));
  else {
    const m = ink.path();
    m.moveTo(-18, 20);
    m.cubicTo(-8, 32, 8, 32, 18, 20);
    ink.draw(m, ink.stroke('#5A1E3A', 4, alpha));
  }
  if (b.flash > 0) ink.circle(0, 0, 92, ink.fill('#FFFFFF', b.flash * 6));
  c.restore();
}

/** The boss's health bar, in place of the progress bar while it fights. */
export function drawBossBar(ink: Ink, W: number, b: Boss) {
  const bw = Math.min(190, W * 0.44);
  const bx = W / 2 - bw / 2;
  const k = Math.max(0, b.hp / b.max);
  ink.rrect(bx, 18, bw, 16, 8, ink.fill('#2B1D52', 0.45));
  ink.rrect(bx + 2, 20, Math.max(8, (bw - 4) * k), 12, 6, ink.linear('bossbar', 0, 0, 200, 0, ['#FF5A7A', '#FF9F43']));
  ink.heart(bx - 12, 27, 10, ink.fill('#FF5A7A'));
}

