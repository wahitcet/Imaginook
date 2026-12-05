import type { Song } from '../audio';

export type CatchWorldId = 'orchard' | 'beach' | 'candy';

/** Things that fall. Good ones are colorful, bad ones dark and tumbling, so they can be told apart early. */
export type Art =
  | 'apple'
  | 'pear'
  | 'cherry'
  | 'banana'
  | 'orange'
  | 'melon'
  | 'grapes'
  | 'gold'
  | 'bonbon'
  | 'lolly'
  | 'donut'
  | 'cupcake'
  | 'goldCandy'
  | 'rock'
  | 'cone'
  | 'rotten'
  | 'coconut'
  | 'thorn';

export type CatchTheme = {
  id: CatchWorldId;
  sky: string[];
  sun: { x: number; y: number; r: number; color: string; glow: string };
  good: Art[];
  gold: Art;
  bad: Art[];
  music: Song;
};

export const WORLDS: CatchTheme[] = [
  {
    id: 'orchard',
    sky: ['#7FD3FF', '#BFE9FF', '#FFE6C7'],
    sun: { x: 0.2, y: 250, r: 44, color: '#FFE980', glow: '#FFF6C2' },
    good: ['apple', 'pear', 'cherry', 'orange', 'grapes'],
    gold: 'gold',
    bad: ['rock', 'cone', 'rotten'],
    music: {
      bpm: 132,
      chords: [[43, false], [48, false], [50, false], [43, false], [40, true], [48, false], [50, false], [43, false]],
      melody:
        'B5 - D6 - G5 - B5 - | C6 - E6 - G6 - E6 C6 | A5 - F#5 - D5 - A5 - | G5 - - . B5 A5 G5 . | E5 - G5 - B5 - G5 E5 | C6 - B5 - A5 - G5 - | F#5 - A5 - D6 - C6 A5 | G5 - - - - . . .',
      lead: 'square',
      drums: 'full',
    },
  },
  {
    id: 'beach',
    sky: ['#45BFF5', '#9EE7FF', '#FFF1C9'],
    sun: { x: 0.8, y: 130, r: 40, color: '#FFF4B0', glow: '#FFFFFF' },
    good: ['banana', 'melon', 'orange', 'cherry', 'grapes'],
    gold: 'gold',
    bad: ['coconut', 'rock', 'rotten'],
    music: {
      bpm: 120,
      chords: [[41, false], [46, false], [48, false], [41, false], [41, false], [46, false], [48, false], [41, false]],
      melody:
        'C6 . A5 C6 . A5 F5 - | D6 . A#5 D6 . A#5 F5 - | E6 . C6 E6 G6 - E6 - | F6 - - . C6 - - . | A5 C6 A5 F5 A5 C6 F6 - | A#5 D6 A#5 F5 A#5 D6 F6 - | G6 F6 E6 D6 C6 - E6 - | F6 - - - - . . .',
      lead: 'bell',
      drums: 'full',
    },
  },
  {
    id: 'candy',
    sky: ['#FFB3E6', '#FFD6F2', '#FFF0D6'],
    sun: { x: 0.78, y: 150, r: 42, color: '#FFF0A8', glow: '#FFE3F6' },
    good: ['bonbon', 'lolly', 'donut', 'cupcake'],
    gold: 'goldCandy',
    bad: ['rock', 'thorn'],
    music: {
      bpm: 144,
      chords: [[48, false], [45, true], [41, false], [43, false], [48, false], [45, true], [41, false], [43, false]],
      melody:
        'G5 E5 G5 C6 - . E6 - | C6 A5 C6 E6 - . A5 - | F5 A5 C6 F6 - . E6 D6 | D6 - B5 - G5 - - . | G5 E5 G5 C6 - . G6 - | E6 D6 C6 A5 - . C6 - | A5 - F5 - C6 - A5 F5 | G5 - - - - . . .',
      lead: 'pulse',
      drums: 'full',
    },
  },
];

/** The new things a level can hold; each one arrives in its own level, with a hint. */
export type Idea = 'golden' | 'bad' | 'combo' | 'magnet' | 'wind' | 'fast' | 'slow' | 'double' | 'bounce' | 'shield' | 'candy';

export type CatchLevel = {
  world: number;
  /** Seconds of falling things. */
  duration: number;
  /** Seconds between drops, at the start and at the end of the level. */
  gap: [number, number];
  /** Falling speed (units per second), start and end. */
  speed: [number, number];
  ideas: Idea[];
  seed: number;
};

const A: Idea[] = ['golden', 'bad', 'combo', 'magnet'];
const B: Idea[] = [...A, 'wind', 'fast', 'slow', 'double', 'bounce'];

export const LEVELS: CatchLevel[] = [
  { world: 0, duration: 45, gap: [1.35, 1.0], speed: [165, 210], ideas: [], seed: 101 },
  { world: 0, duration: 48, gap: [1.25, 0.9], speed: [175, 230], ideas: ['golden'], seed: 102 },
  { world: 0, duration: 50, gap: [1.2, 0.85], speed: [185, 240], ideas: ['golden', 'bad'], seed: 103 },
  { world: 0, duration: 52, gap: [1.15, 0.8], speed: [195, 250], ideas: A, seed: 104 },
  { world: 1, duration: 50, gap: [1.1, 0.78], speed: [200, 260], ideas: [...A, 'wind'], seed: 201 },
  { world: 1, duration: 52, gap: [1.05, 0.74], speed: [210, 270], ideas: [...A, 'wind', 'fast'], seed: 202 },
  { world: 1, duration: 55, gap: [1.0, 0.7], speed: [215, 280], ideas: [...A, 'wind', 'fast', 'slow', 'double'], seed: 203 },
  { world: 1, duration: 56, gap: [1.0, 0.68], speed: [220, 290], ideas: B, seed: 204 },
  { world: 2, duration: 52, gap: [1.0, 0.68], speed: [225, 290], ideas: [...B, 'candy'], seed: 301 },
  { world: 2, duration: 55, gap: [0.95, 0.64], speed: [235, 305], ideas: [...B, 'candy', 'shield'], seed: 302 },
  { world: 2, duration: 58, gap: [0.9, 0.6], speed: [245, 320], ideas: [...B, 'candy', 'shield'], seed: 303 },
  { world: 2, duration: 60, gap: [0.85, 0.56], speed: [255, 335], ideas: [...B, 'candy', 'shield'], seed: 304 },
];

export const LEVELS_PER_WORLD = 4;
