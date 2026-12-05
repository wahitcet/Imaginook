import type { MusicId } from '../audio';

export type WorldId = 'meadow' | 'desert' | 'snow';
export type Flyer = 'bee' | 'bird' | 'owl';
export type Block = 'rock' | 'stump' | 'bush' | 'cactus' | 'skull' | 'ice' | 'snowman';

export type WorldTheme = {
  id: WorldId;
  /** Sky gradient top → horizon. */
  sky: string[];
  sun: { color: string; glow: string; x: number; y: number; r: number; moon?: boolean };
  /** Far mountains (or mesas), with an optional snowy cap color. */
  far: { color: string; cap?: string; base: number; amp: number; flat?: boolean };
  haze: string;
  mid: { color: string; dark: string; base: number; amp: number; tree: 'round' | 'cactus' | 'pine'; leaf: string; leafDark: string };
  near: { color: string; dark: string; base: number };
  ground: { top: string; topDark: string; dirt: string; dirtDark: string; stone: string };
  air: 'petals' | 'dust' | 'snow';
  music: MusicId;
  /** Low things to jump over, and the tall one. */
  small: Block[];
  tall: Block;
  flyer: Flyer;
  spring: string;
  /** Stars in the sky (night) */
  night?: boolean;
};

export const WORLDS: WorldTheme[] = [
  {
    id: 'meadow',
    sky: ['#5EC8FF', '#9BE0FF', '#E4F7FF'],
    sun: { color: '#FFE45C', glow: '#FFF3A8', x: 0.78, y: 120, r: 46 },
    far: { color: '#8DB7E8', cap: '#F4FAFF', base: 400, amp: 150 },
    haze: '#D8F1FF',
    mid: { color: '#7FD08B', dark: '#5BB56C', base: 470, amp: 45, tree: 'round', leaf: '#4FB861', leafDark: '#2F8F45' },
    near: { color: '#5EC46F', dark: '#3FA155', base: 530 },
    ground: { top: '#6FD36A', topDark: '#3E9E43', dirt: '#B9814F', dirtDark: '#8A5A33', stone: '#D9A877' },
    air: 'petals',
    music: 'meadow',
    small: ['rock', 'bush'],
    tall: 'stump',
    flyer: 'bee',
    spring: '#FF5A6E',
  },
  {
    id: 'desert',
    sky: ['#FF8A5C', '#FFB86B', '#FFE3A3'],
    sun: { color: '#FFF0B0', glow: '#FFD27A', x: 0.3, y: 260, r: 70 },
    far: { color: '#D9765B', base: 420, amp: 130, flat: true },
    haze: '#FFD3A0',
    mid: { color: '#E8A35F', dark: '#C9823F', base: 480, amp: 35, tree: 'cactus', leaf: '#5DAA5A', leafDark: '#3C8740' },
    near: { color: '#F0B46A', dark: '#D69347', base: 535 },
    ground: { top: '#F7C978', topDark: '#D9A04F', dirt: '#D98E4E', dirtDark: '#A9632F', stone: '#F2B27A' },
    air: 'dust',
    music: 'desert',
    small: ['cactus', 'skull'],
    tall: 'cactus',
    flyer: 'bird',
    spring: '#B05CFF',
  },
  {
    id: 'snow',
    sky: ['#1B1F5E', '#3B3F99', '#7E7FD6'],
    sun: { color: '#FFFBEA', glow: '#C9D4FF', x: 0.75, y: 110, r: 34, moon: true },
    far: { color: '#5A63B8', cap: '#E8EEFF', base: 400, amp: 170 },
    haze: '#8E93E0',
    mid: { color: '#DCE6FF', dark: '#AFC0EE', base: 475, amp: 40, tree: 'pine', leaf: '#2E7D74', leafDark: '#1D5A55' },
    near: { color: '#EEF3FF', dark: '#C3D0F2', base: 535 },
    ground: { top: '#FFFFFF', topDark: '#C9D6F5', dirt: '#8FA3D9', dirtDark: '#6276B8', stone: '#B4C3EC' },
    air: 'snow',
    music: 'snow',
    small: ['ice', 'rock'],
    tall: 'snowman',
    flyer: 'owl',
    spring: '#3FC8FF',
    night: true,
  },
];

export type LevelDef = {
  world: number;
  /** Course length in world units. */
  length: number;
  speed: number;
  /** Which kinds of moments the course may hold (they arrive level by level, so each one is learned). */
  parts: Part[];
  seed: number;
};

export type Part = 'single' | 'tall' | 'double' | 'flyLow' | 'flyHigh' | 'pit' | 'spring' | 'stairs';

const BASIC: Part[] = ['single'];

/** 3 worlds × 4 levels. Each level adds one new idea; the last level of a world mixes them all. */
export const LEVELS: LevelDef[] = [
  { world: 0, length: 9000, speed: 290, parts: [...BASIC], seed: 11 },
  { world: 0, length: 10500, speed: 300, parts: [...BASIC, 'tall', 'flyLow'], seed: 12 },
  { world: 0, length: 12000, speed: 310, parts: [...BASIC, 'tall', 'double', 'spring'], seed: 13 },
  { world: 0, length: 13500, speed: 325, parts: [...BASIC, 'tall', 'double', 'flyLow', 'flyHigh', 'spring'], seed: 14 },
  { world: 1, length: 11000, speed: 320, parts: [...BASIC, 'tall', 'pit'], seed: 21 },
  { world: 1, length: 12500, speed: 330, parts: [...BASIC, 'pit', 'flyLow', 'spring'], seed: 22 },
  { world: 1, length: 13500, speed: 340, parts: [...BASIC, 'tall', 'double', 'pit', 'flyHigh', 'stairs'], seed: 23 },
  { world: 1, length: 15000, speed: 355, parts: [...BASIC, 'tall', 'double', 'pit', 'flyLow', 'flyHigh', 'spring', 'stairs'], seed: 24 },
  { world: 2, length: 12500, speed: 345, parts: [...BASIC, 'tall', 'pit', 'flyLow', 'spring'], seed: 31 },
  { world: 2, length: 14000, speed: 360, parts: [...BASIC, 'double', 'pit', 'flyHigh', 'stairs'], seed: 32 },
  { world: 2, length: 15000, speed: 370, parts: [...BASIC, 'tall', 'double', 'pit', 'flyLow', 'flyHigh', 'spring', 'stairs'], seed: 33 },
  { world: 2, length: 16500, speed: 385, parts: [...BASIC, 'tall', 'double', 'pit', 'flyLow', 'flyHigh', 'spring', 'stairs'], seed: 34 },
];

export const LEVELS_PER_WORLD = 4;
