import type { GameSfx } from '../audio';
import { buildCourse, GROUND, H, levelStars, type Course, type Thing } from './course';

const GRAVITY = 2600;
const JUMP = -1000;
const JUMP2 = -860;
const SPRING = -1400;
export const HERO_W = 112;
/** The creature drawing is wider than tall (room for wings): this is its drawn height. */
export const HERO_H = HERO_W * (250 / 320);
// The touchable body is smaller than the drawing, so near misses feel fair.
const BOX_W = 52;
const BOX_H = 64;
export const MAX_HEARTS = 3;

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'dot' | 'puff' | 'spark' | 'ring' | 'confetti';
  spin: number;
  fall: number;
};
export type Pop = { x: number; y: number; text: string; color: string; life: number; size: number };

/**
 * The runner world as plain numbers: step() moves it, the drawing code only reads it. The camera follows
 * the hero; `dist` is how far the course has scrolled, and a thing at course x is drawn at x - dist.
 */
export class RunnerSim {
  course: Course;
  w: number;
  heroX: number;
  dist = 0;
  speed: number;
  time = 0;
  hero = { y: GROUND, vy: 0, jumps: 0, grounded: true, spin: 0, sx: 1, sy: 1, sv: 0, run: 0, float: 0 };
  hearts = MAX_HEARTS;
  stars = 0;
  score = 0;
  combo = 0;
  comboTime = 0;
  shield = false;
  magnet = 0;
  hurt = 0;
  shake = 0;
  flash = 0;
  flashColor = '#FFFFFF';
  freeze = 0;
  boost = 0;
  state: 'run' | 'won' | 'lost' = 'run';
  endTime = 0;
  parts: Particle[] = [];
  pops: Pop[] = [];
  events: GameSfx[] = [];
  hint: { part: string; life: number } | null = null;
  private dust = 0;
  private hintIndex = 0;

  constructor(levelIndex: number, width: number) {
    this.course = buildCourse(levelIndex);
    this.w = width;
    this.heroX = Math.min(width * 0.2, 120);
    this.speed = this.course.level.speed;
  }

  get progress() {
    return Math.min(1, (this.dist + this.heroX) / this.course.length);
  }

  get levelStars() {
    return this.state === 'won' ? levelStars(this.stars, this.course.stars) : 0;
  }

  /** Course x under the hero. */
  get heroCourseX() {
    return this.dist + this.heroX;
  }

  tap() {
    const h = this.hero;
    if (this.state !== 'run' || h.float > 0) return;
    if (h.grounded) {
      h.vy = JUMP;
      h.jumps = 1;
      h.grounded = false;
      h.sx = 0.82;
      h.sy = 1.2;
      this.events.push('jump');
      this.puffs(this.heroX, h.y, 5);
    } else if (h.jumps < 2) {
      h.vy = JUMP2;
      h.jumps = 2;
      h.spin = 0.0001;
      this.events.push('jump2');
      this.ring(this.heroX, h.y - 10, '#FFFFFF');
    }
  }

  step(rawDt: number) {
    this.time += rawDt;
    this.stepFx(rawDt);
    if (this.freeze > 0) {
      // Hit-stop: the world holds still for a blink so a bump is felt.
      this.freeze -= rawDt;
      return;
    }
    const dt = rawDt;
    const h = this.hero;

    if (this.state === 'won') {
      // Run on past the flag, slowing down, while confetti rains.
      // Brake hard so the hero comes to rest just past the flag.
      this.speed = Math.max(0, this.speed - dt * 520);
      this.endTime += dt;
      if (this.endTime < 1.2 && Math.random() < 0.5) this.confetti(this.heroX + 120 + Math.random() * 200, -10, 1);
    } else if (this.state === 'lost') {
      this.speed = Math.max(0, this.speed - dt * 600);
      this.endTime += dt;
    } else {
      this.speed += dt * 3;
    }
    const speed = this.speed * (this.boost > 0 ? 1.25 : 1);
    this.dist += speed * dt;
    this.boost = Math.max(0, this.boost - dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.magnet = Math.max(0, this.magnet - dt);
    this.comboTime -= dt;
    if (this.comboTime <= 0) this.combo = 0;

    // ---- hero physics ----
    const prevBottom = h.y;
    if (h.float > 0) {
      // Rescued by a bubble after a fall: float over the gap, then drop.
      h.float -= dt;
      h.y += (GROUND - 170 - h.y) * Math.min(1, dt * 5);
      h.vy = 0;
      if (h.float <= 0) h.vy = 100;
    } else if (this.state !== 'lost' || h.y < H + 200) {
      h.vy += GRAVITY * dt;
      h.y += h.vy * dt;
    }
    if (h.spin > 0) {
      h.spin += dt * 2.6;
      if (h.spin >= 1) h.spin = 0;
    }

    const support = this.supportAt(prevBottom, h.y);
    const wasGrounded = h.grounded;
    if (support !== null && h.vy >= 0 && h.float <= 0) {
      if (!wasGrounded) {
        if (h.vy > 500) {
          h.sx = 1.28;
          h.sy = 0.76;
          this.events.push('land');
          this.puffs(this.heroX, support, 7);
        }
      }
      h.y = support;
      h.vy = 0;
      h.jumps = 0;
      h.grounded = true;
    } else {
      // Walked off a ledge: one jump is still allowed in the air.
      if (wasGrounded && h.jumps === 0) h.jumps = 1;
      h.grounded = false;
    }

    // Squash and stretch spring back to normal shape.
    h.sv += ((1 - h.sx) * 220 - h.sv * 14) * dt;
    h.sx += h.sv * dt;
    h.sy += (1 / h.sx - h.sy) * Math.min(1, dt * 20);
    h.run += dt * (speed / 30);

    if (h.grounded && this.state !== 'lost') {
      this.dust -= dt;
      if (this.dust <= 0) {
        this.dust = 0.09;
        this.puffs(this.heroX - 14, h.y, 1, 0.6);
      }
    }

    // Fell into a pit.
    if (h.y > H + 60 && this.state === 'run') {
      this.loseHeart('#7A4FFF');
      if (this.state === 'run') {
        h.float = 1.4;
        h.y = H + 40;
        h.jumps = 1;
        this.events.push('whoosh');
      }
    }

    if (this.state === 'run') this.collide(dt);

    // Hints for new ideas, shown as the moment comes into view.
    const hint = this.course.hints[this.hintIndex];
    if (hint && hint.x - this.heroCourseX < 420) {
      this.hint = { part: hint.part, life: 0 };
      this.hintIndex++;
    }
    if (this.hint) {
      this.hint.life += dt;
      if (this.hint.life > 3.2) this.hint = null;
    }

    if (this.state === 'run' && this.heroCourseX >= this.course.length) {
      this.state = 'won';
      this.score += 100 + this.hearts * 50;
      this.events.push('clear');
      this.pops.push({ x: this.w / 2, y: 260, text: '+' + (100 + this.hearts * 50), color: '#FFE45C', life: 0, size: 40 });
      this.confetti(this.w / 2, 200, 40);
    }
  }

  /** The surface the hero is standing on (or falling onto), if any. */
  private supportAt(prevBottom: number, bottom: number): number | null {
    const cx = this.heroCourseX;
    let best: number | null = null;
    for (const p of this.course.platforms) {
      if (cx + BOX_W / 2 < p.x || cx - BOX_W / 2 > p.x + p.w) continue;
      if (prevBottom <= p.y + 2 && bottom >= p.y) best = best === null ? p.y : Math.min(best, p.y);
    }
    if (best !== null) return best;
    const overPit = this.course.pits.some((pit) => cx > pit.x0 + 10 && cx < pit.x1 - 10);
    if (!overPit && prevBottom <= GROUND + 4 && bottom >= GROUND) return GROUND;
    return null;
  }

  private collide(dt: number) {
    const h = this.hero;
    const cx = this.heroCourseX;
    const top = h.y - BOX_H;
    for (const th of this.course.things) {
      const dx = th.x - cx;
      if (dx > 500 || dx < -200) continue;
      switch (th.kind) {
        case 'star': {
          if (th.got) break;
          th.t += dt;
          if (this.magnet > 0 && dx < 360 && dx > -60) {
            th.x += (cx - th.x) * Math.min(1, dt * 7);
            th.y += (h.y - BOX_H / 2 - th.y) * Math.min(1, dt * 7);
          }
          if (Math.abs(th.x - cx) < BOX_W / 2 + 18 && th.y > top - 18 && th.y < h.y + 18) this.collect(th);
          break;
        }
        case 'power': {
          if (th.got) break;
          if (Math.abs(dx) < BOX_W / 2 + 22 && th.y > top - 24 && th.y < h.y + 24) {
            th.got = true;
            if (th.art === 'shield') this.shield = true;
            else if (th.art === 'magnet') this.magnet = 9;
            else this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
            this.events.push('power');
            this.sparks(th.x - this.dist, th.y, th.art === 'heart' ? '#FF5A7A' : th.art === 'shield' ? '#5CD6FF' : '#FF6B6B', 16);
            this.ring(th.x - this.dist, th.y, '#FFFFFF');
          }
          break;
        }
        case 'block': {
          if (th.hit) break;
          if (Math.abs(th.x + th.w / 2 - cx) < (th.w * 0.8 + BOX_W) / 2 && h.y > GROUND - th.h + 6) this.bump(th);
          break;
        }
        case 'flyer': {
          th.x -= 70 * dt;
          if (th.hit) break;
          const fy = th.y + Math.sin(this.time * 4 + th.phase) * 8;
          if (Math.abs(th.x - cx) < BOX_W / 2 + 16 && fy > top - 16 && fy < h.y + 12) {
            // Landing on its head is a bounce, not a bump.
            if (h.vy > 200 && h.y < fy) {
              th.hit = true;
              h.vy = -760;
              h.jumps = 1;
              this.addScore(20, th.x - this.dist, fy - 30, '#FFFFFF');
              this.events.push('spring');
              this.puffs(th.x - this.dist, fy, 8, 1.4);
            } else this.bump(th);
          }
          break;
        }
        case 'spring': {
          th.squash = Math.max(0, th.squash - dt * 4);
          if (Math.abs(th.x - cx) < BOX_W / 2 + 26 && h.y > GROUND - 40 && h.vy >= 0 && h.float <= 0) {
            h.vy = SPRING;
            h.jumps = 1;
            h.grounded = false;
            h.sx = 0.7;
            h.sy = 1.4;
            th.squash = 1;
            this.boost = 0.6;
            this.events.push('spring');
            this.ring(th.x - this.dist, GROUND - 20, '#FFFFFF');
          }
          break;
        }
      }
    }
  }

  private collect(th: Extract<Thing, { kind: 'star' }>) {
    th.got = true;
    this.stars += 1;
    this.combo = this.comboTime > 0 ? this.combo + 1 : 1;
    this.comboTime = 0.9;
    const mult = Math.min(5, 1 + Math.floor(this.combo / 4));
    const sx = th.x - this.dist;
    this.addScore(10 * mult, sx, th.y - 24, '#FFE45C', mult > 1 ? `+${10 * mult}` : undefined);
    this.sparks(sx, th.y, '#FFE45C', 7);
    this.events.push('coin');
  }

  private addScore(n: number, x: number, y: number, color: string, label?: string) {
    this.score += n;
    this.pops.push({ x, y, text: label ?? `+${n}`, color, life: 0, size: 24 });
  }

  private bump(th: Extract<Thing, { kind: 'block' | 'flyer' }>) {
    if (this.hurt > 0) return;
    th.hit = true;
    const x = th.x - this.dist;
    if (this.shield) {
      this.shield = false;
      this.events.push('shield');
      this.sparks(x, this.hero.y - 30, '#5CD6FF', 18);
      this.ring(this.heroX, this.hero.y - 30, '#5CD6FF');
      this.shake = 8;
      this.hurt = 0.6;
      return;
    }
    this.loseHeart('#FF4D6D');
    this.sparks(x, this.hero.y - 30, '#FFFFFF', 12);
    if (this.state === 'run') this.hero.vy = Math.min(this.hero.vy, -420);
  }

  private loseHeart(color: string) {
    this.hearts -= 1;
    this.hurt = 1.6;
    this.shake = 14;
    this.flash = 0.35;
    this.flashColor = color;
    this.freeze = 0.1;
    this.combo = 0;
    this.events.push('hurt');
    if (this.hearts <= 0) {
      this.state = 'lost';
      this.events.push('fail');
      this.hero.vy = -700;
      this.hero.float = 0;
    }
  }

  // ---- effects ----

  private stepFx(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 40);
    this.flash = Math.max(0, this.flash - dt);
    const scroll = this.freeze > 0 ? 0 : this.speed * dt;
    for (const p of this.parts) {
      p.life += dt;
      p.x += p.vx * dt - (p.kind === 'puff' ? scroll * 0.8 : p.kind === 'confetti' ? 0 : scroll * 0.4);
      p.y += p.vy * dt;
      p.vy += p.fall * dt;
      if (p.kind === 'puff') {
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
      p.spin += dt * 8;
    }
    this.parts = this.parts.filter((p) => p.life < p.max);
    for (const p of this.pops) {
      p.life += dt;
      p.y -= 50 * dt;
    }
    this.pops = this.pops.filter((p) => p.life < 0.9);
  }

  puffs(x: number, y: number, n: number, scale = 1) {
    for (let i = 0; i < n; i++)
      this.parts.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y - 4,
        vx: (Math.random() - 0.5) * 160 * scale,
        vy: -30 - Math.random() * 60,
        life: 0,
        max: 0.35 + Math.random() * 0.25,
        size: (8 + Math.random() * 8) * scale,
        color: '#FFFFFF',
        kind: 'puff',
        spin: 0,
        fall: 0,
      });
  }

  sparks(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 120 + Math.random() * 260;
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
      });
    }
  }

  ring(x: number, y: number, color: string) {
    this.parts.push({ x, y, vx: 0, vy: 0, life: 0, max: 0.4, size: 60, color, kind: 'ring', spin: 0, fall: 0 });
  }

  confetti(x: number, y: number, n: number) {
    const colors = ['#FF5A6E', '#FFD23F', '#3DDC97', '#4CC9F0', '#B57BFF', '#FF8FC7'];
    for (let i = 0; i < n; i++)
      this.parts.push({
        x: x + (Math.random() - 0.5) * 80,
        y,
        vx: (Math.random() - 0.5) * 500,
        vy: -200 - Math.random() * 400,
        life: 0,
        max: 1.6 + Math.random(),
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        kind: 'confetti',
        spin: Math.random() * 6,
        fall: 700,
      });
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}
