import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BigButton, Bobbing, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { TRAIT_EMOJI } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { useAppStore } from '@/store/AppStore';
import { colors, radius, shadow, fonts } from '@/theme';

export default function CreatureCard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, creatures, friendId, setFriend, deleteCreature } = useAppStore();
  const creature = creatures.find((c) => c.id === id);

  if (!creature) return <Redirect href="/" />;

  const isFriend = creature.id === friendId;

  const rows: { label: TranslationKey; prefix: string; value: string | null }[] = [
    { label: 'lab.power', prefix: 'power', value: creature.power },
    { label: 'lab.habitat', prefix: 'habitat', value: creature.habitat },
    { label: 'lab.food', prefix: 'food', value: creature.food },
  ];

  const confirmDelete = () =>
    Alert.alert(t('creature.deleteTitle', { name: creature.name }), t('creature.deleteText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteCreature(creature.id);
        },
      },
    ]);

  return (
    <Screen title={creature.name}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.card}>
          {isFriend && (
            <View style={s.badge}>
              <Text style={s.badgeText}>💛 {t('creature.friend')}</Text>
            </View>
          )}
          <Bobbing>
            <CreatureView look={creature.look} size={285} />
          </Bobbing>
          <Text style={s.name}>{creature.name}</Text>

          {rows.map((row) => (
            <View key={row.label} style={s.row}>
              <Text style={s.rowEmoji}>{row.value ? TRAIT_EMOJI[row.value as keyof typeof TRAIT_EMOJI] : '❔'}</Text>
              <View style={s.flex}>
                <Text style={s.rowLabel}>{t(row.label)}</Text>
                <Text style={s.rowValue}>
                  {row.value ? t(`${row.prefix}.${row.value}` as TranslationKey) : t('creature.unknown')}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View style={s.actions}>
          {!isFriend && (
            <BigButton label={t('creature.makeFriend')} emoji="💛" color={colors.sun} textColor={colors.ink} onPress={() => setFriend(creature.id)} />
          )}
          <BigButton label={t('creature.edit')} emoji="🧪" color={colors.mint} textColor={colors.ink} onPress={() => router.push(`/lab?id=${creature.id}`)} />
          <BigButton label={t('common.delete')} emoji="🗑️" color={colors.card} textColor={colors.coral} onPress={confirmDelete} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 20,
    alignItems: 'center',
    borderWidth: 4,
    borderColor: colors.sun,
    ...shadow,
  },
  badge: {
    position: 'absolute',
    top: 14,
    right: 14,
    backgroundColor: '#FFF3C4',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  name: { fontSize: 32, fontFamily: fonts.bold, color: colors.ink, marginVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    alignSelf: 'stretch',
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    padding: 12,
    marginTop: 10,
  },
  rowEmoji: { fontSize: 32 },
  rowLabel: { fontSize: 14, fontFamily: fonts.bold, color: colors.inkSoft },
  rowValue: { fontSize: 19, fontFamily: fonts.bold, color: colors.ink },
  actions: { gap: 12, marginTop: 20 },
});
