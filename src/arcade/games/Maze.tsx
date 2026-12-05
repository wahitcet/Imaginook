import { useEffect, useMemo, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';

import { useLatest } from '@/components/useLatest';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts } from '@/theme';
import { Hero, type GameProps } from '../Hero';
import { sfx } from '../sfx';

const SIZES = [5, 7, 9];
type Dir = 'up' | 'down' | 'left' | 'right';
const STEP: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** walls[y][x] = which sides of the cell are closed */
type Cell = Record<Dir, boolean>;

/** A maze with exactly one way between any two cells (a random depth-first carve). */
function makeMaze(n: number): Cell[][] {
  const grid: Cell[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => ({ up: true, down: true, left: true, right: true })));
  const seen = new Set<string>(['0,0']);
  const stack: [number, number][] = [[0, 0]];
  const opposite: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = (Object.keys(STEP) as Dir[]).filter((d) => {
      const nx = x + STEP[d][0];
      const ny = y + STEP[d][1];
      return nx >= 0 && ny >= 0 && nx < n && ny < n && !seen.has(`${nx},${ny}`);
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(Math.random() * options.length)];
    const nx = x + STEP[d][0];
    const ny = y + STEP[d][1];
    grid[y][x][d] = false;
    grid[ny][nx][opposite[d]] = false;
    seen.add(`${nx},${ny}`);
    stack.push([nx, ny]);
  }
  return grid;
}

/** Three cherries hidden in dead ends, for bonus points. */
function pickTreats(grid: Cell[][]): string[] {
  const n = grid.length;
  const ends: string[] = [];
  grid.forEach((row, y) =>
    row.forEach((c, x) => {
      const open = (Object.keys(STEP) as Dir[]).filter((d) => !c[d]).length;
      if (open === 1 && !(x === 0 && y === 0) && !(x === n - 1 && y === n - 1)) ends.push(`${x},${y}`);
    }),
  );
  return ends.sort(() => Math.random() - 0.5).slice(0, 3);
}

export function Maze({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [level, setLevel] = useState(0);
  const [grid, setGrid] = useState(() => makeMaze(SIZES[0]));
  const [treats, setTreats] = useState<string[]>(() => pickTreats(grid));
  const [pos, setPos] = useState<[number, number]>([0, 0]);
  const [score, setScore] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [cheer, setCheer] = useState<string | null>(null);

  const n = grid.length;
  const padH = 64 * 3 + 30;
  const cell = Math.floor(Math.min(width - 24, height - padH - 50) / n);
  useEffect(() => onScore(score), [score, onScore]);

  const move = (d: Dir) => {
    if (cheer) return;
    const [x, y] = pos;
    if (grid[y][x][d]) return;
    const nx = x + STEP[d][0];
    const ny = y + STEP[d][1];
    setPos([nx, ny]);
    sfx('step');
    const key = `${nx},${ny}`;
    let gained = 0;
    if (treats.includes(key)) {
      setTreats(treats.filter((k) => k !== key));
      gained += 5;
      sfx('coin');
    }
    if (nx === n - 1 && ny === n - 1) {
      // Faster finish, more points; never less than 10.
      const secs = (Date.now() - startedAt) / 1000;
      gained += Math.max(10, Math.round(n * 12 - secs * 2));
      sfx('win');
      setCheer(level + 1 < SIZES.length ? t('arcade.mazeNext') : t('arcade.mazeDone'));
      const total = score + gained;
      setTimeout(() => {
        setCheer(null);
        if (level + 1 < SIZES.length) {
          const next = makeMaze(SIZES[level + 1]);
          setLevel(level + 1);
          setGrid(next);
          setTreats(pickTreats(next));
          setPos([0, 0]);
          setStartedAt(Date.now());
        } else onEnd(total);
      }, 1200);
    }
    if (gained) setScore((sc) => sc + gained);
  };

  // A swipe on the maze moves too.
  const latest = useLatest(move);
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderRelease: (_e, g) => {
          if (Math.max(Math.abs(g.dx), Math.abs(g.dy)) < 18) return;
          latest.current(Math.abs(g.dx) > Math.abs(g.dy) ? (g.dx > 0 ? 'right' : 'left') : g.dy > 0 ? 'down' : 'up');
        },
      }),
    [latest],
  );

  return (
    <View style={[s.world, { width, height }]}>
      <Text style={s.title}>{cheer ?? t('arcade.mazeLevel', { n: String(level + 1), total: String(SIZES.length) })}</Text>
      <View {...swipe.panHandlers} style={[s.maze, { width: cell * n + 4, height: cell * n + 4 }]}>
        {grid.map((row, y) =>
          row.map((c, x) => (
            <View
              key={`${x},${y}`}
              style={[
                s.cell,
                {
                  left: x * cell,
                  top: y * cell,
                  width: cell,
                  height: cell,
                  borderTopWidth: c.up ? 3 : 0,
                  borderBottomWidth: c.down ? 3 : 0,
                  borderLeftWidth: c.left ? 3 : 0,
                  borderRightWidth: c.right ? 3 : 0,
                },
              ]}
            />
          )),
        )}
        {treats.map((k) => {
          const [x, y] = k.split(',').map(Number);
          return (
            <Text key={k} style={[s.item, { left: x * cell, top: y * cell, width: cell, fontSize: cell * 0.5, lineHeight: cell }]}>
              🍒
            </Text>
          );
        })}
        <Text style={[s.item, { left: (n - 1) * cell, top: (n - 1) * cell, width: cell, fontSize: cell * 0.6, lineHeight: cell }]}>⭐</Text>
        <View style={[s.hero, { left: pos[0] * cell + cell * 0.12, top: pos[1] * cell + cell * 0.02 }]}>
          <Hero look={look} size={cell * 0.76} />
        </View>
      </View>
      <View style={s.pad}>
        <PadButton label="▲" onPress={() => move('up')} />
        <View style={s.padRow}>
          <PadButton label="◀" onPress={() => move('left')} />
          <View style={s.padGap} />
          <PadButton label="▶" onPress={() => move('right')} />
        </View>
        <PadButton label="▼" onPress={() => move('down')} />
      </View>
    </View>
  );
}

function PadButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPressIn={onPress} style={({ pressed }) => [s.padButton, pressed && s.padPressed]} accessibilityRole="button" hitSlop={4}>
      <Text style={s.padText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#FFF6D6', borderRadius: 20, alignItems: 'center', paddingTop: 8, gap: 8 },
  title: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  maze: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 2 },
  cell: { position: 'absolute', borderColor: '#7B5CFF' },
  item: { position: 'absolute', textAlign: 'center' },
  hero: { position: 'absolute' },
  pad: { alignItems: 'center', gap: 4 },
  padRow: { flexDirection: 'row', alignItems: 'center' },
  padGap: { width: 64 },
  padButton: { width: 64, height: 60, borderRadius: 16, backgroundColor: '#7B5CFF', alignItems: 'center', justifyContent: 'center' },
  padPressed: { transform: [{ scale: 0.92 }], backgroundColor: '#5B3FD6' },
  padText: { fontSize: 26, color: '#FFFFFF', fontFamily: fonts.bold },
});
