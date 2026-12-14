import {
  AREA_D,
  AREA_WIDTHS,
  BOOTH,
  BOOTH_SELL,
  CART,
  CART_MAX,
  FREE_RIDES,
  GATE,
  PADS_SHOWN,
  parkPads,
  PLAZA,
  QUEUE_MAX,
  queueSpot,
  rideExit,
  rideFor,
  RIDES,
  SLOTS,
  SNACK_PRICE,
  STAFF_HOME,
  STAND,
  STOCK_MAX,
  type PadDef,
  type ParkDef,
  type ParkKind,
  type RideDef,
  type RideId,
  type SnackId,
  type StaffKind,
} from './defs';

export type Vec = { x: number; z: number };
export type Sfx = 'coin' | 'tap' | 'power' | 'star' | 'whoosh' | 'spring';
export type Walker = Vec & { face: number; moving: boolean; path: Vec[]; speed: number };

export type VisitorState = 'toBooth' | 'boothQ' | 'enter' | 'toRide' | 'rideQ' | 'riding' | 'toStand' | 'standQ' | 'wander' | 'leave';

export type Visitor = Walker & {
  id: number;
  state: VisitorState;
  shirt: string;
  skin: string;
  hair: string;
  /** Slot of the ride it is going to / on. */
  ride: number;
  rides: number;
  ate: boolean;
  /** A snack in hand while walking. */
  snack: SnackId | null;
  wait: number;
  happy: number;
};

export type RideState = 'idle' | 'load' | 'run' | 'broken';
export type Ride = Vec & {
  slot: number;
  id: RideId;
  def: RideDef;
  state: RideState;
  /** Seconds into the current run (or loading wait). */
  t: number;
  /** Total running time, for animations that keep going. */
  phase: number;
  riders: number[];
  queue: number[];
  coins: number;
  runs: number;
  /** Fixing progress 0..1 while broken. */
  fix: number;
};

export type Stand = { open: boolean; stock: number; coins: number; queue: number[]; serveT: number };
export type Cart = { out: number; t: number };
export type Litter = Vec & { id: number };

export type StaffTask =
  | { k: 'idle' }
  | { k: 'fix'; slot: number }
  | { k: 'clean'; litter: number }
  | { k: 'fetch' }
  | { k: 'stock' }
  | { k: 'collect'; slot: number }
  | { k: 'cash' };

export type Staff = Walker & { id: number; kind: StaffKind; task: StaffTask; carry: number; coins: number; wait: number };

export type Hero = Walker & { carry: SnackId[]; hands: number };

export type Pad = PadDef & { paid: number };
export type ParkSave = { bought: string[]; paid: Record<string, number> };
export type FlyingCoin = { x: number; y: number; z: number; t: number };

const SKINS = ['#F5D0B5', '#E0AC86', '#C68B5E', '#8D5A3B', '#FFE0C4'];
const SHIRTS = ['#4C9AFF', '#FF6B6B', '#3DDC97', '#FFC93C', '#A99BFF', '#FF8FC7', '#4CC9F0', '#F78C40'];
const SWIM = ['#FF5A7A', '#2EB8E6', '#FFC93C', '#7B5CFF', '#3DDC97', '#FF8A00'];
const HAIRS = ['#3B2A20', '#6B4226', '#E8C07D', '#1E1E1E', '#B5562A'];
const HERO_R = 0.35;
const WALK_R = 0.25;
const TICKET = 2;
const SPAWN_AT = { x: -3, z: AREA_D / 2 + 6 };
const LEAVE_AT = { x: 4, z: AREA_D / 2 + 7 };
/** Booth queue: outside the fence, going out to the street. */
const boothQ = (i: number) => ({ x: BOOTH.x, z: BOOTH.z + 1 + i * 0.6 });
const standQ = (i: number) => ({ x: STAND.x, z: STAND.z + 1.1 + i * 0.6 });
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);

export class ParkSim {
  readonly park: ParkDef;
  readonly kind: ParkKind;
  coins: number;
  hero: Hero = { x: 0, z: 9, face: Math.PI, moving: false, path: [], speed: 4.6, carry: [], hands: 4 };
  rides: Ride[] = [];
  visitors: Visitor[] = [];
  staff: Staff[] = [];
  litter: Litter[] = [];
  stand: Stand = { open: false, stock: 0, coins: 0, queue: [], serveT: 0 };
  cart: Cart = { out: 1, t: 0 };
  booth = { coins: 0, queue: [] as number[], sellT: 0 };
  pads: Pad[];
  bought = new Set<string>();
  level = 0;
  decor = 0;
  onPad: Pad | null = null;
  nextOpened = false;
  saveVersion = 0;
  flying: FlyingCoin[] = [];
  time = 0;

  private events: Sfx[] = [];
  private nextId = 1;
  private spawnT = 1;
  private payT = 0;
  private handT = 0;
  private seed = 7;

  constructor(park: ParkDef, kind: ParkKind, coins: number, save: ParkSave | undefined) {
    this.park = park;
    this.kind = kind;
    this.coins = coins;
    this.pads = parkPads(park, kind).map((p) => ({ ...p, paid: save?.paid[p.id] ?? 0 }));
    for (let i = 0; i < FREE_RIDES; i++) this.addRide(i);
    for (const id of save?.bought ?? []) {
      const pad = this.pads.find((p) => p.id === id);
      if (pad) this.apply(pad, false);
    }
  }

  get areaW() {
    return AREA_WIDTHS[this.level];
  }

  get visiblePads(): Pad[] {
    const open = this.pads.filter((p) => !this.bought.has(p.id));
    const rest = open.filter((p) => p.kind.k !== 'next');
    return rest.length > 0 ? rest.slice(0, PADS_SHOWN) : open;
  }

  save(): ParkSave {
    const paid: Record<string, number> = {};
    for (const p of this.pads) if (p.paid > 0 && !this.bought.has(p.id)) paid[p.id] = p.paid;
    return { bought: [...this.bought], paid };
  }

  drain(): Sfx[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  staffCount(kind: StaffKind) {
    return this.staff.filter((s) => s.kind === kind).length;
  }

  rideAt(slot: number) {
    return this.rides.find((r) => r.slot === slot);
  }

  private rng() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private pick<T>(list: T[]): T {
    return list[Math.floor(this.rng() * list.length)];
  }

  private addRide(slot: number) {
    if (this.rideAt(slot)) return;
    const id = rideFor(this.park, slot);
    const s = SLOTS[slot];
    this.rides.push({ slot, id, def: RIDES[id], x: s.x, z: s.z, state: 'idle', t: 0, phase: 0, riders: [], queue: [], coins: 0, runs: 0, fix: 0 });
  }

  private hire(kind: StaffKind) {
    const home = STAFF_HOME[kind];
    const n = this.staffCount(kind);
    this.staff.push({ id: this.nextId++, kind, x: home.x + n * 0.9, z: home.z, face: Math.PI, moving: false, path: [], speed: 3.4, task: { k: 'idle' }, carry: 0, coins: 0, wait: 0 });
  }

  private apply(pad: Pad, live: boolean) {
    this.bought.add(pad.id);
    const k = pad.kind;
    if (k.k === 'ride') this.addRide(k.slot);
    else if (k.k === 'stand') this.stand.open = true;
    else if (k.k === 'staff') this.hire(k.staff);
    else if (k.k === 'hands') this.hero.hands = Math.max(this.hero.hands, k.size);
    else if (k.k === 'expand') this.level = Math.max(this.level, k.level);
    else if (k.k === 'decor') this.decor = Math.max(this.decor, k.n);
    else if (k.k === 'next' && live) this.nextOpened = true;
    if (live) {
      this.events.push(k.k === 'expand' || k.k === 'ride' ? 'power' : 'star');
      this.saveVersion++;
    }
  }

  // ---------------------------------------------------------------- step

  step(dt: number, stick: Vec) {
    this.time += dt;
    this.moveHero(dt, stick);
    this.runCart(dt);
    this.runRides(dt);
    this.spawn(dt);
    this.runBooth(dt);
    this.runStand(dt);
    this.runVisitors(dt);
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
    h.face = Math.atan2(stick.x, stick.z);
    [h.x, h.z] = this.collide(h.x + (stick.x / len) * s * h.speed * dt, h.z + (stick.z / len) * s * h.speed * dt, HERO_R, true);
  }

  /** Keeps a round body inside the fence (the child) and out of rides, the booth, the stand and the cart. */
  private collide(x: number, z: number, r: number, fenced: boolean): [number, number] {
    if (fenced) {
      const half = this.areaW / 2;
      x = Math.max(-half + 0.4 + r, Math.min(half - 0.4 - r, x));
      z = Math.max(-AREA_D / 2 + 0.4 + r, Math.min(AREA_D / 2 - 0.4 - r, z));
    }
    for (const ride of this.rides) {
      const dx = x - ride.x;
      const dz = z - ride.z;
      const d = Math.hypot(dx, dz);
      const min = ride.def.r + r;
      if (d < min && d > 1e-4) {
        x = ride.x + (dx / d) * min;
        z = ride.z + (dz / d) * min;
      }
    }
    const boxes = [
      { x: BOOTH.x, z: BOOTH.z, hw: 0.9, hd: 0.6 },
      { x: CART.x, z: CART.z, hw: 0.75, hd: 0.45 },
    ];
    if (this.stand.open) boxes.push({ x: STAND.x, z: STAND.z, hw: 1.2, hd: 0.6 });
    if (this.decor >= 1) boxes.push({ x: PLAZA.x, z: PLAZA.z, hw: 0.9, hd: 0.9 });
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

  /** Walks along the path, sliding around rides; true once there. */
  private walk(w: Walker, dt: number): boolean {
    const p = w.path[0];
    if (!p) {
      w.moving = false;
      return true;
    }
    const dx = p.x - w.x;
    const dz = p.z - w.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) {
      w.x = p.x;
      w.z = p.z;
      w.path.shift();
      w.moving = w.path.length > 0;
      return w.path.length === 0;
    }
    const step = Math.min(d, w.speed * dt);
    let nx = w.x + (dx / d) * step;
    let nz = w.z + (dz / d) * step;
    // Last stretch of a path ends at a queue or a counter: no pushing there, the spot itself is reachable.
    if (d > 0.9) {
      const [cx, cz] = this.collide(nx, nz, WALK_R, false);
      // Pushed straight back (target behind a ride): step sideways so it goes round.
      if (Math.hypot(cx - w.x, cz - w.z) < step * 0.3) {
        nx = w.x + (-dz / d) * step;
        nz = w.z + (dx / d) * step;
      } else {
        nx = cx;
        nz = cz;
      }
    }
    w.face = Math.atan2(nx - w.x, nz - w.z);
    w.x = nx;
    w.z = nz;
    w.moving = true;
    return false;
  }

  // ---------------------------------------------------------------- the snack cart and the stand

  private runCart(dt: number) {
    if (!this.stand.open || this.cart.out >= CART_MAX) return;
    this.cart.t += dt / 2.2;
    if (this.cart.t >= 1) {
      this.cart.t = 0;
      this.cart.out++;
    }
  }

  private runStand(dt: number) {
    const st = this.stand;
    if (!st.open) return;
    const first = st.queue[0];
    const v = first !== undefined ? this.visitors.find((x) => x.id === first) : undefined;
    if (!v || v.state !== 'standQ' || st.stock <= 0 || dist(v, standQ(0)) > 0.3) {
      st.serveT = 0;
      return;
    }
    st.serveT += dt;
    if (st.serveT < 0.8) return;
    st.serveT = 0;
    st.stock--;
    st.coins += Math.round(SNACK_PRICE[this.park.snack] * this.park.mult);
    st.queue.shift();
    v.snack = this.park.snack;
    v.ate = true;
    v.happy = 1.6;
    this.afterSomething(v);
    this.saveVersion++;
  }

  // ---------------------------------------------------------------- rides

  private runRides(dt: number) {
    for (const r of this.rides) {
      if (r.state === 'broken') continue;
      if (r.state === 'run') {
        r.t += dt;
        r.phase += dt;
        if (r.t >= r.def.time) this.finishRide(r);
        continue;
      }
      // Board whoever is at the head of the queue.
      const head = r.queue[0];
      const v = head !== undefined ? this.visitors.find((x) => x.id === head) : undefined;
      if (v && v.state === 'rideQ' && r.riders.length < r.def.cap && dist(v, queueSpot(r.slot, r.def.r, 0)) < 0.35) {
        r.queue.shift();
        r.riders.push(v.id);
        v.state = 'riding';
        v.path = [];
        v.moving = false;
        r.state = 'load';
        if (r.riders.length === 1) r.t = 0;
        this.reflowQueue(r);
      }
      if (r.state === 'load') {
        r.t += dt;
        if (r.riders.length >= r.def.cap || (r.t > 2.4 && r.queue.length === 0) || r.t > 5) {
          r.state = 'run';
          r.t = 0;
          this.events.push('whoosh');
        }
      }
    }
  }

  private finishRide(r: Ride) {
    const pay = Math.round(r.def.price * this.park.mult) + this.decor;
    const exit = rideExit(r.slot, r.def.r);
    r.riders.forEach((id, i) => {
      const v = this.visitors.find((x) => x.id === id);
      if (!v) return;
      r.coins += pay;
      v.x = exit.x + (i % 3) * 0.35 - 0.35;
      v.z = exit.z + Math.floor(i / 3) * 0.35;
      v.rides++;
      v.happy = 1.6;
      // Some litter on the way out: a wrapper or a ticket.
      if (this.rng() < 0.3 && this.litter.length < 14) this.litter.push({ id: this.nextId++, x: exit.x + (this.rng() - 0.5) * 2, z: exit.z + (this.rng() - 0.5) * 2 });
      this.afterSomething(v);
    });
    r.riders = [];
    r.runs++;
    r.t = 0;
    r.state = r.runs > 2 && this.rng() < 0.14 ? 'broken' : 'idle';
    r.fix = 0;
    if (r.state === 'broken') this.events.push('spring');
    this.saveVersion++;
  }

  private reflowQueue(r: Ride) {
    r.queue.forEach((id, i) => {
      const v = this.visitors.find((x) => x.id === id);
      if (v) v.path = [queueSpot(r.slot, r.def.r, i)];
    });
  }

  // ---------------------------------------------------------------- visitors

  private spawn(dt: number) {
    this.spawnT -= dt;
    const max = 5 + this.rides.length * 4;
    if (this.spawnT > 0 || this.visitors.length >= max || this.booth.queue.length >= 7) return;
    const dirty = this.litter.length > 6 ? 1.6 : 1;
    this.spawnT = Math.max(1.1, 5 - this.rides.length * 0.45) * dirty * (0.7 + this.rng() * 0.6);
    const swim = this.kind === 'water';
    const v: Visitor = {
      id: this.nextId++,
      x: SPAWN_AT.x - 6 + this.rng() * 3,
      z: SPAWN_AT.z,
      face: 0,
      moving: true,
      path: [],
      speed: 2.2 + this.rng() * 0.6,
      state: 'toBooth',
      shirt: this.pick(swim ? SWIM : SHIRTS),
      skin: this.pick(SKINS),
      hair: this.pick(HAIRS),
      ride: -1,
      rides: 0,
      ate: false,
      snack: null,
      wait: 0,
      happy: 0,
    };
    this.booth.queue.push(v.id);
    v.path = [boothQ(this.booth.queue.length - 1)];
    this.visitors.push(v);
  }

  /** Tickets: sold while the child (or a seller) stands inside the booth. */
  private runBooth(dt: number) {
    const b = this.booth;
    const selling = dist(this.hero, BOOTH_SELL) < 1.6 || this.staff.some((s) => s.kind === 'seller' && dist(s, BOOTH_SELL) < 0.6);
    const first = b.queue[0];
    const v = first !== undefined ? this.visitors.find((x) => x.id === first) : undefined;
    if (!selling || !v || dist(v, boothQ(0)) > 0.3) {
      b.sellT = 0;
      return;
    }
    b.sellT += dt;
    if (b.sellT < 0.7) return;
    b.sellT = 0;
    b.coins += Math.round(TICKET * this.park.mult);
    b.queue.shift();
    b.queue.forEach((id, i) => {
      const w = this.visitors.find((x) => x.id === id);
      if (w) w.path = [boothQ(i)];
    });
    v.state = 'enter';
    v.path = [{ x: GATE.x - 0.4 + this.rng() * 0.8, z: GATE.z + 0.4 }, { x: PLAZA.x + (this.rng() - 0.5) * 2, z: PLAZA.z + 2.6 }];
    this.events.push('tap');
    this.saveVersion++;
  }

  /** After a ride or a snack: another ride, a snack, or home. */
  private afterSomething(v: Visitor) {
    if (this.stand.open && !v.ate && v.rides >= 1 && this.rng() < 0.55 && this.stand.queue.length < QUEUE_MAX) {
      v.state = 'toStand';
      this.stand.queue.push(v.id);
      v.path = [standQ(this.stand.queue.length - 1)];
      return;
    }
    if (v.rides >= 2 + Math.floor(this.rng() * 3)) {
      this.sendHome(v);
      return;
    }
    v.state = 'wander';
    v.wait = 0;
    v.path = [];
  }

  private sendHome(v: Visitor) {
    v.state = 'leave';
    v.path = [{ x: GATE.x + 0.6, z: GATE.z - 0.6 }, { x: GATE.x + 0.6, z: GATE.z + 1 }, LEAVE_AT];
  }

  private chooseRide(v: Visitor): boolean {
    const open = this.rides.filter((r) => r.queue.length < QUEUE_MAX && r.slot !== v.ride);
    if (!open.length) return false;
    // Shorter queues are more tempting.
    open.sort((a, b) => a.queue.length - b.queue.length + (this.rng() - 0.5) * 3);
    const r = open[0];
    v.ride = r.slot;
    v.state = 'toRide';
    r.queue.push(v.id);
    v.path = [queueSpot(r.slot, r.def.r, r.queue.length - 1)];
    return true;
  }

  private runVisitors(dt: number) {
    for (const v of this.visitors) {
      if (v.happy > 0) v.happy -= dt;
      if (v.state === 'riding') continue;
      const arrived = this.walk(v, dt);
      if (v.snack && this.rng() < dt * 0.08) v.snack = null;
      if (!arrived) continue;
      if (v.state === 'enter') {
        v.state = 'wander';
        v.wait = 0;
      }
      if (v.state === 'wander') {
        v.wait += dt;
        if (this.chooseRide(v)) continue;
        if (v.wait > 8) this.sendHome(v);
      } else if (v.state === 'toRide') {
        v.state = 'rideQ';
      } else if (v.state === 'toStand') {
        v.state = 'standQ';
        v.wait = 0;
      } else if (v.state === 'standQ') {
        // Nothing to buy for a long time: give up.
        if (this.stand.stock <= 0) v.wait += dt;
        if (v.wait > 14) {
          this.stand.queue = this.stand.queue.filter((id) => id !== v.id);
          this.reflowStand();
          v.ate = true;
          this.afterSomething(v);
        }
      } else if (v.state === 'toBooth') {
        v.state = 'boothQ';
      }
    }
    // Keep the stand queue tidy after a sale.
    if (this.stand.queue.length) this.reflowStand();
    this.visitors = this.visitors.filter((v) => !(v.state === 'leave' && v.path.length === 0));
  }

  private reflowStand() {
    this.stand.queue.forEach((id, i) => {
      const v = this.visitors.find((x) => x.id === id);
      if (v && (v.state === 'standQ' || v.state === 'toStand')) {
        const spot = standQ(i);
        if (dist(v, spot) > 0.05 && (v.path.length === 0 || dist(v.path[v.path.length - 1], spot) > 0.05)) v.path = [spot];
      }
    });
  }

  // ---------------------------------------------------------------- the child touching things

  private interact(dt: number) {
    const h = this.hero;
    this.handT -= dt;

    if (this.booth.coins > 0 && dist(h, BOOTH_SELL) < 1.6) this.collect(this.booth.coins, BOOTH.x, 1.1, BOOTH.z, () => (this.booth.coins = 0));

    for (const r of this.rides) {
      const d = dist(h, r);
      if (d > r.def.r + 1.4) continue;
      if (r.coins > 0) {
        const box = rideExit(r.slot, r.def.r);
        this.collect(r.coins, box.x, 0.8, box.z, () => (r.coins = 0));
      }
      if (r.state === 'broken') {
        r.fix += dt / 1.6;
        if (r.fix >= 1) this.repair(r);
      }
    }

    // Snacks: take from the cart, put on the stand's counter.
    if (this.stand.open && this.handT <= 0) {
      if (dist(h, CART) < 1.5 && this.cart.out > 0 && h.carry.length < h.hands) {
        this.cart.out--;
        h.carry.push(this.park.snack);
        this.handT = 0.15;
        this.events.push('tap');
      } else if (dist(h, STAND) < 1.9 && h.carry.length > 0 && this.stand.stock < STOCK_MAX) {
        h.carry.pop();
        this.stand.stock++;
        this.handT = 0.15;
        this.events.push('tap');
        this.saveVersion++;
      }
    }
    if (this.stand.coins > 0 && dist(h, STAND) < 2) this.collect(this.stand.coins, STAND.x, 1.2, STAND.z, () => (this.stand.coins = 0));

    // Litter: picked up just by walking over it, a coin each.
    for (const l of this.litter) {
      if (dist(h, l) < 0.7) {
        l.id = -1;
        this.collect(1, l.x, 0.1, l.z, () => {});
      }
    }
    this.litter = this.litter.filter((l) => l.id !== -1);

    const pad = this.visiblePads.find((p) => dist(h, p) < 0.9) ?? null;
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

  private repair(r: Ride) {
    r.state = 'idle';
    r.fix = 0;
    r.runs = 0;
    this.events.push('star');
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
      const arrived = this.walk(s, dt);
      const task = s.task;
      if (task.k === 'idle') {
        this.giveTask(s);
        if (s.task.k === 'idle' && !s.path.length) {
          const home = STAFF_HOME[s.kind];
          if (dist(s, home) > 0.6) s.path = [home];
        }
        continue;
      }
      if (!arrived) continue;
      if (task.k === 'fix') {
        const r = this.rideAt(task.slot);
        if (!r || r.state !== 'broken') {
          s.task = { k: 'idle' };
          continue;
        }
        r.fix += dt / 2.2;
        if (r.fix >= 1) {
          this.repair(r);
          s.task = { k: 'idle' };
        }
      } else if (task.k === 'clean') {
        s.wait += dt;
        if (s.wait > 0.5) {
          this.litter = this.litter.filter((l) => l.id !== task.litter);
          s.wait = 0;
          s.task = { k: 'idle' };
        }
      } else if (task.k === 'fetch') {
        const take = Math.min(3, this.cart.out, STOCK_MAX - this.stand.stock);
        if (take > 0) {
          this.cart.out -= take;
          s.carry = take;
          s.task = { k: 'stock' };
          s.path = [{ x: STAND.x - 1.6, z: STAND.z - 0.9 }];
        } else {
          s.task = { k: 'idle' };
        }
      } else if (task.k === 'stock') {
        this.stand.stock = Math.min(STOCK_MAX, this.stand.stock + s.carry);
        s.carry = 0;
        s.task = { k: 'idle' };
        this.saveVersion++;
      } else if (task.k === 'collect') {
        const r = this.rideAt(task.slot);
        if (r) {
          s.coins += r.coins;
          r.coins = 0;
        }
        s.task = { k: 'cash' };
        s.path = [{ x: BOOTH_SELL.x + 1.1, z: BOOTH_SELL.z }];
      } else if (task.k === 'cash') {
        this.booth.coins += s.coins;
        s.coins = 0;
        s.task = { k: 'idle' };
      }
    }
  }

  private giveTask(s: Staff) {
    const taken = (k: StaffTask['k'], key: number) => this.staff.some((o) => o !== s && o.task.k === k && 'slot' in o.task && o.task.slot === key);
    if (s.kind === 'seller') {
      if (dist(s, BOOTH_SELL) > 0.3 && !s.path.length) s.path = [BOOTH_SELL];
      return;
    }
    if (s.kind === 'fixer') {
      const r = this.rides.find((x) => x.state === 'broken' && !taken('fix', x.slot));
      if (r) {
        s.task = { k: 'fix', slot: r.slot };
        const a = Math.atan2(s.x - r.x, s.z - r.z);
        s.path = [{ x: r.x + Math.sin(a) * (r.def.r + 0.5), z: r.z + Math.cos(a) * (r.def.r + 0.5) }];
      }
      return;
    }
    if (s.kind === 'cleaner') {
      const claimed = new Set(this.staff.map((o) => (o.task.k === 'clean' ? o.task.litter : -1)));
      const free = this.litter.filter((l) => !claimed.has(l.id));
      if (!free.length) return;
      free.sort((a, b) => dist(s, a) - dist(s, b));
      s.task = { k: 'clean', litter: free[0].id };
      s.path = [{ x: free[0].x, z: free[0].z }];
      return;
    }
    if (s.kind === 'vendor') {
      if (this.stand.open && this.cart.out > 0 && this.stand.stock < STOCK_MAX - 1) {
        s.task = { k: 'fetch' };
        s.path = [{ x: CART.x, z: CART.z + 1 }];
      }
      return;
    }
    if (s.kind === 'collector') {
      const r = this.rides.filter((x) => x.coins >= 6 && !taken('collect', x.slot)).sort((a, b) => b.coins - a.coins)[0];
      if (r) {
        s.task = { k: 'collect', slot: r.slot };
        s.path = [rideExit(r.slot, r.def.r + 0.4)];
      }
    }
  }
}
