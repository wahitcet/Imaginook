export const BODIES = ['blob', 'tall', 'pear', 'gumdrop', 'box', 'egg', 'ghost', 'cloud'] as const;
export const LEGS = ['round', 'none', 'tall', 'paws', 'tentacles', 'wheels'] as const;
export const ARMS = ['none', 'stubby', 'long', 'wave', 'claws', 'tentacle', 'robot'] as const;
export const PATTERNS = ['none', 'spots', 'stripes', 'belly', 'hearts', 'stars', 'zigzag', 'patches', 'galaxy', 'rainbow'] as const;
export const EYES = ['two', 'one', 'three', 'four', 'sparkle', 'googly', 'sleepy', 'wink', 'angry', 'heart', 'star', 'robot'] as const;
export const BROWS = ['none', 'happy', 'angry', 'worried', 'bushy', 'unibrow'] as const;
export const NOSES = ['none', 'button', 'pig', 'beak', 'long', 'heart'] as const;
export const MOUTHS = ['smile', 'open', 'fangs', 'tongue', 'oh', 'zigzag', 'grin', 'buck', 'cat', 'shout'] as const;
export const CHEEKS = ['none', 'blush', 'freckles', 'whiskers', 'hearts'] as const;
export const TOPS = [
  'none', 'horns', 'unicorn', 'bunny', 'cat', 'antenna', 'spikes', 'mohawk', 'sprout', 'mushroom', 'flame', 'curl', 'crown', 'wizard', 'halo',
] as const;
export const WINGS = ['none', 'bat', 'dragon', 'feather', 'angel', 'butterfly', 'fairy', 'leaf', 'rainbow', 'phoenix'] as const;
export const TAILS = ['none', 'dragon', 'fluffy', 'curly', 'fish', 'mermaid', 'lightning', 'lion', 'star', 'comet', 'peacock'] as const;
export const ACCESSORIES = ['none', 'glasses', 'sunglasses', 'bow', 'partyhat', 'bowtie', 'scarf', 'flower', 'headphones', 'cape', 'medal'] as const;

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

/** Special parts that are opened with stars in the Treasure Chest. */
export const PREMIUM_PARTS = [
  ['top', 'wizard'], ['top', 'halo'], ['wings', 'rainbow'], ['wings', 'phoenix'],
  ['tail', 'comet'], ['tail', 'peacock'], ['pattern', 'galaxy'], ['pattern', 'rainbow'],
  ['accessory', 'cape'], ['accessory', 'medal'], ['arms', 'robot'], ['eyes', 'robot'],
] as const;
export type PremiumPart = (typeof PREMIUM_PARTS)[number];
export const partRewardId = (part: string, option: string) => `part:${part}:${option}`;
export function isPremiumPart(part: string, option: string): boolean {
  return PREMIUM_PARTS.some(([p, o]) => p === part && o === option);
}

/** Shiny body colors (gradients), also opened with stars. */
export const SHINES = ['gold', 'rainbow', 'galaxy', 'ice', 'sunset'] as const;
export type ShineId = (typeof SHINES)[number];
/** A plain color close to each shine, used where a single color is needed (backgrounds, covers). */
export const SHINE_BASE: Record<ShineId, string> = {
  gold: '#FFC93C', rainbow: '#FF8FC7', galaxy: '#5B3DB5', ice: '#9EE7FF', sunset: '#FF9F43',
};
export const SHINE_STOPS: Record<ShineId, string[]> = {
  gold: ['#FFF1A8', '#FFC93C', '#E8A317', '#FFE27A'],
  rainbow: ['#FF6B6B', '#FF9F43', '#FFE066', '#3DDC97', '#4CC9F0', '#B39DFF'],
  galaxy: ['#1B1446', '#4B2FA0', '#7B5CFF', '#2A1B6B'],
  ice: ['#F2FDFF', '#BDF0FF', '#7FD8F5', '#E3F8FF'],
  sunset: ['#FFE066', '#FF9F43', '#FF6B6B', '#E84393'],
};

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
  /** Optional shiny body color; overrides `color` for the body and limbs. */
  shine?: ShineId | null;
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
  /** Last time the child saved it; daily quests look at what was made or changed today. */
  updatedAt?: number;
};

function pickAny<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** A surprise look. Special parts are only used once the child has opened them. */
export function randomLook(isOpen: (rewardId: string) => boolean = () => false): CreatureLook {
  const pick = <T extends string>(part: string, list: readonly T[]): T => {
    const usable = list.filter((o) => !isPremiumPart(part, o) || isOpen(partRewardId(part, o)));
    return usable[Math.floor(Math.random() * usable.length)];
  };
  return {
    body: pick('body', BODIES),
    eyes: pick('eyes', EYES),
    mouth: pick('mouth', MOUTHS),
    top: pick('top', TOPS),
    wings: pick('wings', WINGS),
    tail: pick('tail', TAILS),
    pattern: pick('pattern', PATTERNS),
    legs: pick('legs', LEGS),
    arms: pick('arms', ARMS),
    brows: pick('brows', BROWS),
    nose: pick('nose', NOSES),
    cheeks: pick('cheeks', CHEEKS),
    accessory: pick('accessory', ACCESSORIES),
    color: pickAny(BODY_COLORS),
    accent: pickAny(ACCENT_COLORS),
    eye: pickAny(EYE_COLORS),
    extra: pickAny(ACCENT_COLORS),
    // Mostly normal sizes, with the odd big or small part for surprise.
    sizes: Object.fromEntries(SIZABLE.map((part) => [part, pickAny([-1, 0, 0, 0, 1])])) as Sizes,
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
  const first = pickAny(SYLLABLES);
  const middle = Math.random() < 0.4 ? pickAny(ENDINGS) : '';
  return first + middle + pickAny(ENDINGS);
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
