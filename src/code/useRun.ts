import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

import { playNote, releaseNotePlayers } from '@/music/sounds';
import { ROWS } from '@/music/types';
import { Run, type Actor, type Oops, type Speed } from './runner';
import type { CodeEvent, Script, World } from './types';

export type StageHandle = Actor & { reset: () => void };

type Options = {
  world: World;
  scripts: Script[];
  speed: Speed;
  stopOnOops: boolean;
  defaultSay: string;
  /** Called after each event's scripts finish, with the run, so a lesson can check its goal. */
  onSettled?: (run: Run, event: CodeEvent) => void;
};

/** Runs code on a stage and keeps the screen in step: lit-up blocks, eaten apples, watered flowers. */
export function useRun(stage: RefObject<StageHandle | null>, options: Options) {
  const runRef = useRef<Run | null>(null);
  const opts = useRef(options);
  useEffect(() => {
    opts.current = options;
  });
  const [items, setItems] = useState(options.world.items);
  const [watered, setWatered] = useState<string[]>([]);
  const [running, setRunning] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState(false);
  const [oops, setOops] = useState<Oops | null>(null);
  // Per-script lit block, so two scripts running together each light their own.
  const lit = useRef(new Map<string, string>());

  useEffect(() => releaseNotePlayers, []);

  const makeRun = useCallback(() => {
    const o = opts.current;
    const actor = stage.current;
    if (!actor) return null;
    const run = new Run(
      o.world,
      o.scripts,
      {
        actor,
        onBlock: (scriptId, blockId) => {
          if (blockId) lit.current.set(scriptId, blockId);
          else lit.current.delete(scriptId);
          setRunning(new Set(lit.current.values()));
        },
        onItems: (nextItems, nextWatered) => {
          setItems(nextItems);
          setWatered(nextWatered);
        },
        playNote: (instrument, pitch) => playNote(instrument, ROWS - 1 - pitch),
        defaultSay: o.defaultSay,
        stopOnOops: o.stopOnOops,
      },
      o.speed,
    );
    return run;
  }, [stage]);

  const reset = useCallback(() => {
    runRef.current?.stop();
    runRef.current = null;
    lit.current.clear();
    setRunning(new Set());
    setActive(false);
    setOops(null);
    setItems(opts.current.world.items);
    setWatered([]);
    stage.current?.reset();
  }, [stage]);

  const fire = useCallback(async (run: Run, event: CodeEvent) => {
    await run.fire(event);
    if (run !== runRef.current || run.stopped) return;
    if (run.oops) setOops(run.oops);
    opts.current.onSettled?.(run, event);
    if (!run.busy && event === 'start' && !opts.current.scripts.some((s) => s.event === 'tap' && s.blocks.length > 0)) setActive(false);
  }, []);

  /** The green flag: start over from the beginning. */
  const start = useCallback(() => {
    reset();
    const run = makeRun();
    if (!run) return;
    runRef.current = run;
    setActive(true);
    void fire(run, 'start');
  }, [reset, makeRun, fire]);

  /** Tapping the creature: runs its "when tapped" scripts (starting a run if none is going). */
  const tap = useCallback(() => {
    let run = runRef.current;
    if (!run) {
      run = makeRun();
      if (!run) return;
      runRef.current = run;
      setActive(true);
    }
    if (run.oops) return;
    void fire(run, 'tap');
  }, [makeRun, fire]);

  useEffect(() => () => runRef.current?.stop(), []);

  return { items, watered, running, active, oops, start, tap, reset };
}
