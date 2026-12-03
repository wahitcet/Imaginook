import Svg, { Path } from 'react-native-svg';

import type { ShapeId } from './types';

/** Shape stamps, drawn in a 100×100 box. */
export const SHAPE_PATHS: Record<ShapeId, string> = {
  star: 'M50 5 L62 37 L96 38 L69 59 L79 93 L50 73 L21 93 L31 59 L4 38 L38 37 Z',
  heart: 'M50 90 C20 68 5 50 5 31 C5 15 17 6 30 6 C40 6 47 12 50 20 C53 12 60 6 70 6 C83 6 95 15 95 31 C95 50 80 68 50 90 Z',
  circle: 'M50 5 A45 45 0 1 1 49.9 5 Z',
  square: 'M14 8 H86 Q92 8 92 14 V86 Q92 92 86 92 H14 Q8 92 8 86 V14 Q8 8 14 8 Z',
  triangle: 'M50 8 L94 90 H6 Z',
  cloud: 'M25 78 C10 78 4 66 8 56 C11 47 20 44 27 46 C28 30 42 22 55 26 C64 16 82 20 85 35 C96 37 99 50 94 60 C97 72 88 80 78 78 Z',
  moon: 'M62 6 C38 10 22 30 22 52 C22 76 42 95 66 95 C78 95 88 90 95 83 C66 86 45 66 45 42 C45 26 52 14 62 6 Z',
  bolt: 'M58 4 L18 56 H45 L36 96 L82 40 H55 Z',
  arrow: 'M6 38 H58 V16 L96 50 L58 84 V62 H6 Z',
  flower:
    'M50 30 C42 6 18 14 28 36 C4 32 4 60 28 60 C18 84 44 92 50 70 C56 92 82 84 72 60 C96 60 96 32 72 36 C82 14 58 6 50 30 Z',
};

export function ShapeView({ shape, color, size }: { shape: ShapeId; color: string; size: number }) {
  // Light colors get a soft outline so a white star is still visible on a white page.
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d={SHAPE_PATHS[shape]} fill={color} stroke="rgba(43,45,66,0.25)" strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
}
