import type { GameSfx } from '../audio';
import { Fx } from '../skia/fx';
import { STACK_LEVELS, type StackHint, type StackLevel } from './worlds';

/** World units: the screen is 720 tall. The base's top is here; floors stack upward (smaller y). */
export const H = 720;
export const BASE_Y = 600;
export const FLOOR_H = 44;
/** Gap between the tower top and the bottom of the block waiting to drop. */
const HOVER = 120;
/** A block thinner than this cannot hold a floor: it falls. */
const MIN_W = 24;
const GRAVITY = 2600;
export const HERO_W = 70;
export const MAX_HEARTS = 3;
/** Rope length of the crane. */
export const ROPE = 150;

export type Floor = { x: number; w: number; y: number; kind: number; star: boolean; squash: number; glow: number };
export type Debris = { x: number; y: number; w: number; vx: number; vy: number; rot: number; vr: number; kind: number; life: number };
export type Mover = {
  x: number;
  w: number;
  /** Top of the block. */
  y: number;
  dir: number;
  kind: number;
  star: boolean;
  mode: 'slide' | 'crane';
  falling: boolean;
  vx: number;
  vy: number;
  rot: number;
  /** Crane trolley position and swing clock. */
  trolley: number;
  swing: number;
  prevX: number;
};

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The tower world as plain numbers; the drawing code only reads it. */
export class StackSim {
  level: StackLevel;
  w: number;
  time = 0;
  floors: Floor[] = [];
  debris: Debris[] = [];
  mover: Mover | null = null;
  /** Seconds until a new block is handed out after a miss. */
  waiting = 0;
  camY = 0;
  hearts = MAX_HEARTS;
  perfects = 0;
  /** Bonus stars caught on star floors (count like extra perfect drops). */
  bonus = 0;
  streak = 0;
  score = 0;
  wind = 0;
  wobble = 0;
  hurt = 0;
  state: 'run' | 'won' | 'lost' = 'run';
  endTime = 0;
  fx = new Fx();
  events: GameSfx[] = [];
  hint: { key: StackHint; life: number } | null = null;
  praise: { text: 'perfect' | 'great' | 'grow'; life: number } | null = null;
  hero = { x: 0, y: BASE_Y, fromX: 0, fromY: 0, hop: -1, cheer: 0, wob: 0 };
  private rand: () => number;
  private hintsShown = 0;

  constructor(levelIndex: number, width: number) {
    this.level = STACK_LEVELS[levelIndex];
    this.w = width;
    this.rand = rng(this.level.seed * 7919);
    // The base: a wide foundation the first block lands on.
    this.floors.push({ x: width / 2, w: Math.min(width - 40, this.level.startW + 70), y: BASE_Y, kind: -1, star: false, squash: 0, glow: 0 });
    this.hero.x = width / 2 + 60;
    this.spawn();
  }

  get placed() {
    return this.floors.length - 1;
  }

  get top() {
    return this.floors[this.floors.length - 1];
  }

  get progress() {
    return Math.min(1, this.placed / this.level.goal);
  }

  get credit() {
    return this.perfects + this.bonus;
  }

  /** 1 star for finishing, 2 for many perfect drops, 3 for nearly all. */
  get levelStars(): 0 | 1 | 2 | 3 {
    if (this.state !== 'won') return 0;
    const k = this.credit / this.level.goal;
    return k >= 0.65 ? 3 : k >= 0.35 ? 2 : 1;
  }

  get goalY() {
    return BASE_Y - this.level.goal * FLOOR_H;
  }

  private spawn() {
    const n = this.placed + 1;
    const lv = this.level;
    const top = this.top;
    const mode = lv.mode === 'mix' ? (n % 2 === 0 ? 'crane' : 'slide') : lv.mode;
    const w = top.kind === -1 ? lv.startW : top.w;
    const fromLeft = n % 2 === 1;
    this.mover = {
      x: fromLeft ? w / 2 + 10 : this.w - w / 2 - 10,
      w,
      y: top.y - HOVER - FLOOR_H,
      dir: fromLeft ? 1 : -1,
      kind: n,
      star: lv.starEvery > 0 && n % lv.starEvery === 0,
      mode,
      falling: false,
      vx: 0,
      vy: 0,
      rot: 0,
      trolley: fromLeft ? this.w * 0.2 : this.w * 0.8,
      swing: this.rand() * 6,
      prevX: 0,
    };
    this.mover.prevX = this.mover.x;
    this.wind = lv.wind ? lv.wind * (0.6 + this.rand() * 0.4) * (this.rand() < 0.5 ? -1 : 1) : 0;
  }

  tap() {
    const m = this.mover;
    if (this.state !== 'run' || !m || m.falling || this.time < 0.3) return;
    m.falling = true;
    m.vy = 280;
    m.vx = m.mode === 'crane' ? m.vx : 0;
    this.events.push('whoosh');
    // The creature jumps as the block comes down, and lands on top of it.
    const h = this.hero;
    h.fromX = h.x;
    h.fromY = h.y;
    h.hop = 0;
    this.events.push('jump');
  }

  step(dt: number) {
    this.time += dt;
    this.fx.step(dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.wobble = Math.max(0, this.wobble - dt * 1.5);
    if (this.praise) {
      this.praise.life += dt;
      if (this.praise.life > 1.1) this.praise = null;
    }
    for (const f of this.floors) {
      f.squash = Math.max(0, f.squash - dt * 5);
      f.glow = Math.max(0, f.glow - dt * 1.5);
    }

    // Hints for this level's new idea.
    const next = this.level.hints[this.hintsShown];
    if (next && this.placed >= next[0] && this.state === 'run') {
      this.hint = { key: next[1], life: 0 };
      this.hintsShown++;
    }
    if (this.hint) {
      this.hint.life += dt;
      if (this.hint.life > 3.2) this.hint = null;
    }

    this.stepHero(dt);
    this.stepDebris(dt);

    // The camera keeps the tower top in the lower middle of the screen.
    const target = Math.min(0, this.top.y - 430);
    this.camY += (target - this.camY) * Math.min(1, dt * 3);

    if (this.state !== 'run') {
      this.endTime += dt;
      if (this.state === 'won' && this.endTime < 1.6 && Math.random() < dt * 5) {
        // Fireworks over the finished tower.
        const fx = 40 + Math.random() * (this.w - 80);
        const fy = this.top.y - 120 - Math.random() * 220;
        const colors = ['#FF5A6E', '#FFD23F', '#3DDC97', '#4CC9F0', '#B57BFF'];
        this.fx.sparks(fx, fy, colors[Math.floor(Math.random() * colors.length)], 22, 1.2, 0);
        this.fx.ring(fx, fy, '#FFFFFF', 70, 0);
      }
      return;
    }

    if (this.waiting > 0) {
      this.waiting -= dt;
      if (this.waiting <= 0) this.spawn();
      return;
    }
    const m = this.mover;
    if (!m) return;
    if (!m.falling) this.moveBlock(m, dt);
    else this.fall(m, dt);
  }

  private moveBlock(m: Mover, dt: number) {
    const lv = this.level;
    m.prevX = m.x;
    if (m.mode === 'slide') {
      let speed = lv.speed;
      if (lv.tricky) {
        speed *= 1.05 + 0.5 * Math.sin(this.time * 1.9 + m.kind);
        // Now and then it turns around by surprise (never right at the edges).
        if (this.rand() < dt * 0.35 && m.x > m.w / 2 + 50 && m.x < this.w - m.w / 2 - 50) m.dir *= -1;
      }
      m.x += m.dir * speed * dt;
      const lo = m.w / 2 + 8;
      const hi = this.w - m.w / 2 - 8;
      if (m.x < lo) {
        m.x = lo;
        m.dir = 1;
      } else if (m.x > hi) {
        m.x = hi;
        m.dir = -1;
      }
      m.vx = 0;
    } else {
      // A trolley glides along the crane arm and the block swings below it.
      let speed = lv.speed * 0.75;
      if (lv.tricky) speed *= 1 + 0.45 * Math.sin(this.time * 1.6 + m.kind);
      m.trolley += m.dir * speed * dt;
      if (m.trolley < this.w * 0.18) {
        m.trolley = this.w * 0.18;
        m.dir = 1;
      } else if (m.trolley > this.w * 0.82) {
        m.trolley = this.w * 0.82;
        m.dir = -1;
      }
      m.swing += dt;
      const angle = 0.32 * Math.sin(m.swing * 2.3);
      m.x = m.trolley + Math.sin(angle) * ROPE * 0.7;
      m.rot = (angle * 180) / Math.PI;
      m.vx = dt > 0 ? (m.x - m.prevX) / dt : 0;
    }
    // Follow the tower as it grows.
    m.y += (this.top.y - HOVER - FLOOR_H - m.y) * Math.min(1, dt * 6);
  }

  private fall(m: Mover, dt: number) {
    m.vy += GRAVITY * dt;
    m.vx += this.wind * dt * 2.2;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.rot *= Math.max(0, 1 - dt * 12);
    const top = this.top;
    if (m.y + FLOOR_H >= top.y) this.land(m, top);
  }

  private land(m: Mover, top: Floor) {
    const lv = this.level;
    m.y = top.y - FLOOR_H;
    const dx = m.x - top.x;
    const isFirst = top.kind === -1;
    const tol = isFirst ? lv.tol * 1.6 : lv.tol;
    let x = m.x;
    let w = m.w;
    let perfect = false;
    if (Math.abs(dx) <= tol && !isFirst) {
      perfect = true;
      x = top.x;
      w = top.w;
    } else if (isFirst && Math.abs(dx) <= tol) {
      perfect = true;
      x = top.x;
    } else {
      const l = Math.max(m.x - m.w / 2, top.x - top.w / 2);
      const r = Math.min(m.x + m.w / 2, top.x + top.w / 2);
      const overlap = r - l;
      if (overlap < MIN_W) {
        this.miss(m);
        return;
      }
      x = (l + r) / 2;
      w = overlap;
      // The part hanging over the edge is cut off and tumbles down.
      const cutW = m.w - overlap;
      if (cutW > 1) {
        const right = m.x > top.x;
        const cx = right ? r + cutW / 2 : l - cutW / 2;
        this.debris.push({ x: cx, y: m.y, w: cutW, vx: (right ? 1 : -1) * (60 + Math.random() * 60), vy: -80, rot: 0, vr: (right ? 1 : -1) * (160 + Math.random() * 120), kind: m.kind, life: 0 });
        this.fx.puffs(right ? r : l, m.y + FLOOR_H / 2, 6, 0.9, '#FFFFFF', 0);
      }
    }

    if (perfect) {
      this.streak += 1;
      this.perfects += 1;
      // Perfect streaks win back some of the lost width.
      let grew = false;
      if (this.streak >= 3 && w < lv.startW) {
        w = Math.min(lv.startW, w + 10);
        grew = true;
      }
      const mult = Math.min(5, this.streak);
      this.addScore(20 * mult, x, m.y - 14, '#FFE45C');
      this.fx.ring(x, m.y + FLOOR_H / 2, '#FFFFFF', Math.max(80, w * 0.7), 0);
      this.fx.sparks(x, m.y, '#FFE45C', 12, 1, 0);
      this.events.push(grew ? 'power' : 'coin');
      this.praise = { text: grew ? 'grow' : this.streak >= 2 ? 'great' : 'perfect', life: 0 };
      this.hero.cheer = 1;
    } else {
      this.streak = 0;
      this.addScore(10, x, m.y - 14, '#FFFFFF');
      this.events.push('land');
      this.wobble = Math.min(1, 0.35 + Math.abs(dx) / 120);
      this.hero.wob = 1;
    }
    if (m.star) {
      if (perfect) {
        this.bonus += 1;
        this.addScore(50, x, m.y - 44, '#FFD23F');
        this.fx.sparks(x, m.y + FLOOR_H / 2, '#FFD23F', 18, 1.2, 0);
        this.events.push('star');
      } else this.fx.puffs(x, m.y + FLOOR_H / 2, 5, 0.7, '#FFE9A0', 0);
    }

    this.floors.push({ x, w, y: m.y, kind: m.kind, star: m.star && perfect, squash: 1, glow: perfect ? 1 : 0 });
    this.fx.puffs(x - w / 2, m.y + FLOOR_H, 3, 0.7, '#FFFFFF', 0);
    this.fx.puffs(x + w / 2, m.y + FLOOR_H, 3, 0.7, '#FFFFFF', 0);
    this.mover = null;

    if (this.placed >= lv.goal) {
      this.state = 'won';
      const bonus = 100 + this.hearts * 50;
      this.score += bonus;
      this.events.push('clear');
      this.fx.text(this.w / 2, this.top.y - 160, `+${bonus}`, '#FFE45C', 40);
      this.fx.confetti(this.w / 2, this.camY - 10, 40);
    } else this.spawn();
  }

  private miss(m: Mover) {
    // The whole block slips off and falls.
    this.debris.push({ x: m.x, y: m.y, w: m.w, vx: m.x > this.top.x ? 120 : -120, vy: -60, rot: 0, vr: m.x > this.top.x ? 220 : -220, kind: m.kind, life: 0 });
    this.mover = null;
    this.streak = 0;
    this.hearts -= 1;
    this.hurt = 1;
    this.hero.wob = 1.4;
    this.wobble = 1;
    this.fx.hit(14, '#FF4D6D');
    this.events.push('hurt');
    if (this.hearts <= 0) {
      this.state = 'lost';
      this.events.push('fail');
    } else this.waiting = 0.7;
  }

  private addScore(n: number, x: number, y: number, color: string) {
    this.score += n;
    this.fx.text(x, y, `+${n}`, color);
  }

  private stepHero(dt: number) {
    const h = this.hero;
    const top = this.top;
    // Stand near the middle of the top floor, a little to the side so the drop is visible.
    const side = Math.min(top.w / 2 - HERO_W * 0.35, 40);
    const tx = top.x + (this.placed % 2 === 0 ? side : -side) * (top.kind === -1 ? 1.4 : 0.6);
    if (h.hop >= 0) {
      h.hop += dt / 0.46;
      const k = Math.min(1, h.hop);
      h.x = h.fromX + (tx - h.fromX) * k;
      h.y = h.fromY + (top.y - h.fromY) * k - Math.sin(k * Math.PI) * 84;
      if (h.hop >= 1) {
        h.hop = -1;
        this.fx.puffs(h.x, top.y, 3, 0.6, '#FFFFFF', 0);
      }
    } else {
      h.x += (tx - h.x) * Math.min(1, dt * 4);
      h.y = top.y;
    }
    h.cheer = Math.max(0, h.cheer - dt * 1.6);
    h.wob = Math.max(0, h.wob - dt * 1.4);
  }

  private stepDebris(dt: number) {
    for (const d of this.debris) {
      d.life += dt;
      d.vy += GRAVITY * 0.8 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vr * dt;
    }
    if (this.debris.length) this.debris = this.debris.filter((d) => d.y - this.camY < H + 200);
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}
