export const BODIES = ['blob', 'tall', 'pear', 'gumdrop', 'box', 'egg', 'ghost', 'cloud'] as const;
export const LEGS = ['round', 'none', 'tall', 'paws', 'tentacles', 'wheels'] as const;
export const ARMS = ['none', 'stubby', 'long', 'wave', 'claws', 'tentacle'] as const;
export const PATTERNS = ['none', 'spots', 'stripes', 'belly', 'hearts', 'stars', 'zigzag', 'patches'] as const;
export const EYES = ['two', 'one', 'three', 'four', 'sparkle', 'googly', 'sleepy', 'wink', 'angry', 'heart', 'star'] as const;
export const BROWS = ['none', 'happy', 'angry', 'worried', 'bushy', 'unibrow'] as const;
export const NOSES = ['none', 'button', 'pig', 'beak', 'long', 'heart'] as const;
export const MOUTHS = ['smile', 'open', 'fangs', 'tongue', 'oh', 'zigzag', 'grin', 'buck', 'cat', 'shout'] as const;
export const CHEEKS = ['none', 'blush', 'freckles', 'whiskers', 'hearts'] as const;
export const TOPS = [
  'none', 'horns', 'unicorn', 'bunny', 'cat', 'antenna', 'spikes', 'mohawk', 'sprout', 'mushroom', 'flame', 'curl', 'crown',
] as const;
export const WINGS = ['none', 'bat', 'dragon', 'feather', 'angel', 'butterfly', 'fairy', 'leaf'] as const;
export const TAILS = ['none', 'dragon', 'fluffy', 'curly', 'fish', 'mermaid', 'lightning', 'lion', 'star'] as const;
export const ACCESSORIES = ['none', 'glasses', 'sunglasses', 'bow', 'partyhat', 'bowtie', 'scarf', 'flower', 'headphones'] as const;

export const BODY_COLORS = [
  '#7B5CFF', '#B39DFF', '#2E86DE', '#4CC9F0', '#1DD1A1', '#3DDC97', '#9BE15D', '#FFE066',
  '#FFC93C', '#FF9F43', '#FF6B6B', '#E84393', '#FF8FC7', '#A1887F', '#A0A4B8', '#F5F0E6',
] as const;

export const ACCENT_COLORS = [
  '#FFFFFF', '#FFE066', '#FFC93C', '#FF9F43', '#FF6B6B', '#FF8FC7',
  '#B39DFF', '#7B5CFF', '#4CC9F0', '#3DDC97', '#A1887F', '#2B2D42',
] as const;

export const EYE_COLORS = [
  '#2B2D42', '#6D4C41', '#2E86DE', '#1DD1A1', '#8E44AD', '#E84393', '#E67E22', '#C0392B',
] as const;

export type BodyId = (typeof BODIES)[number];
export type EyesId = (typeof EYES)[number];
export type MouthId = (typeof MOUTHS)[number];
export type TopId = (typeof TOPS)[number];
export type WingsId = (typeof WINGS)[number];
export type TailId = (typeof TAILS)[number];
export type PatternId = (typeof PATTERNS)[number];
export type LegsId = (typeof LEGS)[number];
export type ArmsId = (typeof ARMS)[number];
export type BrowsId = (typeof BROWS)[number];
export type NoseId = (typeof NOSES)[number];
export type CheeksId = (typeof CHEEKS)[number];
export type AccessoryId = (typeof ACCESSORIES)[number];

/** Parts whose size the child can change, from -2 (tiny) to 2 (huge). */
export const SIZABLE = ['eyes', 'nose', 'mouth', 'top', 'wings', 'tail', 'arms'] as const;
export type SizablePart = (typeof SIZABLE)[number];
export type Sizes = Record<SizablePart, number>;
export const MIN_SIZE = -2;
export const MAX_SIZE = 2;
export const NORMAL_SIZES: Sizes = { eyes: 0, nose: 0, mouth: 0, top: 0, wings: 0, tail: 0, arms: 0 };

export type CreatureLook = {
  body: BodyId;
  eyes: EyesId;
  mouth: MouthId;
  top: TopId;
  wings: WingsId;
  tail: TailId;
  pattern: PatternId;
  legs: LegsId;
  arms: ArmsId;
  brows: BrowsId;
  nose: NoseId;
  cheeks: CheeksId;
  accessory: AccessoryId;
  color: string;
  accent: string;
  /** iris color */
  eye: string;
  /** accessory color */
  extra: string;
  sizes: Sizes;
};

export const POWERS = ['fly', 'invisible', 'fire', 'animals', 'shrink', 'rainbow', 'flowers', 'time'] as const;
export const HABITATS = ['volcano', 'cloud', 'ocean', 'tree', 'bed', 'moon', 'candy', 'library'] as const;
export const FOODS = ['noodles', 'socks', 'moonlight', 'pizza', 'bubbles', 'honey', 'rocks', 'notes'] as const;

export type PowerId = (typeof POWERS)[number];
export type HabitatId = (typeof HABITATS)[number];
export type FoodId = (typeof FOODS)[number];

export const TRAIT_EMOJI: Record<PowerId | HabitatId | FoodId, string> = {
  fly: '🪽', invisible: '👻', fire: '🔥', animals: '🐾', shrink: '🔍', rainbow: '🌈', flowers: '🌸', time: '⏳',
  volcano: '🌋', cloud: '☁️', ocean: '🌊', tree: '🌳', bed: '🛏️', moon: '🌙', candy: '🍭', library: '📚',
  noodles: '🍜', socks: '🧦', moonlight: '✨', pizza: '🍕', bubbles: '🫧', honey: '🍯', rocks: '🪨', notes: '🎵',
};

export type Creature = {
  id: string;
  name: string;
  look: CreatureLook;
  power: PowerId | null;
  habitat: HabitatId | null;
  food: FoodId | null;
  createdAt: number;
};

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function randomLook(): CreatureLook {
  return {
    body: pick(BODIES),
    eyes: pick(EYES),
    mouth: pick(MOUTHS),
    top: pick(TOPS),
    wings: pick(WINGS),
    tail: pick(TAILS),
    pattern: pick(PATTERNS),
    legs: pick(LEGS),
    arms: pick(ARMS),
    brows: pick(BROWS),
    nose: pick(NOSES),
    cheeks: pick(CHEEKS),
    accessory: pick(ACCESSORIES),
    color: pick(BODY_COLORS),
    accent: pick(ACCENT_COLORS),
    eye: pick(EYE_COLORS),
    extra: pick(ACCENT_COLORS),
    // Mostly normal sizes, with the odd big or small part for surprise.
    sizes: Object.fromEntries(SIZABLE.map((part) => [part, pick([-1, 0, 0, 0, 1])])) as Sizes,
  };
}

export const DEFAULT_LOOK: CreatureLook = {
  body: 'blob',
  eyes: 'two',
  mouth: 'smile',
  top: 'horns',
  wings: 'none',
  tail: 'none',
  pattern: 'belly',
  legs: 'round',
  arms: 'stubby',
  brows: 'none',
  nose: 'none',
  cheeks: 'blush',
  accessory: 'none',
  color: '#7B5CFF',
  accent: '#FFE066',
  eye: '#2B2D42',
  extra: '#FF6B6B',
  sizes: NORMAL_SIZES,
};

/**
 * Values for parts added after the first release. Creatures saved before a part existed get these,
 * chosen so they keep looking exactly as the child made them.
 */
export const LEGACY_LOOK: Partial<CreatureLook> = {
  legs: 'round',
  arms: 'none',
  brows: 'none',
  nose: 'none',
  cheeks: 'blush',
  accessory: 'none',
  eye: '#2B2D42',
  extra: '#FF6B6B',
  sizes: NORMAL_SIZES,
};

const SYLLABLES = ['Zu', 'Bo', 'Pi', 'Lu', 'Mo', 'Ki', 'Fi', 'Ra', 'Tu', 'Gu', 'Zo', 'Bi', 'Nu', 'Pa'];
const ENDINGS = ['ko', 'li', 'mo', 'zu', 'pa', 'ri', 'bo', 'nu', 'fi', 'tik', 'lop', 'mız'];

export function randomName(): string {
  const first = pick(SYLLABLES);
  const middle = Math.random() < 0.4 ? pick(ENDINGS) : '';
  return first + middle + pick(ENDINGS);
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
