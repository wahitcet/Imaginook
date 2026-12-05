import type { LevelGameInfo } from '../levels';
import { skiaReady } from '../skia/load';

/**
 * Tower Builder's place in the level menu. `hints` also carries the praise words the game shows on
 * perfect drops (the arcade screen translates every entry of this map for the game).
 */
export const info: LevelGameInfo = {
  worlds: [
    { name: 'arcade.stack.world.village', color: '#FF9F5C' },
    { name: 'arcade.stack.world.city', color: '#7B5CFF' },
    { name: 'arcade.stack.world.castle', color: '#FF8FC7' },
  ],
  perWorld: 4,
  hints: {
    drop: 'arcade.stack.hint.drop',
    perfect: 'arcade.stack.hint.perfect',
    star: 'arcade.stack.hint.star',
    fast: 'arcade.stack.hint.fast',
    tricky: 'arcade.stack.hint.tricky',
    crane: 'arcade.stack.hint.crane',
    narrow: 'arcade.stack.hint.narrow',
    wind: 'arcade.stack.hint.wind',
    mix: 'arcade.stack.hint.mix',
    'praise.perfect': 'arcade.stack.praise.perfect',
    'praise.great': 'arcade.stack.praise.great',
    'praise.grow': 'arcade.stack.praise.grow',
  },
  load: () => skiaReady().then(() => import('./index').then((m) => m.default)),
};
