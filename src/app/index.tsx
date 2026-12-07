import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playSfx } from '@/arcade/audio';
import { ARCADE, isArcadeId } from '@/arcade/games';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { HomeScene } from '@/home/HomeScene';
import { Icon, type HomeIcon } from '@/home/icons';
import type { TranslationKey } from '@/i18n';
import { dayKey } from '@/quests/quests';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts } from '@/theme';

type DockItem = { label: TranslationKey; icon: HomeIcon; color: string; shade: string; go: () => void };

/**
 * The home screen is a place, not a menu: the creature stands in a living meadow and one big PLAY button takes the
 * child straight into a game. Everything else waits in the dock at the bottom.
 */
export default function Home() {
  const { t, friend, stars, quests, lastGame, ensureStarter } = useAppStore();
  // The real size of the screen area (the window size can leave out Android's edge-to-edge navigation bar).
  const win = useWindowDimensions();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const width = size?.width ?? win.width;
  const height = size?.height ?? win.height;
  const insets = useSafeAreaInsets();
  const wide = width > height;

  // No forced Creature Lab before playing: a ready-made friend is there from the start.
  useEffect(() => {
    if (!friend) ensureStarter(t('home.starterName'));
  }, [friend, ensureStarter, t]);

  const look = friend?.look ?? DEFAULT_LOOK;
  const questsDone = quests.day === dayKey() ? quests.done.length : 0;
  const game = ARCADE.find((g) => g.id === lastGame) ?? ARCADE[0];
  const gameId = lastGame && isArcadeId(lastGame) ? lastGame : 'runner';

  // Layout: on a wide tablet the creature stands left and PLAY sits right; on a tall screen they stack.
  const groundY = Math.round(wide ? height * 0.78 : height * 0.6);
  const creatureSize = Math.round(Math.min(wide ? 230 : 180, (wide ? height : width) * 0.42));
  const playW = Math.round(Math.min(wide ? 400 : 300, width * (wide ? 0.34 : 0.78)));
  const playH = Math.round(playW * (wide ? 0.45 : 0.4));

  const dock: DockItem[] = [
    { label: 'home.dock.games', icon: 'games', color: colors.coral, shade: '#D94848', go: () => router.push('/arcade') },
    { label: 'home.dock.creature', icon: 'creature', color: colors.primary, shade: '#5A3FE0', go: () => router.push(friend ? `/creature/${friend.id}` : '/lab') },
    { label: 'home.dock.draw', icon: 'draw', color: colors.pink, shade: '#E06AA5', go: () => router.push('/stories') },
    { label: 'home.dock.music', icon: 'music', color: colors.mint, shade: '#22B577', go: () => router.push('/songs') },
    { label: 'home.dock.code', icon: 'code', color: colors.sky, shade: '#2AA6CC', go: () => router.push('/code') },
  ];
  // Narrow screens: five equal slots across the dock, so nothing spills off the edge.
  const dockSlot = wide ? 96 : Math.floor((width - 24 - 20) / 5);
  const dockButton = wide ? 76 : Math.min(56, dockSlot - 12);

  return (
    <View
      style={s.screen}
      onLayout={(e) => {
        const l = e.nativeEvent.layout;
        if (l.width > 0 && l.height > 0 && (l.width !== size?.width || l.height !== size?.height)) setSize({ width: l.width, height: l.height });
      }}
    >
      <HomeScene width={width} height={height} groundY={groundY} />

      <View style={[s.topBar, { top: insets.top + 8, left: insets.left + 16, right: insets.right + 16 }]}>
        <Text style={[s.logo, !wide && s.logoSmall]} accessibilityRole="header">
          Imaginook
        </Text>
        <View style={s.topRight}>
          <RoundButton icon="gallery" label={t('home.gallery')} onPress={() => router.push('/gallery')} />
          <Pressable onPress={() => router.push('/quests')} style={({ pressed }) => [s.pill, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={t('home.quests')}>
            <Icon name="quests" size={22} color={colors.inkSoft} />
            <Text style={s.pillText}>{questsDone}/3</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/treasure')} style={({ pressed }) => [s.pill, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={t('home.treasure')}>
            <Icon name="star" size={24} />
            <Text style={s.pillText}>{stars}</Text>
          </Pressable>
          <RoundButton icon="gear" label={t('settings.title')} onPress={() => router.push('/settings')} />
        </View>
      </View>

      <Creature
        look={look}
        size={creatureSize}
        groundY={groundY}
        left={wide ? width * 0.25 - creatureSize / 2 : width / 2 - creatureSize / 2}
        say={t('home.letsPlay')}
        onPet={() => friend && router.push(`/creature/${friend.id}`)}
      />

      <View
        style={[
          s.playArea,
          wide
            ? { left: width * 0.5, width: width * 0.45, top: height * 0.24 }
            : { left: 0, right: 0, top: groundY + 34 },
        ]}
      >
        <PlayButton width={playW} height={playH} label={t('home.play')} onPress={() => router.push(`/arcade/${gameId}?quick=1`)} />
        <View style={s.chip}>
          <Text style={s.chipEmoji}>{game.emoji}</Text>
          <Text style={s.chipText}>{t(game.title)}</Text>
        </View>
      </View>

      <View style={[s.dockRow, { bottom: insets.bottom + 16 }]} pointerEvents="box-none">
      <View style={[s.dock, { gap: wide ? 18 : 0, paddingHorizontal: wide ? 22 : 10 }, !wide && { width: width - 24 }]}>
        {dock.map((d) => (
          <Pressable
            key={d.label}
            onPress={() => {
              playSfx('tap');
              d.go();
            }}
            style={({ pressed }) => [s.dockItem, { width: dockSlot }, pressed && s.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t(d.label)}
          >
            <View style={[s.dockButton, { width: dockButton, height: dockButton, borderRadius: dockButton * 0.32, backgroundColor: d.color, borderBottomColor: d.shade }]}>
              <Icon name={d.icon} size={dockButton * 0.55} />
            </View>
            <Text style={[s.dockLabel, !wide && s.dockLabelSmall]} numberOfLines={1}>
              {t(d.label)}
            </Text>
          </Pressable>
        ))}
      </View>
      </View>
    </View>
  );
}

function RoundButton({ icon, label, onPress }: { icon: HomeIcon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.round, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <Icon name={icon} size={24} color={colors.inkSoft} />
    </Pressable>
  );
}

/** The friend: hops in place, and jumps for joy when tapped. */
function Creature({ look, size, groundY, left, say, onPet }: { look: typeof DEFAULT_LOOK; size: number; groundY: number; left: number; say: string; onPet: () => void }) {
  const [hop] = useState(() => new Animated.Value(0));
  const [joy] = useState(() => new Animated.Value(0));
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay(700),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [hop]);

  const tap = () => {
    playSfx('jump');
    setHappy(true);
    joy.setValue(0);
    Animated.sequence([
      Animated.timing(joy, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(joy, { toValue: 0, friction: 4, useNativeDriver: true }),
    ]).start(() => setHappy(false));
  };

  const y = Animated.add(
    hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.1] }),
    joy.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.45] }),
  );
  const squash = hop.interpolate({ inputRange: [0, 0.15, 1], outputRange: [1, 0.94, 1.03] });
  const spin = joy.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-12deg'] });

  return (
    <View style={[s.creature, { left, top: groundY - size - 6, width: size }]} pointerEvents="box-none">
      <View style={s.bubble}>
        <Text style={s.bubbleText}>{say}</Text>
        <View style={s.bubbleTail} />
      </View>
      <Pressable onPress={tap} onLongPress={onPet} accessibilityRole="button" accessibilityLabel={say}>
        <Animated.View style={{ transform: [{ translateY: y }, { scaleY: squash }, { rotate: spin }] }}>
          <CreatureView look={happy ? { ...look, eyes: 'sparkle', mouth: 'open' } : look} size={size} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** The star of the screen: big, yellow, gently pulsing, with rings rippling out. */
function PlayButton({ width, height, label, onPress }: { width: number; height: number; label: string; onPress: () => void }) {
  const [pulse] = useState(() => new Animated.Value(0));
  const [ring] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const b = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    a.start();
    b.start();
    return () => {
      a.stop();
      b.stop();
    };
  }, [pulse, ring]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const ringScale = ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] });
  const ringOpacity = ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] });
  const font = Math.round(height * 0.5);

  return (
    <View style={{ width, height }}>
      <Animated.View pointerEvents="none" style={[s.ring, { borderRadius: height / 2, opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
      <Animated.View style={{ flex: 1, transform: [{ scale }] }}>
        <Pressable
          onPress={() => {
            playSfx('go');
            onPress();
          }}
          style={({ pressed }) => [s.play, { borderRadius: height / 2 }, pressed && s.playPressed]}
          accessibilityRole="button"
          accessibilityLabel={label}
        >
          <Icon name="play" size={font * 0.95} />
          <Text style={[s.playText, { fontSize: font, lineHeight: font * 1.15 }]}>{label}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const card = 'rgba(255,255,255,0.92)';

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#8A5A33', overflow: 'hidden' },

  topBar: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 38, fontFamily: fonts.bold, color: '#FFFFFF', textShadowColor: 'rgba(43,45,66,0.3)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  logoSmall: { fontSize: 24 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: card, alignItems: 'center', justifyContent: 'center' },
  pill: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, borderRadius: 22, backgroundColor: card },
  pillText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },

  creature: { position: 'absolute', alignItems: 'center' },
  bubble: { backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 8, marginBottom: 14, shadowColor: '#2B2D42', shadowOpacity: 0.12, shadowRadius: 0, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  bubbleText: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink },
  bubbleTail: { position: 'absolute', bottom: -9, alignSelf: 'center', width: 20, height: 20, borderRadius: 4, backgroundColor: '#FFFFFF', transform: [{ rotate: '45deg' }] },

  playArea: { position: 'absolute', alignItems: 'center', gap: 18 },
  ring: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderWidth: 6, borderColor: '#FFE07A' },
  play: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: '#FFC21A',
    borderBottomWidth: 10,
    borderBottomColor: '#D98A00',
    shadowColor: '#2B2D42',
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  playPressed: { borderBottomWidth: 4, transform: [{ translateY: 6 }] },
  playText: { fontFamily: fonts.bold, color: '#FFFFFF', textShadowColor: '#B86E00', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 0, letterSpacing: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.85)' },
  chipEmoji: { fontSize: 20 },
  chipText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },

  dockRow: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  dock: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderRadius: 30,
    backgroundColor: card,
    shadowColor: '#2B2D42',
    shadowOpacity: 0.12,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  dockItem: { alignItems: 'center', gap: 3 },
  dockButton: { alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5 },
  dockLabel: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  dockLabelSmall: { fontSize: 12 },
  pressed: { transform: [{ scale: 0.94 }] },
});
