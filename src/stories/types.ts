import type { CreatureLook } from '@/creatures/types';
import { newId } from '@/creatures/types';

/** Pages are drawn in this fixed space and scaled to the screen, so drawings look the same on any phone. */
export const CANVAS_W = 300;
export const CANVAS_H = 225;

export const MAX_PAGES = 12;
export const MAX_RECORDING_MS = 2 * 60 * 1000;

export type Point = { x: number; y: number };

export type Stroke = {
  d: string;
  color: string;
  width: number;
  /** Eraser strokes are painted in the page's background color, whatever it is changed to later. */
  erase?: boolean;
  /** Paint-bucket color inside a closed outline: `d` is the outline's closed path, filled instead of traced. */
  fill?: boolean;
  /** Set on an outline once it is filled, so moving or deleting it takes its fill along. */
  id?: string;
  /** For a fill: the id of the outline it belongs to. */
  of?: string;
};

export type StickerContent =
  | { kind: 'creature'; look: CreatureLook }
  | { kind: 'emoji'; emoji: string }
  /** A photo from the gallery or camera; `aspect` is width / height. */
  | { kind: 'photo'; uri: string; aspect: number }
  /** A speech bubble with the child's words in it; `flip` puts the tail on the other side. */
  | { kind: 'bubble'; text: string; flip?: boolean }
  | { kind: 'shape'; shape: ShapeId; color: string };
export type Sticker = { id: string; x: number; y: number; scale: number } & StickerContent;

export type StoryPage = {
  id: string;
  bg: string;
  strokes: Stroke[];
  stickers: Sticker[];
  text: string;
  /** file:// uri of the child's voice recording for this page */
  audio: string | null;
  /** A song from the Sound Painter that plays softly behind this page, instead of the story's song. */
  song?: string | null;
  /** A ready-made picture behind the drawing. */
  scene?: SceneId | null;
  /** file:// uri of a photo filling the page behind the drawing (wins over the scene). */
  photo?: string | null;
};

export const SCENES = ['meadow', 'sea', 'forest', 'space', 'city', 'night', 'snow', 'desert'] as const;
export type SceneId = (typeof SCENES)[number];

export const SHAPES = ['star', 'heart', 'circle', 'square', 'triangle', 'cloud', 'moon', 'bolt', 'arrow', 'flower'] as const;
export type ShapeId = (typeof SHAPES)[number];

/** Emoji stickers in tabs. The first tab is also where daily quests pick their sticker from. */
export const EMOJI_GROUPS = {
  nature: ['🌳', '🌲', '🌴', '🌵', '🌸', '🌻', '🌷', '🍄', '🍀', '🍁', '🌈', '⭐', '🌙', '☀️', '☁️', '❄️', '🔥', '💧', '🌊', '⛰️'],
  animals: ['🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🦁', '🐯', '🐸', '🐵', '🐔', '🐧', '🦉', '🐢', '🐟', '🐙', '🦋', '🐞', '🐝', '🐘'],
  people: ['👧', '👦', '👩', '👨', '👵', '👴', '👶', '🧒', '👸', '🤴', '🧙', '🦸', '🧑‍🚀', '🧑‍🍳', '👮', '🧑‍🚒', '🤡', '🥷'],
  faces: ['😀', '😂', '😍', '😎', '🤔', '😮', '😢', '😡', '😴', '🥳', '😱', '🤗', '😋', '🙈', '❤️', '💔', '💤', '❗', '❓', '💥'],
  vehicles: ['🚗', '🚌', '🚓', '🚑', '🚒', '🚜', '🚲', '🛴', '🚂', '✈️', '🚁', '🚀', '⛵', '🚢', '🛶', '🎈'],
  food: ['🍎', '🍌', '🍓', '🍒', '🍇', '🥕', '🌽', '🍞', '🧀', '🥚', '🍔', '🍟', '🍰', '🎂', '🍫', '🍬', '🍭', '🥛'],
  things: ['🏠', '🏰', '⛺', '🏫', '🎁', '👑', '💎', '🔑', '🗝️', '📦', '🧸', '⚽', '🎨', '📚', '🔦', '⏰', '🎩', '🪁', '🛏️', '🚪'],
} as const;
export type EmojiGroupId = keyof typeof EMOJI_GROUPS;
export const EMOJI_GROUP_ICON: Record<EmojiGroupId, string> = {
  nature: '🌳', animals: '🐶', people: '🧒', faces: '😀', vehicles: '🚗', food: '🍎', things: '🎁',
};

export const PLACES = [
  'cloudLibrary', 'underwaterCity', 'candyForest', 'moonBase', 'giantShoe',
  'volcanoIsland', 'snowCastle', 'toyShop', 'treehouse', 'desertOasis',
] as const;
export const TWISTS = [
  'colorsGone', 'noGravity', 'tiny', 'voicesGone', 'candyRain',
  'mapStolen', 'noSunrise', 'giantEgg', 'singingAnimals', 'sameDay',
] as const;
export const ITEMS = [
  'umbrella', 'chalk', 'cape', 'shell', 'carpet',
  'starJar', 'compass', 'bubbleWand', 'clock', 'robot',
] as const;

export type PlaceId = (typeof PLACES)[number];
export type TwistId = (typeof TWISTS)[number];
export type ItemId = (typeof ITEMS)[number];
export type CardKind = 'place' | 'twist' | 'item';

export const CARD_EMOJI: Record<PlaceId | TwistId | ItemId, string> = {
  cloudLibrary: '📚', underwaterCity: '🐠', candyForest: '🍭', moonBase: '🌙', giantShoe: '👟',
  volcanoIsland: '🌋', snowCastle: '🏰', toyShop: '🧸', treehouse: '🌳', desertOasis: '🏜️',
  colorsGone: '🎨', noGravity: '🎈', tiny: '🐜', voicesGone: '🤐', candyRain: '🍬',
  mapStolen: '🗺️', noSunrise: '🌑', giantEgg: '🥚', singingAnimals: '🎶', sameDay: '🔁',
  umbrella: '☂️', chalk: '🖍️', cape: '🦸', shell: '🐚', carpet: '🧞',
  starJar: '✨', compass: '🧭', bubbleWand: '🫧', clock: '⏰', robot: '🤖',
};

export const CARD_STYLE: Record<CardKind, { emoji: string; color: string }> = {
  place: { emoji: '🗺️', color: '#4CC9F0' },
  twist: { emoji: '⚡', color: '#FF6B6B' },
  item: { emoji: '🎁', color: '#FFC93C' },
};

export type Story = {
  id: string;
  title: string;
  /** A copy of the hero, so the book stays the same even if the creature is changed or deleted later. */
  hero: { name: string; look: CreatureLook };
  place: PlaceId;
  twist: TwistId;
  item: ItemId;
  pages: StoryPage[];
  /** A Sound Painter song that plays all through the book. */
  song?: string | null;
  createdAt: number;
  updatedAt: number;
};

export const INK_COLORS = [
  '#2B2D42', '#FFFFFF', '#FF6B6B', '#FF9F43', '#FFC93C', '#9BE15D',
  '#3DDC97', '#4CC9F0', '#2E86DE', '#7B5CFF', '#FF8FC7', '#8D6E63',
] as const;

export const BRUSH_SIZES = [3, 7, 14] as const;

export const PAGE_BGS = ['#FFFFFF', '#FFF6D8', '#E3F6FF', '#E8FBEF', '#FFE8F1', '#EFE8FF', '#2B2D42'] as const;

export const EMOJI_STICKERS = [
  '🌳', '🌸', '🍄', '🌈', '☀️', '🌙', '⭐', '☁️', '❄️', '🔥',
  '🏠', '🏰', '🚀', '🎈', '🎁', '👑', '💎', '🍭', '🐟', '🦋',
] as const;

export function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function newPage(bg: string = PAGE_BGS[0]): StoryPage {
  return { id: newId(), bg, strokes: [], stickers: [], text: '', audio: null };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Turns finger points into a smooth SVG path (rounded to keep saved books small). */
export function pointsToPath(points: Point[]): string {
  if (points.length === 0) return '';
  const first = points[0];
  if (points.length === 1) return `M${r1(first.x)} ${r1(first.y)} L${r1(first.x + 0.1)} ${r1(first.y)}`;
  let d = `M${r1(first.x)} ${r1(first.y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const next = points[i + 1];
    d += ` Q${r1(p.x)} ${r1(p.y)} ${r1((p.x + next.x) / 2)} ${r1((p.y + next.y) / 2)}`;
  }
  const last = points[points.length - 1];
  return `${d} L${r1(last.x)} ${r1(last.y)}`;
}
