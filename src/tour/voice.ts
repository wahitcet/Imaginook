import * as Speech from 'expo-speech';

import type { Lang } from '@/i18n';

/** The clearest voice the device has for each language, found once and remembered. */
const best = new Map<Lang, string | null>();

function score(voice: Speech.Voice): number {
  const name = `${voice.name} ${voice.identifier}`.toLowerCase();
  let points = 0;
  if (voice.quality === Speech.VoiceQuality.Enhanced) points += 3;
  // Web voices: the natural/neural ones (Edge, Chrome's Google voices) sound far better than the old robot voices.
  if (/natural|neural|online|google|premium|enhanced/.test(name)) points += 4;
  // Android voices: "-local" works offline; "-network" needs the internet and may stay silent.
  if (name.includes('-local')) points += 1;
  if (name.includes('-network')) points -= 2;
  if (/compact|espeak/.test(name)) points -= 3;
  return points;
}

async function voiceFor(lang: Lang): Promise<string | null> {
  if (best.has(lang)) return best.get(lang) ?? null;
  try {
    const voices = (await Speech.getAvailableVoicesAsync()).filter((v) => v.language.toLowerCase().replace('_', '-').startsWith(lang));
    const chosen = voices.sort((a, b) => score(b) - score(a))[0]?.identifier ?? null;
    // Web browsers load their voice list late; don't remember "none" from an empty first answer.
    if (chosen || voices.length > 0) best.set(lang, chosen);
    return chosen;
  } catch {
    return null;
  }
}

/** Bumped by every new line and by hush(), so a line still looking up its voice never talks over a newer one. */
let turn = 0;

/** Reads a guide text aloud in a calm, clear way. */
export async function say(text: string, lang: Lang) {
  const mine = ++turn;
  const voice = await voiceFor(lang);
  if (mine !== turn) return;
  Speech.stop();
  Speech.speak(text, { language: lang === 'tr' ? 'tr-TR' : 'en-US', voice: voice ?? undefined, rate: 0.9, pitch: 1.0 });
}

export function hush() {
  turn++;
  Speech.stop();
}
