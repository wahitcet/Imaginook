import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { PanResponder, Platform, StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';

import { useLatest } from '@/components/useLatest';
import { fonts } from '@/theme';

type Part = { id: number; x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color?: string; emoji?: string; fall: number };
type Pop = { id: number; x: number; y: number; text: string; color: string; life: number };

/** Game juice: confetti bursts, emoji sparkles and floating "+5" texts, all plain numbers a game steps with its world. */
export class Fx {
  parts: Part[] = [];
  pops: Pop[] = [];
  private seq = 0;

  burst(x: number, y: number, color: string, n = 10, speed = 220) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const v = speed * (0.5 + Math.random() * 0.7);
      this.parts.push({
        id: this.seq++,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.3,
        life: 0,
        max: 0.45 + Math.random() * 0.3,
        size: 6 + Math.random() * 6,
        color,
        fall: 700,
      });
    }
  }

  sparkle(x: number, y: number, emoji = '✨', n = 5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 110;
      this.parts.push({
        id: this.seq++,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        life: 0,
        max: 0.6 + Math.random() * 0.4,
        size: 14 + Math.random() * 10,
        emoji,
        fall: 160,
      });
    }
  }

  text(x: number, y: number, text: string, color = '#FFFFFF') {
    this.pops.push({ id: this.seq++, x, y, text, color, life: 0 });
  }

  /** Moves everything by `dx, dy` (for games whose camera scrolls). */
  shift(dx: number, dy: number) {
    for (const p of this.parts) {
      p.x += dx;
      p.y += dy;
    }
    for (const p of this.pops) {
      p.x += dx;
      p.y += dy;
    }
  }

  step(dt: number) {
    for (const p of this.parts) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.fall * dt;
    }
    this.parts = this.parts.filter((p) => p.life < p.max);
    for (const p of this.pops) {
      p.life += dt;
      p.y -= 55 * dt;
    }
    this.pops = this.pops.filter((p) => p.life < 0.9);
  }
}

export function FxLayer({ fx }: { fx: Fx }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {fx.parts.map((p) => {
        const fade = 1 - p.life / p.max;
        if (p.emoji)
          return (
            <Text key={p.id} style={[s.emoji, { left: p.x - p.size / 2, top: p.y - p.size / 2, fontSize: p.size, opacity: fade }]}>
              {p.emoji}
            </Text>
          );
        return (
          <View
            key={p.id}
            style={[
              s.dot,
              {
                left: p.x - p.size / 2,
                top: p.y - p.size / 2,
                width: p.size,
                height: p.size,
                borderRadius: p.size / 2,
                backgroundColor: p.color,
                opacity: fade,
              },
            ]}
          />
        );
      })}
      {fx.pops.map((p) => (
        <Text
          key={p.id}
          style={[
            s.pop,
            {
              left: p.x - 60,
              top: p.y - 20,
              color: p.color,
              opacity: Math.min(1, 2.2 - p.life * 2.4),
              transform: [{ scale: 0.8 + Math.min(p.life * 4, 0.4) }],
            },
          ]}
        >
          {p.text}
        </Text>
      ))}
    </View>
  );
}

/** Arrow keys and space on the web, so the games can be played on a computer too. */
export function useKeys(onKey: (key: 'left' | 'right' | 'up' | 'down' | 'space', down: boolean) => void) {
  const latest = useLatest(onKey);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const names: Record<string, 'left' | 'right' | 'up' | 'down' | 'space'> = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
      ArrowDown: 'down',
      ' ': 'space',
    };
    const down = (e: KeyboardEvent) => {
      const k = names[e.key];
      if (!k) return;
      e.preventDefault();
      if (!e.repeat) latest.current(k, true);
    };
    const up = (e: KeyboardEvent) => {
      const k = names[e.key];
      if (k) latest.current(k, false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [latest]);
}

/** Something a finger can push around: drag offsets are relative to where the finger went down. */
export type Draggable = { grab(): void; drag(dx: number, dy: number): void; release(): void };

export function useDrag(target: Draggable) {
  return useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => target.grab(),
        onPanResponderMove: (_e, g) => target.drag(g.dx, g.dy),
        onPanResponderRelease: () => target.release(),
        onPanResponderTerminate: () => target.release(),
      }).panHandlers,
    [target],
  );
}

/**
 * Touch-down handlers for a game view. Pressable's onPressIn never fires on the web for a view that re-renders
 * every frame, so the games use the responder events directly (the same ones PanResponder uses).
 */
export function tapHandlers(onDown: (x: number, y: number) => void, onUp?: () => void) {
  return {
    onStartShouldSetResponder: () => true,
    onResponderGrant: (e: GestureResponderEvent) => onDown(e.nativeEvent.locationX, e.nativeEvent.locationY),
    onResponderRelease: () => onUp?.(),
    onResponderTerminate: () => onUp?.(),
  };
}

/** A button that reacts the moment a finger lands on it (games can't wait for the finger to lift). */
export function TapButton({
  onDown,
  style,
  pressedStyle,
  children,
}: {
  onDown: () => void;
  style: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [down, setDown] = useState(false);
  const handlers = tapHandlers(
    () => {
      setDown(true);
      onDown();
    },
    () => setDown(false),
  );
  return (
    <View accessibilityRole="button" style={[style, down && pressedStyle]} {...handlers}>
      <View pointerEvents="none">{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  dot: { position: 'absolute' },
  emoji: { position: 'absolute' },
  pop: {
    position: 'absolute',
    width: 120,
    textAlign: 'center',
    fontSize: 24,
    fontFamily: fonts.bold,
    textShadowColor: 'rgba(27,19,64,0.55)',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 2 },
  },
});
