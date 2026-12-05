import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Fx, FxLayer, tapHandlers } from '../fx';
import { Hero, type GameProps } from '../Hero';
import { sfx } from '../sfx';
import { useFrame } from '../useFrame';

const COLORS = ['#FF6B6B', '#FFC93C', '#3DDC97', '#4CC9F0', '#B57BFF', '#FF8FC7'];
const GAME_SECS = 40;

type Kind = 'plain' | 'gold' | 'cloud' | 'freeze' | 'bomb' | 'time';
const SPECIAL: Partial<Record<Kind, string>> = { gold: '⭐', freeze: '❄️', bomb: '💥', time: '⏰' };
const SPECIAL_COLOR: Partial<Record<Kind, string>> = { gold: '#FFD700', freeze: '#9BE7FF', bomb: '#FF9F43', time: '#C3F584' };
type Balloon = { id: number; x: number; y: number; r: number; speed: number; sway: number; color: string; kind: Kind; popped: number };

class BalloonSim {
  w: number;
  h: number;
  balloons: Balloon[] = [];
  score = 0;
  time = GAME_SECS;
  shake = 0;
  freeze = 0;
  combo = 0;
  over = false;
  fx = new Fx();
  events: ('pop' | 'gold' | 'bad' | 'over' | 'power' | 'boom')[] = [];
  private lastPop = -9;
  private nextSpawn = 0;
  private seq = 0;
  private clock = 0;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
  }

  step(dt: number) {
    if (this.over) return;
    this.clock += dt;
    this.time = Math.max(0, this.time - dt);
    this.shake = Math.max(0, this.shake - dt);
    this.freeze = Math.max(0, this.freeze - dt);
    this.fx.step(dt);
    if (this.time === 0) {
      this.over = true;
      this.events.push('over');
      return;
    }
    // Faster and busier as the clock runs down.
    const pace = 1 + (GAME_SECS - this.time) / GAME_SECS;
    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0) {
      this.spawn(pace);
      this.nextSpawn = (0.45 + Math.random() * 0.5) / pace;
    }
    for (const b of this.balloons) {
      if (b.popped) b.popped += dt;
      else if (this.freeze === 0) b.y -= b.speed * pace * dt;
    }
    this.balloons = this.balloons.filter((b) => b.y > -b.r * 3 && b.popped < 0.3);
  }

  private spawn(pace: number) {
    const r = Math.min(this.w, this.h) * (0.07 + Math.random() * 0.03);
    const roll = Math.random();
    const kind: Kind =
      roll < 0.07 ? 'gold' : roll < 0.1 ? 'freeze' : roll < 0.13 ? 'bomb' : roll < 0.15 ? 'time' : roll < 0.27 + pace * 0.04 ? 'cloud' : 'plain';
    this.balloons.push({
      id: this.seq++,
      x: r + Math.random() * (this.w - r * 2),
      y: this.h + r,
      r,
      speed: 70 + Math.random() * 60,
      sway: Math.random() * Math.PI * 2,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      kind,
      popped: 0,
    });
  }

  xOf(b: Balloon) {
    return b.x + Math.sin(this.clock * 1.6 + b.sway) * b.r * 0.5;
  }

  tap(x: number, y: number) {
    if (this.over) return;
    // The top-most balloon under the finger, with a generous touch area for small fingers.
    for (let i = this.balloons.length - 1; i >= 0; i--) {
      const b = this.balloons[i];
      if (b.popped || Math.hypot(this.xOf(b) - x, b.y - y) > b.r * 1.35) continue;
      this.pop(b);
      return;
    }
  }

  private pop(b: Balloon, chain = false) {
    b.popped = 0.001;
    const x = this.xOf(b);
    if (b.kind === 'cloud') {
      if (chain) return;
      this.score = Math.max(0, this.score - 3);
      this.shake = 0.35;
      this.combo = 0;
      this.fx.text(x, b.y, '-3', '#FF6B6B');
      this.fx.burst(x, b.y, '#6B6E85', 10);
      this.events.push('bad');
      return;
    }
    // Quick pops in a row build a streak; from 5 on every balloon counts double.
    this.combo = this.clock - this.lastPop < 0.7 ? this.combo + 1 : 1;
    this.lastPop = this.clock;
    const bonus = this.combo >= 5 ? 2 : 1;
    const points = (b.kind === 'gold' ? 5 : 1) * bonus;
    this.score += points;
    this.fx.burst(x, b.y, SPECIAL_COLOR[b.kind] ?? b.color, 12);
    this.fx.text(x, b.y - b.r, '+' + points, b.kind === 'gold' ? '#FFC93C' : '#FFFFFF');
    if (b.kind === 'freeze') {
      this.freeze = 3;
      this.fx.sparkle(x, b.y, '❄️', 8);
      this.events.push('power');
    } else if (b.kind === 'time') {
      this.time += 5;
      this.fx.text(x, b.y - b.r - 30, '+5 ⏱️', '#3DDC97');
      this.events.push('power');
    } else if (b.kind === 'bomb') {
      // A bomb balloon pops every balloon around it (storm clouds are safe from it).
      this.events.push('boom');
      for (const o of this.balloons) if (!o.popped && Math.hypot(this.xOf(o) - x, o.y - b.y) < Math.min(this.w, this.h) * 0.35) this.pop(o, true);
    } else this.events.push(b.kind === 'gold' ? 'gold' : 'pop');
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

export function Balloons({ look, width, height, onScore, onEnd }: GameProps) {
  const [sim] = useState(() => new BalloonSim(width, height));
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(true);

  useFrame((dt) => {
    sim.step(dt);
    for (const e of sim.drain()) {
      if (e === 'pop') sfx('pop');
      if (e === 'gold') sfx('coin');
      if (e === 'bad') sfx('bad');
      if (e === 'power') sfx('power');
      if (e === 'boom') sfx('boom');
      if (e === 'over') {
        sfx('win');
        setRunning(false);
        onEnd(sim.score);
      }
    }
    onScore(sim.score);
    setTick((n) => n + 1);
  }, running);

  const shakeX = sim.shake > 0 ? Math.sin(sim.shake * 60) * 8 : 0;
  return (
    <View
      {...tapHandlers((x, y) => sim.tap(x, y))}
      style={[s.world, { width, height, transform: [{ translateX: shakeX }] }, sim.freeze > 0 && s.frozenWorld]}
      accessibilityRole="button"
    >
      {/* Children must not catch the touch, so its location stays relative to the playfield. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Text style={s.timer}>⏱️ {Math.ceil(sim.time)}</Text>
        {sim.balloons.map((b) => {
          const x = sim.xOf(b);
          const popScale = b.popped ? 1 + b.popped * 4 : 1;
          const opacity = b.popped ? 1 - b.popped / 0.3 : 1;
          if (b.kind === 'cloud')
            return (
              <Text key={b.id} style={[s.cloud, { left: x - b.r * 1.2, top: b.y - b.r, fontSize: b.r * 2, opacity, transform: [{ scale: popScale }] }]}>
                ⛈️
              </Text>
            );
          return (
            <View key={b.id} style={[s.balloonWrap, { left: x - b.r, top: b.y - b.r, opacity, transform: [{ scale: popScale }] }]}>
              <View style={[s.balloon, { width: b.r * 2, height: b.r * 2.3, borderRadius: b.r, backgroundColor: SPECIAL_COLOR[b.kind] ?? b.color }]}>
                <View style={[s.shine, { width: b.r * 0.4, height: b.r * 0.6, borderRadius: b.r * 0.3 }]} />
                {SPECIAL[b.kind] && <Text style={[s.goldStar, { fontSize: b.r * 0.9 }]}>{SPECIAL[b.kind]}</Text>}
              </View>
              <View style={[s.string, { height: b.r * 1.4 }]} />
            </View>
          );
        })}
        {sim.combo >= 5 && <Text style={s.combo}>🔥 x2 · {sim.combo}</Text>}
        {sim.freeze > 0 && <Text style={s.frozen}>❄️ {Math.ceil(sim.freeze)}</Text>}
        <FxLayer fx={sim.fx} />
        <View style={s.hero}>
          <Hero look={look} size={Math.min(height * 0.18, 96)} />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#E6F4FF', overflow: 'hidden', borderRadius: 20 },
  timer: { position: 'absolute', top: 10, right: 14, fontSize: 22, fontWeight: '700', color: '#2B2D42' },
  cloud: { position: 'absolute' },
  balloonWrap: { position: 'absolute', alignItems: 'center' },
  balloon: { alignItems: 'center', justifyContent: 'center' },
  shine: { position: 'absolute', top: '15%', left: '18%', backgroundColor: 'rgba(255,255,255,0.55)' },
  goldStar: {},
  combo: { position: 'absolute', top: 10, left: 14, fontSize: 20, fontWeight: '700', color: '#FF6B6B' },
  frozen: { position: 'absolute', top: 44, right: 14, fontSize: 20, fontWeight: '700', color: '#2B7FC0' },
  frozenWorld: { backgroundColor: '#D6F3FF' },
  string: { width: 2, backgroundColor: 'rgba(43,45,66,0.4)' },
  hero: { position: 'absolute', left: 12, bottom: 8 },
});
