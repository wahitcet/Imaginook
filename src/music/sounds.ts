import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import { encodeWav, mixSong, noteSamples } from './synth';
import { removeSound, saveSound } from './soundFiles';
import { ROWS, songEvents, type InstrumentId, type Song } from './types';

// ---- Single notes, for instant feedback while drawing ----

const noteUris = new Map<string, string>();
/** Open note players, least recently used first (a use moves its key to the end). */
const players = new Map<string, AudioPlayer>();
/** The instrument the painter has loaded: other sounds never push its notes out. */
let pinned: InstrumentId | null = null;
/**
 * Every player holds an Android audio track, and the phone has only a few dozen for all apps.
 * Opening and closing players fast (tapping instrument after instrument, a code game using many
 * instruments) used to run them out: the sound went silent and some tablets closed the app.
 * So no more than this many are ever open at once.
 */
const MAX_PLAYERS = 16;

const instrumentOf = (key: string) => key.slice(0, key.lastIndexOf('-'));

function noteUri(instrument: InstrumentId, row: number): string {
  const key = `${instrument}-${row}`;
  let uri = noteUris.get(key);
  if (!uri) {
    uri = saveSound(`note-${key}.wav`, encodeWav(noteSamples(instrument, row)));
    noteUris.set(key, uri);
  }
  return uri;
}

function free(key: string) {
  const player = players.get(key);
  if (!player) return;
  players.delete(key);
  try {
    player.pause();
    player.remove();
  } catch {
    // Already let go by the system: nothing to free.
  }
}

/** Closes the least recently used players (never the painter's instrument) until one more fits. */
function makeRoom() {
  for (const key of [...players.keys()]) {
    if (players.size < MAX_PLAYERS) return;
    if (instrumentOf(key) !== pinned) free(key);
  }
}

function notePlayer(instrument: InstrumentId, row: number): AudioPlayer {
  const key = `${instrument}-${row}`;
  let player = players.get(key);
  if (player) {
    players.delete(key);
  } else {
    makeRoom();
    player = createAudioPlayer(noteUri(instrument, row));
  }
  players.set(key, player);
  return player;
}

/**
 * Loads every note of an instrument ahead of time, so the first touch already sounds, and lets
 * the other instruments' notes go.
 */
export function warmUpInstrument(instrument: InstrumentId) {
  pinned = instrument;
  [...players.keys()].forEach((key) => {
    if (instrumentOf(key) !== instrument) free(key);
  });
  for (let row = 0; row < ROWS; row++) notePlayer(instrument, row);
}

export function playNote(instrument: InstrumentId, row: number) {
  try {
    const player = notePlayer(instrument, row);
    void player.seekTo(0);
    player.play();
  } catch {
    // A note that cannot sound right now is skipped; the next one tries again.
  }
}

/** Frees the note players when the painter (or a code game) closes. */
export function releaseNotePlayers() {
  pinned = null;
  [...players.keys()].forEach(free);
}

// ---- Whole songs ----

const songFiles = new Map<string, { version: string; uri: string }>();

/** One sound file for the whole song; made again only when the song changes. */
export function songUri(song: Song): string {
  const version = `${song.updatedAt}-${song.tempo}`;
  const cached = songFiles.get(song.id);
  if (cached?.version === version) return cached.uri;
  if (cached) removeSound(cached.uri);
  const uri = saveSound(`song-${song.id}-${version}.wav`, encodeWav(mixSong(songEvents(song.strokes), song.tempo)));
  songFiles.set(song.id, { version, uri });
  return uri;
}

export function forgetSongFile(songId: string) {
  const cached = songFiles.get(songId);
  if (cached) removeSound(cached.uri);
  songFiles.delete(songId);
}

/**
 * expo-audio players are tuned by setting properties on them. Doing it here keeps the
 * React lint rules happy, which cannot tell a native player from React state.
 */
export function tunePlayer(player: AudioPlayer, options: { loop?: boolean; volume?: number }) {
  if (options.loop !== undefined) player.loop = options.loop;
  if (options.volume !== undefined) player.volume = options.volume;
}
