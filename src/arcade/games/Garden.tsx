import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT } from '@/creatures/CreatureView';
import { useAppStore } from '@/store/AppStore';
import { fonts } from '@/theme';
import { Fx, FxLayer, tapHandlers } from '../fx';
import { Hero, type GameProps } from '../Hero';
import { sfx, type Sfx } from '../sfx';
import { useFrame } from '../useFrame';

const GAME_SECS = 45;
type Kind = 'hamster' | 'bunny' | 'gold' | 'bee' | 'clock';
const CRITTER: Record<Kind, { emoji: string; points: number; stay: number }> = {
  hamster: { emoji: '🐹', points: 1, stay: 1.3 },
  bunny: { emoji: '🐰', points: 2, stay: 0.8 },
  gold: { emoji: '🌟', points: 5, stay: 0.7 },
  bee: { emoji: '🐝', points: -2, stay: 1.4 },
  clock: { emoji: '⏰', points: 0, stay: 1 },
};
type Hole = { kind: Kind | null; t: number; stay: number; hit: boolean };

/** Little garden friends pop out of their holes: boop them before they hide, but leave the bees alone. */
class GardenSim {
  holes: Hole[] = Array.from({ length: 9 }, () => ({ kind: null, t: 0, stay: 0, hit: false }));
  score = 0;
  time = GAME_SECS;
  streak = 0;
  shake = 0;
  over = false;
  hop: { from: number; to: number; t: number } = { from: 7, to: 7, t: 1 };
  fx = new Fx();
  events: Sfx[] = [];
  private next = 0.8;
  private clock = 0;

  step(dt: number) {
    this.hop.t = Math.min(1, this.hop.t + dt * 5);
    this.shake = Math.max(0, this.shake - dt);
    this.fx.step(dt);
    if (this.over) return;
    this.clock += dt;
    this.time = Math.max(0, this.time - dt);
    if (this.time === 0) {
      this.over = true;
      this.events.push('over');
      return;
    }
    const pace = 1 + this.clock / 30;
    for (const h of this.holes) {
      if (!h.kind) continue;
      h.t += dt;
      if (h.t > h.stay + 0.3) {
        // A friend went back in without a boop: the streak ends.
        if (!h.hit && h.kind !== 'bee' && h.kind !== 'clock') this.streak = 0;
        h.kind = null;
      }
    }
    this.next -= dt;
    if (this.next <= 0) {
      this.next = (0.45 + Math.random() * 0.45) / pace;
      const free = this.holes.map((h, i) => (h.kind ? -1 : i)).filter((i) => i >= 0);
      if (free.length === 0) return;
      const i = free[Math.floor(Math.random() * free.length)];
      const r = Math.random();
      const kind: Kind = r < 0.2 + Math.min(this.clock / 200, 0.12) ? 'bee' : r < 0.28 ? 'gold' : r < 0.31 ? 'clock' : r < 0.55 ? 'bunny' : 'hamster';
      this.holes[i] = { kind, t: 0, stay: CRITTER[kind].stay / Math.sqrt(pace), hit: false };
    }
  }

  /** 0 hidden … 1 fully out. */
  rise(h: Hole) {
    if (!h.kind) return 0;
    if (h.hit) return Math.max(0, 1 - (h.t - h.stay) * 4);
    if (h.t < 0.15) return h.t / 0.15;
    if (h.t > h.stay) return Math.max(0, 1 - (h.t - h.stay) / 0.3);
    return 1;
  }

  tap(i: number, x: number, y: number) {
    if (this.over) return;
    this.hop = { from: this.hop.to, to: i, t: 0 };
    const h = this.holes[i];
    if (!h.kind || h.hit || this.rise(h) < 0.4) {
      this.events.push('step');
      return;
    }
    h.hit = true;
    h.stay = h.t;
    if (h.kind === 'bee') {
      this.score = Math.max(0, this.score - 2);
      this.streak = 0;
      this.shake = 0.35;
      this.fx.text(x, y - 30, '-2 🐝', '#FF6B6B');
      this.events.push('bad');
      return;
    }
    if (h.kind === 'clock') {
      this.time += 5;
      this.fx.text(x, y - 30, '+5 ⏱️', '#7FE7FF');
      this.fx.sparkle(x, y, '✨', 5);
      this.events.push('power');
      return;
    }
    this.streak += 1;
    const bonus = this.streak >= 5 ? 2 : 1;
    const points = CRITTER[h.kind].points * bonus;
    this.score += points;
    this.fx.sparkle(x, y - 10, h.kind === 'gold' ? '🌟' : '💫', 4);
    this.fx.text(x, y - 34, `+${points}`, h.kind === 'gold' ? '#FFC93C' : '#FFFFFF');
    this.events.push(h.kind === 'gold' ? 'coin' : 'pop');
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

export function Garden({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [sim] = useState(() => new GardenSim());
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(true);

  useFrame((dt) => {
    sim.step(dt);
    for (const e of sim.drain()) {
      if (e === 'over') {
        sfx('win');
        setRunning(false);
        onEnd(sim.score);
      } else sfx(e);
    }
    onScore(sim.score);
    setTick((n) => n + 1);
  }, running);

  const cell = Math.min((width - 24) / 3, (height - 76) / 3);
  // Center the 3x3 garden in whatever room there is below the top bar.
  const top = Math.max(56, (height - cell * 3) / 2 + 10);
  const gridX = (width - cell * 3) / 2;
  const center = (i: number) => ({ x: gridX + (i % 3) * cell + cell / 2, y: top + Math.floor(i / 3) * cell + cell * 0.62 });
  // The creature hops from hole to hole along a little arc.
  const a = center(sim.hop.from);
  const b = center(sim.hop.to);
  const k = sim.hop.t;
  const heroSize = cell * 0.5;
  const heroX = a.x + (b.x - a.x) * k + cell * 0.32;
  const heroY = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * cell * 0.35;
  const shakeX = sim.shake > 0 ? Math.sin(sim.shake * 70) * 7 : 0;

  // One touch area for the whole garden: the nearest hole to the finger gets the boop.
  const onPressIn = (x: number, y: number) => {
    const col = Math.floor((x - gridX) / cell);
    const row = Math.floor((y - top) / cell);
    if (col < 0 || col > 2 || row < 0 || row > 2) return;
    const i = row * 3 + col;
    sim.tap(i, center(i).x, center(i).y - cell * 0.3);
  };

  return (
    <View {...tapHandlers(onPressIn)} style={[s.world, { width, height, transform: [{ translateX: shakeX }] }]} accessibilityRole="button">
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Text style={s.flowers}>🌷 🌼 🌻 🌸 🌷</Text>
        <Text style={s.timer}>⏱️ {Math.ceil(sim.time)}</Text>
        {sim.streak >= 5 && <Text style={s.streak}>{t('arcade.combo', { n: String(sim.streak) })} x2</Text>}
      </View>
      {sim.holes.map((h, i) => {
        const c = center(i);
        const up = sim.rise(h);
        const size = cell * 0.5;
        return (
          <View key={i} pointerEvents="none" style={[s.cell, { left: c.x - cell / 2, top: c.y - cell * 0.62, width: cell, height: cell }]}>
            <View style={StyleSheet.absoluteFill}>
              <View style={[s.hole, { left: cell * 0.12, width: cell * 0.76, top: cell * 0.52, height: cell * 0.22, borderRadius: cell * 0.38 }]} />
              {/* The critter peeks out of a mask so it looks like it climbs out of the hole. */}
              <View style={[s.peek, { left: cell * 0.15, width: cell * 0.7, top: cell * 0.1, height: cell * 0.52 }]}>
                {h.kind && (
                  <Text style={[s.critter, { fontSize: size, top: cell * 0.52 - up * size * 1.4, width: cell * 0.7 }]}>
                    {h.hit && h.kind !== 'bee' && h.kind !== 'clock' ? '😵' : CRITTER[h.kind].emoji}
                  </Text>
                )}
              </View>
              <View style={[s.dirt, { left: cell * 0.06, width: cell * 0.88, top: cell * 0.6, height: cell * 0.18, borderRadius: cell * 0.4 }]} />
            </View>
          </View>
        );
      })}
      <View pointerEvents="none" style={[s.hero, { left: heroX - heroSize / 2, top: heroY - heroSize * CREATURE_ASPECT }]}>
        <Hero look={look} size={heroSize} />
      </View>
      <FxLayer fx={sim.fx} />
    </View>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#A8E6A1', overflow: 'hidden', borderRadius: 20 },
  flowers: { position: 'absolute', left: 12, top: 10, fontSize: 24 },
  timer: { position: 'absolute', top: 12, right: 14, fontSize: 22, fontFamily: fonts.bold, color: '#2B2D42' },
  streak: { position: 'absolute', alignSelf: 'center', top: 14, fontSize: 18, fontFamily: fonts.bold, color: '#FF6B6B' },
  cell: { position: 'absolute' },
  peek: { position: 'absolute', overflow: 'hidden' },
  critter: { position: 'absolute', left: 0, textAlign: 'center' },
  hole: { position: 'absolute', backgroundColor: '#5D4037' },
  dirt: { position: 'absolute', backgroundColor: '#8D6E63', opacity: 0.9 },
  hero: { position: 'absolute' },
});
