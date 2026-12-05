import { useEffect } from 'react';

import { useLatest } from '@/components/useLatest';

/** Calls `step(dt)` every animation frame while `running` (dt in seconds, capped so a hiccup never teleports things). */
export function useFrame(step: (dt: number) => void, running: boolean) {
  const latest = useLatest(step);
  useEffect(() => {
    if (!running) return;
    let last = 0;
    let id = 0;
    const loop = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      latest.current(dt);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [running, latest]);
}
