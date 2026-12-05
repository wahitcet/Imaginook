import { useEffect } from 'react';

import { countGameBlocks } from '@/game/types';
import { useAppStore } from '@/store/AppStore';
import { useCodeStore } from '@/store/CodeStore';
import { useSongStore } from '@/store/SongStore';
import { useStoryStore } from '@/store/StoryStore';

/**
 * Lives above every screen and pays arcade tokens for making things: every story page with something on it,
 * every song, solved lesson, game with real code and finished quest counts once.
 */
export function TokenWatcher() {
  const { codeSolved, questDays, creditWork } = useAppStore();
  const { stories } = useStoryStore();
  const { songs } = useSongStore();
  const { games } = useCodeStore();

  useEffect(() => {
    const pages = stories.reduce((n, st) => n + st.pages.filter((p) => p.strokes.length > 0 || p.stickers.length > 0 || p.text.trim().length > 0).length, 0);
    const madeSongs = songs.filter((sg) => sg.strokes.length >= 3).length;
    const madeGames = games.filter((g) => countGameBlocks(g) >= 4).length;
    const quests = Object.values(questDays).reduce((n, d) => n + d, 0);
    creditWork(pages + madeSongs + codeSolved.length + madeGames + quests);
  }, [stories, songs, games, codeSolved, questDays, creditWork]);

  return null;
}
