import { storage as Storage } from './storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_LOOK, LEGACY_LOOK, type Creature } from '@/creatures/types';
import { deviceLang, translate, type Lang, type TranslationKey } from '@/i18n';

const STORAGE_KEY = 'imaginook.state.v1';

type PersistedState = {
  creatures: Creature[];
  friendId: string | null;
  /** null = follow the device language */
  language: Lang | null;
  stars: number;
};

const EMPTY: PersistedState = { creatures: [], friendId: null, language: null, stars: 0 };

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
};

const AppStoreContext = createContext<AppStore | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState | null>(null);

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
          ? s.creatures.map((c) => (c.id === creature.id ? creature : c))
          : [...s.creatures, creature];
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
    };
  }, [state, saveCreature, deleteCreature, setFriend, setLanguage]);

  // Render nothing until the saved data is loaded, so screens never see an empty store by mistake.
  if (!value) return null;
  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStore {
  const store = useContext(AppStoreContext);
  if (!store) throw new Error('useAppStore must be used inside AppStoreProvider');
  return store;
}
