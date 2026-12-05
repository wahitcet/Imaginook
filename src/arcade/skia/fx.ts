import type { Ink } from './ink';

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'dot' | 'puff' | 'spark' | 'ring' | 'confetti' | 'bubble';
  spin: number;
  fall: number;
  /** How much of the camera scroll the particle follows (0 = stays on screen, 1 = sticks to the world). */
  drift: number;
};
export type Pop = { x: number; y: number; text: string; color: string; life: number; size: number };

const CONFETTI = ['#FF5A6E', '#FFD23F', '#3DDC97', '#4CC9F0', '#B57BFF', '#FF8FC7'];

/**
 * Game juice shared by the Skia arcade games: dust puffs, sparks, rings, confetti, bubbles and floating
 * "+10" texts. Plain numbers stepped with the world and drawn with drawFx().
 */
export class Fx {
  parts: Particle[] = [];
  pops: Pop[] = [];
  /** Screen shake strength (decays by itself). */
  shake = 0;
  /** A full-screen flash of this color, fading out. */
  flash = 0;
  flashColor = '#FFFFFF';

  /**
   * Moves everything on. `scrollX`/`scrollY` are how far the camera moved this frame, so particles left in
   * the world move with it (each by its own drift).
   */
  step(dt: number, scrollX = 0, scrollY = 0) {
    this.shake = Math.max(0, this.shake - dt * 40);
    this.flash = Math.max(0, this.flash - dt);
    for (const p of this.parts) {
      p.life += dt;
      p.x += p.vx * dt - scrollX * p.drift;
      p.y += p.vy * dt - scrollY * p.drift;
      p.vy += p.fall * dt;
      if (p.kind === 'puff') {
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
      if (p.kind === 'bubble') p.x += Math.sin(p.life * 6 + p.spin) * 30 * dt;
      p.spin += dt * 8;
    }
    if (this.parts.length) this.parts = this.parts.filter((p) => p.life < p.max);
    for (const p of this.pops) {
      p.life += dt;
      p.y -= 50 * dt;
    }
    if (this.pops.length) this.pops = this.pops.filter((p) => p.life < 0.9);
  }

  /** Moves every particle and text by dx, dy (when a game's camera jumps). */
  shift(dx: number, dy: number) {
    for (const p of this.parts) {
      p.x += dx;
      p.y += dy;
    }
    for (const p of this.pops) {
      p.x += dx;
      p.y += dy;
    }
  }

  hit(strength = 14, color = '#FF4D6D') {
    this.shake = strength;
    this.flash = 0.35;
    this.flashColor = color;
  }

  text(x: number, y: number, text: string, color = '#FFE45C', size = 24) {
    this.pops.push({ x, y, text, color, life: 0, size });
  }

  puffs(x: number, y: number, n: number, scale = 1, color = '#FFFFFF', drift = 0.8) {
    for (let i = 0; i < n; i++)
      this.parts.push({
        x: x + (Math.random() - 0.5) * 30 * scale,
        y: y - 4,
        vx: (Math.random() - 0.5) * 160 * scale,
        vy: -30 - Math.random() * 60,
        life: 0,
        max: 0.35 + Math.random() * 0.25,
        size: (8 + Math.random() * 8) * scale,
        color,
        kind: 'puff',
        spin: 0,
        fall: 0,
        drift,
      });
  }

  sparks(x: number, y: number, color: string, n: number, speed = 1, drift = 0.4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (120 + Math.random() * 260) * speed;
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 80,
        life: 0,
        max: 0.4 + Math.random() * 0.3,
        size: 3 + Math.random() * 5,
        color,
        kind: Math.random() < 0.4 ? 'spark' : 'dot',
        spin: Math.random() * 6,
        fall: 600,
        drift,
      });
    }
  }

  ring(x: number, y: number, color = '#FFFFFF', size = 60, drift = 0.4) {
    this.parts.push({ x, y, vx: 0, vy: 0, life: 0, max: 0.4, size, color, kind: 'ring', spin: 0, fall: 0, drift });
  }

  confetti(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++)
      this.parts.push({
        x: x + (Math.random() - 0.5) * 80,
        y,
        vx: (Math.random() - 0.5) * 500,
        vy: -200 - Math.random() * 400,
        life: 0,
        max: 1.6 + Math.random(),
        size: 6 + Math.random() * 6,
        color: CONFETTI[i % CONFETTI.length],
        kind: 'confetti',
        spin: Math.random() * 6,
        fall: 700,
        drift: 0,
      });
  }

  /** Rising air bubbles (underwater games). */
  bubbles(x: number, y: number, n: number, drift = 0.5) {
    for (let i = 0; i < n; i++)
      this.parts.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: 0,
        vy: -60 - Math.random() * 80,
        life: 0,
        max: 0.9 + Math.random() * 0.8,
        size: 3 + Math.random() * 6,
        color: '#FFFFFF',
        kind: 'bubble',
        spin: Math.random() * 6,
        fall: -40,
        drift,
      });
  }
}

export function drawFx(ink: Ink, fx: Fx) {
  for (const p of fx.parts) {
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
      case 'bubble':
        ink.circle(p.x, p.y, p.size, ink.stroke('#FFFFFF', 1.6, Math.min(1, a * 2) * 0.8));
        ink.circle(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.25, ink.fill('#FFFFFF', a * 0.8));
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
  for (const p of fx.pops) {
    const a = Math.min(1, 2.2 - p.life * 2.4);
    ink.text(p.text, p.x, p.y, p.size * (0.85 + Math.min(p.life * 5, 0.3)), p.color, 'center', a);
  }
}

/** A random offset for screen shake: translate the world by it before drawing. */
export function shakeOffset(fx: Fx): [number, number] {
  if (fx.shake <= 0) return [0, 0];
  return [(Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake];
}
