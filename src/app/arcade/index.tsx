import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { GameCard } from '@/arcade/GameCard';
import { ARCADE, type ArcadeKind } from '@/arcade/games';
import { LEVEL_GAMES } from '@/arcade/levels';
import { Bobbing, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { translate, type TranslationKey } from '@/i18n';
import { dayKey } from '@/quests/quests';
import { PlayTimeUp } from '@/arcade/PlayTimeUp';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function Arcade() {
  const { t, friend, arcadeBest, arcadeLevels, playLeft } = useAppStore();
  const timeUp = playLeft(dayKey()) <= 0;
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<ArcadeKind | 'all'>('all');
  const games = useMemo(() => {
    const q = fold(query);
    return ARCADE.filter((g) => (kind === 'all' || g.kind === kind) && (!q || [translate('tr', g.title), translate('en', g.title)].some((name) => fold(name).includes(q))));
  }, [query, kind]);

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
        <View style={s.search}>
          <Text style={s.searchIcon}>🔍</Text>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('arcade.search')}
            placeholderTextColor={colors.inkSoft}
            style={s.searchInput}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={t('arcade.search')}
          />
          {query !== '' && (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button">
              <Text style={s.searchIcon}>✕</Text>
            </Pressable>
          )}
        </View>
        <View style={s.chips}>
          {KINDS.map(([k, label]) => (
            <Pressable key={k} onPress={() => setKind(k)} style={[s.chip, kind === k && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: kind === k }}>
              <Text style={[s.chipText, kind === k && s.chipTextOn]}>{t(label)}</Text>
            </Pressable>
          ))}
        </View>
        {games.length === 0 && <Text style={s.empty}>{t('arcade.searchEmpty', { q: query })}</Text>}
        <View style={s.grid}>
          {games.map((g, i) => {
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

const KINDS: [ArcadeKind | 'all', TranslationKey][] = [
  ['all', 'arcade.catAll'],
  ['action', 'arcade.catAction'],
  ['tycoon', 'arcade.catTycoon'],
];

/** Lower case without Turkish letters' marks, so "dondurma", "Dondurma" and "döndürma" all match. */
const fold = (text: string) =>
  text
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .trim();

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 760, width: '100%', alignSelf: 'center' },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...shadow },
  bubbleText: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold, color: colors.ink },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 14, ...shadow },
  searchIcon: { fontSize: 18, color: colors.inkSoft },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 17, fontFamily: fonts.medium, color: colors.ink },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink },
  chipTextOn: { color: '#fff' },
  empty: { fontSize: 16, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center', paddingVertical: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
