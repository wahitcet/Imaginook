import { memo, useEffect, useMemo, useState } from 'react';
import { Image, PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, Mask, Path, Rect } from 'react-native-svg';

import { FingerTracker, frameThrottle } from '@/components/fingerTracker';
import { CREATURE_ASPECT, CreatureView } from '@/creatures/CreatureView';
import { fonts } from '@/theme';
import { boundsOf, moveStroke, neatShape, pathPoints, strokeAt } from './geometry';
import { SceneArt } from './scenes';
import { ShapeView } from './shapes';
import { CANVAS_H, CANVAS_W, pointsToPath, type Point, type Sticker, type Stroke, type StoryPage } from './types';

/** Sticker sizes in canvas units at scale 1. */
const CREATURE_STICKER_W = 110;
const EMOJI_STICKER_SIZE = 40;
const PHOTO_STICKER_AREA = 100;
const BUBBLE_W = 110;
const BUBBLE_H = 70;
const SHAPE_SIZE = 50;

export const MIN_STICKER_SCALE = 0.3;
export const MAX_STICKER_SCALE = 4;
export const clampScale = (scale: number) => Math.max(MIN_STICKER_SCALE, Math.min(MAX_STICKER_SCALE, scale));

export type DrawTool = 'pen' | 'eraser' | 'fill' | 'select';
/** `neat` turns wobbly circles, squares, triangles and lines into tidy ones. */
export type Brush = { color: string; width: number; tool: DrawTool; neat: boolean };

type Props = {
  page: StoryPage;
  width: number;
  mode?: 'view' | 'draw' | 'sticker';
  brush?: Brush;
  onStroke?: (stroke: Stroke) => void;
  selectedSticker?: string | null;
  onSelectSticker?: (id: string | null) => void;
  onMoveSticker?: (id: string, x: number, y: number) => void;
  onResizeSticker?: (id: string, scale: number) => void;
  /** Paint bucket tap, in page units. */
  onFill?: (point: Point) => void;
  selectedStroke?: number | null;
  onSelectStroke?: (index: number | null) => void;
  onMoveStroke?: (index: number, dx: number, dy: number) => void;
};

const hasPicture = (page: StoryPage) => !!page.photo || !!page.scene;

function StrokePath({ stroke, color }: { stroke: Stroke; color: string }) {
  if (stroke.fill) return <Path d={stroke.d} fill={color} stroke="none" />;
  return <Path d={stroke.d} stroke={color} strokeWidth={stroke.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
}

/**
 * On a plain page the eraser paints in the page color. Over a photo or scene that would leave colored
 * lines, so there each eraser stroke instead cuts away everything drawn before it, using a mask.
 */
const StrokeLayer = memo(function StrokeLayer({ strokes, bg, picture, maskId }: { strokes: Stroke[]; bg: string; picture: boolean; maskId: string }) {
  if (!picture) {
    return (
      <>
        {strokes.map((s, i) => (
          <StrokePath key={i} stroke={s} color={s.erase ? bg : s.color} />
        ))}
      </>
    );
  }

  const masks: React.JSX.Element[] = [];
  let layer: React.JSX.Element[] = [];
  strokes.forEach((s, i) => {
    if (!s.erase) {
      layer.push(<StrokePath key={i} stroke={s} color={s.color} />);
      return;
    }
    const id = `${maskId}-${i}`;
    masks.push(
      <Mask key={id} id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={CANVAS_W} height={CANVAS_H}>
        <Rect x={0} y={0} width={CANVAS_W} height={CANVAS_H} fill="#FFFFFF" />
        <StrokePath stroke={s} color="#000000" />
      </Mask>,
    );
    layer = [
      <G key={id} mask={`url(#${id})`}>
        {layer}
      </G>,
    ];
  });
  return (
    <>
      <Defs>{masks}</Defs>
      {layer}
    </>
  );
});

type Touch = { pageX: number; pageY: number };

/** A resize gesture in progress. Changed in place during the gesture, so it never causes a re-render. */
class ResizeGesture {
  startScale = 1;
  /** Finger distance when two fingers first touched, or null while it is not a pinch. */
  d0: number | null = null;
  scale: number | null = null;
  begin(startScale: number) {
    this.startScale = startScale;
    this.d0 = null;
    this.scale = null;
  }
  pinchTo(distance: number): number {
    if (this.d0 === null) this.d0 = distance;
    this.scale = clampScale((this.startScale * distance) / Math.max(1, this.d0));
    return this.scale;
  }
  scaleBy(factor: number): number {
    this.scale = clampScale(this.startScale * factor);
    return this.scale;
  }
}
const touchDistance = (touches: readonly Touch[]) =>
  Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);

export function PageCanvas({
  page,
  width,
  mode = 'view',
  brush,
  onStroke,
  selectedSticker,
  onSelectSticker,
  onMoveSticker,
  onResizeSticker,
  onFill,
  selectedStroke = null,
  onSelectStroke,
  onMoveStroke,
}: Props) {
  const height = (width * CANVAS_H) / CANVAS_W;
  const k = width / CANVAS_W; // screen pixels per canvas unit
  const picture = hasPicture(page);
  const [current, setCurrent] = useState<string | null>(null);
  // The stroke being drawn; mutated during the gesture without re-creating the responder.
  const [live] = useState(() => ({ points: [] as Point[], finger: new FingerTracker() }));
  // The line under the finger is redrawn once per frame, not for every touch event.
  const [redraw] = useState(() => frameThrottle(() => setCurrent(live.points.length > 0 ? pointsToPath(live.points) : null)));
  useEffect(() => redraw.cancel, [redraw]);
  // A sticker's size while it is being pinched or dragged by its handle, before it is saved.
  const [liveScale, setLiveScale] = useState<{ id: string; scale: number } | null>(null);
  // How far the chosen line has been dragged so far, in page units.
  const [strokeDrag, setStrokeDrag] = useState<{ dx: number; dy: number } | null>(null);

  const drawResponder = useMemo(() => {
    const toCanvas = (p: { x: number; y: number }): Point => ({
      x: Math.max(0, Math.min(CANVAS_W, p.x / k)),
      y: Math.max(0, Math.min(CANVAS_H, p.y / k)),
    });
    const tool = brush?.tool ?? 'pen';
    const finish = () => {
      if (live.points.length > 0 && brush && (tool === 'pen' || tool === 'eraser')) {
        const neat = tool === 'pen' && brush.neat ? neatShape(live.points) : null;
        onStroke?.({ d: neat ?? pointsToPath(live.points), color: brush.color, width: brush.width, erase: tool === 'eraser' || undefined });
      }
      live.points.splice(0);
      live.finger.end();
      redraw.cancel();
      setCurrent(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const p = toCanvas(live.finger.start(e, width));
        live.points.splice(0, live.points.length, p);
        if (tool === 'select') {
          // Fingers are wide: be generous about what counts as touching a line.
          onSelectStroke?.(strokeAt(page.strokes, p, 6 + 10 / k));
          setStrokeDrag(null);
        } else if (tool !== 'fill') {
          redraw.flush();
        }
      },
      onPanResponderMove: (e) => {
        const at = live.finger.move(e);
        if (!at) return; // another finger or a resting palm
        if (tool === 'select') {
          // Measured from where the finger started, so it stays right even if the page re-renders mid-drag.
          const p = toCanvas(at);
          const start = live.points[0];
          if (start) live.points.splice(1, 1, p);
          if (start) setStrokeDrag({ dx: p.x - start.x, dy: p.y - start.y });
          return;
        }
        if (tool === 'fill') return;
        live.points.push(toCanvas(at));
        redraw.schedule();
      },
      onPanResponderRelease: () => {
        const [start, end] = live.points;
        if (tool === 'fill' && start) onFill?.(start);
        if (tool === 'select' && start) {
          const index = strokeAt(page.strokes, start, 6 + 10 / k);
          if (index !== null && end && Math.abs(end.x - start.x) + Math.abs(end.y - start.y) > 2) onMoveStroke?.(index, end.x - start.x, end.y - start.y);
          setStrokeDrag(null);
        }
        finish();
      },
      onPanResponderTerminate: () => {
        setStrokeDrag(null);
        finish();
      },
    });
  }, [k, width, brush, onStroke, live, redraw, page.strokes, onFill, onSelectStroke, onMoveStroke]);

  // Two fingers anywhere on the page resize the chosen sticker; a tap on empty page lets it go.
  const selected = page.stickers.find((st) => st.id === selectedSticker);
  const [pinch] = useState(() => new ResizeGesture());
  const backgroundResponder = useMemo(() => {
    const end = () => {
      if (pinch.d0 !== null && selected && pinch.scale !== null) onResizeSticker?.(selected.id, pinch.scale);
      setLiveScale(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => pinch.begin(selected?.scale ?? 1),
      onPanResponderMove: (e) => {
        const touches = e.nativeEvent.touches;
        if (!selected || touches.length < 2) return;
        const scale = pinch.pinchTo(touchDistance(touches));
        setLiveScale({ id: selected.id, scale });
      },
      onPanResponderRelease: (_e, g) => {
        const wasPinch = pinch.d0 !== null;
        end();
        if (!wasPinch && Math.abs(g.dx) + Math.abs(g.dy) < 6) onSelectSticker?.(null);
      },
      onPanResponderTerminate: end,
    });
  }, [selected, onResizeSticker, onSelectSticker, pinch]);

  const erasing = brush?.tool === 'eraser';
  const eraserPreview = current && erasing && picture;
  let strokes = eraserPreview ? [...page.strokes, { d: current, color: '#000', width: brush.width, erase: true }] : page.strokes;
  // The chosen line (and its paint) follows the finger while it is dragged.
  const chosen = mode === 'draw' && brush?.tool === 'select' && selectedStroke !== null ? page.strokes[selectedStroke] : undefined;
  if (chosen && strokeDrag) {
    strokes = strokes.map((st, i) => (i === selectedStroke || (chosen.id && st.of === chosen.id) ? moveStroke(st, strokeDrag.dx, strokeDrag.dy) : st));
  }
  const chosenBox = chosen ? boundsOf(pathPoints(strokes[selectedStroke as number].d)) : null;

  return (
    <View style={[s.canvas, { width, height, backgroundColor: page.bg }]}>
      {page.photo && <Image source={{ uri: page.photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
      <Svg width={width} height={height} viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`} pointerEvents="none">
        {!page.photo && page.scene && <SceneArt scene={page.scene} />}
        <StrokeLayer strokes={strokes} bg={page.bg} picture={picture} maskId={`erase-${page.id}`} />
        {chosenBox && (
          <Rect
            x={chosenBox.x - 6}
            y={chosenBox.y - 6}
            width={chosenBox.w + 12}
            height={chosenBox.h + 12}
            rx={6}
            fill="rgba(123,92,255,0.08)"
            stroke="#7B5CFF"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        )}
        {current && brush && !eraserPreview && (
          <Path
            d={current}
            stroke={erasing ? page.bg : brush.color}
            strokeWidth={brush.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )}
      </Svg>

      <View style={StyleSheet.absoluteFill} pointerEvents={mode === 'sticker' ? 'box-none' : 'none'}>
        {mode === 'sticker' && <View style={StyleSheet.absoluteFill} {...backgroundResponder.panHandlers} />}
        {page.stickers.map((sticker) => (
          <StickerView
            key={sticker.id}
            sticker={sticker}
            previewScale={liveScale?.id === sticker.id ? liveScale.scale : null}
            k={k}
            movable={mode === 'sticker'}
            selected={selectedSticker === sticker.id}
            onSelect={() => onSelectSticker?.(sticker.id)}
            onMove={(x, y) => onMoveSticker?.(sticker.id, x, y)}
            onResize={(scale) => onResizeSticker?.(sticker.id, scale)}
          />
        ))}
      </View>

      {mode === 'draw' && <View style={StyleSheet.absoluteFill} {...drawResponder.panHandlers} />}
    </View>
  );
}

function stickerSize(sticker: Sticker, k: number): { w: number; h: number } {
  const f = sticker.scale * k;
  switch (sticker.kind) {
    case 'creature':
      return { w: CREATURE_STICKER_W * f, h: CREATURE_STICKER_W * CREATURE_ASPECT * f };
    case 'emoji':
      return { w: EMOJI_STICKER_SIZE * 1.3 * f, h: EMOJI_STICKER_SIZE * 1.3 * f };
    case 'photo': {
      // Every photo covers about the same area, whatever its shape.
      const root = Math.sqrt(sticker.aspect);
      return { w: PHOTO_STICKER_AREA * root * f, h: (PHOTO_STICKER_AREA / root) * f };
    }
    case 'bubble':
      return { w: BUBBLE_W * f, h: BUBBLE_H * f };
    case 'shape':
      return { w: SHAPE_SIZE * f, h: SHAPE_SIZE * f };
  }
}

function StickerContentView({ sticker, w, h, k }: { sticker: Sticker; w: number; h: number; k: number }) {
  switch (sticker.kind) {
    case 'creature':
      return <CreatureView look={sticker.look} size={w} />;
    case 'emoji':
      return <Text style={{ fontSize: EMOJI_STICKER_SIZE * sticker.scale * k, lineHeight: h }}>{sticker.emoji}</Text>;
    case 'photo':
      return <Image source={{ uri: sticker.uri }} style={[s.photo, { width: w, height: h, borderRadius: 6 * sticker.scale * k }]} />;
    case 'shape':
      return <ShapeView shape={sticker.shape} color={sticker.color} size={w} />;
    case 'bubble':
      return <Bubble text={sticker.text} flip={!!sticker.flip} w={w} h={h} f={sticker.scale * k} />;
  }
}

export function Bubble({ text, flip, w, h, f }: { text: string; flip: boolean; w: number; h: number; f: number }) {
  const body = h * (55 / BUBBLE_H);
  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h} viewBox={`0 0 ${BUBBLE_W} ${BUBBLE_H}`} style={StyleSheet.absoluteFill}>
        <G transform={flip ? `translate(${BUBBLE_W} 0) scale(-1 1)` : undefined}>
          <Path
            d="M16 2 H94 Q108 2 108 16 V39 Q108 53 94 53 H42 L20 68 L26 53 H16 Q2 53 2 39 V16 Q2 2 16 2 Z"
            fill="#FFFFFF"
            stroke="#2B2D42"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
        </G>
      </Svg>
      <View style={[s.bubbleTextBox, { height: body, paddingHorizontal: 8 * f }]}>
        <Text
          style={[s.bubbleText, { fontSize: 13 * f, lineHeight: 16 * f }, text.length === 0 && s.bubbleEmpty]}
          numberOfLines={3}
          adjustsFontSizeToFit
        >
          {text.length > 0 ? text : '...'}
        </Text>
      </View>
    </View>
  );
}

const HANDLE = 30;

function StickerView({
  sticker,
  previewScale,
  k,
  movable,
  selected,
  onSelect,
  onMove,
  onResize,
}: {
  sticker: Sticker;
  /** The size while the page underneath is being pinched. */
  previewScale: number | null;
  k: number;
  movable: boolean;
  selected: boolean;
  onSelect: () => void;
  onMove: (x: number, y: number) => void;
  onResize: (scale: number) => void;
}) {
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  // The size during this sticker's own pinch or handle drag. Kept here, not in the page, so the page does not
  // re-render mid-gesture (that would re-create the gesture handlers and lose the finger's progress).
  const [liveScale, setLiveScale] = useState<number | null>(null);
  const [gesture] = useState(() => new ResizeGesture());
  const base = stickerSize(sticker, k);
  const scale = liveScale ?? previewScale ?? sticker.scale;
  const { w, h } = stickerSize({ ...sticker, scale }, k);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          onSelect();
          gesture.begin(sticker.scale);
          setDrag({ dx: 0, dy: 0 });
        },
        onPanResponderMove: (e, g) => {
          const touches = e.nativeEvent.touches;
          if (touches.length >= 2) {
            // Two fingers: resize instead of moving.
            setLiveScale(gesture.pinchTo(touchDistance(touches)));
            setDrag(null);
            return;
          }
          if (gesture.d0 === null) setDrag({ dx: g.dx, dy: g.dy });
        },
        onPanResponderRelease: (_e, g) => {
          setDrag(null);
          setLiveScale(null);
          if (gesture.d0 !== null) {
            if (gesture.scale !== null) onResize(gesture.scale);
          } else if (Math.abs(g.dx) + Math.abs(g.dy) > 2) {
            onMove(Math.max(0, Math.min(CANVAS_W, sticker.x + g.dx / k)), Math.max(0, Math.min(CANVAS_H, sticker.y + g.dy / k)));
          }
        },
        onPanResponderTerminate: () => {
          setDrag(null);
          setLiveScale(null);
        },
      }),
    [k, onMove, onSelect, onResize, sticker.x, sticker.y, sticker.scale, gesture],
  );

  // The ↘ handle: dragging it away from the middle makes the sticker bigger, towards it smaller.
  const handleResponder = useMemo(() => {
    const r0 = Math.hypot(base.w / 2, base.h / 2);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => gesture.begin(sticker.scale),
      onPanResponderMove: (_e, g) => {
        const r = Math.hypot(base.w / 2 + g.dx, base.h / 2 + g.dy);
        setLiveScale(gesture.scaleBy(r / Math.max(1, r0)));
      },
      onPanResponderRelease: () => {
        setLiveScale(null);
        if (gesture.scale !== null) onResize(gesture.scale);
      },
      onPanResponderTerminate: () => setLiveScale(null),
    });
  }, [base.w, base.h, sticker.scale, onResize, gesture]);

  const left = sticker.x * k - w / 2 + (drag?.dx ?? 0);
  const top = sticker.y * k - h / 2 + (drag?.dy ?? 0);
  // Keep the handle on the page, even when the sticker reaches past its edge.
  const handleLeft = Math.min(w, CANVAS_W * k - left) - HANDLE / 2 - (left + w > CANVAS_W * k ? HANDLE / 2 : 0);
  const handleTop = Math.min(h, CANVAS_H * k - top) - HANDLE / 2 - (top + h > CANVAS_H * k ? HANDLE / 2 : 0);
  const active = selected && movable;

  return (
    <View
      style={[s.sticker, { left, top, width: w, height: h }, active && s.stickerSelected]}
      pointerEvents={movable ? 'auto' : 'none'}
      {...(movable ? responder.panHandlers : {})}
    >
      <StickerContentView sticker={scale === sticker.scale ? sticker : { ...sticker, scale }} w={w} h={h} k={k} />
      {active && (
        <View style={[s.handle, { left: handleLeft, top: handleTop }]} {...handleResponder.panHandlers} accessibilityLabel="resize">
          <Text style={s.handleText}>↘</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  // No border here: it would shift touch positions against the drawing. Screens add a frame around it.
  canvas: { borderRadius: 18, overflow: 'hidden' },
  sticker: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  stickerSelected: { borderWidth: 2, borderColor: '#7B5CFF', borderStyle: 'dashed', borderRadius: 12 },
  photo: { borderWidth: 2, borderColor: '#FFFFFF' },
  bubbleTextBox: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontFamily: fonts.bold, color: '#2B2D42', textAlign: 'center' },
  bubbleEmpty: { color: '#9A9CB0' },
  handle: {
    position: 'absolute',
    width: HANDLE,
    height: HANDLE,
    borderRadius: HANDLE / 2,
    backgroundColor: '#7B5CFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', lineHeight: 18 },
});
