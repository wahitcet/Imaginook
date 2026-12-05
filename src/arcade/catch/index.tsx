import { Skia, SkiaPictureView, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { pauseMusic, playSfx, startMusic, warmUpSfx } from '../audio';
import { useDrag, useKeys } from '../fx';
import type { CoverProps, LevelGameModule, LevelGameProps } from '../levels';
import { drawFx, shakeOffset } from '../skia/fx';
import { GameView } from '../skia/GameView';
import { HeroSnapshot } from '../skia/HeroSnapshot';
import { drawCorner, drawHearts, drawHint, drawOverlays, drawPower, drawProgress, drawStarCount, drawTitle, type PowerKind } from '../skia/hud';
import { Ink } from '../skia/ink';
import { drawArt, drawBackground, drawCanopy, drawHero, drawItems, drawSlowTint, drawWind } from './draw';
import { CatchSim, H, MAX_HEARTS } from './sim';
import { WORLDS } from './worlds';

const Game = memo(function CatchGame({ look, width, height, level, labels, onScore, onFinish }: LevelGameProps) {
  const u = height / H;
  const W = width / u;
  const [sim] = useState(() => new CatchSim(level, W));
  const theme = WORLDS[sim.level.world];
  const [hero, setHero] = useState<SkImage | null>(null);
  const finished = useRef(false);
  const lastScore = useRef(-1);
  const keys = useRef({ left: false, right: false });

  useEffect(() => {
    warmUpSfx(['coin', 'land', 'hurt', 'power', 'shield', 'star']);
    startMusic(`catch-${theme.id}`, theme.music);
    return () => pauseMusic();
  }, [theme]);

  const drag = useDrag(
    useMemo(
      () => ({
        grab: () => sim.grab(),
        drag: (dx: number) => sim.drag(dx / u),
        release: () => {},
      }),
      [sim, u],
    ),
  );

  useKeys((k, down) => {
    if (k === 'left') keys.current.left = down;
    if (k === 'right') keys.current.right = down;
    sim.setKeys((keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0));
  });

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
      onFinish({ cleared: sim.state === 'won', stars: sim.levelStars, score: sim.score });
    }
  };

  const draw = (ink: Ink) => {
    const { c } = ink;
    const par = sim.basket.x - W / 2;
    c.save();
    c.scale(u, u);
    const [sx, sy] = shakeOffset(sim.fx);
    c.translate(sx, sy);
    drawBackground(ink, theme, W, sim.time, par, sim.wind);
    drawWind(ink, W, sim.time, sim.wind);
    // Fruit waiting to drop hangs in front of the leaves, so the child sees it coming.
    drawCanopy(ink, theme, W, sim.time, sim.wind);
    drawItems(ink, sim, sim.time);
    drawHero(ink, sim, hero);
    drawFx(ink, sim.fx);
    c.restore();
    c.save();
    c.scale(u, u);
    drawSlowTint(ink, sim, W);
    drawOverlays(ink, sim.fx, W, H);
    drawHearts(ink, sim.hearts, MAX_HEARTS, sim.hurt > 0.9);
    drawProgress(ink, W, sim.progress);
    drawStarCount(ink, W, sim.caught, sim.script.good);
    if (sim.multiplier > 1) drawCorner(ink, W, `x${sim.multiplier}`, '#FFE45C', 70, 26 + Math.sin(sim.time * 12) * 2);
    // Active powers with how long they still last.
    const active: [PowerKind, number][] = [];
    if (sim.magnet > 0) active.push(['magnet', sim.magnet / 8]);
    if (sim.slow > 0) active.push(['slow', sim.slow / 6]);
    if (sim.double > 0) active.push(['double', sim.double / 8]);
    if (sim.shield) active.push(['shield', 1]);
    active.forEach(([kind, left], i) => {
      const x = 28 + i * 40;
      drawPower(ink, kind, x, 70, sim.time, 15);
      ink.c.drawArc({ x: x - 19, y: 51, width: 38, height: 38 }, -90, 360 * left, false, ink.stroke('#FFFFFF', 3, 0.9));
    });
    drawTitle(ink, W, labels.title, sim.time, 330);
    if (sim.hint) {
      const text = labels.hints[sim.hint.key];
      if (text) drawHint(ink, W, text, sim.hint.life, 236);
    }
    c.restore();
  };

  return (
    <View style={{ width, height, borderRadius: 20, overflow: 'hidden' }}>
      <GameView width={width} height={height} step={step} draw={draw} {...drag} />
      <HeroSnapshot look={look} onImage={setHero} />
    </View>
  );
});

/** A world's scenery with a few fruits in the air, for the level menu. */
function Cover({ world, width, height }: CoverProps) {
  const picture = useMemo(() => {
    const ink = new Ink();
    const u = height / H;
    const W = width / u;
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording({ x: 0, y: 0, width, height });
    ink.begin(canvas);
    canvas.scale(u, u);
    const theme = WORLDS[world];
    drawBackground(ink, theme, W, 3, 0, 0);
    const arts = [...theme.good, theme.gold];
    arts.slice(0, 5).forEach((art, i) => drawArt(ink, art, W * (0.22 + i * 0.15), 300 + (i % 2) * 90, 26, i * 20));
    drawCanopy(ink, theme, W, 3, 0);
    const pic = rec.finishRecordingAsPicture();
    ink.dispose();
    rec.dispose();
    return pic;
  }, [world, width, height]);
  useEffect(() => () => picture.dispose(), [picture]);
  return <SkiaPictureView picture={picture} style={{ width, height }} pointerEvents="none" />;
}

const fruitRain: LevelGameModule = { Game, Cover };
export default fruitRain;
