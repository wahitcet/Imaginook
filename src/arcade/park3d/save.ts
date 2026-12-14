import { storage } from '@/store/storage';
import type { ParkKind } from './defs';
import type { ParkSave } from './sim';

/** A park chain's progress (Lunapark or Water Park), kept apart from the app state: it changes every few seconds. */
export type ParkChainSave = {
  coins: number;
  /** The park on screen. */
  current: number;
  /** How many parks are open (1 = only the first). */
  unlocked: number;
  parks: Record<string, ParkSave>;
};

const key = (kind: ParkKind) => `imaginook.park3d.${kind}.v1`;
export const EMPTY_PARK_CHAIN: ParkChainSave = { coins: 20, current: 0, unlocked: 1, parks: {} };

export async function loadParkChain(kind: ParkKind): Promise<ParkChainSave> {
  try {
    const raw = await storage.getItem(key(kind));
    if (!raw) return EMPTY_PARK_CHAIN;
    return { ...EMPTY_PARK_CHAIN, ...(JSON.parse(raw) as Partial<ParkChainSave>) };
  } catch {
    return EMPTY_PARK_CHAIN;
  }
}

export function saveParkChain(kind: ParkKind, save: ParkChainSave) {
  storage.setItem(key(kind), JSON.stringify(save)).catch(() => {});
}
