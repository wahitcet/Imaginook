import { Skia, SkiaPictureView, useFont, type SkPicture } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';
import { View, type ViewProps } from 'react-native';

import { useFrame } from '../useFrame';
import { Ink } from './ink';

const GAME_FONT = require('@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf');

type Props = ViewProps & {
  width: number;
  height: number;
  /** Moves the world on by dt seconds. */
  step: (dt: number) => void;
  /** Draws the world. */
  draw: (ink: Ink) => void;
  /** Off: the last frame stays on screen. */
  running?: boolean;
};

/**
 * A game screen drawn with Skia. Every frame the world is stepped, drawn into a recorded picture, and the
 * picture handed to the view: only this small component re-renders, the game's React tree stays put.
 */
export function GameView({ width, height, step, draw, running = true, style, ...rest }: Props) {
  const [ink] = useState(() => new Ink());
  const [recorder] = useState(() => Skia.PictureRecorder());
  const [picture, setPicture] = useState<SkPicture | null>(null);
  const font = useFont(GAME_FONT, 24);
  const recent = useRef<SkPicture[]>([]);
  // eslint-disable-next-line react-hooks/immutability -- the drawing kit is a plain object the game draws with
  ink.font = font;

  const frame = (dt: number) => {
    step(dt);
    const canvas = recorder.beginRecording({ x: 0, y: 0, width, height });
    ink.begin(canvas);
    draw(ink);
    const pic = recorder.finishRecordingAsPicture();
    // The view may still be painting the previous pictures: free them a few frames later.
    recent.current.push(pic);
    while (recent.current.length > 3) recent.current.shift()!.dispose();
    setPicture(pic);
  };

  useFrame(frame, running);

  useEffect(
    () => () => {
      recent.current.forEach((p) => p.dispose());
      recent.current = [];
      ink.dispose();
    },
    [ink],
  );

  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]} {...rest}>
      <SkiaPictureView picture={picture ?? undefined} style={{ width, height }} pointerEvents="none" />
    </View>
  );
}
