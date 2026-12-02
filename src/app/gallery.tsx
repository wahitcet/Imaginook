import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui';
import { tint } from '@/creatures/color';
import { CreatureView } from '@/creatures/CreatureView';
import type { TranslationKey } from '@/i18n';
import { SongThumb } from '@/music/MusicCanvas';
import { BADGES } from '@/rewards/badges';
import { useAppStore } from '@/store/AppStore';
import { useSongStore } from '@/store/SongStore';
import { useStoryStore } from '@/store/StoryStore';
import { colors, fonts, radius, shadow } from '@/theme';

type Tab = 'creatures' | 'books' | 'songs' | 'badges';
const TABS: { key: Tab; emoji: string }[] = [
  { key: 'creatures', emoji: '🧪' },
  { key: 'books', emoji: '📖' },
  { key: 'songs', emoji: '🎵' },
  { key: 'badges', emoji: '🏅' },
];

/** Everything the child has made, in one place, with the badges they have earned. */
export default function Gallery() {
  const app = useAppStore();
  const { t, creatures } = app;
  const { stories } = useStoryStore();
  const { songs } = useSongStore();
  const [tab, setTab] = useState<Tab>('creatures');

  const badgeData = { creatures, stories, songs, questDays: app.questDays, starsEarned: app.starsEarned, unlocked: app.unlocked };
  const earned = BADGES.filter((b) => b.earned(badgeData)).length;

  const empty = <Text style={s.empty}>{t('gallery.empty')}</Text>;

  return (
    <Screen title={t('gallery.title')}>
      <View style={s.tabs}>
        {TABS.map((item) => (
          <Pressable key={item.key} onPress={() => setTab(item.key)} style={[s.tab, tab === item.key && s.tabActive]} accessibilityRole="button">
            <Text style={s.tabEmoji}>{item.emoji}</Text>
            <Text style={[s.tabLabel, tab === item.key && s.tabLabelActive]} numberOfLines={1}>
              {t(`gallery.${item.key}` as TranslationKey)}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {tab === 'creatures' &&
          (creatures.length === 0 ? (
            empty
          ) : (
            <View style={s.grid}>
              {creatures.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => router.push(`/creature/${c.id}`)}
                  style={({ pressed }) => [s.frame, { backgroundColor: tint(c.look.color, 0.8) }, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <CreatureView look={c.look} size={130} />
                  <Text style={s.caption} numberOfLines={1}>
                    {c.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}

        {tab === 'books' &&
          (stories.length === 0 ? (
            empty
          ) : (
            <View style={s.grid}>
              {stories.map((story) => (
                <Pressable
                  key={story.id}
                  onPress={() => router.push(`/story/${story.id}/read`)}
                  style={({ pressed }) => [s.frame, { backgroundColor: tint(story.hero.look.color, 0.5) }, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <CreatureView look={story.hero.look} size={100} />
                  <Text style={s.caption} numberOfLines={2}>
                    {story.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}

        {tab === 'songs' &&
          (songs.length === 0 ? (
            empty
          ) : (
            <View style={s.grid}>
              {songs.map((song) => (
                <Pressable key={song.id} onPress={() => router.push(`/song/${song.id}`)} style={({ pressed }) => [s.frame, pressed && s.pressed]} accessibilityRole="button">
                  <SongThumb song={song} width={130} />
                  <Text style={s.caption} numberOfLines={1}>
                    {song.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}

        {tab === 'badges' && (
          <>
            <Text style={s.count}>🏅 {t('gallery.badgeCount', { count: String(earned), total: String(BADGES.length) })}</Text>
            <View style={s.grid}>
              {BADGES.map((badge) => {
                const has = badge.earned(badgeData);
                return (
                  <View key={badge.id} style={[s.badge, !has && s.badgeLocked]}>
                    <View style={[s.medal, has && s.medalOn]}>
                      <Text style={[s.badgeEmoji, !has && s.badgeEmojiLocked]}>{has ? badge.emoji : '❔'}</Text>
                    </View>
                    <Text style={s.badgeName}>{t(`badge.${badge.id}` as TranslationKey)}</Text>
                    <Text style={s.badgeHint}>{t(`badge.${badge.id}.hint` as TranslationKey)}</Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 3, borderColor: 'transparent', ...shadow },
  tabActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  tabEmoji: { fontSize: 22 },
  tabLabel: { fontSize: 13, fontFamily: fonts.bold, color: colors.ink },
  tabLabelActive: { color: '#FFFFFF' },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  empty: { fontSize: 17, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center', marginTop: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  // A picture frame: a thick white border around each piece of art.
  frame: { width: 160, alignItems: 'center', padding: 10, gap: 6, borderRadius: radius.md, borderWidth: 6, borderColor: '#FFFFFF', backgroundColor: colors.card, ...shadow },
  caption: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  count: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  badge: { width: 150, alignItems: 'center', padding: 12, gap: 4, backgroundColor: colors.card, borderRadius: radius.md, ...shadow },
  badgeLocked: { opacity: 0.6 },
  medal: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.line, borderWidth: 4, borderColor: '#FFFFFF' },
  medalOn: { backgroundColor: colors.sun },
  badgeEmoji: { fontSize: 36 },
  badgeEmojiLocked: { opacity: 0.5 },
  badgeName: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  badgeHint: { fontSize: 12, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
});
