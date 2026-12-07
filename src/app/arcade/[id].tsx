import { Redirect, useLocalSearchParams } from 'expo-router';

import { isArcadeId } from '@/arcade/games';
import { LevelArcade } from '@/arcade/LevelArcade';
import { LEVEL_GAMES } from '@/arcade/levels';

/** One arcade game: its level menu, the game itself and the results (see LevelArcade). */
export default function ArcadeGameScreen() {
  const { id, quick } = useLocalSearchParams<{ id: string; quick?: string }>();
  const info = id && isArcadeId(id) ? LEVEL_GAMES[id] : undefined;
  if (!id || !isArcadeId(id) || !info) return <Redirect href="/arcade" />;
  return <LevelArcade key={id} id={id} info={info} quick={quick === '1'} />;
}
