import { memo, useEffect, useMemo, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { FingerTracker, frameThrottle } from '@/components/fingerTracker';
import { pointsToPath, type Point } from '@/stories/types';
import {
  COLS,
  INSTRUMENT_COLOR,
  MUSIC_H,
  MUSIC_W,
  ROW_COLORS,
  ROWS,
  TEMPLATE_PATHS,
  cellAt,
  pathCells,
  type InstrumentId,
  type MusicStroke,
  type Song,
} from './types';

export const STROKE_WIDTH = 9;
const NOTE_STRIP = 18;

type Props = {
  song: Song;
  /** Full width, including the note strip on the left. */
  width: number;
  instrument: InstrumentId;
  erase: boolean;
  disabled?: boolean;
  onStroke: (stroke: MusicStroke) => void;
  onErase: (index: number) => void;
  /** Played for every new note cell the finger enters. */
  onNote: (instrument: InstrumentId, row: number) => void;
  /** Current column while the song plays, in 0..COLS. */
  playhead: Animated.Value;
  playing: boolean;
  activeCol: number | null;
};

const Lanes = memo(function Lanes() {
  const rowH = MUSIC_H / ROWS;
  const colW = MUSIC_W / COLS;
  return (
    <>
      {ROW_COLORS.map((c, row) => (
        <Rect key={row} x={0} y={row * rowH} width={MUSIC_W} height={rowH} fill={c} opacity={row % 2 === 0 ? 0.07 : 0.13} />
      ))}
      {Array.from({ length: COLS / 4 - 1 }, (_, i) => (
        <Line key={i} x1={(i + 1) * 4 * colW} y1={0} x2={(i + 1) * 4 * colW} y2={MUSIC_H} stroke="#2B2D42" strokeOpacity={0.08} strokeWidth={1} />
      ))}
    </>
  );
});

const Strokes = memo(function Strokes({ strokes }: { strokes: MusicStroke[] }) {
  return (
    <>
      {strokes.map((s, i) => (
        <Path key={i} d={s.d} stroke={INSTRUMENT_COLOR[s.instrument]} strokeWidth={STROKE_WIDTH} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </>
  );
});

export function MusicCanvas({ song, width, instrument, erase, disabled, onStroke, onErase, onNote, playhead, playing, activeCol }: Props) {
  const canvasW = width - NOTE_STRIP;
  const height = (canvasW * MUSIC_H) / MUSIC_W;
  const k = canvasW / MUSIC_W;
  const [current, setCurrent] = useState<string | null>(null);
  // Gesture state, mutated during a drag without re-creating the responder.
  const [live] = useState(() => ({ points: [] as Point[], lastCell: [''], finger: new FingerTracker() }));
  // The line under the finger is redrawn once per frame, not for every touch event.
  const [redraw] = useState(() => frameThrottle(() => setCurrent(live.points.length > 0 ? pointsToPath(live.points) : null)));
  useEffect(() => redraw.cancel, [redraw]);

  const responder = useMemo(() => {
    const toSong = (p: { x: number; y: number }): Point => ({
      x: Math.max(0, Math.min(MUSIC_W, p.x / k)),
      y: Math.max(0, Math.min(MUSIC_H, p.y / k)),
    });
    const touch = (p: Point) => {
      const [col, row] = cellAt(p);
      const key = `${col}:${row}`;
      if (key === live.lastCell[0]) return;
      live.lastCell.splice(0, 1, key);
      if (erase) {
        // Remove the newest stroke that passes through or right next to this note: little fingers are not exact.
        for (const reach of [0, 1]) {
          for (let i = song.strokes.length - 1; i >= 0; i--) {
            if (song.strokes[i].cells.some(([c, r]) => Math.abs(c - col) <= reach * 2 && Math.abs(r - row) <= reach)) {
              onErase(i);
              return;
            }
          }
        }
      } else {
        onNote(instrument, row);
      }
    };
    const finish = () => {
      if (!erase && live.points.length > 0) {
        onStroke({ instrument, d: pointsToPath(live.points), cells: pathCells(live.points) });
      }
      live.points.splice(0);
      live.lastCell.splice(0, 1, '');
      live.finger.end();
      redraw.cancel();
      setCurrent(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onMoveShouldSetPanResponder: () => !disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const p = toSong(live.finger.start(e, canvasW));
        live.points.splice(0, live.points.length, p);
        if (!erase) redraw.flush();
        touch(p);
      },
      onPanResponderMove: (e) => {
        const at = live.finger.move(e);
        if (!at) return; // another finger or a resting palm
        const p = toSong(at);
        live.points.push(p);
        if (!erase) redraw.schedule();
        touch(p);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    });
  }, [k, canvasW, erase, disabled, instrument, song.strokes, onStroke, onErase, onNote, live, redraw]);

  const rowH = MUSIC_H / ROWS;
  const colW = MUSIC_W / COLS;
  const activeCells = useMemo(() => {
    if (activeCol === null) return [];
    const out: { row: number; instrument: InstrumentId }[] = [];
    song.strokes.forEach((s) => s.cells.forEach(([c, r]) => c === activeCol && out.push({ row: r, instrument: s.instrument })));
    return out;
  }, [activeCol, song.strokes]);

  const playheadX = playhead.interpolate({ inputRange: [0, COLS], outputRange: [0, canvasW] });

  return (
    <View style={s.wrap}>
      <View style={[s.strip, { height }]}>
        {ROW_COLORS.map((c, row) => (
          <View key={row} style={s.stripCell}>
            <View style={[s.stripDot, { backgroundColor: c, width: 12 - row * 0.6, height: 12 - row * 0.6 }]} />
          </View>
        ))}
      </View>
      <View style={[s.canvas, { width: canvasW, height }]}>
        <Svg width={canvasW} height={height} viewBox={`0 0 ${MUSIC_W} ${MUSIC_H}`} pointerEvents="none">
          <Lanes />
          {song.template &&
            TEMPLATE_PATHS[song.template].map((d, i) => (
              <Path key={i} d={d} stroke="#B9A98C" strokeOpacity={0.55} strokeWidth={7} strokeDasharray="1 11" strokeLinecap="round" fill="none" />
            ))}
          <Strokes strokes={song.strokes} />
          {current && <Path d={current} stroke={INSTRUMENT_COLOR[instrument]} strokeWidth={STROKE_WIDTH} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
          {activeCells.map((c, i) => (
            <Circle key={i} cx={(activeCol! + 0.5) * colW} cy={(c.row + 0.5) * rowH} r={9} fill="#FFFFFF" stroke={INSTRUMENT_COLOR[c.instrument]} strokeWidth={4} />
          ))}
        </Svg>
        {playing && <Animated.View pointerEvents="none" style={[s.playhead, { height, transform: [{ translateX: playheadX }] }]} />}
        <View style={StyleSheet.absoluteFill} {...responder.panHandlers} />
      </View>
    </View>
  );
}

/** A small picture of a song, for the shelf. */
export function SongThumb({ song, width }: { song: Song; width: number }) {
  const height = (width * MUSIC_H) / MUSIC_W;
  return (
    <View style={[s.canvas, { width, height, borderRadius: 12 }]}>
      <Svg width={width} height={height} viewBox={`0 0 ${MUSIC_W} ${MUSIC_H}`}>
        <Lanes />
        {song.template &&
          song.strokes.length === 0 &&
          TEMPLATE_PATHS[song.template].map((d, i) => (
            <Path key={i} d={d} stroke="#B9A98C" strokeOpacity={0.55} strokeWidth={7} strokeDasharray="1 11" strokeLinecap="round" fill="none" />
          ))}
        <Strokes strokes={song.strokes} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row' },
  strip: { width: NOTE_STRIP, justifyContent: 'space-between' },
  stripCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stripDot: { borderRadius: 6 },
  canvas: { backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden' },
  playhead: { position: 'absolute', left: -3, top: 0, width: 6, borderRadius: 3, backgroundColor: 'rgba(255, 201, 60, 0.9)' },
});
