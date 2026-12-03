import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { cleanUpPhotos, deleteAudioFile } from '@/stories/files';
import type { Story } from '@/stories/types';
import { storage } from './storage';

/** Every photo a book still uses, as a page background or as a sticker. */
function photoUris(stories: Story[]): string[] {
  return stories.flatMap((story) =>
    story.pages.flatMap((page) => [
      ...(page.photo ? [page.photo] : []),
      ...page.stickers.flatMap((st) => (st.kind === 'photo' ? [st.uri] : [])),
    ]),
  );
}

const STORAGE_KEY = 'imaginook.stories.v1';
/** Drawing changes very often; wait for a short pause before writing to the phone's storage. */
const SAVE_DELAY_MS = 400;

type StoryStore = {
  stories: Story[];
  createStory: (story: Story) => void;
  updateStory: (id: string, fn: (story: Story) => Story) => void;
  deleteStory: (id: string) => void;
};

const StoryStoreContext = createContext<StoryStore | null>(null);

export function StoryStoreProvider({ children }: { children: ReactNode }) {
  const [stories, setStories] = useState<Story[] | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    storage
      .getItem(STORAGE_KEY)
      .then((raw) => {
        const loaded = raw ? (JSON.parse(raw) as Story[]) : [];
        setStories(loaded);
        cleanUpPhotos(photoUris(loaded));
      })
      .catch(() => setStories([]));
  }, []);

  useEffect(() => {
    if (!stories) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      storage.setItem(STORAGE_KEY, JSON.stringify(stories)).catch(() => {});
    }, SAVE_DELAY_MS);
  }, [stories]);

  const createStory = useCallback((story: Story) => setStories((s) => (s ? [story, ...s] : s)), []);

  const updateStory = useCallback(
    (id: string, fn: (story: Story) => Story) =>
      setStories((s) => (s ? s.map((story) => (story.id === id ? { ...fn(story), updatedAt: Date.now() } : story)) : s)),
    [],
  );

  const deleteStory = useCallback(
    (id: string) => {
      stories?.find((story) => story.id === id)?.pages.forEach((page) => deleteAudioFile(page.audio));
      setStories((s) => (s ? s.filter((story) => story.id !== id) : s));
    },
    [stories],
  );

  const value = useMemo<StoryStore | null>(
    () => (stories ? { stories, createStory, updateStory, deleteStory } : null),
    [stories, createStory, updateStory, deleteStory],
  );

  if (!value) return null;
  return <StoryStoreContext.Provider value={value}>{children}</StoryStoreContext.Provider>;
}

export function useStoryStore(): StoryStore {
  const store = useContext(StoryStoreContext);
  if (!store) throw new Error('useStoryStore must be used inside StoryStoreProvider');
  return store;
}
