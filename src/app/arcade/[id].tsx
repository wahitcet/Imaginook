import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { ARCADE, isArcadeId, type ArcadeId } from '@/arcade/games';
import { Balloons } from '@/arcade/games/Balloons';
import { Catch } from '@/arcade/games/Catch';
import { Dive } from '@/arcade/games/Dive';
import { Garden } from '@/arcade/games/Garden';
import { Hop } from '@/arcade/games/Hop';
import { Maze } from '@/arcade/games/Maze';
import { Memory } from '@/arcade/games/Memory';
import { Rhythm } from '@/arcade/games/Rhythm';
import { Runner } from '@/arcade/games/Runner';
import { Space } from '@/arcade/games/Space';
import { Stack } from '@/arcade/games/Stack';
import type { GameProps } from '@/arcade/Hero';
import { releaseSfx, sfx } from '@/arcade/sfx';
import { BigButton, Bobbing, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { dayKey } from '@/quests/quests';
import { useAppStore, type ArcadeResult } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

const GAMES: Record<ArcadeId, ComponentType<GameProps>> = {
  runner: Runner,
  hop: Hop,
  space: Space,
  catch: Catch,
  dive: Dive,
  stack: Stack,
  balloons: Balloons,
  garden: Garden,
  rhythm: Rhythm,
  memory: Memory,
  maze: Maze,
};

export default function ArcadeGameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id || !isArcadeId(id)) return <Redirect href="/arcade" />;
  return <ArcadeGame id={id} />;
}

type Phase = 'ready' | 'countdown' | 'playing' | 'over';

function ArcadeGame({ id }: { id: ArcadeId }) {
  const { t, friend, tokens, arcadeBest, spendToken, finishArcade } = useAppStore();
  const info = ARCADE.find((g) => g.id === id)!;
  const Game = GAMES[id];
  const look = friend?.look ?? DEFAULT_LOOK;

  const [phase, setPhase] = useState<Phase>('ready');
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<ArcadeResult | null>(null);
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => () => releaseSfx(), []);

  // 3, 2, 1, go!
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (count === 0) {
      const timer = setTimeout(() => setPhase('playing'), 400);
      return () => clearTimeout(timer);
    }
    sfx('step');
    const timer = setTimeout(() => setCount((c) => c - 1), 650);
    return () => clearTimeout(timer);
  }, [phase, count]);

  useEffect(() => {
    if (phase !== 'over') return;
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 5 }).start();
  }, [phase, pop]);

  const play = () => {
    if (!spendToken()) return;
    setScore(0);
    setResult(null);
    setCount(3);
    setRound((r) => r + 1);
    setPhase('countdown');
  };

  const onScore = useCallback((n: number) => setScore(n), []);
  const onEnd = useCallback(
    (final: number) => {
      setScore(final);
      const r = finishArcade(id, final, dayKey());
      setResult(r);
      if (r.record) setTimeout(() => sfx('win'), 300);
      setTimeout(() => setPhase('over'), 700);
    },
    [finishArcade, id],
  );

  const best = Math.max(arcadeBest[id] ?? 0, result?.best ?? 0);

  return (
    <Screen
      title={t(info.title)}
      right={
        <View style={s.pills}>
          {(phase === 'playing' || phase === 'over') && <Text style={s.pill}>⭐ {score}</Text>}
          <Text style={s.pill}>🪙 {tokens}</Text>
        </View>
      }
    >
      <View style={s.area} onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
        {area && (phase === 'playing' || phase === 'over') && (
          <Game key={round} look={look} width={area.width} height={area.height} onScore={onScore} onEnd={onEnd} />
        )}

        {phase === 'ready' && (
          <View style={[s.panel, s.countdown, { backgroundColor: info.color }]}>
            <Text style={s.bigEmoji}>{info.emoji}</Text>
            <Text style={s.title}>{t(info.title)}</Text>
            <Text style={s.text}>{t(info.text)}</Text>
            <Text style={s.best}>🏆 {t('arcade.best', { n: String(best) })}</Text>
            {tokens > 0 ? (
              <BigButton label={t('arcade.play')} emoji="▶" onPress={play} color={colors.ink} />
            ) : (
              <>
                <Text style={s.text}>{t('arcade.noTokens')}</Text>
                <BigButton label={t('arcade.back')} emoji="🕹️" onPress={() => router.back()} color={colors.card} textColor={colors.ink} />
              </>
            )}
          </View>
        )}

        {phase === 'countdown' && (
          <View style={[s.panel, s.countdown, { backgroundColor: info.color }]}>
            <Bobbing>
              <CreatureView look={look} size={120} />
            </Bobbing>
            <Text style={s.count}>{count > 0 ? count : t('arcade.go')}</Text>
          </View>
        )}

        {phase === 'over' && result && (
          <View style={s.overlay}>
            <Animated.View style={[s.panel, s.result, { transform: [{ scale: pop }] }]}>
              <CreatureView look={result.record ? { ...look, eyes: 'sparkle', mouth: 'open' } : look} size={100} />
              <Text style={s.title}>{result.record ? `🏆 ${t('arcade.record')}` : t('arcade.gameOver')}</Text>
              <Text style={s.score}>⭐ {score}</Text>
              <Text style={s.best}>{t('arcade.best', { n: String(best) })}</Text>
              {result.star && <Text style={s.star}>{t('arcade.starWon')}</Text>}
              <View style={s.row}>
                <Pressable onPress={() => router.back()} style={({ pressed }) => [s.small, pressed && s.pressed]} accessibilityRole="button">
                  <Text style={s.smallText}>🕹️ {t('arcade.back')}</Text>
                </Pressable>
                <Pressable
                  onPress={play}
                  disabled={tokens < 1}
                  style={({ pressed }) => [s.small, s.again, tokens < 1 && s.disabled, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[s.smallText, s.againText]}>🔄 {t('arcade.again')}</Text>
                </Pressable>
              </View>
              {tokens < 1 && <Text style={s.text}>{t('arcade.noTokens')}</Text>}
            </Animated.View>
          </View>
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  pills: { flexDirection: 'row', gap: 6 },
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
  panel: { borderRadius: radius.lg, padding: 22, gap: 12, alignItems: 'center', ...shadow },
  countdown: { flex: 1, justifyContent: 'center' },
  bigEmoji: { fontSize: 72 },
  title: { fontSize: 26, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  text: { fontSize: 17, lineHeight: 24, fontFamily: fonts.semibold, color: colors.ink, textAlign: 'center' },
  best: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  count: { fontSize: 96, fontFamily: fonts.bold, color: colors.ink },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(27,19,64,0.45)',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  result: { backgroundColor: colors.card, width: '100%', maxWidth: 420 },
  score: { fontSize: 44, fontFamily: fonts.bold, color: colors.ink },
  star: {
    fontSize: 18,
    fontFamily: fonts.bold,
    color: '#B8860B',
    backgroundColor: '#FFF4C2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
  small: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: '#F1ECFF' },
  again: { backgroundColor: colors.primary },
  againText: { color: '#FFFFFF' },
  smallText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  disabled: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.95 }] },
});
