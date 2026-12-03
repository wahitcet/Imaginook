import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { TranslationKey } from '@/i18n';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius } from '@/theme';

/**
 * Step-by-step drawing cards. Each step adds a few lines (in a 100×100 box): earlier steps show in grey,
 * the new lines in color, so the child sees exactly what to draw next.
 */
const GUIDES = {
  house: {
    emoji: '🏠',
    steps: [
      'M20 50 H80 V90 H20 Z',
      'M14 52 L50 18 L86 52',
      'M43 90 V68 H57 V90',
      'M26 58 H38 V70 H26 Z M62 58 H74 V70 H62 Z',
    ],
  },
  tree: {
    emoji: '🌳',
    steps: [
      'M44 92 V58 H56 V92',
      'M50 10 C70 10 80 24 78 38 C80 52 66 62 50 60 C34 62 20 52 22 38 C20 24 30 10 50 10 Z',
      'M38 32 h0.1 M62 40 h0.1 M52 24 h0.1 M42 48 h0.1',
    ],
  },
  sun: {
    emoji: '☀️',
    steps: [
      'M50 30 A20 20 0 1 1 49.9 30 Z',
      'M50 8 V20 M50 80 V92 M8 50 H20 M80 50 H92 M20 20 L28 28 M80 20 L72 28 M20 80 L28 72 M80 80 L72 72',
      'M43 45 h0.1 M57 45 h0.1 M41 55 Q50 63 59 55',
    ],
  },
  cat: {
    emoji: '🐱',
    steps: [
      'M50 30 A25 24 0 1 1 49.9 30 Z',
      'M30 38 L31 14 L46 30 M70 38 L69 14 L54 30',
      'M41 50 h0.1 M59 50 h0.1 M46 58 H54 L50 63 Z',
      'M26 56 H40 M26 64 L40 61 M74 56 H60 M74 64 L60 61',
    ],
  },
  flower: {
    emoji: '🌸',
    steps: [
      'M50 52 V94 M50 76 Q36 66 30 74 Q40 82 50 78',
      'M50 32 A8 8 0 1 1 49.9 32 Z',
      'M50 30 C42 14 58 14 50 30 M58 36 C74 28 74 44 58 42 M56 48 C66 62 52 66 50 50 M44 48 C34 62 48 66 50 50 M42 36 C26 28 26 44 42 42',
    ],
  },
  fish: {
    emoji: '🐟',
    steps: [
      'M18 50 Q44 22 72 50 Q44 78 18 50 Z',
      'M72 50 L90 34 V66 Z',
      'M32 46 h0.1 M46 38 Q54 50 46 62',
    ],
  },
  rocket: {
    emoji: '🚀',
    steps: [
      'M50 8 Q68 30 64 70 H36 Q32 30 50 8 Z',
      'M50 30 A8 8 0 1 1 49.9 30 Z',
      'M36 54 L22 76 L36 70 M64 54 L78 76 L64 70',
      'M42 72 Q50 94 58 72',
    ],
  },
  car: {
    emoji: '🚗',
    steps: [
      'M10 62 H90 V78 H10 Z',
      'M26 62 L36 44 H64 L74 62',
      'M30 72 A8 8 0 1 1 29.9 72 Z M70 72 A8 8 0 1 1 69.9 72 Z',
      'M38 60 L43 49 H49 V60 Z M53 60 V49 H59 L64 60 Z',
    ],
  },
} as const;

type GuideId = keyof typeof GUIDES;
const GUIDE_IDS = Object.keys(GUIDES) as GuideId[];

export function HowToDraw({ color }: { color: string }) {
  const { t } = useAppStore();
  const [guide, setGuide] = useState<GuideId>('house');
  const [step, setStep] = useState(0);
  const steps = GUIDES[guide].steps;
  // A pale chosen color would be hard to see on the white card.
  const ink = color === '#FFFFFF' || color === '#FFC93C' ? colors.primary : color;

  return (
    <View style={s.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.picker}>
        {GUIDE_IDS.map((id) => (
          <Pressable
            key={id}
            onPress={() => {
              setGuide(id);
              setStep(0);
            }}
            style={[s.chip, guide === id && s.chipActive]}
            accessibilityRole="button"
          >
            <Text style={s.chipEmoji}>{GUIDES[id].emoji}</Text>
            <Text style={[s.chipText, guide === id && s.chipTextActive]}>{t(`how.${id}` as TranslationKey)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={s.card}>
        <Svg width={130} height={130} viewBox="0 0 100 100">
          {steps.slice(0, step).map((d, i) => (
            <Path key={i} d={d} stroke="#B9BBCB" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ))}
          <Path d={steps[step]} stroke={ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
        <View style={s.side}>
          <Text style={s.stepLabel}>{t('how.step', { n: String(step + 1), total: String(steps.length) })}</Text>
          <Text style={s.stepHint}>{t(step === steps.length - 1 ? 'how.last' : 'how.hint')}</Text>
          <View style={s.stepButtons}>
            <Pressable
              onPress={() => setStep(step - 1)}
              disabled={step === 0}
              style={[s.stepButton, step === 0 && s.off]}
              accessibilityRole="button"
              accessibilityLabel="<"
            >
              <Text style={s.stepButtonText}>◀</Text>
            </Pressable>
            <Pressable
              onPress={() => setStep(step + 1)}
              disabled={step === steps.length - 1}
              style={[s.stepButton, s.stepNext, step === steps.length - 1 && s.off]}
              accessibilityRole="button"
              accessibilityLabel=">"
            >
              <Text style={[s.stepButtonText, s.stepNextText]}>▶</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 10 },
  picker: { gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 38, borderRadius: 999, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line },
  chipActive: { borderColor: colors.primary, backgroundColor: '#F1ECFF' },
  chipEmoji: { fontSize: 18 },
  chipText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  chipTextActive: { color: colors.primary },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line },
  side: { flex: 1, gap: 8 },
  stepLabel: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  stepHint: { fontSize: 14, fontFamily: fonts.medium, color: colors.inkSoft },
  stepButtons: { flexDirection: 'row', gap: 10 },
  stepButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, borderWidth: 2, borderColor: colors.line },
  stepNext: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepButtonText: { fontSize: 20, color: colors.ink },
  stepNextText: { color: '#FFFFFF' },
  off: { opacity: 0.35 },
});
