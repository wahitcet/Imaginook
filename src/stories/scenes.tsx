import { memo } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import type { SceneId } from './types';

/**
 * Ready-made page backgrounds, drawn in the 300×225 page space so they sit under the child's drawing.
 * They are kept simple and soft so drawings and stickers on top stay easy to see.
 */

function Sky({ id, top, bottom }: { id: string; top: string; bottom: string }) {
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={300} height={225} fill={`url(#${id})`} />
    </>
  );
}

function Cloud({ x, y, s = 1, color = '#FFFFFF' }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <G fill={color} opacity={0.95}>
      <Ellipse cx={x} cy={y} rx={18 * s} ry={10 * s} />
      <Ellipse cx={x + 14 * s} cy={y - 6 * s} rx={14 * s} ry={11 * s} />
      <Ellipse cx={x + 28 * s} cy={y} rx={16 * s} ry={9 * s} />
    </G>
  );
}

function Stars({ points }: { points: [number, number, number][] }) {
  return (
    <G fill="#FFF6C8">
      {points.map(([x, y, r], i) => (
        <Circle key={i} cx={x} cy={y} r={r} />
      ))}
    </G>
  );
}

const NIGHT_STARS: [number, number, number][] = [
  [20, 20, 1.4], [60, 45, 1], [95, 18, 1.6], [140, 38, 1], [175, 14, 1.3], [210, 50, 1], [250, 25, 1.5],
  [285, 60, 1], [35, 80, 1], [120, 75, 1.2], [230, 90, 1], [270, 105, 1.3], [80, 110, 1], [160, 100, 0.9],
];

function Meadow() {
  return (
    <>
      <Sky id="sc-meadow" top="#8FD3FF" bottom="#DDF3FF" />
      <Circle cx={255} cy={40} r={22} fill="#FFD84D" />
      <Cloud x={40} y={42} />
      <Cloud x={150} y={30} s={0.8} />
      <Path d="M0 150 Q75 120 150 145 T300 135 V225 H0 Z" fill="#A6E27E" />
      <Path d="M0 175 Q90 150 190 172 T300 165 V225 H0 Z" fill="#7CCB5B" />
      <G fill="#FF8FC7">
        <Circle cx={40} cy={195} r={3} />
        <Circle cx={110} cy={205} r={3} />
        <Circle cx={220} cy={198} r={3} />
      </G>
      <G fill="#FFE066">
        <Circle cx={75} cy={210} r={3} />
        <Circle cx={180} cy={212} r={3} />
        <Circle cx={265} cy={208} r={3} />
      </G>
    </>
  );
}

function Sea() {
  return (
    <>
      <Sky id="sc-sea" top="#7FD0FF" bottom="#E4F7FF" />
      <Circle cx={60} cy={45} r={20} fill="#FFD84D" />
      <Cloud x={190} y={40} s={0.9} />
      <Rect x={0} y={115} width={300} height={110} fill="#3BA9E6" />
      <Path d="M0 118 Q15 110 30 118 T60 118 T90 118 T120 118 T150 118 T180 118 T210 118 T240 118 T270 118 T300 118 V128 H0 Z" fill="#7FD3F7" />
      <Path d="M0 160 Q20 152 40 160 T80 160 T120 160 T160 160 T200 160 T240 160 T280 160 T320 160" stroke="#8FDcFA" strokeWidth={3} fill="none" opacity={0.7} />
      <Path d="M0 195 Q20 187 40 195 T80 195 T120 195 T160 195 T200 195 T240 195 T280 195 T320 195" stroke="#8FDCFA" strokeWidth={3} fill="none" opacity={0.6} />
      <Path d="M200 225 Q240 185 300 190 V225 Z" fill="#F7DFA0" />
    </>
  );
}

function Tree({ x, y, s = 1, color = '#3FAE5A' }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <G>
      <Rect x={x - 4 * s} y={y} width={8 * s} height={30 * s} fill="#8D6E63" />
      <Polygon points={`${x},${y - 45 * s} ${x - 24 * s},${y + 5 * s} ${x + 24 * s},${y + 5 * s}`} fill={color} />
      <Polygon points={`${x},${y - 60 * s} ${x - 18 * s},${y - 20 * s} ${x + 18 * s},${y - 20 * s}`} fill={color} />
    </G>
  );
}

function Forest() {
  return (
    <>
      <Sky id="sc-forest" top="#BDEBC9" bottom="#F1FBEF" />
      <Path d="M0 160 Q150 140 300 160 V225 H0 Z" fill="#8BD17C" />
      <Tree x={30} y={130} s={0.9} color="#5FBF6E" />
      <Tree x={85} y={120} color="#3FAE5A" />
      <Tree x={230} y={118} color="#3FAE5A" />
      <Tree x={280} y={132} s={0.85} color="#5FBF6E" />
      <Tree x={150} y={140} s={0.6} color="#7FCC7A" />
      <Path d="M0 195 Q150 180 300 195 V225 H0 Z" fill="#6DBF5E" />
      <G>
        <Rect x={186} y={196} width={4} height={10} fill="#F4E9D8" />
        <Ellipse cx={188} cy={196} rx={9} ry={6} fill="#FF6B6B" />
      </G>
    </>
  );
}

function Space() {
  return (
    <>
      <Sky id="sc-space" top="#1B1340" bottom="#3B2A7A" />
      <Stars points={NIGHT_STARS} />
      <Stars points={[[50, 150, 1.2], [110, 170, 1], [200, 140, 1.3], [260, 175, 1], [150, 200, 1.1], [20, 200, 1]]} />
      <Circle cx={230} cy={70} r={26} fill="#FF9F6B" />
      <Ellipse cx={230} cy={70} rx={42} ry={8} fill="none" stroke="#FFD08A" strokeWidth={3} />
      <Circle cx={60} cy={60} r={12} fill="#9FD8FF" />
      <Path d="M0 225 Q60 190 140 200 T300 195 V225 Z" fill="#B9B4D6" />
      <G fill="#9C97BD">
        <Ellipse cx={60} cy={212} rx={10} ry={3} />
        <Ellipse cx={200} cy={210} rx={14} ry={4} />
      </G>
    </>
  );
}

function City() {
  const buildings: [number, number, number, string][] = [
    [0, 110, 40, '#FFB4A2'], [42, 85, 34, '#A0C4FF'], [78, 125, 30, '#FFD6A5'], [110, 70, 40, '#BDB2FF'],
    [152, 105, 36, '#CAFFBF'], [190, 80, 38, '#FFC6FF'], [230, 120, 30, '#9BF6FF'], [262, 95, 38, '#FDFFB6'],
  ];
  return (
    <>
      <Sky id="sc-city" top="#9ED8FF" bottom="#E9F6FF" />
      <Cloud x={30} y={35} s={0.8} />
      <Cloud x={200} y={28} s={0.9} />
      {buildings.map(([x, top, w, color], i) => (
        <G key={i}>
          <Rect x={x} y={top} width={w} height={185 - top} fill={color} />
          {Array.from({ length: Math.floor((175 - top) / 18) }, (_, row) => (
            <G key={row} fill="#FFFFFF" opacity={0.75}>
              <Rect x={x + 6} y={top + 8 + row * 18} width={8} height={9} rx={1.5} />
              <Rect x={x + w - 14} y={top + 8 + row * 18} width={8} height={9} rx={1.5} />
            </G>
          ))}
        </G>
      ))}
      <Rect x={0} y={185} width={300} height={40} fill="#7D7F8C" />
      <G fill="#FFFFFF">
        {[10, 60, 110, 160, 210, 260].map((x) => (
          <Rect key={x} x={x} y={203} width={26} height={4} rx={2} />
        ))}
      </G>
    </>
  );
}

function Night() {
  return (
    <>
      <Sky id="sc-night" top="#14183D" bottom="#3A4A8C" />
      <Stars points={NIGHT_STARS} />
      <Path d="M246 28 A22 22 0 1 0 262 62 A19 19 0 1 1 246 28 Z" fill="#FFF3B0" />
      <Path d="M0 170 Q70 140 150 165 T300 155 V225 H0 Z" fill="#2B3A6B" />
      <Path d="M0 195 Q100 175 200 192 T300 188 V225 H0 Z" fill="#22305A" />
      <G>
        <Rect x={50} y={150} width={36} height={28} fill="#3B3F6E" />
        <Polygon points="46,150 68,132 90,150" fill="#4A4F85" />
        <Rect x={62} y={158} width={10} height={10} fill="#FFE27A" />
      </G>
    </>
  );
}

function Snow() {
  return (
    <>
      <Sky id="sc-snow" top="#BFD9F2" bottom="#F2F8FF" />
      <Path d="M20 140 L90 50 L160 140 Z" fill="#DCE8F5" />
      <Path d="M70 76 L90 50 L110 76 L100 72 L90 80 L80 72 Z" fill="#FFFFFF" />
      <Path d="M130 140 L210 40 L290 140 Z" fill="#CFDFF0" />
      <Path d="M187 69 L210 40 L233 69 L221 64 L210 74 L199 64 Z" fill="#FFFFFF" />
      <Path d="M0 150 Q150 125 300 150 V225 H0 Z" fill="#FFFFFF" />
      <G fill="#FFFFFF">
        {[[20, 30], [60, 95], [120, 25], [170, 100], [250, 20], [280, 90], [100, 120], [230, 115]].map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r={2.2} />
        ))}
      </G>
      <G>
        <Rect x={238} y={160} width={6} height={22} fill="#8D6E63" />
        <Polygon points="241,118 222,165 260,165" fill="#5E9C76" />
        <Polygon points="241,118 228,150 254,150" fill="#FFFFFF" opacity={0.6} />
      </G>
    </>
  );
}

function Desert() {
  return (
    <>
      <Sky id="sc-desert" top="#FFC48C" bottom="#FFF0D1" />
      <Circle cx={220} cy={60} r={28} fill="#FFE27A" />
      <Path d="M0 150 Q80 120 160 150 T300 140 V225 H0 Z" fill="#F4C27A" />
      <Path d="M0 185 Q100 160 210 185 T300 180 V225 H0 Z" fill="#EBAE5E" />
      <G fill="#5FAF6A">
        <Rect x={60} y={120} width={12} height={55} rx={6} />
        <Rect x={46} y={135} width={8} height={22} rx={4} />
        <Rect x={46} y={150} width={16} height={7} rx={3.5} />
        <Rect x={78} y={128} width={8} height={20} rx={4} />
        <Rect x={70} y={143} width={16} height={7} rx={3.5} />
      </G>
      <Polygon points="230,150 255,112 280,150" fill="#E0A458" />
    </>
  );
}

const SCENE_ART: Record<SceneId, () => React.JSX.Element> = {
  meadow: Meadow,
  sea: Sea,
  forest: Forest,
  space: Space,
  city: City,
  night: Night,
  snow: Snow,
  desert: Desert,
};

/** Drawn inside an <Svg viewBox="0 0 300 225">. */
export const SceneArt = memo(function SceneArt({ scene }: { scene: SceneId }) {
  const Art = SCENE_ART[scene];
  return <Art />;
});

/** The color that best matches each scene, used to fill the page under it. */
export const SCENE_BASE: Record<SceneId, string> = {
  meadow: '#DDF3FF',
  sea: '#E4F7FF',
  forest: '#F1FBEF',
  space: '#1B1340',
  city: '#E9F6FF',
  night: '#14183D',
  snow: '#F2F8FF',
  desert: '#FFF0D1',
};
