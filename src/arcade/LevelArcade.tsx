import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { Bobbing, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { dayKey } from '@/quests/quests';
import { useAppStore, type LevelOutcome } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';
import { playSfx, releaseGameAudio, stopMusic } from './audio';
import { ARCADE, type ArcadeId } from './games';
import { levelOpen, type LevelGameInfo, type LevelGameModule, type LevelResult } from './levels';
import { PlayTimeUp } from './PlayTimeUp';
import { TapHint } from './TapHint';

type Phase = 'menu' | 'countdown' | 'playing' | 'over';

/** An arcade game with worlds and levels: level menu → countdown → play → stars. With `quick` (the home PLAY button) it skips the menu and starts right away. */
export function LevelArcade({ id, info, quick = false }: { id: ArcadeId; info: LevelGameInfo; quick?: boolean }) {
  const { t, friend, arcadeBest, arcadeLevels, finishLevel, playLeft, addPlayTime, setLastGame } = useAppStore();
  const game = ARCADE.find((g) => g.id === id)!;
  const look = friend?.look ?? DEFAULT_LOOK;
  const stars = arcadeLevels[id];
  const total = info.worlds.length * info.perWorld;
  const continuous = !!info.continuous;

  const [mod, setMod] = useState<LevelGameModule | null>(null);
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const [phase, setPhase] = useState<Phase>('menu');
  // From the home PLAY button the menu never shows before the game: a spinner waits until play starts.
  const [waiting, setWaiting] = useState(quick || continuous);
  const firstOpen = useMemo(() => {
    let last = 0;
    for (let i = 0; i < total; i++) if (levelOpen(stars, i)) last = i;
    return last;
    // Only where the menu first opens: later the child moves around freely.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [world, setWorld] = useState(Math.floor(firstOpen / info.perWorld));
  const [level, setLevel] = useState(firstOpen);
  const [round, setRound] = useState(0);
  const [count, setCount] = useState(3);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<{ level: LevelResult; outcome: LevelOutcome } | null>(null);
  // Until a child has won a level here, a tapping hand shows how to play over the first seconds of each try.
  const learning = !(stars ?? []).some((n) => n > 0);
  const timeUp = playLeft(dayKey()) <= 0;

  useEffect(() => {
    let alive = true;
    info.load().then((m) => alive && setMod(m));
    return () => {
      alive = false;
      releaseGameAudio();
    };
  }, [info]);

  // Music belongs to this screen only: it stops as soon as another screen covers it, not only when this one closes.
  useFocusEffect(useCallback(() => stopMusic, []));

  // 3, 2, 1, go!
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (count === 0) {
      playSfx('go');
      const timer = setTimeout(() => setPhase('playing'), 350);
      return () => clearTimeout(timer);
    }
    playSfx('tick');
    const timer = setTimeout(() => setCount((c) => c - 1), 280);
    return () => clearTimeout(timer);
  }, [phase, count]);

  // Play time counts towards the grown-ups' daily limit (if they set one).
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = setInterval(() => addPlayTime(5, dayKey()), 5000);
    return () => clearInterval(timer);
  }, [phase, addPlayTime]);

  const play = (lv: number) => {
    if (!levelOpen(stars, lv) || playLeft(dayKey()) <= 0) return;
    setLastGame(id);
    setWaiting(false);
    playSfx('tap');
    setLevel(lv);
    setWorld(Math.floor(lv / info.perWorld));
    setScore(0);
    setResult(null);
    setCount(3);
    setRound((r) => r + 1);
    setPhase('countdown');
  };

  // The home PLAY button: straight into the level the child is up to, no menu.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!(quick || continuous) || autoStarted.current || !mod || !area) return;
    autoStarted.current = true;
    play(continuous ? 0 : firstOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quick, continuous, mod, area]);

  const onScore = useCallback((n: number) => setScore(n), []);
  const onFinish = useCallback(
    (r: LevelResult) => {
      const outcome = finishLevel(id, level, r.stars, r.score, dayKey());
      setScore(r.score);
      setResult({ level: r, outcome });
      setPhase('over');
    },
    [finishLevel, id, level],
  );

  const worldName = t(info.worlds[Math.floor(level / info.perWorld)].name);
  const labels = useMemo(
    () => ({
      title: continuous ? t(game.title) : `${worldName} ${Math.floor(level / info.perWorld) + 1}-${(level % info.perWorld) + 1}`,
      hints: Object.fromEntries(Object.entries(info.hints).map(([k, key]) => [k, t(key)])),
    }),
    [worldName, level, info, t, continuous, game.title],
  );

  const Game = mod?.Game;
  return (
    <Screen
      title={t(game.title)}
      right={
        <View style={s.pills}>
          {/* Always laid out, only hidden: a header that changes height would resize the game mid-play. */}
          <Text style={[s.pill, !(phase === 'playing' || phase === 'over') && s.hidden]}>⭐ {score}</Text>
        </View>
      }
    >
      <View style={s.area} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width > 0 && height > 0) setArea({ width, height }); }}>
        {!mod || !area || (waiting && phase === 'menu' && !timeUp) ? (
          <View style={s.loading}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <>
            {phase === 'menu' && (
              <Menu
                mod={mod}
                info={info}
                area={area}
                world={world}
                setWorld={setWorld}
                stars={stars}
                best={arcadeBest[id] ?? 0}
                onPlay={play}
                text={t(game.text)}
              />
            )}
            {phase !== 'menu' && (
              // Stays mounted under the game: the game's canvas is see-through until its first frame is drawn,
              // so without the cover the screen flashes blank for a moment when play starts.
              <View style={StyleSheet.absoluteFill}>
                <mod.Cover world={world} width={area.width} height={area.height} />
              </View>
            )}
            {phase === 'countdown' && (
              <View style={s.countLayer}>
                <Text style={s.levelName}>{labels.title}</Text>
                <Bobbing>
                  <CreatureView look={look} size={130} />
                </Bobbing>
                <Text style={s.count}>{count > 0 ? count : t('arcade.go')}</Text>
              </View>
            )}
            {(phase === 'playing' || phase === 'over') && Game && (
              <Game key={round} look={look} width={area.width} height={area.height} level={level} labels={labels} onScore={onScore} onFinish={onFinish} />
            )}
            {phase === 'playing' && learning && <TapHint key={`hint-${round}`} />}
            {phase === 'over' && result && (
              <Result
                result={result}
                look={look}
                score={score}
                hasNext={level + 1 < total}
                continuous={continuous}
                onMenu={() => {
                  playSfx('tap');
                  // A continuous game has no level menu to go back to: leave the game.
                  if (continuous) {
                    if (router.canGoBack()) router.back();
                    else router.replace('/arcade');
                    return;
                  }
                  setWorld(Math.floor(Math.min(total - 1, result.level.cleared ? level + 1 : level) / info.perWorld));
                  setPhase('menu');
                }}
                onAgain={() => play(level)}
                onNext={() => play(level + 1)}
              />
            )}
            {timeUp && phase !== 'playing' && phase !== 'countdown' && (
              <View style={s.overlay}>
                <PlayTimeUp />
              </View>
            )}
          </>
        )}
      </View>
    </Screen>
  );
}

function Menu({
  mod,
  info,
  area,
  world,
  setWorld,
  stars,
  best,
  onPlay,
  text,
}: {
  mod: LevelGameModule;
  info: LevelGameInfo;
  area: { width: number; height: number };
  world: number;
  setWorld: (w: number) => void;
  stars: number[] | undefined;
  best: number;
  onPlay: (level: number) => void;
  text: string;
}) {
  const { t, friend } = useAppStore();
  const look = friend?.look ?? DEFAULT_LOOK;
  const coverH = Math.round(Math.min(area.height * 0.5, area.width * 0.95));
  const first = world * info.perWorld;
  const worldOpen = levelOpen(stars, first);
  const worldStars = Array.from({ length: info.perWorld }, (_, i) => stars?.[first + i] ?? 0).reduce((a, b) => a + b, 0);
  const allStars = (stars ?? []).reduce((a, b) => a + b, 0);
  const total = info.worlds.length * info.perWorld;
  const [nudge] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(world);
  const [message, setMessage] = useState<string | null>(null);

  // Slide the cover out and the next world in.
  const go = (dir: -1 | 1) => {
    const next = world + dir;
    if (next < 0 || next >= info.worlds.length) return;
    playSfx('whoosh');
    Animated.timing(nudge, { toValue: -dir, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      setWorld(next);
      setShown(next);
      nudge.setValue(dir);
      Animated.spring(nudge, { toValue: 0, friction: 7, tension: 70, useNativeDriver: true }).start();
    });
  };

  const [pop] = useState(() => new Animated.Value(1));
  const tryLevel = (lv: number) => {
    if (!levelOpen(stars, lv)) {
      setMessage(t('arcade.levelLocked'));
      playSfx('tick');
      return;
    }
    Animated.sequence([
      Animated.timing(pop, { toValue: 0.92, duration: 70, useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onPlay(lv);
  };

  return (
    <View style={s.fill}>
      <View style={[s.cover, { height: coverH }]}>
        <Animated.View style={{ transform: [{ translateX: Animated.multiply(nudge, area.width) }] }}>
          <mod.Cover world={shown} width={area.width} height={coverH} />
          <View style={[StyleSheet.absoluteFill, s.coverText]}>
            <Text style={s.worldNumber}>{shown + 1}</Text>
            <Text style={s.worldName}>{t(info.worlds[shown].name)}</Text>
            <Text style={s.worldStars}>⭐ {worldStars}/{info.perWorld * 3}</Text>
          </View>
          <View style={s.coverHero}>
            <Bobbing distance={6}>
              <CreatureView look={look} size={Math.min(110, coverH * 0.38)} />
            </Bobbing>
          </View>
          {!worldOpen && (
            <View style={[StyleSheet.absoluteFill, s.locked]}>
              <Text style={s.lockIcon}>🔒</Text>
              <Text style={s.lockText}>{t('arcade.worldLocked')}</Text>
            </View>
          )}
        </Animated.View>
        {world > 0 && (
          <Pressable onPress={() => go(-1)} style={({ pressed }) => [s.arrow, s.arrowLeft, pressed && s.pressed]} accessibilityRole="button" hitSlop={8}>
            <Text style={s.arrowText}>‹</Text>
          </Pressable>
        )}
        {world < info.worlds.length - 1 && (
          <Pressable onPress={() => go(1)} style={({ pressed }) => [s.arrow, s.arrowRight, pressed && s.pressed]} accessibilityRole="button" hitSlop={8}>
            <Text style={s.arrowText}>›</Text>
          </Pressable>
        )}
        <View style={s.dots}>
          {info.worlds.map((w, i) => (
            <View key={w.name} style={[s.dot, i === world && s.dotOn]} />
          ))}
        </View>
      </View>

      <Animated.View style={[s.levels, { transform: [{ scale: pop }] }]}>
        {Array.from({ length: info.perWorld }, (_, i) => {
          const lv = first + i;
          const open = levelOpen(stars, lv);
          const got = stars?.[lv] ?? 0;
          return (
            <Pressable
              key={lv}
              onPress={() => tryLevel(lv)}
              style={({ pressed }) => [s.level, { backgroundColor: open ? info.worlds[world].color : '#D9D4E8' }, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${world + 1}-${i + 1}`}
            >
              {open ? (
                <>
                  <Text style={s.levelNumber}>
                    {world + 1}-{i + 1}
                  </Text>
                  <View style={s.levelStars}>
                    {[0, 1, 2].map((k) => (
                      <Text key={k} style={[s.levelStar, k >= got && s.levelStarOff]}>
                        ★
                      </Text>
                    ))}
                  </View>
                </>
              ) : (
                <Text style={s.levelLock}>🔒</Text>
              )}
            </Pressable>
          );
        })}
      </Animated.View>

      <View style={s.info}>
        {message ? <Text style={s.message}>{message}</Text> : <Text style={s.text}>{text}</Text>}
        <Text style={s.best}>
          🏆 {t('arcade.best', { n: String(best) })} · ⭐ {t('arcade.levelStars', { n: String(allStars), total: String(total * 3) })}
        </Text>
      </View>
    </View>
  );
}

function Result({
  result,
  look,
  score,
  hasNext,
  continuous,
  onMenu,
  onAgain,
  onNext,
}: {
  result: { level: LevelResult; outcome: LevelOutcome };
  look: typeof DEFAULT_LOOK;
  score: number;
  hasNext: boolean;
  continuous: boolean;
  onMenu: () => void;
  onAgain: () => void;
  onNext: () => void;
}) {
  const { t } = useAppStore();
  const won = result.level.cleared;
  const [panel] = useState(() => new Animated.Value(0));
  const [starAnims] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));

  useEffect(() => {
    Animated.spring(panel, { toValue: 1, friction: 6, useNativeDriver: true }).start();
    // The stars land one by one, each with a ding.
    const timers = starAnims.map((a, i) =>
      setTimeout(
        () => {
          if (i < result.level.stars) playSfx('star');
          Animated.spring(a, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
        },
        450 + i * 380,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [panel, starAnims, result.level.stars]);

  return (
    <View style={s.overlay}>
      <Animated.View style={[s.result, { opacity: panel, transform: [{ scale: panel.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }]}>
        <CreatureView look={won ? { ...look, eyes: 'sparkle', mouth: 'open' } : look} size={96} />
        <Text style={s.title}>{won ? t(continuous ? 'arcade.ty.allDone' : 'arcade.levelClear') : t('arcade.levelFail')}</Text>
        <View style={s.bigStars}>
          {starAnims.map((a, i) => (
            <Animated.Text
              key={i}
              style={[
                s.bigStar,
                i >= result.level.stars && s.bigStarOff,
                i === 1 && s.bigStarMid,
                {
                  opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }),
                  transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }, { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '0deg'] }) }],
                },
              ]}
            >
              ★
            </Animated.Text>
          ))}
        </View>
        <Text style={s.score}>⭐ {score}</Text>
        {result.outcome.record && <Text style={s.record}>🏆 {t('arcade.record')}</Text>}
        {result.outcome.star && <Text style={s.star}>{t('arcade.levelStarWon')}</Text>}
        <View style={s.row}>
          <Pressable onPress={onMenu} style={({ pressed }) => [s.small, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.smallText}>{continuous ? `🏠 ${t('arcade.ty.exit')}` : `🗺️ ${t('arcade.levels')}`}</Text>
          </Pressable>
          <Pressable
            onPress={onAgain}
            style={({ pressed }) => [s.small, !won && s.again, pressed && s.pressed]}
            accessibilityRole="button"
          >
            <Text style={[s.smallText, !won && s.againText]}>🔄 {t('arcade.again')}</Text>
          </Pressable>
        </View>
        {won && hasNext && (
          <Pressable
            onPress={onNext}
            style={({ pressed }) => [s.next, pressed && s.pressed]}
            accessibilityRole="button"
          >
            <Text style={s.nextText}>▶ {t('arcade.next')}</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const textShadow = { textShadowColor: 'rgba(27,19,64,0.6)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } };

const s = StyleSheet.create({
  pills: { flexDirection: 'row', gap: 6 },
  hidden: { opacity: 0 },
  pill: {
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 17,
    fontFamily: fonts.bold,
    color: colors.ink,
    overflow: 'hidden',
    ...shadow,
  },
  area: { flex: 1, margin: 12, marginTop: 4 },
  fill: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cover: { borderRadius: radius.lg, overflow: 'hidden', ...shadow, backgroundColor: '#BDE7FF' },
  coverText: { alignItems: 'center', paddingTop: 16 },
  worldNumber: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: '#FFFFFF',
    backgroundColor: 'rgba(27,19,64,0.35)',
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  worldName: { fontSize: 32, fontFamily: fonts.bold, color: '#FFFFFF', ...textShadow, marginTop: 2 },
  worldStars: { fontSize: 18, fontFamily: fonts.bold, color: '#FFFFFF', ...textShadow },
  coverHero: { position: 'absolute', left: '14%', bottom: '19%' },
  locked: { backgroundColor: 'rgba(27,19,64,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  lockIcon: { fontSize: 54 },
  lockText: { fontSize: 18, lineHeight: 24, fontFamily: fonts.bold, color: '#FFFFFF', textAlign: 'center' },
  arrow: {
    position: 'absolute',
    top: '42%',
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  arrowLeft: { left: 10 },
  arrowRight: { right: 10 },
  arrowText: { fontSize: 34, lineHeight: 38, fontFamily: fonts.bold, color: colors.ink },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotOn: { backgroundColor: '#FFFFFF', width: 22 },
  levels: { flexDirection: 'row', gap: 10, marginTop: 14 },
  level: { flex: 1, aspectRatio: 0.9, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2, ...shadow },
  levelNumber: { fontSize: 24, fontFamily: fonts.bold, color: '#FFFFFF', ...textShadow },
  levelStars: { flexDirection: 'row' },
  levelStar: { fontSize: 17, color: '#FFE45C', ...textShadow },
  levelStarOff: { color: 'rgba(255,255,255,0.45)' },
  levelLock: { fontSize: 28, opacity: 0.8 },
  info: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 6 },
  text: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold, color: colors.ink, textAlign: 'center' },
  message: { fontSize: 17, lineHeight: 23, fontFamily: fonts.bold, color: colors.coral, textAlign: 'center' },
  best: { fontSize: 16, fontFamily: fonts.bold, color: colors.inkSoft, textAlign: 'center' },
  countLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 6 },
  levelName: { fontSize: 30, fontFamily: fonts.bold, color: '#FFFFFF', ...textShadow },
  count: { fontSize: 100, lineHeight: 112, fontFamily: fonts.bold, color: '#FFFFFF', ...textShadow },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(27,19,64,0.45)',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  result: { backgroundColor: colors.card, width: '100%', maxWidth: 420, borderRadius: radius.lg, padding: 20, gap: 8, alignItems: 'center', ...shadow },
  title: { fontSize: 28, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  bigStars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  bigStar: { fontSize: 58, lineHeight: 66, color: '#FFC93C', textShadowColor: 'rgba(232,155,31,0.8)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 3 } },
  bigStarMid: { fontSize: 74, lineHeight: 82 },
  bigStarOff: { color: '#E6E1F2', textShadowColor: 'transparent' },
  score: { fontSize: 38, fontFamily: fonts.bold, color: colors.ink },
  record: { fontSize: 18, fontFamily: fonts.bold, color: colors.primary },
  star: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: '#B8860B',
    backgroundColor: '#FFF4C2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
    textAlign: 'center',
  },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  small: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: '#F1ECFF' },
  again: { backgroundColor: colors.primary },
  againText: { color: '#FFFFFF' },
  smallText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  next: { borderRadius: 999, paddingHorizontal: 34, paddingVertical: 14, backgroundColor: colors.primary, marginTop: 4, ...shadow },
  nextText: { fontSize: 20, fontFamily: fonts.bold, color: '#FFFFFF' },
  pressed: { transform: [{ scale: 0.95 }] },
});
