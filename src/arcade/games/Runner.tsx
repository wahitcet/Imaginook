import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT } from '@/creatures/CreatureView';
import { Hero, type GameProps } from '../Hero';
import { sfx } from '../sfx';
import { useFrame } from '../useFrame';

type Thing = { id: number; x: number; y: number; size: number; emoji: string; kind: 'rock' | 'star' };

const OBSTACLES = ['🪨', '🌵', '🍄', '🪵'];
const GRAVITY = 2600;

/** The runner world: plain numbers changed by step() and tap(); the screen just draws them. */
class RunnerSim {
  w: number;
  h: number;
  ground: number;
  hero: { x: number; y: number; vy: number; size: number; jumps: number; spin: number };
  things: Thing[] = [];
  clouds: { x: number; y: number; size: number }[];
  speed = 280;
  distance = 0;
  stars = 0;
  nextThing = 1.2;
  over = false;
  events: ('jump' | 'coin' | 'over')[] = [];
  private seq = 0;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.ground = h * 0.8;
    const size = Math.min(h * 0.2, 110);
    this.hero = { x: w * 0.18, y: this.ground, vy: 0, size, jumps: 0, spin: 0 };
    this.clouds = [0, 1, 2].map((i) => ({ x: (w / 3) * i + 40, y: 20 + i * 24, size: 34 + i * 6 }));
  }

  get score() {
    return Math.floor(this.distance / 20) + this.stars * 10;
  }

  tap() {
    if (this.over || this.hero.jumps >= 2) return;
    this.hero.vy = this.hero.jumps === 0 ? -980 : -820;
    this.hero.jumps += 1;
    this.events.push('jump');
  }

  step(dt: number) {
    if (this.over) return;
    const hero = this.hero;
    this.speed = Math.min(620, this.speed + dt * 9);
    this.distance += this.speed * dt;

    hero.vy += GRAVITY * dt;
    hero.y += hero.vy * dt;
    hero.spin = hero.jumps === 2 ? hero.spin + dt * 720 : 0;
    if (hero.y >= this.ground) {
      hero.y = this.ground;
      hero.vy = 0;
      hero.jumps = 0;
    }

    for (const c of this.clouds) {
      c.x -= this.speed * 0.15 * dt;
      if (c.x < -80) c.x = this.w + 20;
    }

    this.nextThing -= dt;
    if (this.nextThing <= 0) {
      this.spawn();
      // Shorter gaps as it speeds up, never so short a jump can't clear them.
      this.nextThing = (0.9 + Math.random() * 1.1) * (300 / this.speed) + 0.35;
    }

    const hw = hero.size * 0.36;
    const hh = hero.size * CREATURE_ASPECT * 0.8;
    for (const th of this.things) {
      th.x -= this.speed * dt;
      const dx = Math.abs(th.x - hero.x);
      const overlapX = dx < hw + th.size * 0.35;
      if (!overlapX) continue;
      if (th.kind === 'star') {
        const dy = Math.abs(th.y - (hero.y - hh / 2));
        if (dy < hh / 2 + th.size * 0.4) {
          th.x = -999;
          this.stars += 1;
          this.events.push('coin');
        }
      } else if (hero.y > th.y - th.size * 0.7) {
        this.over = true;
        this.events.push('over');
      }
    }
    this.things = this.things.filter((th) => th.x > -60);
  }

  private spawn() {
    const x = this.w + 40;
    if (Math.random() < 0.35) {
      // A little arc of stars to jump for.
      const y = this.ground - this.hero.size * (1.2 + Math.random());
      for (let i = 0; i < 3; i++)
        this.things.push({ id: this.seq++, x: x + i * 44, y: y - Math.sin((i / 2) * Math.PI) * 30, size: 32, emoji: '⭐', kind: 'star' });
    } else {
      const size = 40 + Math.random() * 22;
      this.things.push({ id: this.seq++, x, y: this.ground, size, emoji: OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)], kind: 'rock' });
    }
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

export function Runner({ look, width, height, onScore, onEnd }: GameProps) {
  const [sim] = useState(() => new RunnerSim(width, height));
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(true);

  useFrame((dt) => {
    sim.step(dt);
    for (const e of sim.drain()) {
      if (e === 'jump') sfx('jump');
      if (e === 'coin') sfx('coin');
      if (e === 'over') {
        sfx('over');
        setRunning(false);
        onEnd(sim.score);
      }
    }
    onScore(sim.score);
    setTick((n) => n + 1);
  }, running);

  const hero = sim.hero;
  const heroH = hero.size * CREATURE_ASPECT;
  return (
    <Pressable onPressIn={() => sim.tap()} style={[s.world, { width, height }]} accessibilityRole="button">
      <View style={[s.sun, { left: width - 90 }]} />
      {sim.clouds.map((c, i) => (
        <Text key={i} style={[s.emoji, { left: c.x, top: c.y, fontSize: c.size }]}>
          ☁️
        </Text>
      ))}
      <View style={[s.ground, { top: sim.ground }]}>
        {/* Grass tufts scroll with the ground so it feels like running. */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Text key={i} style={[s.tuft, { left: (((i * width) / 5 - (sim.distance % (width / 5)) + width) % (width + 40)) - 20 }]}>
            🌱
          </Text>
        ))}
      </View>
      {sim.things.map((th) => (
        <Text key={th.id} style={[s.emoji, { left: th.x - th.size / 2, top: th.y - th.size * 1.05, fontSize: th.size }]}>
          {th.emoji}
        </Text>
      ))}
      <View style={[s.hero, { left: hero.x - hero.size / 2, top: hero.y - heroH, transform: [{ rotate: `${hero.spin}deg` }] }]}>
        <Hero look={look} size={hero.size} />
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#BDE7FF', overflow: 'hidden', borderRadius: 20 },
  sun: { position: 'absolute', top: 20, width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFD93D' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#7BD389', borderTopWidth: 6, borderTopColor: '#4CAF50' },
  tuft: { position: 'absolute', top: 4, fontSize: 20 },
  emoji: { position: 'absolute' },
  hero: { position: 'absolute' },
});
