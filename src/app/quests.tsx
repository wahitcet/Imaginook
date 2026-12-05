import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BigButton, Bobbing, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { QuestParamView } from '@/quests/QuestParamView';
import { dailyQuests, dayKey, type Section } from '@/quests/quests';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { colors, fonts, radius, shadow } from '@/theme';

const SECTION_STYLE: Record<Section, { emoji: string; color: string; href: '/lab' | '/stories' | '/songs' }> = {
  lab: { emoji: '🧪', color: colors.mint, href: '/lab' },
  story: { emoji: '📖', color: colors.sky, href: '/stories' },
  sound: { emoji: '🎵', color: colors.coral, href: '/songs' },
};

/** A different little sticker for each day on the calendar. */
const DAY_STICKERS = ['⭐', '🌈', '🦄', '🍭', '🌸', '🚀', '🐳', '🍩', '🎈', '🌻', '🦋', '🍄'];

export default function Quests() {
  const { t, friend, stars, quests: progress, questDays } = useAppStore();
  const { target } = useTourContext();
  const today = dayKey();
  const quests = dailyQuests(today);
  const done = progress.day === today ? progress.done : [];
  const allDone = done.length === quests.length;

  return (
    <Screen
      tour="quests"
      title={t('quest.title')}
      right={
        <Pressable onPress={() => router.push('/treasure')} style={({ pressed }) => [s.starPill, pressed && s.pressed]} accessibilityRole="button">
          <Text style={s.starText}>⭐ {stars}</Text>
        </Pressable>
      }
    >
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.hero}>
          <Bobbing>
            <CreatureView look={allDone ? { ...(friend?.look ?? DEFAULT_LOOK), eyes: 'sparkle', mouth: 'open' } : (friend?.look ?? DEFAULT_LOOK)} size={110} />
          </Bobbing>
          <View style={s.bubble}>
            <Text style={s.bubbleText}>{allDone ? t('quest.allDoneHint') : t('quest.bonus')}</Text>
          </View>
        </View>

        <View ref={target('quests.list')} style={s.list}>
          {quests.map((quest) => {
            const style = SECTION_STYLE[quest.section];
            const finished = done.includes(quest.id);
            return (
              <View key={quest.id} style={[s.card, finished && s.cardDone]}>
                <View style={[s.cardSide, { backgroundColor: style.color }]}>
                  <Text style={s.cardEmoji}>{style.emoji}</Text>
                </View>
                <View style={s.cardBody}>
                  <Text style={s.cardText}>{t(`quest.${quest.section}.${quest.key}` as Parameters<typeof t>[0])}</Text>
                  <QuestParamView param={quest.param} />
                  {finished ? (
                    <Text style={s.doneText}>✅ {t('quest.finished')}</Text>
                  ) : (
                    <Pressable
                      onPress={() => router.push(style.href)}
                      style={({ pressed }) => [s.goButton, { backgroundColor: style.color }, pressed && s.pressed]}
                      accessibilityRole="button"
                    >
                      <Text style={s.goText}>{t('quest.go')} →</Text>
                    </Pressable>
                  )}
                </View>
                <Text style={s.reward}>{finished ? '⭐' : '☆'}</Text>
              </View>
            );
          })}
        </View>

        <Text style={s.heading}>📅 {t('quest.calendar')}</Text>
        <Calendar questDays={questDays} />

        <View ref={target('quests.treasure')} collapsable={false}>
          <BigButton label={t('treasure.title')} emoji="🎁" color={colors.sun} textColor={colors.ink} onPress={() => router.push('/treasure')} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Calendar({ questDays }: { questDays: Record<string, number> }) {
  const { t } = useAppStore();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Weeks start on Monday.
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells: (number | null)[] = [...Array<null>(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const today = now.getDate();

  return (
    <View style={s.calendar}>
      <Text style={s.month}>
        {t('cal.months').split(',')[month]} {year}
      </Text>
      <View style={s.week}>
        {t('cal.days')
          .split(',')
          .map((d) => (
            <Text key={d} style={s.weekday}>
              {d}
            </Text>
          ))}
      </View>
      <View style={s.grid}>
        {cells.map((day, i) => {
          if (day === null) return <View key={`e${i}`} style={s.cell} />;
          const count = questDays[dayKey(new Date(year, month, day))] ?? 0;
          return (
            <View key={day} style={[s.cell, count >= 3 && s.cellPerfect, day === today && s.cellToday]}>
              {count > 0 ? (
                <Text style={[s.sticker, count < 3 && s.stickerSmall]}>{DAY_STICKERS[day % DAY_STICKERS.length]}</Text>
              ) : (
                <Text style={[s.dayNumber, day > today && s.dayFuture]}>{day}</Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  list: { gap: 14 },
  starPill: { backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, ...shadow },
  starText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, ...shadow },
  bubbleText: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold, color: colors.ink },
  card: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radius.md, overflow: 'hidden', ...shadow },
  cardDone: { opacity: 0.75 },
  cardSide: { width: 56, alignItems: 'center', justifyContent: 'center' },
  cardEmoji: { fontSize: 30 },
  cardBody: { flex: 1, padding: 12, gap: 8 },
  cardText: { fontSize: 18, lineHeight: 24, fontFamily: fonts.bold, color: colors.ink },
  goButton: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  goText: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  doneText: { fontSize: 16, fontFamily: fonts.bold, color: '#1B9E6B' },
  reward: { fontSize: 28, padding: 10, color: colors.sun },
  heading: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink, marginTop: 8 },
  calendar: { backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...shadow },
  month: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center', marginBottom: 8 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 13, fontFamily: fonts.bold, color: colors.inkSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  cellPerfect: { backgroundColor: '#FFF3C4' },
  cellToday: { borderWidth: 3, borderColor: colors.primary },
  sticker: { fontSize: 24 },
  stickerSmall: { fontSize: 18 },
  dayNumber: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink },
  dayFuture: { color: colors.line },
  pressed: { transform: [{ scale: 0.95 }] },
});
