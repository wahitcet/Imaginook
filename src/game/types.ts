import { newId, type CreatureLook } from '@/creatures/types';
import type { SceneId } from '@/stories/types';

/** The game world is always this many units, whatever the screen size. Same shape as a story page (4:3). */
export const STAGE_W = 480;
export const STAGE_H = 360;
/** A sprite at size 100 is about this wide. */
export const SPRITE_BASE = 64;

export type Key = 'up' | 'down' | 'left' | 'right' | 'a';
export const KEYS: Key[] = ['up', 'down', 'left', 'right', 'a'];

/** Messages have pictures instead of names, so nobody has to type. */
export const MESSAGES = ['⭐', '🔔', '🍎', '🎉', '🏁', '💥'] as const;
export type Msg = (typeof MESSAGES)[number];

export type Dir4 = 'right' | 'left' | 'up' | 'down';

export type Variable = { id: string; name: string; emoji: string };

/** Where "go to" and "glide to" can go: a fixed spot, the finger, or another sprite (its id). */
export type Place = 'random' | 'center' | 'top' | 'finger' | string;
/** What "touching" can test: the stage edge, the finger, or another sprite (its id). */
export type Target = 'edge' | 'finger' | string;

export type Cond = { k: 'touch'; target: Target } | { k: 'key'; key: Key } | { k: 'var'; varId: string; op: '>' | '<' | '='; n: number } | { k: 'chance' };

export type Hat =
  | { e: 'flag' }
  | { e: 'tap' }
  | { e: 'key'; key: Key }
  | { e: 'msg'; msg: Msg }
  | { e: 'touch'; target: Target }
  | { e: 'backdrop'; backdropId: string }
  | { e: 'clone' };

export type Anim = 'jump' | 'spin' | 'dance' | 'wiggle' | 'flip';
export type Fx = 'boing' | 'laser' | 'cat' | 'frog';
export type NoteInstrument = 'piano' | 'xylophone' | 'drum' | 'bell' | 'flute' | 'bass';

type B<K extends string, P = object> = { id: string; kind: K } & P;

export type GBlock =
  | B<'move', { n: number }>
  | B<'walk', { dir: Dir4; n: number }>
  | B<'turn', { side: 'right' | 'left'; deg: number }>
  | B<'point', { to: Dir4 | 'finger' | string }>
  | B<'goto', { place: Place }>
  | B<'glide', { place: Place; secs: number }>
  | B<'bounce'>
  | B<'say', { text: string; varId?: string; secs: number }>
  | B<'think', { text: string; secs: number }>
  | B<'show'>
  | B<'hide'>
  | B<'size', { by: number }>
  | B<'sizeReset'>
  | B<'color', { color: string }>
  | B<'anim', { anim: Anim }>
  | B<'backdrop', { to: string }>
  | B<'front'>
  | B<'note', { instrument: NoteInstrument; pitch: number }>
  | B<'fx', { fx: Fx }>
  | B<'wait', { secs: number }>
  | B<'repeat', { n: number; body: GBlock[] }>
  | B<'forever', { body: GBlock[] }>
  | B<'if', { cond: Cond; body: GBlock[] }>
  | B<'ifelse', { cond: Cond; body: GBlock[]; else: GBlock[] }>
  | B<'waitUntil', { cond: Cond }>
  | B<'repeatUntil', { cond: Cond; body: GBlock[] }>
  | B<'broadcast', { msg: Msg }>
  | B<'stop', { banner: 'win' | 'lose' | 'none' }>
  | B<'clone'>
  | B<'deleteClone'>
  | B<'setVar', { varId: string; n: number }>
  | B<'changeVar', { varId: string; n: number }>
  /** Sets a variable to a whole number from 1 to n, like rolling a die. */
  | B<'randomVar', { varId: string; n: number }>;

export type GKind = GBlock['kind'];
export type Branch = 'body' | 'else';
export type CBlock = Extract<GBlock, { body: GBlock[] }>;
export const hasBody = (b: GBlock): b is CBlock => 'body' in b;
export const hasElse = (b: GBlock): b is Extract<GBlock, { else: GBlock[] }> => 'else' in b;

export type GScript = { id: string; hat: Hat; blocks: GBlock[] };

export type SpriteLook =
  /** A creature from the lab (by id), or a copy of its look (from a story page, where the hero is copied). */
  { kind: 'creature'; creatureId: string; look?: CreatureLook } | { kind: 'emoji'; emoji: string } | { kind: 'photo'; uri: string; aspect: number };

export type Sprite = {
  id: string;
  name: string;
  look: SpriteLook;
  /** Where it starts, in stage units (center of the sprite). */
  x: number;
  y: number;
  size: number;
  hidden?: boolean;
  scripts: GScript[];
};

/** Omit that keeps working on each member of a union. */
export type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export type Backdrop =
  | { id: string; kind: 'color'; color: string }
  | { id: string; kind: 'scene'; scene: SceneId }
  /** A page from one of the child's stories. */
  | { id: string; kind: 'page'; storyId: string; pageId: string };

export type GameProject = {
  id: string;
  title: string;
  backdrops: Backdrop[];
  /** Scripts that belong to the stage itself, not a sprite. */
  stageScripts: GScript[];
  sprites: Sprite[];
  variables: Variable[];
  createdAt: number;
  updatedAt: number;
};

/** Every block id and script id inside, fresh, for copies. */
export function cloneBlock(b: GBlock): GBlock {
  const c = { ...b, id: newId() } as GBlock;
  if (hasBody(c)) (c as CBlock).body = c.body.map(cloneBlock);
  if (hasElse(c)) c.else = c.else.map(cloneBlock);
  return c;
}

export function walkBlocks(blocks: GBlock[], fn: (b: GBlock) => void) {
  for (const b of blocks) {
    fn(b);
    if (hasBody(b)) walkBlocks(b.body, fn);
    if (hasElse(b)) walkBlocks(b.else, fn);
  }
}

export function allScripts(p: GameProject): GScript[] {
  return [...p.stageScripts, ...p.sprites.flatMap((s) => s.scripts)];
}

/** Whether the game needs the on-screen arrow pad. */
export function usesKeys(p: GameProject): boolean {
  let found = false;
  for (const script of allScripts(p)) {
    if (script.hat.e === 'key') found = true;
    walkBlocks(script.blocks, (b) => {
      if ('cond' in b && b.cond.k === 'key') found = true;
    });
  }
  return found;
}

export function countGameBlocks(p: GameProject): number {
  let n = 0;
  for (const script of allScripts(p)) walkBlocks(script.blocks, () => n++);
  return n;
}

export function blankGame(title: string, heroId: string | null): GameProject {
  const now = Date.now();
  const sprites: Sprite[] = heroId
    ? [{ id: newId(), name: '', look: { kind: 'creature', creatureId: heroId }, x: STAGE_W / 2, y: STAGE_H / 2 + 40, size: 100, scripts: [] }]
    : [];
  return {
    id: newId(),
    title,
    backdrops: [{ id: newId(), kind: 'scene', scene: 'meadow' }],
    stageScripts: [],
    sprites,
    variables: [],
    createdAt: now,
    updatedAt: now,
  };
}
