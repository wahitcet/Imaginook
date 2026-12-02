import { newId } from '@/creatures/types';
import type { Point } from '@/stories/types';

/** Songs are drawn in a fixed space: x is time, y is pitch. */
export const MUSIC_W = 320;
export const MUSIC_H = 200;
/** Time steps from left to right, and pitch rows from top (high) to bottom (low). */
export const COLS = 32;
export const ROWS = 10;

export const INSTRUMENTS = [
  { id: 'piano', emoji: '🎹', color: '#2E86DE' },
  { id: 'xylophone', emoji: '🪄', color: '#3DDC97' },
  { id: 'drum', emoji: '🥁', color: '#FF6B6B' },
  { id: 'bell', emoji: '🔔', color: '#FFB020' },
  { id: 'flute', emoji: '🎐', color: '#FF8FC7' },
  { id: 'bass', emoji: '🎸', color: '#7B5CFF' },
] as const;
/** Funny sounds, opened with stars in the Treasure Chest. */
export const FUNNY_INSTRUMENTS = [
  { id: 'cat', emoji: '🐱', color: '#A1887F' },
  { id: 'frog', emoji: '🐸', color: '#1DD1A1' },
  { id: 'boing', emoji: '🪀', color: '#4CC9F0' },
  { id: 'laser', emoji: '👾', color: '#E84393' },
] as const;
export const ALL_INSTRUMENTS = [...INSTRUMENTS, ...FUNNY_INSTRUMENTS];
export type BaseInstrumentId = (typeof INSTRUMENTS)[number]['id'];
export type FunnyInstrumentId = (typeof FUNNY_INSTRUMENTS)[number]['id'];
export type InstrumentId = BaseInstrumentId | FunnyInstrumentId;
export const INSTRUMENT_COLOR = Object.fromEntries(ALL_INSTRUMENTS.map((i) => [i.id, i.color])) as Record<InstrumentId, string>;
export const instrumentRewardId = (id: FunnyInstrumentId) => `instrument:${id}`;

/**
 * C major pentatonic, so any mix of notes sounds friendly together.
 * Index 0 is the top row (highest note).
 */
export const ROW_FREQS = [880.0, 783.99, 659.25, 587.33, 523.25, 440.0, 392.0, 329.63, 293.66, 261.63];
/** A color per pitch row for the note strip, like a toy xylophone. */
export const ROW_COLORS = ['#FF6B6B', '#FF9F43', '#FFC93C', '#9BE15D', '#3DDC97', '#4CC9F0', '#2E86DE', '#7B5CFF', '#B57BFF', '#FF8FC7'];

export const TEMPOS = { slow: 0.3, normal: 0.22, fast: 0.15 } as const;
export type TempoId = keyof typeof TEMPOS;

/** A note cell: [column, row]. */
export type Cell = [number, number];

export type MusicStroke = {
  instrument: InstrumentId;
  d: string;
  cells: Cell[];
};

export type Song = {
  id: string;
  title: string;
  strokes: MusicStroke[];
  tempo: TempoId;
  /** Starter idea the child picked, drawn as a faint guide under the song. */
  template: TemplateId | null;
  createdAt: number;
  updatedAt: number;
};

export const MAX_SONG_STROKES = 200;

export function cellAt(p: Point): Cell {
  const col = Math.max(0, Math.min(COLS - 1, Math.floor((p.x / MUSIC_W) * COLS)));
  const row = Math.max(0, Math.min(ROWS - 1, Math.floor((p.y / MUSIC_H) * ROWS)));
  return [col, row];
}

/** The cells a finger path crosses, without repeats. Fills gaps when the finger moves fast. */
export function pathCells(points: Point[]): Cell[] {
  const seen = new Set<string>();
  const out: Cell[] = [];
  const add = (p: Point) => {
    const cell = cellAt(p);
    const key = `${cell[0]}:${cell[1]}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cell);
    }
  };
  points.forEach((p, i) => {
    if (i > 0) {
      const prev = points[i - 1];
      const steps = Math.ceil(Math.max(Math.abs(p.x - prev.x), Math.abs(p.y - prev.y)) / 4);
      for (let k = 1; k < steps; k++) add({ x: prev.x + ((p.x - prev.x) * k) / steps, y: prev.y + ((p.y - prev.y) * k) / steps });
    }
    add(p);
  });
  return out;
}

export type NoteEvent = { col: number; row: number; instrument: InstrumentId };

/** Every note the song plays, once per instrument, column and row. */
export function songEvents(strokes: MusicStroke[]): NoteEvent[] {
  const seen = new Set<string>();
  const out: NoteEvent[] = [];
  for (const stroke of strokes) {
    for (const [col, row] of stroke.cells) {
      const key = `${stroke.instrument}:${col}:${row}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ col, row, instrument: stroke.instrument });
    }
  }
  return out;
}

export function newSong(title: string, template: TemplateId | null): Song {
  const now = Date.now();
  return { id: newId(), title, strokes: [], tempo: 'normal', template, createdAt: now, updatedAt: now };
}

// ---- Starter templates: faint guide paths in song space ----

export const TEMPLATES = ['rainbow', 'stairs', 'wave', 'starRain', 'snake'] as const;
export type TemplateId = (typeof TEMPLATES)[number];

export const TEMPLATE_EMOJI: Record<TemplateId, string> = {
  rainbow: '🌈',
  stairs: '🪜',
  wave: '🌊',
  starRain: '⭐',
  snake: '🐍',
};

function arc(r: number): string {
  const cx = MUSIC_W / 2;
  const cy = MUSIC_H - 10;
  return `M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}`;
}

function wavePath(): string {
  let d = `M8 ${MUSIC_H / 2}`;
  for (let x = 8; x <= MUSIC_W - 8; x += 4) {
    d += ` L${x} ${(MUSIC_H / 2 + Math.sin((x / MUSIC_W) * Math.PI * 4) * 60).toFixed(1)}`;
  }
  return d;
}

function stairsPath(): string {
  let d = `M10 ${MUSIC_H - 15}`;
  const steps = 8;
  const w = (MUSIC_W - 20) / steps;
  const h = (MUSIC_H - 30) / steps;
  for (let i = 0; i < steps; i++) {
    const x = 10 + (i + 1) * w;
    const y = MUSIC_H - 15 - i * h;
    d += ` L${x.toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y - h).toFixed(1)}`;
  }
  return d;
}

function starRainPaths(): string[] {
  const out: string[] = [];
  for (let i = 0; i < 12; i++) {
    const x = 18 + i * 25;
    const y = 25 + ((i * 53) % 150);
    out.push(`M${x - 6} ${y} L${x + 6} ${y} M${x} ${y - 6} L${x} ${y + 6}`);
  }
  return out;
}

function snakePath(): string {
  let d = `M10 30`;
  const turns = 6;
  const w = (MUSIC_W - 20) / turns;
  for (let i = 0; i < turns; i++) {
    const x = 10 + (i + 1) * w;
    d += ` L${x.toFixed(1)} ${i % 2 === 0 ? MUSIC_H - 30 : 30}`;
  }
  return d;
}

export const TEMPLATE_PATHS: Record<TemplateId, string[]> = {
  rainbow: [arc(140), arc(110), arc(80), arc(50)],
  stairs: [stairsPath()],
  wave: [wavePath()],
  starRain: starRainPaths(),
  snake: [snakePath()],
};
