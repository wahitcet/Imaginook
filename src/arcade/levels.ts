import type { ComponentType } from 'react';

import type { CreatureLook } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { info as catchInfo } from './catch/info';
import { info as diveInfo } from './dive/info';
import type { ArcadeId } from './games';
import { info as hopInfo } from './hop/info';
import { skiaReady } from './skia/load';
import { info as spaceInfo } from './space/info';
import { info as stackInfo } from './stack/info';
import { dinerInfo, parkInfo, waterInfo } from './tycoon/info';

/** How a level ended: 1-3 stars when the flag was reached, 0 when the hearts ran out. */
export type LevelResult = { cleared: boolean; stars: 0 | 1 | 2 | 3; score: number };

export type LevelGameProps = {
  look: CreatureLook;
  width: number;
  height: number;
  level: number;
  /** Words the game draws itself: the level name and the hints for new ideas. */
  labels: { title: string; hints: Record<string, string> };
  onScore: (score: number) => void;
  onFinish: (result: LevelResult) => void;
};

export type CoverProps = { world: number; width: number; height: number };

/** What a level game's module gives the arcade screen once it is loaded. */
export type LevelGameModule = {
  Game: ComponentType<LevelGameProps>;
  Cover: ComponentType<CoverProps>;
};

export type LevelGameInfo = {
  worlds: { name: TranslationKey; color: string }[];
  perWorld: number;
  /**
   * One long game instead of a level menu: it starts right away and runs through all its goals
   * (the game moves itself on), so it has a single "level" here and the results show only at the very end.
   */
  continuous?: boolean;
  /** Hint words for each new idea a level introduces. */
  hints: Record<string, TranslationKey>;
  /** Skia games load late: in the browser Skia's WebAssembly must arrive before their code runs. */
  load: () => Promise<LevelGameModule>;
};

export const LEVEL_GAMES: Partial<Record<ArcadeId, LevelGameInfo>> = {
  runner: {
    worlds: [
      { name: 'arcade.world.meadow', color: '#5EC8FF' },
      { name: 'arcade.world.desert', color: '#FF9F5C' },
      { name: 'arcade.world.snow', color: '#4B4FB0' },
    ],
    perWorld: 4,
    hints: {
      single: 'arcade.hint.jump',
      tall: 'arcade.hint.tall',
      double: 'arcade.hint.double',
      flyLow: 'arcade.hint.flyLow',
      flyHigh: 'arcade.hint.flyHigh',
      pit: 'arcade.hint.pit',
      spring: 'arcade.hint.spring',
      stairs: 'arcade.hint.stairs',
    },
    load: () => skiaReady().then(() => import('./runner').then((m) => m.default)),
  },
  hop: hopInfo,
  space: spaceInfo,
  catch: catchInfo,
  dive: diveInfo,
  stack: stackInfo,
  park: parkInfo,
  water: waterInfo,
  diner: dinerInfo,
};

/** A level opens when the one before it has been finished. */
export function levelOpen(stars: number[] | undefined, level: number) {
  return level === 0 || (stars?.[level - 1] ?? 0) > 0;
}
