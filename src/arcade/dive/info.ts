
import type { LevelGameInfo } from '../levels';
import { skiaReady } from '../skia/load';

/** Deep Sea in the arcade's level menu. No Skia here: the game itself loads late (see load). */
export const info: LevelGameInfo = {
  worlds: [
    { name: 'arcade.dive.world.reef', color: '#2FB8F0' },
    { name: 'arcade.dive.world.kelp', color: '#1FA38F' },
    { name: 'arcade.dive.world.trench', color: '#2A3A80' },
  ],
  perWorld: 4,
  hints: {
    swim: 'arcade.dive.hint.swim',
    urchin: 'arcade.dive.hint.urchin',
    jelly: 'arcade.dive.hint.jelly',
    puffer: 'arcade.dive.hint.puffer',
    eel: 'arcade.dive.hint.eel',
    current: 'arcade.dive.hint.current',
    air: 'arcade.dive.hint.air',
    dark: 'arcade.dive.hint.dark',
    lowAir: 'arcade.dive.hint.lowAir',
  },
  load: () => skiaReady().then(() => import('./index').then((m) => m.default)),
};
