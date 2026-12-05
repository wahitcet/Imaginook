import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { GameProject } from '@/game/types';
import { storage } from './storage';

const STORAGE_KEY = 'imaginook.games.v1';
const SAVE_DELAY_MS = 500;

type CodeStore = {
  games: GameProject[];
  createGame: (game: GameProject) => void;
  updateGame: (id: string, fn: (game: GameProject) => GameProject) => void;
  deleteGame: (id: string) => void;
};

const CodeStoreContext = createContext<CodeStore | null>(null);

export function CodeStoreProvider({ children }: { children: ReactNode }) {
  const [games, setGames] = useState<GameProject[] | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    storage
      .getItem(STORAGE_KEY)
      .then((raw) => setGames(raw ? (JSON.parse(raw) as GameProject[]) : []))
      .catch(() => setGames([]));
  }, []);

  useEffect(() => {
    if (!games) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      storage.setItem(STORAGE_KEY, JSON.stringify(games)).catch(() => {});
    }, SAVE_DELAY_MS);
  }, [games]);

  const createGame = useCallback((game: GameProject) => setGames((g) => (g ? [game, ...g] : g)), []);
  const updateGame = useCallback(
    (id: string, fn: (game: GameProject) => GameProject) =>
      setGames((g) => (g ? g.map((game) => (game.id === id ? { ...fn(game), updatedAt: Date.now() } : game)) : g)),
    [],
  );
  const deleteGame = useCallback((id: string) => setGames((g) => (g ? g.filter((game) => game.id !== id) : g)), []);

  const value = useMemo<CodeStore | null>(() => (games ? { games, createGame, updateGame, deleteGame } : null), [games, createGame, updateGame, deleteGame]);

  if (!value) return null;
  return <CodeStoreContext.Provider value={value}>{children}</CodeStoreContext.Provider>;
}

export function useCodeStore(): CodeStore {
  const store = useContext(CodeStoreContext);
  if (!store) throw new Error('useCodeStore must be used inside CodeStoreProvider');
  return store;
}
