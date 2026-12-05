import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TranslationKey } from '@/i18n';
import { colors, fonts } from '@/theme';
import type { Speed } from './runner';

const SPEEDS: Speed[] = ['slow', 'normal', 'fast'];
const SPEED_EMOJI: Record<Speed, string> = {
  slow: '🐢',
  normal: '🚶',
  fast: '🐇',
};

type Props = {
  t: (key: TranslationKey, params?: Record<string, string>) => string;
  active: boolean;
  onPlay: () => void;
  onReset: () => void;
  speed: Speed;
  onSpeed: (speed: Speed) => void;
  extra?: ReactNode;
  counter?: { used: number; max: number };
};

export function CodeControls({ t, active, onPlay, onReset, speed, onSpeed, extra, counter }: Props) {
  const over = counter && counter.used > counter.max;
  return (
    <View style={s.row}>
      <Pressable onPress={onPlay} style={({ pressed }) => [s.play, active && s.stop, pressed && s.pressed]} accessibilityRole="button">
        <Text style={s.playText}>{active ? `⏹ ${t('code.stop')}` : `🚩 ${t('code.run')}`}</Text>
      </Pressable>
      <Pressable onPress={onReset} style={({ pressed }) => [s.tool, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={t('code.reset')}>
        <Text style={s.toolText}>↺</Text>
      </Pressable>
      <Pressable
        onPress={() => onSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
        style={({ pressed }) => [s.tool, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={t(`tempo.${speed}`)}
      >
        <Text style={s.toolText}>{SPEED_EMOJI[speed]}</Text>
      </Pressable>
      {extra}
      {counter && (
        <View style={[s.counter, over && s.counterOver]}>
          <Text style={[s.counterText, over && s.counterTextOver]}>
            🧱 {counter.used}/{counter.max}
          </Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  play: {
    flex: 1,
    minWidth: 110,
    backgroundColor: colors.mint,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  stop: { backgroundColor: colors.coral },
  playText: { fontSize: 19, fontFamily: fonts.bold, color: colors.ink },
  tool: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.line,
  },
  toolText: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink },
  counter: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
  },
  counterOver: { borderColor: colors.coral, backgroundColor: '#FFE3E3' },
  counterText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  counterTextOver: { color: '#C0392B' },
  pressed: { transform: [{ scale: 0.95 }] },
});
