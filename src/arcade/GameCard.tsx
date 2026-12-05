import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, shadow } from '@/theme';
import type { ArcadeId } from './games';
import { LEVEL_GAMES, type LevelGameModule } from './levels';

const textShadow = { textShadowColor: 'rgba(27,19,64,0.65)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } };

/**
 * A game's card in the arcade: its first world drawn as cover art, the title and the stars won so far.
 * Cards pop in one after another.
 */
export function GameCard({
  id,
  title,
  emoji,
  color,
  stars,
  total,
  best,
  index,
  onPress,
}: {
  id: ArcadeId;
  title: string;
  emoji: string;
  color: string;
  stars: number;
  total: number;
  best: number;
  index: number;
  onPress: () => void;
}) {
  const info = LEVEL_GAMES[id];
  const [mod, setMod] = useState<LevelGameModule | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [appear] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let alive = true;
    info?.load().then((m) => alive && setMod(m));
    return () => {
      alive = false;
    };
  }, [info]);

  useEffect(() => {
    Animated.spring(appear, { toValue: 1, delay: index * 70, friction: 6, tension: 80, useNativeDriver: true }).start();
  }, [appear, index]);

  const Cover = mod?.Cover;
  return (
    <Animated.View
      style={[
        s.wrap,
        { opacity: appear, transform: [{ scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] },
      ]}
    >
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [s.card, { backgroundColor: color }, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={title}
        onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width > 0 && height > 0) setSize({ width, height }); }}
      >
        {Cover && size ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Cover world={0} width={size.width} height={size.height} />
          </View>
        ) : (
          <Text style={s.emoji}>{emoji}</Text>
        )}
        <View pointerEvents="none" style={s.shade} />
        <View pointerEvents="none" style={s.text}>
          <Text style={s.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={s.row}>
            {total > 0 && <Text style={s.badge}>⭐ {stars}/{total}</Text>}
            <Text style={s.badge}>🏆 {best}</Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { flexBasis: '45%', flexGrow: 1, minWidth: 150 },
  card: { aspectRatio: 0.95, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'flex-end', ...shadow },
  emoji: { position: 'absolute', top: 18, alignSelf: 'center', fontSize: 56 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%', backgroundColor: 'rgba(27,19,64,0.28)' },
  text: { padding: 12, gap: 4 },
  title: { fontSize: 21, fontFamily: fonts.bold, color: '#FFFFFF', ...textShadow },
  row: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge: {
    fontSize: 13,
    fontFamily: fonts.bold,
    color: colors.ink,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pressed: { transform: [{ scale: 0.96 }] },
});
