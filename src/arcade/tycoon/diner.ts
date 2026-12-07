import type { GameSfx } from '../audio';
import { Fx } from '../skia/fx';
import { DINER_LEVELS, DISHES, SKIN, VISITOR_COLORS, rng, type DinerLevel, type DishId } from './config';

export const MAX_HEARTS = 3;
const STATION_STOCK = 2;
const LINE_MAX = 4;
const EAT = 2.6;

export type Station = {
  dish: DishId;
  /** -1 when idle, otherwise seconds cooked so far. */
  cook: number;
  ready: number;
  /** Not bought yet: tap it to buy for this price. */
  price: number | null;
  x: number;
  pop: number;
};

export type Guest = {
  id: number;
  color: string;
  skin: string;
  hat: number;
  order: DishId[];
  served: boolean[];
  patience: number;
  /** 'line' at the door, then 'walk' → 'think' → 'order' → 'eat' → 'leave'. */
  state: 'line' | 'walk' | 'think' | 'order' | 'eat' | 'leave';
  t: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  table: number;
  bob: number;
  angry: boolean;
};

export type Table = { x: number; y: number; open: boolean; guest: number | null; dirty: boolean; pop: number };

/** One day in the restaurant as plain numbers; drawing only reads it. */
export class DinerSim {
  level: DinerLevel;
  W: number;
  time = 0;
  coins: number;
  earned = 0;
  served = 0;
  hearts = MAX_HEARTS;
  hurt = 0;
  stations: Station[];
  tables: Table[];
  guests: Guest[] = [];
  state: 'run' | 'won' | 'lost' = 'run';
  endTime = 0;
  fx = new Fx();
  events: GameSfx[] = [];
  hint: { key: string; life: number } | null = null;
  hero = { x: 0, y: 0, tx: 0, ty: 0, hop: 0, flip: false, carry: null as DishId | null, carryT: 0 };
  broke = 0;
  /** Layout, in world units. */
  stationW: number;
  stationY = 214;
  doorX: number;
  lineY = 664;
  private rand: () => number;
  private nextId = 1;
  private spawnIn = 1.5;
  private hinted = new Set<string>();

  /**
   * Which goal the restaurant is on. The game is one long day: reaching a goal brings the next one, and
   * what the child bought stays (in the second world it is a new restaurant with a new menu, but just as
   * many tables).
   */
  stage: number;
  /** When the current goal began, for its opening sentence. */
  stageAt = 0;
  private base = { earned: 0, served: 0 };

  constructor(levelIndex: number, W: number) {
    this.stage = levelIndex;
    this.level = DINER_LEVELS[levelIndex];
    this.W = W;
    const lv = this.level;
    this.coins = lv.coins;
    this.rand = rng(lv.seed * 7919);
    this.stationW = 0;
    this.stations = [];
    this.placeStations([...lv.stations.map((dish) => ({ dish, price: null as number | null })), ...lv.buy.map((b) => ({ dish: b.dish, price: b.cost as number | null }))]);
    this.tables = [];
    this.placeTables(lv.maxTables, lv.tables);
    this.doorX = W - 40;
    this.hero.x = this.hero.tx = W / 2;
    this.hero.y = this.hero.ty = 284;
    this.say(lv.hint, true);
  }

  get world() {
    return this.level.world;
  }

  get stages() {
    return DINER_LEVELS.length;
  }

  get stageTime() {
    return this.time - this.stageAt;
  }

  /** Lays the stations out in a row, keeping what is cooking or ready at the ones that stay. */
  private placeStations(list: { dish: DishId; price: number | null }[]) {
    const old = new Map(this.stations.map((s) => [s.dish, s]));
    this.stationW = Math.min(118, (this.W - 24) / list.length);
    const sx0 = (this.W - this.stationW * list.length) / 2;
    this.stations = list.map((s, i) => {
      const was = old.get(s.dish);
      return { ...s, cook: was && s.price === null ? was.cook : -1, ready: was && s.price === null ? was.ready : 0, x: sx0 + (i + 0.5) * this.stationW, pop: 0 };
    });
  }

  /** Tables: 3 across (2 on a narrow phone), in rows down the dining room. Tables that exist keep their state. */
  private placeTables(count: number, open: number) {
    const cols = this.W < 360 ? 2 : 3;
    const tw = Math.min(170, (this.W - 20) / cols);
    const tx0 = (this.W - tw * cols) / 2;
    this.tables = Array.from({ length: count }, (_, i) => {
      const was = this.tables[i];
      return {
        x: tx0 + ((i % cols) + 0.5) * tw,
        y: 352 + Math.floor(i / cols) * (count > cols * 2 ? 92 : 128),
        open: i < open || !!was?.open,
        guest: was?.guest ?? null,
        dirty: was?.dirty ?? false,
        pop: 0,
      };
    });
  }

  /** The goal is reached: a reward, then the next goal, with new dishes to buy and room for more tables. */
  private nextStage() {
    const reward = 15 + this.stage * 8;
    const oldWorld = this.level.world;
    this.stage += 1;
    const lv = DINER_LEVELS[this.stage];
    this.level = lv;
    const openTables = this.tables.filter((t) => t.open).length;
    if (lv.world !== oldWorld) {
      // A new restaurant: today's guests go home, the old kitchen stays behind.
      for (const g of this.guests) if (g.state !== 'leave') this.leave(g);
      this.tables.forEach((t) => {
        t.guest = null;
        t.dirty = false;
      });
      this.stations = [];
      this.hero.carry = null;
      this.placeStations([...lv.stations.map((dish) => ({ dish, price: null as number | null })), ...lv.buy.map((b) => ({ dish: b.dish, price: b.cost as number | null }))]);
    } else {
      const owned = this.stations.filter((s) => s.price === null).map((s) => s.dish);
      const open = [...owned, ...lv.stations.filter((d) => !owned.includes(d))];
      const forSale = new Map<DishId, number>();
      this.stations.forEach((s) => s.price !== null && !open.includes(s.dish) && forSale.set(s.dish, s.price));
      lv.buy.forEach((b) => !open.includes(b.dish) && forSale.set(b.dish, b.cost));
      this.placeStations([...open.map((dish) => ({ dish, price: null as number | null })), ...[...forSale].map(([dish, price]) => ({ dish, price: price as number | null }))]);
    }
    const count = Math.max(lv.maxTables, openTables);
    this.placeTables(count, Math.max(lv.tables, openTables));
    // Seated guests move with their table.
    for (const g of this.guests) {
      if (g.state === 'leave' || g.state === 'line' || g.table < 0) continue;
      const t = this.tables[g.table];
      g.tx = t.x - 44;
      g.ty = t.y - 6;
      if (g.state !== 'walk') {
        g.x = g.tx;
        g.y = g.ty;
      }
    }
    this.coins += reward;
    this.base = { earned: this.earned, served: this.served };
    this.stageAt = this.time;
    this.fx.confetti(this.W / 2, 200, 40);
    this.fx.text(this.W / 2, 260, `+${reward}`, '#FFE45C', 34);
    this.events.push('star', 'power');
    this.hinted.delete(lv.hint);
    this.say(lv.hint, true);
  }

  get goalNow() {
    return this.level.goal.k === 'served' ? this.served - this.base.served : this.earned - this.base.earned;
  }

  get progress() {
    return Math.min(1, this.goalNow / this.level.goal.n);
  }

  /** Only the last goal ends the game, so a finished restaurant always has all its stars. */
  get stars(): 0 | 1 | 2 | 3 {
    return this.state === 'won' ? 3 : 0;
  }

  get score() {
    return this.earned + this.served * 2;
  }

  /** The next locked table: only it shows a price, so the room fills from the front. */
  get nextTable() {
    return this.tables.findIndex((t) => !t.open);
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
    // Kitchen stations.
    if (y > 110 && y < this.stationY + 40) {
      const st = this.stations.find((s) => Math.abs(s.x - x) < this.stationW / 2);
      if (!st) return;
      this.walkHero(st.x, 284);
      if (st.price !== null) {
        if (this.coins < st.price) return this.noMoney();
        this.coins -= st.price;
        this.fx.text(st.x, 140, `-${st.price}`, '#FFB0B0', 22);
        this.fx.confetti(st.x, 150, 12);
        st.price = null;
        st.pop = 1;
        this.events.push('power');
        this.say('newDish');
        return;
      }
      if (st.cook < 0 && st.ready < STATION_STOCK) {
        st.cook = 0;
        st.pop = 0.6;
        this.events.push('tap');
      } else this.events.push('tick');
      return;
    }
    // Tables.
    for (let i = 0; i < this.tables.length; i++) {
      const t = this.tables[i];
      if (Math.abs(t.x - x) > 70 || Math.abs(t.y - y) > 56) continue;
      if (!t.open) {
        if (i !== this.nextTable) return;
        if (this.coins < this.level.tableCost) return this.noMoney();
        this.coins -= this.level.tableCost;
        t.open = true;
        t.pop = 1;
        this.fx.text(t.x, t.y - 40, `-${this.level.tableCost}`, '#FFB0B0', 22);
        this.fx.puffs(t.x, t.y + 20, 8);
        this.events.push('power');
        return;
      }
      this.walkHero(t.x + 54, t.y + 6);
      if (t.dirty) {
        t.dirty = false;
        t.pop = 1;
        this.fx.sparks(t.x, t.y - 6, '#FFFFFF', 10);
        this.fx.ring(t.x, t.y, '#BFF4FF', 70);
        this.events.push('whoosh');
        return;
      }
      const g = this.guests.find((q) => q.id === t.guest);
      if (!g || g.state !== 'order') return;
      let gave = false;
      g.order.forEach((dish, k) => {
        if (g.served[k]) return;
        const st = this.stations.find((s) => s.dish === dish && s.ready > 0);
        if (!st) return;
        st.ready -= 1;
        g.served[k] = true;
        gave = true;
        this.hero.carry = dish;
        this.hero.carryT = 0.5;
      });
      if (!gave) {
        this.say('cookFirst', true);
        this.events.push('tick');
        return;
      }
      this.events.push('land');
      if (g.served.every(Boolean)) {
        g.state = 'eat';
        g.t = 0;
      }
      return;
    }
  }

  private noMoney() {
    this.broke = 1;
    this.say('nomoney', true);
    this.events.push('tick');
  }

  // ---------------------------------------------------------------- world

  step(dt: number) {
    this.time += dt;
    this.fx.step(dt);
    this.broke = Math.max(0, this.broke - dt * 3);
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.hint) {
      this.hint.life += dt;
      if (this.hint.life > 3.2) this.hint = null;
    }
    const h = this.hero;
    h.carryT = Math.max(0, h.carryT - dt);
    if (h.carryT === 0) h.carry = null;
    const dx = h.tx - h.x;
    const dy = h.ty - h.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const sp = Math.min(dist, 420 * dt);
      h.x += (dx / dist) * sp;
      h.y += (dy / dist) * sp;
      h.hop += dt * 16;
    } else h.hop = 0;
    this.stations.forEach((s) => (s.pop = Math.max(0, s.pop - dt * 3)));
    this.tables.forEach((t) => (t.pop = Math.max(0, t.pop - dt * 3)));

    if (this.state !== 'run') {
      this.endTime += dt;
      this.moveGuests(dt);
      return;
    }

    for (const s of this.stations) {
      if (s.cook < 0) continue;
      s.cook += dt;
      if (s.cook >= DISHES[s.dish].cook) {
        s.cook = -1;
        s.ready += 1;
        s.pop = 1;
        this.fx.sparks(s.x, this.stationY - 70, '#FFE45C', 8, 0.7);
        this.events.push('star');
        this.say('serve');
      }
    }

    this.spawnGuests(dt);
    this.seatGuests();
    this.runGuests(dt);
    this.moveGuests(dt);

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

  private menu(): DishId[] {
    return this.stations.filter((s) => s.price === null).map((s) => s.dish);
  }

  private spawnGuests(dt: number) {
    this.spawnIn -= dt;
    if (this.spawnIn > 0) return;
    this.spawnIn = this.level.spawn * (0.7 + this.rand() * 0.6);
    const waiting = this.guests.filter((g) => g.state === 'line').length;
    if (waiting >= LINE_MAX) return;
    const menu = this.menu();
    const n = 1 + (this.level.maxOrder > 1 && this.rand() < 0.45 ? 1 : 0);
    const order: DishId[] = [];
    for (let i = 0; i < n; i++) order.push(menu[Math.floor(this.rand() * menu.length)]);
    this.guests.push({
      id: this.nextId++,
      color: VISITOR_COLORS[Math.floor(this.rand() * VISITOR_COLORS.length)],
      skin: SKIN[Math.floor(this.rand() * SKIN.length)],
      hat: Math.floor(this.rand() * 4),
      order,
      served: order.map(() => false),
      patience: this.level.patience,
      state: 'line',
      t: 0,
      x: this.W + 30,
      y: this.lineY,
      tx: this.doorX - waiting * 46,
      ty: this.lineY,
      table: -1,
      bob: this.rand() * 6,
      angry: false,
    });
  }

  private seatGuests() {
    for (const g of this.guests) {
      if (g.state !== 'line') continue;
      const ti = this.tables.findIndex((t) => t.open && !t.dirty && t.guest === null);
      if (ti < 0) {
        if (this.guests.filter((q) => q.state === 'line').length >= 3) {
          this.say(this.tables.some((t) => t.dirty) ? 'clean' : 'line');
        }
        break;
      }
      const t = this.tables[ti];
      t.guest = g.id;
      g.table = ti;
      g.state = 'walk';
      g.tx = t.x - 44;
      g.ty = t.y - 6;
    }
    // The line moves up.
    this.guests.filter((g) => g.state === 'line').forEach((g, i) => (g.tx = this.doorX - i * 46));
  }

  private runGuests(dt: number) {
    for (const g of this.guests) {
      g.bob += dt * 8;
      if (g.state === 'line' || g.state === 'order') {
        // Patience only runs while there is something to wait for.
        g.patience -= dt * (g.state === 'line' ? 0.5 : 1);
        if (g.patience <= 0) this.storm(g);
      } else if (g.state === 'think') {
        g.t += dt;
        if (g.t > 0.9) {
          g.state = 'order';
          g.t = 0;
        }
      } else if (g.state === 'eat') {
        g.t += dt;
        if (g.t > EAT) this.pay(g);
      }
    }
  }

  private pay(g: Guest) {
    const base = g.order.reduce((s, d) => s + DISHES[d].price, 0);
    const tip = Math.round((g.patience / this.level.patience) * 3);
    const t = this.tables[g.table];
    this.coins += base + tip;
    this.earned += base + tip;
    this.served += 1;
    this.fx.text(t.x, t.y - 60, `+${base + tip}`, '#FFE45C', 28);
    this.fx.sparks(t.x, t.y - 40, '#FFE45C', 10, 0.8);
    this.events.push('coin');
    t.guest = null;
    t.dirty = true;
    this.say('clean');
    this.leave(g);
  }

  private storm(g: Guest) {
    // A guest who waited too long just leaves without paying; it never ends the game.
    g.angry = true;
    this.hurt = 1;
    this.fx.hit(8, '#FF4D6D');
    this.events.push('hurt');
    if (g.table >= 0) this.tables[g.table].guest = null;
    this.leave(g);
  }

  private leave(g: Guest) {
    g.state = 'leave';
    g.tx = this.W + 50;
    g.ty = this.lineY;
  }

  private moveGuests(dt: number) {
    for (let i = this.guests.length - 1; i >= 0; i--) {
      const g = this.guests[i];
      const dx = g.tx - g.x;
      const dy = g.ty - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.5) {
        const sp = Math.min(dist, (g.state === 'leave' ? 170 : 140) * dt);
        g.x += (dx / dist) * sp;
        g.y += (dy / dist) * sp;
      } else if (g.state === 'walk') {
        g.state = 'think';
        g.t = 0;
      } else if (g.state === 'leave') this.guests.splice(i, 1);
    }
  }

  drain(): GameSfx[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}
