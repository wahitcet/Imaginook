import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CREATURE_ASPECT } from '@/creatures/CreatureView';
import { useAppStore } from '@/store/AppStore';
import { fonts } from '@/theme';
import { Fx, FxLayer, useDrag, useKeys, type Draggable } from '../fx';
import { Hero, type GameProps } from '../Hero';
import { sfx, type Sfx } from '../sfx';
import { useFrame } from '../useFrame';

type Kind = 'rock' | 'alien' | 'ufo' | 'boss';
const ENEMY: Record<Kind, { emoji: string; hp: number; size: number; points: number; color: string }> = {
  rock: { emoji: '☄️', hp: 1, size: 38, points: 1, color: '#FF9F43' },
  alien: { emoji: '👾', hp: 2, size: 40, points: 2, color: '#B57BFF' },
  ufo: { emoji: '🛸', hp: 3, size: 46, points: 3, color: '#4CC9F0' },
  boss: { emoji: '🐙', hp: 30, size: 110, points: 25, color: '#FF6B9E' },
};
type Enemy = { id: number; kind: Kind; x: number; y: number; vx: number; vy: number; hp: number; max: number; hit: number; t: number; fire: number };
type Shot = { id: number; x: number; y: number; vx: number; vy: number };
type Drop = { id: number; x: number; y: number; kind: 'triple' | 'shield' | 'heart' };
const DROP_EMOJI = { triple: '⚡', shield: '🛡️', heart: '❤️' };

class SpaceSim implements Draggable {
  w: number;
  h: number;
  hero: { x: number; y: number; size: number };
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  bombs: Shot[] = [];
  drops: Drop[] = [];
  stars: { x: number; y: number; s: number; v: number }[];
  hearts = 3;
  score = 0;
  wave = 1;
  banner = 2;
  triple = 0;
  shield = 0;
  safe = 0;
  over = false;
  fx = new Fx();
  events: Sfx[] = [];
  private steer = 0;
  private grab0: [number, number] | null = null;
  private dragTo: [number, number] | null = null;
  private toSpawn = 0;
  private nextSpawn = 1.5;
  private nextShot = 0;
  private seq = 0;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    const size = Math.min(w * 0.14, h * 0.1, 64);
    this.hero = { x: w / 2, y: h - size * 1.2, size };
    this.stars = Array.from({ length: 40 }, () => ({ x: Math.random() * w, y: Math.random() * h, s: 1 + Math.random() * 2.5, v: 30 + Math.random() * 90 }));
    this.startWave();
  }

  get isBossWave() {
    return this.wave % 5 === 0;
  }

  private startWave() {
    this.banner = 2;
    this.toSpawn = this.isBossWave ? 1 : 6 + this.wave * 2;
    this.nextSpawn = 2;
  }

  grab() {
    this.grab0 = [this.hero.x, this.hero.y];
  }
  drag(dx: number, dy: number) {
    if (this.grab0) this.dragTo = [this.grab0[0] + dx * 1.2, this.grab0[1] + dy * 1.2];
  }
  release() {
    this.grab0 = null;
    this.dragTo = null;
  }
  key(dir: number, down: boolean) {
    if (down) this.steer = dir;
    else if (this.steer === dir) this.steer = 0;
  }

  step(dt: number) {
    if (this.over) return;
    const hero = this.hero;
    for (const st of this.stars) {
      st.y += st.v * dt;
      if (st.y > this.h) {
        st.y = 0;
        st.x = Math.random() * this.w;
      }
    }
    this.banner = Math.max(0, this.banner - dt);
    this.triple = Math.max(0, this.triple - dt);
    this.shield = Math.max(0, this.shield - dt);
    this.safe = Math.max(0, this.safe - dt);

    // Fly where the finger pushes; the ship stays in the lower part of the sky.
    if (this.dragTo) {
      hero.x += (this.dragTo[0] - hero.x) * Math.min(1, dt * 14);
      hero.y += (this.dragTo[1] - hero.y) * Math.min(1, dt * 14);
    } else hero.x += this.steer * 420 * dt;
    hero.x = Math.max(hero.size / 2, Math.min(this.w - hero.size / 2, hero.x));
    hero.y = Math.max(this.h * 0.45, Math.min(this.h - hero.size * 0.6, hero.y));

    // The ship shoots by itself, the child just steers.
    this.nextShot -= dt;
    if (this.nextShot <= 0) {
      this.nextShot = 0.26;
      const y = hero.y - hero.size * CREATURE_ASPECT * 0.6;
      this.shots.push({ id: this.seq++, x: hero.x, y, vx: 0, vy: -620 });
      if (this.triple > 0) {
        this.shots.push({ id: this.seq++, x: hero.x, y, vx: -170, vy: -600 });
        this.shots.push({ id: this.seq++, x: hero.x, y, vx: 170, vy: -600 });
      }
    }
    for (const sh of this.shots) {
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
    }

    this.nextSpawn -= dt;
    if (this.toSpawn > 0 && this.nextSpawn <= 0) {
      this.spawn();
      this.toSpawn -= 1;
      this.nextSpawn = Math.max(0.35, 1.1 - this.wave * 0.06) * (0.6 + Math.random() * 0.8);
    }

    for (const e of this.enemies) {
      e.t += dt;
      e.hit = Math.max(0, e.hit - dt);
      if (e.kind === 'boss') {
        // The boss glides in, then sways and drops ink drops.
        if (e.y < this.h * 0.2) e.y += 60 * dt;
        e.x = this.w / 2 + Math.sin(e.t * 0.9) * (this.w / 2 - 70);
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = Math.max(0.5, 1.3 - this.wave * 0.04);
          for (const vx of [-90, 0, 90]) this.bombs.push({ id: this.seq++, x: e.x, y: e.y + 40, vx, vy: 200 });
        }
        continue;
      }
      e.y += e.vy * dt;
      if (e.kind === 'alien') e.x += Math.sin(e.t * 3) * e.vx * dt;
      else e.x += e.vx * dt;
      if (e.x < 20 || e.x > this.w - 20) e.vx = -e.vx;
      if (e.kind === 'ufo') {
        e.fire -= dt;
        if (e.fire <= 0) {
          e.fire = 2.2;
          this.bombs.push({ id: this.seq++, x: e.x, y: e.y + 20, vx: 0, vy: 220 });
        }
      }
    }
    for (const b of this.bombs) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }

    // Stars hit enemies.
    for (const sh of this.shots) {
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const r = ENEMY[e.kind].size * 0.5;
        if (Math.abs(sh.x - e.x) < r && Math.abs(sh.y - e.y) < r) {
          sh.y = -999;
          e.hp -= 1;
          e.hit = 0.1;
          if (e.hp <= 0) this.destroy(e);
          break;
        }
      }
    }

    // Things that bump the ship.
    const hr = hero.size * 0.42;
    const hy = hero.y - hero.size * CREATURE_ASPECT * 0.45;
    for (const e of this.enemies) {
      if (e.hp > 0 && e.kind !== 'boss' && Math.hypot(e.x - hero.x, e.y - hy) < hr + ENEMY[e.kind].size * 0.4) {
        e.hp = 0;
        this.fx.burst(e.x, e.y, ENEMY[e.kind].color, 10);
        this.hurt();
      }
    }
    for (const b of this.bombs) {
      if (Math.hypot(b.x - hero.x, b.y - hy) < hr + 8) {
        b.y = this.h + 999;
        this.hurt();
      }
    }
    for (const d of this.drops) {
      d.y += 110 * dt;
      if (Math.hypot(d.x - hero.x, d.y - hy) < hr + 20) {
        d.y = this.h + 999;
        if (d.kind === 'heart') this.hearts = Math.min(5, this.hearts + 1);
        else this[d.kind] = 8;
        this.fx.sparkle(hero.x, hy, DROP_EMOJI[d.kind], 6);
        this.events.push('power');
      }
    }

    this.shots = this.shots.filter((sh) => sh.y > -20 && sh.x > -20 && sh.x < this.w + 20);
    this.bombs = this.bombs.filter((b) => b.y < this.h + 20);
    this.drops = this.drops.filter((d) => d.y < this.h + 20);
    this.enemies = this.enemies.filter((e) => e.hp > 0 && e.y < this.h + 60);
    if (this.toSpawn === 0 && this.enemies.length === 0 && !this.over) {
      this.wave += 1;
      this.events.push('win');
      this.startWave();
    }
    this.fx.step(dt);
  }

  private spawn() {
    if (this.isBossWave) {
      const hp = ENEMY.boss.hp + this.wave * 6;
      this.enemies.push({ id: this.seq++, kind: 'boss', x: this.w / 2, y: -60, vx: 0, vy: 0, hp, max: hp, hit: 0, t: 0, fire: 2 });
      return;
    }
    const r = Math.random();
    const kind: Kind = this.wave >= 3 && r < 0.2 ? 'ufo' : this.wave >= 2 && r < 0.5 ? 'alien' : 'rock';
    const speed = 70 + this.wave * 8 + Math.random() * 40;
    const hp = ENEMY[kind].hp;
    this.enemies.push({
      id: this.seq++,
      kind,
      x: 30 + Math.random() * (this.w - 60),
      y: -30,
      vx: kind === 'alien' ? 160 : kind === 'ufo' ? 70 : (Math.random() - 0.5) * 60,
      vy: kind === 'ufo' ? speed * 0.5 : speed,
      hp,
      max: hp,
      hit: 0,
      t: Math.random() * 6,
      fire: 1 + Math.random(),
    });
  }

  private destroy(e: Enemy) {
    const info = ENEMY[e.kind];
    this.score += info.points;
    this.fx.burst(e.x, e.y, info.color, e.kind === 'boss' ? 30 : 10, e.kind === 'boss' ? 320 : 200);
    this.fx.text(e.x, e.y - 20, `+${info.points}`, '#FFE66D');
    if (e.kind === 'boss') {
      this.fx.sparkle(e.x, e.y, '🌟', 10);
      this.events.push('win');
      for (const kind of ['triple', 'heart'] as const) this.drops.push({ id: this.seq++, x: e.x + (kind === 'heart' ? 40 : -40), y: e.y, kind });
    } else {
      this.events.push('pop');
      if (Math.random() < 0.08) {
        const kinds = ['triple', 'shield', 'heart'] as const;
        this.drops.push({ id: this.seq++, x: e.x, y: e.y, kind: kinds[Math.floor(Math.random() * kinds.length)] });
      }
    }
  }

  private hurt() {
    if (this.shield > 0 || this.safe > 0) {
      this.events.push('boom');
      return;
    }
    this.hearts -= 1;
    this.safe = 1.4;
    this.fx.text(this.hero.x, this.hero.y - 60, '💔', '#FF6B6B');
    this.events.push('hurt');
    if (this.hearts <= 0) {
      this.over = true;
      this.events.push('over');
    }
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

export function Space({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [sim] = useState(() => new SpaceSim(width, height));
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
  const blink = sim.safe > 0 && Math.floor(sim.safe * 10) % 2 === 0;
  const boss = sim.enemies.find((e) => e.kind === 'boss');
  return (
    <View {...pan} style={[s.world, { width, height }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {sim.stars.map((st, i) => (
          <View key={i} style={[s.star, { left: st.x, top: st.y, width: st.s, height: st.s * (1 + st.v / 60) }]} />
        ))}
        <Text style={s.planet}>🪐</Text>
        {sim.shots.map((sh) => (
          <View key={sh.id} style={[s.shot, { left: sh.x - 4, top: sh.y - 10 }]} />
        ))}
        {sim.bombs.map((b) => (
          <View key={b.id} style={[s.bomb, { left: b.x - 8, top: b.y - 8 }]} />
        ))}
        {sim.drops.map((d) => (
          <Text key={d.id} style={[s.drop, { left: d.x - 18, top: d.y - 18 }]}>
            {DROP_EMOJI[d.kind]}
          </Text>
        ))}
        {sim.enemies.map((e) => {
          const size = ENEMY[e.kind].size;
          return (
            <Text
              key={e.id}
              style={[
                s.enemy,
                { left: e.x - size / 2 - 4, top: e.y - size / 2 - 6, fontSize: size, width: size + 8, opacity: e.hit > 0 ? 0.4 : 1 },
                e.kind === 'rock' && { transform: [{ rotate: '200deg' }] },
              ]}
            >
              {ENEMY[e.kind].emoji}
            </Text>
          );
        })}
        <View style={[s.hero, { left: hero.x - hero.size / 2, top: hero.y - heroH, opacity: blink ? 0.35 : 1 }]}>
          <Text style={[s.flame, { left: hero.size / 2 - 12, top: heroH - 8 }]}>🔥</Text>
          <Hero look={look} size={hero.size} />
          <View
            style={[
              s.bubble,
              { width: hero.size * 1.3, height: hero.size * 1.3, borderRadius: hero.size, left: -hero.size * 0.15, top: heroH / 2 - hero.size * 0.65 },
              sim.shield > 0 && s.shield,
            ]}
          />
        </View>
        <FxLayer fx={sim.fx} />
        <View style={s.hud}>
          <Text style={s.hearts}>{'❤️'.repeat(Math.max(0, sim.hearts))}</Text>
          <Text style={s.waveText}>{t('arcade.spaceWave', { n: String(sim.wave) })}</Text>
        </View>
        {boss && (
          <View style={s.bossBar}>
            <View style={[s.bossFill, { width: `${(boss.hp / boss.max) * 100}%` }]} />
          </View>
        )}
        {sim.banner > 0 && (
          <Text style={[s.banner, { opacity: Math.min(1, sim.banner * 2) }]}>
            {sim.isBossWave ? t('arcade.spaceBoss') : t('arcade.spaceWave', { n: String(sim.wave) })}
          </Text>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#140F33', overflow: 'hidden', borderRadius: 20 },
  star: { position: 'absolute', borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.8)' },
  planet: { position: 'absolute', right: 18, top: '30%', fontSize: 52, opacity: 0.6 },
  shot: { position: 'absolute', width: 8, height: 20, borderRadius: 4, backgroundColor: '#FFE66D' },
  bomb: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: '#FF6B9E', borderWidth: 2, borderColor: '#FFFFFF' },
  drop: { position: 'absolute', fontSize: 30, textShadowColor: '#FFFFFF', textShadowRadius: 10 },
  enemy: { position: 'absolute', textAlign: 'center' },
  hero: { position: 'absolute' },
  flame: { position: 'absolute', fontSize: 24, transform: [{ rotate: '180deg' }] },
  bubble: { position: 'absolute', borderWidth: 2, borderColor: 'rgba(160,220,255,0.6)', backgroundColor: 'rgba(160,220,255,0.12)' },
  shield: { borderWidth: 4, borderColor: '#4CC9F0', backgroundColor: 'rgba(76,201,240,0.25)' },
  hud: { position: 'absolute', left: 10, right: 10, top: 10, flexDirection: 'row', justifyContent: 'space-between' },
  hearts: { fontSize: 20 },
  waveText: { fontSize: 17, fontFamily: fonts.bold, color: '#FFFFFF' },
  bossBar: { position: 'absolute', left: 40, right: 40, top: 44, height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  bossFill: { height: '100%', backgroundColor: '#FF6B9E' },
  banner: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '38%',
    textAlign: 'center',
    fontSize: 36,
    fontFamily: fonts.bold,
    color: '#FFE66D',
    textShadowColor: '#000',
    textShadowRadius: 8,
  },
});
