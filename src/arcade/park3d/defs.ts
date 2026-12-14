import type { TranslationKey } from '@/i18n';

/**
 * The 3D Lunapark and Water Park: one open-air engine, two games. Visitors buy a ticket at the gate, queue for
 * rides, ride, pay into the ride's cash box, get a snack at the stand and leave. The child walks around with the
 * joystick: sells tickets, collects the coins, carries snacks from the snack cart to the stand, fixes broken rides
 * (or helps a swimmer), picks up litter, buys new rides and staff, makes the park bigger and opens new parks.
 */
export type ParkKind = 'park' | 'water';

// ---------------------------------------------------------------- snacks

export type SnackId = 'cotton' | 'popcorn' | 'hotdog' | 'icecream' | 'juice' | 'melon';
export const SNACK_PRICE: Record<SnackId, number> = { cotton: 3, popcorn: 3, hotdog: 5, icecream: 3, juice: 3, melon: 4 };

// ---------------------------------------------------------------- rides

export type RideId =
  // Lunapark
  | 'carousel'
  | 'bumper'
  | 'swing'
  | 'teacups'
  | 'wheel'
  | 'ship'
  | 'coaster'
  | 'drop'
  // Water park
  | 'kiddie'
  | 'slide'
  | 'splash'
  | 'tube'
  | 'spiral'
  | 'wave'
  | 'river'
  | 'tower';

export type RideDef = {
  /** Riders at once. */
  cap: number;
  /** Seconds one ride takes. */
  time: number;
  /** Coins a rider pays (before the park's multiplier). */
  price: number;
  /** Footprint radius in meters: nobody walks inside it. */
  r: number;
};

export const RIDES: Record<RideId, RideDef> = {
  carousel: { cap: 6, time: 5, price: 3, r: 2.2 },
  bumper: { cap: 4, time: 6, price: 4, r: 2.6 },
  swing: { cap: 6, time: 6, price: 5, r: 2.4 },
  teacups: { cap: 4, time: 5, price: 5, r: 2.3 },
  wheel: { cap: 6, time: 8, price: 7, r: 2.3 },
  ship: { cap: 6, time: 6, price: 7, r: 2.6 },
  coaster: { cap: 4, time: 8, price: 10, r: 3.4 },
  drop: { cap: 4, time: 6, price: 9, r: 1.9 },
  kiddie: { cap: 6, time: 6, price: 3, r: 2.4 },
  slide: { cap: 3, time: 4, price: 4, r: 2.2 },
  splash: { cap: 6, time: 6, price: 4, r: 2.2 },
  tube: { cap: 3, time: 5, price: 6, r: 2.8 },
  spiral: { cap: 3, time: 5, price: 7, r: 2.4 },
  wave: { cap: 8, time: 8, price: 7, r: 3.4 },
  river: { cap: 6, time: 8, price: 8, r: 3.4 },
  tower: { cap: 4, time: 6, price: 10, r: 2.6 },
};

// ---------------------------------------------------------------- parks

export type ParkTheme = {
  /** Grass outside the fence, ground inside, the paths. */
  grass: string;
  ground: string;
  path: string;
  fence: string;
  brand: string;
  accent: string;
  sky: string;
};

export type ParkDef = {
  id: string;
  name: TranslationKey;
  /** The three rides of this park; the slots cycle through them. */
  rides: RideId[];
  snack: SnackId;
  /** Prices and costs scale with it, so later parks earn and cost more. */
  mult: number;
  theme: ParkTheme;
};

const FUN: ParkTheme = { grass: '#7BC96F', ground: '#A6DA8F', path: '#F2D9A6', fence: '#FFFFFF', brand: '#FF5A7A', accent: '#FFC93C', sky: '#BFE6FF' };
const FAIR: ParkTheme = { grass: '#6FBF73', ground: '#9ED58C', path: '#E9C99A', fence: '#FFE7B8', brand: '#7B5CFF', accent: '#3DDC97', sky: '#C9E8FF' };
const MEGA: ParkTheme = { grass: '#66B26B', ground: '#93CD86', path: '#E0BE8A', fence: '#2B2D42', brand: '#FF8A00', accent: '#4CC9F0', sky: '#B8DFFF' };
const POOL: ParkTheme = { grass: '#7DCB72', ground: '#E6D3A8', path: '#FFF8EC', fence: '#FFFFFF', brand: '#2EB8E6', accent: '#FFC93C', sky: '#BDEBFF' };
const SLIDES: ParkTheme = { grass: '#74C26A', ground: '#E9D6AE', path: '#FFFFFF', fence: '#E0F7FA', brand: '#FF6B6B', accent: '#3DDC97', sky: '#C2EEFF' };
const AQUA: ParkTheme = { grass: '#6CBA62', ground: '#E0CB9C', path: '#FFF8EC', fence: '#1E88E5', brand: '#7B5CFF', accent: '#FF8FC7', sky: '#B5E6FF' };

export const PARKS: Record<ParkKind, ParkDef[]> = {
  park: [
    { id: 'mini', name: 'park3d.venue.mini', rides: ['carousel', 'bumper', 'swing'], snack: 'cotton', mult: 1, theme: FUN },
    { id: 'fair', name: 'park3d.venue.fair', rides: ['teacups', 'wheel', 'ship'], snack: 'popcorn', mult: 1.8, theme: FAIR },
    { id: 'mega', name: 'park3d.venue.mega', rides: ['coaster', 'drop', 'bumper'], snack: 'hotdog', mult: 2.8, theme: MEGA },
  ],
  water: [
    { id: 'pool', name: 'park3d.venue.pool', rides: ['kiddie', 'slide', 'splash'], snack: 'icecream', mult: 1, theme: POOL },
    { id: 'slides', name: 'park3d.venue.slides', rides: ['tube', 'spiral', 'splash'], snack: 'juice', mult: 1.8, theme: SLIDES },
    { id: 'aqua', name: 'park3d.venue.aqua', rides: ['wave', 'river', 'tower'], snack: 'melon', mult: 2.8, theme: AQUA },
  ],
};

// ---------------------------------------------------------------- the ground

/** Park width by expansion level; the depth stays. The gate is in the middle of the front fence (+z). */
export const AREA_WIDTHS = [20, 28, 34, 40, 48];
export const AREA_D = 24;
export const GATE = { x: 0, z: AREA_D / 2 };
/** The ticket booth sits in the front fence, left of the gate; the seller stands inside, visitors queue outside. */
export const BOOTH = { x: -4.4, z: AREA_D / 2 };
/** Beside the booth on the park side, between it and the gate, where the camera can see it. */
export const BOOTH_SELL = { x: -2.9, z: AREA_D / 2 - 1.1 };
/** The snack stand and, beside it, the cart that makes the snacks. */
export const STAND = { x: 3.6, z: 7.6 };
export const CART = { x: 6.6, z: 7.6 };
/** The middle of the park, where the paths meet. */
export const PLAZA = { x: 0, z: 3.4 };

export type Slot = { x: number; z: number; level: number; /** Queue direction, away from the ride. */ q: [number, number] };

/** Ride spots, scattered (not a grid); each expansion opens two more. */
export const SLOTS: Slot[] = [
  { x: -5, z: -2, level: 0, q: [0, 1] },
  { x: 5, z: -2, level: 0, q: [0, 1] },
  { x: 0, z: -8.4, level: 0, q: [0, 1] },
  { x: -10.2, z: 4.4, level: 1, q: [0, 1] },
  { x: 10.5, z: -7, level: 1, q: [0, 1] },
  { x: -13.5, z: -7, level: 2, q: [0, 1] },
  { x: 13.5, z: 4.8, level: 2, q: [-1, 0] },
  { x: -16.6, z: 3.2, level: 3, q: [0, 1] },
  { x: 16.8, z: -6, level: 3, q: [0, 1] },
  { x: -20.4, z: -6, level: 4, q: [0, 1] },
  { x: 20.4, z: 3.6, level: 4, q: [0, 1] },
];

/** The ride that goes in a slot: the park's three rides, in turn. */
export const rideFor = (park: ParkDef, slot: number): RideId => park.rides[slot % park.rides.length];

/** Where riders come out of a ride: beside it, a quarter turn from the queue. */
export function rideExit(slot: number, r: number): { x: number; z: number } {
  const s = SLOTS[slot];
  return { x: s.x - s.q[1] * (r + 0.5), z: s.z + s.q[0] * (r + 0.5) };
}

/** Queue place i (0 = next to board) of the ride in a slot. */
export function queueSpot(slot: number, r: number, i: number): { x: number; z: number } {
  const s = SLOTS[slot];
  const d = r + 0.7 + i * 0.6;
  return { x: s.x + s.q[0] * d, z: s.z + s.q[1] * d };
}
export const QUEUE_MAX = 6;

// ---------------------------------------------------------------- staff

export type StaffKind = 'seller' | 'fixer' | 'cleaner' | 'vendor' | 'collector';
export const STAFF_HOME: Record<StaffKind, { x: number; z: number }> = {
  seller: { x: -2.9, z: AREA_D / 2 - 1.1 },
  fixer: { x: -2.4, z: 6.4 },
  cleaner: { x: 1.6, z: 9.6 },
  vendor: { x: 5.1, z: 9.4 },
  collector: { x: -4.6, z: 9.8 },
};

// ---------------------------------------------------------------- what can be bought

export type PadKind =
  | { k: 'ride'; slot: number }
  | { k: 'stand' }
  | { k: 'staff'; staff: StaffKind; n: number }
  | { k: 'hands'; size: number }
  | { k: 'expand'; level: number }
  | { k: 'decor'; n: number }
  | { k: 'next' };

export type PadDef = { id: string; kind: PadKind; cost: number; x: number; z: number; label: TranslationKey };

/** How many unbought pads show at once. */
export const PADS_SHOWN = 3;
/** Rides there from the start. */
export const FREE_RIDES = 1;
/** Snacks a stand holds on its counter. */
export const STOCK_MAX = 6;
/** Snacks the cart can have ready. */
export const CART_MAX = 5;

/** Where a ride's pad lies: in front of its spot, where the queue will be. */
const ridePad = (slot: number) => {
  const s = SLOTS[slot];
  return { x: s.x + s.q[0] * 0.2, z: s.z + s.q[1] * 0.2 };
};

/** Everything a park sells, in the order the pads appear. */
export function parkPads(park: ParkDef, kind: ParkKind): PadDef[] {
  const c = (n: number) => Math.round((n * park.mult) / 5) * 5;
  const pads: PadDef[] = [];
  const add = (id: string, k: PadKind, cost: number, x: number, z: number, label: TranslationKey) => pads.push({ id, kind: k, cost: c(cost), x, z, label });
  const ride = (slot: number, cost: number) => add(`ride${slot}`, { k: 'ride', slot }, cost, ridePad(slot).x, ridePad(slot).z, 'park3d.pad.ride');
  const staff = (s: StaffKind, n: number, cost: number) => {
    const home = STAFF_HOME[s];
    const label: TranslationKey = s === 'fixer' ? (kind === 'water' ? 'park3d.pad.lifeguard' : 'park3d.pad.mechanic') : `park3d.pad.${s}`;
    add(`${s}${n}`, { k: 'staff', staff: s, n }, cost, home.x + (s === 'seller' ? 0 : (n - 1) * 0.9), home.z - (s === 'seller' ? 1.2 : 0), label);
  };
  const expand = (level: number, cost: number) => add(`expand${level}`, { k: 'expand', level }, cost, AREA_WIDTHS[level - 1] / 2 - 1.4, 8.6, 'park3d.pad.expand');

  ride(1, 30);
  add('stand', { k: 'stand' }, 40, STAND.x, STAND.z + 1.6, 'park3d.pad.stand');
  ride(2, 60);
  staff('seller', 1, 60);
  add('hands6', { k: 'hands', size: 6 }, 50, -1.6, 9.4, 'park3d.pad.hands');
  staff('fixer', 1, 90);
  expand(1, 150);
  ride(3, 110);
  staff('vendor', 1, 120);
  ride(4, 130);
  staff('cleaner', 1, 100);
  add('decor1', { k: 'decor', n: 1 }, 120, PLAZA.x, PLAZA.z + 1.6, 'park3d.pad.decor');
  staff('collector', 1, 160);
  expand(2, 300);
  ride(5, 200);
  ride(6, 220);
  staff('fixer', 2, 220);
  add('hands9', { k: 'hands', size: 9 }, 180, -1.6, 9.4, 'park3d.pad.hands');
  expand(3, 450);
  ride(7, 300);
  ride(8, 320);
  staff('vendor', 2, 280);
  add('decor2', { k: 'decor', n: 2 }, 260, PLAZA.x - 2.4, PLAZA.z - 0.6, 'park3d.pad.decor');
  expand(4, 650);
  ride(9, 420);
  ride(10, 440);
  staff('collector', 2, 380);
  add('next', { k: 'next' }, 500, GATE.x + 1.8, GATE.z - 2.2, 'park3d.pad.next');
  return pads;
}
