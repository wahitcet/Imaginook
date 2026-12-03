import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { SongThumb } from '@/music/MusicCanvas';
import { useAppStore } from '@/store/AppStore';
import { useSongStore } from '@/store/SongStore';
import { colors, fonts, radius } from '@/theme';

/** Picks a Sound Painter song to play softly behind a story or one of its pages. */
export function SongPicker({
  value,
  onChange,
  noneLabel,
  noneEmoji = '🔇',
}: {
  value: string | null;
  onChange: (songId: string | null) => void;
  /** What choosing no song here means (by default: silence). */
  noneLabel?: string;
  noneEmoji?: string;
}) {
  const { t } = useAppStore();
  const { songs } = useSongStore();

  if (songs.length === 0) return <Text style={s.empty}>{t('editor.noSongs')}</Text>;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      <Pressable onPress={() => onChange(null)} style={[s.item, s.none, value === null && s.selected]} accessibilityRole="button">
        <Text style={s.noneEmoji}>{noneEmoji}</Text>
        <Text style={s.title}>{noneLabel ?? t('editor.noSong')}</Text>
      </Pressable>
      {songs.map((song) => (
        <Pressable
          key={song.id}
          onPress={() => onChange(song.id)}
          style={[s.item, value === song.id && s.selected]}
          accessibilityRole="button"
          accessibilityState={{ selected: value === song.id }}
        >
          <SongThumb song={song} width={96} />
          <Text style={s.title} numberOfLines={1}>
            {song.title}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { gap: 10, paddingVertical: 4 },
  item: { width: 112, alignItems: 'center', gap: 6, padding: 6, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 3, borderColor: colors.line },
  none: { justifyContent: 'center' },
  noneEmoji: { fontSize: 32 },
  selected: { borderColor: colors.coral, backgroundColor: '#FFF0EE' },
  title: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  empty: { fontSize: 15, fontFamily: fonts.medium, color: colors.inkSoft },
});
