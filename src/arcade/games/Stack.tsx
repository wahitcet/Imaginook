import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT } from '@/creatures/CreatureView';
import { useAppStore } from '@/store/AppStore';
import { fonts } from '@/theme';
import { Fx, FxLayer, tapHandlers, useKeys } from '../fx';
import { Hero, type GameProps } from '../Hero';
import { playLaneNote, sfx, type Sfx } from '../sfx';
import { useFrame } from '../useFrame';

const BLOCK_H = 34;
const COLORS = ['#FF6B6B', '#FF9F43', '#FFC93C', '#3DDC97', '#4CC9F0', '#7B5CFF', '#FF8FC7'];

type Block = { x: number; w: number; color: string };
type Chip = { id: number; x: number; y: number; w: number; vy: number; color: string; rot: number };

/** Blocks slide in from the side; tap to drop. Whatever hangs over falls off, a perfect drop keeps it whole. */
class StackSim {
  w: number;
  h: number;
  tower: Block[] = [];
  moving: { x: number; w: number; dir: number; speed: number };
  chips: Chip[] = [];
  perfect = 0;
  score = 0;
  cam = 0;
  hop = 0;
  over = false;
  fx = new Fx();
  events: (Sfx | 'perfect')[] = [];
  private seq = 0;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    const base = Math.min(w * 0.55, 300);
    this.tower.push({ x: (w - base) / 2, w: base, color: '#B08968' });
    this.moving = { x: 0, w: base, dir: 1, speed: 160 };
  }

  /** Screen y of the top of block `i` (block 0 sits on the ground). */
  yOf(i: number) {
    return this.h - 40 - (i + 1) * BLOCK_H + this.cam;
  }

  step(dt: number) {
    this.hop = Math.max(0, this.hop - dt * 3);
    for (const c of this.chips) {
      c.vy += 1400 * dt;
      c.y += c.vy * dt;
      c.rot += 160 * dt;
    }
    this.chips = this.chips.filter((c) => c.y < this.h + 200);
    // The camera rises with the tower so the top stays in view.
    const want = Math.max(0, (this.tower.length - 1) * BLOCK_H - this.h * 0.45);
    this.cam += (want - this.cam) * Math.min(1, dt * 5);
    this.fx.step(dt);
    if (this.over) return;
    const m = this.moving;
    m.x += m.dir * m.speed * dt;
    if (m.x < -m.w * 0.3) {
      m.x = -m.w * 0.3;
      m.dir = 1;
    }
    if (m.x + m.w > this.w + m.w * 0.3) {
      m.x = this.w + m.w * 0.3 - m.w;
      m.dir = -1;
    }
  }

  tap() {
    if (this.over) return;
    const top = this.tower[this.tower.length - 1];
    const m = this.moving;
    const color = COLORS[(this.tower.length - 1) % COLORS.length];
    const y = this.yOf(this.tower.length);
    let left = Math.max(m.x, top.x);
    let right = Math.min(m.x + m.w, top.x + top.w);
    if (right - left <= 0) {
      // Missed the tower completely: the block tumbles down and the game ends.
      this.chips.push({ id: this.seq++, x: m.x, y, w: m.w, vy: 0, color, rot: 0 });
      this.over = true;
      this.events.push('over');
      return;
    }
    const off = Math.abs(m.x - top.x);
    if (off < 7) {
      // Perfect! Snap into place, and every few perfects the block grows back a little.
      left = top.x;
      right = top.x + top.w;
      this.perfect += 1;
      if (this.perfect >= 3) {
        const grow = Math.min(18, this.w * 0.7 - top.w);
        if (grow > 0) {
          left -= grow / 2;
          right += grow / 2;
        }
      }
      this.fx.sparkle((left + right) / 2, y, '✨', 6);
      this.events.push('perfect');
    } else {
      this.perfect = 0;
      const cutX = m.x < top.x ? m.x : right;
      const cutW = m.w - (right - left);
      this.chips.push({ id: this.seq++, x: cutX, y, w: cutW, vy: 0, color, rot: 0 });
      this.events.push('step');
    }
    this.tower.push({ x: left, w: right - left, color });
    const points = this.perfect > 0 ? 1 + Math.min(this.perfect, 5) : 1;
    this.score += points;
    this.fx.text((left + right) / 2, y - 10, this.perfect > 0 ? `+${points} 🌟` : `+${points}`, this.perfect > 0 ? '#FFC93C' : '#FFFFFF');
    this.hop = 1;
    // The next block comes from a side, a bit faster each time.
    const fromLeft = this.tower.length % 2 === 0;
    this.moving = {
      x: fromLeft ? -(right - left) * 0.3 : this.w - (right - left) * 0.7,
      w: right - left,
      dir: fromLeft ? 1 : -1,
      speed: Math.min(170 + this.tower.length * 9, 430),
    };
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

export function Stack({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [sim] = useState(() => new StackSim(width, height));
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(true);
  const [ended, setEnded] = useState(false);
  useKeys((k, down) => {
    if (down && (k === 'space' || k === 'down')) sim.tap();
  });

  useFrame((dt) => {
    sim.step(dt);
    for (const e of sim.drain()) {
      if (e === 'perfect') playLaneNote('bell', Math.max(0, 7 - sim.perfect));
      else if (e === 'over') {
        sfx('over');
        setEnded(true);
        setTimeout(() => {
          setRunning(false);
          onEnd(sim.score);
        }, 900);
      } else sfx(e);
    }
    onScore(sim.score);
    setTick((n) => n + 1);
  }, running);

  const top = sim.tower[sim.tower.length - 1];
  const heroSize = Math.min(top.w * 0.6, 64);
  const heroH = heroSize * CREATURE_ASPECT;
  const level = sim.tower.length - 1;
  // The sky gets deeper the higher the tower goes.
  const sky = level < 15 ? '#CDEBFF' : level < 30 ? '#B9D4FF' : level < 45 ? '#C9B6FF' : '#2E2366';
  return (
    <View {...tapHandlers(() => sim.tap())} style={[s.world, { width, height, backgroundColor: sky }]} accessibilityRole="button">
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Text style={[s.cloud, { top: 60 + (sim.cam % 300), left: 20 }]}>☁️</Text>
        <Text style={[s.cloud, { top: 200 + ((sim.cam * 0.7) % 300), right: 30 }]}>☁️</Text>
        <View style={[s.ground, { top: height - 40 + sim.cam }]} />
        {sim.tower.map((b, i) => {
          const y = sim.yOf(i);
          if (y > height + 10 || y < -BLOCK_H) return null;
          return (
            <View key={i} style={[s.block, { left: b.x, top: y, width: b.w, backgroundColor: b.color }]}>
              <View style={s.blockShine} />
            </View>
          );
        })}
        {!sim.over && !ended && (
          <View
            style={[
              s.block,
              { left: sim.moving.x, top: sim.yOf(sim.tower.length), width: sim.moving.w, backgroundColor: COLORS[(sim.tower.length - 1) % COLORS.length] },
            ]}
          >
            <View style={s.blockShine} />
          </View>
        )}
        {sim.chips.map((c) => (
          <View key={c.id} style={[s.block, { left: c.x, top: c.y, width: c.w, backgroundColor: c.color, transform: [{ rotate: `${c.rot}deg` }] }]} />
        ))}
        <View
          style={[
            s.hero,
            {
              left: top.x + top.w / 2 - heroSize / 2,
              top: sim.yOf(level) - heroH - Math.sin(sim.hop * Math.PI) * 24,
            },
          ]}
        >
          <Hero look={look} size={heroSize} />
        </View>
        <FxLayer fx={sim.fx} />
        <Text style={s.floors}>{t('arcade.stackFloors', { n: String(level) })}</Text>
        {sim.perfect >= 2 && <Text style={s.perfect}>{t('arcade.stackPerfect', { n: String(sim.perfect) })}</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  world: { overflow: 'hidden', borderRadius: 20 },
  cloud: { position: 'absolute', fontSize: 48, opacity: 0.8 },
  ground: { position: 'absolute', left: 0, right: 0, height: 400, backgroundColor: '#7BD389', borderTopWidth: 6, borderTopColor: '#4CAF50' },
  block: { position: 'absolute', height: BLOCK_H, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(0,0,0,0.15)', overflow: 'hidden' },
  blockShine: { position: 'absolute', left: 4, right: 4, top: 3, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.45)' },
  hero: { position: 'absolute' },
  floors: { position: 'absolute', left: 12, top: 10, fontSize: 18, fontFamily: fonts.bold, color: '#2B2D42' },
  perfect: { position: 'absolute', right: 12, top: 10, fontSize: 18, fontFamily: fonts.bold, color: '#FF6B6B' },
});
