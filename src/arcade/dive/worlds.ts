import type { Song } from '../audio';

export type DiveWorldId = 'reef' | 'kelp' | 'trench';

export type DiveTheme = {
  id: DiveWorldId;
  /** The thin strip of sky above the water line. */
  sky: [string, string];
  /** Water gradient: just under the surface → middle → bottom. */
  water: [string, string, string];
  /** Far rock silhouettes. */
  far: string;
  sand: [string, string];
  deco: 'coral' | 'kelp' | 'rocks';
  /** Deep and dark: only a circle of light around the creature, glowing animals. */
  dark: boolean;
  plankton: string;
  jelly: [string, string];
  music: string;
  song: Song;
};

export const DIVE_WORLDS: DiveTheme[] = [
  {
    id: 'reef',
    sky: ['#7FD8FF', '#D6F6FF'],
    water: ['#4AD3F7', '#1C8FD6', '#0E5A9E'],
    far: '#1A6FAE',
    sand: ['#FFE2A8', '#E2AE62'],
    deco: 'coral',
    dark: false,
    plankton: '#FFFFFF',
    jelly: ['#FF9FD8', '#FF5FB0'],
    music: 'dive-reef',
    song: {
      bpm: 108,
      chords: [[48, false], [45, true], [41, false], [43, false], [48, false], [45, true], [41, false], [43, false]],
      melody:
        'E5 - G5 - E5 D5 C5 - | A4 - C5 - E5 - D5 C5 | F5 - E5 - D5 - C5 - | D5 - - . G4 - - . | E5 - G5 - C6 - B5 A5 | A5 - G5 - E5 - C5 - | F5 E5 D5 C5 D5 - F5 - | G5 - - - - . . .',
      lead: 'bell',
      drums: 'soft',
    },
  },
  {
    id: 'kelp',
    sky: ['#8FE6CF', '#E0FFF6'],
    water: ['#3CC7B4', '#14858F', '#0A4B5E'],
    far: '#0F5F68',
    sand: ['#D9CF9A', '#A2985C'],
    deco: 'kelp',
    dark: false,
    plankton: '#E8FFD8',
    jelly: ['#C9A0FF', '#9A62FF'],
    music: 'dive-kelp',
    song: {
      bpm: 100,
      chords: [[50, true], [43, false], [50, true], [43, false], [48, false], [45, true], [50, true], [50, true]],
      melody:
        'D5 - F5 - A5 - G5 F5 | G5 - B5 - A5 - G5 - | F5 - A5 - D6 - C6 A5 | B5 - - . G5 - - . | E5 - G5 - C6 - B5 G5 | A5 - E5 - C5 - E5 - | F5 E5 D5 E5 F5 - A5 - | D5 - - - - . . .',
      lead: 'triangle',
      drums: 'soft',
    },
  },
  {
    id: 'trench',
    sky: ['#24397F', '#5568B8'],
    water: ['#1C3E7A', '#0B1C44', '#040A1E'],
    far: '#0A1838',
    sand: ['#34426E', '#1C2448'],
    deco: 'rocks',
    dark: true,
    plankton: '#8FFFF0',
    jelly: ['#7FFFF0', '#3FD8FF'],
    music: 'dive-trench',
    song: {
      bpm: 84,
      chords: [[45, true], [41, false], [50, true], [40, false], [45, true], [41, false], [50, true], [40, false]],
      melody:
        'A4 - - . C5 - E5 - | F5 - - . E5 - C5 - | D5 - F5 - A5 - - . | G#4 - - . B4 - E5 - | A5 - - . G5 - E5 - | F5 - E5 - C5 - A4 - | D5 - - . F5 - E5 D5 | E5 - - - - . . .',
      lead: 'bell',
      drums: 'soft',
    },
  },
];

export type DivePart = 'swim' | 'urchin' | 'jelly' | 'puffer' | 'eel' | 'current' | 'air';

export type DiveLevel = {
  world: number;
  length: number;
  speed: number;
  /** Seconds of air in a full tank. */
  air: number;
  parts: DivePart[];
  seed: number;
};

/** 3 worlds × 4 levels; each level brings one new idea, the last of a world mixes them all. */
export const DIVE_LEVELS: DiveLevel[] = [
  { world: 0, length: 8000, speed: 200, air: 45, parts: ['swim', 'urchin'], seed: 41 },
  { world: 0, length: 9000, speed: 210, air: 32, parts: ['swim', 'urchin', 'jelly'], seed: 42 },
  { world: 0, length: 10000, speed: 220, air: 22, parts: ['swim', 'urchin', 'jelly', 'puffer', 'air'], seed: 43 },
  { world: 0, length: 11000, speed: 230, air: 22, parts: ['swim', 'urchin', 'jelly', 'puffer', 'air'], seed: 44 },
  { world: 1, length: 10000, speed: 225, air: 22, parts: ['swim', 'urchin', 'jelly', 'eel', 'air'], seed: 51 },
  { world: 1, length: 11000, speed: 235, air: 21, parts: ['swim', 'jelly', 'eel', 'current', 'air'], seed: 52 },
  { world: 1, length: 12000, speed: 245, air: 20, parts: ['urchin', 'jelly', 'puffer', 'eel', 'current', 'air'], seed: 53 },
  { world: 1, length: 13000, speed: 255, air: 20, parts: ['swim', 'urchin', 'jelly', 'puffer', 'eel', 'current', 'air'], seed: 54 },
  { world: 2, length: 11000, speed: 235, air: 20, parts: ['swim', 'urchin', 'jelly', 'air'], seed: 61 },
  { world: 2, length: 12000, speed: 245, air: 19, parts: ['urchin', 'jelly', 'eel', 'current', 'air'], seed: 62 },
  { world: 2, length: 13000, speed: 255, air: 18, parts: ['swim', 'urchin', 'jelly', 'puffer', 'eel', 'current', 'air'], seed: 63 },
  { world: 2, length: 14000, speed: 265, air: 18, parts: ['swim', 'urchin', 'jelly', 'puffer', 'eel', 'current', 'air'], seed: 64 },
];

export const DIVE_PER_WORLD = 4;
