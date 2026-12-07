/**
 * Arcade sounds and background music, all computed here (no sound files, no licenses, works offline).
 * Each sound is rendered once to a WAV and played by a small pool of players: every player holds an
 * Android audio track, so the pool stays small (tablets stutter with dozens of them).
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { AppState } from 'react-native';

import { saveSound } from '@/music/soundFiles';
import { encodeWav, SAMPLE_RATE as SR } from '@/music/synth';
import { tunePlayer } from '@/music/sounds';

const TAU = Math.PI * 2;

export type Wave = 'sine' | 'triangle' | 'square' | 'pulse' | 'saw' | 'noise';

function osc(wave: Wave, phase: number, rnd: () => number): number {
  const p = phase - Math.floor(phase);
  switch (wave) {
    case 'sine':
      return Math.sin(TAU * p);
    case 'triangle':
      return 1 - 4 * Math.abs(p - 0.5);
    case 'square':
      return p < 0.5 ? 0.7 : -0.7;
    case 'pulse':
      return p < 0.25 ? 0.6 : -0.6;
    case 'saw':
      return (2 * p - 1) * 0.7;
    case 'noise':
      return rnd();
  }
}

function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2147483648 - 1;
  };
}

type Tone = {
  wave: Wave;
  /** Start and end pitch in Hz: a slide between them makes jumps whoosh and hurts drop. */
  f0: number;
  f1?: number;
  dur: number;
  vol?: number;
  at?: number;
  attack?: number;
  /** Higher = shorter ring. */
  decay?: number;
  vibrato?: number;
  /** One-pole low-pass amount 0..1 (1 = no filter). */
  soft?: number;
};

function mix(out: Float32Array, t: Tone, seed = 7) {
  const rnd = seeded(seed);
  const start = Math.floor((t.at ?? 0) * SR);
  const n = Math.floor(t.dur * SR);
  const f1 = t.f1 ?? t.f0;
  const vol = t.vol ?? 0.5;
  const attack = t.attack ?? 0.004;
  const decay = t.decay ?? 3;
  const soft = t.soft ?? 1;
  let phase = 0;
  let lp = 0;
  for (let i = 0; i < n && start + i < out.length; i++) {
    const time = i / SR;
    const k = i / n;
    // Exponential slide sounds natural to the ear.
    let f = t.f0 * Math.pow(f1 / t.f0, k);
    if (t.vibrato) f *= 1 + Math.sin(TAU * 7 * time) * t.vibrato;
    phase += f / SR;
    const env = Math.min(1, time / attack) * Math.exp(-time * decay) * (1 - k * k);
    const v = osc(t.wave, phase, rnd) * env * vol;
    lp += (v - lp) * soft;
    out[start + i] += lp;
  }
}

function render(seconds: number, tones: Tone[]): Float32Array {
  const out = new Float32Array(Math.ceil(seconds * SR));
  tones.forEach((t, i) => mix(out, t, i + 3));
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * 1.2);
  return out;
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

const SFX = {
  jump: () => render(0.22, [{ wave: 'square', f0: 260, f1: 720, dur: 0.2, vol: 0.32, decay: 6, soft: 0.35 }]),
  jump2: () =>
    render(0.32, [
      { wave: 'square', f0: 420, f1: 1100, dur: 0.22, vol: 0.28, decay: 6, soft: 0.35 },
      { wave: 'sine', f0: 1760, dur: 0.18, at: 0.1, vol: 0.18, decay: 14 },
      { wave: 'sine', f0: 2349, dur: 0.16, at: 0.15, vol: 0.14, decay: 14 },
    ]),
  coin: () =>
    render(0.32, [
      { wave: 'square', f0: 988, dur: 0.07, vol: 0.22, decay: 2, soft: 0.5 },
      { wave: 'square', f0: 1319, dur: 0.24, at: 0.06, vol: 0.22, decay: 9, soft: 0.5 },
      { wave: 'sine', f0: 2637, dur: 0.2, at: 0.06, vol: 0.12, decay: 12 },
    ]),
  land: () =>
    render(0.12, [
      { wave: 'noise', f0: 1, dur: 0.1, vol: 0.35, decay: 30, soft: 0.08 },
      { wave: 'sine', f0: 140, f1: 70, dur: 0.1, vol: 0.4, decay: 20 },
    ]),
  hurt: () =>
    render(0.45, [
      { wave: 'saw', f0: 520, f1: 110, dur: 0.4, vol: 0.32, decay: 4, soft: 0.3 },
      { wave: 'noise', f0: 1, dur: 0.18, vol: 0.3, decay: 16, soft: 0.2 },
    ]),
  power: () =>
    render(
      0.6,
      [0, 4, 7, 12, 16].map((st, i) => ({ wave: 'triangle' as const, f0: midi(72 + st), dur: 0.2, at: i * 0.07, vol: 0.35, decay: 8 })),
    ),
  shield: () =>
    render(0.5, [
      { wave: 'noise', f0: 1, dur: 0.3, vol: 0.32, decay: 10, soft: 0.5 },
      { wave: 'sine', f0: 1200, f1: 300, dur: 0.4, vol: 0.25, decay: 6 },
    ]),
  spring: () => render(0.45, [{ wave: 'sine', f0: 180, f1: 900, dur: 0.42, vol: 0.45, decay: 3, vibrato: 0.08 }]),
  whoosh: () => render(0.35, [{ wave: 'noise', f0: 1, dur: 0.32, vol: 0.28, attack: 0.12, decay: 4, soft: 0.12 }]),
  tick: () => render(0.15, [{ wave: 'square', f0: 660, dur: 0.12, vol: 0.25, decay: 18, soft: 0.4 }]),
  go: () =>
    render(0.4, [
      { wave: 'square', f0: 990, dur: 0.35, vol: 0.25, decay: 5, soft: 0.4 },
      { wave: 'square', f0: 1320, dur: 0.35, vol: 0.15, decay: 5, soft: 0.4 },
    ]),
  clear: () =>
    render(1.5, [
      ...[60, 64, 67, 72].map((n, i) => ({ wave: 'square' as const, f0: midi(n + 12), dur: 0.16, at: i * 0.1, vol: 0.22, decay: 6, soft: 0.4 })),
      ...[72, 76, 79, 84].map((n) => ({ wave: 'triangle' as const, f0: midi(n), dur: 1.0, at: 0.45, vol: 0.2, decay: 2.5 })),
      { wave: 'sine', f0: midi(96), dur: 0.8, at: 0.45, vol: 0.1, decay: 4 },
    ]),
  star: () =>
    render(0.6, [
      { wave: 'sine', f0: 1568, dur: 0.5, vol: 0.3, decay: 6 },
      { wave: 'sine', f0: 2093, dur: 0.5, at: 0.05, vol: 0.2, decay: 6 },
      { wave: 'triangle', f0: 3136, dur: 0.3, at: 0.08, vol: 0.12, decay: 10 },
    ]),
  fail: () =>
    render(1.0, [67, 63, 60, 55].map((n, i) => ({ wave: 'triangle' as const, f0: midi(n), dur: 0.3, at: i * 0.18, vol: 0.35, decay: 4 }))),
  tap: () => render(0.08, [{ wave: 'sine', f0: 880, f1: 1200, dur: 0.07, vol: 0.3, decay: 25 }]),
} satisfies Record<string, () => Float32Array>;

export type GameSfx = keyof typeof SFX;

/** Players per sound: the ones that can overlap (coins in a row) get a few. */
const POOL: Partial<Record<GameSfx, number>> = { coin: 3, jump: 2, tap: 2 };

const uris = new Map<GameSfx, string>();
const pools = new Map<GameSfx, { players: AudioPlayer[]; next: number }>();

function sfxUri(kind: GameSfx) {
  let uri = uris.get(kind);
  if (!uri) {
    uri = saveSound(`arcade-${kind}.wav`, encodeWav(SFX[kind]()));
    uris.set(kind, uri);
  }
  return uri;
}

function pool(kind: GameSfx) {
  let p = pools.get(kind);
  if (!p) {
    const uri = sfxUri(kind);
    p = { players: Array.from({ length: POOL[kind] ?? 1 }, () => createAudioPlayer(uri)), next: 0 };
    pools.set(kind, p);
  }
  return p;
}

let muted = false;
export function setGameMuted(value: boolean) {
  muted = value;
  if (music) tunePlayer(music, { volume: value ? 0 : MUSIC_VOLUME });
}

export function playSfx(kind: GameSfx) {
  if (muted) return;
  const p = pool(kind);
  const player = p.players[p.next];
  p.next = (p.next + 1) % p.players.length;
  void player.seekTo(0);
  player.play();
}

/** Creates the players before the game starts, so the first jump already sounds. */
export function warmUpSfx(kinds: GameSfx[]) {
  kinds.forEach(pool);
}

// ---------------- Music ----------------

export type MusicId = 'meadow' | 'desert' | 'snow';

/** A background music loop, written as chords and an eighth-note melody; games may bring their own. */
export type Song = {
  bpm: number;
  /** Chord roots (MIDI) one per bar, and whether the chord is minor. */
  chords: [number, boolean][];
  /** Melody in eighth notes: note names, "-" holds, "." rests; bars split by "|". */
  melody: string;
  lead: Wave | 'bell';
  drums: 'full' | 'soft';
};

const SONGS: Record<MusicId, Song> = {
  meadow: {
    bpm: 140,
    chords: [[48, false], [43, false], [45, true], [41, false], [48, false], [43, false], [41, false], [43, false]],
    melody:
      'E5 - G5 - C6 - G5 E5 | D5 - G5 - B5 - A5 G5 | C5 - E5 - A5 - G5 E5 | F5 - A5 - C6 - - . | E5 G5 C6 G5 E5 G5 C6 D6 | B5 - G5 - D5 - G5 - | A5 G5 F5 E5 F5 - A5 - | G5 - - . D5 E5 F5 G5',
    lead: 'pulse',
    drums: 'full',
  },
  desert: {
    bpm: 126,
    chords: [[50, true], [50, true], [48, false], [48, false], [46, false], [46, false], [45, false], [45, false]],
    melody:
      'D5 - F5 E5 D5 - A4 - | D5 E5 F5 G5 A5 - - . | G5 - E5 - C5 - E5 G5 | E5 - D5 - C5 - - . | D5 - F5 - A#5 - A5 G5 | F5 - D5 - F5 G5 A5 - | C#5 - E5 - A5 - G5 F5 | E5 - C#5 - A4 - - .',
    lead: 'saw',
    drums: 'full',
  },
  snow: {
    bpm: 112,
    chords: [[41, false], [43, false], [40, true], [45, true], [41, false], [43, false], [48, false], [48, false]],
    melody:
      'A5 - C6 - E6 - C6 - | B5 - D6 - G5 - - . | G5 - B5 - E6 - D6 B5 | C6 - - . A5 - - . | A5 C6 F6 E6 C6 - A5 - | B5 - D6 - G6 - D6 - | E6 - D6 C6 G5 - E5 - | C6 - - - - . . .',
    lead: 'bell',
    drums: 'soft',
  },
};

const NAMES: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function noteNumber(name: string): number {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  if (!m) return 60;
  return NAMES[m[1]] + (Number(m[2]) + 1) * 12;
}

function renderSong(song: Song): Float32Array {
  const eighth = 30 / song.bpm;
  const bars = song.chords.length;
  const out = new Float32Array(Math.ceil(bars * 8 * eighth * SR));
  const tones: Tone[] = [];

  // Melody: parse the eighth-note grid, holding notes across "-".
  const steps = song.melody.split('|').flatMap((bar) => bar.trim().split(/\s+/));
  for (let i = 0; i < steps.length; i++) {
    const tok = steps[i];
    if (tok === '-' || tok === '.') continue;
    let len = 1;
    while (steps[i + len] === '-') len++;
    const f = midi(noteNumber(tok));
    const dur = len * eighth * 0.95;
    if (song.lead === 'bell') {
      tones.push({ wave: 'sine', f0: f, dur: dur + 0.4, at: i * eighth, vol: 0.2, decay: 3 });
      tones.push({ wave: 'sine', f0: f * 2.76, dur: 0.4, at: i * eighth, vol: 0.06, decay: 9 });
    } else {
      tones.push({ wave: song.lead, f0: f, dur, at: i * eighth, vol: 0.13, decay: 1.2, soft: 0.3, vibrato: len > 2 ? 0.006 : 0 });
    }
  }

  song.chords.forEach(([root, minor], bar) => {
    const t0 = bar * 8 * eighth;
    const third = minor ? 3 : 4;
    // Bass: root and fifth bouncing in eighths.
    [0, 0, 7, 0, 12, 0, 7, 0].forEach((st, i) =>
      tones.push({ wave: 'triangle', f0: midi(root - 12 + st), dur: eighth * 0.9, at: t0 + i * eighth, vol: 0.32, decay: 4 }),
    );
    // Soft chord arpeggio in sixteenths, an octave up.
    const arp = [0, third, 7, 12, 7, third, 0, third];
    for (let i = 0; i < 16; i++)
      tones.push({ wave: 'triangle', f0: midi(root + 12 + arp[i % 8]), dur: eighth * 0.45, at: t0 + (i * eighth) / 2, vol: 0.05, decay: 10 });
    // Drums.
    for (let beat = 0; beat < 4; beat++) {
      const tb = t0 + beat * 2 * eighth;
      if (beat % 2 === 0 || song.drums === 'full') tones.push({ wave: 'sine', f0: 150, f1: 45, dur: 0.16, at: tb, vol: beat % 2 === 0 ? 0.5 : 0.3, decay: 16 });
      if (song.drums === 'full' && beat % 2 === 1) tones.push({ wave: 'noise', f0: 1, dur: 0.14, at: tb, vol: 0.18, decay: 22, soft: 0.6 });
      for (let h = 0; h < 2; h++) tones.push({ wave: 'noise', f0: 1, dur: 0.04, at: tb + h * eighth, vol: song.drums === 'full' ? 0.06 : 0.035, decay: 60 });
    }
  });

  tones.forEach((t, i) => mix(out, t, i + 11));
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * 0.9);
  return out;
}

const MUSIC_VOLUME = 0.42;
const songUris = new Map<string, string>();
let music: AudioPlayer | null = null;
let playingId: string | null = null;
/** Whether a game wants its music right now; the app going to the background pauses it without forgetting that. */
let wanted = false;
let inBackground = false;

// Leaving the app (home button, another app) must silence the game too.
AppState.addEventListener('change', (state) => {
  inBackground = state !== 'active';
  if (!music) return;
  try {
    if (inBackground) music.pause();
    else if (wanted) music.play();
  } catch {
    // The player is already gone.
  }
});

/** Plays a looping song: one of the built-in ones by id, or a game's own song under its own id. */
export function startMusic(id: string, song?: Song) {
  wanted = true;
  if (playingId === id && music) {
    if (!inBackground) music.play();
    return;
  }
  stopMusic();
  let uri = songUris.get(id);
  if (!uri) {
    uri = saveSound(`arcade-music-${id}.wav`, encodeWav(renderSong(song ?? SONGS[id as MusicId])));
    songUris.set(id, uri);
  }
  music = createAudioPlayer(uri);
  tunePlayer(music, { loop: true, volume: muted ? 0 : MUSIC_VOLUME });
  if (!inBackground) music.play();
  playingId = id;
}

export function pauseMusic() {
  wanted = false;
  try {
    music?.pause();
  } catch {
    // The player is already gone.
  }
}

export function stopMusic() {
  wanted = false;
  const player = music;
  music = null;
  playingId = null;
  if (!player) return;
  // Pause first: on some phones a removed player kept sounding until the system collected it.
  try {
    player.pause();
    player.remove();
  } catch {
    // Already released.
  }
}

/** Frees every player when the arcade closes. */
export function releaseGameAudio() {
  stopMusic();
  pools.forEach((p) =>
    p.players.forEach((pl) => {
      try {
        pl.pause();
        pl.remove();
      } catch {
        // Already released.
      }
    }),
  );
  pools.clear();
}
