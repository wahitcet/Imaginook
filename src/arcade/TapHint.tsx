import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

/** A hand that taps the screen a few times over the first seconds of a child's first game: shows how to play without words. */
export function TapHint({ duration = 3200 }: { duration?: number }) {
  const [tap] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(tap, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(tap, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay(120),
      ]),
    );
    loop.start();
    Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(duration - 600),
      Animated.timing(fade, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
    return () => loop.stop();
  }, [tap, fade, duration]);

  const handY = tap.interpolate({ inputRange: [0, 1], outputRange: [0, 18] });
  const handScale = tap.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] });
  const ringScale = tap.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.4] });
  const ringOpacity = tap.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.8, 0] });

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.center, { opacity: fade }]}>
      <View style={s.spot}>
        <Animated.View style={[s.ring, { opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
        <Animated.Text style={[s.hand, { transform: [{ translateY: handY }, { scale: handScale }] }]}>👆</Animated.Text>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  spot: { width: 160, height: 160, alignItems: 'center', justifyContent: 'center', marginTop: 120 },
  ring: { position: 'absolute', top: 0, width: 110, height: 110, borderRadius: 55, borderWidth: 6, borderColor: '#FFFFFF' },
  hand: { fontSize: 76, marginTop: 70, textShadowColor: 'rgba(27,19,64,0.45)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 3 } },
});
