import { useEffect, useMemo } from 'react';
import { PanResponder, Platform, type GestureResponderEvent } from 'react-native';

import { useLatest } from '@/components/useLatest';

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
