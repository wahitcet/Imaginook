import type { Song } from '../audio';

export type StackWorldId = 'village' | 'city' | 'castle';

export type StackTheme = {
  id: StackWorldId;
  /** Sky gradient top → horizon at ground level. */
  sky: string[];
  /** Laid over the sky as the tower climbs (0 → `highAlpha` at the top). */
  high: string;
  highAlpha: number;
  sun: { color: string; glow: string; x: number; y: number; r: number; moon?: boolean };
  /** Stars twinkle in once the camera is this high. */
  starsFrom: number;
  far: string;
  farDark: string;
  ground: string;
  groundDark: string;
  cloud: string;
  music: Song;
};

export const STACK_WORLDS: StackTheme[] = [
  {
    id: 'village',
    sky: ['#4FB8FF', '#8FD6FF', '#DDF4FF'],
    high: '#2F7FE0',
    highAlpha: 0.35,
    sun: { color: '#FFE45C', glow: '#FFF3A8', x: 0.8, y: 110, r: 40 },
    starsFrom: 99999,
    far: '#8FCB8E',
    farDark: '#6DB27A',
    ground: '#6FD36A',
    groundDark: '#3E9E43',
    cloud: '#FFFFFF',
    music: {
      bpm: 132,
      chords: [[48, false], [53, false], [43, false], [48, false], [45, true], [53, false], [43, false], [43, false]],
      melody:
        'G5 - E5 G5 C6 - B5 A5 | A5 - F5 A5 C6 - A5 - | B5 - G5 - D5 - G5 B5 | C6 - - . G5 A5 B5 C6 | E6 - D6 C6 A5 - C6 - | F5 - A5 - C6 - A5 G5 | G5 A5 B5 D6 B5 - G5 - | G5 - - . D5 E5 F5 G5',
      lead: 'pulse',
      drums: 'full',
    },
  },
  {
    id: 'city',
    sky: ['#3A2E7A', '#E86A6A', '#FFC07A'],
    high: '#1C1748',
    highAlpha: 0.55,
    sun: { color: '#FFD9A0', glow: '#FF9F6B', x: 0.25, y: 300, r: 64 },
    starsFrom: 380,
    far: '#5B4A8C',
    farDark: '#3E3170',
    ground: '#8C8FA8',
    groundDark: '#5F627A',
    cloud: '#FFC9B8',
    music: {
      bpm: 118,
      chords: [[45, true], [41, false], [48, false], [43, false], [45, true], [41, false], [43, false], [40, true]],
      melody:
        'E5 - A5 - C6 - B5 A5 | F5 - A5 - C6 - - . | G5 - C6 - E6 - D6 C6 | D6 - B5 - G5 - - . | E5 - A5 - C6 - E6 D6 | C6 - A5 - F5 - A5 - | B5 - D6 - G5 - B5 - | B5 - G#5 - E5 - - .',
      lead: 'saw',
      drums: 'full',
    },
  },
  {
    id: 'castle',
    sky: ['#2A2470', '#7E6BD6', '#FFC6E8'],
    high: '#120F3D',
    highAlpha: 0.7,
    sun: { color: '#FFFBEA', glow: '#D8CCFF', x: 0.72, y: 120, r: 30, moon: true },
    starsFrom: 120,
    far: '#B9A8F0',
    farDark: '#9483D8',
    ground: '#FFFFFF',
    groundDark: '#D9D2FF',
    cloud: '#FFFFFF',
    music: {
      bpm: 104,
      chords: [[50, false], [45, false], [47, true], [43, false], [50, false], [45, false], [43, false], [45, false]],
      melody:
        'F#5 - A5 - D6 - C#6 - | E5 - A5 - C#6 - - . | D6 - B5 - F#5 - B5 - | G5 - - . B5 - D6 - | A5 D6 F#6 - E6 - D6 - | C#6 - A5 - E5 - A5 - | B5 - D6 - G6 - F#6 E6 | E6 - - - - . . .',
      lead: 'bell',
      drums: 'soft',
    },
  },
];

export type StackHint = 'drop' | 'perfect' | 'star' | 'fast' | 'tricky' | 'crane' | 'narrow' | 'wind' | 'mix';

export type StackLevel = {
  world: number;
  /** Floors to build. */
  goal: number;
  /** Slide speed in world units per second. */
  speed: number;
  mode: 'slide' | 'crane' | 'mix';
  /** Width of the first block (and the most a block can grow back to). */
  startW: number;
  /** How close to the floor below counts as a perfect drop. */
  tol: number;
  /** Strength of the side wind on falling blocks (0 = calm). */
  wind: number;
  /** The slider speeds up, slows down and turns around by surprise. */
  tricky: boolean;
  /** Every n-th floor carries a bonus star (0 = none). */
  starEvery: number;
  /** Hints, shown once that many floors are built. */
  hints: [number, StackHint][];
  seed: number;
};

export const STACK_LEVELS: StackLevel[] = [
  { world: 0, goal: 8, speed: 140, mode: 'slide', startW: 190, tol: 13, wind: 0, tricky: false, starEvery: 0, hints: [[0, 'drop'], [2, 'perfect']], seed: 1 },
  { world: 0, goal: 10, speed: 160, mode: 'slide', startW: 185, tol: 12, wind: 0, tricky: false, starEvery: 3, hints: [[0, 'star']], seed: 2 },
  { world: 0, goal: 11, speed: 200, mode: 'slide', startW: 185, tol: 12, wind: 0, tricky: false, starEvery: 4, hints: [[0, 'fast']], seed: 3 },
  { world: 0, goal: 12, speed: 175, mode: 'slide', startW: 180, tol: 12, wind: 0, tricky: true, starEvery: 4, hints: [[0, 'tricky']], seed: 4 },
  { world: 1, goal: 10, speed: 150, mode: 'crane', startW: 185, tol: 12, wind: 0, tricky: false, starEvery: 0, hints: [[0, 'crane']], seed: 5 },
  { world: 1, goal: 12, speed: 185, mode: 'slide', startW: 150, tol: 11, wind: 0, tricky: false, starEvery: 4, hints: [[0, 'narrow']], seed: 6 },
  { world: 1, goal: 12, speed: 175, mode: 'slide', startW: 175, tol: 11, wind: 70, tricky: false, starEvery: 4, hints: [[0, 'wind']], seed: 7 },
  { world: 1, goal: 14, speed: 165, mode: 'crane', startW: 175, tol: 11, wind: 45, tricky: false, starEvery: 3, hints: [], seed: 8 },
  { world: 2, goal: 13, speed: 185, mode: 'crane', startW: 175, tol: 10, wind: 0, tricky: true, starEvery: 4, hints: [[0, 'tricky']], seed: 9 },
  { world: 2, goal: 14, speed: 195, mode: 'slide', startW: 150, tol: 10, wind: 90, tricky: false, starEvery: 4, hints: [[0, 'wind']], seed: 10 },
  { world: 2, goal: 15, speed: 185, mode: 'mix', startW: 170, tol: 10, wind: 50, tricky: false, starEvery: 3, hints: [[0, 'mix']], seed: 11 },
  { world: 2, goal: 16, speed: 200, mode: 'mix', startW: 160, tol: 10, wind: 80, tricky: true, starEvery: 3, hints: [], seed: 12 },
];

export const STACK_PER_WORLD = 4;
