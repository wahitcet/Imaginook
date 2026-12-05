import type { Song } from '../audio';

export type HopWorldId = 'sky' | 'sunset' | 'space';
export type HopFlyer = 'bee' | 'bird' | 'ufo';

export type HopWorld = {
  id: HopWorldId;
  /** Sky gradient top → bottom of the screen. */
  sky: string[];
  /** Color the sky darkens toward as the creature climbs. */
  high: string;
  gravity: number;
  /** Upward speed of an ordinary bounce (negative = up). */
  bounce: number;
  spring: number;
  /** Platform look: fluffy clouds or floating rocks. */
  platform: 'cloud' | 'rock';
  cloud: { top: string; shade: string; rim: string };
  flyer: HopFlyer;
  springColor: string;
  songId: string;
  song: Song;
};

export const HOP_WORLDS: HopWorld[] = [
  {
    id: 'sky',
    sky: ['#3FA9FF', '#86D2FF', '#DDF4FF'],
    high: '#1F4FB0',
    gravity: 2000,
    bounce: -1060,
    spring: -1560,
    platform: 'cloud',
    cloud: { top: '#FFFFFF', shade: '#CFE6FF', rim: '#A9CCF5' },
    flyer: 'bee',
    springColor: '#FF5A6E',
    songId: 'hop-sky',
    song: {
      bpm: 132,
      chords: [[48, false], [41, false], [43, false], [48, false], [45, true], [41, false], [43, false], [43, false]],
      melody:
        'C6 - G5 - E5 - G5 - | A5 - F5 - C6 - A5 - | B5 - G5 - D6 - B5 - | C6 - - . E6 D6 C6 - | A5 - E5 - C6 - A5 - | F5 A5 C6 - A5 - F5 - | G5 - B5 - D6 - F6 - | E6 - D6 - B5 - G5 -',
      lead: 'triangle',
      drums: 'full',
    },
  },
  {
    id: 'sunset',
    sky: ['#6B4AA8', '#FF7A8A', '#FFC27A'],
    high: '#3A2468',
    gravity: 2000,
    bounce: -1060,
    spring: -1560,
    platform: 'cloud',
    cloud: { top: '#FFF2EC', shade: '#FFC6B5', rim: '#F59A8F' },
    flyer: 'bird',
    springColor: '#B05CFF',
    songId: 'hop-sunset',
    song: {
      bpm: 118,
      chords: [[41, false], [50, true], [46, false], [48, false], [41, false], [45, true], [46, false], [48, false]],
      melody:
        'A5 - C6 - F6 - E6 C6 | D6 - A5 - F5 - - . | D6 - C6 - A#5 - G5 - | G5 - A5 - C6 - - . | A5 C6 F6 - E6 - C6 - | E6 - C6 - A5 - - . | D6 C6 A#5 A5 G5 - F5 - | G5 - - - - . . .',
      lead: 'pulse',
      drums: 'full',
    },
  },
  {
    id: 'space',
    sky: ['#0B0B2E', '#1D1A5E', '#3A2A7A'],
    high: '#05051A',
    // Lighter in space: slower fall, so the gaps can be wider.
    gravity: 1350,
    bounce: -880,
    spring: -1280,
    platform: 'rock',
    cloud: { top: '#B9A8E8', shade: '#7E6BC2', rim: '#5B4A9E' },
    flyer: 'ufo',
    springColor: '#3FC8FF',
    songId: 'hop-space',
    song: {
      bpm: 100,
      chords: [[45, true], [41, false], [48, false], [43, false], [45, true], [41, false], [43, false], [40, false]],
      melody:
        'E6 - - . C6 - A5 - | F6 - - . E6 - C6 - | E6 - G6 - E6 - C6 - | D6 - - - B5 - - . | A5 - C6 - E6 - A6 - | F6 - E6 - C6 - A5 - | B5 - D6 - G6 - F6 - | E6 - - - G#5 - - .',
      lead: 'bell',
      drums: 'soft',
    },
  },
];

/** The moments a course is built from; each level brings one new one (with a hint). */
export type HopPart = 'basic' | 'move' | 'break' | 'spring' | 'flyer' | 'rocket' | 'wind' | 'float';

export type HopLevel = {
  world: number;
  /** How high the rainbow goal is, in world units. */
  height: number;
  /** Vertical gap between clouds, smallest and largest. */
  gap: [number, number];
  parts: HopPart[];
  seed: number;
};

export const HOP_LEVELS: HopLevel[] = [
  { world: 0, height: 3200, gap: [105, 145], parts: ['basic'], seed: 101 },
  { world: 0, height: 3800, gap: [115, 155], parts: ['basic', 'move'], seed: 102 },
  { world: 0, height: 4400, gap: [120, 165], parts: ['basic', 'move', 'break'], seed: 103 },
  { world: 0, height: 5000, gap: [125, 170], parts: ['basic', 'move', 'break', 'spring', 'flyer'], seed: 104 },
  { world: 1, height: 4600, gap: [125, 170], parts: ['basic', 'move', 'flyer'], seed: 201 },
  { world: 1, height: 5200, gap: [130, 175], parts: ['basic', 'break', 'spring', 'rocket'], seed: 202 },
  { world: 1, height: 5800, gap: [130, 180], parts: ['basic', 'move', 'wind', 'flyer'], seed: 203 },
  { world: 1, height: 6400, gap: [135, 185], parts: ['basic', 'move', 'break', 'spring', 'flyer', 'rocket', 'wind'], seed: 204 },
  { world: 2, height: 5200, gap: [140, 195], parts: ['float', 'basic', 'move'], seed: 301 },
  { world: 2, height: 5800, gap: [145, 200], parts: ['basic', 'break', 'flyer'], seed: 302 },
  { world: 2, height: 6400, gap: [145, 205], parts: ['basic', 'move', 'spring', 'wind', 'rocket'], seed: 303 },
  { world: 2, height: 7000, gap: [150, 210], parts: ['basic', 'move', 'break', 'spring', 'flyer', 'rocket', 'wind'], seed: 304 },
];

export const HOP_PER_WORLD = 4;
