import { newId } from '@/creatures/types';

/** Directions are fixed to the screen (right is always right), which is easiest for 7-10 year olds. */
export type Dir = 'right' | 'left' | 'up' | 'down';
export const DIRS: Dir[] = ['right', 'left', 'up', 'down'];
export const DIR_STEP: Record<Dir, [number, number]> = {
  right: [1, 0],
  left: [-1, 0],
  up: [0, -1],
  down: [0, 1],
};

/** What an "if" block can look at. */
export type Cond = 'flower' | 'apple' | 'wallRight' | 'wallLeft' | 'wallUp' | 'wallDown';

export type Block =
  | { id: string; kind: 'move'; dir: Dir; n: number }
  | { id: string; kind: 'say'; text: string }
  | { id: string; kind: 'jump' }
  | { id: string; kind: 'dance' }
  | { id: string; kind: 'spin' }
  | { id: string; kind: 'grow' }
  | { id: string; kind: 'shrink' }
  | { id: string; kind: 'color'; color: string }
  | { id: string; kind: 'note'; instrument: NoteInstrument; pitch: number }
  | { id: string; kind: 'wait'; n: number }
  | { id: string; kind: 'water' }
  | { id: string; kind: 'repeat'; n: number; body: Block[] }
  | { id: string; kind: 'if'; cond: Cond; body: Block[] };

export type BlockKind = Block['kind'];
export type ContainerBlock = Extract<Block, { body: Block[] }>;
export const isContainer = (b: Block): b is ContainerBlock => b.kind === 'repeat' || b.kind === 'if';

export type NoteInstrument = 'piano' | 'xylophone' | 'drum' | 'bell' | 'flute' | 'bass';

/** When a script starts. */
export type CodeEvent = 'start' | 'tap';
export type Script = { id: string; event: CodeEvent; blocks: Block[] };

/** Things that sit on the stage's squares. */
export type Item = 'rock' | 'apple' | 'flower' | 'star';
export const ITEM_EMOJI: Record<Item, string> = {
  rock: '🪨',
  apple: '🍎',
  flower: '🌱',
  star: '⭐',
};
export const WATERED_EMOJI = '🌸';

export type Cell = [number, number];
export type World = {
  cols: number;
  rows: number;
  start: Cell;
  /** "x,y" -> item */
  items: Record<string, Item>;
};
export const cellKey = (x: number, y: number) => `${x},${y}`;

/** A free-play project, kept on the "My Code" shelf. */
export type CodeProject = {
  id: string;
  title: string;
  world: World;
  scripts: Script[];
  createdAt: number;
  updatedAt: number;
};

/** "repeat forever" is stored as 0. */
export const FOREVER = 0;

export function countBlocks(blocks: Block[]): number {
  return blocks.reduce((n, b) => n + 1 + (isContainer(b) ? countBlocks(b.body) : 0), 0);
}

/** A fresh copy with new ids, e.g. for lesson starter code. */
export function cloneBlocks(blocks: Block[]): Block[] {
  return blocks.map((b) => (isContainer(b) ? { ...b, id: newId(), body: cloneBlocks(b.body) } : { ...b, id: newId() }));
}

export function emptyScripts(withTap: boolean): Script[] {
  const scripts: Script[] = [{ id: newId(), event: 'start', blocks: [] }];
  if (withTap) scripts.push({ id: newId(), event: 'tap', blocks: [] });
  return scripts;
}

export function newProject(title: string): CodeProject {
  const now = Date.now();
  return {
    id: newId(),
    title,
    world: {
      cols: 7,
      rows: 7,
      start: [1, 3],
      items: {
        [cellKey(5, 3)]: 'star',
        [cellKey(3, 1)]: 'apple',
        [cellKey(3, 5)]: 'flower',
      },
    },
    scripts: emptyScripts(true),
    createdAt: now,
    updatedAt: now,
  };
}
