import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

/** Shown when the grown-ups' daily game time is used up: a friendly goodbye that points at making things instead. */
export function PlayTimeUp() {
  const { t, friend } = useAppStore();
  const look = friend?.look ?? DEFAULT_LOOK;
  return (
    <View style={s.card}>
      <CreatureView look={{ ...look, eyes: 'sleepy' }} size={110} />
      <Text style={s.title}>{t('arcade.timeUpTitle')}</Text>
      <Text style={s.text}>{t('arcade.timeUpText')}</Text>
      <Pressable onPress={() => router.replace('/stories')} style={({ pressed }) => [s.button, pressed && s.pressed]} accessibilityRole="button">
        <Text style={s.buttonText}>✏️ {t('arcade.timeUpDraw')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 8, alignItems: 'center', width: '100%', maxWidth: 420, alignSelf: 'center', ...shadow },
  title: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  text: { fontSize: 16, lineHeight: 22, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center' },
  button: { marginTop: 6, borderRadius: 999, paddingHorizontal: 26, paddingVertical: 12, backgroundColor: colors.pink, ...shadow },
  buttonText: { fontSize: 18, fontFamily: fonts.bold, color: '#FFFFFF' },
  pressed: { transform: [{ scale: 0.96 }] },
});
