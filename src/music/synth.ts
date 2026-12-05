/**
 * A tiny offline synthesizer: every instrument sound is computed here, so the app needs
 * no sound files, no internet and no licenses.
 */
import { COLS, ROW_FREQS, ROWS, TEMPOS, type InstrumentId, type NoteEvent, type TempoId } from './types';

export const SAMPLE_RATE = 22050;
const TAU = Math.PI * 2;

/** Same "random" noise every time, so a song always sounds the same. */
function noise(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2147483648 - 1;
  };
}

const cache = new Map<string, Float32Array>();

/** One note of an instrument on a pitch row, as raw samples between -1 and 1. */
export function noteSamples(instrument: InstrumentId, row: number): Float32Array {
  const key = `${instrument}:${row}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const out = render(instrument, row);
  cache.set(key, out);
  return out;
}

function render(instrument: InstrumentId, row: number): Float32Array {
  const f = ROW_FREQS[row];
  const make = (seconds: number) => new Float32Array(Math.floor(seconds * SAMPLE_RATE));
  // A few milliseconds of fade-in so notes never click.
  const attack = (t: number, a = 0.005) => (t < a ? t / a : 1);

  switch (instrument) {
    case 'piano': {
      const out = make(1.1);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const env = attack(t) * Math.exp(-t * 3.2);
        out[i] = env * (Math.sin(TAU * f * t) * 0.6 + Math.sin(TAU * 2 * f * t) * 0.25 * Math.exp(-t * 2) + Math.sin(TAU * 3 * f * t) * 0.12 * Math.exp(-t * 4));
      }
      return out;
    }
    case 'xylophone': {
      const out = make(0.6);
      const ff = f * 2;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        out[i] = attack(t, 0.002) * (Math.sin(TAU * ff * t) * 0.7 * Math.exp(-t * 7) + Math.sin(TAU * 3.93 * ff * t) * 0.25 * Math.exp(-t * 20));
      }
      return out;
    }
    case 'bell': {
      const out = make(1.6);
      const ff = f * 2;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        out[i] =
          attack(t, 0.002) *
          (Math.sin(TAU * ff * t) * 0.45 * Math.exp(-t * 1.8) +
            Math.sin(TAU * 2.76 * ff * t) * 0.25 * Math.exp(-t * 3) +
            Math.sin(TAU * 5.4 * ff * t) * 0.12 * Math.exp(-t * 6));
      }
      return out;
    }
    case 'flute': {
      const out = make(0.55);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const env = Math.min(1, t / 0.05) * (t > 0.4 ? Math.max(0, 1 - (t - 0.4) / 0.15) : 1);
        const vib = 1 + 0.006 * Math.sin(TAU * 5.5 * t);
        out[i] = env * (Math.sin(TAU * f * vib * t) * 0.55 + Math.sin(TAU * 2 * f * vib * t) * 0.1);
      }
      return out;
    }
    case 'bass': {
      const out = make(0.8);
      const ff = f / 2;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const env = attack(t) * Math.exp(-t * 3.5);
        // Odd harmonics give a warm, round tone.
        out[i] = env * (Math.sin(TAU * ff * t) * 0.75 + Math.sin(TAU * 3 * ff * t) * 0.18 + Math.sin(TAU * 5 * ff * t) * 0.06);
      }
      return out;
    }
    case 'drum':
      return drum(row);
    case 'cat': {
      // "Meow": the pitch rises and falls while the sound opens and closes.
      const len = 0.45;
      const out = make(len);
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const shape = Math.sin((Math.PI * t) / len);
        phase += (TAU * f * (0.85 + 0.35 * shape)) / SAMPLE_RATE;
        const env = Math.pow(Math.max(0, shape), 0.7);
        out[i] = env * (Math.sin(phase) * 0.5 + Math.sin(2 * phase) * 0.28 * shape + Math.sin(3 * phase) * 0.14 * shape);
      }
      return out;
    }
    case 'frog': {
      // "Ribbit": two short, buzzy croaks.
      const out = make(0.34);
      const ff = f / 2;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const local = t < 0.14 ? t : t - 0.18;
        if (local < 0 || local > 0.14) continue;
        const env = Math.sin((Math.PI * local) / 0.14);
        const buzz = 0.5 + 0.5 * Math.sign(Math.sin(TAU * 28 * t));
        out[i] = env * buzz * Math.tanh(3 * Math.sin(TAU * ff * t)) * 0.45;
      }
      return out;
    }
    case 'boing': {
      // A spring: the pitch springs up and wobbles.
      const out = make(0.6);
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const freq = f * (0.55 + 0.7 * (1 - Math.exp(-t * 7))) * (1 + 0.12 * Math.sin(TAU * 13 * t) * Math.exp(-t * 3));
        phase += (TAU * freq) / SAMPLE_RATE;
        out[i] = attack(t) * Math.exp(-t * 3.5) * (Math.sin(phase) * 0.6 + Math.sin(2 * phase) * 0.12);
      }
      return out;
    }
    case 'laser': {
      // "Pew!": a fast falling zap.
      const out = make(0.26);
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        phase += (TAU * f * (0.5 + 2.5 * Math.exp(-t * 14))) / SAMPLE_RATE;
        out[i] = attack(t, 0.002) * Math.exp(-t * 9) * Math.tanh(2.5 * Math.sin(phase)) * 0.4;
      }
      return out;
    }
  }
}

/** Low rows are a kick, middle rows a snare, high rows a hi-hat; each row is tuned a little. */
function drum(row: number): Float32Array {
  const rnd = noise(row + 7);
  const tune = 1 + (ROWS - 1 - row) * 0.06;
  if (row >= 7) {
    const out = new Float32Array(Math.floor(0.45 * SAMPLE_RATE));
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      phase += (TAU * (45 + 110 * Math.exp(-t * 30)) * tune) / SAMPLE_RATE;
      out[i] = Math.sin(phase) * Math.exp(-t * 7) * 0.95;
    }
    return out;
  }
  if (row >= 3) {
    const out = new Float32Array(Math.floor(0.3 * SAMPLE_RATE));
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      out[i] = rnd() * 0.45 * Math.exp(-t * 16) + Math.sin(TAU * 185 * tune * t) * 0.4 * Math.exp(-t * 20);
    }
    return out;
  }
  const out = new Float32Array(Math.floor(0.12 * SAMPLE_RATE));
  let prev = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = rnd();
    // Simple high-pass: keep only the fizzy part of the noise.
    out[i] = (n - prev) * 0.3 * Math.exp(-t * (40 - row * 8));
    prev = n;
  }
  return out;
}

export function stepSeconds(tempo: TempoId): number {
  return TEMPOS[tempo];
}

/** Length of the whole song, with a little tail so the last notes ring out. */
export function songSeconds(tempo: TempoId): number {
  return COLS * stepSeconds(tempo) + 0.6;
}

/** Mixes the whole song into one sound, so playback never drifts out of time. */
export function mixSong(events: NoteEvent[], tempo: TempoId): Float32Array {
  const step = stepSeconds(tempo);
  const out = new Float32Array(Math.ceil(songSeconds(tempo) * SAMPLE_RATE));
  // A song repeats the same few notes many times: make each one only once.
  const made = new Map<string, Float32Array>();
  for (const e of events) {
    const key = `${e.instrument}-${e.row}`;
    let note = made.get(key);
    if (!note) {
      note = noteSamples(e.instrument, e.row);
      made.set(key, note);
    }
    const start = Math.floor(e.col * step * SAMPLE_RATE);
    const n = Math.min(note.length, out.length - start);
    for (let i = 0; i < n; i++) out[start + i] += note[i] * 0.5;
  }
  // Soft limiter: loud chords get rounder instead of crackling.
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]);
  return out;
}

/** 16-bit mono WAV file bytes. */
export function encodeWav(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) bytes[offset + i] = s.charCodeAt(i);
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return bytes;
}
