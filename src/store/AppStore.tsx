import { storage as Storage } from './storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_LOOK, LEGACY_LOOK, type Creature } from '@/creatures/types';
import { deviceLang, translate, type Lang, type TranslationKey } from '@/i18n';
import { ALL_DONE_BONUS, QUEST_STARS } from '@/rewards/catalog';

const STORAGE_KEY = 'imaginook.state.v1';

type PersistedState = {
  creatures: Creature[];
  friendId: string | null;
  /** null = follow the device language */
  language: Lang | null;
  stars: number;
  /** All stars ever earned (spending does not lower it), for badges. */
  starsEarned: number;
  /** Treasure Chest rewards the child has opened. */
  unlocked: string[];
  /** Today's finished quests. */
  quests: { day: string; done: string[] };
  /** How many quests were finished on each day, for the calendar. */
  questDays: Record<string, number>;
  /** Code Workshop lessons solved at least once. */
  codeSolved: string[];
};

const EMPTY: PersistedState = {
  creatures: [],
  friendId: null,
  language: null,
  stars: 0,
  starsEarned: 0,
  unlocked: [],
  quests: { day: '', done: [] },
  questDays: {},
  codeSolved: [],
};

/** Fills in fields added after a creature was saved, so old saves keep working. */
function migrate(saved: Partial<PersistedState>): PersistedState {
  const state = { ...EMPTY, ...saved };
  return {
    ...state,
    creatures: state.creatures.map((c) => ({ ...c, look: { ...DEFAULT_LOOK, ...LEGACY_LOOK, ...c.look } })),
  };
}

type AppStore = PersistedState & {
  lang: Lang;
  t: (key: TranslationKey, params?: Record<string, string>) => string;
  friend: Creature | null;
  saveCreature: (creature: Creature) => void;
  deleteCreature: (id: string) => void;
  setFriend: (id: string) => void;
  setLanguage: (language: Lang | null) => void;
  isOpen: (rewardId: string) => boolean;
  /** Spends stars on a reward; false when there are not enough stars. */
  unlock: (rewardId: string, cost: number) => boolean;
  /** Marks quests done and pays their stars (plus the bonus when the day is complete). */
  completeQuests: (day: string, questIds: string[], questsPerDay: number) => void;
  /** The latest quest celebration to show, until it is dismissed. */
  cheer: Cheer | null;
  clearCheer: () => void;
  /** Marks a code lesson solved; the first time pays one star. Returns whether it was new. */
  solveLesson: (lessonId: string) => boolean;
};

export type Cheer = { id: number; stars: number; allDone: boolean };

const AppStoreContext = createContext<AppStore | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState | null>(null);
  const [cheer, setCheer] = useState<Cheer | null>(null);

  useEffect(() => {
    Storage.getItem(STORAGE_KEY)
      .then((raw) => setState(raw ? migrate(JSON.parse(raw) as Partial<PersistedState>) : EMPTY))
      .catch(() => setState(EMPTY));
  }, []);

  useEffect(() => {
    if (state) Storage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const update = useCallback((fn: (s: PersistedState) => PersistedState) => {
    setState((s) => (s ? fn(s) : s));
  }, []);

  const saveCreature = useCallback(
    (creature: Creature) =>
      update((s) => {
        const exists = s.creatures.some((c) => c.id === creature.id);
        const creatures = exists
          ? s.creatures.map((c) => (c.id === creature.id ? { ...creature, updatedAt: Date.now() } : c))
          : [...s.creatures, { ...creature, updatedAt: Date.now() }];
        return { ...s, creatures, friendId: s.friendId ?? creature.id };
      }),
    [update],
  );

  const deleteCreature = useCallback(
    (id: string) =>
      update((s) => {
        const creatures = s.creatures.filter((c) => c.id !== id);
        const friendId = s.friendId === id ? (creatures[0]?.id ?? null) : s.friendId;
        return { ...s, creatures, friendId };
      }),
    [update],
  );

  const setFriend = useCallback((id: string) => update((s) => ({ ...s, friendId: id })), [update]);
  const setLanguage = useCallback((language: Lang | null) => update((s) => ({ ...s, language })), [update]);

  const unlock = useCallback(
    (rewardId: string, cost: number) => {
      if (!state || state.stars < cost || state.unlocked.includes(rewardId)) return false;
      update((s) => ({ ...s, stars: s.stars - cost, unlocked: [...s.unlocked, rewardId] }));
      return true;
    },
    [state, update],
  );

  const completeQuests = useCallback(
    (day: string, questIds: string[], questsPerDay: number) => {
      if (!state) return;
      const done = state.quests.day === day ? state.quests.done : [];
      const fresh = questIds.filter((id) => !done.includes(id));
      if (fresh.length === 0) return;
      const nextDone = [...done, ...fresh];
      const allDone = nextDone.length === questsPerDay;
      const earned = fresh.length * QUEST_STARS + (allDone ? ALL_DONE_BONUS : 0);
      update((s) => ({
        ...s,
        stars: s.stars + earned,
        starsEarned: s.starsEarned + earned,
        quests: { day, done: nextDone },
        questDays: { ...s.questDays, [day]: nextDone.length },
      }));
      setCheer({ id: Date.now(), stars: earned, allDone });
    },
    [state, update],
  );
  const clearCheer = useCallback(() => setCheer(null), []);

  const solveLesson = useCallback(
    (lessonId: string) => {
      if (!state || state.codeSolved.includes(lessonId)) return false;
      update((s) => ({ ...s, stars: s.stars + 1, starsEarned: s.starsEarned + 1, codeSolved: [...s.codeSolved, lessonId] }));
      return true;
    },
    [state, update],
  );

  const value = useMemo<AppStore | null>(() => {
    if (!state) return null;
    const lang = state.language ?? deviceLang();
    return {
      ...state,
      lang,
      t: (key, params) => translate(lang, key, params),
      friend: state.creatures.find((c) => c.id === state.friendId) ?? null,
      saveCreature,
      deleteCreature,
      setFriend,
      setLanguage,
      isOpen: (rewardId) => state.unlocked.includes(rewardId),
      unlock,
      completeQuests,
      cheer,
      clearCheer,
      solveLesson,
    };
  }, [state, saveCreature, deleteCreature, setFriend, setLanguage, unlock, completeQuests, cheer, clearCheer, solveLesson]);

  // Render nothing until the saved data is loaded, so screens never see an empty store by mistake.
  if (!value) return null;
  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStore {
  const store = useContext(AppStoreContext);
  if (!store) throw new Error('useAppStore must be used inside AppStoreProvider');
  return store;
}
