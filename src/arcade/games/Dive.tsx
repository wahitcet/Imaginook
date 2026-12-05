import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT } from '@/creatures/CreatureView';
import { useAppStore } from '@/store/AppStore';
import { fonts } from '@/theme';
import { Fx, FxLayer, tapHandlers, useKeys } from '../fx';
import { Hero, type GameProps } from '../Hero';
import { sfx, type Sfx } from '../sfx';
import { useFrame } from '../useFrame';

type Kind = 'fish' | 'shell' | 'gem' | 'bubble' | 'jelly' | 'puffer';
const THING: Record<Kind, { emoji: string; size: number; points: number; bad?: boolean }> = {
  fish: { emoji: '🐟', size: 30, points: 1 },
  shell: { emoji: '🐚', size: 32, points: 3 },
  gem: { emoji: '💎', size: 30, points: 10 },
  bubble: { emoji: '🫧', size: 36, points: 0 },
  jelly: { emoji: '🪼', size: 42, points: 0, bad: true },
  puffer: { emoji: '🐡', size: 40, points: 0, bad: true },
};
type Thing = { id: number; kind: Kind; x: number; y: number; base: number; t: number; taken: boolean };
const AIR_MAX = 18;

/** Hold to dive, let go to float up. Treasure lies deep, but air runs out: come up to breathe or grab bubbles. */
class DiveSim {
  w: number;
  h: number;
  surface: number;
  floor: number;
  hero: { x: number; y: number; vy: number; size: number };
  things: Thing[] = [];
  weeds: { x: number; h: number }[];
  air = AIR_MAX;
  hearts = 3;
  score = 0;
  speed = 130;
  dist = 0;
  safe = 0;
  over = false;
  holding = false;
  fx = new Fx();
  events: Sfx[] = [];
  private next = 0.6;
  private seq = 0;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.surface = h * 0.12;
    this.floor = h - 30;
    const size = Math.min(w * 0.17, h * 0.12, 76);
    this.hero = { x: w * 0.22, y: this.surface + 10, vy: 0, size };
    this.weeds = Array.from({ length: 8 }, (_, i) => ({ x: (w / 7) * i, h: 30 + Math.random() * 50 }));
  }

  hold(down: boolean) {
    this.holding = down;
  }

  step(dt: number) {
    if (this.over) return;
    const hero = this.hero;
    this.speed = Math.min(300, this.speed + dt * 4);
    this.dist += this.speed * dt;
    this.safe = Math.max(0, this.safe - dt);
    hero.vy += (this.holding ? 760 : -560) * dt;
    hero.vy = Math.max(-280, Math.min(280, hero.vy));
    hero.y += hero.vy * dt;
    const heroH = hero.size * CREATURE_ASPECT;
    if (hero.y < this.surface) {
      hero.y = this.surface;
      hero.vy = 0;
    }
    if (hero.y + heroH > this.floor) {
      hero.y = this.floor - heroH;
      hero.vy = 0;
    }

    // Breathing: at the surface air fills fast, under water it slowly runs out.
    const atTop = hero.y <= this.surface + 6;
    if (atTop) this.air = Math.min(AIR_MAX, this.air + dt * 9);
    else this.air -= dt;
    if (this.air <= 0) {
      this.air = 0;
      this.end();
      return;
    }

    for (const wd of this.weeds) {
      wd.x -= this.speed * 0.6 * dt;
      if (wd.x < -30) {
        wd.x += this.w + 60;
        wd.h = 30 + Math.random() * 50;
      }
    }

    this.next -= dt;
    if (this.next <= 0) {
      this.spawn();
      this.next = (0.5 + Math.random() * 0.6) * (160 / this.speed);
    }

    const cx = hero.x + hero.size / 2;
    const cy = hero.y + heroH / 2;
    const r = hero.size * 0.38;
    for (const th of this.things) {
      th.t += dt;
      th.x -= this.speed * dt * (th.kind === 'fish' ? 1.25 : 1);
      if (th.kind === 'jelly') th.y = th.base + Math.sin(th.t * 2.2) * 40;
      if (th.kind === 'bubble') th.y = th.base - th.t * 20;
      if (th.taken) continue;
      const info = THING[th.kind];
      const size = th.kind === 'puffer' ? info.size * (1 + Math.max(0, Math.sin(th.t * 2.5)) * 0.5) : info.size;
      if (Math.hypot(th.x - cx, th.y - cy) > r + size * 0.42) continue;
      if (info.bad) {
        if (this.safe > 0) continue;
        th.taken = true;
        this.hearts -= 1;
        this.safe = 1.3;
        hero.vy = -200;
        this.fx.text(cx, cy - 40, '💔', '#FF6B6B');
        this.events.push('hurt');
        if (this.hearts <= 0) {
          this.end();
          return;
        }
        continue;
      }
      th.taken = true;
      if (th.kind === 'bubble') {
        this.air = Math.min(AIR_MAX, this.air + 6);
        this.fx.sparkle(th.x, th.y, '🫧', 5);
        this.events.push('power');
        continue;
      }
      this.score += info.points;
      this.fx.burst(th.x, th.y, th.kind === 'gem' ? '#7FE7FF' : '#FFE66D', th.kind === 'gem' ? 14 : 7, 160);
      this.fx.text(th.x, th.y - 20, `+${info.points}`, th.kind === 'gem' ? '#7FE7FF' : '#FFFFFF');
      this.events.push(th.kind === 'fish' ? 'pop' : 'coin');
    }
    this.things = this.things.filter((th) => th.x > -60 && !(th.taken && !THING[th.kind].bad));
    this.fx.step(dt);
  }

  private spawn() {
    const depth = Math.random();
    const y = this.surface + 40 + depth * (this.floor - this.surface - 80);
    const r = Math.random();
    let kind: Kind;
    // Deeper water: better treasure, more jellyfish.
    if (r < 0.22 + depth * 0.15) kind = depth > 0.4 ? 'jelly' : 'puffer';
    else if (r < 0.32 + depth * 0.15) kind = 'bubble';
    else if (depth > 0.75 && r < 0.55) kind = 'gem';
    else if (depth > 0.4 && r < 0.7) kind = 'shell';
    else kind = 'fish';
    const add = (dx: number, dy: number) =>
      this.things.push({ id: this.seq++, kind, x: this.w + 30 + dx, y: y + dy, base: y + dy, t: Math.random() * 3, taken: false });
    if (kind === 'fish') [0, 36, 72].forEach((dx, i) => add(dx, Math.sin(i) * 14));
    else add(0, 0);
  }

  private end() {
    this.over = true;
    this.events.push('over');
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

export function Dive({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [sim] = useState(() => new DiveSim(width, height));
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(true);
  useKeys((k, down) => {
    if (k === 'space' || k === 'down') sim.hold(down);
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
  const blink = sim.safe > 0 && Math.floor(sim.safe * 10) % 2 === 0;
  const airPct = sim.air / AIR_MAX;
  return (
    <View
      {...tapHandlers(
        () => sim.hold(true),
        () => sim.hold(false),
      )}
      style={[s.world, { width, height }]}
      accessibilityRole="button"
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[s.sky, { height: sim.surface }]} />
        <View style={[s.deep, { top: sim.surface + (height - sim.surface) * 0.45 }]} />
        <View style={[s.deeper, { top: sim.surface + (height - sim.surface) * 0.75 }]} />
        <View style={[s.waves, { top: sim.surface - 4 }]} />
        <Text style={s.sun}>☀️</Text>
        <View style={[s.sand, { top: sim.floor }]} />
        {sim.weeds.map((wd, i) => (
          <Text key={i} style={[s.weed, { left: wd.x, top: sim.floor - wd.h, fontSize: wd.h }]}>
            🌿
          </Text>
        ))}
        {sim.things.map((th) => {
          const info = THING[th.kind];
          const size = th.kind === 'puffer' ? info.size * (1 + Math.max(0, Math.sin(th.t * 2.5)) * 0.5) : info.size;
          return (
            <Text
              key={th.id}
              style={[s.thing, { left: th.x - size / 2, top: th.y - size / 2 - 4, fontSize: size, opacity: th.taken ? 0.3 : 1 }, th.kind === 'fish' && s.flip]}
            >
              {info.emoji}
            </Text>
          );
        })}
        <View style={[s.hero, { left: hero.x, top: hero.y, opacity: blink ? 0.35 : 1, transform: [{ rotate: `${hero.vy / 14}deg` }] }]}>
          <Hero look={look} size={hero.size} />
          <Text style={[s.mask, { left: hero.size * 0.5 - 15, top: -8 }]}>🤿</Text>
        </View>
        <FxLayer fx={sim.fx} />
        <View style={s.hud}>
          <Text style={s.hearts}>{'❤️'.repeat(Math.max(0, sim.hearts))}</Text>
          <View style={s.airBox}>
            <Text style={s.airLabel}>🫧</Text>
            <View style={s.airBar}>
              <View style={[s.airFill, { width: `${airPct * 100}%`, backgroundColor: airPct < 0.3 ? '#FF6B6B' : '#7FE7FF' }]} />
            </View>
          </View>
        </View>
        {airPct < 0.3 && <Text style={s.warn}>{t('arcade.diveAir')}</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#3FA9E0', overflow: 'hidden', borderRadius: 20 },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#CDEFFF' },
  deep: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#2A7FC0' },
  deeper: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#1D5A99' },
  waves: { position: 'absolute', left: 0, right: 0, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF', opacity: 0.7 },
  sun: { position: 'absolute', left: '42%', top: 2, fontSize: 30 },
  sand: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#F2D49B' },
  weed: { position: 'absolute' },
  thing: { position: 'absolute' },
  flip: { transform: [{ scaleX: -1 }] },
  hero: { position: 'absolute' },
  mask: { position: 'absolute', fontSize: 26 },
  hud: { position: 'absolute', left: 10, right: 10, top: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hearts: { fontSize: 18 },
  airBox: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  airLabel: { fontSize: 18 },
  airBar: { width: 110, height: 14, borderRadius: 7, backgroundColor: 'rgba(0,0,0,0.2)', overflow: 'hidden' },
  airFill: { height: '100%' },
  warn: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '45%',
    textAlign: 'center',
    fontSize: 22,
    fontFamily: fonts.bold,
    color: '#FFFFFF',
    textShadowColor: '#000',
    textShadowRadius: 6,
  },
});
