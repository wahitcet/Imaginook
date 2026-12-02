import { PREMIUM_PARTS, SHINES, partRewardId, type ShineId } from '@/creatures/types';
import { FUNNY_INSTRUMENTS, instrumentRewardId, type FunnyInstrumentId } from '@/music/types';

/** Everything in the Treasure Chest, opened with stars earned from daily quests. */
export const STICKER_PACKS = {
  fairy: ['🦄', '🐉', '🧚', '🧜', '🪄', '🔮'],
  space: ['🛸', '🪐', '👽', '☄️', '🌍', '🌌'],
  yummy: ['🍩', '🧁', '🍕', '🍦', '🍉', '🍪'],
} as const;
export type StickerPackId = keyof typeof STICKER_PACKS;
export const STICKER_PACK_IDS = Object.keys(STICKER_PACKS) as StickerPackId[];

export const shineRewardId = (id: ShineId) => `shine:${id}`;
export const stickerRewardId = (id: StickerPackId) => `stickers:${id}`;

export const COSTS = { part: 5, shine: 8, stickers: 6, instrument: 6 } as const;

export type Reward =
  | { id: string; kind: 'part'; part: string; option: string; cost: number }
  | { id: string; kind: 'shine'; shine: ShineId; cost: number }
  | { id: string; kind: 'stickers'; pack: StickerPackId; cost: number }
  | { id: string; kind: 'instrument'; instrument: FunnyInstrumentId; cost: number };

export const REWARDS: Reward[] = [
  ...PREMIUM_PARTS.map(([part, option]) => ({ id: partRewardId(part, option), kind: 'part' as const, part, option, cost: COSTS.part })),
  ...SHINES.map((shine) => ({ id: shineRewardId(shine), kind: 'shine' as const, shine, cost: COSTS.shine })),
  ...STICKER_PACK_IDS.map((pack) => ({ id: stickerRewardId(pack), kind: 'stickers' as const, pack, cost: COSTS.stickers })),
  ...FUNNY_INSTRUMENTS.map((i) => ({ id: instrumentRewardId(i.id), kind: 'instrument' as const, instrument: i.id, cost: COSTS.instrument })),
];

/** Stars for each finished quest, and the extra stars when all of a day's quests are done. */
export const QUEST_STARS = 1;
export const ALL_DONE_BONUS = 2;
