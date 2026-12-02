import { memo, useMemo, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { CREATURE_ASPECT, CreatureView } from '@/creatures/CreatureView';
import { CANVAS_H, CANVAS_W, pointsToPath, type Point, type Sticker, type Stroke, type StoryPage } from './types';

/** Sticker sizes in canvas units at scale 1. */
const CREATURE_STICKER_W = 110;
const EMOJI_STICKER_SIZE = 40;

export type Brush = { color: string; width: number; erase: boolean };

type Props = {
  page: StoryPage;
  width: number;
  mode?: 'view' | 'draw' | 'sticker';
  brush?: Brush;
  onStroke?: (stroke: Stroke) => void;
  selectedSticker?: string | null;
  onSelectSticker?: (id: string | null) => void;
  onMoveSticker?: (id: string, x: number, y: number) => void;
};

const StrokeLayer = memo(function StrokeLayer({ strokes, bg }: { strokes: Stroke[]; bg: string }) {
  return (
    <>
      {strokes.map((s, i) => (
        <Path
          key={i}
          d={s.d}
          stroke={s.erase ? bg : s.color}
          strokeWidth={s.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
    </>
  );
});

export function PageCanvas({ page, width, mode = 'view', brush, onStroke, selectedSticker, onSelectSticker, onMoveSticker }: Props) {
  const height = (width * CANVAS_H) / CANVAS_W;
  const k = width / CANVAS_W; // screen pixels per canvas unit
  const [current, setCurrent] = useState<string | null>(null);
  // The stroke being drawn; mutated during the gesture without re-creating the responder.
  const [live] = useState(() => ({ points: [] as Point[] }));

  const drawResponder = useMemo(() => {
    const toCanvas = (e: GestureResponderEvent): Point => ({
      x: Math.max(0, Math.min(CANVAS_W, e.nativeEvent.locationX / k)),
      y: Math.max(0, Math.min(CANVAS_H, e.nativeEvent.locationY / k)),
    });
    const finish = () => {
      if (live.points.length > 0 && brush) {
        onStroke?.({ d: pointsToPath(live.points), color: brush.color, width: brush.width, erase: brush.erase || undefined });
      }
      live.points.splice(0);
      setCurrent(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        live.points.splice(0, live.points.length, toCanvas(e));
        setCurrent(pointsToPath(live.points));
      },
      onPanResponderMove: (e) => {
        live.points.push(toCanvas(e));
        setCurrent(pointsToPath(live.points));
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    });
  }, [k, brush, onStroke, live]);

  return (
    <View style={[s.canvas, { width, height, backgroundColor: page.bg }]}>
      <Svg width={width} height={height} viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`} pointerEvents="none">
        <StrokeLayer strokes={page.strokes} bg={page.bg} />
        {current && brush && (
          <Path
            d={current}
            stroke={brush.erase ? page.bg : brush.color}
            strokeWidth={brush.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )}
      </Svg>

      <View style={StyleSheet.absoluteFill} pointerEvents={mode === 'sticker' ? 'box-none' : 'none'}>
        {mode === 'sticker' && (
          // Tapping empty canvas clears the selection.
          <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} onResponderRelease={() => onSelectSticker?.(null)} />
        )}
        {page.stickers.map((sticker) => (
          <StickerView
            key={sticker.id}
            sticker={sticker}
            k={k}
            movable={mode === 'sticker'}
            selected={selectedSticker === sticker.id}
            onSelect={() => onSelectSticker?.(sticker.id)}
            onMove={(x, y) => onMoveSticker?.(sticker.id, x, y)}
          />
        ))}
      </View>

      {mode === 'draw' && <View style={StyleSheet.absoluteFill} {...drawResponder.panHandlers} />}
    </View>
  );
}

function stickerSize(sticker: Sticker, k: number): { w: number; h: number } {
  if (sticker.kind === 'creature') {
    const w = CREATURE_STICKER_W * sticker.scale * k;
    return { w, h: w * CREATURE_ASPECT };
  }
  const size = EMOJI_STICKER_SIZE * sticker.scale * k;
  return { w: size * 1.3, h: size * 1.3 };
}

function StickerView({
  sticker,
  k,
  movable,
  selected,
  onSelect,
  onMove,
}: {
  sticker: Sticker;
  k: number;
  movable: boolean;
  selected: boolean;
  onSelect: () => void;
  onMove: (x: number, y: number) => void;
}) {
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const { w, h } = stickerSize(sticker, k);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          onSelect();
          setDrag({ dx: 0, dy: 0 });
        },
        onPanResponderMove: (_e, g) => setDrag({ dx: g.dx, dy: g.dy }),
        onPanResponderRelease: (_e, g) => {
          setDrag(null);
          if (Math.abs(g.dx) + Math.abs(g.dy) > 2) {
            onMove(
              Math.max(0, Math.min(CANVAS_W, sticker.x + g.dx / k)),
              Math.max(0, Math.min(CANVAS_H, sticker.y + g.dy / k)),
            );
          }
        },
        onPanResponderTerminate: () => setDrag(null),
      }),
    [k, onMove, onSelect, sticker.x, sticker.y],
  );

  const left = sticker.x * k - w / 2 + (drag?.dx ?? 0);
  const top = sticker.y * k - h / 2 + (drag?.dy ?? 0);

  return (
    <View
      style={[s.sticker, { left, top, width: w, height: h }, selected && movable && s.stickerSelected]}
      pointerEvents={movable ? 'auto' : 'none'}
      {...(movable ? responder.panHandlers : {})}
    >
      {sticker.kind === 'creature' ? (
        <CreatureView look={sticker.look} size={w} />
      ) : (
        <Text style={{ fontSize: EMOJI_STICKER_SIZE * sticker.scale * k, lineHeight: h }}>{sticker.emoji}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  // No border here: it would shift touch positions against the drawing. Screens add a frame around it.
  canvas: { borderRadius: 18, overflow: 'hidden' },
  sticker: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  stickerSelected: { borderWidth: 2, borderColor: '#7B5CFF', borderStyle: 'dashed', borderRadius: 12 },
});
