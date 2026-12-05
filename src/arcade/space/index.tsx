import { Skia, SkiaPictureView, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { pauseMusic, playSfx, startMusic, warmUpSfx } from '../audio';
import { useDrag, useKeys } from '../fx';
import type { CoverProps, LevelGameModule, LevelGameProps } from '../levels';
import { drawFx, shakeOffset } from '../skia/fx';
import { GameView } from '../skia/GameView';
import { HeroSnapshot } from '../skia/HeroSnapshot';
import { drawCorner, drawHearts, drawHint, drawOverlays, drawProgress, drawStar, drawStarCount, drawTitle } from '../skia/hud';
import { Ink } from '../skia/ink';
import { drawBoss, drawBossBar, drawEnemies, drawShip, drawShots, drawSpace } from './draw';
import { H, MAX_HEARTS, SpaceSim } from './sim';
import { SPACE_WORLDS } from './worlds';

const Game = memo(function SpaceGame({ look, width, height, level, labels, onScore, onFinish }: LevelGameProps) {
  // The world is always 720 units tall; wider screens see more space to the sides.
  const u = height / H;
  const W = width / u;
  const [sim] = useState(() => new SpaceSim(level, W, 1 / u));
  const theme = sim.theme;
  const [hero, setHero] = useState<SkImage | null>(null);
  const finished = useRef(false);
  const lastScore = useRef(-1);
  const drag = useDrag(sim);

  useEffect(() => {
    warmUpSfx(['coin', 'land', 'hurt', 'power', 'shield', 'whoosh']);
    startMusic(theme.music.id, theme.music.song);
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
    drawSpace(ink, theme, W, sim.scroll, sim.time);
    drawBoss(ink, sim);
    drawEnemies(ink, sim);
    drawShots(ink, sim);
    drawShip(ink, sim, hero);
    drawFx(ink, sim.fx);
    c.restore();
    c.save();
    c.scale(u, u);
    drawOverlays(ink, sim.fx, W, H);
    drawHearts(ink, sim.hearts, MAX_HEARTS, sim.hurt > 1.2);
    if (sim.boss && sim.boss.mode !== 'dead') drawBossBar(ink, W, sim.boss);
    else drawProgress(ink, W, sim.progress);
    drawStarCount(ink, W, sim.stars, sim.script.starsTotal);
    if (sim.combo >= 3) drawCorner(ink, W, `x${Math.min(4, 1 + Math.floor(sim.combo / 3))}`, '#FFE45C', 70, 26 + Math.sin(sim.time * 12) * 2);
    drawTitle(ink, W, labels.title, sim.time);
    if (sim.hint) {
      const text = labels.hints[sim.hint.part];
      if (text) drawHint(ink, W, text, sim.hint.life);
    }
    c.restore();
  };

  useKeys((k, down) => {
    if (k !== 'space') sim.setKey(k, down);
  });

  return (
    <View style={{ width, height, borderRadius: 20, overflow: 'hidden' }}>
      <GameView width={width} height={height} step={step} draw={draw} {...drag} />
      <HeroSnapshot look={look} onImage={setHero} />
    </View>
  );
});

/** A world's sky as a still picture, for the level menu. */
function Cover({ world, width, height }: CoverProps) {
  const picture = useMemo(() => {
    const ink = new Ink();
    const u = height / H;
    const W = width / u;
    const rec = Skia.PictureRecorder();
    const canvas = rec.beginRecording({ x: 0, y: 0, width, height });
    ink.begin(canvas);
    canvas.scale(u, u);
    const theme = SPACE_WORLDS[world];
    drawSpace(ink, theme, W, 380 + world * 520, 2);
    for (let i = 0; i < 4; i++) drawStar(ink, W * 0.38 + i * 52, 440 - Math.sin((i / 3) * Math.PI) * 50, i * 0.4, 16);
    const pic = rec.finishRecordingAsPicture();
    ink.dispose();
    rec.dispose();
    return pic;
  }, [world, width, height]);
  useEffect(() => () => picture.dispose(), [picture]);
  return <SkiaPictureView picture={picture} style={{ width, height }} pointerEvents="none" />;
}

const space: LevelGameModule = { Game, Cover };
export default space;
