import type { SkImage } from '@shopify/react-native-skia';

import { drawCreature, drawPower, drawShadow, drawShieldBubble, hash, noise } from '../skia/hud';
import { rgba, shade, type Ink } from '../skia/ink';
import { BASKET_W, GROUND, H, HERO_W, HERO_Y, RIM_Y, SPAWN_Y, type CatchSim, type Item } from './sim';
import type { Art, CatchTheme } from './worlds';

// ---------------- background ----------------

/**
 * The scenery. `par` is the basket's offset from the middle of the screen: far layers slide a little the
 * other way as the basket moves, which gives depth even though the camera stands still.
 */
export function drawBackground(ink: Ink, th: CatchTheme, W: number, time: number, par: number, wind: number) {
  ink.rect(0, 0, W, H, ink.linear(`csky-${th.id}`, 0, 0, 0, GROUND, th.sky, [0, 0.55, 1]));
  const sx = W * th.sun.x - par * 0.02;
  ink.circle(sx, th.sun.y, th.sun.r * 3, ink.glow(th.sun.glow, 40, 0.5));
  ink.circle(sx, th.sun.y, th.sun.r * 1.5, ink.glow(th.sun.glow, 16, 0.6));
  ink.circle(sx, th.sun.y, th.sun.r, ink.fill(th.sun.color));

  // Clouds drift with the wind.
  const off = time * (12 + wind * 0.3) + par * 0.03;
  for (let k = 0; k < 5; k++) {
    const span = W + 220;
    const x = ((((hash(k * 3.3) * span + off * (0.6 + hash(k) * 0.6)) % span) + span) % span) - 110;
    const y = 190 + hash(k * 7.1) * 140;
    const s = 0.6 + hash(k * 1.9) * 0.6;
    cloud(ink, x, y, s, th.id === 'candy' ? (k % 2 ? '#FFC2EA' : '#C9E6FF') : '#FFFFFF', th.id === 'candy' ? 0.95 : 0.9);
  }

  if (th.id === 'orchard') orchard(ink, W, time, par, wind);
  else if (th.id === 'beach') beach(ink, W, time, par, wind);
  else candy(ink, W, time, par, wind);
}

function cloud(ink: Ink, x: number, y: number, s: number, color: string, alpha: number) {
  const f = ink.fill(color, alpha);
  ink.circle(x - 30 * s, y + 6 * s, 20 * s, f);
  ink.circle(x, y - 6 * s, 28 * s, f);
  ink.circle(x + 30 * s, y + 4 * s, 22 * s, f);
  ink.rrect(x - 48 * s, y + 2 * s, 100 * s, 22 * s, 11 * s, f);
}

function ridge(ink: Ink, W: number, off: number, base: number, amp: number, scale: number, paint: ReturnType<Ink['fill']>, bottom = GROUND + 4) {
  const p = ink.path();
  p.moveTo(-20, bottom);
  for (let x = -20; x <= W + 20; x += 16) p.lineTo(x, base - amp * (0.65 * noise((x + off) / scale) + 0.35 * noise((x + off) / (scale * 0.4) + 50)));
  p.lineTo(W + 20, bottom);
  p.close();
  ink.draw(p, paint);
}

function orchard(ink: Ink, W: number, time: number, par: number, wind: number) {
  ridge(ink, W, 300 - par * 0.05, 520, 90, 220, ink.linear('o-far', 0, 430, 0, GROUND, ['#9CCFA0', '#7DB98A']));
  ridge(ink, W, 900 - par * 0.1, 575, 50, 160, ink.linear('o-mid', 0, 520, 0, GROUND, ['#8FD88F', '#5FBF6E']));
  // A row of little apple trees on the hill.
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.5) * W) / 6 + (hash(i) - 0.5) * 30 - par * 0.1;
    const y = 560 + hash(i * 2.2) * 20;
    const s = 0.55 + hash(i * 4.4) * 0.3;
    const sway = Math.sin(time * 1.6 + i) * 2 * s + wind * 0.03;
    ink.rrect(x - 4 * s, y - 30 * s, 8 * s, 32 * s, 3 * s, ink.fill('#8A5A33'));
    ink.circle(x + sway, y - 46 * s, 24 * s, ink.fill('#3E9E50'));
    ink.circle(x - 12 * s + sway, y - 38 * s, 15 * s, ink.fill('#2F8F45'));
    ink.circle(x + 6 * s + sway, y - 56 * s, 9 * s, ink.fill('#62C46E', 0.9));
    for (let j = 0; j < 3; j++) ink.circle(x + (j - 1) * 11 * s + sway, y - (40 + (j % 2) * 10) * s, 3.5 * s, ink.fill('#FF4D5E'));
  }
  // Fence.
  for (let x = -10 - (par * 0.25) % 40; x < W + 40; x += 40) {
    ink.rrect(x, 604, 9, 50, 3, ink.fill('#F2E2C4'));
    ink.poly([x, 604, x + 4.5, 596, x + 9, 604], ink.fill('#F2E2C4'));
  }
  ink.rect(-10, 616, W + 20, 6, ink.fill('#E5D0AA'));
  ink.rect(-10, 636, W + 20, 6, ink.fill('#E5D0AA'));
  ground(ink, W, '#6FD36A', '#3E9E43', '#B9814F', '#8A5A33', par);
  for (let i = 0; i < 14; i++) {
    const x = hash(i * 5.7) * W;
    const y = GROUND + 18 + hash(i * 3.1) * 40;
    ink.circle(x, y, 3.5, ink.fill(['#FFFFFF', '#FFE45C', '#FF8FC7'][i % 3]));
    ink.circle(x, y, 1.4, ink.fill('#FF9F43'));
  }
}

function beach(ink: Ink, W: number, time: number, par: number, wind: number) {
  // A far island and the sea with rolling waves.
  ink.oval(W * 0.25 - par * 0.04, 470, 80, 22, ink.fill('#5AA7C9'));
  ink.rect(-10, 470, W + 20, 140, ink.linear('b-sea', 0, 470, 0, 610, ['#2EC4E6', '#1497C9', '#0E7FB8']));
  for (let row = 0; row < 4; row++) {
    const y = 488 + row * 30;
    const p = ink.path();
    const ph = time * (1.2 + row * 0.3) + row;
    p.moveTo(-10, y);
    for (let x = -10; x <= W + 10; x += 12) p.lineTo(x, y + Math.sin(x / 26 + ph) * 3);
    ink.draw(p, ink.stroke('#FFFFFF', 2.5, 0.45 - row * 0.07));
  }
  // Foam where the sea meets the sand.
  const p = ink.path();
  p.moveTo(-10, 612);
  for (let x = -10; x <= W + 10; x += 10) p.lineTo(x, 604 + Math.sin(x / 18 + time * 2) * 4);
  p.lineTo(W + 10, 620);
  p.lineTo(-10, 620);
  p.close();
  ink.draw(p, ink.fill('#FFFFFF', 0.85));
  ink.rect(-10, 616, W + 20, H - 616, ink.linear('b-sand', 0, 616, 0, H, ['#FFE7A8', '#F5C978']));
  // Shells and starfish.
  for (let i = 0; i < 6; i++) {
    const x = hash(i * 8.8) * W;
    const y = 640 + hash(i * 2.9) * 60;
    if (i % 2) ink.star(x, y, 9, ink.fill('#FF8A65'), 5, 0.45);
    else {
      ink.oval(x, y, 7, 5, ink.fill('#FFF3E6'));
      ink.oval(x, y + 1, 4, 3, ink.fill('#F5B9A0'));
    }
  }
  // Two crabs strolling sideways.
  for (let i = 0; i < 2; i++) {
    const span = W + 80;
    const x = ((((time * (40 + i * 18) + i * 170) % (span * 2)) + span * 2) % (span * 2));
    const cx = (x < span ? x : span * 2 - x) - 40;
    crab(ink, cx, 690 - i * 22, time * 8 + i);
  }
  // A seagull far away.
  const gx = ((time * 30) % (W + 120)) - 60;
  const flap = Math.sin(time * 6) * 5;
  const g = ink.path();
  g.moveTo(gx - 12, 260 + flap);
  g.quadTo(gx - 6, 254, gx, 260);
  g.quadTo(gx + 6, 254, gx + 12, 260 + flap);
  ink.draw(g, ink.stroke('#3B4A6B', 2.5));
  palms(ink, W, time, wind);
}

function crab(ink: Ink, x: number, y: number, t: number) {
  const leg = Math.sin(t) * 3;
  for (let i = -1; i <= 1; i += 2)
    for (let j = 0; j < 3; j++) ink.c.drawLine(x + i * 10, y + 2, x + i * (18 + j * 3), y + 8 + j * 2 + (j % 2 ? leg : -leg), ink.stroke('#E84A3C', 2.5));
  ink.oval(x, y, 15, 10, ink.fill('#FF5A4A'));
  ink.circle(x - 16, y - 8, 6, ink.fill('#FF5A4A'));
  ink.circle(x + 16, y - 8, 6, ink.fill('#FF5A4A'));
  ink.c.drawLine(x - 5, y - 8, x - 5, y - 15, ink.stroke('#E84A3C', 2));
  ink.c.drawLine(x + 5, y - 8, x + 5, y - 15, ink.stroke('#E84A3C', 2));
  ink.circle(x - 5, y - 16, 3, ink.fill('#FFFFFF'));
  ink.circle(x + 5, y - 16, 3, ink.fill('#FFFFFF'));
  ink.circle(x - 5, y - 16, 1.5, ink.fill('#2B2D42'));
  ink.circle(x + 5, y - 16, 1.5, ink.fill('#2B2D42'));
  ink.oval(x - 4, y - 3, 5, 2.5, ink.fill('#FFFFFF', 0.4));
}

function palms(ink: Ink, W: number, time: number, wind: number) {
  for (const side of [-1, 1]) {
    const bx = side < 0 ? -10 : W + 10;
    // A curving trunk from the sand up to the top corner.
    const p = ink.path();
    p.moveTo(bx - side * 6, 640);
    p.quadTo(bx + side * -40, 380, bx + side * -70, 70);
    p.lineTo(bx + side * -52, 70);
    p.quadTo(bx + side * -20, 380, bx + side * 22, 640);
    p.close();
    ink.draw(p, ink.fill('#A8763E'));
    for (let i = 0; i < 9; i++) {
      const y = 600 - i * 58;
      const k = i / 9;
      const x = bx + side * -(k * k * 62 + 2) - side * 4;
      ink.c.drawLine(x - 12, y, x + 12, y - 6, ink.stroke('#7E5426', 3));
    }
    // Fronds fanning out at the top, swaying in the wind.
    const tx = bx + side * -62;
    const ty = 72;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.55 + Math.sin(time * 1.4 + i) * 0.05 + wind * 0.0015;
      const len = 120 + (i % 2) * 30;
      const ex = tx + Math.cos(a) * len * 1.2;
      const ey = ty + Math.sin(a) * len * 0.5 + 40;
      const f = ink.path();
      f.moveTo(tx, ty);
      f.quadTo((tx + ex) / 2, Math.min(ty, ey) - 40, ex, ey);
      f.quadTo((tx + ex) / 2 + 10, Math.min(ty, ey) - 10, tx, ty + 10);
      f.close();
      ink.draw(f, ink.fill(i % 2 ? '#2FA65A' : '#3DBF6A'));
    }
    for (let i = 0; i < 3; i++) ink.circle(tx + (i - 1) * 12, ty + 18 + (i % 2) * 6, 10, ink.fill('#7A5230'));
  }
}

function candy(ink: Ink, W: number, time: number, par: number, wind: number) {
  ridge(ink, W, 500 - par * 0.05, 530, 90, 200, ink.linear('c-far', 0, 440, 0, GROUND, ['#C9B6FF', '#A996F0']));
  ridge(ink, W, 1300 - par * 0.1, 585, 50, 140, ink.linear('c-mid', 0, 530, 0, GROUND, ['#9EF0D0', '#6FD8B4']));
  const stripes = ['#FF6FA8', '#FFD23F', '#6FD8FF', '#B57BFF'];
  for (let i = 0; i < 5; i++) {
    const x = ((i + 0.5) * W) / 5 + (hash(i * 6.1) - 0.5) * 40 - par * 0.1;
    const y = 590 + hash(i) * 14;
    const s = 0.6 + hash(i * 3.3) * 0.35;
    const sway = Math.sin(time * 1.5 + i) * 2 + wind * 0.02;
    ink.rrect(x - 3 * s, y - 70 * s, 6 * s, 72 * s, 3 * s, ink.fill('#FFFFFF'));
    const cx = x + sway;
    const cy = y - 82 * s;
    ink.circle(cx, cy, 24 * s, ink.fill(stripes[i % 4]));
    // The swirl.
    const p = ink.path();
    for (let k = 0; k < 40; k++) {
      const a = k * 0.45 + time * 0.5;
      const rr = (k / 40) * 22 * s;
      if (k === 0) p.moveTo(cx, cy);
      else p.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ink.draw(p, ink.stroke('#FFFFFF', 4 * s, 0.85));
    ink.oval(cx - 8 * s, cy - 10 * s, 6 * s, 3.5 * s, ink.fill('#FFFFFF', 0.6));
  }
  // Frosting ground with sprinkles over chocolate.
  ink.rect(-10, GROUND, W + 20, H - GROUND, ink.linear('c-choc', 0, GROUND, 0, H, ['#8A4E2B', '#5E321A']));
  const p = ink.path();
  p.moveTo(-10, GROUND - 6);
  for (let x = -10; x <= W + 10; x += 8) p.lineTo(x, GROUND - 6 + Math.max(0, Math.sin(x / 22)) * 18 + Math.sin(x / 7) * 2);
  p.lineTo(W + 10, GROUND - 14);
  p.lineTo(-10, GROUND - 14);
  p.close();
  ink.draw(p, ink.fill('#FFC2DE'));
  ink.rect(-10, GROUND - 16, W + 20, 6, ink.fill('#FFC2DE'));
  for (let i = 0; i < 26; i++) {
    const x = hash(i * 2.7) * W;
    const y = GROUND - 12 + hash(i * 5.3) * 12;
    ink.c.save();
    ink.c.translate(x, y);
    ink.c.rotate(hash(i) * 180, 0, 0);
    ink.rrect(-4, -1.3, 8, 2.6, 1.3, ink.fill(stripes[i % 4]));
    ink.c.restore();
  }
}

function ground(ink: Ink, W: number, top: string, topDark: string, dirt: string, dirtDark: string, par: number) {
  ink.rect(-10, GROUND, W + 20, H - GROUND, ink.linear('g-dirt', 0, GROUND, 0, H, [dirt, dirtDark]));
  ink.rect(-10, GROUND - 6, W + 20, 26, ink.fill(topDark));
  ink.rect(-10, GROUND - 8, W + 20, 22, ink.fill(top));
  for (let x = -((par * 0.4) % 22) - 22; x < W + 22; x += 22) ink.circle(x, GROUND + 14, 9, ink.fill(top));
  ink.rect(-10, GROUND - 6, W + 20, 4, ink.fill('#FFFFFF', 0.3));
}

/** The canopy across the top that the fruit hangs from (the fruit is drawn in front of it). */
export function drawCanopy(ink: Ink, th: CatchTheme, W: number, time: number, wind: number) {
  if (th.id === 'beach') return; // the palms are part of the scenery
  if (th.id === 'candy') {
    for (let i = 0; i < 9; i++) {
      const x = (i / 8) * W + (hash(i) - 0.5) * 30 + Math.sin(time * 0.8 + i) * 4;
      const y = 50 + hash(i * 3.7) * 40;
      const r = 48 + hash(i * 1.3) * 22;
      ink.circle(x, y + 8, r, ink.fill(i % 2 ? '#F9A8DA' : '#A9D4FF'));
      ink.circle(x - r * 0.25, y - r * 0.2, r * 0.45, ink.fill('#FFFFFF', 0.35));
    }
    return;
  }
  // Orchard: big leafy branches over the top.
  ink.rect(-10, 0, W + 20, 40, ink.fill('#2F8F45'));
  for (let i = 0; i < 12; i++) {
    const x = (i / 11) * W + (hash(i * 2.1) - 0.5) * 30;
    const sway = Math.sin(time * 1.3 + i * 0.7) * 3 + wind * 0.04;
    const y = 40 + hash(i * 9.1) * 50;
    const r = 34 + hash(i * 4.7) * 18;
    ink.circle(x + sway, y, r, ink.fill(i % 2 ? '#2F8F45' : '#3FA155'));
    ink.circle(x + sway - r * 0.3, y - r * 0.3, r * 0.4, ink.fill('#5DC46B', 0.7));
  }
  ink.c.drawLine(-10, 30, W * 0.4, 70, ink.stroke('#7C522F', 10));
  ink.c.drawLine(W + 10, 24, W * 0.62, 76, ink.stroke('#7C522F', 9));
}

export function drawWind(ink: Ink, W: number, time: number, wind: number) {
  const a = Math.min(1, Math.abs(wind) / 70);
  if (a < 0.2) return;
  const dir = Math.sign(wind);
  for (let i = 0; i < 8; i++) {
    const y = 160 + hash(i * 6.6) * 380;
    const len = 50 + hash(i) * 70;
    const span = W + 200;
    const x = ((((time * 520 * dir + hash(i * 3.3) * span) % span) + span) % span) - 100;
    ink.c.drawLine(x, y, x + len * dir, y, ink.stroke('#FFFFFF', 2.5, 0.45 * a));
  }
}

// ---------------- falling things ----------------

export function drawItems(ink: Ink, sim: CatchSim, time: number) {
  for (const it of sim.items) {
    if (it.state === 'gone') continue;
    if (it.state === 'missed') {
      drawMissed(ink, it);
      continue;
    }
    let x = it.x;
    if (it.hang > 0) x += Math.sin(time * 30 + it.id) * 2.5; // wobbling before it drops
    if (it.fast && it.hang <= 0)
      for (let k = 1; k <= 3; k++) ink.circle(x, it.y - k * 16, it.r * (1 - k * 0.22), ink.fill('#FFFFFF', 0.25 - k * 0.06));
    if (it.kind === 'power' && it.power) drawPower(ink, it.power, x, it.y, time, it.r);
    else {
      if (it.kind === 'gold') ink.circle(x, it.y, it.r * 1.8, ink.glow('#FFE45C', 14, 0.55 + 0.2 * Math.sin(time * 8)));
      drawArt(ink, it.art, x, it.y, it.r, it.rot);
      if (it.kind === 'gold' && Math.floor(time * 3 + it.id) % 3 === 0) ink.star(x + it.r * 0.6, it.y - it.r * 0.6, 6, ink.fill('#FFFFFF', 0.9), 4, 0.25);
    }
    // A soft shadow on the ground as it gets close.
    const near = (it.y - SPAWN_Y) / (GROUND - SPAWN_Y);
    if (near > 0.4 && it.hang <= 0) drawShadow(ink, x, GROUND + 4, it.r * near, 0.18 * near);
  }
}

function drawMissed(ink: Ink, it: Item) {
  const a = 1 - it.ground / 0.8;
  ink.c.save();
  ink.c.translate(it.x, GROUND - 2);
  ink.c.scale(1 + it.ground * 0.4, Math.max(0.35, 1 - it.ground * 1.2));
  if (it.kind === 'bad') drawArt(ink, it.art, 0, -it.r * 0.6, it.r, it.rot, a);
  else {
    ink.oval(0, 0, it.r * 1.1, it.r * 0.35, ink.fill(shade(fruitColor(it.art), -0.1), a * 0.85));
    drawArt(ink, it.art, 0, -it.r * 0.4, it.r * 0.9, it.rot, a);
  }
  ink.c.restore();
}

function fruitColor(art: Art) {
  switch (art) {
    case 'pear':
      return '#C8E65C';
    case 'banana':
      return '#FFE45C';
    case 'orange':
      return '#FFA53D';
    case 'grapes':
      return '#9B5CFF';
    case 'melon':
      return '#FF6F7F';
    case 'bonbon':
    case 'lolly':
    case 'donut':
      return '#FF8FC7';
    default:
      return '#FF4D5E';
  }
}

/** Draws one falling thing centered at x, y with radius r (shapes are designed at radius 20). */
export function drawArt(ink: Ink, art: Art, x: number, y: number, r: number, rot: number, alpha = 1) {
  const { c } = ink;
  c.save();
  c.translate(x, y);
  c.rotate(rot, 0, 0);
  c.scale(r / 20, r / 20);
  const shine = () => ink.oval(-7, -8, 5, 3, ink.fill('#FFFFFF', 0.7 * alpha));
  switch (art) {
    case 'apple':
    case 'gold':
    case 'rotten': {
      const stops =
        art === 'gold' ? ['#FFF8C2', '#FFD23F', '#D9921A'] : art === 'rotten' ? ['#B5A36A', '#7E7A3E', '#4E4A26'] : ['#FF9A9A', '#E8343F', '#A3122A'];
      const paint = ink.radial(`f-${art}`, -6, -6, 28, stops, [0, 0.5, 1], alpha);
      ink.circle(-6, 2, 16, paint);
      ink.circle(6, 2, 16, paint);
      ink.circle(0, 6, 15, paint);
      c.drawLine(0, -12, 2, -22, ink.stroke('#6B4226', 3, alpha));
      c.save();
      c.translate(7, -18);
      c.rotate(-30, 0, 0);
      ink.oval(0, 0, 7, 3.5, ink.fill(art === 'rotten' ? '#6E7A3A' : '#4FB861', alpha));
      c.restore();
      if (art === 'rotten') {
        ink.circle(-6, 4, 4, ink.fill('#4A3B1F', alpha));
        ink.circle(7, 9, 3, ink.fill('#4A3B1F', alpha));
        ink.circle(3, -2, 2, ink.fill('#4A3B1F', alpha));
        // A buzzing fly.
        const t = Date.now() / 150;
        const fx = Math.cos(t) * 22;
        const fy = -18 + Math.sin(t * 1.7) * 6;
        ink.oval(fx - 3, fy - 3, 3, 2, ink.fill('#FFFFFF', 0.8 * alpha));
        ink.oval(fx + 3, fy - 3, 3, 2, ink.fill('#FFFFFF', 0.8 * alpha));
        ink.circle(fx, fy, 2.5, ink.fill('#2B2D42', alpha));
      } else shine();
      break;
    }
    case 'pear': {
      const paint = ink.radial('f-pear', -5, -2, 28, ['#F2FFAA', '#C8E65C', '#86B32E'], [0, 0.5, 1], alpha);
      ink.circle(0, 7, 15, paint);
      ink.circle(0, -7, 10, paint);
      c.drawLine(0, -16, 2, -24, ink.stroke('#6B4226', 3, alpha));
      ink.oval(-5, 0, 4, 6, ink.fill('#FFFFFF', 0.45 * alpha));
      break;
    }
    case 'cherry': {
      const p = ink.path();
      p.moveTo(-8, 4);
      p.quadTo(-4, -12, 2, -20);
      p.moveTo(9, 2);
      p.quadTo(6, -12, 2, -20);
      ink.draw(p, ink.stroke('#5E8F2E', 2.5, alpha));
      const paint = ink.radial('f-cherry', -3, -3, 14, ['#FF9AA8', '#E01E3C', '#8E0A22'], [0, 0.5, 1], alpha);
      c.save();
      c.translate(-8, 9);
      ink.circle(0, 0, 10, paint);
      ink.oval(-3, -4, 3, 2, ink.fill('#FFFFFF', 0.7 * alpha));
      c.restore();
      c.save();
      c.translate(9, 7);
      ink.circle(0, 0, 10, paint);
      ink.oval(-3, -4, 3, 2, ink.fill('#FFFFFF', 0.7 * alpha));
      c.restore();
      ink.oval(5, -19, 6, 3, ink.fill('#4FB861', alpha));
      break;
    }
    case 'banana': {
      const p = ink.path();
      p.moveTo(-21, -8);
      p.quadTo(0, 30, 21, -10);
      p.quadTo(2, 12, -21, -8);
      p.close();
      ink.draw(p, ink.fill('#FFD93D', alpha));
      const q = ink.path();
      q.moveTo(-18, -4);
      q.quadTo(0, 20, 18, -6);
      ink.draw(q, ink.stroke('#FFF3A0', 2, alpha));
      ink.circle(-21, -8, 2.5, ink.fill('#6B4A1E', alpha));
      ink.circle(21, -10, 2.5, ink.fill('#6B4A1E', alpha));
      break;
    }
    case 'orange': {
      ink.circle(0, 0, 19, ink.radial('f-orange', -6, -6, 26, ['#FFD08A', '#FF9F1C', '#D96A00'], [0, 0.5, 1], alpha));
      for (let i = 0; i < 8; i++) ink.circle(Math.cos(i * 2.4) * 10, Math.sin(i * 2.4) * 10, 1.2, ink.fill('#E07B0A', alpha));
      ink.oval(3, -19, 6, 3, ink.fill('#4FB861', alpha));
      shine();
      break;
    }
    case 'melon': {
      const outer = ink.path();
      outer.moveTo(-22, -6);
      outer.cubicTo(-22, 24, 22, 24, 22, -6);
      outer.close();
      ink.draw(outer, ink.fill('#3FA155', alpha));
      const inner = ink.path();
      inner.moveTo(-18, -6);
      inner.cubicTo(-18, 18, 18, 18, 18, -6);
      inner.close();
      ink.draw(inner, ink.fill('#FF5D73', alpha));
      ink.rect(-18, -8, 36, 3, ink.fill('#FF8A9A', alpha));
      for (let i = 0; i < 5; i++) ink.oval(-10 + i * 5, 2 + (i % 2) * 5, 1.4, 2.4, ink.fill('#2B2D42', alpha));
      break;
    }
    case 'grapes': {
      const paint = ink.radial('f-grape', -2, -2, 9, ['#D9B3FF', '#9B5CFF', '#5E2BB8'], [0, 0.5, 1], alpha);
      const pts = [
        [-8, -8],
        [0, -9],
        [8, -8],
        [-4, 0],
        [4, 0],
        [-8, 7],
        [8, 7],
        [0, 8],
        [0, 16],
      ];
      for (const [gx, gy] of pts) {
        c.save();
        c.translate(gx, gy);
        ink.circle(0, 0, 7, paint);
        ink.circle(-2, -2, 1.8, ink.fill('#FFFFFF', 0.6 * alpha));
        c.restore();
      }
      c.drawLine(0, -15, 1, -22, ink.stroke('#6B4226', 2.5, alpha));
      ink.oval(6, -19, 6, 3, ink.fill('#4FB861', alpha));
      break;
    }
    case 'bonbon':
    case 'goldCandy': {
      const main = art === 'goldCandy' ? '#FFD23F' : '#FF6FA8';
      ink.poly([-14, 0, -24, -10, -24, 10], ink.fill(shade(main, -0.15), alpha));
      ink.poly([14, 0, 24, -10, 24, 10], ink.fill(shade(main, -0.15), alpha));
      ink.oval(0, 0, 15, 12, ink.radial(`f-${art}`, -5, -5, 20, [shade(main, 0.5), main, shade(main, -0.25)], [0, 0.5, 1], alpha));
      for (let i = -1; i <= 1; i++) c.drawLine(i * 6 - 3, -10, i * 6 + 3, 10, ink.stroke('#FFFFFF', 2.5, 0.7 * alpha));
      shine();
      break;
    }
    case 'lolly': {
      ink.rrect(-2, 6, 4, 18, 2, ink.fill('#FFFFFF', alpha));
      ink.circle(0, -2, 15, ink.fill('#6FD8FF', alpha));
      const p = ink.path();
      for (let k = 0; k < 30; k++) {
        const a = k * 0.5;
        const rr = (k / 30) * 14;
        if (k === 0) p.moveTo(0, -2);
        else p.lineTo(Math.cos(a) * rr, -2 + Math.sin(a) * rr);
      }
      ink.draw(p, ink.stroke('#FF6FA8', 3.5, alpha));
      shine();
      break;
    }
    case 'donut': {
      ink.circle(0, 0, 18, ink.fill('#E0A462', alpha));
      ink.circle(0, -1, 15, ink.fill('#FF9CCB', alpha));
      ink.circle(0, 0, 6, ink.fill('#FFE9F4', alpha));
      ink.circle(0, 0, 5, ink.stroke('#E0A462', 2, alpha));
      const sprinkle = ['#FFFFFF', '#FFD23F', '#6FD8FF', '#3DDC97'];
      for (let i = 0; i < 8; i++) {
        const a = i * 0.8;
        c.save();
        c.translate(Math.cos(a) * 10.5, Math.sin(a) * 10.5 - 1);
        c.rotate(i * 50, 0, 0);
        ink.rrect(-2.5, -0.9, 5, 1.8, 0.9, ink.fill(sprinkle[i % 4], alpha));
        c.restore();
      }
      break;
    }
    case 'cupcake': {
      ink.poly([-13, 2, 13, 2, 9, 20, -9, 20], ink.fill('#6FD8FF', alpha));
      for (let i = -2; i <= 2; i++) c.drawLine(i * 4, 3, i * 3, 19, ink.stroke('#4BB8E0', 1.5, alpha));
      ink.circle(-7, -2, 8, ink.fill('#FFF3F8', alpha));
      ink.circle(7, -2, 8, ink.fill('#FFF3F8', alpha));
      ink.circle(0, -8, 9, ink.fill('#FFFFFF', alpha));
      ink.circle(0, -17, 4.5, ink.fill('#E8343F', alpha));
      ink.oval(-1.5, -18.5, 1.5, 1, ink.fill('#FFFFFF', 0.8 * alpha));
      break;
    }
    case 'rock': {
      const p = ink.path();
      p.moveTo(-18, 8);
      p.cubicTo(-22, -10, -8, -18, 2, -17);
      p.cubicTo(16, -16, 22, -4, 18, 8);
      p.cubicTo(14, 18, -12, 18, -18, 8);
      p.close();
      ink.draw(p, ink.fill('#8C93A8', alpha));
      ink.oval(5, 6, 12, 8, ink.fill('#6E7590', alpha));
      ink.oval(-6, -7, 6, 3.5, ink.fill('#FFFFFF', 0.35 * alpha));
      c.drawLine(-3, -2, 5, 6, ink.stroke('#5C627A', 2, alpha));
      break;
    }
    case 'cone': {
      ink.oval(0, 0, 13, 19, ink.fill('#8A5A2B', alpha));
      for (let row = -3; row <= 3; row++)
        for (let col = -1; col <= 1; col++) {
          const sx = col * 8 + (row % 2 ? 4 : 0);
          if (Math.abs(sx) > 11 - Math.abs(row) * 1.5) continue;
          ink.poly([sx - 4, row * 5, sx + 4, row * 5, sx, row * 5 + 5], ink.fill('#B07A3E', alpha));
        }
      c.drawLine(0, -19, 0, -24, ink.stroke('#5E3B1C', 3, alpha));
      break;
    }
    case 'coconut': {
      ink.circle(0, 0, 19, ink.radial('f-coco', -6, -6, 26, ['#A47148', '#7A4E2C', '#4E2F18'], [0, 0.5, 1], alpha));
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63;
        c.drawLine(Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a + 0.3) * 19, Math.sin(a + 0.3) * 19, ink.stroke('#5E3B1C', 1.6, alpha));
      }
      ink.circle(-5, -4, 2.6, ink.fill('#2E1A0C', alpha));
      ink.circle(4, -4, 2.6, ink.fill('#2E1A0C', alpha));
      ink.circle(0, 4, 2.6, ink.fill('#2E1A0C', alpha));
      break;
    }
    case 'thorn': {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ink.poly([Math.cos(a - 0.2) * 13, Math.sin(a - 0.2) * 13, Math.cos(a) * 24, Math.sin(a) * 24, Math.cos(a + 0.2) * 13, Math.sin(a + 0.2) * 13], ink.fill('#2E7D44', alpha));
      }
      ink.circle(0, 0, 15, ink.fill('#3FA155', alpha));
      ink.circle(-5, -3, 2.5, ink.fill('#1E3A26', alpha));
      ink.circle(5, -3, 2.5, ink.fill('#1E3A26', alpha));
      c.drawLine(-5, 6, 5, 5, ink.stroke('#1E3A26', 2, alpha));
      break;
    }
  }
  c.restore();
}

// ---------------- the creature and basket ----------------

export function drawHero(ink: Ink, sim: CatchSim, img: SkImage | null) {
  const b = sim.basket;
  drawShadow(ink, b.x, GROUND + 6, 58, 0.3);
  const blink = sim.hurt > 0 && Math.floor(sim.hurt * 12) % 2 === 0;
  const lost = sim.state === 'lost';
  const won = sim.state === 'won';
  const hop = won ? -Math.abs(Math.sin(sim.endTime * 7)) * 24 : 0;
  const { c } = ink;
  c.save();
  c.translate(b.x, HERO_Y + 34 + hop);
  c.rotate(b.rot * 0.6 + (lost ? Math.min(80, sim.endTime * 120) : 0), 0, 0);
  c.scale(1 / Math.max(0.7, b.sy) * 0.98, b.sy);
  // The creature stands behind the basket, holding it up.
  drawCreature(ink, img, { x: 0, y: -42, w: HERO_W, alpha: blink ? 0.35 : 1, flip: b.vx < -40 });
  // Woven basket.
  const bw = BASKET_W;
  const top = RIM_Y - (HERO_Y + 34);
  for (let i = 0; i < sim.pile.length; i++) drawArt(ink, sim.pile[i], (i - (sim.pile.length - 1) / 2) * 22, top - 4 - (i % 2) * 5, 13, i * 25);
  const body = ink.path();
  body.moveTo(-bw / 2, top);
  body.lineTo(bw / 2, top);
  body.lineTo(bw / 2 - 12, top + 46);
  body.quadTo(0, top + 54, -bw / 2 + 12, top + 46);
  body.close();
  ink.draw(body, ink.linear('basket', 0, top, 0, top + 54, ['#E8B26A', '#C98A3E', '#9C6428']));
  for (let i = 1; i < 4; i++) c.drawLine(-bw / 2 + 3 + i * 3, top + i * 12, bw / 2 - 3 - i * 3, top + i * 12, ink.stroke('#8A5420', 2, 0.6));
  for (let i = -3; i <= 3; i++) c.drawLine(i * 14, top + 2, i * 11, top + 48, ink.stroke('#8A5420', 1.6, 0.45));
  ink.rrect(-bw / 2 - 6, top - 7, bw + 12, 13, 6.5, ink.fill('#B57A35'));
  ink.rrect(-bw / 2 - 2, top - 5, bw + 4, 4, 2, ink.fill('#F2CB8A', 0.8));
  c.restore();
  if (sim.shield) drawShieldBubble(ink, b.x, HERO_Y - 10, 82, sim.time);
  if (sim.magnet > 0)
    for (let i = 0; i < 3; i++) {
      const a = sim.time * 4 + (i * Math.PI * 2) / 3;
      ink.star(b.x + Math.cos(a) * 80, HERO_Y - 10 + Math.sin(a) * 30, 6, ink.fill('#FF6B6B', sim.magnet < 2 ? 0.5 : 1), 4, 0.35);
    }
}

/** A cool blue tint while time is slowed down. */
export function drawSlowTint(ink: Ink, sim: CatchSim, W: number) {
  if (sim.slow <= 0) return;
  const a = Math.min(1, sim.slow) * 0.16;
  ink.rect(0, 0, W, H, ink.fill('#5CB8FF', a));
  ink.rect(0, 0, W, H, ink.stroke(rgba('#FFFFFF', 0.6), 10, Math.min(1, sim.slow)));
}
