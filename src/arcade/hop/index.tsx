import { Skia, SkiaPictureView, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';

import { pauseMusic, playSfx, startMusic, warmUpSfx } from '../audio';
import { useKeys } from '../fx';
import type { CoverProps, LevelGameModule, LevelGameProps } from '../levels';
import { drawFx, shakeOffset } from '../skia/fx';
import { GameView } from '../skia/GameView';
import { HeroSnapshot } from '../skia/HeroSnapshot';
import { drawOverlays, drawStar } from '../skia/hud';
import { Ink } from '../skia/ink';
import { H, type Plat } from './course';
import { drawGoal, drawHopBackground, drawHopHero, drawHopHud, drawHopThings, drawPlats, drawWinds } from './draw';
import { HopSim } from './sim';
import { HOP_WORLDS } from './worlds';

const Game = memo(function HopGame({ look, width, height, level, labels, onScore, onFinish }: LevelGameProps) {
  const u = height / H;
  const W = width / u;
  const [sim] = useState(() => new HopSim(level, W));
  const world = sim.world;
  const [hero, setHero] = useState<SkImage | null>(null);
  const finished = useRef(false);
  const lastScore = useRef(-1);

  useEffect(() => {
    warmUpSfx(['jump', 'coin', 'hurt', 'power', 'spring', 'whoosh']);
    startMusic(world.songId, world.song);
    return () => pauseMusic();
  }, [world]);

  // Finger steering: the creature follows the finger's sideways movement (in world units).
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => sim.grab(),
        onPanResponderMove: (_e, g) => sim.drag(g.dx / u),
        onPanResponderRelease: () => sim.release(),
        onPanResponderTerminate: () => sim.release(),
      }).panHandlers,
    [sim, u],
  );

  useKeys((k, down) => {
    if (k === 'left') sim.key(-1, down);
    if (k === 'right') sim.key(1, down);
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
    if (!finished.current && sim.state !== 'run' && sim.endTime > (sim.state === 'won' ? 1.9 : 1.3)) {
      finished.current = true;
      onFinish({ cleared: sim.state === 'won', stars: sim.levelStars as 0 | 1 | 2 | 3, score: sim.score });
    }
  };

  const draw = (ink: Ink) => {
    const { c } = ink;
    const [sx, sy] = shakeOffset(sim.fx);
    c.save();
    c.scale(u, u);
    c.translate(sx, sy);
    drawHopBackground(ink, world, W, sim.camY, sim.time, sim.progress);
    c.save();
    c.translate(0, -sim.camY);
    drawWinds(ink, sim.course.winds, W, sim.camY, sim.time);
    drawGoal(ink, sim, W);
    drawPlats(ink, sim);
    drawHopThings(ink, sim);
    drawHopHero(ink, sim, hero);
    c.restore();
    drawFx(ink, sim.fx);
    c.restore();
    c.save();
    c.scale(u, u);
    drawOverlays(ink, sim.fx, W, H);
    drawHopHud(ink, sim, W, labels.title, sim.hint ? (labels.hints[sim.hint.part] ?? null) : null);
    c.restore();
  };

  return (
    <View style={{ width, height, borderRadius: 20, overflow: 'hidden' }}>
      <GameView width={width} height={height} step={step} draw={draw} accessibilityRole="adjustable" {...pan} />
      <HeroSnapshot look={look} onImage={setHero} />
    </View>
  );
});

/** A world's sky as a still picture for the level menu: a few clouds and stars on the way up. */
function Cover({ world, width, height }: CoverProps) {
  const picture = useMemo(() => {
    const ink = new Ink();
    const u = height / H;
    const W = width / u;
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording({ x: 0, y: 0, width, height });
    ink.begin(canvas);
    canvas.scale(u, u);
    const w = HOP_WORLDS[world];
    const camY = -900;
    drawHopBackground(ink, w, W, camY, 2, 0.15);
    // A pretend sim, just enough to draw some platforms.
    const plats: Plat[] = [
      { x: W * 0.3, y: camY + 560, w: 120, kind: 'cloud', range: 0, phase: 1, broken: 0, squash: 0 },
      { x: W * 0.72, y: camY + 430, w: 110, kind: 'cloud', range: 0, phase: 2, broken: 0, squash: 0 },
      { x: W * 0.45, y: camY + 300, w: 100, kind: 'cloud', range: 0, phase: 3, broken: 0, squash: 0 },
    ];
    const fake = { world: w, camY, time: 0, course: { plats }, platX: (p: Plat) => p.x };
    canvas.save();
    canvas.translate(0, -camY);
    drawPlats(ink, fake as unknown as HopSim);
    canvas.restore();
    drawStar(ink, W * 0.72, 360, 0.3, 16);
    drawStar(ink, W * 0.45, 230, 0.9, 16);
    drawStar(ink, W * 0.58, 160, 1.4, 16);
    const pic = rec.finishRecordingAsPicture();
    ink.dispose();
    rec.dispose();
    return pic;
  }, [world, width, height]);
  useEffect(() => () => picture.dispose(), [picture]);
  return <SkiaPictureView picture={picture} style={{ width, height }} pointerEvents="none" />;
}

const hop: LevelGameModule = { Game, Cover };
export default hop;
