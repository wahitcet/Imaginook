import type { GameSfx } from '../audio';
import { Fx } from '../skia/fx';
import { buildHopCourse, H, hopStars, type HopCourse, type HopThing, type Plat } from './course';
import { HOP_WORLDS, type HopWorld } from './worlds';

export const HERO_W = 104;
export const MAX_HEARTS = 3;
// The touchable body is smaller than the drawing, so near misses feel fair.
const BODY_W = 24;
const BODY_H = 30;
const STEER_MAX = 560;
const ROCKET_TIME = 1.7;

/**
 * Cloud Hop as plain numbers. y grows downward and the creature climbs toward negative y; the camera's
 * top edge is `camY`, so a thing at world y is drawn at y - camY. Horizontally the screen wraps around.
 */
export class HopSim {
  course: HopCourse;
  world: HopWorld;
  W: number;
  time = 0;
  camY: number;
  hero = { x: 0, y: 0, vx: 0, vy: 0, sx: 1, sy: 1, sv: 0, rocket: 0, face: 1 };
  hearts = MAX_HEARTS;
  stars = 0;
  score = 0;
  combo = 0;
  comboTime = 0;
  hurt = 0;
  shield = false;
  magnet = 0;
  freeze = 0;
  state: 'run' | 'won' | 'lost' = 'run';
  endTime = 0;
  fx = new Fx();
  events: GameSfx[] = [];
  hint: { part: string; life: number } | null = null;
  /** Where the finger wants the creature (world x), while dragging. */
  private target: number | null = null;
  private grabX = 0;
  keyDir = 0;
  private hintIndex = 0;
  private highest = 0;

  constructor(levelIndex: number, W: number) {
    this.W = W;
    this.course = buildHopCourse(levelIndex, W);
    this.world = HOP_WORLDS[this.course.level.world];
    this.hero.x = W / 2;
    this.hero.vy = this.world.bounce;
    this.camY = -H * 0.62;
  }

  get progress() {
    return Math.max(0, Math.min(1, this.highest / -this.course.goal));
  }

  get levelStars() {
    return this.state === 'won' ? hopStars(this.stars, this.course.stars) : 0;
  }

  // ---- input ----

  grab() {
    this.grabX = this.hero.x;
    this.target = this.hero.x;
  }

  drag(dx: number) {
    this.target = this.grabX + dx * 1.35;
  }

  release() {
    this.target = null;
  }

  /** Arrow keys on the web: held = steer that way. */
  key(dir: -1 | 1, down: boolean) {
    if (down) this.keyDir = dir;
    else if (this.keyDir === dir) this.keyDir = 0;
  }

  platX(p: Plat) {
    return p.kind === 'move' ? p.x + Math.sin(this.time * 1.6 + p.phase) * p.range : p.x;
  }

  flyerPos(f: Extract<HopThing, { kind: 'flyer' }>): [number, number] {
    return [f.x + Math.sin(this.time * f.speed + f.phase) * f.range, f.y + Math.sin(this.time * 3 + f.phase) * 6];
  }

  step(dt: number) {
    this.time += dt;
    this.fx.step(dt);
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    const h = this.hero;
    const w = this.world;
    this.hurt = Math.max(0, this.hurt - dt);
    this.magnet = Math.max(0, this.magnet - dt);
    this.comboTime -= dt;
    if (this.comboTime <= 0) this.combo = 0;

    for (const p of this.course.plats) {
      p.squash = Math.max(0, p.squash - dt * 4);
      if (p.broken > 0) p.broken += dt;
      if (p.rescue !== undefined) p.rescue -= dt;
    }

    if (this.state === 'won') {
      // Float up into the rainbow.
      this.endTime += dt;
      h.x += (this.W / 2 - h.x) * Math.min(1, dt * 3);
      h.y += (this.course.goal - 90 - h.y) * Math.min(1, dt * 2.5);
      h.sx += (1 - h.sx) * Math.min(1, dt * 6);
      h.sy = h.sx;
      if (this.endTime < 1.3 && Math.random() < 0.5) this.fx.confetti(Math.random() * this.W, this.course.goal - this.camY - 40, 1);
      this.followCamera(dt);
      return;
    }

    // ---- steering ----
    if (this.state === 'run') {
      if (this.target !== null) h.vx = Math.max(-STEER_MAX, Math.min(STEER_MAX, (this.target - h.x) * 9));
      else if (this.keyDir !== 0) h.vx += (this.keyDir * 400 - h.vx) * Math.min(1, dt * 10);
      else h.vx *= 1 - Math.min(1, dt * 5);
    }
    for (const wd of this.course.winds) if (h.y < wd.y0 && h.y > wd.y1) h.x += wd.dir * 120 * dt;
    if (Math.abs(h.vx) > 30) h.face = h.vx > 0 ? 1 : -1;
    h.x += h.vx * dt;
    // Off one side, back in on the other.
    if (h.x < -24) this.wrap(this.W + 48);
    else if (h.x > this.W + 24) this.wrap(-this.W - 48);

    // ---- vertical ----
    const prevY = h.y;
    if (h.rocket > 0) {
      h.rocket -= dt;
      h.vy = -950;
      if (Math.random() < 0.7) this.fx.puffs(h.x, h.y - this.camY + 6, 1, 0.8, '#FFD27A', 0);
      if (h.rocket <= 0) h.vy = w.bounce * 0.6;
    } else h.vy += w.gravity * dt;
    h.y += h.vy * dt;

    if (h.vy > 0 && this.state === 'run') this.land(prevY);

    // Squash and stretch spring back.
    h.sv += ((1 - h.sx) * 220 - h.sv * 14) * dt;
    h.sx += h.sv * dt;
    h.sy += (1 / h.sx - h.sy) * Math.min(1, dt * 20);

    this.highest = Math.max(this.highest, -h.y);
    this.followCamera(dt);

    // Fell below the screen.
    if (this.state === 'run' && h.y - this.camY > H + 90) {
      this.loseHeart();
      if (this.state === 'run') this.rescue();
    }
    if (this.state === 'lost') this.endTime += dt;

    if (this.state === 'run') this.collide(dt);

    // Hints for new ideas as they come into view.
    const hint = this.course.hints[this.hintIndex];
    if (hint && h.y - hint.y < 420) {
      this.hint = { part: hint.part, life: 0 };
      this.hintIndex++;
    }
    if (this.hint) {
      this.hint.life += dt;
      if (this.hint.life > 3.2) this.hint = null;
    }

    if (this.state === 'run' && h.y <= this.course.goal + 30) {
      this.state = 'won';
      h.rocket = 0;
      const bonus = 100 + this.hearts * 50;
      this.score += bonus;
      this.events.push('clear');
      this.fx.text(this.W / 2, 260, `+${bonus}`, '#FFE45C', 40);
      this.fx.confetti(this.W / 2, 220, 40);
    }
  }

  private wrap(by: number) {
    this.hero.x += by;
    this.grabX += by;
    if (this.target !== null) this.target += by;
  }

  private followCamera(dt: number) {
    // The camera only climbs: the creature sits a little below the middle of the screen.
    const want = this.hero.y - H * 0.55;
    if (want < this.camY) {
      const before = this.camY;
      this.camY += (want - this.camY) * Math.min(1, dt * 7);
      // Particles live in screen units: keep them in place in the world.
      this.fx.shift(0, before - this.camY);
    }
  }

  private land(prevY: number) {
    const h = this.hero;
    const w = this.world;
    for (const p of this.course.plats) {
      if (p.broken > 0 || (p.rescue !== undefined && p.rescue <= 0)) continue;
      const px = this.platX(p);
      if (Math.abs(h.x - px) > p.w / 2 + 12) continue;
      if (prevY > p.y + 2 || h.y < p.y) continue;
      h.y = p.y;
      const sy = p.y - this.camY;
      if (p.kind === 'spring' && Math.abs(h.x - px) < 34) {
        h.vy = w.spring;
        h.sx = 0.7;
        h.sy = 1.4;
        this.events.push('spring');
        this.fx.ring(px, sy - 20, '#FFFFFF', 70, 0);
      } else {
        h.vy = w.bounce;
        h.sx = 1.3;
        h.sy = 0.75;
        this.events.push('jump');
      }
      h.sv = 0;
      p.squash = 1;
      this.fx.puffs(h.x, sy, 5, 0.9, w.platform === 'rock' ? '#CBB8FF' : '#FFFFFF', 0);
      if (p.kind === 'break') {
        p.broken = 0.0001;
        this.events.push('whoosh');
        this.fx.puffs(px, sy + 10, 10, 1.4, w.platform === 'rock' ? '#8C7BC8' : '#B8C4D6', 0);
      }
      return;
    }
  }

  private rescue() {
    const h = this.hero;
    const y = this.camY + H - 110;
    this.course.plats.push({ x: this.W / 2, y, w: 150, kind: 'cloud', range: 0, phase: 0, broken: 0, squash: 0, rescue: 3 });
    h.x = this.W / 2;
    h.y = y - 2;
    h.vy = this.world.bounce * 1.15;
    h.vx = 0;
    this.target = null;
    this.events.push('whoosh');
    this.fx.bubbles(h.x, H - 110, 14, 0);
    this.fx.ring(h.x, H - 140, '#BFE8FF', 90, 0);
  }

  private collide(dt: number) {
    const h = this.hero;
    const cy = h.y - BODY_H;
    for (const t of this.course.things) {
      if (Math.abs(t.y - h.y) > 500) continue;
      switch (t.kind) {
        case 'star': {
          if (t.got) break;
          t.t += dt;
          if (this.magnet > 0 && Math.hypot(t.x - h.x, t.y - cy) < 280) {
            t.x += (h.x - t.x) * Math.min(1, dt * 7);
            t.y += (cy - t.y) * Math.min(1, dt * 7);
          }
          if (Math.abs(t.x - h.x) < BODY_W + 18 && Math.abs(t.y - cy) < BODY_H + 18) this.collect(t);
          break;
        }
        case 'power': {
          if (t.got) break;
          if (Math.abs(t.x - h.x) < BODY_W + 22 && Math.abs(t.y - cy) < BODY_H + 22) {
            t.got = true;
            if (t.art === 'shield') this.shield = true;
            else if (t.art === 'magnet') this.magnet = 9;
            else if (t.art === 'heart') this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
            else {
              h.rocket = ROCKET_TIME;
              this.fx.shake = 6;
            }
            this.events.push('power');
            this.fx.sparks(t.x, t.y - this.camY, '#FFE45C', 16, 1, 0);
            this.fx.ring(t.x, t.y - this.camY, '#FFFFFF', 60, 0);
          }
          break;
        }
        case 'flyer': {
          if (t.hit) break;
          const [fx, fy] = this.flyerPos(t);
          if (Math.abs(fx - h.x) > BODY_W + 22 || Math.abs(fy - cy) > BODY_H + 16) break;
          if (h.rocket > 0) {
            // The rocket simply bowls it over.
            t.hit = true;
            this.fx.sparks(fx, fy - this.camY, '#FFFFFF', 12, 1, 0);
            this.addScore(20, fx, fy - 30);
          } else if (h.vy > 0 && h.y < fy + 6) {
            // Landed on its head: a bounce and points.
            t.hit = true;
            h.vy = this.world.bounce * 1.05;
            h.sx = 1.3;
            h.sy = 0.75;
            this.addScore(20, fx, fy - 30);
            this.events.push('spring');
            this.fx.puffs(fx, fy - this.camY, 8, 1.3, '#FFFFFF', 0);
          } else this.bump(t, fx, fy);
          break;
        }
      }
    }
  }

  private collect(t: Extract<HopThing, { kind: 'star' }>) {
    t.got = true;
    this.stars += 1;
    this.combo = this.comboTime > 0 ? this.combo + 1 : 1;
    this.comboTime = 1.4;
    const mult = Math.min(5, 1 + Math.floor(this.combo / 4));
    this.addScore(10 * mult, t.x, t.y - 24);
    this.fx.sparks(t.x, t.y - this.camY, '#FFE45C', 7, 1, 0);
    this.events.push('coin');
  }

  private addScore(n: number, x: number, y: number) {
    this.score += n;
    this.fx.text(x, y - this.camY, `+${n}`, '#FFE45C');
  }

  private bump(t: Extract<HopThing, { kind: 'flyer' }>, fx: number, fy: number) {
    if (this.hurt > 0) return;
    t.hit = true;
    if (this.shield) {
      this.shield = false;
      this.events.push('shield');
      this.fx.sparks(fx, fy - this.camY, '#5CD6FF', 18, 1, 0);
      this.fx.shake = 8;
      this.hurt = 0.6;
      return;
    }
    this.loseHeart();
    this.fx.sparks(fx, fy - this.camY, '#FFFFFF', 12, 1, 0);
    // Knocked downward a little.
    this.hero.vy = Math.max(this.hero.vy, 250);
  }

  private loseHeart() {
    this.hearts -= 1;
    this.hurt = 1.6;
    this.freeze = 0.1;
    this.combo = 0;
    this.fx.hit(14, '#FF4D6D');
    this.events.push('hurt');
    if (this.hearts <= 0) {
      this.state = 'lost';
      this.events.push('fail');
      this.hero.vy = Math.min(this.hero.vy, -500);
    }
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}
