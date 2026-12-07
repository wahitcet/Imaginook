import { useRef } from 'react';

import { drawAir, drawBackground, drawGround } from '@/arcade/runner/draw';
import { GROUND, H } from '@/arcade/runner/course';
import { WORLDS } from '@/arcade/runner/worlds';
import { GameView } from '@/arcade/skia/GameView';
import type { Ink } from '@/arcade/skia/ink';

export type SceneProps = { width: number; height: number; groundY: number; running?: boolean };

/**
 * The home screen's living backdrop: the Runner's flower meadow, drifting slowly by (clouds, hills and petals all
 * move at their own parallax speed). The ground line sits at `groundY` screen pixels, so the creature can stand on it.
 */
export default function SkiaScene({ width, height, groundY, running = true }: SceneProps) {
  const theme = WORLDS[0];
  const clock = useRef({ time: 2, dist: 400 });
  // Phones show a slightly wider slice of the world, so nothing looks oversized.
  const u = Math.min(height / H, width / 400);
  const W = width / u;
  const off = GROUND - groundY / u;

  const step = (dt: number) => {
    clock.current.time += dt;
    clock.current.dist += dt * 26;
  };

  const draw = (ink: Ink) => {
    const { c } = ink;
    c.save();
    c.scale(u, u);
    c.translate(0, -off);
    drawBackground(ink, theme, W, clock.current.dist, clock.current.time);
    drawGround(ink, theme, [], clock.current.dist, W);
    drawAir(ink, theme, W, clock.current.dist, clock.current.time);
    c.restore();
    // Under the world's bottom edge (tall screens) the dirt simply carries on.
    const bottom = (H - off) * u;
    if (bottom < height) ink.rect(0, bottom - 1, width, height - bottom + 1, ink.fill(theme.ground.dirtDark));
  };

  return <GameView width={width} height={height} step={step} draw={draw} running={running} />;
}
