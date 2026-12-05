import type { LevelGameInfo } from '../levels';
import { skiaReady } from '../skia/load';

/** Cloud Hop in the arcade menu: 3 skies × 4 levels. (Its code loads only after Skia is ready.) */
export const info: LevelGameInfo = {
  worlds: [
    { name: 'arcade.hop.world.sky', color: '#4FB8FF' },
    { name: 'arcade.hop.world.sunset', color: '#FF8A7A' },
    { name: 'arcade.hop.world.space', color: '#5B4AB8' },
  ],
  perWorld: 4,
  hints: {
    basic: 'arcade.hop.hint.basic',
    move: 'arcade.hop.hint.move',
    break: 'arcade.hop.hint.break',
    spring: 'arcade.hop.hint.spring',
    flyer: 'arcade.hop.hint.flyer',
    rocket: 'arcade.hop.hint.rocket',
    wind: 'arcade.hop.hint.wind',
    float: 'arcade.hop.hint.float',
  },
  load: () => skiaReady().then(() => import('./index').then((m) => m.default)),
};
