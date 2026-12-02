import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { CreatureView } from '@/creatures/CreatureView';
import {
  ACCESSORIES,
  ARMS,
  BODIES,
  BROWS,
  CHEEKS,
  DEFAULT_LOOK,
  EYES,
  LEGS,
  MOUTHS,
  NOSES,
  PATTERNS,
  TAILS,
  TOPS,
  PREMIUM_PARTS,
  SHINES,
  WINGS,
  type CreatureLook,
} from '@/creatures/types';
import { colors, fonts } from '@/theme';

/**
 * Developer-only page that draws every creature part large, for checking the artwork.
 * Open /dev-gallery in a development build; release builds redirect home.
 */
const SECTIONS: { key: keyof CreatureLook; options: readonly string[]; face?: boolean }[] = [
  { key: 'body', options: BODIES },
  { key: 'legs', options: LEGS },
  { key: 'arms', options: ARMS },
  { key: 'pattern', options: PATTERNS },
  { key: 'eyes', options: EYES, face: true },
  { key: 'brows', options: BROWS, face: true },
  { key: 'nose', options: NOSES, face: true },
  { key: 'mouth', options: MOUTHS, face: true },
  { key: 'cheeks', options: CHEEKS, face: true },
  { key: 'top', options: TOPS },
  { key: 'wings', options: WINGS },
  { key: 'tail', options: TAILS },
  { key: 'accessory', options: ACCESSORIES },
];

const BASE: CreatureLook = { ...DEFAULT_LOOK, top: 'none', arms: 'none' };

export default function DevGallery() {
  if (!__DEV__) return <Redirect href="/" />;

  return (
    <ScrollView contentContainerStyle={s.page}>
      {/* The app icon is made from this drawing (see scripts in the phase 5 notes). */}
      <View nativeID="icon-art" style={s.cell}>
        <CreatureView look={DEFAULT_LOOK} size={200} />
      </View>
      <View style={s.section}>
        <Text style={s.title}>premium</Text>
        <View style={s.row}>
          {PREMIUM_PARTS.map(([key, option]) => (
            <View key={key + option} style={s.cell}>
              <CreatureView look={{ ...BASE, [key]: option } as CreatureLook} size={200} />
              <Text style={s.label}>{key}:{option}</Text>
            </View>
          ))}
          {SHINES.map((shine) => (
            <View key={shine} style={s.cell}>
              <CreatureView look={{ ...BASE, arms: 'stubby', tail: 'dragon', shine }} size={200} />
              <Text style={s.label}>shine:{shine}</Text>
            </View>
          ))}
        </View>
      </View>
      {SECTIONS.map((section) => (
        <View key={section.key} style={s.section}>
          <Text style={s.title}>{section.key}</Text>
          <View style={s.row}>
            {section.options.map((option) => (
              <View key={option} style={s.cell}>
                <CreatureView look={{ ...BASE, [section.key]: option } as CreatureLook} size={section.face ? 150 : 200} focus={section.face ? 'face' : 'full'} />
                <Text style={s.label}>{option}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, backgroundColor: colors.bg },
  section: { marginBottom: 16 },
  title: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink, marginBottom: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { backgroundColor: colors.card, borderRadius: 16, padding: 6, alignItems: 'center' },
  label: { fontSize: 14, fontFamily: fonts.semibold, color: colors.inkSoft },
});
