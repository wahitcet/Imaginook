import { useImperativeHandle, useMemo, useState, type Ref } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT, CreatureView } from '@/creatures/CreatureView';
import type { CreatureLook } from '@/creatures/types';
import { fonts } from '@/theme';
import type { Actor } from './runner';
import { DIR_STEP, ITEM_EMOJI, WATERED_EMOJI, cellKey, type Item, type World } from './types';

type Props = {
  world: World;
  items: Record<string, Item>;
  watered: string[];
  look: CreatureLook;
  width: number;
  /** Tapping the creature (starts its "when tapped" scripts). */
  onTapCreature?: () => void;
  /** When set, squares can be tapped to change the stage. */
  onCellPress?: (x: number, y: number) => void;
  ref?: Ref<Actor & { reset: () => void }>;
};

const run = (anim: Animated.CompositeAnimation) => new Promise<void>((resolve) => anim.start(() => resolve()));

export function Stage({ world, items, watered, look, width, onTapCreature, onCellPress, ref }: Props) {
  const cell = Math.floor(width / world.cols);
  const size = cell * 0.86;
  const tall = size * CREATURE_ASPECT;
  const [pos] = useState(() => new Animated.ValueXY({ x: world.start[0], y: world.start[1] }));
  const [hop] = useState(() => new Animated.Value(0));
  const [turn] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(1));
  const [bubble, setBubble] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      moveTo: (x, y, ms) =>
        run(
          Animated.timing(pos, {
            toValue: { x, y },
            duration: ms,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ),
      bump: async (x, y, dir, ms) => {
        const [dx, dy] = DIR_STEP[dir];
        const from = { x, y };
        await run(
          Animated.sequence([
            Animated.timing(pos, {
              toValue: { x: from.x + dx * 0.22, y: from.y + dy * 0.22 },
              duration: ms * 0.4,
              useNativeDriver: true,
            }),
            Animated.timing(pos, {
              toValue: from,
              duration: ms * 0.4,
              easing: Easing.bounce,
              useNativeDriver: true,
            }),
          ]),
        );
      },
      act: async (kind, ms) => {
        if (kind === 'jump') {
          await run(
            Animated.sequence([
              Animated.timing(hop, {
                toValue: 1,
                duration: ms / 2,
                easing: Easing.out(Easing.quad),
                useNativeDriver: true,
              }),
              Animated.timing(hop, {
                toValue: 0,
                duration: ms / 2,
                easing: Easing.in(Easing.quad),
                useNativeDriver: true,
              }),
            ]),
          );
        } else if (kind === 'spin') {
          turn.setValue(0);
          await run(
            Animated.timing(turn, {
              toValue: 4,
              duration: ms,
              easing: Easing.inOut(Easing.quad),
              useNativeDriver: true,
            }),
          );
          turn.setValue(0);
        } else {
          const beat = ms / 6;
          const wiggle = (to: number, up: number) =>
            Animated.parallel([
              Animated.timing(turn, {
                toValue: to,
                duration: beat,
                useNativeDriver: true,
              }),
              Animated.timing(hop, {
                toValue: up,
                duration: beat,
                useNativeDriver: true,
              }),
            ]);
          await run(Animated.sequence([wiggle(-0.35, 0.3), wiggle(0.35, 0), wiggle(-0.35, 0.3), wiggle(0.35, 0), wiggle(-0.35, 0.3), wiggle(0, 0)]));
        }
      },
      scaleTo: (s, ms) =>
        run(
          Animated.spring(scale, {
            toValue: s,
            speed: 14,
            bounciness: 10,
            useNativeDriver: true,
          }),
        ).then(() => new Promise((r) => setTimeout(r, ms / 3))),
      setColor,
      say: setBubble,
      reset: () => {
        pos.stopAnimation();
        pos.setValue({ x: world.start[0], y: world.start[1] });
        hop.setValue(0);
        turn.setValue(0);
        scale.setValue(1);
        setBubble(null);
        setColor(null);
      },
    }),
    [pos, hop, turn, scale, world.start],
  );

  const tiles = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    for (let y = 0; y < world.rows; y++) for (let x = 0; x < world.cols; x++) out.push({ x, y });
    return out;
  }, [world.cols, world.rows]);

  const translateX = pos.x.interpolate({
    inputRange: [0, 1],
    outputRange: [(cell - size) / 2, (cell - size) / 2 + cell],
  });
  const translateY = Animated.add(
    pos.y.interpolate({
      inputRange: [0, 1],
      outputRange: [cell * 0.96 - tall, cell * 0.96 - tall + cell],
    }),
    hop.interpolate({ inputRange: [0, 1], outputRange: [0, -cell * 0.55] }),
  );
  const rotate = turn.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-90deg', '90deg'],
  });
  const shownLook = color ? { ...look, color, shine: null } : look;

  return (
    <View style={[s.stage, { width: cell * world.cols, height: cell * world.rows }]}>
      {tiles.map(({ x, y }) => {
        const key = cellKey(x, y);
        const item = items[key];
        const start = onCellPress && world.start[0] === x && world.start[1] === y;
        const tile = (
          <>
            {item && (
              <Text style={[s.item, { fontSize: cell * 0.5 }, item === 'star' && s.star]}>
                {item === 'flower' && watered.includes(key) ? WATERED_EMOJI : ITEM_EMOJI[item]}
              </Text>
            )}
            {start && <View style={s.startMark} />}
          </>
        );
        const style = [s.tile, { left: x * cell, top: y * cell, width: cell, height: cell }, (x + y) % 2 === 0 ? s.tileA : s.tileB];
        return onCellPress ? (
          <Pressable key={key} onPress={() => onCellPress(x, y)} style={style}>
            {tile}
          </Pressable>
        ) : (
          <View key={key} style={style}>
            {tile}
          </View>
        );
      })}
      <Animated.View
        pointerEvents={onCellPress ? 'none' : 'box-none'}
        style={[
          s.actor,
          {
            width: size,
            height: tall,
            transform: [{ translateX }, { translateY }, { rotate }, { scale }],
          },
        ]}
      >
        <Pressable onPress={onTapCreature} disabled={!onTapCreature} hitSlop={10}>
          <CreatureView look={shownLook} size={size} />
        </Pressable>
        {bubble !== null && (
          <View style={[s.bubble, { bottom: tall * 0.92, minWidth: cell * 1.2 }]} pointerEvents="none">
            <Text style={s.bubbleText}>{bubble}</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  stage: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#CDEBB0',
    alignSelf: 'center',
  },
  tile: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileA: { backgroundColor: '#CDEBB0' },
  tileB: { backgroundColor: '#BFE3A0' },
  item: { textAlign: 'center' },
  star: { textShadowColor: 'rgba(255,201,60,0.9)', textShadowRadius: 10 },
  startMark: {
    position: 'absolute',
    bottom: 3,
    width: '60%',
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(43,45,66,0.25)',
  },
  actor: { position: 'absolute', left: 0, top: 0, alignItems: 'center' },
  bubble: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 200,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: '#2B2D42',
  },
  bubbleText: {
    fontSize: 15,
    fontFamily: fonts.bold,
    color: '#2B2D42',
    textAlign: 'center',
  },
});
