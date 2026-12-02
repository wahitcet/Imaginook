import { StyleSheet, Text, View } from 'react-native';

import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK, SHINE_BASE, type CreatureLook } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { ALL_INSTRUMENTS } from '@/music/types';
import { useAppStore } from '@/store/AppStore';
import { shadow } from '@/theme';
import { STICKER_PACKS, type Reward } from './catalog';

export function rewardName(t: (key: TranslationKey) => string, reward: Reward): string {
  switch (reward.kind) {
    case 'part':
      return t(`reward.part.${reward.part}.${reward.option}` as TranslationKey);
    case 'shine':
      return t(`reward.shine.${reward.shine}` as TranslationKey);
    case 'stickers':
      return t(`reward.stickers.${reward.pack}` as TranslationKey);
    case 'instrument':
      return t(`instrument.${reward.instrument}` as TranslationKey);
  }
}

/** A picture of the reward; parts and colors are shown on the child's own friend. */
export function RewardPreview({ reward, size }: { reward: Reward; size: number }) {
  const { friend } = useAppStore();
  const base: CreatureLook = { ...(friend?.look ?? DEFAULT_LOOK), shine: null };
  switch (reward.kind) {
    case 'part':
      return (
        <CreatureView
          look={{ ...base, [reward.part]: reward.option } as CreatureLook}
          size={reward.part === 'eyes' ? size * 0.8 : size}
          focus={reward.part === 'eyes' ? 'face' : 'full'}
        />
      );
    case 'shine':
      return <CreatureView look={{ ...base, shine: reward.shine, color: SHINE_BASE[reward.shine] }} size={size} />;
    case 'stickers':
      return (
        <View style={[s.packGrid, { width: size, height: size * 0.78 }]}>
          {STICKER_PACKS[reward.pack].map((e) => (
            <Text key={e} style={{ fontSize: size / 5.2 }}>
              {e}
            </Text>
          ))}
        </View>
      );
    case 'instrument': {
      const inst = ALL_INSTRUMENTS.find((i) => i.id === reward.instrument);
      return (
        <View style={[s.instrument, { width: size * 0.62, height: size * 0.62, borderRadius: size, backgroundColor: inst?.color }]}>
          <Text style={{ fontSize: size / 3 }}>{inst?.emoji}</Text>
        </View>
      );
    }
  }
}

const s = StyleSheet.create({
  packGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', alignContent: 'center', gap: 2 },
  instrument: { alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#FFFFFF', ...shadow },
});
