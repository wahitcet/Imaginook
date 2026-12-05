import type { SkImage } from '@shopify/react-native-skia';

import type { Fx } from './fx';
import { rgba, type Ink } from './ink';

/**
 * Shared pieces every Skia arcade game draws the same way, so the games look like one family:
 * the spinning star, power-up bubbles, the creature, and the heads-up display.
 * HUD coordinates are in the game's world units with the top of the screen at y = 0.
 */

export const HUD_INK = '#2B1D52';

/** The golden collectible star, with a slow 3D spin and an occasional glint. */
export function drawStar(ink: Ink, x: number, y: number, t: number, r: number) {
  const spin = Math.cos(t * 2.6);
  ink.circle(x, y, r * 1.6, ink.glow('#FFE45C', 10, 0.45));
  ink.c.save();
  ink.c.translate(x, y);
  ink.c.scale(Math.max(0.2, Math.abs(spin)), 1);
  ink.star(0, 0, r + 2, ink.fill('#E89B1F'));
  ink.c.scale(r / 17, r / 17);
  ink.star(0, 0, 17, ink.radial('star', -4, -6, 24, ['#FFF7B0', '#FFD23F', '#FFB21F'], [0, 0.45, 1]));
  ink.c.restore();
  ink.star(x - 2 * (r / 17), y - 3 * (r / 17), r * 0.35, ink.fill('#FFFFFF', 0.55));
  const g = (t * 0.7) % 3;
  if (g < 0.3) {
    const a = Math.sin((g / 0.3) * Math.PI);
    ink.star(x + r * 0.6, y - r * 0.6, 7 * a + 0.1, ink.fill('#FFFFFF', a), 4, 0.25);
  }
}

export type PowerKind = 'shield' | 'magnet' | 'heart' | 'slow' | 'double' | 'bolt' | 'air' | 'clock';

export const POWER_COLOR: Record<PowerKind, string> = {
  shield: '#5CD6FF',
  magnet: '#FF6B6B',
  heart: '#FF5A7A',
  slow: '#3DDC97',
  double: '#B57BFF',
  bolt: '#FFC93C',
  air: '#7FDBFF',
  clock: '#FF9F43',
};

/** A floating power-up: a glowing bubble with a drawn icon inside. */
export function drawPower(ink: Ink, kind: PowerKind, x: number, y: number, t: number, r = 24) {
  const col = POWER_COLOR[kind];
  ink.circle(x, y, r * 1.4, ink.glow(col, 14, 0.5 + 0.2 * Math.sin(t * 6)));
  ink.circle(x, y, r, ink.fill('#FFFFFF', 0.92));
  ink.circle(x, y, r, ink.stroke(col, 3));
  const k = r / 24;
  ink.c.save();
  ink.c.translate(x, y);
  ink.c.scale(k, k);
  switch (kind) {
    case 'shield':
      ink.circle(0, 0, 13, ink.fill(col, 0.85));
      ink.oval(-4, -5, 5, 3, ink.fill('#FFFFFF'));
      break;
    case 'magnet': {
      const p = ink.path();
      p.moveTo(-11, -10);
      p.lineTo(-11, 1);
      p.cubicTo(-11, 14, 11, 14, 11, 1);
      p.lineTo(11, -10);
      ink.draw(p, ink.stroke('#FF5A6E', 8));
      ink.c.drawLine(-11, -11, -11, -6, ink.stroke('#E8EEFF', 8));
      ink.c.drawLine(11, -11, 11, -6, ink.stroke('#E8EEFF', 8));
      break;
    }
    case 'heart':
      ink.heart(0, 1, 12, ink.fill(col));
      ink.oval(-5, -4, 3, 2, ink.fill('#FFFFFF', 0.7));
      break;
    case 'slow':
      // A little snail shell spiral.
      ink.circle(0, 0, 12, ink.fill(col));
      ink.circle(1, 1, 7, ink.stroke('#FFFFFF', 2.5));
      ink.circle(2, 2, 2.5, ink.fill('#FFFFFF'));
      break;
    case 'double':
      ink.text('x2', 0, 8, 22, col);
      break;
    case 'bolt':
      ink.poly([3, -14, -9, 3, -1, 3, -4, 14, 9, -3, 1, -3], ink.fill('#FFB21F'));
      break;
    case 'air':
      ink.circle(-4, 3, 8, ink.stroke(col, 2.5));
      ink.circle(6, -6, 5, ink.stroke(col, 2.5));
      ink.circle(-6, 0, 2, ink.fill('#FFFFFF'));
      break;
    case 'clock':
      ink.circle(0, 0, 12, ink.fill(col));
      ink.circle(0, 0, 12, ink.stroke('#FFFFFF', 2));
      ink.c.drawLine(0, 0, 0, -8, ink.stroke('#FFFFFF', 2.5));
      ink.c.drawLine(0, 0, 6, 2, ink.stroke('#FFFFFF', 2.5));
      break;
  }
  ink.c.restore();
  ink.oval(x - 9 * k, y - 12 * k, 7 * k, 4 * k, ink.fill('#FFFFFF', 0.8));
}

export type CreaturePose = {
  /** Center of the drawing. */
  x: number;
  y: number;
  w: number;
  /** Squash and stretch (1 = normal). */
  sx?: number;
  sy?: number;
  /** Degrees. */
  rot?: number;
  alpha?: number;
  /** Mirror it to face left. */
  flip?: boolean;
};

/** The creature drawing is wider than tall (room for wings): its height for a given width. */
export const creatureH = (w: number) => w * (250 / 320);

/** Draws the child's creature image (or a simple stand-in while it is being photographed). */
export function drawCreature(ink: Ink, img: SkImage | null, pose: CreaturePose) {
  const { c } = ink;
  const h = creatureH(pose.w);
  c.save();
  c.translate(pose.x, pose.y);
  c.rotate(pose.rot ?? 0, 0, 0);
  c.scale((pose.sx ?? 1) * (pose.flip ? -1 : 1), pose.sy ?? 1);
  if (img) ink.image(img, -pose.w / 2, -h / 2, pose.w, h, pose.alpha ?? 1);
  else {
    ink.circle(0, 0, pose.w * 0.28, ink.fill('#B57BFF', pose.alpha ?? 1));
    ink.circle(-pose.w * 0.08, -pose.w * 0.05, pose.w * 0.055, ink.fill('#FFFFFF'));
    ink.circle(pose.w * 0.08, -pose.w * 0.05, pose.w * 0.055, ink.fill('#FFFFFF'));
  }
  c.restore();
}

/** A soft shadow ellipse under something. */
export function drawShadow(ink: Ink, x: number, y: number, rx: number, alpha = 0.25) {
  ink.oval(x, y, rx, rx * 0.24, ink.glow('#000000', 5, alpha));
}

/** A shimmering protective bubble around a point. */
export function drawShieldBubble(ink: Ink, x: number, y: number, r: number, t: number, color = '#5CD6FF') {
  const pulse = 1 + Math.sin(t * 5) * 0.04;
  ink.c.save();
  ink.c.translate(x, y);
  ink.c.scale(r * pulse, r * pulse);
  ink.circle(0, 0, 1, ink.radial(`bubble-${color}`, 0, 0, 1, [rgba(color, 0), rgba(color, 0.4)], [0.55, 1]));
  ink.c.restore();
  ink.circle(x, y, r * pulse, ink.stroke('#E0F8FF', 3, 0.9));
  ink.oval(x - r * 0.38, y - r * 0.52, r * 0.2, r * 0.1, ink.fill('#FFFFFF', 0.7));
}

// ---------- heads-up display ----------

export function drawHearts(ink: Ink, hearts: number, max: number, justLost = false) {
  for (let i = 0; i < max; i++) {
    const x = 26 + i * 34;
    const full = i < hearts;
    const pop = justLost && i === hearts ? 1.3 : 1;
    ink.heart(x, 30, 13 * pop, ink.fill(HUD_INK, 0.35));
    ink.heart(x, 28, 12 * pop, full ? ink.fill('#FF5A7A') : ink.fill('#FFFFFF', 0.45));
    if (full) ink.oval(x - 5, 23, 3.2, 2, ink.fill('#FFFFFF', 0.75));
  }
}

/** A progress bar at the top center with a flag at the end (0..1). */
export function drawProgress(ink: Ink, W: number, progress: number, color = '#B57BFF') {
  const p = Math.max(0, Math.min(1, progress));
  const bw = Math.min(170, W * 0.38);
  const bx = W / 2 - bw / 2;
  ink.rrect(bx, 20, bw, 14, 7, ink.fill(HUD_INK, 0.35));
  ink.rrect(bx + 2, 22, Math.max(10, (bw - 4) * p), 10, 5, ink.linear('progress', 0, 0, 200, 0, ['#FFE45C', '#FF9F43']));
  ink.circle(bx + 2 + (bw - 4) * p, 27, 9, ink.fill('#FFFFFF'));
  ink.circle(bx + 2 + (bw - 4) * p, 27, 5, ink.fill(color));
  ink.rect(bx + bw + 4, 12, 3, 24, ink.fill('#FFFFFF'));
  ink.poly([bx + bw + 7, 12, bx + bw + 22, 17, bx + bw + 7, 22], ink.fill('#FF5A6E'));
}

/** Stars collected, top right: "12/40" (or just "12" without a total). */
export function drawStarCount(ink: Ink, W: number, got: number, total?: number) {
  const label = total === undefined ? `${got}` : `${got}/${total}`;
  const font = ink.font;
  const tw = font ? (font.setSize(24), font.getTextWidth(label)) : 40;
  const x = W - 16 - tw;
  drawStar(ink, x - 18, 27, 0, 13);
  ink.text(label, x, 37, 24, '#FFFFFF', 'left');
}

/** A big label under the star counter, e.g. a combo "x3" or a timer. */
export function drawCorner(ink: Ink, W: number, text: string, color = '#FFE45C', y = 70, size = 26) {
  ink.text(text, W - 46, y, size, color);
}

/** The level name, fading in and out during the first seconds. */
export function drawTitle(ink: Ink, W: number, title: string, time: number, y = 200) {
  if (time >= 2.4) return;
  const a = Math.min(1, time * 3, (2.4 - time) * 2);
  ink.text(title, W / 2, y, 40, '#FFFFFF', 'center', Math.max(0, a));
}

/** A hint bubble near the top; `life` is how long it has been shown (it lasts 3.2 s). */
export function drawHint(ink: Ink, W: number, text: string, life: number, y = 110) {
  const a = Math.max(0, Math.min(1, life * 4, (3.2 - life) * 2));
  if (a <= 0) return;
  const font = ink.font;
  const tw = font ? (font.setSize(22), font.getTextWidth(text)) : 200;
  const size = Math.min(22, (22 * (W - 56)) / tw);
  const bw = Math.min(W - 24, (tw * size) / 22 + 36);
  ink.rrect(W / 2 - bw / 2, y, bw, 46, 23, ink.fill(HUD_INK, 0.65 * a));
  ink.text(text, W / 2, y + 23 + size * 0.36, size, '#FFFFFF', 'center', a);
}

/** The hit flash and a soft vignette over the whole screen. */
export function drawOverlays(ink: Ink, fx: Fx, W: number, H: number) {
  if (fx.flash > 0) ink.rect(0, 0, W, H, ink.fill(fx.flashColor, fx.flash * 0.6));
  ink.c.save();
  ink.c.translate(W / 2, H / 2);
  ink.c.scale(Math.max(W, H) * 0.75, Math.max(W, H) * 0.75);
  ink.circle(0, 0, 1.5, ink.radial('vignette', 0, 0, 1, [rgba('#000000', 0), rgba('#000000', 0), rgba('#1A1033', 0.25)], [0, 0.7, 1]));
  ink.c.restore();
}

/** Same numbers every frame for the same n: for scenery that must not flicker. */
export function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth 1D noise between 0 and 1. */
export function noise(x: number) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
}
