import * as Speech from 'expo-speech';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';
import { useTourContext } from './TourProvider';
import { TOURS } from './tours';

type Rect = { x: number; y: number; width: number; height: number };
const PAD = 6;
const DIM = 'rgba(27,19,64,0.6)';

/** Draws the guide on top of the whole app: a dimmed screen with a glowing hole over the target, and the child's creature explaining. */
export function TourOverlay() {
  const { active, node, next, skip, speech } = useTourContext();
  const { t, friend, lang } = useAppStore();
  const { width: W, height: H } = useWindowDimensions();
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const [measured, setMeasured] = useState<{ id: string; rect: Rect | null } | null>(null);
  const [pulse] = useState(() => new Animated.Value(0));

  const step = active ? TOURS[active.id][active.step] : null;
  const total = active ? TOURS[active.id].length : 0;
  const text = step ? t(step.text, { name: friend?.name ?? '' }) : '';
  const rect = step?.target && measured?.id === step.target ? measured.rect : null;

  // Follow the target: it may scroll, animate in, or appear a moment later.
  useEffect(() => {
    if (!step?.target) return;
    const id = step.target;
    const show = (next: Rect | null) =>
      setMeasured((prev) => {
        const old = prev?.id === id ? prev.rect : undefined;
        const same =
          old === next ||
          (!!old && !!next && Math.abs(old.x - next.x) < 1 && Math.abs(old.y - next.y) < 1 && old.width === next.width && old.height === next.height);
        return same && prev ? prev : { id, rect: next };
      });
    const measure = () => {
      const target = node(id);
      const root = rootRef.current;
      if (!target || !root) {
        show(null);
        return;
      }
      root.measureInWindow((rx, ry) => {
        target.measureInWindow((x, y, width, height) => {
          const visible = width > 0 && height > 0 && x + width > 0 && y + height > 0 && x < W && y < H;
          show(visible ? { x: x - rx, y: y - ry, width, height } : null);
        });
      });
    };
    const first = setTimeout(measure, 0);
    const timer = setInterval(measure, 250);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [step?.target, node, W, H]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  // Read each step aloud, so children who don't read yet can follow too.
  useEffect(() => {
    if (!text || !speech) return;
    Speech.stop();
    Speech.speak(text, { language: lang === 'tr' ? 'tr-TR' : 'en-US', rate: 0.95, pitch: 1.1 });
    return () => {
      Speech.stop();
    };
  }, [text, speech, lang]);

  if (!active || !step) return null;

  const hole = rect ? { x: rect.x - PAD, y: rect.y - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 } : null;
  // A closing word with nothing to point at leaves the screen visible (e.g. to watch the game just made).
  const open = !hole && !step.target && active.step > 0;
  const holeStyle = hole ? { left: hole.x, top: hole.y, width: hole.width, height: hole.height } : null;
  // The child must do the step themselves only when the thing to tap is on screen.
  const waiting = !!step.waitFor && !!hole;
  const below = hole ? hole.y + hole.height / 2 < H * 0.5 : false;
  const bubbleW = Math.min(W - 24, 460);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const bob = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 10] });

  const bubble = (
    <View
      style={[
        s.bubble,
        { width: bubbleW, left: (W - bubbleW) / 2 },
        !hole
          ? open
            ? { bottom: 16 }
            : { top: H * 0.3 }
          : hole.height > H * 0.45
            ? { bottom: 16 }
            : below
              ? { top: Math.min(H - 220, hole.y + hole.height + 58) }
              : { bottom: Math.min(H - 220, H - hole.y + 58) },
      ]}
    >
      <View style={s.bubbleRow}>
        <CreatureView look={friend?.look ?? DEFAULT_LOOK} size={64} />
        <Text style={s.text}>{text}</Text>
      </View>
      <View style={s.actions}>
        <Pressable
          onPress={() => Speech.speak(text, { language: lang === 'tr' ? 'tr-TR' : 'en-US', rate: 0.95, pitch: 1.1 })}
          style={({ pressed }) => [s.icon, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('tour.listen')}
          hitSlop={6}
        >
          <Text style={s.iconText}>🔊</Text>
        </Pressable>
        <Pressable onPress={skip} style={({ pressed }) => [s.skip, pressed && s.pressed]} accessibilityRole="button" hitSlop={6}>
          <Text style={s.skipText}>{t('tour.skip')}</Text>
        </Pressable>
        <Text style={s.count}>
          {active.step + 1}/{total}
        </Text>
        <View style={s.flex} />
        {!waiting && (
          <Pressable onPress={next} style={({ pressed }) => [s.next, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.nextText}>{active.step + 1 === total ? `${t('tour.done')} 🎉` : `${t('tour.next')} ➜`}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <View ref={rootRef} style={StyleSheet.absoluteFill} pointerEvents="box-none" collapsable={false}>
      {hole ? (
        <>
          <View style={[s.dim, { left: 0, top: 0, width: W, height: Math.max(0, hole.y) }]} />
          <View style={[s.dim, { left: 0, top: hole.y + hole.height, width: W, bottom: 0 }]} />
          <View style={[s.dim, { left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.height }]} />
          <View style={[s.dim, { left: hole.x + hole.width, top: hole.y, right: 0, height: hole.height }]} />
          {/* Until the child is asked to tap it, the target itself is only shown, not pressed by accident. */}
          {!waiting && <View style={[s.blocker, holeStyle]} />}
          {/* Positions live on plain views: animated views keep their first position on the web. */}
          <View pointerEvents="none" style={[s.at, holeStyle]}>
            <Animated.View style={[s.glow, { transform: [{ scale }] }]} />
          </View>
          {waiting && (
            <View
              pointerEvents="none"
              style={[s.at, { left: hole.x + hole.width / 2 - 20, width: 40, height: 48 }, below ? { top: hole.y + hole.height + 2 } : { top: hole.y - 52 }]}
            >
              <Animated.Text style={[s.hand, { transform: [{ translateY: below ? bob : Animated.multiply(bob, -1) }, { rotate: below ? '0deg' : '180deg' }] }]}>
                👆
              </Animated.Text>
            </View>
          )}
        </>
      ) : open ? null : (
        <View style={[s.dim, StyleSheet.absoluteFill]} />
      )}
      {bubble}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  dim: { position: 'absolute', backgroundColor: DIM },
  blocker: { position: 'absolute' },
  at: { position: 'absolute' },
  glow: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 16, borderWidth: 4, borderColor: colors.sun },
  hand: { fontSize: 40 },
  bubble: { position: 'absolute', backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, gap: 8, ...shadow },
  bubbleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { flex: 1, fontSize: 18, lineHeight: 24, fontFamily: fonts.semibold, color: colors.ink },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1ECFF', alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 20 },
  skip: { paddingHorizontal: 10, paddingVertical: 8 },
  skipText: { fontSize: 15, fontFamily: fonts.bold, color: colors.inkSoft },
  count: { fontSize: 14, fontFamily: fonts.bold, color: colors.inkSoft },
  next: { backgroundColor: colors.primary, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 },
  nextText: { fontSize: 17, fontFamily: fonts.bold, color: '#FFFFFF' },
  pressed: { transform: [{ scale: 0.95 }] },
});
