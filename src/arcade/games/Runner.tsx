import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT } from '@/creatures/CreatureView';
import { Fx, FxLayer, tapHandlers, useKeys } from '../fx';
import { Hero, type GameProps } from '../Hero';
import { sfx } from '../sfx';
import { useFrame } from '../useFrame';

type Thing = { id: number; x: number; y: number; size: number; emoji: string; kind: 'rock' | 'star' | 'shield' | 'magnet' };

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
  shield = 0;
  magnet = 0;
  over = false;
  fx = new Fx();
  events: ('jump' | 'coin' | 'over' | 'power' | 'boom')[] = [];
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
    this.magnet = Math.max(0, this.magnet - dt);
    this.fx.step(dt);
    for (const p of this.fx.parts) p.x -= this.speed * dt * 0.5;
    if (hero.y >= this.ground) {
      if (hero.vy > 400) this.fx.burst(hero.x, this.ground, '#C8B79B', 6, 90);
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
      if (th.kind === 'star' && this.magnet > 0 && th.x < this.w * 0.8) {
        // The magnet pulls stars in.
        th.x += (hero.x - th.x) * Math.min(1, dt * 6);
        th.y += (hero.y - hh / 2 - th.y) * Math.min(1, dt * 6);
      }
      const dx = Math.abs(th.x - hero.x);
      const overlapX = dx < hw + th.size * 0.35;
      if (!overlapX) continue;
      if (th.kind !== 'rock') {
        const dy = Math.abs(th.y - (hero.y - hh / 2));
        if (dy < hh / 2 + th.size * 0.4) {
          if (th.kind === 'star') {
            this.stars += 1;
            this.fx.sparkle(th.x, th.y, '✨', 3);
            this.fx.text(th.x, th.y - 20, '+10', '#FFC93C');
            this.events.push('coin');
          } else {
            if (th.kind === 'shield') this.shield = 1;
            else this.magnet = 8;
            this.fx.sparkle(th.x, th.y, th.emoji, 6);
            this.events.push('power');
          }
          th.x = -999;
        }
      } else if (hero.y > th.y - th.size * 0.7) {
        if (this.shield > 0) {
          // The bubble shield takes the bump instead.
          this.shield = 0;
          this.fx.burst(th.x, th.y - th.size / 2, '#4CC9F0', 14);
          th.x = -999;
          this.events.push('boom');
          continue;
        }
        this.over = true;
        this.fx.burst(hero.x, hero.y - hh / 2, '#FF6B6B', 14);
        this.events.push('over');
      }
    }
    this.things = this.things.filter((th) => th.x > -60);
  }

  private spawn() {
    const x = this.w + 40;
    if (Math.random() < 0.08) {
      const kind = Math.random() < 0.5 ? 'shield' : 'magnet';
      this.things.push({ id: this.seq++, x, y: this.ground - this.hero.size * 1.4, size: 36, emoji: kind === 'shield' ? '🛡️' : '🧲', kind });
    } else if (Math.random() < 0.35) {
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
      if (e === 'power') sfx('power');
      if (e === 'boom') sfx('boom');
      if (e === 'over') {
        sfx('over');
        setRunning(false);
        onEnd(sim.score);
      }
    }
    onScore(sim.score);
    setTick((n) => n + 1);
  }, running);

  useKeys((k, down) => {
    if (down && (k === 'space' || k === 'up')) sim.tap();
  });

  const hero = sim.hero;
  const heroH = hero.size * CREATURE_ASPECT;
  return (
    <View {...tapHandlers(() => sim.tap())} style={[s.world, { width, height }]} accessibilityRole="button">
      <View style={[s.sun, { left: width - 90 }]} />
      {sim.clouds.map((c, i) => (
        <Text key={i} style={[s.emoji, { left: c.x, top: c.y, fontSize: c.size }]}>
          ☁️
        </Text>
      ))}
      {/* Far hills drift slowly, near hills a bit faster: depth for free. */}
      {[0, 1, 2].map((i) => (
        <View
          key={'far' + i}
          style={[
            s.hillFar,
            {
              left: (((i * width) / 2 - ((sim.distance * 0.1) % (width / 2)) + width) % (width * 1.5)) - width * 0.4,
              top: sim.ground - height * 0.28,
              width: width * 0.7,
              height: height * 0.6,
              borderRadius: width,
            },
          ]}
        />
      ))}
      {[0, 1, 2].map((i) => (
        <View
          key={'near' + i}
          style={[
            s.hillNear,
            {
              left: (((i * width) / 2 - ((sim.distance * 0.25) % (width / 2)) + width) % (width * 1.5)) - width * 0.3,
              top: sim.ground - height * 0.16,
              width: width * 0.5,
              height: height * 0.5,
              borderRadius: width,
            },
          ]}
        />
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
        {sim.shield > 0 && (
          <View
            style={[
              s.shield,
              { width: hero.size * 1.3, height: hero.size * 1.3, borderRadius: hero.size, left: -hero.size * 0.15, top: heroH / 2 - hero.size * 0.65 },
            ]}
          />
        )}
      </View>
      <FxLayer fx={sim.fx} />
      {sim.magnet > 0 && <Text style={s.badge}>🧲 {Math.ceil(sim.magnet)}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#BDE7FF', overflow: 'hidden', borderRadius: 20 },
  sun: { position: 'absolute', top: 20, width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFD93D' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#7BD389', borderTopWidth: 6, borderTopColor: '#4CAF50' },
  tuft: { position: 'absolute', top: 4, fontSize: 20 },
  emoji: { position: 'absolute' },
  hero: { position: 'absolute' },
  hillFar: { position: 'absolute', backgroundColor: '#A6DDB0' },
  hillNear: { position: 'absolute', backgroundColor: '#8FD39C' },
  shield: { position: 'absolute', borderWidth: 3, borderColor: '#4CC9F0', backgroundColor: 'rgba(76,201,240,0.2)' },
  badge: { position: 'absolute', left: 12, top: 10, fontSize: 20, fontWeight: '700', color: '#2B2D42' },
});
