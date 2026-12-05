import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppStore } from '@/store/AppStore';
import { colors, fonts } from '@/theme';
import { Hero, type GameProps } from '../Hero';
import { playLaneNote } from '../sfx';
import { useFrame } from '../useFrame';

const LANES = [
  { color: '#FF6B6B', emoji: '🥁', instrument: 'drum' as const },
  { color: '#3DDC97', emoji: '🎹', instrument: 'xylophone' as const },
  { color: '#4CC9F0', emoji: '🔔', instrument: 'bell' as const },
];
const BEAT = 0.5; // seconds per beat (120 bpm)
const FALL = 1.8; // seconds a note takes from the top to the line
const PERFECT = 0.11;
const GOOD = 0.22;

type Note = { id: number; lane: number; at: number; row: number; hit: 'perfect' | 'good' | 'miss' | null };

/** A cheerful little tune: lanes and pitches follow a simple pattern, with a few double hits. */
function makeSong(): Note[] {
  const notes: Note[] = [];
  const melody = [2, 4, 5, 4, 2, 1, 2, 4, 6, 5, 4, 2, 1, 2, 3, 4];
  let id = 0;
  for (let bar = 0; bar < 10; bar++) {
    for (let beat = 0; beat < 4; beat++) {
      const i = bar * 4 + beat;
      if (bar < 2 && beat % 2 === 1) continue; // a gentle start
      const row = melody[i % melody.length];
      const lane = row % 3;
      notes.push({ id: id++, lane, at: 2 + i * BEAT, row: 9 - row, hit: null });
      if (bar >= 6 && beat === 3) notes.push({ id: id++, lane: (lane + 1) % 3, at: 2 + i * BEAT + BEAT / 2, row: 9 - ((row + 2) % 7), hit: null });
    }
  }
  return notes;
}

class RhythmSim {
  notes = makeSong();
  time = 0;
  score = 0;
  combo = 0;
  flash: { lane: number; text: string; until: number } | null = null;
  over = false;
  events: ('over' | { note: Note })[] = [];

  get end() {
    return this.notes[this.notes.length - 1].at + 1.5;
  }

  step(dt: number) {
    if (this.over) return;
    this.time += dt;
    for (const n of this.notes) {
      if (!n.hit && this.time - n.at > GOOD) {
        n.hit = 'miss';
        this.combo = 0;
      }
    }
    if (this.time > this.end) {
      this.over = true;
      this.events.push('over');
    }
  }

  tap(lane: number) {
    if (this.over) return;
    let best: Note | null = null;
    for (const n of this.notes) {
      if (n.lane !== lane || n.hit) continue;
      const off = Math.abs(n.at - this.time);
      if (off <= GOOD && (!best || off < Math.abs(best.at - this.time))) best = n;
    }
    if (!best) {
      this.combo = 0;
      this.flash = { lane, text: '…', until: this.time + 0.3 };
      return;
    }
    const perfect = Math.abs(best.at - this.time) <= PERFECT;
    best.hit = perfect ? 'perfect' : 'good';
    this.combo += 1;
    // Every 8 notes in a row the points go up a step.
    this.score += (perfect ? 3 : 1) * (1 + Math.floor(this.combo / 8));
    this.flash = { lane, text: perfect ? '🌟' : '👍', until: this.time + 0.35 };
    this.events.push({ note: best });
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}

export function Rhythm({ look, width, height, onScore, onEnd }: GameProps) {
  const { t } = useAppStore();
  const [sim] = useState(() => new RhythmSim());
  const [, setTick] = useState(0);
  const [running, setRunning] = useState(true);

  useFrame((dt) => {
    sim.step(dt);
    for (const e of sim.drain()) {
      if (e === 'over') {
        setRunning(false);
        onEnd(sim.score);
      } else playLaneNote(LANES[e.note.lane].instrument, e.note.row);
    }
    onScore(sim.score);
    setTick((n) => n + 1);
  }, running);

  const heroSize = Math.min(height * 0.14, 80);
  const buttonsH = 92;
  const fieldH = height - buttonsH - 12;
  const lineY = fieldH - 30;
  const laneW = (width - 24) / 3;
  const bounce = sim.combo > 0 ? Math.abs(Math.sin(sim.time * Math.PI * 2)) * 10 : 0;

  return (
    <View style={[s.world, { width, height }]}>
      <View style={[s.field, { height: fieldH }]}>
        {LANES.map((lane, i) => (
          <View key={i} style={[s.lane, { left: 12 + i * laneW, width: laneW - 6, backgroundColor: `${lane.color}22` }]} />
        ))}
        <View style={[s.line, { top: lineY }]} />
        {sim.notes.map((n) => {
          if (n.hit && n.hit !== 'miss') return null;
          const y = lineY - ((n.at - sim.time) / FALL) * lineY;
          if (y < -40 || y > fieldH + 10) return null;
          return (
            <View
              key={n.id}
              style={[
                s.note,
                { left: 12 + n.lane * laneW + laneW / 2 - 25, top: y - 22, backgroundColor: LANES[n.lane].color, opacity: n.hit === 'miss' ? 0.3 : 1 },
              ]}
            />
          );
        })}
        {sim.flash && sim.flash.until > sim.time && (
          <Text style={[s.flash, { left: 12 + sim.flash.lane * laneW, width: laneW, top: lineY - 70 }]}>{sim.flash.text}</Text>
        )}
        <View style={[s.hero, { transform: [{ translateY: -bounce }] }]}>
          <Hero look={look} size={heroSize} />
        </View>
        {sim.combo >= 4 && <Text style={s.combo}>{t('arcade.combo', { n: String(sim.combo) })}</Text>}
      </View>
      <View style={[s.buttons, { height: buttonsH }]}>
        {LANES.map((lane, i) => (
          <Pressable
            key={i}
            onPressIn={() => sim.tap(i)}
            style={({ pressed }) => [s.button, { backgroundColor: lane.color }, pressed && s.pressed]}
            accessibilityRole="button"
          >
            <Text style={s.buttonText}>{lane.emoji}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  world: { backgroundColor: '#1B1340', borderRadius: 20, overflow: 'hidden' },
  field: { position: 'relative' },
  lane: { position: 'absolute', top: 0, bottom: 0, borderRadius: 12 },
  line: { position: 'absolute', left: 8, right: 8, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF' },
  note: { position: 'absolute', width: 50, height: 44, borderRadius: 22, borderWidth: 3, borderColor: '#FFFFFF' },
  flash: { position: 'absolute', textAlign: 'center', fontSize: 34 },
  hero: { position: 'absolute', right: 8, top: 8 },
  combo: { position: 'absolute', left: 14, top: 12, fontSize: 18, fontFamily: fonts.bold, color: colors.sun },
  buttons: { flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
  button: { flex: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 6, borderBottomColor: 'rgba(0,0,0,0.25)' },
  pressed: { transform: [{ scale: 0.94 }], borderBottomWidth: 2 },
  buttonText: { fontSize: 36 },
});
