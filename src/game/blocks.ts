import { newId } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { MESSAGES, type Cond, type GBlock, type GKind, type Hat, type Key } from './types';

export type GCategory = 'events' | 'motion' | 'looks' | 'sound' | 'control' | 'vars';

export const G_CATEGORY: Record<GCategory, { emoji: string; color: string; label: TranslationKey }> = {
  events: { emoji: '🚩', color: '#E8A400', label: 'game.cat.events' },
  motion: { emoji: '🏃', color: '#2E86DE', label: 'game.cat.motion' },
  looks: { emoji: '🎭', color: '#7B5CFF', label: 'game.cat.looks' },
  sound: { emoji: '🎵', color: '#D63384', label: 'game.cat.sound' },
  control: { emoji: '🔁', color: '#F08C00', label: 'game.cat.control' },
  vars: { emoji: '🔢', color: '#E8590C', label: 'game.cat.vars' },
};

export const KIND_CAT: Record<GKind, GCategory> = {
  move: 'motion',
  walk: 'motion',
  turn: 'motion',
  point: 'motion',
  goto: 'motion',
  glide: 'motion',
  bounce: 'motion',
  say: 'looks',
  think: 'looks',
  show: 'looks',
  hide: 'looks',
  size: 'looks',
  sizeReset: 'looks',
  color: 'looks',
  anim: 'looks',
  backdrop: 'looks',
  front: 'looks',
  note: 'sound',
  fx: 'sound',
  wait: 'control',
  repeat: 'control',
  forever: 'control',
  if: 'control',
  ifelse: 'control',
  waitUntil: 'control',
  repeatUntil: 'control',
  broadcast: 'control',
  stop: 'control',
  clone: 'control',
  deleteClone: 'control',
  setVar: 'vars',
  changeVar: 'vars',
  randomVar: 'vars',
};

export const KIND_EMOJI: Record<GKind, string> = {
  move: '👣',
  walk: '🚶',
  turn: '↪️',
  point: '🧭',
  goto: '✨',
  glide: '🪁',
  bounce: '🏓',
  say: '💬',
  think: '💭',
  show: '👀',
  hide: '🫥',
  size: '📏',
  sizeReset: '📐',
  color: '🎨',
  anim: '🤸',
  backdrop: '🖼️',
  front: '⏫',
  note: '🎵',
  fx: '🔊',
  wait: '⏱️',
  repeat: '🔁',
  forever: '♾️',
  if: '❓',
  ifelse: '🔀',
  waitUntil: '⏳',
  repeatUntil: '🔂',
  broadcast: '📣',
  stop: '🏁',
  clone: '👯',
  deleteClone: '💨',
  setVar: '🔢',
  changeVar: '➕',
  randomVar: '🎲',
};

export const HAT_EMOJI: Record<Hat['e'], string> = {
  flag: '🚩',
  tap: '👆',
  key: '🎮',
  msg: '📬',
  touch: '🤝',
  backdrop: '🖼️',
  clone: '👯',
};

/** Ordered list of the values a block shows as tappable chips. "body"/"else" are drawn as slots, not chips. */
export const KIND_FIELDS: Record<GKind, string[]> = {
  move: ['n'],
  walk: ['dir', 'n'],
  turn: ['side', 'deg'],
  point: ['to'],
  goto: ['place'],
  glide: ['place', 'secs'],
  bounce: [],
  say: ['text', 'secs'],
  think: ['text', 'secs'],
  show: [],
  hide: [],
  size: ['by'],
  sizeReset: [],
  color: ['color'],
  anim: ['anim'],
  backdrop: ['to'],
  front: [],
  note: ['instrument', 'pitch'],
  fx: ['fx'],
  wait: ['secs'],
  repeat: ['n'],
  forever: [],
  if: ['cond'],
  ifelse: ['cond'],
  waitUntil: ['cond'],
  repeatUntil: ['cond'],
  broadcast: ['msg'],
  stop: ['banner'],
  clone: [],
  deleteClone: [],
  setVar: ['varId', 'n'],
  changeVar: ['varId', 'n'],
  randomVar: ['varId', 'n'],
};

export const HAT_FIELDS: Record<Hat['e'], string[]> = {
  flag: [],
  tap: [],
  key: ['key'],
  msg: ['msg'],
  touch: ['target'],
  backdrop: ['backdropId'],
  clone: [],
};

/** Number choices offered for each number field. */
export const NUMBER_CHOICES: Record<string, number[]> = {
  'move.n': [2, 5, 10, 20, 30, 50, 100],
  'walk.n': [2, 5, 10, 20, 30, 50, 100],
  'turn.deg': [10, 15, 30, 45, 90, 180],
  'glide.secs': [0.5, 1, 2, 3, 5],
  'say.secs': [0, 1, 2, 3, 5],
  'think.secs': [0, 1, 2, 3, 5],
  'size.by': [-50, -20, -10, 10, 20, 50],
  'note.pitch': [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  'wait.secs': [0.1, 0.5, 1, 2, 3, 5, 10],
  'repeat.n': [2, 3, 4, 5, 10, 20, 50],
  'setVar.n': [0, 1, 3, 5, 10, 30, 60, 100],
  'changeVar.n': [-10, -5, -1, 1, 2, 5, 10],
  'randomVar.n': [2, 3, 4, 5, 6, 10, 20, 100],
  'var.n': [0, 1, 2, 3, 5, 10, 20, 50],
};

export type PaletteItem = { key: string; category: GCategory; make: () => GBlock } | { key: string; category: 'events'; hat: () => Hat };

const b =
  <T extends GBlock>(make: () => Omit<T, 'id'>) =>
  () =>
    ({ id: newId(), ...make() }) as GBlock;

export const G_PALETTE: PaletteItem[] = [
  { key: 'hat-flag', category: 'events', hat: () => ({ e: 'flag' }) },
  { key: 'hat-tap', category: 'events', hat: () => ({ e: 'tap' }) },
  { key: 'hat-key', category: 'events', hat: () => ({ e: 'key', key: 'right' }) },
  { key: 'hat-touch', category: 'events', hat: () => ({ e: 'touch', target: 'edge' }) },
  { key: 'hat-msg', category: 'events', hat: () => ({ e: 'msg', msg: MESSAGES[0] }) },
  { key: 'hat-backdrop', category: 'events', hat: () => ({ e: 'backdrop', backdropId: '' }) },
  { key: 'hat-clone', category: 'events', hat: () => ({ e: 'clone' }) },
  { key: 'walk', category: 'motion', make: b(() => ({ kind: 'walk', dir: 'right', n: 10 })) },
  { key: 'move', category: 'motion', make: b(() => ({ kind: 'move', n: 10 })) },
  { key: 'turn', category: 'motion', make: b(() => ({ kind: 'turn', side: 'right', deg: 15 })) },
  { key: 'point', category: 'motion', make: b(() => ({ kind: 'point', to: 'right' })) },
  { key: 'goto', category: 'motion', make: b(() => ({ kind: 'goto', place: 'random' })) },
  { key: 'glide', category: 'motion', make: b(() => ({ kind: 'glide', place: 'random', secs: 1 })) },
  { key: 'bounce', category: 'motion', make: b(() => ({ kind: 'bounce' })) },
  { key: 'say', category: 'looks', make: b(() => ({ kind: 'say', text: '', secs: 2 })) },
  { key: 'think', category: 'looks', make: b(() => ({ kind: 'think', text: '', secs: 2 })) },
  { key: 'anim', category: 'looks', make: b(() => ({ kind: 'anim', anim: 'jump' })) },
  { key: 'anim-flip', category: 'looks', make: b(() => ({ kind: 'anim', anim: 'flip' })) },
  { key: 'show', category: 'looks', make: b(() => ({ kind: 'show' })) },
  { key: 'hide', category: 'looks', make: b(() => ({ kind: 'hide' })) },
  { key: 'size', category: 'looks', make: b(() => ({ kind: 'size', by: 20 })) },
  { key: 'sizeReset', category: 'looks', make: b(() => ({ kind: 'sizeReset' })) },
  { key: 'color', category: 'looks', make: b(() => ({ kind: 'color', color: '#FF6B6B' })) },
  { key: 'front', category: 'looks', make: b(() => ({ kind: 'front' })) },
  { key: 'backdrop', category: 'looks', make: b(() => ({ kind: 'backdrop', to: 'next' })) },
  { key: 'note', category: 'sound', make: b(() => ({ kind: 'note', instrument: 'piano', pitch: 5 })) },
  { key: 'fx', category: 'sound', make: b(() => ({ kind: 'fx', fx: 'boing' })) },
  { key: 'wait', category: 'control', make: b(() => ({ kind: 'wait', secs: 1 })) },
  { key: 'repeat', category: 'control', make: b(() => ({ kind: 'repeat', n: 10, body: [] })) },
  { key: 'forever', category: 'control', make: b(() => ({ kind: 'forever', body: [] })) },
  { key: 'if', category: 'control', make: b(() => ({ kind: 'if', cond: { k: 'touch', target: 'edge' }, body: [] })) },
  { key: 'ifelse', category: 'control', make: b(() => ({ kind: 'ifelse', cond: { k: 'touch', target: 'edge' }, body: [], else: [] })) },
  { key: 'waitUntil', category: 'control', make: b(() => ({ kind: 'waitUntil', cond: { k: 'touch', target: 'finger' } })) },
  { key: 'repeatUntil', category: 'control', make: b(() => ({ kind: 'repeatUntil', cond: { k: 'touch', target: 'edge' }, body: [] })) },
  { key: 'broadcast', category: 'control', make: b(() => ({ kind: 'broadcast', msg: MESSAGES[0] })) },
  { key: 'clone', category: 'control', make: b(() => ({ kind: 'clone' })) },
  { key: 'deleteClone', category: 'control', make: b(() => ({ kind: 'deleteClone' })) },
  { key: 'stop', category: 'control', make: b(() => ({ kind: 'stop', banner: 'win' })) },
  { key: 'setVar', category: 'vars', make: b(() => ({ kind: 'setVar', varId: '', n: 0 })) },
  { key: 'changeVar', category: 'vars', make: b(() => ({ kind: 'changeVar', varId: '', n: 1 })) },
  { key: 'randomVar', category: 'vars', make: b(() => ({ kind: 'randomVar', varId: '', n: 6 })) },
];

/** What the stage (not a sprite) may use: no moving or looking like something. */
export const STAGE_ALLOWED = new Set([
  'hat-flag',
  'hat-key',
  'hat-msg',
  'hat-backdrop',
  'backdrop',
  'note',
  'fx',
  'wait',
  'repeat',
  'forever',
  'if',
  'ifelse',
  'waitUntil',
  'repeatUntil',
  'broadcast',
  'stop',
  'setVar',
  'changeVar',
  'randomVar',
]);

export const KEY_EMOJI: Record<Key, string> = { up: '⬆️', down: '⬇️', left: '⬅️', right: '➡️', a: '🅰️' };
export const DIR_EMOJI = { right: '➡️', left: '⬅️', up: '⬆️', down: '⬇️' } as const;
export const ANIM_EMOJI = { jump: '🦘', spin: '🌀', dance: '💃', wiggle: '🐛', flip: '🤸' } as const;
export const FX_EMOJI = { boing: '🪀', laser: '👾', cat: '🐱', frog: '🐸' } as const;
export const INSTRUMENT_EMOJI = { piano: '🎹', xylophone: '🪄', drum: '🥁', bell: '🔔', flute: '🎐', bass: '🎸' } as const;
export const BANNER_EMOJI = { win: '🏆', lose: '💔', none: '⏹️' } as const;
export const GAME_COLORS = ['#FF6B6B', '#FF9F43', '#FFC93C', '#3DDC97', '#4CC9F0', '#2E86DE', '#7B5CFF', '#FF8FC7', '#2B2D42', '#FFFFFF'];
export const VAR_EMOJIS = ['⭐', '❤️', '⏱️', '🪙', '🍎', '🏆', '🔢', '💎'];

export const defaultCond = (): Cond => ({ k: 'touch', target: 'edge' });
