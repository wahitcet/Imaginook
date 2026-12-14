import { useMemo, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

const RADIUS = 56;

/**
 * A floating joystick: put a finger down anywhere on the layer and drag. It reports the direction as
 * x (right) and z (down the screen = toward the camera), each -1..1, through `onStick`. Nothing shows until a finger is down.
 */
export function Joystick({ onStick, onFirstMove }: { onStick: (x: number, z: number) => void; onFirstMove?: () => void }) {
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [knob] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const responder = useMemo(() => {
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        setOrigin({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY });
        knob.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_, g) => {
        const d = Math.hypot(g.dx, g.dy);
        const k = d > RADIUS ? RADIUS / d : 1;
        knob.setValue({ x: g.dx * k, y: g.dy * k });
        onStick((g.dx * k) / RADIUS, (g.dy * k) / RADIUS);
        // Cheap to repeat: the screen only reacts to the first one.
        if (d > 12) onFirstMove?.();
      },
      onPanResponderRelease: () => {
        onStick(0, 0);
        setOrigin(null);
      },
      onPanResponderTerminate: () => {
        onStick(0, 0);
        setOrigin(null);
      },
    });
  }, [knob, onStick, onFirstMove]);

  return (
    <View style={StyleSheet.absoluteFill} {...responder.panHandlers}>
      {origin && (
        <View pointerEvents="none" style={[s.base, { left: origin.x - RADIUS, top: origin.y - RADIUS }]}>
          <Animated.View style={[s.knob, { transform: knob.getTranslateTransform() }]} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  base: {
    position: 'absolute',
    width: RADIUS * 2,
    height: RADIUS * 2,
    borderRadius: RADIUS,
    backgroundColor: 'rgba(255,255,255,0.28)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  knob: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.95)', borderWidth: 3, borderColor: '#7B5CFF' },
});
