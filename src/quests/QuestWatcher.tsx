import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppStore } from '@/store/AppStore';
import { useSongStore } from '@/store/SongStore';
import { useStoryStore } from '@/store/StoryStore';
import { colors, fonts, radius, shadow } from '@/theme';
import { dailyQuests, dayKey, isQuestDone } from './quests';

/**
 * Lives above every screen: whenever the child makes or changes something, it checks the
 * day's quests, pays the stars and shows a little celebration banner.
 */
export function QuestWatcher() {
  const { creatures, quests, completeQuests, cheer, clearCheer, t } = useAppStore();
  const { stories } = useStoryStore();
  const { songs } = useSongStore();
  const [slide] = useState(() => new Animated.Value(0));
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const day = dayKey();
    const done = quests.day === day ? quests.done : [];
    const todays = dailyQuests(day);
    const finished = todays.filter((q) => !done.includes(q.id) && isQuestDone(q, { creatures, stories, songs }, day));
    if (finished.length > 0) completeQuests(day, finished.map((q) => q.id), todays.length);
  }, [creatures, stories, songs, quests, completeQuests]);

  useEffect(() => {
    if (!cheer) return;
    slide.setValue(0);
    const show = Animated.sequence([
      Animated.spring(slide, { toValue: 1, useNativeDriver: true, friction: 6 }),
      Animated.delay(2600),
      Animated.timing(slide, { toValue: 0, duration: 250, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    show.start(({ finished }) => finished && clearCheer());
    return () => show.stop();
  }, [cheer, slide, clearCheer]);

  if (!cheer) return null;
  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [-160, 0] });

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 8 }]}>
      <Animated.View style={[s.banner, { transform: [{ translateY }, { scale: slide.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}>
        <Text style={s.emoji}>{cheer.allDone ? '🏆' : '⭐'}</Text>
        <View style={s.texts}>
          <Text style={s.title}>{cheer.allDone ? t('quest.allDone') : t('quest.done')}</Text>
          <Text style={s.stars}>{t('quest.earned', { count: String(cheer.stars) })}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  banner: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.sun,
    borderRadius: radius.lg,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    maxWidth: 380,
    ...shadow,
  },
  emoji: { fontSize: 38 },
  texts: { flexShrink: 1 },
  title: { fontSize: 19, fontFamily: fonts.bold, color: colors.ink },
  stars: { fontSize: 16, fontFamily: fonts.semibold, color: colors.ink },
});
