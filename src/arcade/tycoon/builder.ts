import type { GameSfx } from '../audio';
import { Fx } from '../skia/fx';
import { BUILDER_LEVELS, H, ITEMS, PER_WORLD, SKIN, VISITOR_COLORS, rng, type BuilderLevel, type ItemDef } from './config';

export type Building = {
  def: ItemDef;
  col: number;
  row: number;
  /** Visitors waiting, and those on the ride with their seconds left. */
  queue: number[];
  riding: { id: number; left: number }[];
  broken: boolean;
  /** Animation clock: runs while someone rides. */
  spin: number;
  pop: number;
};

export type Visitor = {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  color: string;
  skin: string;
  hat: number;
  mood: number;
  /** Activities left before going home. */
  todo: number;
  hungry: boolean;
  state: 'walk' | 'queue' | 'ride' | 'leave' | 'think';
  target: Building | null;
  think: number;
  bubble: { kind: 'heart' | 'sad' | 'coin' | 'trash'; life: number } | null;
  bob: number;
};

export type Litter = { x: number; y: number; life: number; kind: number };

/** Places in world units, from the screen size: the plot, the gate and the tray. */
export type BuilderGeo = { T: number; x0: number; y0: number; gateX: number; gateY: number; trayY: number; slot: number; trayX0: number };

const SPEED = 82;
const TRAY_TOP = 600;

/** A Lunapark or Water Park day as plain numbers; drawing only reads it. */
export class BuilderSim {
  game: 'park' | 'water';
  level: BuilderLevel;
  W: number;
  geo: BuilderGeo;
  items: ItemDef[];
  time = 0;
  coins: number;
  earned = 0;
  happy = 0;
  grid: (Building | null)[];
  visitors: Visitor[] = [];
  litter: Litter[] = [];
  selected: number | null = 0;
  state: 'run' | 'won' | 'lost' = 'run';
  endTime = 0;
  fx = new Fx();
  events: GameSfx[] = [];
  hint: { key: string; life: number } | null = null;
  /** The creature (park manager) walking to wherever the child acted. */
  hero = { x: 0, y: 0, tx: 0, ty: 0, hop: 0, flip: false };
  /** Shakes the coin counter when the child cannot afford something. */
  broke = 0;
  private rand: () => number;
  private nextId = 1;
  private spawnIn = 1.2;
  private litterIn = 6;
  private hinted = new Set<string>();

  /**
   * Which goal the park is on. The game is one long day: reaching a goal does not end it, the next goal
   * comes, new buildings open and the park may grow, and everything already built stays.
   */
  stage: number;
  /** When the current goal began, for its opening sentence. */
  stageAt = 0;
  /** Coins earned and happy visitors when the current goal began: those goals count from there. */
  private base = { earned: 0, happy: 0, built: 0 };
  /** Rides built so far (swaps included): the "build" goals count new rides from the goal's start. */
  built = 0;

  constructor(game: 'park' | 'water', levelIndex: number, W: number) {
    this.game = game;
    this.stage = levelIndex;
    this.level = BUILDER_LEVELS[game][levelIndex];
    this.W = W;
    const lv = this.level;
    this.items = ITEMS[game].filter((it) => it.from <= levelIndex);
    this.coins = lv.coins;
    this.grid = Array.from({ length: lv.cols * lv.rows }, () => null);
    this.rand = rng(lv.seed * 7919);
    this.geo = this.layout();
    this.hero.x = this.hero.tx = W / 2 + 70;
    this.hero.y = this.hero.ty = this.geo.gateY + 4;
    this.say(lv.hint, true);
  }

  private layout(): BuilderGeo {
    const { W, level: lv } = this;
    const T = Math.min(118, (W - 28) / lv.cols, 430 / lv.rows);
    const x0 = (W - lv.cols * T) / 2;
    const y0 = 110 + (430 - lv.rows * T) / 2;
    const slot = Math.min(96, (W - 20) / this.items.length);
    return { T, x0, y0, gateX: W / 2, gateY: y0 + lv.rows * T + 26, trayY: TRAY_TOP, slot, trayX0: (W - slot * this.items.length) / 2 };
  }

  get stages() {
    return BUILDER_LEVELS[this.game].length;
  }

  get stageTime() {
    return this.time - this.stageAt;
  }

  /** The goal is reached: a reward, then the next goal, with new buildings and maybe a bigger plot. */
  private nextStage() {
    const reward = 20 + this.stage * 10;
    this.stage += 1;
    const lv = BUILDER_LEVELS[this.game][this.stage];
    const oldCols = this.level.cols;
    const selectedId = this.selected === null ? null : this.items[this.selected]?.id;
    this.level = lv;
    this.items = ITEMS[this.game].filter((it) => it.from <= this.stage);
    if (lv.cols !== oldCols || lv.rows * lv.cols !== this.grid.length) {
      const grid: (Building | null)[] = Array.from({ length: lv.cols * lv.rows }, () => null);
      for (const b of this.grid) if (b && b.col < lv.cols && b.row < lv.rows) grid[b.row * lv.cols + b.col] = b;
      this.grid = grid;
    }
    this.geo = this.layout();
    const at = selectedId ? this.items.findIndex((it) => it.id === selectedId) : -1;
    this.selected = at >= 0 ? at : null;
    // Everyone finds their place again on the new map.
    for (const v of this.visitors) {
      if ((v.state === 'walk' || v.state === 'queue') && v.target) {
        const place = v.target.queue.indexOf(v.id);
        [v.tx, v.ty] = this.spot(v.target, Math.max(0, place));
      } else if (v.state === 'leave') {
        v.tx = this.geo.gateX;
        v.ty = this.geo.gateY + 60;
      }
    }
    this.litter = [];
    this.walkHero(this.geo.gateX + 70, this.geo.gateY + 4);
    this.coins += reward;
    this.base = { earned: this.earned, happy: this.happy, built: this.built };
    this.stageAt = this.time;
    this.fx.confetti(this.W / 2, 200, 40);
    this.fx.text(this.W / 2, 260, `+${reward}`, '#FFE45C', 34);
    this.events.push('star', 'power');
    this.hinted.delete(lv.hint);
    this.say(lv.hint, true);
  }

  get world() {
    return this.level.world;
  }

  get rides() {
    return this.grid.filter((g) => g && g.def.role === 'ride').length;
  }

  get goalNow() {
    switch (this.level.goal.k) {
      case 'coins':
        return this.earned - this.base.earned;
      case 'happy':
        return this.happy - this.base.happy;
      default:
        return this.built - this.base.built;
    }
  }

  get progress() {
    return Math.min(1, this.goalNow / this.level.goal.n);
  }

  /** Only the last goal ends the game, so a finished park always has all its stars. */
  get stars(): 0 | 1 | 2 | 3 {
    return this.state === 'won' ? 3 : 0;
  }

  get score() {
    return this.earned + this.happy * 3;
  }

  tileCenter(i: number): [number, number] {
    const { T, x0, y0 } = this.geo;
    const col = i % this.level.cols;
    const row = Math.floor(i / this.level.cols);
    return [x0 + (col + 0.5) * T, y0 + (row + 0.5) * T];
  }

  /** Where a visitor stands to wait for a building: in a row under it. */
  private spot(bld: Building, place: number): [number, number] {
    const [cx, cy] = this.tileCenter(bld.row * this.level.cols + bld.col);
    const T = this.geo.T;
    const k = place - 1.5;
    return [cx + k * T * 0.2, cy + T * 0.44];
  }

  say(key: string, force = false) {
    if (!force && this.hinted.has(key)) return;
    this.hinted.add(key);
    this.hint = { key, life: 0 };
  }

  private walkHero(x: number, y: number) {
    this.hero.flip = x < this.hero.x;
    this.hero.tx = x;
    this.hero.ty = y;
  }

  // ---------------------------------------------------------------- input

  tap(x: number, y: number) {
    if (this.state !== 'run') return;
    const g = this.geo;
    // The tray.
    if (y >= g.trayY) {
      const i = Math.floor((x - g.trayX0) / g.slot);
      if (i >= 0 && i < this.items.length) {
        this.selected = this.selected === i ? null : i;
        this.events.push('tap');
      }
      return;
    }
    // Litter: a quick tap tidies it.
    for (let i = this.litter.length - 1; i >= 0; i--) {
      const l = this.litter[i];
      if (Math.hypot(l.x - x, l.y - y) < 30) {
        this.litter.splice(i, 1);
        this.fx.sparks(l.x, l.y, '#FFFFFF', 8);
        this.fx.text(l.x, l.y - 20, '+1', '#FFE45C', 22);
        this.coins += 1;
        this.earned += 1;
        this.events.push('whoosh');
        this.walkHero(l.x, l.y + 10);
        return;
      }
    }
    const col = Math.floor((x - g.x0) / g.T);
    const row = Math.floor((y - g.y0) / g.T);
    if (col < 0 || row < 0 || col >= this.level.cols || row >= this.level.rows) return;
    const index = row * this.level.cols + col;
    const [cx, cy] = this.tileCenter(index);
    const bld = this.grid[index];
    if (bld) {
      if (bld.broken) {
        bld.broken = false;
        bld.pop = 1;
        this.fx.sparks(cx, cy - g.T * 0.2, '#FFE45C', 14, 1.2);
        this.fx.ring(cx, cy - g.T * 0.2, '#7CF5B8', g.T * 0.8);
        this.events.push('spring');
      } else if (this.selected !== null && this.items[this.selected].id !== bld.def.id) {
        // Building something else on a taken plot swaps it, giving back half of what the old one cost:
        // the game never ends, so a full park must still be able to change.
        const def = this.items[this.selected];
        const refund = Math.floor(bld.def.cost / 2);
        if (this.coins + refund < def.cost) {
          this.broke = 1;
          this.say('nomoney', true);
          this.events.push('tick');
          return;
        }
        this.coins += refund - def.cost;
        this.sendAway(bld);
        this.grid[index] = { def, col, row, queue: [], riding: [], broken: false, spin: 0, pop: 1 };
        if (def.role === 'ride') this.built += 1;
        this.fx.puffs(cx, cy + g.T * 0.3, 8, 1, '#FFFFFF');
        this.fx.confetti(cx, cy - g.T * 0.3, 10);
        this.fx.text(cx, cy - g.T * 0.5, `-${def.cost - refund}`, '#FFB0B0', 22);
        this.events.push('power');
      } else {
        bld.pop = 0.6;
        this.events.push('tap');
      }
      this.walkHero(cx + g.T * 0.3, cy + g.T * 0.42);
      return;
    }
    if (this.selected === null) {
      this.say('pick', true);
      this.events.push('tick');
      return;
    }
    const def = this.items[this.selected];
    if (this.coins < def.cost) {
      this.broke = 1;
      this.say('nomoney', true);
      this.events.push('tick');
      return;
    }
    this.coins -= def.cost;
    this.grid[index] = { def, col, row, queue: [], riding: [], broken: false, spin: 0, pop: 1 };
    if (def.role === 'ride') this.built += 1;
    this.fx.puffs(cx, cy + g.T * 0.3, 8, 1, '#FFFFFF');
    this.fx.confetti(cx, cy - g.T * 0.3, 10);
    this.fx.text(cx, cy - g.T * 0.5, `-${def.cost}`, '#FFB0B0', 22);
    this.events.push('power');
    this.walkHero(cx + g.T * 0.3, cy + g.T * 0.42);
    if (def.role === 'decor') this.say('decorDone');
    if (this.rides >= 1) this.say('visitors');
    if (this.grid.every(Boolean)) this.say('swap', true);
  }

  /** Everyone waiting for or riding a building that is taken down goes off to choose again. */
  private sendAway(bld: Building) {
    const ids = [...bld.queue, ...bld.riding.map((r) => r.id)];
    for (const v of this.visitors) {
      if (!ids.includes(v.id)) continue;
      v.target = null;
      v.state = 'think';
      v.think = 0.4;
    }
  }

  // ---------------------------------------------------------------- world

  step(dt: number) {
    this.time += dt;
    this.fx.step(dt);
    this.broke = Math.max(0, this.broke - dt * 3);
    if (this.hint) {
      this.hint.life += dt;
      if (this.hint.life > 3.2) this.hint = null;
    }
    const h = this.hero;
    const dx = h.tx - h.x;
    const dy = h.ty - h.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const sp = Math.min(dist, 260 * dt);
      h.x += (dx / dist) * sp;
      h.y += (dy / dist) * sp;
      h.hop += dt * 14;
    } else h.hop = 0;
    this.grid.forEach((b) => b && (b.pop = Math.max(0, b.pop - dt * 3)));

    if (this.state !== 'run') {
      this.endTime += dt;
      this.moveVisitors(dt);
      return;
    }

    this.spawnVisitors(dt);
    this.runBuildings(dt);
    this.moveVisitors(dt);
    this.dropLitter(dt);

    // No clock and no losing: the child plays on until the last goal is reached.
    if (this.goalNow >= this.level.goal.n) {
      if (this.stage < this.stages - 1) this.nextStage();
      else {
        this.state = 'won';
        this.events.push('clear');
        this.fx.confetti(this.W / 2, 200, 40);
      }
    }
  }

  private spawnVisitors(dt: number) {
    const rides = this.grid.filter((b) => b && b.def.role !== 'decor').length;
    if (rides === 0) {
      if (this.time > 4) this.say('build');
      return;
    }
    const decor = this.grid.filter((b) => b && b.def.role === 'decor').length;
    this.spawnIn -= dt * (1 + decor * 0.12 + rides * 0.06);
    if (this.spawnIn > 0 || this.visitors.length >= 26) return;
    this.spawnIn = this.level.spawn * (0.75 + this.rand() * 0.5);
    const g = this.geo;
    this.visitors.push({
      id: this.nextId++,
      x: g.gateX + (this.rand() - 0.5) * 30,
      y: g.gateY + 40,
      tx: g.gateX,
      ty: g.gateY,
      color: VISITOR_COLORS[Math.floor(this.rand() * VISITOR_COLORS.length)],
      skin: SKIN[Math.floor(this.rand() * SKIN.length)],
      hat: Math.floor(this.rand() * 4),
      mood: 1,
      todo: 2 + Math.floor(this.rand() * 2),
      hungry: false,
      state: 'think',
      target: null,
      think: 0.3,
      bubble: null,
      bob: this.rand() * 6,
    });
  }

  private choose(v: Visitor) {
    const wantFood = v.hungry && this.grid.some((b) => b && b.def.role === 'food');
    const options = this.grid.filter(
      (b): b is Building => !!b && !b.broken && (wantFood ? b.def.role === 'food' : b.def.role === 'ride') && b.queue.length < b.def.cap + 2,
    );
    if (options.length === 0) {
      v.mood = Math.max(0, v.mood - 1);
      v.bubble = { kind: 'sad', life: 0 };
      if (this.grid.some((b) => b && b.def.role === 'ride')) this.say(this.grid.some((b) => b?.broken) ? 'broken' : 'full');
      v.todo -= 1;
      if (v.todo <= 0) this.goHome(v);
      else v.think = 1.4;
      return;
    }
    // Shortest line first, but with some taste so not everyone picks the same one.
    options.sort((a, b) => a.queue.length + a.riding.length - (b.queue.length + b.riding.length) + (this.rand() - 0.5) * 2);
    const bld = options[0];
    bld.queue.push(v.id);
    v.target = bld;
    v.state = 'walk';
    const [x, y] = this.spot(bld, bld.queue.length - 1);
    v.tx = x;
    v.ty = y;
  }

  private goHome(v: Visitor) {
    v.state = 'leave';
    v.target = null;
    v.tx = this.geo.gateX + (this.rand() - 0.5) * 20;
    v.ty = this.geo.gateY + 60;
    if (v.mood >= 2) {
      this.happy += 1;
      v.bubble = { kind: 'heart', life: 0 };
      if (v.mood >= 3) {
        this.coins += 2;
        this.earned += 2;
        this.fx.text(v.x, v.y - 40, '+2', '#FFE45C', 20);
      }
    }
  }

  private runBuildings(dt: number) {
    for (const b of this.grid) {
      if (!b || b.def.role === 'decor') continue;
      if (b.riding.length) b.spin += dt * (b.broken ? 0 : 1);
      for (let i = b.riding.length - 1; i >= 0; i--) {
        const r = b.riding[i];
        if (b.broken) continue;
        r.left -= dt;
        if (r.left > 0) continue;
        b.riding.splice(i, 1);
        const v = this.visitors.find((x) => x.id === r.id);
        if (!v) continue;
        const [sx, sy] = this.spot(b, 1.5);
        v.x = sx;
        v.y = sy;
        v.mood = Math.min(3, v.mood + 1);
        if (this.litter.length >= 3) {
          v.mood = Math.max(0, v.mood - 1);
          v.bubble = { kind: 'trash', life: 0 };
          this.say('trash');
        } else v.bubble = { kind: 'heart', life: 0 };
        v.todo -= 1;
        if (b.def.role === 'ride' && this.rand() < 0.5) v.hungry = true;
        else if (b.def.role === 'food') v.hungry = false;
        if (v.todo <= 0) this.goHome(v);
        else {
          v.state = 'think';
          v.think = 0.6;
        }
        if (b.def.role === 'ride' && this.rand() < this.level.breaks) {
          b.broken = true;
          this.events.push('hurt');
          const [cx, cy] = this.tileCenter(b.row * this.level.cols + b.col);
          this.fx.puffs(cx, cy - this.geo.T * 0.2, 6, 0.8, '#9A9A9A');
          this.say('broken');
        }
      }
      // Board the ones who have reached the front of the line.
      while (!b.broken && b.riding.length < b.def.cap && b.queue.length) {
        const id = b.queue[0];
        const v = this.visitors.find((x) => x.id === id);
        if (!v) {
          b.queue.shift();
          continue;
        }
        if (v.state !== 'queue') break;
        b.queue.shift();
        b.riding.push({ id, left: b.def.time });
        v.state = 'ride';
        this.coins += b.def.price;
        this.earned += b.def.price;
        this.fx.text(v.x, v.y - 34, `+${b.def.price}`, '#FFE45C', 22);
        this.events.push('coin');
        b.queue.forEach((qid, qi) => {
          const q = this.visitors.find((x) => x.id === qid);
          if (q) [q.tx, q.ty] = this.spot(b, qi);
        });
      }
    }
  }

  private moveVisitors(dt: number) {
    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      v.bob += dt * 9;
      if (v.bubble) {
        v.bubble.life += dt;
        if (v.bubble.life > 1.4) v.bubble = null;
      }
      if (v.state === 'ride') continue;
      if (v.state === 'think') {
        v.think -= dt;
        if (v.think <= 0 && this.state === 'run') this.choose(v);
        continue;
      }
      const dx = v.tx - v.x;
      const dy = v.ty - v.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.5) {
        const sp = Math.min(dist, SPEED * dt);
        v.x += (dx / dist) * sp;
        v.y += (dy / dist) * sp;
      } else if (v.state === 'walk') v.state = 'queue';
      else if (v.state === 'leave') this.visitors.splice(i, 1);
    }
  }

  private dropLitter(dt: number) {
    if (!this.level.litter) return;
    const foods = this.grid.filter((b): b is Building => !!b && b.def.role === 'food');
    const busy = this.visitors.length;
    if (busy < 3) return;
    this.litterIn -= dt * (1 + foods.length * 0.6);
    if (this.litterIn > 0 || this.litter.length >= 7) return;
    this.litterIn = 7 + this.rand() * 5;
    const v = this.visitors[Math.floor(this.rand() * this.visitors.length)];
    if (!v || v.state === 'ride') return;
    const g = this.geo;
    const x = Math.max(g.x0 + 10, Math.min(g.x0 + this.level.cols * g.T - 10, v.x + (this.rand() - 0.5) * 30));
    const y = Math.max(g.y0 + 10, Math.min(g.gateY - 10, v.y + 6));
    this.litter.push({ x, y, life: 0, kind: Math.floor(this.rand() * 3) });
    this.say('trash');
  }

  drain(): GameSfx[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}

export { H, PER_WORLD };
