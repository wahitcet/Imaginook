import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { forgetSongFile } from '@/music/sounds';
import type { Song } from '@/music/types';
import { storage } from './storage';

const STORAGE_KEY = 'imaginook.songs.v1';
const SAVE_DELAY_MS = 400;

type SongStore = {
  songs: Song[];
  createSong: (song: Song) => void;
  updateSong: (id: string, fn: (song: Song) => Song) => void;
  deleteSong: (id: string) => void;
};

const SongStoreContext = createContext<SongStore | null>(null);

export function SongStoreProvider({ children }: { children: ReactNode }) {
  const [songs, setSongs] = useState<Song[] | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    storage
      .getItem(STORAGE_KEY)
      .then((raw) => setSongs(raw ? (JSON.parse(raw) as Song[]) : []))
      .catch(() => setSongs([]));
  }, []);

  useEffect(() => {
    if (!songs) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      storage.setItem(STORAGE_KEY, JSON.stringify(songs)).catch(() => {});
    }, SAVE_DELAY_MS);
  }, [songs]);

  const createSong = useCallback((song: Song) => setSongs((s) => (s ? [song, ...s] : s)), []);

  const updateSong = useCallback(
    (id: string, fn: (song: Song) => Song) =>
      setSongs((s) => (s ? s.map((song) => (song.id === id ? { ...fn(song), updatedAt: Date.now() } : song)) : s)),
    [],
  );

  const deleteSong = useCallback((id: string) => {
    forgetSongFile(id);
    setSongs((s) => (s ? s.filter((song) => song.id !== id) : s));
  }, []);

  const value = useMemo<SongStore | null>(
    () => (songs ? { songs, createSong, updateSong, deleteSong } : null),
    [songs, createSong, updateSong, deleteSong],
  );

  if (!value) return null;
  return <SongStoreContext.Provider value={value}>{children}</SongStoreContext.Provider>;
}

export function useSongStore(): SongStore {
  const store = useContext(SongStoreContext);
  if (!store) throw new Error('useSongStore must be used inside SongStoreProvider');
  return store;
}
