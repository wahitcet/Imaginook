import type { Song } from '../audio';

/**
 * The three tycoon games (Lunapark, Water Park, Restaurant) share this engine. Builder games: pick a building
 * from the tray, tap an empty plot to build it, visitors come, ride, pay and leave happy. The restaurant:
 * cook at the stations, serve the tables, clean up, buy more tables and stations.
 */
export type TycoonId = 'park' | 'water' | 'diner';

export const H = 720;
export const PER_WORLD = 4;

// ---------------------------------------------------------------- builder catalog

export type ItemRole = 'ride' | 'food' | 'decor';
export type ItemId =
  // Lunapark
  | 'carousel'
  | 'bumper'
  | 'wheel'
  | 'coaster'
  | 'candy'
  | 'tree'
  | 'fountain'
  | 'balloon'
  // Water park
  | 'slide'
  | 'splash'
  | 'wave'
  | 'river'
  | 'spiral'
  | 'icecream'
  | 'sunbed'
  | 'palm'
  | 'shower';

export type ItemDef = {
  id: ItemId;
  role: ItemRole;
  cost: number;
  /** Ticket price a visitor pays (rides and food). */
  price: number;
  /** Visitors on it at once. */
  cap: number;
  /** Seconds one ride takes. */
  time: number;
  /** First level (within the game, 0..7) where it shows in the tray. */
  from: number;
};

const ride = (id: ItemId, cost: number, price: number, cap: number, time: number, from: number): ItemDef => ({ id, role: 'ride', cost, price, cap, time, from });
const food = (id: ItemId, cost: number, price: number, from: number): ItemDef => ({ id, role: 'food', cost, price, cap: 2, time: 1.6, from });
const decor = (id: ItemId, cost: number, from: number): ItemDef => ({ id, role: 'decor', cost, price: 0, cap: 0, time: 0, from });

export const ITEMS: Record<'park' | 'water', ItemDef[]> = {
  park: [
    ride('carousel', 30, 3, 3, 4, 0),
    decor('tree', 10, 0),
    food('candy', 20, 2, 0),
    ride('bumper', 45, 4, 4, 4.5, 1),
    ride('wheel', 70, 6, 4, 6, 2),
    decor('fountain', 25, 3),
    ride('coaster', 120, 9, 4, 5, 4),
    decor('balloon', 15, 5),
  ],
  water: [
    ride('slide', 30, 3, 2, 3, 0),
    decor('palm', 10, 0),
    food('icecream', 20, 2, 0),
    ride('splash', 40, 3, 4, 4, 1),
    ride('wave', 70, 6, 5, 6, 2),
    decor('sunbed', 15, 3),
    ride('river', 90, 7, 5, 6, 4),
    ride('spiral', 130, 10, 3, 4, 5),
    decor('shower', 20, 6),
  ],
};

// ---------------------------------------------------------------- restaurant catalog

export type DishId = 'burger' | 'drink' | 'fries' | 'icecream' | 'pizza' | 'juice' | 'salad' | 'cake';
export const DISHES: Record<DishId, { price: number; cook: number; color: string }> = {
  burger: { price: 5, cook: 2.6, color: '#E39A4B' },
  drink: { price: 3, cook: 1.2, color: '#5CC6F2' },
  fries: { price: 4, cook: 2, color: '#FFD23F' },
  icecream: { price: 6, cook: 1.6, color: '#FF8FC7' },
  pizza: { price: 8, cook: 3.4, color: '#FF7043' },
  juice: { price: 3, cook: 1.2, color: '#FFA733' },
  salad: { price: 5, cook: 2, color: '#6CCB5F' },
  cake: { price: 7, cook: 2.4, color: '#C77DFF' },
};

// ---------------------------------------------------------------- levels

export type Goal = { k: 'coins' | 'happy' | 'build' | 'served'; n: number };

export type BuilderLevel = {
  world: number;
  cols: number;
  rows: number;
  coins: number;
  time: number;
  goal: Goal;
  /** Chance a ride breaks after a ride (0 = never). */
  breaks: number;
  /** Litter appears near food stands. */
  litter: boolean;
  /** Seconds between visitors at a bare park; decor and rides bring them faster. */
  spawn: number;
  hint: string;
  seed: number;
};

export type DinerLevel = {
  world: number;
  /** Stations open at the start, then ones the child can buy (with prices). */
  stations: DishId[];
  buy: { dish: DishId; cost: number }[];
  tables: number;
  maxTables: number;
  tableCost: number;
  coins: number;
  time: number;
  goal: Goal;
  spawn: number;
  patience: number;
  /** Most dishes in one order. */
  maxOrder: number;
  hint: string;
  seed: number;
};

const b = (
  world: number,
  goal: Goal,
  o: Partial<Omit<BuilderLevel, 'world' | 'goal'>> & { hint: string },
  i: number,
): BuilderLevel => ({ world, goal, cols: 4, rows: 4, coins: 60, time: 100, breaks: 0, litter: false, spawn: 2.6, seed: i + 1, ...o });

export const BUILDER_LEVELS: Record<'park' | 'water', BuilderLevel[]> = {
  park: [
    b(0, { k: 'happy', n: 6 }, { hint: 'build', coins: 70, time: 110 }, 0),
    b(0, { k: 'coins', n: 100 }, { hint: 'broken', breaks: 0.12 }, 1),
    b(0, { k: 'build', n: 3 }, { hint: 'trash', litter: true, breaks: 0.1, coins: 80, time: 120 }, 2),
    b(0, { k: 'happy', n: 16 }, { hint: 'decor', litter: true, breaks: 0.12, coins: 80, time: 120 }, 3),
    b(1, { k: 'coins', n: 220 }, { hint: 'coaster', cols: 5, litter: true, breaks: 0.12, coins: 100, time: 130 }, 4),
    b(1, { k: 'build', n: 4 }, { hint: 'food', cols: 5, litter: true, breaks: 0.14, coins: 90, time: 140 }, 5),
    b(1, { k: 'happy', n: 28 }, { hint: 'happy', cols: 5, litter: true, breaks: 0.15, coins: 90, time: 140 }, 6),
    b(1, { k: 'coins', n: 400 }, { hint: 'big', cols: 5, rows: 5, litter: true, breaks: 0.16, coins: 110, time: 160 }, 7),
  ],
  water: [
    b(0, { k: 'happy', n: 6 }, { hint: 'build', coins: 70, time: 110 }, 10),
    b(0, { k: 'coins', n: 100 }, { hint: 'broken', breaks: 0.12 }, 11),
    b(0, { k: 'build', n: 3 }, { hint: 'trash', litter: true, breaks: 0.1, coins: 80, time: 120 }, 12),
    b(0, { k: 'happy', n: 16 }, { hint: 'decor', litter: true, breaks: 0.12, coins: 80, time: 120 }, 13),
    b(1, { k: 'coins', n: 220 }, { hint: 'river', cols: 5, litter: true, breaks: 0.12, coins: 100, time: 130 }, 14),
    b(1, { k: 'build', n: 4 }, { hint: 'food', cols: 5, litter: true, breaks: 0.14, coins: 90, time: 140 }, 15),
    b(1, { k: 'happy', n: 28 }, { hint: 'happy', cols: 5, litter: true, breaks: 0.15, coins: 90, time: 140 }, 16),
    b(1, { k: 'coins', n: 400 }, { hint: 'big', cols: 5, rows: 5, litter: true, breaks: 0.16, coins: 110, time: 160 }, 17),
  ],
};

const d = (world: number, goal: Goal, o: Partial<Omit<DinerLevel, 'world' | 'goal'>> & { hint: string; stations: DishId[] }, i: number): DinerLevel => ({
  world,
  goal,
  buy: [],
  tables: 2,
  maxTables: 6,
  tableCost: 25,
  coins: 0,
  time: 100,
  spawn: 5,
  patience: 26,
  maxOrder: 1,
  seed: i + 21,
  ...o,
});

export const DINER_LEVELS: DinerLevel[] = [
  d(0, { k: 'served', n: 5 }, { hint: 'cook', stations: ['burger', 'drink'], maxTables: 3, time: 110, spawn: 6 }, 0),
  d(0, { k: 'coins', n: 45 }, { hint: 'clean', stations: ['burger', 'drink'], buy: [{ dish: 'fries', cost: 15 }], maxTables: 4 }, 1),
  d(0, { k: 'coins', n: 70 }, { hint: 'buy', stations: ['burger', 'drink'], buy: [{ dish: 'fries', cost: 15 }, { dish: 'icecream', cost: 25 }], time: 110, spawn: 4.6 }, 2),
  d(0, { k: 'served', n: 14 }, { hint: 'combo', stations: ['burger', 'drink', 'fries'], buy: [{ dish: 'icecream', cost: 20 }], maxOrder: 2, time: 120, spawn: 4.4, patience: 30 }, 3),
  d(1, { k: 'coins', n: 80 }, { hint: 'pizza', stations: ['pizza', 'juice'], buy: [{ dish: 'salad', cost: 20 }], maxTables: 5, time: 110, spawn: 5 }, 4),
  d(1, { k: 'served', n: 14 }, { hint: 'line', stations: ['pizza', 'juice', 'salad'], buy: [{ dish: 'cake', cost: 25 }], time: 120, spawn: 4.2 }, 5),
  d(1, { k: 'coins', n: 140 }, { hint: 'combo', stations: ['pizza', 'juice'], buy: [{ dish: 'salad', cost: 15 }, { dish: 'cake', cost: 25 }], maxOrder: 2, time: 130, spawn: 4.2, patience: 33 }, 6),
  d(1, { k: 'coins', n: 200 }, { hint: 'rush', stations: ['pizza', 'juice', 'salad', 'cake'], maxOrder: 2, tables: 3, time: 140, spawn: 3.8, patience: 34 }, 7),
];

// ---------------------------------------------------------------- worlds

export type TycoonTheme = {
  sky: string[];
  ground: string;
  groundDark: string;
  plot: string;
  path: string;
  night: boolean;
  accent: string;
  music: Song;
};

export const THEMES: Record<TycoonId, TycoonTheme[]> = {
  park: [
    {
      sky: ['#5EC8FF', '#BDE9FF'],
      ground: '#7BD66E',
      groundDark: '#4FAE4A',
      plot: '#A5E68F',
      path: '#F2D9A6',
      night: false,
      accent: '#FF5A7A',
      music: {
        bpm: 138,
        chords: [[48, false], [53, false], [55, false], [48, false], [45, true], [50, true], [43, false], [43, false]],
        melody:
          'C6 - G5 E5 G5 - C6 - | A5 - F5 A5 C6 - A5 - | B5 - G5 D5 G5 - B5 - | C6 - E6 - C6 - - . | A5 B5 C6 A5 E5 - A5 - | F5 G5 A5 F5 D5 - F5 - | G5 - B5 - D6 - B5 G5 | G5 - - . G5 A5 B5 D6',
        lead: 'pulse',
        drums: 'full',
      },
    },
    {
      sky: ['#1B1547', '#4B3B91'],
      ground: '#3F7A5A',
      groundDark: '#2B5A42',
      plot: '#4E9168',
      path: '#B9A3D9',
      night: true,
      accent: '#FFE45C',
      music: {
        bpm: 124,
        chords: [[45, true], [41, false], [48, false], [43, false], [45, true], [41, false], [43, false], [43, false]],
        melody:
          'E5 - A5 - C6 - B5 A5 | F5 - A5 - C6 - - . | G5 - C6 - E6 - D6 C6 | B5 - G5 - D5 - - . | E5 A5 C6 E6 D6 - C6 - | A5 - F5 - A5 - C6 - | B5 - D6 - G5 - B5 - | B5 - - . E5 G5 B5 D6',
        lead: 'bell',
        drums: 'soft',
      },
    },
  ],
  water: [
    {
      sky: ['#46C3FF', '#C6F1FF'],
      ground: '#F4DC9C',
      groundDark: '#E0BE72',
      plot: '#FBE9B8',
      path: '#FFFFFF',
      night: false,
      accent: '#2EB8E6',
      music: {
        bpm: 130,
        chords: [[53, false], [48, false], [50, true], [46, false], [53, false], [48, false], [46, false], [48, false]],
        melody:
          'A5 - C6 - F6 - C6 A5 | G5 - C6 - E6 - - . | F5 - A5 - D6 - A5 F5 | F5 - D5 - A#5 - - . | A5 C6 F6 C6 A5 - C6 - | G5 - E5 - C6 - G5 - | A#5 - D6 - F6 - D6 - | C6 - - . G5 A5 A#5 C6',
        lead: 'triangle',
        drums: 'full',
      },
    },
    {
      sky: ['#5B3E9C', '#FF9A76'],
      ground: '#E8B987',
      groundDark: '#C9935F',
      plot: '#F3CFA0',
      path: '#FFE9D2',
      night: false,
      accent: '#FF7B54',
      music: {
        bpm: 116,
        chords: [[50, true], [46, false], [53, false], [48, false], [50, true], [46, false], [48, false], [45, false]],
        melody:
          'D5 - F5 - A5 - G5 F5 | D5 - F5 - A#5 - - . | C6 - A5 - F5 - A5 C6 | C6 - - . G5 - - . | D6 - C6 A5 F5 - A5 - | A#5 - F5 - D5 - F5 - | G5 - C6 - E5 - G5 - | A5 - - . A5 C#6 E6 -',
        lead: 'bell',
        drums: 'soft',
      },
    },
  ],
  diner: [
    {
      sky: ['#FFE9C7', '#FFD59E'],
      ground: '#F7F1E3',
      groundDark: '#E5DAC2',
      plot: '#FF8C69',
      path: '#FFFFFF',
      night: false,
      accent: '#FF5A5A',
      music: {
        bpm: 144,
        chords: [[43, false], [48, false], [43, false], [50, false], [43, false], [48, false], [50, false], [43, false]],
        melody:
          'G5 - B5 D6 G6 - D6 B5 | C6 - E6 - G6 - E6 C6 | B5 - D6 - G5 - B5 - | A5 - F#5 - D5 - - . | G5 B5 D6 B5 G5 - D6 - | E6 - C6 - G5 - C6 - | D6 - C6 B5 A5 - F#5 - | G5 - - . D5 G5 B5 D6',
        lead: 'square',
        drums: 'full',
      },
    },
    {
      sky: ['#CFF3FF', '#9FE0F5'],
      ground: '#EAF6FA',
      groundDark: '#CFE6EE',
      plot: '#3FA7D6',
      path: '#FFFFFF',
      night: false,
      accent: '#2E86DE',
      music: {
        bpm: 128,
        chords: [[46, false], [51, false], [53, false], [46, false], [43, true], [51, false], [53, false], [53, false]],
        melody:
          'D6 - A#5 - F5 - A#5 D6 | D#6 - C6 - G5 - - . | C6 - A5 - F5 - A5 C6 | A#5 - - . F5 G5 A5 A#5 | D6 - D6 C6 A#5 - G5 - | G5 - A#5 - D#6 - C6 - | C6 - A5 - F5 - A5 - | A#5 - - . F5 A#5 D6 F6',
        lead: 'pulse',
        drums: 'full',
      },
    },
  ],
};

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stars by time left when the goal is reached first: quick builders get all three. */
export function starsFor(won: boolean, timeLeft: number, total: number): 0 | 1 | 2 | 3 {
  if (!won) return 0;
  const k = timeLeft / total;
  return k >= 0.35 ? 3 : k >= 0.12 ? 2 : 1;
}

export const VISITOR_COLORS = ['#FF6B6B', '#4CC9F0', '#FFC93C', '#7B5CFF', '#3DDC97', '#FF8FC7', '#FF9F43', '#2E86DE'];
export const SKIN = ['#FFD9B8', '#F1C08E', '#C98B5E', '#8D5A3B', '#FFE3C9'];
