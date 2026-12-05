import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameCard } from '@/arcade/GameCard';
import { ARCADE } from '@/arcade/games';
import { LEVEL_GAMES } from '@/arcade/levels';
import { Bobbing, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { dayKey } from '@/quests/quests';
import { ARCADE_STARS_PER_DAY, useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';
import { useTourContext } from '@/tour/TourProvider';

export default function Arcade() {
  const { t, friend, tokens, arcadeBest, arcadeStars, arcadeLevels } = useAppStore();
  const { target } = useTourContext();
  const starsToday = arcadeStars.day === dayKey() ? arcadeStars.count : 0;

  return (
    <Screen
      title={t('arcade.title')}
      tour="arcade"
      right={
        <View ref={target('arcade.tokens')} style={s.tokenPill}>
          <Text style={s.tokenText}>🪙 {tokens}</Text>
        </View>
      }
    >
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.hello}>
          <Bobbing>
            <CreatureView look={friend?.look ?? DEFAULT_LOOK} size={90} />
          </Bobbing>
          <View style={s.bubble}>
            <Text style={s.bubbleText}>{tokens > 0 ? t('arcade.hello') : t('arcade.noTokens')}</Text>
          </View>
        </View>
        <View ref={target('arcade.earn')} style={s.earn}>
          <Text style={s.earnTitle}>🪙 {t('arcade.howToEarn')}</Text>
          <Text style={s.earnText}>{t('arcade.earnList')}</Text>
          <Text style={s.earnText}>⭐ {t('arcade.recordStars', { n: String(starsToday), total: String(ARCADE_STARS_PER_DAY) })}</Text>
        </View>
        <View ref={target('arcade.games')} style={s.grid}>
          {ARCADE.map((g, i) => {
            const info = LEVEL_GAMES[g.id];
            return (
              <GameCard
                key={g.id}
                id={g.id}
                index={i}
                title={t(g.title)}
                emoji={g.emoji}
                color={g.color}
                stars={(arcadeLevels[g.id] ?? []).reduce((a, b) => a + b, 0)}
                total={info ? info.worlds.length * info.perWorld * 3 : 0}
                best={arcadeBest[g.id] ?? 0}
                onPress={() => router.push(`/arcade/${g.id}`)}
              />
            );
          })}
        </View>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 760, width: '100%', alignSelf: 'center' },
  tokenPill: { backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, ...shadow },
  tokenText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...shadow },
  bubbleText: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold, color: colors.ink },
  earn: { backgroundColor: '#FFF4C2', borderRadius: radius.md, padding: 12, gap: 4, borderWidth: 2, borderColor: colors.sun },
  earnTitle: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  earnText: { fontSize: 14, lineHeight: 20, fontFamily: fonts.medium, color: colors.inkSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
