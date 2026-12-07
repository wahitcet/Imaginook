import { useEffect, useState, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';

import { skiaReady } from '@/arcade/skia/load';
import type { SceneProps } from './SkiaScene';

let loaded: ComponentType<SceneProps> | null = null;

/** The animated meadow behind the home screen. Skia loads first on the web, so until then a plain sky and ground stand in. */
export function HomeScene(props: SceneProps) {
  const [Scene, setScene] = useState<ComponentType<SceneProps> | null>(() => loaded);

  useEffect(() => {
    if (Scene) return;
    let alive = true;
    skiaReady()
      .then(() => import('./SkiaScene'))
      .then((m) => {
        loaded = m.default;
        if (alive) setScene(() => m.default);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [Scene]);

  return (
    <View style={[StyleSheet.absoluteFill, s.sky]}>
      <View style={[s.ground, { top: props.groundY }]} />
      {Scene && props.width > 0 && props.height > 0 && (
        <View style={StyleSheet.absoluteFill}>
          <Scene {...props} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  sky: { backgroundColor: '#8FD8FF' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#B9814F', borderTopWidth: 14, borderTopColor: '#6FD36A' },
});
