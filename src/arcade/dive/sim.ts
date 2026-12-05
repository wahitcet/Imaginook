import type { GameSfx } from '../audio';
import { Fx } from '../skia/fx';
import { buildCourse, eelOut, floorY, jellyY, levelStars, SURFACE, type Course, type Thing } from './course';

export const HERO_W = 96;
/** The creature sits inside a round diving bubble; this is its touchable radius. */
const R = 30;
export const MAX_HEARTS = 3;

const SINK = 1100;
const FLOAT = 760;
const DRAG = 2.2;
const MAX_V = 420;

/**
 * The deep-sea world as plain numbers: step() moves it, draw.ts only reads it. The course scrolls to the
 * left; the creature stays at heroX and swims up and down. Hold = sink, let go = float up.
 */
export class DiveSim {
  course: Course;
  w: number;
  heroX: number;
  dist = 0;
  speed: number;
  time = 0;
  hero = { y: 260, vy: 0, sx: 1, sy: 1, sv: 0 };
  holding = false;
  hearts = MAX_HEARTS;
  airMax: number;
  air: number;
  stars = 0;
  score = 0;
  combo = 0;
  comboTime = 0;
  shield = false;
  magnet = 0;
  hurt = 0;
  freeze = 0;
  state: 'run' | 'won' | 'lost' = 'run';
  endTime = 0;
  fx = new Fx();
  events: GameSfx[] = [];
  hint: { part: string; life: number } | null = null;
  private bubbleT = 0;
  private hintIndex = 0;
  private airWarned = false;

  constructor(levelIndex: number, width: number) {
    this.course = buildCourse(levelIndex);
    this.w = width;
    this.heroX = Math.min(width * 0.26, 120);
    this.speed = this.course.level.speed;
    this.airMax = this.course.level.air;
    this.air = this.airMax;
  }

  get heroCourseX() {
    return this.dist + this.heroX;
  }

  get progress() {
    return Math.min(1, this.heroCourseX / this.course.length);
  }

  get levelStars() {
    return this.state === 'won' ? levelStars(this.stars, this.course.stars) : 0;
  }

  /** How far the chest lid has opened (0..1). */
  get chestOpen() {
    return this.state === 'won' ? Math.min(1, this.endTime * 2.2) : 0;
  }

  press(down: boolean) {
    if (down && !this.holding && this.state === 'run') this.fx.bubbles(this.heroX - 20, this.hero.y + 10, 3, 1);
    this.holding = down;
  }

  step(dt: number) {
    this.time += dt;
    this.fx.step(dt, this.freeze > 0 ? 0 : this.speed * dt);
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    const h = this.hero;

    if (this.state === 'won') {
      this.speed = Math.max(0, this.speed - dt * 420);
      this.endTime += dt;
      if (this.endTime > 0.35 && this.endTime < 1.3 && Math.random() < 0.6)
        this.fx.sparks(this.chestX() + (Math.random() - 0.5) * 40, floorY(this.course.length) - 50, '#FFD23F', 2, 0.8, 1);
    } else if (this.state === 'lost') {
      this.speed = Math.max(0, this.speed - dt * 500);
      this.endTime += dt;
    } else this.speed += dt * 2;
    this.dist += this.speed * dt;
    this.hurt = Math.max(0, this.hurt - dt);
    this.magnet = Math.max(0, this.magnet - dt);
    this.comboTime -= dt;
    if (this.comboTime <= 0) this.combo = 0;

    // ---- swimming ----
    const cx = this.heroCourseX;
    if (this.state === 'lost') {
      h.vy = -160;
    } else {
      h.vy += (this.holding && this.state === 'run' ? SINK : -FLOAT) * dt;
      for (const th of this.course.things)
        if (th.kind === 'current' && cx > th.x && cx < th.x + th.w) h.vy += th.dir * 950 * dt;
      h.vy -= h.vy * DRAG * dt;
      h.vy = Math.max(-MAX_V, Math.min(MAX_V, h.vy));
    }
    h.y += h.vy * dt;

    const top = SURFACE + 30;
    const atSurface = h.y <= top + 2;
    if (h.y < top) {
      if (h.vy < -180) {
        h.sx = 1.25;
        h.sy = 0.8;
        this.fx.puffs(this.heroX, SURFACE + 6, 6, 1, '#FFFFFF', 1);
        this.events.push('land');
      }
      h.y = top;
      h.vy = 0;
    }
    const bottom = floorY(cx) - 34;
    if (h.y > bottom) {
      h.y = bottom;
      if (h.vy > 150) {
        h.vy = -h.vy * 0.35;
        h.sx = 1.25;
        h.sy = 0.8;
        this.fx.puffs(this.heroX, bottom + 30, 5, 0.8, '#FFF3D0', 1);
        this.events.push('land');
      } else h.vy = 0;
    }
    h.sv += ((1 - h.sx) * 220 - h.sv * 14) * dt;
    h.sx += h.sv * dt;
    h.sy += (1 / h.sx - h.sy) * Math.min(1, dt * 20);

    // A trail of little bubbles.
    this.bubbleT -= dt;
    if (this.bubbleT <= 0 && this.state !== 'won') {
      this.bubbleT = this.holding ? 0.07 : 0.16;
      this.fx.bubbles(this.heroX - 34, h.y - 6, 1, 1);
    }

    // ---- air ----
    if (this.state === 'run') {
      if (atSurface) this.air = Math.min(this.airMax, this.air + dt * 12);
      else this.air -= dt;
      if (this.air < this.airMax * 0.25 && !this.airWarned) {
        this.airWarned = true;
        this.events.push('tick');
        this.hint = { part: 'lowAir', life: 0 };
      }
      if (this.air > this.airMax * 0.5) this.airWarned = false;
      if (this.air <= 0) {
        this.air = this.airMax * 0.6;
        this.fx.bubbles(this.heroX, h.y, 16, 1);
        this.loseHeart('#7A9BFF');
      }
      this.collide(dt);
    }

    // ---- hints ----
    const hint = this.course.hints[this.hintIndex];
    if (hint && hint.x - cx < 420) {
      this.hint = { part: hint.part, life: 0 };
      this.hintIndex++;
    }
    if (this.hint) {
      this.hint.life += dt;
      if (this.hint.life > 3.2) this.hint = null;
    }

    if (this.state === 'run' && cx >= this.course.length - 120) {
      this.state = 'won';
      const bonus = 100 + this.hearts * 50;
      this.score += bonus;
      this.events.push('clear');
      this.fx.text(this.w / 2, 240, '+' + bonus, '#FFE45C', 40);
      this.fx.confetti(this.w / 2, 180, 40);
    }
  }

  /** Where the treasure chest is on screen. */
  chestX() {
    return this.course.length - this.dist + 20;
  }

  private collide(dt: number) {
    const h = this.hero;
    const cx = this.heroCourseX;
    for (const th of this.course.things) {
      const dx = th.x - cx;
      if (dx > 520 || dx < -220) continue;
      switch (th.kind) {
        case 'star': {
          if (th.got) break;
          th.t += dt;
          if (this.magnet > 0 && dx < 380 && dx > -60) {
            th.x += (cx - th.x) * Math.min(1, dt * 7);
            th.y += (h.y - th.y) * Math.min(1, dt * 7);
          }
          if (Math.hypot(th.x - cx, th.y - h.y) < R + 18) this.collect(th);
          break;
        }
        case 'power': {
          if (th.got) break;
          if (Math.hypot(dx, th.y - h.y) < R + 24) {
            th.got = true;
            if (th.art === 'shield') this.shield = true;
            else if (th.art === 'magnet') this.magnet = 9;
            else if (th.art === 'air') {
              this.air = this.airMax;
              this.fx.bubbles(th.x - this.dist, th.y, 14, 1);
            } else this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
            this.events.push('power');
            this.fx.sparks(th.x - this.dist, th.y, '#FFFFFF', 14, 1, 1);
            this.fx.ring(th.x - this.dist, th.y, '#FFFFFF', 60, 1);
          }
          break;
        }
        case 'jelly': {
          const jy = jellyY(th, this.time);
          if (Math.hypot(dx, jy - h.y) < R + 24) this.bump(th.x, jy);
          break;
        }
        case 'puffer': {
          th.x -= 18 * dt;
          const near = Math.hypot(dx, th.y - h.y) < 210;
          th.puff += ((near ? 1 : 0) - th.puff) * Math.min(1, dt * 5);
          const r = 20 + 22 * th.puff;
          if (Math.hypot(th.x - cx, th.y - h.y) < R + r * 0.85) this.bump(th.x, th.y);
          break;
        }
        case 'eel': {
          const out = eelOut(this.time, th.phase);
          const headY = floorY(th.x) - 24 - out * 180;
          if (out > 0.05 && Math.abs(dx) < R + 14 && h.y + R * 0.8 > headY) this.bump(th.x, headY);
          break;
        }
        case 'urchin': {
          const uy = floorY(th.x) - th.r * 0.6;
          if (Math.hypot(dx, uy - h.y) < R + th.r * 0.8) this.bump(th.x, uy);
          break;
        }
        case 'current':
          break;
      }
    }
  }

  private collect(th: Extract<Thing, { kind: 'star' }>) {
    th.got = true;
    this.stars += 1;
    this.combo = this.comboTime > 0 ? this.combo + 1 : 1;
    this.comboTime = 1.0;
    const mult = Math.min(5, 1 + Math.floor(this.combo / 4));
    const sx = th.x - this.dist;
    this.score += 10 * mult;
    this.fx.text(sx, th.y - 24, `+${10 * mult}`, '#FFE45C');
    this.fx.sparks(sx, th.y, '#FFE45C', 7, 0.8, 1);
    this.events.push('coin');
  }

  /** Bumped into something at course x, y: the creature bounces away from it. */
  private bump(x: number, y: number) {
    if (this.hurt > 0) return;
    const h = this.hero;
    h.vy = y > h.y ? -340 : 340;
    h.sx = 0.78;
    h.sy = 1.25;
    const sx = x - this.dist;
    if (this.shield) {
      this.shield = false;
      this.hurt = 0.7;
      this.events.push('shield');
      this.fx.sparks(sx, y, '#5CD6FF', 18, 1, 1);
      this.fx.ring(this.heroX, h.y, '#5CD6FF', 70, 0);
      this.fx.shake = 8;
      return;
    }
    this.fx.sparks(sx, y, '#FFFFFF', 12, 1, 1);
    this.loseHeart('#FF4D6D');
  }

  private loseHeart(color: string) {
    this.hearts -= 1;
    this.hurt = 1.6;
    this.freeze = 0.1;
    this.combo = 0;
    this.fx.hit(14, color);
    this.events.push('hurt');
    if (this.hearts <= 0) {
      this.state = 'lost';
      this.events.push('fail');
    }
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}
