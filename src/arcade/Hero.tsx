import { memo } from 'react';

import { CreatureView } from '@/creatures/CreatureView';
import type { CreatureLook } from '@/creatures/types';

/** The child's creature as a game character. Memoized: the game moves its parent view every frame, the drawing itself stays put. */
export const Hero = memo(function Hero({ look, size }: { look: CreatureLook; size: number }) {
  return <CreatureView look={look} size={size} />;
});

/** Everything a mini game gets from the arcade screen. */
export type GameProps = {
  look: CreatureLook;
  width: number;
  height: number;
  /** The score so far, for the top bar. */
  onScore: (score: number) => void;
  /** The game is over with this final score. */
  onEnd: (score: number) => void;
};
