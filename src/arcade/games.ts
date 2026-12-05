import type { TranslationKey } from '@/i18n';

/** The arcade corner's ready-made mini games; each one stars the child's own creature. */
export const ARCADE: { id: ArcadeId; emoji: string; color: string; title: TranslationKey; text: TranslationKey }[] = [
  { id: 'runner', emoji: '🏃', color: '#3DDC97', title: 'arcade.runner', text: 'arcade.runnerText' },
  { id: 'hop', emoji: '☁️', color: '#8EC5FF', title: 'arcade.hop', text: 'arcade.hopText' },
  { id: 'space', emoji: '🚀', color: '#A99BFF', title: 'arcade.space', text: 'arcade.spaceText' },
  { id: 'catch', emoji: '🧺', color: '#FF9F43', title: 'arcade.catch', text: 'arcade.catchText' },
  { id: 'dive', emoji: '🤿', color: '#5CC6F2', title: 'arcade.dive', text: 'arcade.diveText' },
  { id: 'stack', emoji: '🏗️', color: '#FF7B7B', title: 'arcade.stack', text: 'arcade.stackText' },
  { id: 'balloons', emoji: '🎈', color: '#FF8FC7', title: 'arcade.balloons', text: 'arcade.balloonsText' },
  { id: 'garden', emoji: '🌻', color: '#8EE09B', title: 'arcade.garden', text: 'arcade.gardenText' },
  { id: 'rhythm', emoji: '🥁', color: '#B57BFF', title: 'arcade.rhythm', text: 'arcade.rhythmText' },
  { id: 'memory', emoji: '🃏', color: '#4CC9F0', title: 'arcade.memory', text: 'arcade.memoryText' },
  { id: 'maze', emoji: '🌀', color: '#FFC93C', title: 'arcade.maze', text: 'arcade.mazeText' },
];
export type ArcadeId = 'runner' | 'hop' | 'space' | 'catch' | 'dive' | 'stack' | 'balloons' | 'garden' | 'rhythm' | 'memory' | 'maze';
export const isArcadeId = (id: string): id is ArcadeId => ARCADE.some((g) => g.id === id);
