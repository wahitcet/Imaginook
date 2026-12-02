import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui';
import { SongThumb } from '@/music/MusicCanvas';
import { TEMPLATE_EMOJI, TEMPLATES, newSong, type TemplateId } from '@/music/types';
import { useAppStore } from '@/store/AppStore';
import { useSongStore } from '@/store/SongStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function NewSong() {
  const { t, friend } = useAppStore();
  const { createSong } = useSongStore();

  const start = (template: TemplateId | null) => {
    const title = friend ? t('song.defaultTitle', { name: friend.name }) : t('song.new');
    const song = newSong(title, template);
    createSong(song);
    router.replace(`/song/${song.id}`);
  };

  return (
    <Screen title={t('song.new')}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.question}>{t('song.pickStart')}</Text>

        <Pressable onPress={() => start(null)} style={({ pressed }) => [s.blank, pressed && s.pressed]} accessibilityRole="button">
          <Text style={s.blankEmoji}>✨</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.cardTitle}>{t('song.blank')}</Text>
            <Text style={s.cardHint}>{t('song.blankHint')}</Text>
          </View>
        </Pressable>

        <View style={s.grid}>
          {TEMPLATES.map((id) => (
            <Pressable key={id} onPress={() => start(id)} style={({ pressed }) => [s.card, pressed && s.pressed]} accessibilityRole="button">
              <SongThumb song={{ ...newSong('', id) }} width={140} />
              <Text style={s.cardTitle}>
                {TEMPLATE_EMOJI[id]} {t(`template.${id}`)}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  question: { fontSize: 24, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  blank: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius.lg, padding: 18, borderWidth: 3, borderColor: colors.coral, ...shadow },
  blankEmoji: { fontSize: 40 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  card: { width: 164, backgroundColor: colors.card, borderRadius: radius.md, padding: 10, alignItems: 'center', gap: 8, ...shadow },
  cardTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  cardHint: { fontSize: 14, fontFamily: fonts.medium, color: colors.inkSoft },
  pressed: { transform: [{ scale: 0.96 }] },
});
