import { Skia, SkiaPictureView, type SkImage } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { pauseMusic, playSfx, startMusic, warmUpSfx } from '../audio';
import { tapHandlers } from '../fx';
import type { CoverProps, LevelGameModule, LevelGameProps } from '../levels';
import { shakeOffset } from '../skia/fx';
import { GameView } from '../skia/GameView';
import { HeroSnapshot } from '../skia/HeroSnapshot';
import { Ink } from '../skia/ink';
import { BuilderSim } from './builder';
import { BUILDER_LEVELS, DINER_LEVELS, H, ITEMS, PER_WORLD, THEMES, type TycoonId } from './config';
import { DinerSim } from './diner';
import { drawBuilder, drawBuilderWorld, drawDiner, drawDinerWorld } from './scene';

const SFX = ['coin', 'tap', 'tick', 'power', 'spring', 'whoosh', 'hurt', 'star', 'land'] as const;

function makeGame(id: TycoonId) {
  return memo(function TycoonGame({ look, width, height, level, labels, onScore, onFinish }: LevelGameProps) {
    const u = height / H;
    const W = width / u;
    const [sim] = useState(() => (id === 'diner' ? new DinerSim(level, W) : new BuilderSim(id, level, W)));
    const [hero, setHero] = useState<SkImage | null>(null);
    const finished = useRef(false);
    const lastScore = useRef(-1);
    // The game moves on to the second world (night park, new restaurant) by itself; its music follows.
    const musicWorld = useRef(sim.world);

    useEffect(() => {
      warmUpSfx([...SFX]);
      startMusic(`tycoon-${id}-${sim.world}`, THEMES[id][sim.world].music);
      return () => pauseMusic();
    }, [sim]);

    const step = (dt: number) => {
      sim.step(dt);
      if (sim.world !== musicWorld.current && sim.state === 'run') {
        musicWorld.current = sim.world;
        startMusic(`tycoon-${id}-${sim.world}`, THEMES[id][sim.world].music);
      }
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
        onFinish({ cleared: sim.state === 'won', stars: sim.stars, score: sim.score });
      }
    };

    const draw = (ink: Ink) => {
      const { c } = ink;
      c.save();
      c.scale(u, u);
      const [sx, sy] = shakeOffset(sim.fx);
      c.translate(sx, sy);
      if (sim instanceof DinerSim) drawDiner(ink, sim, W, H, hero, labels);
      else drawBuilder(ink, sim, W, H, hero, labels, id as 'park' | 'water');
      c.restore();
    };

    return (
      <View style={{ width, height, borderRadius: 20, overflow: 'hidden' }}>
        <GameView width={width} height={height} step={step} draw={draw} accessibilityRole="button" {...tapHandlers((x, y) => sim.tap(x / u, y / u))} />
        <HeroSnapshot look={look} onImage={setHero} />
      </View>
    );
  });
}

/** A world's park (or restaurant) already busy, as a still picture for the menus. */
function makeCover(id: TycoonId) {
  return function TycoonCover({ world, width, height }: CoverProps) {
    const picture = useMemo(() => {
      const ink = new Ink();
      const u = height / H;
      const W = width / u;
      const rec = Skia.PictureRecorder();
      const canvas = rec.beginRecording({ x: 0, y: 0, width, height });
      ink.begin(canvas);
      canvas.scale(u, u);
      const level = world * PER_WORLD + 3;
      if (id === 'diner') {
        const sim = new DinerSim(Math.min(level, DINER_LEVELS.length - 1), W);
        sim.time = 1.3;
        sim.stations.forEach((s, i) => {
          s.price = null;
          s.ready = i % 2;
        });
        sim.tables.forEach((t, i) => (t.open = i < 4));
        sim.tables[1].dirty = true;
        sim.hero.carry = null;
        drawDinerWorld(ink, sim, THEMES.diner[world], W, H, null);
      } else {
        const sim = new BuilderSim(id, Math.min(level, BUILDER_LEVELS[id].length - 1), W);
        sim.time = 1.3;
        const layout = id === 'park' ? ['carousel', 'tree', 'wheel', 'candy', 'bumper', 'fountain', 'coaster', 'tree'] : ['slide', 'palm', 'wave', 'icecream', 'splash', 'sunbed', 'river', 'palm'];
        const cells = [0, 1, 2, 3, 5, 6, 9, 11];
        layout.forEach((itemId, k) => {
          const def = ITEMS[id].find((it) => it.id === itemId) ?? sim.items[0];
          const index = cells[k];
          if (index >= sim.grid.length) return;
          sim.grid[index] = { def, col: index % sim.level.cols, row: Math.floor(index / sim.level.cols), queue: [], riding: [], broken: false, spin: k, pop: 0 };
        });
        sim.selected = null;
        drawBuilderWorld(ink, sim, THEMES[id][world], W, H, null);
      }
      const pic = rec.finishRecordingAsPicture();
      ink.dispose();
      rec.dispose();
      return pic;
    }, [world, width, height]);
    useEffect(() => () => picture.dispose(), [picture]);
    return <SkiaPictureView picture={picture} style={{ width, height }} pointerEvents="none" />;
  };
}

export const modules: Record<TycoonId, LevelGameModule> = {
  park: { Game: makeGame('park'), Cover: makeCover('park') },
  water: { Game: makeGame('water'), Cover: makeCover('water') },
  diner: { Game: makeGame('diner'), Cover: makeCover('diner') },
};
