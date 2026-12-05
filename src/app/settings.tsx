import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { ParentalGate } from '@/components/ParentalGate';
import { Screen } from '@/components/ui';
import type { Lang } from '@/i18n';
import { useAppStore } from '@/store/AppStore';
import { colors, radius, fonts } from '@/theme';
import { useTourContext } from '@/tour/TourProvider';

/** Settings are for grown-ups, so they sit behind the parental gate (Google Play Families policy). */
export default function Settings() {
  const { t, language, setLanguage } = useAppStore();
  const [unlocked, setUnlocked] = useState(false);
  const { speech, setSpeech, resetSeen } = useTourContext();
  const [reset, setReset] = useState(false);

  const options: { value: Lang | null; label: string }[] = [
    { value: null, label: `📱 ${t('settings.auto')}` },
    { value: 'tr', label: '🇹🇷 Türkçe' },
    { value: 'en', label: '🇬🇧 English' },
  ];

  return (
    <Screen title={t('settings.title')}>
      {!unlocked ? (
        <ScrollView contentContainerStyle={s.center}>
          <ParentalGate onPass={() => setUnlocked(true)} />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={s.content}>
          <Text style={s.label}>{t('settings.language')}</Text>
          {options.map((option) => {
            const selected = option.value === language;
            return (
              <Pressable key={option.label} onPress={() => setLanguage(option.value)} style={[s.option, selected && s.optionSelected]}>
                <Text style={s.optionText}>{option.label}</Text>
                {selected && <Text style={s.check}>✓</Text>}
              </Pressable>
            );
          })}

          <Text style={[s.label, s.spaced]}>{t('settings.guide')}</Text>
          <Pressable
            onPress={() => setSpeech(!speech)}
            style={[s.option, speech && s.optionSelected]}
            accessibilityRole="switch"
            accessibilityState={{ checked: speech }}
          >
            <Text style={s.optionText}>🔊 {t('settings.speech')}</Text>
            <Text style={s.check}>{speech ? '✓' : ''}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              resetSeen();
              setReset(true);
            }}
            style={s.option}
            accessibilityRole="button"
          >
            <Text style={s.optionText}>🧭 {t('settings.replayTours')}</Text>
            <Text style={s.check}>↺</Text>
          </Pressable>
          {reset && <Text style={s.version}>{t('settings.toursReset')}</Text>}

          <Text style={[s.label, s.spaced]}>{t('settings.about')}</Text>
          <Pressable onPress={() => router.push('/privacy')} style={s.option} accessibilityRole="button">
            <Text style={s.optionText}>🛡️ {t('settings.privacy')}</Text>
            <Text style={s.check}>›</Text>
          </Pressable>
          <Text style={s.version}>Imaginook {Constants.expoConfig?.version ?? ''}</Text>
        </ScrollView>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  center: { flexGrow: 1, justifyContent: 'center' },
  content: { padding: 16, gap: 10 },
  label: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink, marginBottom: 4 },
  spaced: { marginTop: 16 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 18,
    borderWidth: 3,
    borderColor: colors.line,
  },
  optionSelected: { borderColor: colors.primary },
  optionText: { fontSize: 19, fontFamily: fonts.bold, color: colors.ink },
  check: { fontSize: 22, fontFamily: fonts.bold, color: colors.primary },
  version: { fontSize: 14, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center', marginTop: 16 },
});
