import { Skia, SkiaPictureView, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { pauseMusic, playSfx, startMusic, warmUpSfx } from '../audio';
import { tapHandlers, useKeys } from '../fx';
import type { CoverProps, LevelGameModule, LevelGameProps } from '../levels';
import { drawFx, shakeOffset } from '../skia/fx';
import { GameView } from '../skia/GameView';
import { HeroSnapshot } from '../skia/HeroSnapshot';
import { drawCorner, drawHearts, drawHint, drawOverlays, drawProgress, drawStarCount, drawTitle } from '../skia/hud';
import { Ink } from '../skia/ink';
import { drawDebris, drawFloor, drawGoal, drawGround, drawHero, drawMover, drawSky, drawTower, drawWind, drawWindArrow } from './draw';
import { BASE_Y, FLOOR_H, H, MAX_HEARTS, StackSim } from './sim';
import { STACK_LEVELS, STACK_WORLDS } from './worlds';

const Game = memo(function StackGame({ look, width, height, level, labels, onScore, onFinish }: LevelGameProps) {
  const u = height / H;
  const W = width / u;
  const [sim] = useState(() => new StackSim(level, W));
  const theme = STACK_WORLDS[sim.level.world];
  const [hero, setHero] = useState<SkImage | null>(null);
  const finished = useRef(false);
  const lastScore = useRef(-1);

  useEffect(() => {
    warmUpSfx(['whoosh', 'jump', 'land', 'coin', 'power', 'star', 'hurt']);
    startMusic(`stack-${theme.id}`, theme.music);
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
    if (!finished.current && sim.state !== 'run' && sim.endTime > (sim.state === 'won' ? 1.9 : 1.3)) {
      finished.current = true;
      onFinish({ cleared: sim.state === 'won', stars: sim.levelStars, score: sim.score });
    }
  };

  const draw = (ink: Ink) => {
    const { c } = ink;
    c.save();
    c.scale(u, u);
    drawSky(ink, theme, W, -sim.camY, sim.time);
    c.save();
    const [sx, sy] = shakeOffset(sim.fx);
    c.translate(sx, sy - sim.camY);
    drawGround(ink, theme, W, sim.floors[0], sim.time);
    drawGoal(ink, sim);
    drawTower(ink, theme, sim);
    drawDebris(ink, theme, sim);
    drawMover(ink, theme, sim);
    drawHero(ink, sim, hero);
    drawFx(ink, sim.fx);
    c.restore();
    drawWind(ink, sim);

    // Heads-up display.
    drawOverlays(ink, sim.fx, W, H);
    drawHearts(ink, sim.hearts, MAX_HEARTS, sim.hurt > 0.7);
    drawProgress(ink, W, sim.progress);
    drawStarCount(ink, W, sim.credit);
    drawWindArrow(ink, W, sim.state === 'run' ? sim.wind : 0);
    if (sim.streak >= 2) drawCorner(ink, W, `x${Math.min(5, sim.streak)}`, '#FFE45C', sim.wind ? 112 : 72, 26 + Math.sin(sim.time * 12) * 2);
    drawTitle(ink, W, labels.title, sim.time);
    if (sim.hint) {
      const text = labels.hints[sim.hint.key];
      if (text) drawHint(ink, W, text, sim.hint.life);
    }
    if (sim.praise) {
      const p = sim.praise;
      const text = labels.hints[`praise.${p.text}`];
      if (text) {
        const pop = p.life < 0.15 ? 0.6 + (p.life / 0.15) * 0.6 : 1.2 - Math.min(0.2, (p.life - 0.15) * 0.6);
        const a = Math.min(1, (1.1 - p.life) * 3);
        ink.text(text, W / 2, 212, 36 * pop, p.text === 'grow' ? '#7CF5B8' : '#FFE45C', 'center', a);
      }
    }
    c.restore();
  };

  useKeys((k, down) => {
    if (down && (k === 'space' || k === 'down' || k === 'up')) sim.tap();
  });

  return (
    <View style={{ width, height, borderRadius: 20, overflow: 'hidden' }}>
      <GameView width={width} height={height} step={step} draw={draw} accessibilityRole="button" {...tapHandlers(() => sim.tap())} />
      <HeroSnapshot look={look} onImage={setHero} />
    </View>
  );
});

/** A world's tower half built, as a still picture for the level menu. */
function Cover({ world, width, height }: CoverProps) {
  const picture = useMemo(() => {
    const ink = new Ink();
    const u = height / H;
    const W = width / u;
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording({ x: 0, y: 0, width, height });
    ink.begin(canvas);
    canvas.scale(u, u);
    const theme = STACK_WORLDS[world];
    const startW = STACK_LEVELS[world * 4].startW;
    const floors = 6;
    const camY = BASE_Y - floors * FLOOR_H - 380;
    drawSky(ink, theme, W, -camY, 2);
    canvas.translate(0, -camY);
    const base = { x: W / 2, w: startW + 70, y: BASE_Y, kind: -1, star: false, squash: 0, glow: 0 };
    drawGround(ink, theme, W, base, 2);
    drawFloor(ink, theme, base.x, base.y, base.w, -1, { time: 2 });
    for (let i = 1; i <= floors; i++) {
      const w = startW - i * 6;
      drawFloor(ink, theme, W / 2 + Math.sin(i * 1.7) * 6, BASE_Y - i * FLOOR_H, w, i, { time: 2, star: i === 4 });
    }
    const pic = rec.finishRecordingAsPicture();
    ink.dispose();
    rec.dispose();
    return pic;
  }, [world, width, height]);
  useEffect(() => () => picture.dispose(), [picture]);
  return <SkiaPictureView picture={picture} style={{ width, height }} pointerEvents="none" />;
}

const stack: LevelGameModule = { Game, Cover };
export default stack;
