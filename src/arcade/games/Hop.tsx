import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT } from '@/creatures/CreatureView';
import { useAppStore } from '@/store/AppStore';
import { fonts } from '@/theme';
import { Fx, FxLayer, useDrag, useKeys, type Draggable } from '../fx';
import { Hero, type GameProps } from '../Hero';
import { sfx, type Sfx } from '../sfx';
import { useFrame } from '../useFrame';

const GRAVITY = 1500;
const BOUNCE = 900;
const SPRING = 1450;

type Kind = 'cloud' | 'move' | 'puff';
type Item = 'star' | 'spring' | 'rocket' | 'bee' | null;
type Cloud = { id: number; x: number; y: number; w: number; kind: Kind; vx: number; item: Item; gone: number; squish: number };

/** Sky colors as you climb: morning, noon, sunset, then space. */
const SKY: [number, [number, number, number]][] = [
  [0, [189, 231, 255]],
  [1500, [142, 197, 255]],
  [3500, [255, 170, 190]],
  [6000, [91, 75, 183]],
  [9000, [27, 19, 64]],
];

function skyAt(height: number) {
  for (let i = 1; i < SKY.length; i++) {
    const [h1, c1] = SKY[i];
    const [h0, c0] = SKY[i - 1];
    if (height <= h1) {
      const t = (height - h0) / (h1 - h0);
      return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * t)).join(',')})`;
    }
  }
  return 'rgb(27,19,64)';
}

/** An endless climb: the creature bounces on clouds, the finger (or arrows) steers left and right. */
class HopSim implements Draggable {
  w: number;
  h: number;
  hero: { x: number; y: number; vy: number; size: number; squash: number; rocket: number };
  clouds: Cloud[] = [];
  cam: number;
  startY: number;
  best = 0;
  bonus = 0;
  over = false;
  fx = new Fx();
  events: Sfx[] = [];
  dark: { x: number; y: number; s: number }[];
  private steer = 0;
  private grabX: number | null = null;
  private dragX: number | null = null;
  private top: number;
  private seq = 0;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    const size = Math.min(w * 0.15, h * 0.11, 72);
    this.startY = h - 40;
    this.cam = 0;
    this.hero = { x: w / 2, y: this.startY - 1, vy: -BOUNCE, size, squash: 0, rocket: 0 };
    this.clouds.push({ id: this.seq++, x: w / 2, y: this.startY, w: Math.min(w * 0.5, 260), kind: 'cloud', vx: 0, item: null, gone: 0, squish: 0 });
    this.top = this.startY;
    this.fill();
    this.dark = Array.from({ length: 24 }, () => ({ x: Math.random() * w, y: Math.random() * h, s: 2 + Math.random() * 3 }));
  }

  get height() {
    return Math.max(0, this.startY - this.hero.y);
  }

  get score() {
    return Math.floor(this.best / 10) + this.bonus;
  }

  grab() {
    this.grabX = this.hero.x;
  }
  drag(dx: number) {
    if (this.grabX !== null) this.dragX = this.grabX + dx * 1.3;
  }
  release() {
    this.grabX = null;
    this.dragX = null;
  }
  key(dir: number, down: boolean) {
    if (down) this.steer = dir;
    else if (this.steer === dir) this.steer = 0;
  }

  private fill() {
    while (this.top > this.cam - this.h * 0.5) {
      // Gaps grow with height, but always stay inside one bounce.
      const climb = this.startY - this.top;
      const gap = Math.min(70 + climb / 60 + Math.random() * 60, 230);
      const y = this.top - gap;
      // Cloud sizes follow a phone-sized width, so a big screen doesn't get giant clouds.
      const u = Math.min(this.w, 480);
      const w = Math.max(u * 0.2, u * (0.34 - climb / 40000));
      const roll = Math.random();
      const kind: Kind = climb > 800 && roll < 0.22 ? 'move' : climb > 1500 && roll < 0.36 ? 'puff' : 'cloud';
      const itemRoll = Math.random();
      let item: Item = null;
      if (kind !== 'puff') {
        if (itemRoll < 0.12) item = 'star';
        else if (itemRoll < 0.17) item = 'spring';
        else if (itemRoll < 0.19 && climb > 600) item = 'rocket';
      }
      this.clouds.push({
        id: this.seq++,
        x: w / 2 + Math.random() * (this.w - w),
        y,
        w,
        kind,
        vx: kind === 'move' ? (Math.random() < 0.5 ? -1 : 1) * (50 + Math.min(climb / 50, 90)) : 0,
        item,
        gone: 0,
        squish: 0,
      });
      // Now and then a bee floats between clouds: bounce on its head, don't bump into it.
      if (climb > 1200 && Math.random() < 0.12)
        this.clouds.push({ id: this.seq++, x: Math.random() * this.w, y: y - gap / 2, w: 44, kind: 'move', vx: 70, item: 'bee', gone: 0, squish: 0 });
      this.top = y;
    }
  }

  step(dt: number) {
    if (this.over) return;
    const hero = this.hero;
    // Steering: follow the finger, or slide with the arrows.
    if (this.dragX !== null) hero.x += (this.dragX - hero.x) * Math.min(1, dt * 14);
    else hero.x += this.steer * 380 * dt;
    if (hero.x < -hero.size / 2) {
      hero.x += this.w + hero.size;
      if (this.grabX !== null) this.grabX += this.w + hero.size;
      if (this.dragX !== null) this.dragX += this.w + hero.size;
    }
    if (hero.x > this.w + hero.size / 2) {
      hero.x -= this.w + hero.size;
      if (this.grabX !== null) this.grabX -= this.w + hero.size;
      if (this.dragX !== null) this.dragX -= this.w + hero.size;
    }

    const prevY = hero.y;
    if (hero.rocket > 0) {
      hero.rocket -= dt;
      hero.vy = -1100;
      if (Math.random() < 0.6) this.fx.burst(hero.x, hero.y, Math.random() < 0.5 ? '#FFC93C' : '#FF6B6B', 1, 120);
    } else hero.vy += GRAVITY * dt;
    hero.y += hero.vy * dt;
    hero.squash = Math.max(0, hero.squash - dt * 4);

    const half = hero.size * 0.32;
    const bodyH = hero.size * CREATURE_ASPECT;
    for (const c of this.clouds) {
      if (c.gone) {
        c.gone += dt;
        continue;
      }
      c.squish = Math.max(0, c.squish - dt * 5);
      if (c.vx) {
        c.x += c.vx * dt;
        if (c.x < c.w / 2 || c.x > this.w - c.w / 2) c.vx = -c.vx;
      }
      const near = Math.abs(hero.x - c.x) < c.w / 2 + half;
      if (c.item === 'bee') {
        if (!near || hero.rocket > 0) continue;
        if (hero.vy > 0 && prevY <= c.y - 10 && hero.y >= c.y - 10) {
          // A stomp! The bee buzzes off and gives points.
          c.gone = 0.001;
          hero.vy = -BOUNCE * 1.1;
          this.bonus += 10;
          this.fx.sparkle(c.x, c.y, '💫', 6);
          this.fx.text(c.x, c.y - 30, '+10', '#FFC93C');
          this.events.push('pop');
        } else if (hero.y > c.y - 14 && hero.y - bodyH < c.y + 14) {
          this.end();
          return;
        }
        continue;
      }
      // Stars float above the cloud: grab them on the way through.
      if (c.item === 'star' && near && Math.abs(hero.y - bodyH / 2 - (c.y - 40)) < bodyH / 2 + 16) {
        c.item = null;
        this.bonus += 5;
        this.fx.sparkle(c.x, c.y - 40, '⭐', 5);
        this.fx.text(c.x, c.y - 70, '+5', '#FFC93C');
        this.events.push('coin');
      }
      if (c.item === 'rocket' && near && Math.abs(hero.y - bodyH / 2 - (c.y - 34)) < bodyH / 2 + 18) {
        c.item = null;
        hero.rocket = 2.2;
        this.fx.sparkle(c.x, c.y - 34, '🔥', 6);
        this.events.push('power');
      }
      // Landing only counts when falling onto the top of the cloud.
      if (hero.vy > 0 && near && prevY <= c.y && hero.y >= c.y) {
        hero.y = c.y;
        const spring = c.item === 'spring';
        hero.vy = spring ? -SPRING : -BOUNCE;
        hero.squash = 1;
        c.squish = 1;
        this.events.push(spring ? 'power' : 'jump');
        if (spring) this.fx.sparkle(c.x, c.y - 10, '✨', 6);
        if (c.kind === 'puff') {
          c.gone = 0.001;
          this.fx.burst(c.x, c.y, '#FFFFFF', 12, 160);
        }
      }
    }
    this.clouds = this.clouds.filter((c) => c.y < this.cam + this.h + 60 && c.gone < 0.4);

    this.best = Math.max(this.best, this.height);
    // The camera only goes up, keeping the creature in the lower half.
    this.cam = Math.min(this.cam, hero.y - this.h * 0.55);
    this.fill();
    this.fx.step(dt);
    if (hero.y - bodyH > this.cam + this.h + 20) this.end();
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

export function Hop({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [sim] = useState(() => new HopSim(width, height));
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
  const night = Math.min(1, Math.max(0, (sim.best - 4500) / 3000));
  const sq = hero.squash;
  return (
    <View {...pan} style={[s.world, { width, height, backgroundColor: skyAt(sim.best) }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {night > 0 && sim.dark.map((d, i) => <View key={i} style={[s.star, { left: d.x, top: d.y, width: d.s, height: d.s, opacity: night }]} />)}
        {night > 0.5 && <Text style={[s.planet, { opacity: night }]}>🪐</Text>}
        <View style={{ transform: [{ translateY: -sim.cam }] }}>
          {sim.clouds.map((c) => {
            if (c.item === 'bee')
              return (
                <Text
                  key={c.id}
                  style={[
                    s.item,
                    { left: c.x - 22, top: c.y - 30, fontSize: 36, opacity: c.gone ? 1 - c.gone / 0.4 : 1, transform: [{ scaleX: c.vx > 0 ? -1 : 1 }] },
                  ]}
                >
                  🐝
                </Text>
              );
            const puff = Math.min(c.w * 0.32, 42);
            const tint = c.kind === 'puff' ? '#FFE3F1' : c.kind === 'move' ? '#DDF3FF' : '#FFFFFF';
            return (
              <View
                key={c.id}
                style={[
                  s.cloudWrap,
                  { left: c.x - c.w / 2, top: c.y - 6, width: c.w, opacity: c.gone ? 1 - c.gone / 0.4 : c.kind === 'puff' ? 0.85 : 1 },
                  { transform: [{ scaleY: 1 - c.squish * 0.25 }, { translateY: c.squish * 4 }] },
                ]}
              >
                <View style={[s.puffL, { backgroundColor: tint, width: puff, height: puff, borderRadius: puff / 2, top: -puff * 0.45 }]} />
                <View style={[s.puffR, { backgroundColor: tint, width: puff * 0.75, height: puff * 0.75, borderRadius: puff, top: -puff * 0.3 }]} />
                <View
                  style={[
                    s.cloud,
                    { backgroundColor: tint, borderColor: c.kind === 'puff' ? '#FF8FC7' : '#C9E6FF', borderStyle: c.kind === 'puff' ? 'dashed' : 'solid' },
                  ]}
                />
                {c.item === 'star' && <Text style={[s.item, s.itemStar, { left: c.w / 2 - 15 }]}>⭐</Text>}
                {c.item === 'spring' && <Text style={[s.item, s.itemSpring, { left: c.w / 2 - 15 }]}>🍄</Text>}
                {c.item === 'rocket' && <Text style={[s.item, s.itemRocket, { left: c.w / 2 - 17 }]}>🚀</Text>}
              </View>
            );
          })}
          <View
            style={[
              s.hero,
              {
                left: hero.x - hero.size / 2,
                top: hero.y - heroH,
                transform: [{ translateY: heroH * sq * 0.12 }, { scaleY: 1 - sq * 0.22 }, { scaleX: 1 + sq * 0.16 }],
              },
            ]}
          >
            {hero.rocket > 0 && <Text style={[s.flame, { left: hero.size / 2 - 16, top: heroH - 6 }]}>🔥</Text>}
            <Hero look={look} size={hero.size} />
          </View>
          <FxLayer fx={sim.fx} />
        </View>
        <Text style={[s.meter, night > 0.5 && s.meterNight]}>{t('arcade.hopHeight', { n: String(Math.floor(sim.best / 10)) })}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  world: { overflow: 'hidden', borderRadius: 20 },
  star: { position: 'absolute', borderRadius: 3, backgroundColor: '#FFFFFF' },
  planet: { position: 'absolute', right: 24, top: 60, fontSize: 64 },
  cloudWrap: { position: 'absolute', height: 20 },
  cloud: { position: 'absolute', left: 0, right: 0, top: 0, height: 20, borderRadius: 10, borderWidth: 2 },
  puffL: { position: 'absolute', left: '14%' },
  puffR: { position: 'absolute', right: '16%' },
  item: { position: 'absolute' },
  itemStar: { top: -54, fontSize: 28 },
  itemSpring: { top: -30, fontSize: 28 },
  itemRocket: { top: -52, fontSize: 32 },
  hero: { position: 'absolute' },
  flame: { position: 'absolute', fontSize: 30, transform: [{ rotate: '180deg' }] },
  meter: { position: 'absolute', left: 12, top: 10, fontSize: 18, fontFamily: fonts.bold, color: '#2B2D42' },
  meterNight: { color: '#FFFFFF' },
});
