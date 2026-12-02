import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, shadow, fonts } from '@/theme';

export function Screen({ children, title, right }: { children: ReactNode; title?: string; right?: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {title !== undefined && (
        <View style={styles.header}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.headerRight}>{right}</View>
        </View>
      )}
      {children}
    </SafeAreaView>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  color?: string;
  textColor?: string;
  emoji?: string;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function BigButton({ label, onPress, color = colors.primary, textColor = '#FFFFFF', emoji, small, style }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: color },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.buttonText, small && styles.buttonTextSmall, { color: textColor }]}>
        {emoji ? `${emoji}  ` : ''}
        {label}
      </Text>
    </Pressable>
  );
}

/** Gently floats its child up and down, so creatures feel alive. */
export function Bobbing({ children, distance = 8 }: { children: ReactNode; distance?: number }) {
  const [value] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);

  const translateY = value.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] });
  return <Animated.View style={{ transform: [{ translateY }] }}>{children}</Animated.View>;
}

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  backText: {
    fontSize: 26,
    fontFamily: fonts.bold,
    color: colors.ink,
    marginTop: -2,
  },
  headerTitle: {
    flex: 1,
    fontSize: 24,
    fontFamily: fonts.bold,
    color: colors.ink,
  },
  headerRight: {
    minWidth: 48,
    alignItems: 'flex-end',
  },
  button: {
    minHeight: 60,
    paddingHorizontal: 24,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 5,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  buttonSmall: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderBottomWidth: 4,
  },
  buttonText: {
    fontSize: 20,
    fontFamily: fonts.bold,
  },
  buttonTextSmall: {
    fontSize: 16,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.9,
  },
});
