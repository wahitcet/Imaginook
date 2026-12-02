import type { Creature } from '@/creatures/types';
import { INSTRUMENTS, type Song } from '@/music/types';
import type { Story } from '@/stories/types';

type BadgeData = {
  creatures: Creature[];
  stories: Story[];
  songs: Song[];
  questDays: Record<string, number>;
  starsEarned: number;
  unlocked: string[];
};

export const BADGES: { id: string; emoji: string; earned: (d: BadgeData) => boolean }[] = [
  { id: 'firstCreature', emoji: '🐣', earned: (d) => d.creatures.length >= 1 },
  { id: 'creatures5', emoji: '🧪', earned: (d) => d.creatures.length >= 5 },
  { id: 'creatures10', emoji: '👑', earned: (d) => d.creatures.length >= 10 },
  { id: 'firstBook', emoji: '📘', earned: (d) => d.stories.length >= 1 },
  { id: 'bigBook', emoji: '📚', earned: (d) => d.stories.some((s) => s.pages.length >= 8) },
  { id: 'storyVoice', emoji: '🎙️', earned: (d) => d.stories.some((s) => s.pages.some((p) => !!p.audio)) },
  { id: 'firstSong', emoji: '🎵', earned: (d) => d.songs.length >= 1 },
  { id: 'songs5', emoji: '🎼', earned: (d) => d.songs.length >= 5 },
  {
    id: 'orchestra',
    emoji: '🎻',
    earned: (d) => d.songs.some((s) => INSTRUMENTS.every((i) => s.strokes.some((st) => st.instrument === i.id))),
  },
  { id: 'firstQuest', emoji: '⭐', earned: (d) => Object.keys(d.questDays).length >= 1 },
  { id: 'quests7', emoji: '📅', earned: (d) => Object.values(d.questDays).filter((n) => n > 0).length >= 7 },
  { id: 'perfectDay', emoji: '🌟', earned: (d) => Object.values(d.questDays).some((n) => n >= 3) },
  { id: 'stars50', emoji: '💫', earned: (d) => d.starsEarned >= 50 },
  { id: 'collector', emoji: '🎁', earned: (d) => d.unlocked.length >= 5 },
];
