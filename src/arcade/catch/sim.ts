import type { GameSfx } from '../audio';
import { Fx } from '../skia/fx';
import type { PowerKind } from '../skia/hud';
import { buildScript, catchStars, type Drop, type DropKind, type Script } from './script';
import { LEVELS, type Art, type Idea } from './worlds';

export const H = 720;
/** Top of the grass (or sand, or frosting). */
export const GROUND = 652;
/** Where falling things hang before they drop. */
export const SPAWN_Y = 118;
/** The basket's rim: things are caught as they cross it. */
export const RIM_Y = 590;
export const HERO_W = 124;
export const HERO_Y = 590;
export const BASKET_W = 112;
export const MAX_HEARTS = 3;
const HANG = 0.6;
const KEY_SPEED = 620;

export type Item = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: DropKind;
  art: Art;
  power?: PowerKind;
  fast: boolean;
  rot: number;
  spin: number;
  /** Seconds left wobbling in the canopy before the fall. */
  hang: number;
  state: 'fall' | 'missed' | 'gone';
  /** Seconds since it hit the ground (missed things splat and fade). */
  ground: number;
};

export type Hint = { key: string; life: number };

/** The catching world as plain numbers: step() moves it, the drawing code only reads it. */
export class CatchSim {
  script: Script;
  level = LEVELS[0];
  w: number;
  time = 0;
  /** Script time: runs slower while the snail power is on. */
  clock = 0;
  basket = { x: 0, target: 0, vx: 0, rot: 0, sy: 1, sv: 0, keys: 0 };
  items: Item[] = [];
  next = 0;
  hearts = MAX_HEARTS;
  caught = 0;
  missed = 0;
  score = 0;
  combo = 0;
  bestCombo = 0;
  hurt = 0;
  magnet = 0;
  slow = 0;
  double = 0;
  shield = false;
  wind = 0;
  /** The last few things caught, peeking out of the basket. */
  pile: Art[] = [];
  state: 'run' | 'won' | 'lost' = 'run';
  endTime = 0;
  fx = new Fx();
  events: GameSfx[] = [];
  hint: Hint | null = null;
  private hintQueue: string[] = [];
  private hinted = new Set<string>();
  private fresh: Set<Idea>;
  private seq = 0;
  private grabX = 0;

  constructor(levelIndex: number, width: number) {
    this.script = buildScript(levelIndex);
    this.level = LEVELS[levelIndex];
    this.w = width;
    this.basket.x = this.basket.target = width / 2;
    this.fresh = new Set(this.script.fresh);
    if (levelIndex === 0) this.queueHint('drag');
    if (this.fresh.has('candy')) this.queueHint('candy');
  }

  get progress() {
    return Math.min(1, this.clock / this.script.duration);
  }

  get levelStars(): 0 | 1 | 2 | 3 {
    return this.state === 'won' ? catchStars(this.caught, this.script.good) : 0;
  }

  get multiplier() {
    return Math.min(5, 1 + Math.floor(this.combo / 5));
  }

  // ---- input ----

  grab() {
    this.grabX = this.basket.target;
  }

  /** Finger drags are in world units here. */
  drag(dx: number) {
    this.basket.target = this.clampX(this.grabX + dx);
  }

  /** Arrow keys: -1, 0 or 1. */
  setKeys(dir: number) {
    this.basket.keys = dir;
  }

  private clampX(x: number) {
    return Math.max(BASKET_W / 2 + 6, Math.min(this.w - BASKET_W / 2 - 6, x));
  }

  private queueHint(key: string) {
    if (this.hinted.has(key)) return;
    this.hinted.add(key);
    this.hintQueue.push(key);
  }

  // ---- the world ----

  step(dt: number) {
    this.time += dt;
    this.fx.step(dt);
    const timeScale = this.slow > 0 ? 0.5 : 1;
    const b = this.basket;

    if (this.state === 'run') {
      this.clock += dt * timeScale;
      // Release the planned drops whose time has come.
      const drops = this.script.drops;
      while (this.next < drops.length && drops[this.next].t <= this.clock) this.spawn(drops[this.next++]);
    } else this.endTime += dt;

    // Wind gusts come and go in the windy levels.
    this.wind = this.level.ideas.includes('wind') ? Math.sin(this.clock * 0.35) * 70 + Math.sin(this.clock * 1.3) * 20 : 0;
    if (this.fresh.has('wind') && Math.abs(this.wind) > 50) this.queueHint('wind');

    // Basket follows the finger quickly, leaning into the move.
    if (b.keys) b.target = this.clampX(b.target + b.keys * KEY_SPEED * dt);
    const prev = b.x;
    b.x += (b.target - b.x) * Math.min(1, dt * 18);
    b.vx = (b.x - prev) / Math.max(dt, 0.001);
    b.rot += (Math.max(-16, Math.min(16, b.vx * 0.025)) - b.rot) * Math.min(1, dt * 10);
    b.sv += ((1 - b.sy) * 260 - b.sv * 13) * dt;
    b.sy += b.sv * dt;

    this.hurt = Math.max(0, this.hurt - dt);
    this.magnet = Math.max(0, this.magnet - dt);
    this.slow = Math.max(0, this.slow - dt);
    this.double = Math.max(0, this.double - dt);

    for (const it of this.items) this.stepItem(it, dt * timeScale, dt);
    if (this.items.length > 40 || this.items.some((i) => i.state === 'gone')) this.items = this.items.filter((i) => i.state !== 'gone');

    // Hints, one at a time.
    if (this.hint) {
      this.hint.life += dt;
      if (this.hint.life > 3.2) this.hint = null;
    } else if (this.hintQueue.length && this.state === 'run') this.hint = { key: this.hintQueue.shift()!, life: 0 };

    if (this.state === 'run' && this.next >= this.script.drops.length && !this.items.some((i) => i.state === 'fall')) {
      this.state = 'won';
      const bonus = 100 + this.hearts * 50;
      this.score += bonus;
      this.events.push('clear');
      this.fx.text(this.w / 2, 300, `+${bonus}`, '#FFE45C', 40);
      this.fx.confetti(this.w / 2, 220, 40);
    }
    if (this.state === 'won' && this.endTime < 1.2 && Math.random() < 0.5) this.fx.confetti(Math.random() * this.w, -10, 1);
  }

  private spawn(d: Drop) {
    const r = d.kind === 'power' ? 26 : d.kind === 'gold' ? 24 : d.art === 'cherry' || d.art === 'grapes' ? 22 : 21;
    this.items.push({
      id: this.seq++,
      x: d.x * this.w,
      y: SPAWN_Y,
      vx: d.vx,
      vy: 0,
      r,
      kind: d.kind,
      art: d.art,
      power: d.power,
      fast: d.fast,
      rot: 0,
      spin: d.kind === 'bad' ? (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 2) : (Math.random() - 0.5) * 2,
      hang: d.fast ? HANG * 0.7 : HANG,
      state: 'fall',
      ground: 0,
    });
    const k = this.clock / this.script.duration;
    const speed = (this.level.speed[0] + (this.level.speed[1] - this.level.speed[0]) * k) * d.speed;
    this.items[this.items.length - 1].vy = speed;
    // Hints for the new idea this drop brings.
    if (d.kind === 'gold' && this.fresh.has('golden')) this.queueHint('golden');
    if (d.kind === 'bad' && this.fresh.has('bad')) this.queueHint('bad');
    if (d.fast && this.fresh.has('fast')) this.queueHint('fast');
    if (d.vx && this.fresh.has('bounce')) this.queueHint('bounce');
    if (d.power && this.fresh.has(d.power as Idea)) this.queueHint(d.power);
  }

  private stepItem(it: Item, dt: number, realDt: number) {
    if (it.state === 'missed') {
      it.ground += realDt;
      if (it.ground > 0.8) it.state = 'gone';
      return;
    }
    if (it.state !== 'fall') return;
    if (it.hang > 0) {
      it.hang -= dt;
      return;
    }
    // Ease into the fall: a short speed-up, then the steady falling speed.
    const fallen = it.y - SPAWN_Y;
    const ease = Math.min(1, 0.35 + fallen / 140);
    it.y += it.vy * ease * dt;
    it.x += (it.vx + this.wind) * dt;
    it.rot += it.spin * dt * 60;
    if (it.vx) {
      if (it.x < it.r + 4) {
        it.x = it.r + 4;
        it.vx = Math.abs(it.vx);
        this.fx.puffs(it.x - it.r, it.y, 3, 0.6, '#FFFFFF', 0);
      } else if (it.x > this.w - it.r - 4) {
        it.x = this.w - it.r - 4;
        it.vx = -Math.abs(it.vx);
        this.fx.puffs(it.x + it.r, it.y, 3, 0.6, '#FFFFFF', 0);
      }
    } else it.x = Math.max(it.r, Math.min(this.w - it.r, it.x));

    const b = this.basket;
    // The magnet pulls good things over the basket.
    if (this.magnet > 0 && it.kind !== 'bad' && it.y > 230) it.x += (b.x - it.x) * Math.min(1, realDt * 4);

    const prevY = it.y - it.vy * ease * dt;
    if (this.state === 'run' && prevY - it.r * 0.4 <= RIM_Y + 6 && it.y + it.r * 0.4 >= RIM_Y - 6 && Math.abs(it.x - b.x) < BASKET_W / 2 + it.r * 0.35) {
      this.catchItem(it);
      return;
    }
    if (it.y >= GROUND - it.r * 0.4) {
      it.y = GROUND - it.r * 0.4;
      it.state = 'missed';
      it.ground = 0;
      if (it.kind === 'good' || it.kind === 'gold') {
        this.missed++;
        this.combo = 0;
        this.fx.sparks(it.x, it.y, splash(it.art), 6, 0.6, 0);
        this.events.push('land');
      } else this.fx.puffs(it.x, GROUND, 4, 0.8, '#FFFFFF', 0);
    }
  }

  private catchItem(it: Item) {
    it.state = 'gone';
    const b = this.basket;
    b.sy = 0.82;
    b.sv = 0;
    if (it.kind === 'bad') {
      if (this.shield) {
        this.shield = false;
        this.events.push('shield');
        this.fx.sparks(it.x, RIM_Y, '#5CD6FF', 18, 1, 0);
        this.fx.ring(b.x, HERO_Y - 10, '#5CD6FF', 70, 0);
        this.fx.shake = 8;
        return;
      }
      this.hearts -= 1;
      this.hurt = 1.2;
      this.combo = 0;
      this.fx.hit(14, '#FF4D6D');
      this.fx.sparks(it.x, RIM_Y, '#8A8FA8', 12, 1, 0);
      this.events.push('hurt');
      if (this.hearts <= 0) {
        this.state = 'lost';
        this.events.push('fail');
      }
      return;
    }
    if (it.kind === 'power') {
      if (it.power === 'magnet') this.magnet = 8;
      else if (it.power === 'slow') this.slow = 6;
      else if (it.power === 'double') this.double = 8;
      else if (it.power === 'shield') this.shield = true;
      this.events.push('power');
      this.fx.ring(b.x, RIM_Y - 10, '#FFFFFF', 80, 0);
      this.fx.sparks(it.x, RIM_Y, '#FFFFFF', 14, 1, 0);
      return;
    }
    this.caught++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo === 3 && this.fresh.has('combo')) this.queueHint('combo');
    const base = it.kind === 'gold' ? 50 : 10;
    const pts = base * this.multiplier * (this.double > 0 ? 2 : 1);
    this.score += pts;
    this.fx.text(it.x, RIM_Y - 40, `+${pts}`, it.kind === 'gold' ? '#FFE45C' : '#FFFFFF', it.kind === 'gold' ? 30 : 24);
    this.fx.sparks(it.x, RIM_Y - 6, splash(it.art), it.kind === 'gold' ? 18 : 9, 0.8, 0);
    if (it.kind === 'gold') {
      this.fx.ring(it.x, RIM_Y - 10, '#FFE45C', 80, 0);
      this.events.push('power');
    } else this.events.push('coin');
    if (this.combo > 0 && this.combo % 5 === 0) {
      this.fx.text(this.w / 2, 380, `x${this.multiplier}!`, '#FFE45C', 38);
      this.events.push('star');
    }
    this.pile.push(it.art);
    if (this.pile.length > 4) this.pile.shift();
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

/** The juice color of each fruit, for its splash. */
export function splash(art: Art): string {
  switch (art) {
    case 'apple':
    case 'cherry':
      return '#FF4D5E';
    case 'pear':
      return '#C8E65C';
    case 'banana':
      return '#FFE45C';
    case 'orange':
      return '#FFA53D';
    case 'melon':
      return '#FF6F7F';
    case 'grapes':
      return '#A66BFF';
    case 'gold':
    case 'goldCandy':
      return '#FFD23F';
    case 'bonbon':
      return '#FF8FC7';
    case 'lolly':
      return '#FF6FA8';
    case 'donut':
      return '#FFB3D9';
    case 'cupcake':
      return '#FFFFFF';
    default:
      return '#B8B2A6';
  }
}
