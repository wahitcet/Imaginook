import { storage } from '@/store/storage';
import type { DinerSave } from './sim';

/** The restaurant chain's progress, kept apart from the app state because it changes every few seconds. */
export type ChainSave = {
  coins: number;
  /** The venue on screen. */
  current: number;
  /** How many venues are open (1 = only the first). */
  unlocked: number;
  venues: Record<string, DinerSave>;
};

const KEY = 'imaginook.diner3d.v2';
export const EMPTY_CHAIN: ChainSave = { coins: 20, current: 0, unlocked: 1, venues: {} };

export async function loadChain(): Promise<ChainSave> {
  try {
    const raw = await storage.getItem(KEY);
    if (!raw) return EMPTY_CHAIN;
    return { ...EMPTY_CHAIN, ...(JSON.parse(raw) as Partial<ChainSave>) };
  } catch {
    return EMPTY_CHAIN;
  }
}

export function saveChain(save: ChainSave) {
  storage.setItem(KEY, JSON.stringify(save)).catch(() => {});
}
