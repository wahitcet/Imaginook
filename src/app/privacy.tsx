import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui';
import { PRIVACY, PRIVACY_UPDATED } from '@/legal/privacy';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius } from '@/theme';

export default function Privacy() {
  const { lang } = useAppStore();
  const policy = PRIVACY[lang];

  return (
    <Screen title={policy.title}>
      <ScrollView contentContainerStyle={s.content}>
        {policy.sections.map((section) => (
          <View key={section.heading} style={s.section}>
            <Text style={s.heading}>{section.heading}</Text>
            <Text style={s.body}>{section.body}</Text>
          </View>
        ))}
        <Text style={s.updated}>{PRIVACY_UPDATED}</Text>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  section: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, gap: 6 },
  heading: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  body: { fontSize: 16, lineHeight: 23, fontFamily: fonts.regular, color: colors.ink },
  updated: { fontSize: 13, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center' },
});
