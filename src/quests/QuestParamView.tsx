import { StyleSheet, Text, View } from 'react-native';

import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK, TRAIT_EMOJI, type CreatureLook } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { SongThumb } from '@/music/MusicCanvas';
import { INSTRUMENT_COLOR, INSTRUMENTS, newSong } from '@/music/types';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts } from '@/theme';
import type { QuestParam } from './quests';

/** Shows what a quest asks for: the part, color, sticker or instruments. */
export function QuestParamView({ param }: { param: QuestParam }) {
  const { t, friend } = useAppStore();
  if (!param) return null;
  const base: CreatureLook = { ...(friend?.look ?? DEFAULT_LOOK), shine: null };

  switch (param.kind) {
    case 'part':
      return (
        <View style={s.thumb}>
          <CreatureView look={{ ...base, [param.part]: param.option } as CreatureLook} size={param.face ? 64 : 84} focus={param.face ? 'face' : 'full'} />
        </View>
      );
    case 'color':
      return <View style={[s.swatch, { backgroundColor: param.color }]} />;
    case 'emoji':
      return <Text style={s.emoji}>{param.emoji}</Text>;
    case 'habitat':
      return (
        <Text style={s.chip}>
          {TRAIT_EMOJI[param.id]} {t(`habitat.${param.id}` as TranslationKey)}
        </Text>
      );
    case 'instruments':
      return (
        <View style={s.row}>
          {param.ids.map((id) => (
            <Text key={id} style={[s.chip, { backgroundColor: INSTRUMENT_COLOR[id], color: '#FFFFFF' }]}>
              {INSTRUMENTS.find((i) => i.id === id)?.emoji} {t(`instrument.${id}`)}
            </Text>
          ))}
        </View>
      );
    case 'template':
      return <SongThumb song={newSong('', param.id)} width={96} />;
  }
}

const s = StyleSheet.create({
  thumb: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 2, alignSelf: 'flex-start' },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: '#FFFFFF' },
  emoji: { fontSize: 40 },
  row: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
    fontSize: 15,
    fontFamily: fonts.bold,
    color: colors.ink,
  },
});
