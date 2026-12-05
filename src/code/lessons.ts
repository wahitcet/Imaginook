import type { TranslationKey } from '@/i18n';
import { cellKey, countBlocks, type Cell, type Item, type Script, type World } from './types';

export type Chapter = 'sequence' | 'loop' | 'if' | 'events';
export const CHAPTERS: {
  id: Chapter;
  emoji: string;
  color: string;
  title: TranslationKey;
  intro: TranslationKey;
}[] = [
  {
    id: 'sequence',
    emoji: '👣',
    color: '#2E86DE',
    title: 'code.ch.sequence',
    intro: 'code.ch.sequenceIntro',
  },
  {
    id: 'loop',
    emoji: '🔁',
    color: '#FF9F43',
    title: 'code.ch.loop',
    intro: 'code.ch.loopIntro',
  },
  {
    id: 'if',
    emoji: '❓',
    color: '#1DA87A',
    title: 'code.ch.if',
    intro: 'code.ch.ifIntro',
  },
  {
    id: 'events',
    emoji: '👆',
    color: '#E8A400',
    title: 'code.ch.events',
    intro: 'code.ch.eventsIntro',
  },
];

export type Lesson = {
  id: string;
  chapter: Chapter;
  world: World;
  /** Palette entry keys offered in this lesson. */
  palette: string[];
  /** At most this many blocks, so the lesson's idea (a loop, an if) is really needed. */
  maxBlocks?: number;
  /** Show a "when tapped" script too. */
  events?: boolean;
  /** For event lessons: block kinds that must have run under an event, like "tap:say". */
  needs?: string[];
  goal: TranslationKey;
  hint: TranslationKey;
};

const MOVES = ['move-right', 'move-left', 'move-up', 'move-down'];

function world(cols: number, rows: number, start: Cell, items: [Item, number, number][]): World {
  const map: Record<string, Item> = {};
  for (const [item, x, y] of items) map[cellKey(x, y)] = item;
  return { cols, rows, start, items: map };
}

export const LESSONS: Lesson[] = [
  // ---- Sequence: one step after another ----
  {
    id: 'seq1',
    chapter: 'sequence',
    world: world(6, 5, [1, 2], [['star', 4, 2]]),
    palette: MOVES,
    goal: 'code.l.seq1.goal',
    hint: 'code.l.seq1.hint',
  },
  {
    id: 'seq2',
    chapter: 'sequence',
    world: world(
      6,
      5,
      [0, 0],
      [
        ['apple', 3, 0],
        ['star', 3, 3],
      ],
    ),
    palette: MOVES,
    goal: 'code.l.seq2.goal',
    hint: 'code.l.seq2.hint',
  },
  {
    id: 'seq3',
    chapter: 'sequence',
    world: world(
      6,
      5,
      [0, 2],
      [
        ['rock', 2, 1],
        ['rock', 2, 2],
        ['rock', 2, 3],
        ['star', 5, 2],
      ],
    ),
    palette: MOVES,
    goal: 'code.l.seq3.goal',
    hint: 'code.l.seq3.hint',
  },
  {
    id: 'seq4',
    chapter: 'sequence',
    world: world(
      6,
      5,
      [0, 0],
      [
        ['apple', 1, 1],
        ['apple', 2, 2],
        ['apple', 3, 3],
        ['apple', 4, 4],
        ['star', 5, 4],
      ],
    ),
    palette: MOVES,
    goal: 'code.l.seq4.goal',
    hint: 'code.l.seq4.hint',
  },
  // ---- Loops: do it again ----
  {
    id: 'loop1',
    chapter: 'loop',
    world: world(
      7,
      5,
      [0, 2],
      [
        ['apple', 1, 2],
        ['apple', 2, 2],
        ['apple', 3, 2],
        ['apple', 4, 2],
        ['apple', 5, 2],
        ['star', 6, 2],
      ],
    ),
    palette: [...MOVES, 'repeat'],
    maxBlocks: 2,
    goal: 'code.l.loop1.goal',
    hint: 'code.l.loop1.hint',
  },
  {
    id: 'loop2',
    chapter: 'loop',
    world: world(
      6,
      5,
      [0, 0],
      [
        ['apple', 1, 1],
        ['apple', 2, 2],
        ['apple', 3, 3],
        ['apple', 4, 4],
        ['star', 5, 4],
      ],
    ),
    palette: [...MOVES, 'repeat'],
    maxBlocks: 4,
    goal: 'code.l.loop2.goal',
    hint: 'code.l.loop2.hint',
  },
  {
    id: 'loop3',
    chapter: 'loop',
    world: world(
      7,
      5,
      [0, 3],
      [
        ['rock', 1, 3],
        ['rock', 4, 3],
        ['apple', 1, 2],
        ['apple', 4, 2],
        ['star', 6, 3],
      ],
    ),
    palette: [...MOVES, 'repeat'],
    maxBlocks: 6,
    goal: 'code.l.loop3.goal',
    hint: 'code.l.loop3.hint',
  },
  // ---- If: look first, then decide ----
  {
    id: 'if1',
    chapter: 'if',
    world: world(
      6,
      5,
      [0, 2],
      [
        ['flower', 2, 2],
        ['flower', 4, 2],
        ['star', 5, 2],
      ],
    ),
    palette: [...MOVES, 'water'],
    goal: 'code.l.if1.goal',
    hint: 'code.l.if1.hint',
  },
  {
    id: 'if2',
    chapter: 'if',
    world: world(
      7,
      5,
      [0, 2],
      [
        ['flower', 2, 2],
        ['flower', 3, 2],
        ['flower', 5, 2],
        ['star', 6, 2],
      ],
    ),
    palette: [...MOVES, 'water', 'repeat', 'if'],
    maxBlocks: 4,
    goal: 'code.l.if2.goal',
    hint: 'code.l.if2.hint',
  },
  {
    id: 'if3',
    chapter: 'if',
    world: world(
      6,
      5,
      [0, 0],
      [
        ['flower', 1, 0],
        ['flower', 2, 2],
        ['flower', 3, 2],
        ['star', 4, 4],
      ],
    ),
    palette: [...MOVES, 'water', 'repeat', 'if'],
    maxBlocks: 7,
    goal: 'code.l.if3.goal',
    hint: 'code.l.if3.hint',
  },
  {
    id: 'if4',
    chapter: 'if',
    world: world(
      7,
      5,
      [0, 0],
      [
        ['rock', 3, 0],
        ['rock', 5, 1],
        ['star', 6, 2],
      ],
    ),
    palette: [...MOVES, 'repeat', 'if'],
    maxBlocks: 4,
    goal: 'code.l.if4.goal',
    hint: 'code.l.if4.hint',
  },
  // ---- Events: when something happens ----
  {
    id: 'ev1',
    chapter: 'events',
    world: world(5, 3, [2, 1], []),
    palette: ['say', 'jump', 'dance', 'spin'],
    events: true,
    needs: ['tap:say'],
    goal: 'code.l.ev1.goal',
    hint: 'code.l.ev1.hint',
  },
  {
    id: 'ev2',
    chapter: 'events',
    world: world(5, 3, [2, 1], []),
    palette: ['say', 'jump', 'dance', 'spin', 'grow', 'shrink', 'color'],
    events: true,
    needs: ['start:dance', 'tap:jump'],
    goal: 'code.l.ev2.goal',
    hint: 'code.l.ev2.hint',
  },
  {
    id: 'ev3',
    chapter: 'events',
    world: world(5, 3, [2, 1], []),
    palette: ['note', 'repeat', 'jump', 'dance', 'say'],
    events: true,
    needs: ['tap:repeat', 'tap:note'],
    goal: 'code.l.ev3.goal',
    hint: 'code.l.ev3.hint',
  },
];

export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
export const nextLesson = (id: string) => LESSONS[LESSONS.findIndex((l) => l.id === id) + 1];

export function blocksUsed(scripts: Script[]): number {
  return scripts.reduce((n, s) => n + countBlocks(s.blocks), 0);
}

/** Whether the garden goal is met: every apple eaten, every flower watered, and the star reached. */
export function gardenDone(lesson: Lesson, x: number, y: number, items: Record<string, Item>, watered: Set<string>): boolean {
  const star = Object.entries(lesson.world.items).find(([, item]) => item === 'star');
  if (star && star[0] !== cellKey(x, y)) return false;
  return Object.entries(items).every(([key, item]) => item !== 'apple' && (item !== 'flower' || watered.has(key)));
}
