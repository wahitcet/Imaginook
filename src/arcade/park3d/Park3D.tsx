/* eslint-disable react/no-unknown-property -- three.js props (react-three-fiber), not DOM attributes */
import { Canvas } from '@react-three/fiber';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, LogBox, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEFAULT_LOOK } from '@/creatures/types';
import { dayKey } from '@/quests/quests';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';
import { playSfx, releaseGameAudio, startMusic, stopMusic, warmUpSfx } from '../audio';
import { PlayTimeUp } from '../PlayTimeUp';
import { THEMES } from '../tycoon/config';
import { Joystick } from '../world3d/Joystick';
import { PARKS, type ParkKind } from './defs';
import { EMPTY_PARK_CHAIN, loadParkChain, saveParkChain, type ParkChainSave } from './save';
import { BoothCoins, CameraRig, Driver, FlyingCoins, GroundFor, Hero, Lights, LitterView, Pads, Rides, SlotMarks, StaffView, StandView, Visitors } from './scene';
import { ParkSim, type Vec } from './sim';

// react-three-fiber still uses THREE.Clock; three warns about it on every load. Nothing to do on our side.
LogBox.ignoreLogs(['THREE.Clock: This module has been deprecated']);

/** The 3D Lunapark or Water Park chain: walk with the joystick, sell tickets, run rides, hire staff, grow, open new parks. */
export function Park3D({ kind }: { kind: ParkKind }) {
  const VENUES = PARKS[kind];
  const { t, friend, playLeft, addPlayTime, setLastGame } = useAppStore();
  const look = friend?.look ?? DEFAULT_LOOK;
  const [chain, setChain] = useState<ParkChainSave | null>(null);
  const [opened, setOpened] = useState<number | null>(null);
  const [places, setPlaces] = useState(false);
  const timeUp = playLeft(dayKey()) <= 0;

  useEffect(() => {
    setLastGame(kind);
    loadParkChain(kind).then(setChain);
    warmUpSfx(['coin', 'tap', 'power', 'star', 'whoosh', 'spring']);
    return () => releaseGameAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFocusEffect(useCallback(() => stopMusic, []));

  const venueIndex = chain ? Math.min(chain.current, chain.unlocked - 1, VENUES.length - 1) : 0;
  const venue = VENUES[venueIndex];

  // A new sim whenever the venue changes; the chain's coins and that venue's purchases go into it.
  // Only the venue and the first load make a new sim: later chain saves must not reset the running game.
  const loaded = chain !== null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sim = useMemo(() => (chain ? new ParkSim(venue, kind, chain.coins, chain.parks[venue.id]) : null), [venue, loaded]);

  const store = useCallback(
    (next: Partial<ParkChainSave>) => {
      if (!sim) return;
      setChain((c) => {
        const merged: ParkChainSave = { ...(c ?? EMPTY_PARK_CHAIN), coins: sim.coins, parks: { ...(c ?? EMPTY_PARK_CHAIN).parks, [venue.id]: sim.save() }, ...next };
        saveParkChain(kind, merged);
        return merged;
      });
    },
    [sim, venue.id, kind],
  );

  useEffect(() => {
    if (!sim) return;
    startMusic(`park3d-${kind}-${venue.id}`, THEMES[kind][venueIndex % THEMES[kind].length].music);
  }, [sim, venue.id, venueIndex, kind]);

  // Writes progress a moment after it changes, and watches for the next venue's pad.
  const savedVersion = useRef(-1);
  useEffect(() => {
    if (!sim) return;
    const timer = setInterval(() => {
      if (sim.nextOpened && opened === null) {
        sim.nextOpened = false;
        const next = Math.min(VENUES.length - 1, venueIndex + 1);
        store({ unlocked: Math.max(chain?.unlocked ?? 1, next + 1) });
        setOpened(next);
        playSfx('power');
      } else if (sim.saveVersion !== savedVersion.current) {
        savedVersion.current = sim.saveVersion;
        store({});
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [sim, store, opened, venueIndex, chain?.unlocked, VENUES.length]);

  // Save on the way out too.
  const storeRef = useRef(store);
  useEffect(() => {
    storeRef.current = store;
  }, [store]);
  useEffect(() => () => storeRef.current({}), []);

  useEffect(() => {
    if (timeUp) return;
    const timer = setInterval(() => addPlayTime(5, dayKey()), 5000);
    return () => clearInterval(timer);
  }, [timeUp, addPlayTime]);

  const stick = useRef<Vec>({ x: 0, z: 0 });
  const paused = useRef(false);
  useEffect(() => {
    paused.current = timeUp || opened !== null || places;
  }, [timeUp, opened, places]);
  const onStick = useCallback((x: number, z: number) => {
    stick.current = { x, z };
  }, []);
  const [walked, setWalked] = useState(false);

  // On the web the arrow keys and WASD walk too.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const down = new Set<string>();
    const update = () => {
      const x = (down.has('right') ? 1 : 0) - (down.has('left') ? 1 : 0);
      const z = (down.has('down') ? 1 : 0) - (down.has('up') ? 1 : 0);
      stick.current = { x, z };
      if (x || z) setWalked(true);
    };
    const KEYS: Record<string, string> = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
    const onDown = (e: KeyboardEvent) => {
      const d = KEYS[e.key];
      if (!d) return;
      down.add(d);
      update();
    };
    const onUp = (e: KeyboardEvent) => {
      const d = KEYS[e.key];
      if (!d) return;
      down.delete(d);
      update();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);
  const onFirstMove = useCallback(() => setWalked(true), []);

  const goTo = (index: number) => {
    store({ current: index });
    setOpened(null);
    setPlaces(false);
  };

  if (!chain || !sim) {
    return (
      <View style={[s.screen, s.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <Canvas key={venue.id} camera={{ fov: 42, near: 0.5, far: 120, position: [0, 13, 18] }} style={StyleSheet.absoluteFill}>
        <color attach="background" args={[venue.theme.sky]} />
        <Driver sim={sim} stick={stick} paused={paused} onSfx={playSfx} />
        <CameraRig sim={sim} />
        <Lights />
        <GroundFor sim={sim} />
        <SlotMarks sim={sim} />
        <Rides sim={sim} />
        <StandView sim={sim} />
        <BoothCoins sim={sim} />
        <LitterView sim={sim} />
        <Pads sim={sim} />
        <Visitors sim={sim} />
        <StaffView sim={sim} />
        <Hero sim={sim} look={look} />
        <FlyingCoins sim={sim} />
      </Canvas>

      <Joystick onStick={onStick} onFirstMove={onFirstMove} />

      <SafeAreaView style={s.hudTop} edges={['top', 'left', 'right']} pointerEvents="box-none">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/arcade'))}
          style={({ pressed }) => [s.round, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={8}
        >
          <Text style={s.roundText}>←</Text>
        </Pressable>
        <Hud sim={sim} />
        <Pressable onPress={() => setPlaces(true)} style={({ pressed }) => [s.round, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={t('diner3d.places')} hitSlop={8}>
          <Text style={s.roundText}>{kind === 'water' ? '🌊' : '🎡'}</Text>
        </Pressable>
      </SafeAreaView>

      <Text style={s.venueName} pointerEvents="none">
        {t(venue.name)}
      </Text>

      <PadInfo sim={sim} />

      {!walked && (
        <View style={s.hint} pointerEvents="none">
          <Text style={s.hintText}>👆 {t('diner3d.walkHint')}</Text>
        </View>
      )}

      {opened !== null && (
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={s.cardEmoji}>🎉</Text>
            <Text style={s.cardTitle}>{t('diner3d.opened', { name: t(VENUES[opened].name) })}</Text>
            <Pressable onPress={() => goTo(opened)} style={({ pressed }) => [s.button, pressed && s.pressed]} accessibilityRole="button">
              <Text style={s.buttonText}>{t('diner3d.go')}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {places && (
        <Pressable style={s.overlay} onPress={() => setPlaces(false)}>
          <View style={s.card}>
            <Text style={s.cardTitle}>{t('diner3d.places')}</Text>
            {VENUES.map((v, i) => {
              const open = i < chain.unlocked;
              return (
                <Pressable
                  key={v.id}
                  disabled={!open}
                  onPress={() => goTo(i)}
                  style={({ pressed }) => [s.place, { borderColor: v.theme.brand }, i === venueIndex && { backgroundColor: v.theme.brand + '22' }, !open && s.placeLocked, pressed && s.pressed]}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !open, selected: i === venueIndex }}
                >
                  <Text style={s.placeText}>
                    {open ? '' : '🔒 '}
                    {t(v.name)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      )}

      {timeUp && (
        <View style={s.overlay}>
          <PlayTimeUp />
        </View>
      )}
    </View>
  );
}

/** Polls the sim a few times a second for the numbers the overlay shows. */
function usePoll<T extends string | number>(read: () => T, ms = 120): T {
  const [value, setValue] = useState(read);
  const readRef = useRef(read);
  useEffect(() => {
    readRef.current = read;
  });
  useEffect(() => {
    const timer = setInterval(() => setValue(readRef.current()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return value;
}

function Hud({ sim }: { sim: ParkSim }) {
  const coins = usePoll(() => sim.coins);
  return (
    <View style={s.coins}>
      <Text style={s.coinIcon}>🪙</Text>
      <Text style={s.coinText}>{coins}</Text>
    </View>
  );
}

function PadInfo({ sim }: { sim: ParkSim }) {
  const { t } = useAppStore();
  const key = usePoll(() => (sim.onPad ? `${sim.onPad.id}|${sim.onPad.paid}|${sim.onPad.cost}` : ''));
  const full = usePoll(() => (sim.hero.carry.length >= sim.hero.hands ? 1 : 0));
  if (!key) {
    return full ? (
      <View style={s.padInfo} pointerEvents="none">
        <Text style={s.padTitle}>{t('park3d.handsFull')}</Text>
      </View>
    ) : null;
  }
  const pad = sim.pads.find((p) => p.id === key.split('|')[0]);
  if (!pad) return null;
  const k = pad.paid / pad.cost;
  return (
    <View style={s.padInfo} pointerEvents="none">
      <Text style={s.padTitle}>{t(pad.label)}</Text>
      <View style={s.bar}>
        <View style={[s.barFill, { width: `${Math.round(k * 100)}%` }]} />
      </View>
      <Text style={s.padCost}>
        🪙 {pad.paid} / {pad.cost}
      </Text>
      {sim.coins === 0 && pad.paid < pad.cost && <Text style={s.padNeed}>{t('park3d.needCoins')}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE6FF' },
  center: { alignItems: 'center', justifyContent: 'center' },
  hudTop: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 8 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  roundText: { fontSize: 24, color: colors.ink, fontFamily: fonts.bold },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 6, ...shadow },
  coinIcon: { fontSize: 24 },
  coinText: { fontSize: 26, fontFamily: fonts.bold, color: colors.ink, minWidth: 40 },
  venueName: {
    position: 'absolute',
    top: 110,
    alignSelf: 'center',
    fontSize: 18,
    fontFamily: fonts.bold,
    color: '#fff',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowRadius: 6,
    textShadowOffset: { width: 0, height: 2 },
  },
  hint: { position: 'absolute', bottom: 120, alignSelf: 'center', backgroundColor: 'rgba(43,45,66,0.75)', borderRadius: radius.md, paddingHorizontal: 18, paddingVertical: 10 },
  hintText: { color: '#fff', fontSize: 18, fontFamily: fonts.semibold },
  padInfo: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    minWidth: 220,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 10,
    gap: 4,
    ...shadow,
  },
  padTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  padCost: { fontSize: 16, fontFamily: fonts.semibold, color: colors.inkSoft },
  padNeed: { fontSize: 14, fontFamily: fonts.medium, color: colors.coral },
  bar: { width: 180, height: 12, borderRadius: 6, backgroundColor: colors.line, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.mint },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,20,40,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 22, alignItems: 'stretch', gap: 10, minWidth: 260, maxWidth: 360, ...shadow },
  cardEmoji: { fontSize: 54, textAlign: 'center' },
  cardTitle: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  button: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 20, fontFamily: fonts.bold },
  place: { borderWidth: 3, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 16 },
  placeLocked: { opacity: 0.45 },
  placeText: { fontSize: 18, fontFamily: fonts.semibold, color: colors.ink },
});
