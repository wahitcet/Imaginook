import { memo, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Image, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg from 'react-native-svg';

import { useLatest } from '@/components/useLatest';

import { CREATURE_ASPECT, CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK, type Creature } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { PageCanvas } from '@/stories/PageCanvas';
import { SCENE_BASE, SceneArt } from '@/stories/scenes';
import type { Story } from '@/stories/types';
import { colors, fonts } from '@/theme';
import type { Game, RSprite } from './engine';
import { SPRITE_BASE, STAGE_H, STAGE_W, type Backdrop, type GameProject, type Key, type SpriteLook } from './types';
import { pageWithoutCharacters } from './storyLink';

/** How tall a look is for its width (creatures are taller than wide). */
export function lookAspect(look: SpriteLook): number {
  if (look.kind === 'creature') return CREATURE_ASPECT;
  if (look.kind === 'photo') return 1 / look.aspect;
  return 1;
}

export function SpriteImage({ look, width, creatures, color }: { look: SpriteLook; width: number; creatures: Creature[]; color?: string | null }) {
  if (look.kind === 'creature') {
    const base = look.look ?? creatures.find((c) => c.id === look.creatureId)?.look ?? DEFAULT_LOOK;
    return <CreatureView look={color ? { ...base, color, shine: null } : base} size={width} />;
  }
  if (look.kind === 'photo') return <Image source={{ uri: look.uri }} style={{ width, height: width / look.aspect, borderRadius: 8 }} />;
  return (
    <Text style={{ fontSize: width * 0.78, lineHeight: width, width, height: width, textAlign: 'center' }} allowFontScaling={false}>
      {look.emoji}
    </Text>
  );
}

export const BackdropView = memo(function BackdropView({ backdrop, width, stories }: { backdrop: Backdrop | undefined; width: number; stories: Story[] }) {
  const height = (width * STAGE_H) / STAGE_W;
  if (!backdrop) return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]} />;
  if (backdrop.kind === 'color') return <View style={[StyleSheet.absoluteFill, { backgroundColor: backdrop.color }]} />;
  if (backdrop.kind === 'scene')
    return (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: SCENE_BASE[backdrop.scene] }]}>
        <Svg width={width} height={height} viewBox="0 0 300 225">
          <SceneArt scene={backdrop.scene} />
        </Svg>
      </View>
    );
  const page = stories.find((s) => s.id === backdrop.storyId)?.pages.find((p) => p.id === backdrop.pageId);
  if (!page) return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }]} />;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <PageCanvas page={pageWithoutCharacters(page)} width={width} />
    </View>
  );
});

type StageProps = {
  project: GameProject;
  game: Game;
  sprites: RSprite[];
  vars: Record<string, number>;
  backdrop: number;
  banner: 'win' | 'lose' | null;
  width: number;
  editing: boolean;
  selectedId: string | null;
  creatures: Creature[];
  stories: Story[];
  t: (key: TranslationKey) => string;
  onSelectSprite?: (id: string) => void;
  onMoveSprite?: (id: string, x: number, y: number) => void;
};

export function GameStage({
  project,
  game,
  sprites,
  vars,
  backdrop,
  banner,
  width,
  editing,
  selectedId,
  creatures,
  stories,
  t,
  onSelectSprite,
  onMoveSprite,
}: StageProps) {
  const k = width / STAGE_W;
  const height = STAGE_H * k;
  const viewRef = useRef<ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const measure = () => viewRef.current?.measureInWindow((x, y) => (origin.current = { x, y }));

  const setFinger = (pageX: number, pageY: number) => {
    game.setFinger((pageX - origin.current.x) / k, (pageY - origin.current.y) / k);
  };

  return (
    <View
      ref={viewRef}
      collapsable={false}
      onLayout={measure}
      style={[s.stage, { width, height }]}
      onTouchStart={(e) => {
        measure();
        setFinger(e.nativeEvent.pageX, e.nativeEvent.pageY);
      }}
      onTouchMove={(e) => setFinger(e.nativeEvent.pageX, e.nativeEvent.pageY)}
      // With a mouse (web), the pointer counts as the finger even without pressing.
      onPointerMove={
        Platform.OS === 'web'
          ? (e) => {
              measure();
              setFinger(e.nativeEvent.pageX, e.nativeEvent.pageY);
            }
          : undefined
      }
      onTouchEnd={() => {
        // The finger stays where it last was, so "go to finger" still works right after a tap.
      }}
    >
      <BackdropView backdrop={project.backdrops[backdrop]} width={width} stories={stories} />
      {sprites.map((rs) => (
        <SpriteView
          key={rs.rid}
          rs={rs}
          k={k}
          creatures={creatures}
          editing={editing}
          selected={editing && selectedId === rs.def.id}
          onTap={() => (editing ? onSelectSprite?.(rs.def.id) : game.tap(rs))}
          onMoved={(x, y) => onMoveSprite?.(rs.def.id, x, y)}
        />
      ))}
      {project.variables.length > 0 && (
        <View style={s.hud} pointerEvents="none">
          {project.variables.map((v) => (
            <View key={v.id} style={s.hudPill}>
              <Text style={s.hudText}>
                {v.emoji} {v.name}: {vars[v.id] ?? 0}
              </Text>
            </View>
          ))}
        </View>
      )}
      {banner && (
        <View style={s.banner} pointerEvents="none">
          <Text style={s.bannerEmoji}>{banner === 'win' ? '🏆' : '💔'}</Text>
          <Text style={s.bannerText}>{t(banner === 'win' ? 'game.won' : 'game.lost')}</Text>
        </View>
      )}
    </View>
  );
}

type SpriteProps = {
  rs: RSprite;
  k: number;
  creatures: Creature[];
  editing: boolean;
  selected: boolean;
  onTap: () => void;
  onMoved: (x: number, y: number) => void;
};

function SpriteView({ rs, k, creatures, editing, selected, onTap, onMoved }: SpriteProps) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const listener = () => setTick((n) => n + 1);
    rs.lookListeners.add(listener);
    return () => {
      rs.lookListeners.delete(listener);
    };
  }, [rs]);

  const latest = useLatest({ editing, onTap, onMoved, k });
  // While building, sprites are dragged to where they start; while playing, a touch is a tap.
  const [responder] = useState(() => {
    let start = { x: 0, y: 0 };
    let moved = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !latest.current.editing,
      onPanResponderGrant: () => {
        start = { x: rs.x, y: rs.y };
        moved = false;
        if (!latest.current.editing) latest.current.onTap();
      },
      onPanResponderMove: (_e, g) => {
        if (!latest.current.editing) return;
        if (Math.abs(g.dx) + Math.abs(g.dy) > 4) moved = true;
        const kk = latest.current.k;
        rs.x = Math.max(0, Math.min(STAGE_W, start.x + g.dx / kk));
        rs.y = Math.max(0, Math.min(STAGE_H, start.y + g.dy / kk));
        rs.sync();
      },
      onPanResponderRelease: () => {
        if (!latest.current.editing) return;
        if (moved) latest.current.onMoved(Math.round(rs.x), Math.round(rs.y));
        else latest.current.onTap();
      },
    });
  });

  const w = SPRITE_BASE * k;
  const h = w * lookAspect(rs.def.look);
  const { av } = rs;
  const translateX = Animated.add(Animated.multiply(av.x, k), -w / 2);
  const translateY = Animated.add(Animated.add(Animated.multiply(av.y, k), -h / 2), Animated.multiply(av.hop, -k));
  const rotate = av.rot.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] });
  const bubbleY = Animated.add(Animated.add(Animated.multiply(av.y, k), Animated.multiply(av.scale, -h / 2)), Animated.multiply(av.hop, -k));

  return (
    <>
      <Animated.View
        {...responder.panHandlers}
        style={[
          s.sprite,
          { width: w, height: h, opacity: editing && !rs.visible ? 0.35 : av.opacity },
          selected && s.spriteSelected,
          { transform: [{ translateX }, { translateY }, { rotate }, { scale: av.scale }, { scaleX: av.flip }] },
        ]}
      >
        <SpriteImage look={rs.def.look} width={w} creatures={creatures} color={rs.color} />
      </Animated.View>
      {rs.say !== null && (
        <Animated.View
          pointerEvents="none"
          style={[s.bubbleAnchor, { transform: [{ translateX: Animated.add(Animated.multiply(av.x, k), -90) }, { translateY: bubbleY }] }]}
        >
          <View style={s.bubble}>
            <Text style={s.bubbleText}>{rs.say}</Text>
          </View>
        </Animated.View>
      )}
    </>
  );
}

/** On-screen arrows and the A button, for games played without a keyboard. */
export function GamePad({ game, size = 56 }: { game: Game; size?: number }) {
  const button = (key: Key, label: string, extra?: object) => (
    <Pressable
      key={key}
      onPressIn={() => game.keyDown(key)}
      onPressOut={() => game.keyUp(key)}
      style={({ pressed }) => [s.pad, { width: size, height: size, borderRadius: size / 3 }, extra, pressed && s.padDown]}
      accessibilityRole="button"
      accessibilityLabel={key}
    >
      <Text style={[s.padText, { fontSize: size * 0.45 }]}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={s.padRow}>
      <View style={s.cross}>
        <View style={s.crossRow}>{button('up', '▲')}</View>
        <View style={s.crossRow}>
          {button('left', '◀')}
          <View style={{ width: size, height: size }} />
          {button('right', '▶')}
        </View>
        <View style={s.crossRow}>{button('down', '▼')}</View>
      </View>
      {button('a', 'A', { width: size * 1.4, height: size * 1.4, borderRadius: size * 0.7, backgroundColor: colors.coral })}
    </View>
  );
}

const s = StyleSheet.create({
  stage: { overflow: 'hidden', borderRadius: 14, backgroundColor: '#FFFFFF', alignSelf: 'center' },
  sprite: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'flex-end' },
  spriteSelected: { borderWidth: 2, borderColor: colors.primary, borderStyle: 'dashed', borderRadius: 8 },
  bubbleAnchor: { position: 'absolute', left: 0, top: 0, width: 180, height: 0, alignItems: 'center' },
  bubble: {
    position: 'absolute',
    bottom: 2,
    maxWidth: 180,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.ink,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  bubbleText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  hud: { position: 'absolute', top: 6, left: 6, right: 6, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hudPill: { backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  hudText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  banner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(43,45,66,0.35)' },
  bannerEmoji: { fontSize: 64 },
  bannerText: { fontSize: 30, fontFamily: fonts.bold, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 6 },
  padRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  cross: { alignItems: 'center' },
  crossRow: { flexDirection: 'row' },
  pad: { backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', margin: 2, opacity: 0.85 },
  padDown: { opacity: 1, transform: [{ scale: 0.92 }] },
  padText: { color: '#FFFFFF', fontFamily: fonts.bold },
});
