import type { LevelGameInfo } from '../levels';
import { skiaReady } from '../skia/load';
import type { TycoonId } from './config';

/**
 * The three tycoon games. They play on their own 3D screens (park3d/, diner3d/); here they only give the
 * arcade its card: one continuous game each, with a flat Skia cover picture.
 */
const load = (id: TycoonId) => () => skiaReady().then(() => import('./cover').then((m) => m.modules[id]));

export const parkInfo: LevelGameInfo = {
  worlds: [{ name: 'arcade.park.world.sunny', color: '#5EC8FF' }],
  perWorld: 1,
  continuous: true,
  hints: {},
  load: load('park'),
};

export const waterInfo: LevelGameInfo = {
  worlds: [{ name: 'arcade.water.world.tropic', color: '#2EB8E6' }],
  perWorld: 1,
  continuous: true,
  hints: {},
  load: load('water'),
};

export const dinerInfo: LevelGameInfo = {
  worlds: [{ name: 'arcade.diner.world.burger', color: '#FF8C69' }],
  perWorld: 1,
  continuous: true,
  hints: {},
  load: load('diner'),
};
