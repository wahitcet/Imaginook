import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import { encodeWav, mixSong, noteSamples } from './synth';
import { removeSound, saveSound } from './soundFiles';
import { ROWS, songEvents, type InstrumentId, type Song } from './types';

// ---- Single notes, for instant feedback while drawing ----

const noteUris = new Map<string, string>();
const players = new Map<string, AudioPlayer>();

function noteUri(instrument: InstrumentId, row: number): string {
  const key = `${instrument}-${row}`;
  let uri = noteUris.get(key);
  if (!uri) {
    uri = saveSound(`note-${key}.wav`, encodeWav(noteSamples(instrument, row)));
    noteUris.set(key, uri);
  }
  return uri;
}

function notePlayer(instrument: InstrumentId, row: number): AudioPlayer {
  const key = `${instrument}-${row}`;
  let player = players.get(key);
  if (!player) {
    player = createAudioPlayer(noteUri(instrument, row));
    players.set(key, player);
  }
  return player;
}

/**
 * Loads every note of an instrument ahead of time, so the first touch already sounds.
 * Only one instrument stays loaded: every player holds an Android audio track, and with dozens
 * of them open (all instruments x all notes) tablets start dropping and stuttering sound.
 */
export function warmUpInstrument(instrument: InstrumentId) {
  players.forEach((p, key) => {
    if (!key.startsWith(`${instrument}-`)) {
      p.remove();
      players.delete(key);
    }
  });
  for (let row = 0; row < ROWS; row++) notePlayer(instrument, row);
}

export function playNote(instrument: InstrumentId, row: number) {
  const player = notePlayer(instrument, row);
  void player.seekTo(0);
  player.play();
}

/** Frees the note players when the painter closes. */
export function releaseNotePlayers() {
  players.forEach((p) => p.remove());
  players.clear();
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
