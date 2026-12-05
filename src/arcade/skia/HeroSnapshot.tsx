import type { SkImage } from '@shopify/react-native-skia';
import { useEffect, useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLatest } from '@/components/useLatest';
import { CreatureView } from '@/creatures/CreatureView';
import type { CreatureLook } from '@/creatures/types';
import { snapshotView } from './snapshot';

export const SNAP_SIZE = 220;

/**
 * Draws the child's creature once, off screen, and hands a Skia image of it to the game. The game can
 * then squash, stretch, spin and light it every frame for free.
 */
export function HeroSnapshot({ look, onImage }: { look: CreatureLook; onImage: (image: SkImage) => void }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const done = useLatest(onImage);
  useEffect(() => {
    let alive = true;
    let tries = 0;
    const attempt = () => {
      // The svg needs a moment to lay out and paint before it can be photographed.
      setTimeout(() => {
        snapshotView(ref)
          .then((img) => {
            if (!alive) return;
            if (img) done.current(img);
            else if (++tries < 5) attempt();
          })
          .catch(() => {
            if (alive && ++tries < 5) attempt();
          });
      }, 120);
    };
    attempt();
    return () => {
      alive = false;
    };
  }, [look, done]);

  return (
    <View pointerEvents="none" style={s.away}>
      <View ref={ref} collapsable={false} style={s.box}>
        <CreatureView look={look} size={SNAP_SIZE} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // Off screen but still drawn (a hidden or zero-opacity view would photograph as blank).
  away: { position: 'absolute', left: -3000, top: 0 },
  box: { backgroundColor: 'transparent' },
});
