import {
  DISHES,
  DOOR,
  FREE_TABLES,
  isDish,
  KITCHEN_Z,
  IN_MAX,
  MACHINE_REACH,
  MACHINE_X,
  MACHINES,
  PADS_SHOWN,
  REGISTER,
  ROOM_D,
  ROOM_WIDTHS,
  TABLE_SLOTS,
  TAKEAWAY,
  TRASH,
  venuePads,
  type DishId,
  type ItemId,
  type MachineDef,
  type MachineId,
  type PadDef,
  type StaffKind,
  type VenueDef,
} from './venues';

/**
 * The restaurant's rules, with no drawing in it. Meters and seconds; x runs right, z toward the door.
 * The scene reads these objects every frame; anything that changes what is drawn (not only where) is read
 * through small selectors, so React only re-renders the piece that changed.
 */

export type Vec = { x: number; z: number };
export type Sfx = 'coin' | 'tap' | 'power' | 'star' | 'whoosh' | 'spring';

export type Walker = Vec & { face: number; moving: boolean; path: Vec[]; speed: number };

export type Customer = Walker & {
  id: number;
  /** Eat-in: queue → toTable → seated → leave. Takeaway: line (outside) → window → leave. */
  state: 'queue' | 'toTable' | 'seated' | 'leave' | 'line' | 'window';
  table: number;
  seat: number;
  color: string;
  skin: string;
  hair: string;
  happy: number;
  /** Leaving with a takeaway bag. */
  bag: boolean;
};

/** Somewhere an order waits: a table or the takeaway window. */
export type OrderSpot = { order: DishId[]; served: DishId[] };

export type Table = Vec &
  OrderSpot & {
    slot: number;
    state: 'free' | 'order' | 'eating' | 'dirty';
    guests: number[];
    eat: number;
    coins: number;
    wipe: number;
  };

export type Takeaway = OrderSpot & { open: boolean; customer: number | null; coins: number };

export type Machine = Vec & {
  index: number;
  id: MachineId;
  def: MachineDef;
  /** Finished items waiting to be picked up. */
  out: number;
  /** Items brought in, waiting to be turned into `out` (machines with an input only). */
  input: number;
  /** Progress of the one being made, 0..1. */
  t: number;
};

export type Staff = Walker & {
  id: number;
  kind: StaffKind;
  carry: ItemId[];
  task:
    | { k: 'idle' }
    | { k: 'fetch'; machine: number; to: number }
    | { k: 'feed'; machine: number }
    | { k: 'serve'; to: number }
    | { k: 'wipe'; table: number }
    | { k: 'cash' };
  coins: number;
  wait: number;
};

export type Pad = PadDef & { paid: number };

export type DinerSave = { bought: string[]; paid: Record<string, number> };

const SKINS = ['#F5D0B5', '#E0AC86', '#C68B5E', '#8D5A3B', '#FFE0C4'];
const SHIRTS = ['#4C9AFF', '#FF6B6B', '#3DDC97', '#FFC93C', '#A99BFF', '#FF8FC7', '#4CC9F0', '#F78C40'];
const HAIRS = ['#3B2A20', '#6B4226', '#E8C07D', '#1E1E1E', '#B5562A'];
const HERO_SPEED = 4.2;
const HERO_R = 0.35;
/** Index used for the takeaway window wherever a table index goes (staff tasks). */
export const TAKEAWAY_SPOT = -1;
/** Where the child (or a waiter) stands to serve the takeaway window, inside. */
export const TAKEAWAY_SERVE = { x: TAKEAWAY.x, z: TAKEAWAY.z - 1 };
/** In front of a machine, where things are picked up and put in. */
const machineFront = (m: Vec) => ({ x: m.x, z: KITCHEN_Z + 0.75 });

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);

export class DinerSim {
  readonly venue: VenueDef;
  coins: number;
  time = 0;
  hero: Walker & { carry: ItemId[]; tray: number } = { x: 0, z: DOOR.z - 2.8, face: Math.PI, moving: false, path: [], speed: HERO_SPEED, carry: [], tray: 3 };
  machines: Machine[] = [];
  tables: Table[] = [];
  takeaway: Takeaway = { open: false, customer: null, order: [], served: [], coins: 0 };
  customers: Customer[] = [];
  staff: Staff[] = [];
  pads: Pad[] = [];
  bought = new Set<string>();
  /** Table looks: 0 simple, 1 cozy, 2 fancy. */
  tier = 0;
  /** Room size: 0 up to EXPANSIONS (see ROOM_WIDTHS). */
  level = 0;
  decor = false;
  /** Coins the busser has brought to the register, waiting for the child. */
  register = 0;
  /** Coins in flight toward the hero (for the scene's sparkles). */
  flying: { x: number; y: number; z: number; t: number }[] = [];
  onPad: Pad | null = null;
  nextOpened = false;
  saveVersion = 0;

  private events: Sfx[] = [];
  private nextId = 1;
  private spawnT = 2;
  private lineT = 6;
  private handT = 0;
  private payT = 0;
  private rng: () => number;

  constructor(venue: VenueDef, coins: number, save: DinerSave | undefined) {
    this.venue = venue;
    this.coins = coins;
    let seed = 7;
    this.rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    this.pads = venuePads(venue).map((p) => ({ ...p, paid: save?.paid[p.id] ?? 0 }));
    for (let i = 0; i < venue.free; i++) this.addMachine(i);
    for (let i = 0; i < FREE_TABLES; i++) this.addTable(i);
    for (const id of save?.bought ?? []) {
      const pad = this.pads.find((p) => p.id === id);
      if (pad) this.apply(pad, false);
    }
  }

  get roomW() {
    return ROOM_WIDTHS[this.level];
  }

  /** The dishes this kitchen can make right now. */
  get menu(): DishId[] {
    return this.machines.map((m) => m.def.out).filter(isDish);
  }

  // ---------------------------------------------------------------- save

  save(): DinerSave {
    const paid: Record<string, number> = {};
    for (const p of this.pads) if (p.paid > 0 && !this.bought.has(p.id)) paid[p.id] = p.paid;
    return { bought: [...this.bought], paid };
  }

  drain(): Sfx[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** The pads on the floor: the next few unbought ones; "next venue" only once everything else is bought. */
  get visiblePads(): Pad[] {
    const open = this.pads.filter((p) => !this.bought.has(p.id));
    const rest = open.filter((p) => p.kind.k !== 'next');
    return rest.length > 0 ? rest.slice(0, PADS_SHOWN) : open;
  }

  staffCount(kind: StaffKind) {
    return this.staff.filter((s) => s.kind === kind).length;
  }

  // ---------------------------------------------------------------- building

  private addMachine(index: number) {
    const id = this.venue.machines[index];
    if (!id || this.machines.some((m) => m.index === index)) return;
    const def = MACHINES[id];
    this.machines.push({ index, id, def, x: MACHINE_X[index], z: KITCHEN_Z, out: def.in ? 0 : 1, input: 0, t: 0 });
    this.machines.sort((a, b) => a.index - b.index);
  }

  private addTable(slot: number) {
    if (this.tables.some((t) => t.slot === slot)) return;
    const p = TABLE_SLOTS[slot];
    this.tables.push({ x: p.x, z: p.z, slot, state: 'free', order: [], served: [], guests: [], eat: 0, coins: 0, wipe: 0 });
  }

  private hire(kind: StaffKind) {
    const n = this.staffCount(kind);
    const start = kind === 'host' ? { x: DOOR.x - 1.4, z: DOOR.z - 1 } : kind === 'cook' ? { x: -3 + n * 2, z: KITCHEN_Z + 1.2 } : { x: 3 + n, z: KITCHEN_Z + 1.8 };
    this.staff.push({ id: this.nextId++, kind, ...start, face: 0, moving: false, path: [], speed: kind === 'host' ? 2.5 : 3.2, carry: [], task: { k: 'idle' }, coins: 0, wait: 0 });
  }

  private apply(pad: Pad, live: boolean) {
    this.bought.add(pad.id);
    const k = pad.kind;
    if (k.k === 'machine') this.addMachine(k.index);
    else if (k.k === 'table') this.addTable(k.index);
    else if (k.k === 'tier') this.tier = Math.max(this.tier, k.tier);
    else if (k.k === 'staff') this.hire(k.staff);
    else if (k.k === 'tray') this.hero.tray = Math.max(this.hero.tray, k.size);
    else if (k.k === 'takeaway') this.takeaway.open = true;
    else if (k.k === 'expand') this.level = Math.max(this.level, k.level);
    else if (k.k === 'decor') this.decor = true;
    else if (k.k === 'next' && live) this.nextOpened = true;
    if (live) {
      this.events.push(k.k === 'expand' ? 'power' : 'star');
      this.saveVersion++;
    }
  }

  // ---------------------------------------------------------------- step

  step(dt: number, stick: Vec) {
    this.time += dt;
    this.moveHero(dt, stick);
    this.cook(dt);
    this.spawn(dt);
    this.spawnLine(dt);
    this.runCustomers(dt);
    this.runTables(dt);
    this.runStaff(dt);
    this.interact(dt);
    for (const f of this.flying) f.t += dt * 2.6;
    this.flying = this.flying.filter((f) => f.t < 1);
  }

  private moveHero(dt: number, stick: Vec) {
    const h = this.hero;
    const len = Math.hypot(stick.x, stick.z);
    h.moving = len > 0.12;
    if (!h.moving) return;
    const s = Math.min(1, len);
    const x = h.x + (stick.x / len) * s * h.speed * dt;
    const z = h.z + (stick.z / len) * s * h.speed * dt;
    h.face = Math.atan2(stick.x, stick.z);
    [h.x, h.z] = this.collide(x, z, HERO_R);
  }

  /** Keeps a round body (radius r) out of the walls, the kitchen counter, tables and counters. */
  private collide(x: number, z: number, r: number): [number, number] {
    const half = this.roomW / 2;
    x = Math.max(-half + 0.3 + r, Math.min(half - 0.3 - r, x));
    z = Math.max(KITCHEN_Z + 0.2 + r, Math.min(ROOM_D / 2 - 0.3 - r, z));
    const boxes: { x: number; z: number; hw: number; hd: number }[] = this.tables.map((t) => ({ x: t.x, z: t.z, hw: 1.05, hd: 0.5 }));
    boxes.push({ x: REGISTER.x, z: REGISTER.z, hw: 0.55, hd: 0.35 }, { x: TRASH.x, z: TRASH.z, hw: 0.28, hd: 0.28 });
    if (this.takeaway.open) boxes.push({ x: TAKEAWAY.x, z: TAKEAWAY.z, hw: 0.95, hd: 0.4 });
    for (const b of boxes) {
      const nx = Math.max(b.x - b.hw, Math.min(b.x + b.hw, x));
      const nz = Math.max(b.z - b.hd, Math.min(b.z + b.hd, z));
      const dx = x - nx;
      const dz = z - nz;
      const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-4) {
        const ox = b.hw - Math.abs(x - b.x);
        const oz = b.hd - Math.abs(z - b.z);
        if (ox < oz) x = b.x + Math.sign(x - b.x || 1) * (b.hw + r);
        else z = b.z + Math.sign(z - b.z || 1) * (b.hd + r);
      } else {
        x = nx + (dx / d) * r;
        z = nz + (dz / d) * r;
      }
    }
    return [x, z];
  }

  /** Every machine works on its own; one with an input only while something was brought to it. */
  private cook(dt: number) {
    const speed = 1 + this.staffCount('cook') * 0.3;
    for (const m of this.machines) {
      const busy = m.out < m.def.max && (!m.def.in || m.input > 0);
      if (!busy) {
        m.t = 0;
        continue;
      }
      m.t += (dt * speed) / m.def.cook;
      if (m.t >= 1) {
        m.t = 0;
        m.out++;
        if (m.def.in) m.input--;
      }
    }
  }

  // ---------------------------------------------------------------- customers

  private newCustomer(x: number, z: number, state: Customer['state'], seat: number): Customer {
    const pick = <T,>(a: T[]) => a[Math.floor(this.rng() * a.length)];
    return { id: this.nextId++, x, z, face: Math.PI, moving: true, path: [], speed: 2.2, state, table: -1, seat, color: pick(SHIRTS), skin: pick(SKINS), hair: pick(HAIRS), happy: 0, bag: false };
  }

  private spawn(dt: number) {
    this.spawnT -= dt;
    const queue = this.customers.filter((c) => c.state === 'queue').length;
    if (this.spawnT > 0 || queue >= 4 || this.menu.length === 0) return;
    const tables = this.tables.length;
    this.spawnT = Math.max(2, 8 - tables * 0.5 - (this.decor ? 1 : 0) - this.tier * 0.5) * (0.8 + this.rng() * 0.4);
    const party = this.rng() < 0.35 && tables > 2 ? 2 : 1;
    for (let i = 0; i < party; i++) this.customers.push(this.newCustomer(DOOR.x + (i - 0.5) * 0.5, ROOM_D / 2 + 1.5, 'queue', i));
    this.layQueue();
  }

  /** Takeaway customers walk up the sidewalk to the window. */
  private spawnLine(dt: number) {
    if (!this.takeaway.open) return;
    this.lineT -= dt;
    const line = this.customers.filter((c) => c.state === 'line' || c.state === 'window').length;
    if (this.lineT > 0 || line >= 3 || this.menu.length === 0) return;
    this.lineT = 7 + this.rng() * 5;
    this.customers.push(this.newCustomer(this.roomW / 2 + 3, ROOM_D / 2 + 1.3, 'line', 0));
    this.layLine();
  }

  private layQueue() {
    this.customers
      .filter((c) => c.state === 'queue')
      .forEach((c, i) => {
        c.path = [{ x: DOOR.x - 0.9 + (i % 2) * 0.6, z: DOOR.z - 0.9 + Math.floor(i / 2) * 0.7 }];
      });
  }

  /** Lines up the takeaway customers outside: the first at the window gets to order once there. */
  private layLine() {
    this.customers
      .filter((c) => c.state === 'line' || c.state === 'window')
      .forEach((c, i) => {
        c.path = [{ x: TAKEAWAY.x + i * 0.8, z: ROOM_D / 2 + 0.75 + (i > 0 ? 0.15 : 0) }];
        if (i === 0 && c.state === 'line') c.state = 'window';
      });
  }

  private seatNext(): boolean {
    const waiting = this.customers.filter((c) => c.state === 'queue');
    if (!waiting.length) return false;
    const table = this.tables.find((t) => t.state === 'free' && t.guests.length === 0);
    if (!table) return false;
    const first = waiting[0];
    const party = waiting.filter((c, i) => i < 2 && (c === first || (c.seat === 1 && first.seat === 0 && Math.abs(c.id - first.id) === 1)));
    party.forEach((c, i) => {
      c.state = 'toTable';
      c.table = this.tables.indexOf(table);
      c.seat = i;
      const seatX = table.x + (i === 0 ? -0.78 : 0.78);
      const aisleZ = table.z + 1.35;
      c.path = [
        { x: DOOR.x, z: aisleZ },
        { x: seatX, z: aisleZ },
        { x: seatX, z: table.z + 0.05 },
      ];
      table.guests.push(c.id);
    });
    table.state = 'order';
    table.order = this.makeOrder(party.length);
    this.events.push('tap');
    this.layQueue();
    return true;
  }

  private makeOrder(people: number): DishId[] {
    const menu = this.menu;
    const order: DishId[] = [];
    for (let i = 0; i < people; i++) {
      const n = this.rng() < 0.4 && menu.length > 1 ? 2 : 1;
      for (let k = 0; k < n; k++) order.push(menu[Math.floor(this.rng() * menu.length)]);
    }
    return order;
  }

  private walk(w: Walker, dt: number): boolean {
    const target = w.path[0];
    if (!target) {
      w.moving = false;
      return true;
    }
    const dx = target.x - w.x;
    const dz = target.z - w.z;
    const d = Math.hypot(dx, dz);
    const stepLen = w.speed * dt;
    w.moving = true;
    if (d <= stepLen) {
      w.x = target.x;
      w.z = target.z;
      w.path.shift();
      if (!w.path.length) w.moving = false;
      return w.path.length === 0;
    }
    w.x += (dx / d) * stepLen;
    w.z += (dz / d) * stepLen;
    w.face = Math.atan2(dx, dz);
    return false;
  }

  private runCustomers(dt: number) {
    const ta = this.takeaway;
    for (const c of this.customers) {
      const arrived = this.walk(c, dt);
      if (c.state === 'toTable' && arrived) {
        c.state = 'seated';
        c.face = this.tables[c.table].x > c.x ? Math.PI / 2 : -Math.PI / 2;
      }
      if (c.state === 'window' && arrived && ta.customer === null) {
        ta.customer = c.id;
        ta.order = this.makeOrder(1 + (this.rng() < 0.5 ? 1 : 0));
        ta.served = [];
        c.face = Math.PI;
        this.events.push('tap');
      }
      if (c.happy > 0) c.happy -= dt;
    }
    // The window's order is complete: pay, take the bag and go.
    if (ta.customer !== null && ta.order.length === 0 && ta.served.length > 0) {
      const c = this.customers.find((g) => g.id === ta.customer);
      ta.coins += Math.round(ta.served.reduce((sum, d) => sum + DISHES[d].price, 0) * this.venue.mult) + 1;
      ta.served = [];
      ta.customer = null;
      if (c) {
        c.state = 'leave';
        c.bag = true;
        c.happy = 1.6;
        c.path = [{ x: -this.roomW / 2 - 4, z: ROOM_D / 2 + 1.4 }];
      }
      this.events.push('spring');
      this.layLine();
    }
    this.customers = this.customers.filter((c) => !(c.state === 'leave' && c.path.length === 0));
  }

  private runTables(dt: number) {
    for (const t of this.tables) {
      if (t.state === 'order' && t.order.length === 0 && t.guests.every((id) => this.customers.find((c) => c.id === id)?.state === 'seated')) {
        t.state = 'eating';
        t.eat = 4.5;
      } else if (t.state === 'eating') {
        t.eat -= dt;
        if (t.eat <= 0) this.finishMeal(t);
      }
    }
  }

  private finishMeal(t: Table) {
    const base = t.served.reduce((sum, d) => sum + DISHES[d].price, 0);
    t.coins = Math.round(base * this.venue.mult) + t.guests.length * (1 + this.tier * 2) + (this.decor ? 2 : 0);
    t.state = 'dirty';
    t.wipe = 0.8;
    for (const id of t.guests) {
      const c = this.customers.find((g) => g.id === id);
      if (!c) continue;
      c.state = 'leave';
      c.happy = 1.6;
      c.path = [
        { x: c.x, z: t.z + 1.35 },
        { x: DOOR.x + 0.6, z: t.z + 1.35 },
        { x: DOOR.x + 0.6, z: ROOM_D / 2 + 1.8 },
      ];
    }
    t.guests = [];
    this.events.push('spring');
  }

  /** Puts carried dishes the spot still needs on it. Returns how many went on. */
  private serve(carry: ItemId[], spot: OrderSpot): number {
    let n = 0;
    for (let i = carry.length - 1; i >= 0; i--) {
      const item = carry[i];
      if (!isDish(item)) continue;
      const k = spot.order.indexOf(item);
      if (k < 0) continue;
      spot.order.splice(k, 1);
      spot.served.push(item);
      carry.splice(i, 1);
      n++;
    }
    return n;
  }

  private clean(t: Table) {
    t.state = 'free';
    t.served = [];
    t.coins = 0;
    t.wipe = 0;
  }

  /** The order spot for a staff target: a table index, or TAKEAWAY_SPOT. */
  private spot(i: number): OrderSpot | null {
    if (i === TAKEAWAY_SPOT) return this.takeaway.customer !== null ? this.takeaway : null;
    const t = this.tables[i];
    return t && t.state === 'order' ? t : null;
  }

  // ---------------------------------------------------------------- the hero touching things

  private interact(dt: number) {
    const h = this.hero;
    this.handT -= dt;

    if (dist(h, { x: DOOR.x - 0.6, z: DOOR.z - 1.2 }) < 1.5 && this.staffCount('host') === 0) this.seatNext();

    // Kitchen: put in what a machine needs, then take what it made. One item at a time, so it reads as a flow.
    if (this.handT <= 0 && h.z < KITCHEN_Z + 1.35) {
      for (const m of this.machines) {
        if (Math.abs(h.x - m.x) > MACHINE_REACH) continue;
        const k = m.def.in ? h.carry.lastIndexOf(m.def.in) : -1;
        if (k >= 0 && m.input < IN_MAX) {
          h.carry.splice(k, 1);
          m.input++;
          this.handT = 0.16;
          this.events.push('tap');
        } else if (m.out > 0 && h.carry.length < h.tray) {
          m.out--;
          h.carry.push(m.def.out);
          this.handT = 0.16;
          this.events.push('tap');
        }
        break;
      }
    }

    for (const t of this.tables) {
      if (dist(h, t) > 1.7) continue;
      if (t.state === 'order' && h.carry.length && this.serve(h.carry, t) > 0) this.events.push('whoosh');
      if (t.state === 'dirty') {
        if (t.coins > 0) this.collect(t.coins, t.x, 0.9, t.z, () => (t.coins = 0));
        t.wipe -= dt;
        if (t.wipe <= 0) this.clean(t);
      }
    }

    const ta = this.takeaway;
    if (ta.open && dist(h, TAKEAWAY_SERVE) < 1.4) {
      if (ta.customer !== null && h.carry.length && this.serve(h.carry, ta) > 0) this.events.push('whoosh');
      if (ta.coins > 0) this.collect(ta.coins, TAKEAWAY.x, 1.1, TAKEAWAY.z, () => (ta.coins = 0));
    }

    if (this.register > 0 && dist(h, REGISTER) < 1.5) this.collect(this.register, REGISTER.x, 1.1, REGISTER.z, () => (this.register = 0));

    if (h.carry.length && dist(h, TRASH) < 0.75) {
      h.carry = [];
      this.events.push('whoosh');
    }

    const pad = this.visiblePads.find((p) => dist(h, p) < 0.85) ?? null;
    if (pad !== this.onPad) this.payT = 0.25;
    this.onPad = pad;
    if (pad && !h.moving) {
      this.payT -= dt;
      if (this.payT <= 0 && this.coins > 0) {
        const chunk = Math.min(this.coins, pad.cost - pad.paid, Math.max(1, Math.ceil((pad.cost * dt) / 1.4)));
        this.coins -= chunk;
        pad.paid += chunk;
        if (Math.floor(this.time * 8) % 2 === 0) this.events.push('coin');
        if (pad.paid >= pad.cost) this.apply(pad, true);
        else this.saveVersion++;
      }
    }
  }

  private collect(amount: number, x: number, y: number, z: number, done: () => void) {
    this.coins += amount;
    for (let i = 0; i < Math.min(8, amount); i++) this.flying.push({ x: x + (this.rng() - 0.5) * 0.6, y, z: z + (this.rng() - 0.5) * 0.6, t: -i * 0.08 });
    done();
    this.events.push('coin');
    this.saveVersion++;
  }

  // ---------------------------------------------------------------- staff

  private runStaff(dt: number) {
    for (const s of this.staff) {
      if (s.kind === 'host') this.runHost(s, dt);
      else if (s.kind === 'cook') this.runCook(s, dt);
      else if (s.kind === 'waiter') this.runWaiter(s, dt);
      else this.runBusser(s, dt);
    }
  }

  private runHost(s: Staff, dt: number) {
    const post = { x: DOOR.x - 1.4, z: DOOR.z - 1.1 };
    if (!s.path.length && dist(s, post) > 0.1) s.path = [post];
    this.walk(s, dt);
    s.wait -= dt;
    if (!s.moving && s.wait <= 0 && this.seatNext()) {
      s.wait = 1.2;
      s.face = Math.PI;
    }
  }

  /** Cooks keep the chain going: they carry buns to the grill, dough to the toppings table, and so on. */
  private runCook(s: Staff, dt: number) {
    const task = s.task;
    if (task.k === 'idle' && !s.path.length) {
      const busy = new Set(this.staff.flatMap((o) => (o !== s && o.task.k === 'fetch' && o.kind === 'cook' ? [o.task.to] : [])));
      for (const to of this.machines) {
        if (!to.def.in || busy.has(to.index) || to.input >= IN_MAX) continue;
        const from = this.machines.find((m) => m.def.out === to.def.in && m.out > 0);
        if (!from) continue;
        s.task = { k: 'fetch', machine: from.index, to: to.index };
        s.path = [machineFront(from)];
        break;
      }
      if (s.task.k === 'idle') {
        s.wait -= dt;
        if (s.wait <= 0) {
          // Nothing to carry: check on a machine.
          const m = this.machines[Math.floor(this.rng() * this.machines.length)];
          if (m) s.path = [{ x: m.x + (this.rng() - 0.5) * 0.6, z: KITCHEN_Z + 0.85 }];
          s.wait = 2 + this.rng() * 2;
        }
      }
    } else if (task.k === 'fetch' && !s.path.length) {
      const from = this.machines.find((m) => m.index === task.machine);
      const to = this.machines.find((m) => m.index === task.to);
      while (from && to && from.out > 0 && s.carry.length < 3 && to.input + s.carry.length < IN_MAX) {
        from.out--;
        s.carry.push(from.def.out);
      }
      if (to && s.carry.length) {
        s.task = { k: 'feed', machine: to.index };
        s.path = [machineFront(to)];
      } else {
        s.carry = [];
        s.task = { k: 'idle' };
      }
    } else if (task.k === 'feed' && !s.path.length) {
      const to = this.machines.find((m) => m.index === task.machine);
      if (to) to.input += s.carry.length;
      s.carry = [];
      s.task = { k: 'idle' };
    }
    this.walk(s, dt);
    if (!s.moving && s.task.k === 'idle') s.face = Math.PI;
  }

  private runWaiter(s: Staff, dt: number) {
    const task = s.task;
    if (task.k === 'idle') {
      const busy = new Set(this.staff.flatMap((o) => (o !== s && (o.task.k === 'fetch' || o.task.k === 'serve') && o.kind === 'waiter' ? [o.task.to] : [])));
      const spots = [...this.tables.map((_, i) => i), TAKEAWAY_SPOT];
      for (const i of spots) {
        const sp = this.spot(i);
        if (!sp || busy.has(i) || !sp.order.length) continue;
        const m = this.machines.find((mm) => mm.out > 0 && isDish(mm.def.out) && sp.order.includes(mm.def.out));
        if (!m) continue;
        s.task = { k: 'fetch', machine: m.index, to: i };
        s.path = [machineFront(m)];
        break;
      }
      if (s.task.k === 'idle' && !s.path.length) {
        const rest = { x: 3.3, z: KITCHEN_Z + 1.6 + (s.id % 2) * 0.9 };
        if (dist(s, rest) > 0.2) s.path = [rest];
      }
    } else if (task.k === 'fetch' && !s.path.length) {
      const m = this.machines.find((mm) => mm.index === task.machine);
      const sp = this.spot(task.to);
      if (m && sp) {
        const item = m.def.out;
        while (m.out > 0 && s.carry.length < 2 && isDish(item) && sp.order.filter((d) => d === item).length > s.carry.filter((d) => d === item).length) {
          m.out--;
          s.carry.push(item);
        }
      }
      if (!s.carry.length || !sp) {
        s.carry = [];
        s.task = { k: 'idle' };
      } else {
        s.task = { k: 'serve', to: task.to };
        if (task.to === TAKEAWAY_SPOT) s.path = [TAKEAWAY_SERVE];
        else {
          const t = this.tables[task.to];
          s.path = [
            { x: t.x, z: t.z - 1.1 },
            { x: t.x, z: t.z - 0.75 },
          ];
        }
      }
    } else if (task.k === 'serve' && !s.path.length) {
      const sp = this.spot(task.to);
      if (sp) this.serve(s.carry, sp);
      s.carry = [];
      s.task = { k: 'idle' };
    }
    this.walk(s, dt);
  }

  private runBusser(s: Staff, dt: number) {
    const task = s.task;
    if (task.k === 'idle') {
      const busy = new Set(this.staff.flatMap((o) => (o !== s && o.task.k === 'wipe' ? [o.task.table] : [])));
      const ti = this.tables.findIndex((t, i) => t.state === 'dirty' && !busy.has(i));
      if (ti >= 0) {
        const t = this.tables[ti];
        s.task = { k: 'wipe', table: ti };
        s.path = [
          { x: t.x, z: t.z + 1.35 },
          { x: t.x, z: t.z + 0.75 },
        ];
      } else if (s.coins > 0) {
        s.task = { k: 'cash' };
        s.path = [{ x: REGISTER.x + 0.9, z: REGISTER.z - 0.4 }];
      } else if (!s.path.length) {
        const rest = { x: 5, z: ROOM_D / 2 - 3.4 };
        if (dist(s, rest) > 0.2) s.path = [rest];
      }
    } else if (task.k === 'wipe' && !s.path.length) {
      const t = this.tables[task.table];
      if (t.state === 'dirty') {
        s.wait += dt;
        if (s.wait > 1.1) {
          s.coins += t.coins;
          this.clean(t);
          s.wait = 0;
          s.task = { k: 'idle' };
        }
      } else {
        s.task = { k: 'idle' };
      }
    } else if (task.k === 'cash' && !s.path.length) {
      this.register += s.coins;
      s.coins = 0;
      s.task = { k: 'idle' };
    }
    this.walk(s, dt);
  }
}
