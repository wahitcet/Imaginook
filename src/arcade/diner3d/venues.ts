import type { TranslationKey } from '@/i18n';

/**
 * The 3D restaurant chain. Each venue has its own kitchen: machines that make things from nothing (an oven makes
 * buns) and machines that turn one thing into another (the grill puts a patty in a bun and makes a burger).
 * The child, and later the cooks, carry things along that chain; finished dishes go to the tables or out of the
 * takeaway window. When everything in a venue is bought, a "new place" pad opens the next one.
 */

export type DishId = 'burger' | 'fries' | 'cola' | 'pizza' | 'juice' | 'salad' | 'icecream' | 'cake' | 'donut' | 'coffee' | 'cookie' | 'lemonade' | 'soup' | 'steak' | 'pasta';
/** Things made on the way to a dish. */
export type PartId = 'bun' | 'dough' | 'rawPizza' | 'sponge' | 'cookieDough' | 'noodles' | 'rawSteak';
export type ItemId = DishId | PartId;

export const DISHES: Record<DishId, { price: number }> = {
  burger: { price: 8 },
  fries: { price: 4 },
  cola: { price: 3 },
  pizza: { price: 12 },
  juice: { price: 4 },
  salad: { price: 6 },
  icecream: { price: 5 },
  cake: { price: 10 },
  donut: { price: 5 },
  coffee: { price: 5 },
  cookie: { price: 7 },
  lemonade: { price: 4 },
  soup: { price: 8 },
  steak: { price: 16 },
  pasta: { price: 12 },
};
export const isDish = (id: ItemId): id is DishId => id in DISHES;

export type MachineId =
  | 'bunOven'
  | 'grill'
  | 'fryer'
  | 'soda'
  | 'doughTable'
  | 'toppings'
  | 'pizzaOven'
  | 'juicer'
  | 'saladBar'
  | 'iceCream'
  | 'cakeOven'
  | 'decorate'
  | 'donutFryer'
  | 'coffee'
  | 'lemonade'
  | 'cookieBowl'
  | 'cookieOven'
  | 'soupPot'
  | 'fridge'
  | 'steakGrill'
  | 'noodleTable'
  | 'saucePan';

/** A kitchen machine. With `in` it needs that item brought to it and turns each one into `out`. */
export type MachineDef = { out: ItemId; in?: ItemId; cook: number; max: number };

export const MACHINES: Record<MachineId, MachineDef> = {
  bunOven: { out: 'bun', cook: 2.2, max: 6 },
  grill: { in: 'bun', out: 'burger', cook: 2.6, max: 4 },
  fryer: { out: 'fries', cook: 2.8, max: 4 },
  soda: { out: 'cola', cook: 1.8, max: 4 },
  doughTable: { out: 'dough', cook: 2.4, max: 5 },
  toppings: { in: 'dough', out: 'rawPizza', cook: 1.8, max: 4 },
  pizzaOven: { in: 'rawPizza', out: 'pizza', cook: 3.2, max: 4 },
  juicer: { out: 'juice', cook: 2, max: 4 },
  saladBar: { out: 'salad', cook: 2.6, max: 4 },
  iceCream: { out: 'icecream', cook: 2, max: 4 },
  cakeOven: { out: 'sponge', cook: 2.8, max: 5 },
  decorate: { in: 'sponge', out: 'cake', cook: 2, max: 4 },
  donutFryer: { out: 'donut', cook: 2.6, max: 4 },
  coffee: { out: 'coffee', cook: 2.2, max: 4 },
  lemonade: { out: 'lemonade', cook: 2, max: 4 },
  cookieBowl: { out: 'cookieDough', cook: 2, max: 5 },
  cookieOven: { in: 'cookieDough', out: 'cookie', cook: 2.6, max: 4 },
  soupPot: { out: 'soup', cook: 3, max: 4 },
  fridge: { out: 'rawSteak', cook: 2, max: 5 },
  steakGrill: { in: 'rawSteak', out: 'steak', cook: 3.4, max: 4 },
  noodleTable: { out: 'noodles', cook: 2.2, max: 5 },
  saucePan: { in: 'noodles', out: 'pasta', cook: 2.8, max: 4 },
};

export type VenueTheme = {
  floor: [string, string];
  wall: string;
  wallTrim: string;
  counter: string;
  counterTop: string;
  accent: string;
  /** Color of the sign over the door, the staff aprons and the like. */
  brand: string;
};

export type VenueDef = {
  id: string;
  name: TranslationKey;
  /** Kitchen machines in the order they open, left to right on the counter. */
  machines: MachineId[];
  /** How many machines are there from the start: enough to make the first dish. */
  free: number;
  /** Prices and costs are multiplied by this. */
  mult: number;
  theme: VenueTheme;
};

export const VENUES: VenueDef[] = [
  {
    id: 'burger',
    name: 'diner3d.venue.burger',
    machines: ['bunOven', 'grill', 'fryer', 'soda'],
    free: 2,
    mult: 1,
    theme: { floor: ['#F4E3C3', '#E6CFA4'], wall: '#FFE7B8', wallTrim: '#D9534F', counter: '#C0392B', counterTop: '#F5F0E6', accent: '#FFC93C', brand: '#E74C3C' },
  },
  {
    id: 'pizza',
    name: 'diner3d.venue.pizza',
    machines: ['doughTable', 'toppings', 'pizzaOven', 'juicer', 'saladBar'],
    free: 3,
    mult: 1.6,
    theme: { floor: ['#EFE6D8', '#C9B79C'], wall: '#F7EBD3', wallTrim: '#2E8B57', counter: '#8B5A2B', counterTop: '#EDE6DA', accent: '#E74C3C', brand: '#2E8B57' },
  },
  {
    id: 'sweets',
    name: 'diner3d.venue.sweets',
    machines: ['iceCream', 'cakeOven', 'decorate', 'donutFryer'],
    free: 1,
    mult: 2.4,
    theme: { floor: ['#FCE4EC', '#F8BBD0'], wall: '#FFF0F5', wallTrim: '#EC407A', counter: '#F48FB1', counterTop: '#FFFFFF', accent: '#7FDBDA', brand: '#EC407A' },
  },
  {
    id: 'cafe',
    name: 'diner3d.venue.cafe',
    machines: ['coffee', 'cookieBowl', 'cookieOven', 'lemonade'],
    free: 1,
    mult: 3.4,
    theme: { floor: ['#D7C4A8', '#B89B74'], wall: '#EFE2CC', wallTrim: '#5D4037', counter: '#6D4C41', counterTop: '#D7CCC8', accent: '#A5D6A7', brand: '#5D4037' },
  },
  {
    id: 'fine',
    name: 'diner3d.venue.fine',
    machines: ['soupPot', 'fridge', 'steakGrill', 'noodleTable', 'saucePan'],
    free: 1,
    mult: 5,
    theme: { floor: ['#2F3A4A', '#253040'], wall: '#E8E2D6', wallTrim: '#B8860B', counter: '#3E2723', counterTop: '#ECEFF1', accent: '#D4AF37', brand: '#1F2A44' },
  },
];

// ---------------------------------------------------------------- the room

/** Room width by expansion level; the depth stays. x runs -W/2..W/2, z from the kitchen wall to the door. */
export const ROOM_WIDTHS = [14, 20, 26, 32, 38, 44];
/** Number of times the room can be made wider. */
export const EXPANSIONS = ROOM_WIDTHS.length - 1;
export const ROOM_D = 16;
/** Front edge of the kitchen counter. */
export const KITCHEN_Z = -ROOM_D / 2 + 2.2;
export const DOOR = { x: 0, z: ROOM_D / 2 - 0.6 };
/** Takeaway window in the front wall, right of the door; customers wait outside. */
export const TAKEAWAY = { x: 3.4, z: ROOM_D / 2 - 0.45 };
/** Where the busser leaves the coins. */
export const REGISTER = { x: -3.6, z: ROOM_D / 2 - 0.9 };
/** Far from the machines that make things, so nothing is thrown away by walking past. */
export const TRASH = { x: 6.3, z: KITCHEN_Z + 2.7 };

/** Machine spots on the kitchen counter, left to right. */
export const MACHINE_X = [-4.8, -2.4, 0, 2.4, 4.8];
/** Half the width of a machine's spot: standing within this of its centre (and close to the counter) uses it. */
export const MACHINE_REACH = 1.15;
/** How many ingredients a machine that turns one thing into another can hold, waiting on its counter. */
export const IN_MAX = 3;

export type Slot = { x: number; z: number; level: number };
/** Table spots: the first two are there from the start; each wider room brings four more. */
export const TABLE_SLOTS: Slot[] = [
  { x: -2.3, z: 0.2, level: 0 },
  { x: 2.3, z: 0.2, level: 0 },
  { x: -2.3, z: 3.2, level: 0 },
  { x: 2.3, z: 3.2, level: 0 },
  { x: -5.9, z: 0.2, level: 1 },
  { x: 5.9, z: 0.2, level: 1 },
  { x: -5.9, z: 3.2, level: 1 },
  { x: 5.9, z: 3.2, level: 1 },
  { x: -9.3, z: 0.2, level: 2 },
  { x: 9.3, z: 0.2, level: 2 },
  { x: -9.3, z: 3.2, level: 2 },
  { x: 9.3, z: 3.2, level: 2 },
  // Each further expansion adds 6 m: one more pair of table columns, 3.3 m apart.
  ...[3, 4, 5].flatMap((level) => {
    const x = 9.3 + (level - 2) * 3.3;
    return [-x, x].flatMap((sx) => [0.2, 3.2].map((z) => ({ x: sx, z, level })));
  }),
];
export const FREE_TABLES = 2;

// ---------------------------------------------------------------- staff

export type StaffKind = 'cook' | 'waiter' | 'host' | 'busser';

// ---------------------------------------------------------------- what can be bought

export type PadKind =
  | { k: 'machine'; index: number }
  | { k: 'table'; index: number }
  | { k: 'tier'; tier: number }
  | { k: 'staff'; staff: StaffKind; n: number }
  | { k: 'tray'; size: number }
  | { k: 'takeaway' }
  | { k: 'expand'; level: number }
  | { k: 'decor' }
  | { k: 'next' };

export type PadDef = { id: string; kind: PadKind; cost: number; x: number; z: number; label: TranslationKey };

const STAFF_SPOT: Record<StaffKind, { x: number; z: number }> = {
  cook: { x: -4.4, z: KITCHEN_Z + 2.3 },
  waiter: { x: 4.4, z: KITCHEN_Z + 2.3 },
  host: { x: -2.2, z: ROOM_D / 2 - 2.3 },
  busser: { x: 4.8, z: ROOM_D / 2 - 2.6 },
};

/**
 * Everything a venue sells, in the order the pads appear: only the first few unbought ones are on the floor at
 * once, so the child always sees a short, clear next step.
 */
export function venuePads(v: VenueDef): PadDef[] {
  const c = (n: number) => Math.round((n * v.mult) / 5) * 5;
  const pads: PadDef[] = [];
  const add = (id: string, kind: PadKind, cost: number, x: number, z: number, label: TranslationKey) => pads.push({ id, kind, cost: c(cost), x, z, label });
  const table = (i: number, cost: number) => add(`table${i}`, { k: 'table', index: i }, cost, TABLE_SLOTS[i].x, TABLE_SLOTS[i].z, 'diner3d.pad.table');
  const machine = (i: number, cost: number) => {
    if (i < v.free || i >= v.machines.length) return;
    add(`machine${i}`, { k: 'machine', index: i }, cost, MACHINE_X[i], KITCHEN_Z + 1.4, 'diner3d.pad.machine');
  };

  table(2, 30);
  machine(v.free, 40);
  add('host1', { k: 'staff', staff: 'host', n: 1 }, 50, STAFF_SPOT.host.x, STAFF_SPOT.host.z, 'diner3d.pad.host');
  add('takeaway', { k: 'takeaway' }, 70, TAKEAWAY.x, TAKEAWAY.z - 1.6, 'diner3d.pad.takeaway');
  table(3, 60);
  machine(v.free + 1, 80);
  add('tray5', { k: 'tray', size: 5 }, 60, -4.4, ROOM_D / 2 - 2.6, 'diner3d.pad.tray');
  add('cook1', { k: 'staff', staff: 'cook', n: 1 }, 80, STAFF_SPOT.cook.x, STAFF_SPOT.cook.z, 'diner3d.pad.cook');
  machine(v.free + 2, 110);
  add('tier1', { k: 'tier', tier: 1 }, 100, 0, 1.7, 'diner3d.pad.tier1');
  add('waiter1', { k: 'staff', staff: 'waiter', n: 1 }, 120, STAFF_SPOT.waiter.x, STAFF_SPOT.waiter.z, 'diner3d.pad.waiter');
  const expand = (level: number, cost: number) => add(`expand${level}`, { k: 'expand', level }, cost, ROOM_WIDTHS[level - 1] / 2 - 1.1, 1.7, 'diner3d.pad.expand');
  /** The tables a room level brings, in slot order. */
  const tablesOf = (level: number, cost: number) => TABLE_SLOTS.forEach((s, i) => s.level === level && table(i, cost + (i % 4 >= 2 ? 20 : 0)));
  const staff = (kind: StaffKind, n: number, cost: number) => add(`${kind}${n}`, { k: 'staff', staff: kind, n }, cost, STAFF_SPOT[kind].x, STAFF_SPOT[kind].z, `diner3d.pad.${kind}`);

  expand(1, 150);
  table(4, 110);
  table(5, 110);
  add('busser1', { k: 'staff', staff: 'busser', n: 1 }, 140, STAFF_SPOT.busser.x, STAFF_SPOT.busser.z, 'diner3d.pad.busser');
  table(6, 140);
  table(7, 140);
  add('decor', { k: 'decor' }, 120, 0, 4.7, 'diner3d.pad.decor');
  add('cook2', { k: 'staff', staff: 'cook', n: 2 }, 180, STAFF_SPOT.cook.x, STAFF_SPOT.cook.z, 'diner3d.pad.cook');
  add('tray8', { k: 'tray', size: 8 }, 160, -4.4, ROOM_D / 2 - 2.6, 'diner3d.pad.tray');
  add('waiter2', { k: 'staff', staff: 'waiter', n: 2 }, 220, STAFF_SPOT.waiter.x, STAFF_SPOT.waiter.z, 'diner3d.pad.waiter');
  expand(2, 300);
  tablesOf(2, 200);
  add('tier2', { k: 'tier', tier: 2 }, 260, 0, 1.7, 'diner3d.pad.tier2');
  // Later expansions come one by one, each after a few other steps, so the restaurant keeps growing.
  staff('busser', 2, 260);
  expand(3, 450);
  tablesOf(3, 280);
  staff('waiter', 3, 320);
  staff('cook', 3, 340);
  expand(4, 650);
  tablesOf(4, 360);
  staff('host', 2, 300);
  staff('busser', 3, 380);
  expand(5, 900);
  tablesOf(5, 440);
  staff('waiter', 4, 460);
  add('next', { k: 'next' }, 400, DOOR.x, DOOR.z - 1.7, 'diner3d.pad.next');
  return pads;
}

/** How many unbought pads show at once. */
export const PADS_SHOWN = 3;
