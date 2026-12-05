import { useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BigButton, Screen } from '@/components/ui';
import type { TranslationKey } from '@/i18n';
import { playNote, releaseNotePlayers } from '@/music/sounds';
import { REWARDS, type Reward } from '@/rewards/catalog';
import { RewardPreview, rewardName } from '@/rewards/RewardPreview';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { colors, fonts, radius, shadow } from '@/theme';

type Tab = 'part' | 'shine' | 'stickers' | 'instrument';
const TABS: { key: Tab; emoji: string; label: TranslationKey }[] = [
  { key: 'part', emoji: '🦄', label: 'treasure.parts' },
  { key: 'shine', emoji: '✨', label: 'treasure.colors' },
  { key: 'stickers', emoji: '🌟', label: 'treasure.stickers' },
  { key: 'instrument', emoji: '🎶', label: 'treasure.sounds' },
];

export default function Treasure() {
  const { t, stars, isOpen, unlock } = useAppStore();
  const { target } = useTourContext();
  const [tab, setTab] = useState<Tab>('part');
  const [opened, setOpened] = useState<Reward | null>(null);
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => releaseNotePlayers, []);

  useEffect(() => {
    if (!opened) return;
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }).start();
  }, [opened, pop]);

  const items = REWARDS.filter((r) => r.kind === tab);

  const open = (reward: Reward) => {
    if (unlock(reward.id, reward.cost)) {
      setOpened(reward);
      if (reward.kind === 'instrument') playNote(reward.instrument, 4);
    }
  };

  return (
    <Screen title={t('treasure.title')} tour="treasure">
      <ScrollView contentContainerStyle={s.content}>
        <View ref={target('treasure.stars')} style={s.starsBox}>
          <Text style={s.starsBig}>⭐ {stars}</Text>
          <Text style={s.starsHint}>{t('treasure.hint')}</Text>
        </View>

        <View style={s.tabs}>
          {TABS.map((item) => (
            <Pressable key={item.key} onPress={() => setTab(item.key)} style={[s.tab, tab === item.key && s.tabActive]} accessibilityRole="button">
              <Text style={s.tabEmoji}>{item.emoji}</Text>
              <Text style={[s.tabLabel, tab === item.key && s.tabLabelActive]} numberOfLines={1}>
                {t(item.label)}
              </Text>
            </Pressable>
          ))}
        </View>

        <View ref={target('treasure.list')} style={s.grid}>
          {items.map((reward) => {
            const owned = isOpen(reward.id);
            const affordable = stars >= reward.cost;
            return (
              <View key={reward.id} style={[s.card, owned && s.cardOwned]}>
                <Pressable
                  onPress={() => reward.kind === 'instrument' && playNote(reward.instrument, 4)}
                  style={s.preview}
                  accessibilityRole={reward.kind === 'instrument' ? 'button' : undefined}
                >
                  <RewardPreview reward={reward} size={120} />
                  {!owned && <Text style={s.lock}>🔒</Text>}
                </Pressable>
                <Text style={s.name} numberOfLines={1}>
                  {rewardName(t, reward)}
                </Text>
                {owned ? (
                  <Text style={s.owned}>✅ {t('treasure.opened')}</Text>
                ) : (
                  <Pressable
                    onPress={() => open(reward)}
                    disabled={!affordable}
                    style={({ pressed }) => [s.buy, !affordable && s.buyOff, pressed && s.pressed]}
                    accessibilityRole="button"
                  >
                    <Text style={s.buyText}>{affordable ? `${t('treasure.open')} ⭐ ${reward.cost}` : `⭐ ${reward.cost}`}</Text>
                  </Pressable>
                )}
                {!owned && !affordable && <Text style={s.need}>{t('treasure.need', { count: String(reward.cost - stars) })}</Text>}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {opened && (
        <View style={s.overlay}>
          <Animated.View style={[s.popup, { transform: [{ scale: pop }] }]}>
            <Text style={s.popupTitle}>🎉 {t('treasure.unlocked')}</Text>
            <RewardPreview reward={opened} size={200} />
            <Text style={s.popupName}>{rewardName(t, opened)}</Text>
            <BigButton label="👍" onPress={() => setOpened(null)} style={s.popupButton} />
          </Animated.View>
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  starsBox: { backgroundColor: colors.sun, borderRadius: radius.lg, padding: 16, alignItems: 'center', gap: 4, ...shadow },
  starsBig: { fontSize: 38, fontFamily: fonts.bold, color: colors.ink },
  starsHint: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink, textAlign: 'center' },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: 'transparent',
    ...shadow,
  },
  tabActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  tabEmoji: { fontSize: 22 },
  tabLabel: { fontSize: 13, fontFamily: fonts.bold, color: colors.ink },
  tabLabelActive: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  card: { width: 160, backgroundColor: colors.card, borderRadius: radius.md, padding: 10, alignItems: 'center', gap: 6, ...shadow },
  cardOwned: { backgroundColor: '#EFFBF4' },
  preview: { alignItems: 'center', justifyContent: 'center', minHeight: 100 },
  lock: { position: 'absolute', right: -4, top: -4, fontSize: 22 },
  name: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  owned: { fontSize: 14, fontFamily: fonts.bold, color: '#1B9E6B', paddingVertical: 8 },
  buy: {
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0,0,0,0.2)',
  },
  buyOff: { backgroundColor: colors.line },
  buyText: { fontSize: 15, fontFamily: fonts.bold, color: '#FFFFFF' },
  need: { fontSize: 12, fontFamily: fonts.semibold, color: colors.inkSoft },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(43,45,66,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  popup: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 24, alignItems: 'center', gap: 12, width: '100%', maxWidth: 360 },
  popupTitle: { fontSize: 24, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  popupName: { fontSize: 20, fontFamily: fonts.bold, color: colors.primary },
  popupButton: { alignSelf: 'stretch' },
  pressed: { transform: [{ scale: 0.95 }] },
});
