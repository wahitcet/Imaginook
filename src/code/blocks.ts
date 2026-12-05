import { newId } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { FOREVER, type Block, type BlockKind, type CodeEvent, type Cond, type Dir, type NoteInstrument } from './types';

export type Category = 'move' | 'looks' | 'sound' | 'control' | 'garden';

export const CATEGORY: Record<Category, { emoji: string; color: string; label: TranslationKey }> = {
  move: { emoji: '🏃', color: '#2E86DE', label: 'code.cat.move' },
  looks: { emoji: '🎭', color: '#7B5CFF', label: 'code.cat.looks' },
  sound: { emoji: '🎵', color: '#E84393', label: 'code.cat.sound' },
  control: { emoji: '🔁', color: '#FF9F43', label: 'code.cat.control' },
  garden: { emoji: '🌱', color: '#1DA87A', label: 'code.cat.garden' },
};

export const EVENT_INFO: Record<CodeEvent, { emoji: string; label: TranslationKey; color: string }> = {
  start: { emoji: '🚩', label: 'code.event.start', color: '#F5B700' },
  tap: { emoji: '👆', label: 'code.event.tap', color: '#F5B700' },
};

export const DIR_EMOJI: Record<Dir, string> = {
  right: '➡️',
  left: '⬅️',
  up: '⬆️',
  down: '⬇️',
};

export const COND_INFO: Record<Cond, { emoji: string; label: TranslationKey }> = {
  flower: { emoji: '🌱', label: 'code.cond.flower' },
  apple: { emoji: '🍎', label: 'code.cond.apple' },
  wallRight: { emoji: '🪨➡️', label: 'code.cond.wallRight' },
  wallLeft: { emoji: '⬅️🪨', label: 'code.cond.wallLeft' },
  wallUp: { emoji: '🪨⬆️', label: 'code.cond.wallUp' },
  wallDown: { emoji: '🪨⬇️', label: 'code.cond.wallDown' },
};
export const CONDS = Object.keys(COND_INFO) as Cond[];

export const NOTE_INSTRUMENTS: { id: NoteInstrument; emoji: string }[] = [
  { id: 'piano', emoji: '🎹' },
  { id: 'xylophone', emoji: '🪄' },
  { id: 'drum', emoji: '🥁' },
  { id: 'bell', emoji: '🔔' },
  { id: 'flute', emoji: '🎐' },
  { id: 'bass', emoji: '🎸' },
];

/** Colors the creature can change into. */
export const CODE_COLORS = ['#FF6B6B', '#FFC93C', '#3DDC97', '#4CC9F0', '#7B5CFF', '#FF8FC7'];

export const STEP_CHOICES = [1, 2, 3, 4, 5];
export const WAIT_CHOICES = [1, 2, 3];
export const REPEAT_CHOICES = [2, 3, 4, 5, 6, 8, 10];

/** One entry in the block drawer. Each move direction is its own entry, so children never have to pick a direction. */
export type PaletteEntry = {
  key: string;
  kind: BlockKind;
  category: Category;
  make: () => Block;
};

const entry = (key: string, kind: BlockKind, category: Category, make: () => Block): PaletteEntry => ({ key, kind, category, make });

export const PALETTE: PaletteEntry[] = [
  entry('move-right', 'move', 'move', () => ({
    id: newId(),
    kind: 'move',
    dir: 'right',
    n: 1,
  })),
  entry('move-left', 'move', 'move', () => ({
    id: newId(),
    kind: 'move',
    dir: 'left',
    n: 1,
  })),
  entry('move-up', 'move', 'move', () => ({
    id: newId(),
    kind: 'move',
    dir: 'up',
    n: 1,
  })),
  entry('move-down', 'move', 'move', () => ({
    id: newId(),
    kind: 'move',
    dir: 'down',
    n: 1,
  })),
  entry('say', 'say', 'looks', () => ({ id: newId(), kind: 'say', text: '' })),
  entry('jump', 'jump', 'looks', () => ({ id: newId(), kind: 'jump' })),
  entry('dance', 'dance', 'looks', () => ({ id: newId(), kind: 'dance' })),
  entry('spin', 'spin', 'looks', () => ({ id: newId(), kind: 'spin' })),
  entry('grow', 'grow', 'looks', () => ({ id: newId(), kind: 'grow' })),
  entry('shrink', 'shrink', 'looks', () => ({ id: newId(), kind: 'shrink' })),
  entry('color', 'color', 'looks', () => ({
    id: newId(),
    kind: 'color',
    color: CODE_COLORS[0],
  })),
  entry('note', 'note', 'sound', () => ({
    id: newId(),
    kind: 'note',
    instrument: 'piano',
    pitch: 4,
  })),
  entry('repeat', 'repeat', 'control', () => ({
    id: newId(),
    kind: 'repeat',
    n: 3,
    body: [],
  })),
  entry('if', 'if', 'control', () => ({
    id: newId(),
    kind: 'if',
    cond: 'flower',
    body: [],
  })),
  entry('wait', 'wait', 'control', () => ({ id: newId(), kind: 'wait', n: 1 })),
  entry('water', 'water', 'garden', () => ({ id: newId(), kind: 'water' })),
];

export const KIND_CATEGORY: Record<BlockKind, Category> = Object.fromEntries(PALETTE.map((e) => [e.kind, e.category])) as Record<BlockKind, Category>;

export const KIND_EMOJI: Record<Exclude<BlockKind, 'move'>, string> = {
  say: '💬',
  jump: '🦘',
  dance: '💃',
  spin: '🌀',
  grow: '🔼',
  shrink: '🔽',
  color: '🎨',
  note: '🎵',
  repeat: '🔁',
  if: '❓',
  wait: '⏱️',
  water: '💧',
};

export const KIND_LABEL: Record<BlockKind, TranslationKey> = {
  move: 'code.block.move',
  say: 'code.block.say',
  jump: 'code.block.jump',
  dance: 'code.block.dance',
  spin: 'code.block.spin',
  grow: 'code.block.grow',
  shrink: 'code.block.shrink',
  color: 'code.block.color',
  note: 'code.block.note',
  repeat: 'code.block.repeat',
  if: 'code.block.if',
  wait: 'code.block.wait',
  water: 'code.block.water',
};

export const DIR_LABEL: Record<Dir, TranslationKey> = {
  right: 'code.dir.right',
  left: 'code.dir.left',
  up: 'code.dir.up',
  down: 'code.dir.down',
};

export function blockEmoji(b: Block): string {
  return b.kind === 'move' ? DIR_EMOJI[b.dir] : KIND_EMOJI[b.kind];
}

export function blockColor(b: Block): string {
  return CATEGORY[KIND_CATEGORY[b.kind]].color;
}

const next = <T>(list: readonly T[], value: T): T => list[(list.indexOf(value) + 1) % list.length];

/**
 * The block after one tap on its little value chip: steps 1→2→…, the next color, the next note…
 * Kids change values by tapping, never by typing (except what the creature says).
 */
export function cycleValue(b: Block, allowForever: boolean): Block {
  switch (b.kind) {
    case 'move':
      return { ...b, n: next(STEP_CHOICES, b.n) };
    case 'wait':
      return { ...b, n: next(WAIT_CHOICES, b.n) };
    case 'repeat':
      return {
        ...b,
        n: next(allowForever ? [...REPEAT_CHOICES, FOREVER] : REPEAT_CHOICES, b.n),
      };
    case 'color':
      return { ...b, color: next(CODE_COLORS, b.color) };
    case 'note':
      return { ...b, pitch: (b.pitch + 1) % 10 };
    case 'if':
      return { ...b, cond: next(CONDS, b.cond) };
    default:
      return b;
  }
}

/** A second chip, for blocks with two values (the note's instrument). */
export function cycleSecond(b: Block): Block {
  if (b.kind === 'note')
    return {
      ...b,
      instrument: next(
        NOTE_INSTRUMENTS.map((i) => i.id),
        b.instrument,
      ),
    };
  return b;
}

export const SAY_PRESETS: TranslationKey[] = ['code.say.hello', 'code.say.yay', 'code.say.coder', 'code.say.play', 'code.say.apple', 'code.say.bye'];
