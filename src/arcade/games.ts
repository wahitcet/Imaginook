import type { TranslationKey } from '@/i18n';

/** The arcade corner's ready-made mini games; each one stars the child's own creature. */
export const ARCADE: { id: ArcadeId; emoji: string; color: string; title: TranslationKey; text: TranslationKey }[] = [
  { id: 'runner', emoji: '🏃', color: '#3DDC97', title: 'arcade.runner', text: 'arcade.runnerText' },
  { id: 'balloons', emoji: '🎈', color: '#FF8FC7', title: 'arcade.balloons', text: 'arcade.balloonsText' },
  { id: 'memory', emoji: '🃏', color: '#4CC9F0', title: 'arcade.memory', text: 'arcade.memoryText' },
  { id: 'maze', emoji: '🌀', color: '#FFC93C', title: 'arcade.maze', text: 'arcade.mazeText' },
  { id: 'rhythm', emoji: '🥁', color: '#B57BFF', title: 'arcade.rhythm', text: 'arcade.rhythmText' },
];
export type ArcadeId = 'runner' | 'balloons' | 'memory' | 'maze' | 'rhythm';
export const isArcadeId = (id: string): id is ArcadeId => ARCADE.some((g) => g.id === id);
