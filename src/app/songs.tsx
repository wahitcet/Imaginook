import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BigButton, Screen } from '@/components/ui';
import { SongThumb } from '@/music/MusicCanvas';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { useSongStore } from '@/store/SongStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function SongShelf() {
  const { t } = useAppStore();
  const { target } = useTourContext();
  const { songs } = useSongStore();

  return (
    <Screen title={t('section.sound')} tour="songs">
      <ScrollView contentContainerStyle={s.content}>
        <View ref={target('songs.new')} collapsable={false}>
          <BigButton label={t('song.new')} emoji="🎨" color={colors.coral} onPress={() => router.push('/song/new')} />
        </View>

        <Text style={s.heading}>🎶 {t('song.shelf')}</Text>
        {songs.length === 0 ? (
          <Text style={s.empty}>{t('song.empty')}</Text>
        ) : (
          <View style={s.list}>
            {songs.map((song) => (
              <Pressable
                key={song.id}
                onPress={() => router.push(`/song/${song.id}`)}
                style={({ pressed }) => [s.card, pressed && s.pressed]}
                accessibilityRole="button"
              >
                <SongThumb song={song} width={120} />
                <View style={s.info}>
                  <Text style={s.title} numberOfLines={2}>
                    {song.title}
                  </Text>
                  <Text style={s.play}>▶ {t('song.play')}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  heading: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink, marginTop: 24, marginBottom: 12 },
  empty: { fontSize: 17, fontFamily: fonts.medium, color: colors.inkSoft, lineHeight: 24 },
  list: { gap: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius.md, padding: 10, ...shadow },
  info: { flex: 1, gap: 6 },
  title: { fontSize: 19, fontFamily: fonts.bold, color: colors.ink },
  play: { fontSize: 15, fontFamily: fonts.bold, color: colors.coral },
  pressed: { transform: [{ scale: 0.97 }] },
});
