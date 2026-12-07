import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameCard } from '@/arcade/GameCard';
import { ARCADE } from '@/arcade/games';
import { LEVEL_GAMES } from '@/arcade/levels';
import { Bobbing, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { dayKey } from '@/quests/quests';
import { PlayTimeUp } from '@/arcade/PlayTimeUp';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function Arcade() {
  const { t, friend, arcadeBest, arcadeLevels, playLeft } = useAppStore();
  const timeUp = playLeft(dayKey()) <= 0;

  return (
    <Screen
      title={t('arcade.title')}
    >
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.hello}>
          <Bobbing>
            <CreatureView look={friend?.look ?? DEFAULT_LOOK} size={90} />
          </Bobbing>
          <View style={s.bubble}>
            <Text style={s.bubbleText}>{timeUp ? t('arcade.timeUpTitle') : t('arcade.hello')}</Text>
          </View>
        </View>
        {timeUp && <PlayTimeUp />}
        <View style={s.grid}>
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
  hello: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...shadow },
  bubbleText: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
