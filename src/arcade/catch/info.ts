import type { LevelGameInfo } from '../levels';
import { skiaReady } from '../skia/load';

/** Fruit Rain's worlds and hint words for the arcade's level menu. Loads its Skia code only when opened. */
export const info: LevelGameInfo = {
  worlds: [
    { name: 'arcade.catch.world.orchard', color: '#5DBB63' },
    { name: 'arcade.catch.world.beach', color: '#2EB8E6' },
    { name: 'arcade.catch.world.candy', color: '#FF7BC2' },
  ],
  perWorld: 4,
  hints: {
    drag: 'arcade.catch.hint.drag',
    golden: 'arcade.catch.hint.golden',
    bad: 'arcade.catch.hint.bad',
    combo: 'arcade.catch.hint.combo',
    magnet: 'arcade.catch.hint.magnet',
    wind: 'arcade.catch.hint.wind',
    fast: 'arcade.catch.hint.fast',
    slow: 'arcade.catch.hint.slow',
    double: 'arcade.catch.hint.double',
    bounce: 'arcade.catch.hint.bounce',
    shield: 'arcade.catch.hint.shield',
    candy: 'arcade.catch.hint.candy',
  },
  load: () => skiaReady().then(() => import('./index').then((m) => m.default)),
};
