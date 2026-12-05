import { Skia, SkiaPictureView, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { pauseMusic, playSfx, startMusic, warmUpSfx } from '../audio';
import { tapHandlers, useKeys } from '../fx';
import type { CoverProps, LevelGameModule, LevelGameProps } from '../levels';
import { drawFx, shakeOffset } from '../skia/fx';
import { GameView } from '../skia/GameView';
import { HeroSnapshot } from '../skia/HeroSnapshot';
import { drawOverlays, drawStar } from '../skia/hud';
import { Ink } from '../skia/ink';
import { H } from './course';
import { drawChest, drawDarkness, drawFloor, drawGlows, drawHero, drawHud, drawPlankton, drawScenery, drawThings, drawWater } from './draw';
import { DiveSim } from './sim';
import { DIVE_WORLDS } from './worlds';

const Game = memo(function DiveGame({ look, width, height, level, labels, onScore, onFinish }: LevelGameProps) {
  // The sea is always 720 units tall; wider screens see further ahead.
  const u = height / H;
  const W = width / u;
  const [sim] = useState(() => new DiveSim(level, W));
  const theme = DIVE_WORLDS[sim.course.level.world];
  const [hero, setHero] = useState<SkImage | null>(null);
  const finished = useRef(false);
  const lastScore = useRef(-1);

  useEffect(() => {
    warmUpSfx(['coin', 'land', 'hurt', 'power', 'shield', 'tick']);
    startMusic(theme.music, theme.song);
    return () => pauseMusic();
  }, [theme]);

  const step = (dt: number) => {
    sim.step(dt);
    for (const e of sim.drain()) {
      if (e === 'clear' || e === 'fail') pauseMusic();
      playSfx(e);
    }
    if (sim.score !== lastScore.current) {
      lastScore.current = sim.score;
      onScore(sim.score);
    }
    if (!finished.current && sim.state !== 'run' && sim.endTime > (sim.state === 'won' ? 1.9 : 1.4)) {
      finished.current = true;
      onFinish({ cleared: sim.state === 'won', stars: sim.levelStars as 0 | 1 | 2 | 3, score: sim.score });
    }
  };

  const draw = (ink: Ink) => {
    const { c } = ink;
    c.save();
    c.scale(u, u);
    const [sx, sy] = shakeOffset(sim.fx);
    c.translate(sx, sy);
    drawWater(ink, theme, W, sim.dist, sim.time);
    drawScenery(ink, theme, W, sim.dist, sim.time);
    drawFloor(ink, theme, W, sim.dist);
    drawChest(ink, sim, theme);
    drawThings(ink, theme, sim, W);
    drawHero(ink, sim, hero);
    drawFx(ink, sim.fx);
    if (theme.dark) {
      drawDarkness(ink, sim, W);
      drawGlows(ink, theme, sim, W);
    }
    drawPlankton(ink, theme, W, sim.dist, sim.time);
    c.restore();
    c.save();
    c.scale(u, u);
    drawOverlays(ink, sim.fx, W, H);
    const hint = sim.hint ? (labels.hints[sim.hint.part] ?? null) : null;
    drawHud(ink, sim, W, labels.title, hint);
    c.restore();
  };

  useKeys((k, down) => {
    if (k === 'space' || k === 'down') sim.press(down);
  });

  return (
    <View style={{ width, height, borderRadius: 20, overflow: 'hidden' }}>
      <GameView
        width={width}
        height={height}
        step={step}
        draw={draw}
        accessibilityRole="button"
        {...tapHandlers(
          () => sim.press(true),
          () => sim.press(false),
        )}
      />
      <HeroSnapshot look={look} onImage={setHero} />
    </View>
  );
});

/** A world's sea as a still picture, for the level menu. */
function Cover({ world, width, height }: CoverProps) {
  const picture = useMemo(() => {
    const ink = new Ink();
    const u = height / H;
    const W = width / u;
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording({ x: 0, y: 0, width, height });
    ink.begin(canvas);
    canvas.scale(u, u);
    const theme = DIVE_WORLDS[world];
    const dist = 300 + world * 700;
    drawWater(ink, theme, W, dist, 1.5);
    drawScenery(ink, theme, W, dist, 1.5);
    drawFloor(ink, theme, W, dist);
    for (let i = 0; i < 4; i++) drawStar(ink, W * 0.42 + i * 54, 380 + Math.sin(i * 1.2) * 40, i * 0.4, 16);
    if (theme.dark) {
      ink.c.save();
      ink.c.translate(W * 0.25, 400);
      ink.circle(0, 0, 120, ink.glow('#5CFFE0', 40, 0.25));
      ink.c.restore();
    }
    const pic = rec.finishRecordingAsPicture();
    ink.dispose();
    rec.dispose();
    return pic;
  }, [world, width, height]);
  useEffect(() => () => picture.dispose(), [picture]);
  return <SkiaPictureView picture={picture} style={{ width, height }} pointerEvents="none" />;
}

const dive: LevelGameModule = { Game, Cover };
export default dive;
