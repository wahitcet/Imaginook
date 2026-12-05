import { playNote, releaseNotePlayers } from '@/music/sounds';
import type { InstrumentId } from '@/music/types';

/** Little arcade sounds, made from the Sound Painter's synthesized notes (no audio files). */
const SOUNDS: Record<Sfx, [InstrumentId, number][]> = {
  jump: [['xylophone', 3]],
  coin: [['bell', 1]],
  pop: [['drum', 2]],
  bad: [['bass', 8]],
  flip: [['xylophone', 6]],
  match: [['bell', 3]],
  step: [['drum', 6]],
  win: [
    ['bell', 4],
    ['bell', 2],
    ['bell', 0],
  ],
  power: [
    ['xylophone', 6],
    ['xylophone', 4],
    ['xylophone', 2],
    ['xylophone', 0],
  ],
  boom: [['drum', 0]],
  hurt: [
    ['bass', 6],
    ['bass', 8],
  ],
  over: [
    ['bass', 5],
    ['bass', 9],
  ],
};
export type Sfx = 'jump' | 'coin' | 'pop' | 'bad' | 'flip' | 'match' | 'step' | 'win' | 'over' | 'power' | 'boom' | 'hurt';

export function sfx(kind: Sfx) {
  SOUNDS[kind].forEach(([instrument, row], i) => {
    if (i === 0) playNote(instrument, row);
    else setTimeout(() => playNote(instrument, row), i * 110);
  });
}

export function playLaneNote(instrument: InstrumentId, row: number) {
  playNote(instrument, row);
}

export const releaseSfx = releaseNotePlayers;
