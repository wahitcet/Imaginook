import type { Song } from '../audio';

export type SpaceWorldId = 'moon' | 'candy' | 'ring';

export type SpaceTheme = {
  id: SpaceWorldId;
  /** Deep-space gradient, top → bottom. */
  sky: string[];
  /** Soft nebula glows drifting by. */
  nebula: string[];
  planet: { color: string; dark: string; light: string; ring?: string; stripes?: string };
  comet: string;
  alien: string;
  rock: string;
  rockDark: string;
  goo: string;
  boss: { body: string; dark: string; belly: string; kind: 'moon' | 'jelly' | 'octo' };
  music: { id: string; song: Song };
};

export const SPACE_WORLDS: SpaceTheme[] = [
  {
    id: 'moon',
    sky: ['#070B24', '#141C4A', '#24306B'],
    nebula: ['#4C6FFF', '#7FA7FF', '#9B8CFF'],
    planet: { color: '#BFC6DA', dark: '#8C94AE', light: '#E8ECF7' },
    comet: '#8FE3FF',
    alien: '#7CE38B',
    rock: '#9A93A8',
    rockDark: '#6A6378',
    goo: '#9DFF7A',
    boss: { body: '#C9D2EA', dark: '#8E98BA', belly: '#F2F5FF', kind: 'moon' },
    music: {
      id: 'space-moon',
      song: {
        bpm: 120,
        chords: [[45, true], [41, false], [48, false], [43, false], [45, true], [41, false], [43, false], [40, false]],
        melody:
          'A4 - C5 - E5 - A5 - | F5 - E5 - C5 - A4 - | G4 - C5 - E5 - G5 - | D5 - B4 - G4 - - . | A4 C5 E5 A5 G5 E5 C5 E5 | F5 - A5 - G5 - F5 - | D5 - G5 - B5 - A5 G5 | G#5 - - . E5 - - .',
        lead: 'square',
        drums: 'full',
      },
    },
  },
  {
    id: 'candy',
    sky: ['#22093D', '#4A1665', '#7A2C86'],
    nebula: ['#FF7BC8', '#FFB3E6', '#C78BFF'],
    planet: { color: '#FF9BD2', dark: '#E26AAE', light: '#FFE0F2', stripes: '#FFFFFF' },
    comet: '#FFD1F0',
    alien: '#5CE1E6',
    rock: '#B98BD9',
    rockDark: '#8A5DB0',
    goo: '#FF6FB5',
    boss: { body: '#FF8FC7', dark: '#D9589C', belly: '#FFD6EC', kind: 'jelly' },
    music: {
      id: 'space-candy',
      song: {
        bpm: 132,
        chords: [[41, false], [50, true], [46, false], [48, false], [41, false], [50, true], [46, false], [48, false]],
        melody:
          'C5 F5 A5 F5 C6 - A5 - | D5 F5 A5 F5 D6 - A5 - | A#4 D5 F5 D5 A#5 - F5 - | C5 E5 G5 E5 C6 - - . | A5 - C6 - A5 G5 F5 - | F5 - A5 - F5 E5 D5 - | D5 - F5 - A#5 - A5 G5 | G5 - E5 - C5 - - .',
        lead: 'pulse',
        drums: 'full',
      },
    },
  },
  {
    id: 'ring',
    sky: ['#050A1C', '#11183E', '#2A1B4E'],
    nebula: ['#FF9F43', '#FFD166', '#5CC6F2'],
    planet: { color: '#F2B867', dark: '#C98A3E', light: '#FFE2A8', ring: '#FFE7B8' },
    comet: '#FFE29A',
    alien: '#B38CFF',
    rock: '#A88B6E',
    rockDark: '#76604B',
    goo: '#FFB347',
    boss: { body: '#B38CFF', dark: '#7F5CD6', belly: '#E4D6FF', kind: 'octo' },
    music: {
      id: 'space-ring',
      song: {
        bpm: 138,
        chords: [[40, true], [48, false], [50, false], [47, false], [40, true], [48, false], [50, false], [50, false]],
        melody:
          'E5 - E5 G5 B5 - G5 - | C6 - B5 - G5 - E5 - | F#5 - A5 - D6 - A5 - | D#6 - B5 - F#5 - - . | E5 G5 B5 E6 D6 B5 G5 B5 | C6 - E6 - D6 - C6 - | A5 - D6 - F#6 - E6 D6 | D6 - - . F#5 G5 A5 B5',
        lead: 'saw',
        drums: 'full',
      },
    },
  },
];

/** The moments a level can hold; each level adds one, so every idea is learned on its own first. */
export type SpacePart = 'move' | 'comet' | 'alien' | 'asteroid' | 'goo' | 'swarm' | 'zig' | 'boss';

export type SpaceLevel = {
  world: number;
  /** Seconds of waves before the end (or before the boss arrives). */
  length: number;
  /** Seconds between moments (smaller = busier). */
  gap: number;
  parts: SpacePart[];
  boss: boolean;
  seed: number;
};

export const SPACE_LEVELS: SpaceLevel[] = [
  { world: 0, length: 42, gap: 2.4, parts: ['move', 'comet'], boss: false, seed: 101 },
  { world: 0, length: 48, gap: 2.2, parts: ['comet', 'alien'], boss: false, seed: 102 },
  { world: 0, length: 52, gap: 2.1, parts: ['comet', 'alien', 'asteroid'], boss: false, seed: 103 },
  { world: 0, length: 44, gap: 2.0, parts: ['comet', 'alien', 'asteroid', 'boss'], boss: true, seed: 104 },
  { world: 1, length: 50, gap: 2.0, parts: ['comet', 'alien', 'goo'], boss: false, seed: 201 },
  { world: 1, length: 54, gap: 1.9, parts: ['comet', 'goo', 'swarm'], boss: false, seed: 202 },
  { world: 1, length: 56, gap: 1.8, parts: ['asteroid', 'goo', 'swarm', 'zig'], boss: false, seed: 203 },
  { world: 1, length: 46, gap: 1.8, parts: ['comet', 'alien', 'goo', 'swarm', 'zig', 'boss'], boss: true, seed: 204 },
  { world: 2, length: 54, gap: 1.8, parts: ['asteroid', 'goo', 'zig'], boss: false, seed: 301 },
  { world: 2, length: 58, gap: 1.7, parts: ['comet', 'asteroid', 'goo', 'swarm'], boss: false, seed: 302 },
  { world: 2, length: 60, gap: 1.6, parts: ['comet', 'alien', 'asteroid', 'goo', 'swarm', 'zig'], boss: false, seed: 303 },
  { world: 2, length: 50, gap: 1.6, parts: ['comet', 'alien', 'asteroid', 'goo', 'swarm', 'zig', 'boss'], boss: true, seed: 304 },
];

export const SPACE_PER_WORLD = 4;
