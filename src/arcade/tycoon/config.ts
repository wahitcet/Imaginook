import type { Song } from '../audio';

/**
 * Shared bits of the three tycoon games (Lunapark, Water Park, Restaurant): ids, the drawing size of the
 * arcade cover pictures, the cover art catalog and each venue's colors and music (used by the 3D games too).
 */
export type TycoonId = 'park' | 'water' | 'diner';

export const H = 720;

// ---------------------------------------------------------------- buildings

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

export const VISITOR_COLORS = ['#FF6B6B', '#4CC9F0', '#FFC93C', '#7B5CFF', '#3DDC97', '#FF8FC7', '#FF9F43', '#2E86DE'];
export const SKIN = ['#FFD9B8', '#F1C08E', '#C98B5E', '#8D5A3B', '#FFE3C9'];
