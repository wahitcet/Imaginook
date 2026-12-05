import type { LevelGameInfo } from '../levels';
import { skiaReady } from '../skia/load';

/** Space Trip in the level menu: 3 worlds × 4 levels; the last level of each world has a boss. */
export const info: LevelGameInfo = {
  worlds: [
    { name: 'arcade.space.world.moon', color: '#4C5FD6' },
    { name: 'arcade.space.world.candy', color: '#D65CA8' },
    { name: 'arcade.space.world.ring', color: '#E0932F' },
  ],
  perWorld: 4,
  hints: {
    move: 'arcade.space.hint.move',
    comet: 'arcade.space.hint.comet',
    alien: 'arcade.space.hint.alien',
    asteroid: 'arcade.space.hint.asteroid',
    goo: 'arcade.space.hint.goo',
    swarm: 'arcade.space.hint.swarm',
    zig: 'arcade.space.hint.zig',
    boss: 'arcade.space.hint.boss',
  },
  load: () => skiaReady().then(() => import('./index').then((m) => m.default)),
};
