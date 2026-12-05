import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT } from '@/creatures/CreatureView';
import { useAppStore } from '@/store/AppStore';
import { fonts } from '@/theme';
import { Fx, FxLayer, useDrag, useKeys, type Draggable } from '../fx';
import { Hero, type GameProps } from '../Hero';
import { sfx, type Sfx } from '../sfx';
import { useFrame } from '../useFrame';

const FRUITS = ['🍎', '🍌', '🍇', '🍓', '🍊', '🍉', '🍒', '🍐'];
const FRUIT_COLORS = ['#FF6B6B', '#FFD93D', '#B57BFF', '#FF4D6D', '#FF9F43', '#3DDC97', '#E63946', '#A8E063'];
type Kind = 'fruit' | 'gold' | 'bad' | 'magnet' | 'slow' | 'double' | 'heart';
const POWER_EMOJI: Record<Exclude<Kind, 'fruit' | 'bad'>, string> = { gold: '⭐', magnet: '🧲', slow: '🐢', double: '🌈', heart: '❤️' };
type Item = { id: number; x: number; y: number; vy: number; kind: Kind; emoji: string; color: string; rot: number; vr: number };
const MAX_HEARTS = 5;

class CatchSim implements Draggable {
  w: number;
  h: number;
  hero: { x: number; size: number; tilt: number };
  items: Item[] = [];
  hearts = 3;
  score = 0;
  combo = 0;
  time = 0;
  shake = 0;
  magnet = 0;
  slow = 0;
  double = 0;
  over = false;
  fx = new Fx();
  events: Sfx[] = [];
  private steer = 0;
  private grabX: number | null = null;
  private dragX: number | null = null;
  private nextDrop = 0.8;
  private seq = 0;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.hero = { x: w / 2, size: Math.min(w * 0.24, h * 0.17, 104), tilt: 0 };
  }

  get basketY() {
    return this.h - 18 - this.hero.size * 0.3;
  }
  get basketW() {
    return this.hero.size * 1.0;
  }
  get multiplier() {
    return Math.min(4, 1 + Math.floor(this.combo / 10)) * (this.double > 0 ? 2 : 1);
  }

  grab() {
    this.grabX = this.hero.x;
  }
  drag(dx: number) {
    if (this.grabX !== null) this.dragX = this.grabX + dx * 1.2;
  }
  release() {
    this.grabX = null;
    this.dragX = null;
  }
  key(dir: number, down: boolean) {
    if (down) this.steer = dir;
    else if (this.steer === dir) this.steer = 0;
  }

  step(dt: number) {
    if (this.over) return;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.magnet = Math.max(0, this.magnet - dt);
    this.slow = Math.max(0, this.slow - dt);
    this.double = Math.max(0, this.double - dt);
    const hero = this.hero;
    const before = hero.x;
    if (this.dragX !== null) hero.x += (this.dragX - hero.x) * Math.min(1, dt * 16);
    else hero.x += this.steer * 460 * dt;
    hero.x = Math.max(this.basketW / 2, Math.min(this.w - this.basketW / 2, hero.x));
    // Lean into the run a little.
    const speed = dt > 0 ? (hero.x - before) / dt : 0;
    hero.tilt += (Math.max(-14, Math.min(14, speed / 40)) - hero.tilt) * Math.min(1, dt * 10);

    const pace = 1 + Math.min(this.time / 50, 1.6);
    const timeScale = this.slow > 0 ? 0.45 : 1;
    this.nextDrop -= dt;
    if (this.nextDrop <= 0) {
      this.drop(pace);
      this.nextDrop = (0.55 + Math.random() * 0.5) / pace;
    }

    const top = this.basketY;
    for (const it of this.items) {
      it.vy += 260 * dt * timeScale;
      it.y += it.vy * dt * timeScale;
      it.rot += it.vr * dt;
      if (this.magnet > 0 && it.kind !== 'bad') it.x += (hero.x - it.x) * Math.min(1, dt * 3.5);
      if (it.y >= top - 8 && it.y <= top + 26 && Math.abs(it.x - hero.x) < this.basketW / 2 + 6) {
        this.catchItem(it);
        it.y = 99999;
      }
    }
    for (const it of this.items) {
      if (it.y > this.h + 20 && it.y < 99999 && it.kind === 'fruit') {
        // A dropped fruit breaks the streak, nothing worse.
        if (this.combo >= 5) this.fx.text(it.x, this.h - 60, '💨', '#FFFFFF');
        this.combo = 0;
      }
    }
    this.items = this.items.filter((it) => it.y <= this.h + 20);
    this.fx.step(dt);
  }

  private drop(pace: number) {
    const r = Math.random();
    let kind: Kind = 'fruit';
    if (r < 0.14 + pace * 0.05) kind = 'bad';
    else if (r < 0.24 + pace * 0.05) kind = 'gold';
    else if (r < 0.27 + pace * 0.05) {
      const powers: Kind[] = ['magnet', 'slow', 'double', this.hearts < MAX_HEARTS ? 'heart' : 'gold'];
      kind = powers[Math.floor(Math.random() * powers.length)];
    }
    const f = Math.floor(Math.random() * FRUITS.length);
    const emoji = kind === 'fruit' ? FRUITS[f] : kind === 'bad' ? (Math.random() < 0.5 ? '🪨' : '🌵') : POWER_EMOJI[kind];
    this.items.push({
      id: this.seq++,
      x: 24 + Math.random() * (this.w - 48),
      y: 40,
      vy: 60 + Math.random() * 60 * pace,
      kind,
      emoji,
      color: kind === 'fruit' ? FRUIT_COLORS[f] : '#FFC93C',
      rot: 0,
      vr: (Math.random() - 0.5) * 200,
    });
  }

  private catchItem(it: Item) {
    const y = this.basketY - 20;
    if (it.kind === 'bad') {
      this.hearts -= 1;
      this.combo = 0;
      this.shake = 0.4;
      this.fx.burst(it.x, y, '#8D6E63', 10, 200);
      this.fx.text(it.x, y - 20, '💔', '#FF6B6B');
      this.events.push('hurt');
      if (this.hearts <= 0) {
        this.over = true;
        this.events.push('over');
      }
      return;
    }
    if (it.kind === 'heart') {
      this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
      this.fx.sparkle(it.x, y, '❤️', 5);
      this.events.push('power');
      return;
    }
    if (it.kind === 'magnet' || it.kind === 'slow' || it.kind === 'double') {
      this[it.kind] = it.kind === 'slow' ? 5 : 7;
      this.fx.sparkle(it.x, y, it.emoji, 6);
      this.events.push('power');
      return;
    }
    this.combo += 1;
    const points = (it.kind === 'gold' ? 5 : 1) * this.multiplier;
    this.score += points;
    this.fx.burst(it.x, y, it.color, 8, 180);
    this.fx.text(it.x, y - 24, `+${points}`, it.kind === 'gold' ? '#FFC93C' : '#FFFFFF');
    if (this.combo > 0 && this.combo % 10 === 0) {
      this.fx.sparkle(this.hero.x, y - 40, '🔥', 6);
      this.events.push('power');
    } else this.events.push(it.kind === 'gold' ? 'coin' : 'pop');
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

export function Catch({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [sim] = useState(() => new CatchSim(width, height));
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(true);
  const pan = useDrag(sim);
  useKeys((k, down) => {
    if (k === 'left') sim.key(-1, down);
    if (k === 'right') sim.key(1, down);
  });

  useFrame((dt) => {
    sim.step(dt);
    for (const e of sim.drain()) {
      if (e === 'over') {
        sfx('over');
        setRunning(false);
        onEnd(sim.score);
      } else sfx(e);
    }
    onScore(sim.score);
    setTick((n) => n + 1);
  }, running);

  const hero = sim.hero;
  const heroH = hero.size * CREATURE_ASPECT;
  const shakeX = sim.shake > 0 ? Math.sin(sim.shake * 70) * 7 : 0;
  const treeCount = Math.max(3, Math.round(width / 110));
  return (
    <View {...pan} style={[s.world, { width, height, transform: [{ translateX: shakeX }] }, sim.slow > 0 && s.slowWorld]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={s.hill} />
        <View style={s.trees}>
          {Array.from({ length: treeCount }, (_, i) => (
            <Text key={i} style={[s.tree, { transform: [{ rotate: `${Math.sin(sim.time * 2 + i) * 3}deg` }] }]}>
              🌳
            </Text>
          ))}
        </View>
        {sim.items.map((it) => (
          <Text
            key={it.id}
            style={[s.item, { left: it.x - 20, top: it.y - 20, transform: [{ rotate: `${it.rot}deg` }] }, it.kind !== 'fruit' && it.kind !== 'bad' && s.power]}
          >
            {it.emoji}
          </Text>
        ))}
        <View style={[s.hero, { left: hero.x - hero.size / 2, top: sim.basketY + hero.size * 0.36 - heroH, transform: [{ rotate: `${hero.tilt}deg` }] }]}>
          <Hero look={look} size={hero.size} />
          <Text style={[s.basket, { fontSize: hero.size * 0.6, left: hero.size * 0.5 - hero.size * 0.38, top: heroH - hero.size * 0.42 }]}>🧺</Text>
          {sim.magnet > 0 && <Text style={[s.badge, { left: -10, top: -10 }]}>🧲</Text>}
        </View>
        <FxLayer fx={sim.fx} />
        <View style={s.hud}>
          <Text style={s.hearts}>{'❤️'.repeat(Math.max(0, sim.hearts))}</Text>
          <View style={s.powers}>
            {sim.double > 0 && <Text style={s.powerPill}>🌈 x2</Text>}
            {sim.slow > 0 && <Text style={s.powerPill}>🐢 {Math.ceil(sim.slow)}</Text>}
            {sim.magnet > 0 && <Text style={s.powerPill}>🧲 {Math.ceil(sim.magnet)}</Text>}
          </View>
        </View>
        {sim.combo >= 5 && (
          <Text style={s.combo}>
            {t('arcade.combo', { n: String(sim.combo) })} x{sim.multiplier}
          </Text>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#D7F5FF', overflow: 'hidden', borderRadius: 20 },
  slowWorld: { backgroundColor: '#E7DEFF' },
  hill: { position: 'absolute', left: -40, right: -40, bottom: -60, height: 120, borderRadius: 200, backgroundColor: '#8EE09B' },
  trees: { position: 'absolute', top: -14, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-around' },
  tree: { fontSize: 56 },
  item: { position: 'absolute', fontSize: 34, width: 40, textAlign: 'center' },
  power: { textShadowColor: '#FFF59D', textShadowRadius: 12 },
  hero: { position: 'absolute' },
  basket: { position: 'absolute' },
  badge: { position: 'absolute', fontSize: 22 },
  hud: { position: 'absolute', left: 10, right: 10, top: 48, flexDirection: 'row', justifyContent: 'space-between' },
  hearts: { fontSize: 20 },
  powers: { flexDirection: 'row', gap: 6 },
  powerPill: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    fontSize: 15,
    fontFamily: fonts.bold,
    overflow: 'hidden',
  },
  combo: {
    position: 'absolute',
    alignSelf: 'center',
    top: 80,
    fontSize: 20,
    fontFamily: fonts.bold,
    color: '#FF6B6B',
    textShadowColor: '#FFFFFF',
    textShadowRadius: 6,
  },
});
