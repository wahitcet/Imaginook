import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui';
import type { Lang } from '@/i18n';
import { useAppStore } from '@/store/AppStore';
import { colors, radius, fonts } from '@/theme';

// TODO(phase 5): put this screen behind a parental gate, as Google Play's Families policy expects.
export default function Settings() {
  const { t, language, setLanguage } = useAppStore();

  const options: { value: Lang | null; label: string }[] = [
    { value: null, label: `📱 ${t('settings.auto')}` },
    { value: 'tr', label: '🇹🇷 Türkçe' },
    { value: 'en', label: '🇬🇧 English' },
  ];

  return (
    <Screen title={t('settings.title')}>
      <View style={s.content}>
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
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, gap: 10 },
  label: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink, marginBottom: 4 },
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
});
