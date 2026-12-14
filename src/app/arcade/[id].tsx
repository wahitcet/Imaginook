import { Redirect, useLocalSearchParams } from 'expo-router';

import { Diner3D } from '@/arcade/diner3d/Diner3D';
import { Park3D } from '@/arcade/park3d/Park3D';
import { isArcadeId } from '@/arcade/games';
import { LevelArcade } from '@/arcade/LevelArcade';
import { LEVEL_GAMES } from '@/arcade/levels';

/** One arcade game: its level menu, the game itself and the results (see LevelArcade). */
export default function ArcadeGameScreen() {
  const { id, quick } = useLocalSearchParams<{ id: string; quick?: string }>();
  const info = id && isArcadeId(id) ? LEVEL_GAMES[id] : undefined;
  if (!id || !isArcadeId(id) || !info) return <Redirect href="/arcade" />;
  // The restaurant is a 3D game with no levels: its own screen.
  if (id === 'diner') return <Diner3D />;
  if (id === 'park' || id === 'water') return <Park3D key={id} kind={id} />;
  return <LevelArcade key={id} id={id} info={info} quick={quick === '1'} />;
}
