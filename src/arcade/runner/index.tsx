import { SkiaPictureView, Skia, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { pauseMusic, playSfx, startMusic, warmUpSfx } from '../audio';
import { tapHandlers, useKeys } from '../fx';
import type { CoverProps, LevelGameModule, LevelGameProps } from '../levels';
import { GameView } from '../skia/GameView';
import { drawFx } from '../skia/fx';
import { HeroSnapshot } from '../skia/HeroSnapshot';
import { drawOverlays, drawStar } from '../skia/hud';
import { Ink } from '../skia/ink';
import { H } from './course';
import {
  drawAir,
  drawBackground,
  drawFinish,
  drawGround,
  drawHero,
  drawHud,
  drawPlatforms,
  drawSpeedLines,
  drawThings,
} from './draw';
import { RunnerSim } from './sim';
import { WORLDS } from './worlds';

/** How much of the sky's top is cropped off, so the action fills a tall phone screen. */
const VIEW_TOP = 70;

const Game = memo(function RunnerGame({ look, width, height, level, labels, onScore, onFinish }: LevelGameProps) {
  // The world is 720 units tall, the top of the sky is cropped a little; wider screens simply see further ahead.
  const u = height / (H - VIEW_TOP);
  const W = width / u;
  const [sim] = useState(() => new RunnerSim(level, W));
  const theme = WORLDS[sim.course.level.world];
  const [hero, setHero] = useState<SkImage | null>(null);
  const finished = useRef(false);
  const lastScore = useRef(-1);

  useEffect(() => {
    warmUpSfx(['jump', 'jump2', 'coin', 'land', 'hurt', 'power', 'spring']);
    startMusic(theme.music);
    return () => pauseMusic();
  }, [theme.music]);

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
    if (!finished.current && sim.state !== 'run' && sim.endTime > (sim.state === 'won' ? 1.9 : 1.3)) {
      finished.current = true;
      onFinish({ cleared: sim.state === 'won', stars: sim.levelStars as 0 | 1 | 2 | 3, score: sim.score });
    }
  };

  const draw = (ink: Ink) => {
    const { c } = ink;
    c.save();
    c.scale(u, u);
    c.translate(0, -VIEW_TOP);
    if (sim.fx.shake > 0) c.translate((Math.random() - 0.5) * sim.fx.shake, (Math.random() - 0.5) * sim.fx.shake);
    drawBackground(ink, theme, W, sim.dist, sim.time);
    drawGround(ink, theme, sim.course.pits, sim.dist, W);
    drawPlatforms(ink, theme, sim, W);
    drawFinish(ink, sim);
    drawThings(ink, theme, sim, W);
    drawHero(ink, sim, hero);
    drawFx(ink, sim.fx);
    drawSpeedLines(ink, sim);
    drawAir(ink, theme, W, sim.dist, sim.time);
    c.restore();
    c.save();
    c.scale(u, u);
    drawOverlays(ink, sim.fx, W, H);
    drawHud(ink, sim, W, labels.title, sim.hint ? (labels.hints[sim.hint.part] ?? null) : null);
    c.restore();
  };

  useKeys((k, down) => {
    if (down && (k === 'space' || k === 'up')) sim.tap();
  });

  return (
    <View style={{ width, height, borderRadius: 20, overflow: 'hidden' }}>
      <GameView width={width} height={height} step={step} draw={draw} accessibilityRole="button" {...tapHandlers(() => sim.tap())} />
      <HeroSnapshot look={look} onImage={setHero} />
    </View>
  );
});

/** A world's scenery as a still picture, for the level menu. */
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
    const dist = 400 + world * 900;
    drawBackground(ink, theme, W, dist, 2);
    drawGround(ink, theme, [], dist, W);
    for (let i = 0; i < 4; i++) drawStar(ink, W * 0.38 + i * 52, 440 - Math.sin((i / 3) * Math.PI) * 50, i * 0.4, 16);
    const pic = rec.finishRecordingAsPicture();
    ink.dispose();
    rec.dispose();
    return pic;
  }, [world, width, height]);
  useEffect(() => () => picture.dispose(), [picture]);
  return <SkiaPictureView picture={picture} style={{ width, height }} pointerEvents="none" />;
}

const runner: LevelGameModule = { Game, Cover };
export default runner;
