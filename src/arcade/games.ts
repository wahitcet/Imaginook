import type { TranslationKey } from '@/i18n';

/** The arcade corner's ready-made mini games; each one stars the child's own creature. */
export const ARCADE: { id: ArcadeId; emoji: string; color: string; title: TranslationKey; text: TranslationKey }[] = [
  { id: 'runner', emoji: '🏃', color: '#3DDC97', title: 'arcade.runner', text: 'arcade.runnerText' },
  { id: 'hop', emoji: '☁️', color: '#8EC5FF', title: 'arcade.hop', text: 'arcade.hopText' },
  { id: 'space', emoji: '🚀', color: '#A99BFF', title: 'arcade.space', text: 'arcade.spaceText' },
  { id: 'catch', emoji: '🧺', color: '#FF9F43', title: 'arcade.catch', text: 'arcade.catchText' },
  { id: 'dive', emoji: '🤿', color: '#5CC6F2', title: 'arcade.dive', text: 'arcade.diveText' },
  { id: 'stack', emoji: '🏗️', color: '#FF7B7B', title: 'arcade.stack', text: 'arcade.stackText' },
  { id: 'park', emoji: '🎠', color: '#FF8FC7', title: 'arcade.park', text: 'arcade.parkText' },
  { id: 'water', emoji: '🌊', color: '#2EB8E6', title: 'arcade.water', text: 'arcade.waterText' },
  { id: 'diner', emoji: '🍔', color: '#FF8C69', title: 'arcade.diner', text: 'arcade.dinerText' },
];
export type ArcadeId = 'runner' | 'hop' | 'space' | 'catch' | 'dive' | 'stack' | 'park' | 'water' | 'diner';
export const isArcadeId = (id: string): id is ArcadeId => ARCADE.some((g) => g.id === id);
