import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppStore } from '@/store/AppStore';
import { colors, fonts } from '@/theme';
import { Hero, type GameProps } from '../Hero';
import { sfx } from '../sfx';

const FACES = ['🦄', '🐙', '🦊', '🐢', '🍓', '🚀', '🌈', '🍩', '🐝', '🌵', '🎈', '🐳'];
/** columns x rows per level */
const LEVELS: [number, number][] = [
  [3, 2],
  [4, 3],
  [4, 4],
];

type Card = { id: number; face: string; open: boolean; done: boolean };

function deal(level: number): Card[] {
  const [cols, rows] = LEVELS[level];
  const faces = [...FACES].sort(() => Math.random() - 0.5).slice(0, (cols * rows) / 2);
  return [...faces, ...faces].sort(() => Math.random() - 0.5).map((face, id) => ({ id, face, open: false, done: false }));
}

export function Memory({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [level, setLevel] = useState(0);
  const [cards, setCards] = useState(() => deal(0));
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [busy, setBusy] = useState(false);
  const [cheer, setCheer] = useState<string | null>(null);

  const [cols, rows] = LEVELS[level];
  const heroSize = Math.min(height * 0.16, 84);
  const gap = 10;
  const cell = Math.min((width - gap * (cols + 1)) / cols, (height - heroSize - 30 - gap * (rows + 1)) / rows);

  useEffect(() => onScore(score), [score, onScore]);

  const flip = (card: Card) => {
    if (busy || card.open || card.done) return;
    sfx('flip');
    const open = cards.filter((c) => c.open && !c.done);
    const next = cards.map((c) => (c.id === card.id ? { ...c, open: true } : c));
    setCards(next);
    if (open.length !== 1) return;
    const other = open[0];
    if (other.face === card.face) {
      // A pair! Points, fewer for every miss on this level.
      const done = next.map((c) => (c.face === card.face ? { ...c, done: true } : c));
      setCards(done);
      setScore((sc) => sc + Math.max(4, 12 - misses));
      sfx('match');
      if (done.every((c) => c.done)) {
        setBusy(true);
        setCheer(level + 1 < LEVELS.length ? t('arcade.memoryNext') : t('arcade.memoryDone'));
        setTimeout(() => {
          setCheer(null);
          setBusy(false);
          if (level + 1 < LEVELS.length) {
            setLevel(level + 1);
            setCards(deal(level + 1));
            setMisses(0);
          } else {
            sfx('win');
            onEnd(score + Math.max(4, 12 - misses));
          }
        }, 1300);
      }
    } else {
      setMisses((m) => m + 1);
      setBusy(true);
      setTimeout(() => {
        setCards((cs) => cs.map((c) => (c.done ? c : { ...c, open: false })));
        setBusy(false);
      }, 850);
    }
  };

  return (
    <View style={[s.world, { width, height }]}>
      <View style={s.top}>
        <Hero look={look} size={heroSize} />
        <View style={s.bubble}>
          <Text style={s.bubbleText}>{cheer ?? t('arcade.memoryLevel', { n: String(level + 1), total: String(LEVELS.length) })}</Text>
        </View>
      </View>
      <View style={[s.grid, { width: cols * cell + (cols - 1) * gap, gap }]}>
        {cards.map((card) => (
          <MemoryCard key={`${level}-${card.id}`} card={card} size={cell} onPress={() => flip(card)} />
        ))}
      </View>
    </View>
  );
}

function MemoryCard({ card, size, onPress }: { card: Card; size: number; onPress: () => void }) {
  const shown = card.open || card.done;
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(turn, { toValue: shown ? 1 : 0, useNativeDriver: true, friction: 7 }).start();
  }, [shown, turn]);
  const scaleX = turn.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.05, 1] });
  const back = turn.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [1, 1, 0, 0] });
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ width: size, height: size }}>
      <Animated.View style={[s.card, card.done && s.cardDone, { width: size, height: size, transform: [{ scaleX }] }]}>
        <Text style={{ fontSize: size * 0.55 }}>{card.face}</Text>
        <Animated.View style={[s.cardBack, { opacity: back }]}>
          <Text style={{ fontSize: size * 0.4 }}>❓</Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#E8F7FF', borderRadius: 20, alignItems: 'center', paddingTop: 10, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, alignSelf: 'stretch' },
  bubble: { flex: 1, backgroundColor: colors.card, borderRadius: 16, padding: 10 },
  bubbleText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  card: { borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#4CC9F0' },
  cardDone: { borderColor: '#3DDC97', backgroundColor: '#E8FFF3' },
  cardBack: { ...StyleSheet.absoluteFill, borderRadius: 11, backgroundColor: '#4CC9F0', alignItems: 'center', justifyContent: 'center' },
});
