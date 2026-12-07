import type { TranslationKey } from '@/i18n';
import type { LevelGameInfo } from '../levels';
import { skiaReady } from '../skia/load';
import type { TycoonId } from './config';

/**
 * The three tycoon games. Each is one continuous game (no level menu): the goals follow one another inside
 * the game, see BUILDER_LEVELS and DINER_LEVELS. `hints` also carries every word the games draw themselves:
 * goal sentences (`goal.*`, with {n}) and the building names in the tray (`item.*`).
 */
const load = (id: TycoonId) => () => skiaReady().then(() => import('./index').then((m) => m.modules[id]));

const builderHints = (g: 'park' | 'water'): Record<string, TranslationKey> => ({
  build: `arcade.${g}.hint.build`,
  pick: 'arcade.ty.hint.pick',
  swap: 'arcade.ty.hint.swap',
  nomoney: 'arcade.ty.hint.nomoney',
  broken: 'arcade.ty.hint.broken',
  trash: 'arcade.ty.hint.trash',
  decor: `arcade.${g}.hint.decor`,
  decorDone: 'arcade.ty.hint.decorDone',
  visitors: 'arcade.ty.hint.visitors',
  full: `arcade.${g}.hint.full`,
  food: `arcade.${g}.hint.food`,
  happy: 'arcade.ty.hint.happy',
  big: 'arcade.ty.hint.big',
  'goal.coins': 'arcade.ty.goal.coins',
  'goal.happy': 'arcade.ty.goal.happy',
  'goal.build': `arcade.${g}.goal.build`,
});

export const parkInfo: LevelGameInfo = {
  worlds: [{ name: 'arcade.park.world.sunny', color: '#5EC8FF' }],
  perWorld: 1,
  continuous: true,
  hints: {
    ...builderHints('park'),
    coaster: 'arcade.park.hint.coaster',
    'item.carousel': 'arcade.park.item.carousel',
    'item.bumper': 'arcade.park.item.bumper',
    'item.wheel': 'arcade.park.item.wheel',
    'item.coaster': 'arcade.park.item.coaster',
    'item.candy': 'arcade.park.item.candy',
    'item.tree': 'arcade.park.item.tree',
    'item.fountain': 'arcade.park.item.fountain',
    'item.balloon': 'arcade.park.item.balloon',
  },
  load: load('park'),
};

export const waterInfo: LevelGameInfo = {
  worlds: [{ name: 'arcade.water.world.tropic', color: '#2EB8E6' }],
  perWorld: 1,
  continuous: true,
  hints: {
    ...builderHints('water'),
    river: 'arcade.water.hint.river',
    'item.slide': 'arcade.water.item.slide',
    'item.splash': 'arcade.water.item.splash',
    'item.wave': 'arcade.water.item.wave',
    'item.river': 'arcade.water.item.river',
    'item.spiral': 'arcade.water.item.spiral',
    'item.icecream': 'arcade.water.item.icecream',
    'item.sunbed': 'arcade.water.item.sunbed',
    'item.palm': 'arcade.water.item.palm',
    'item.shower': 'arcade.water.item.shower',
  },
  load: load('water'),
};

export const dinerInfo: LevelGameInfo = {
  worlds: [{ name: 'arcade.diner.world.burger', color: '#FF8C69' }],
  perWorld: 1,
  continuous: true,
  hints: {
    cook: 'arcade.diner.hint.cook',
    serve: 'arcade.diner.hint.serve',
    cookFirst: 'arcade.diner.hint.cookFirst',
    clean: 'arcade.diner.hint.clean',
    buy: 'arcade.diner.hint.buy',
    newDish: 'arcade.diner.hint.newDish',
    combo: 'arcade.diner.hint.combo',
    pizza: 'arcade.diner.hint.pizza',
    line: 'arcade.diner.hint.line',
    rush: 'arcade.diner.hint.rush',
    nomoney: 'arcade.diner.hint.nomoney',
    'goal.coins': 'arcade.ty.goal.coins',
    'goal.served': 'arcade.diner.goal.served',
  },
  load: load('diner'),
};
