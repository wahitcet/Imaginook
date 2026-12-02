import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type {
  AccessoryId,
  ArmsId,
  BodyId,
  BrowsId,
  CheeksId,
  CreatureLook,
  EyesId,
  LegsId,
  MouthId,
  NoseId,
  PatternId,
  TailId,
  TopId,
  WingsId,
} from './types';
import { SHINE_STOPS } from './types';

const INK = '#2B2D42';
const STROKE = 4;
const MIRROR = 'translate(200 0) scale(-1 1)';

// The drawing space: the body sits around x=100; wings, tails and ears reach outside it
// (with room for them to be drawn at their largest size).
const FULL_VIEW = { x: -60, y: -38, w: 320, h: 250 };

const SIZE_SCALE: Record<number, number> = { [-2]: 0.6, [-1]: 0.8, 0: 1, 1: 1.2, 2: 1.45 };

/** SVG transform that scales a part around its anchor point (where it joins the body). */
function scaleAround(level: number, cx: number, cy: number): string | undefined {
  const k = SIZE_SCALE[level] ?? 1;
  if (k === 1) return undefined;
  return `matrix(${k} 0 0 ${k} ${cx - k * cx} ${cy - k * cy})`;
}
export const CREATURE_ASPECT = FULL_VIEW.h / FULL_VIEW.w;

type Anchors = {
  path: string;
  top: number; // highest y of the body
  eyeY: number;
  mouthY: number;
  left: number; // left edge at wingY (the right side is mirrored: 200 - left)
  wingY: number;
  armL: number; // left edge at armY
  armY: number;
  bottom: number;
};

function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  return `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`;
}

function heartPath(cx: number, cy: number, s: number): string {
  return `M${cx} ${cy + s * 0.9} C${cx - s * 1.3} ${cy + s * 0.1} ${cx - s * 0.7} ${cy - s * 1} ${cx} ${cy - s * 0.35} C${cx + s * 0.7} ${cy - s * 1} ${cx + s * 1.3} ${cy + s * 0.1} ${cx} ${cy + s * 0.9} Z`;
}

function starPath(cx: number, cy: number, r: number): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${points.join(' L')} Z`;
}

const BODY: Record<BodyId, Anchors> = {
  blob: {
    path: 'M38 120 A62 58 0 1 0 162 120 A62 58 0 1 0 38 120 Z',
    top: 62, eyeY: 105, mouthY: 140, left: 40, wingY: 112, armL: 42, armY: 140, bottom: 178,
  },
  tall: {
    path: roundRect(58, 45, 84, 135, 42),
    top: 45, eyeY: 92, mouthY: 128, left: 58, wingY: 112, armL: 58, armY: 132, bottom: 180,
  },
  pear: {
    path: 'M100 50 C130 50 140 80 140 100 C170 120 168 178 100 178 C32 178 30 120 60 100 C60 80 70 50 100 50 Z',
    top: 50, eyeY: 88, mouthY: 126, left: 44, wingY: 128, armL: 37, armY: 140, bottom: 178,
  },
  gumdrop: {
    path: 'M100 55 C150 55 165 120 165 178 L35 178 C35 120 50 55 100 55 Z',
    top: 55, eyeY: 102, mouthY: 140, left: 40, wingY: 125, armL: 38, armY: 140, bottom: 178,
  },
  box: {
    path: roundRect(45, 60, 110, 118, 28),
    top: 60, eyeY: 100, mouthY: 140, left: 45, wingY: 115, armL: 45, armY: 138, bottom: 178,
  },
  egg: {
    path: 'M100 48 C140 48 160 110 160 135 C160 165 133 180 100 180 C67 180 40 165 40 135 C40 110 60 48 100 48 Z',
    top: 48, eyeY: 100, mouthY: 136, left: 42, wingY: 120, armL: 41, armY: 145, bottom: 180,
  },
  ghost: {
    path: 'M45 110 C45 70 70 52 100 52 C130 52 155 70 155 110 L155 178 Q143 168 132 178 Q121 168 110 178 Q100 168 89 178 Q78 168 67 178 Q56 168 45 178 Z',
    top: 52, eyeY: 98, mouthY: 132, left: 45, wingY: 112, armL: 45, armY: 135, bottom: 178,
  },
  cloud: {
    path: 'M55 172 A24 24 0 0 1 38 130 A28 28 0 0 1 66 86 A35 35 0 0 1 134 86 A28 28 0 0 1 162 130 A24 24 0 0 1 145 172 Z',
    top: 52, eyeY: 108, mouthY: 142, left: 40, wingY: 125, armL: 40, armY: 148, bottom: 172,
  },
};

/** Thick colored line with a dark outline, for noodle arms, tails and tentacles. */
function Noodle({ d, color, width = 9 }: { d: string; color: string; width?: number }) {
  return (
    <G fill="none" strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} stroke={INK} strokeWidth={width + 6} />
      <Path d={d} stroke={color} strokeWidth={width} />
    </G>
  );
}

// ---------- Face ----------

type EyeProps = { x: number; y: number; r: number; pr: number; iris: string; dx?: number; dy?: number };

function Eye({ x, y, r, pr, iris, dx = 0, dy = 0 }: EyeProps) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill="#FFFFFF" stroke={INK} strokeWidth={3} />
      <Circle cx={x + dx} cy={y + dy} r={pr} fill={iris} />
      <Circle cx={x + dx} cy={y + dy} r={pr * 0.55} fill={INK} />
      <Circle cx={x + dx + pr * 0.35} cy={y + dy - pr * 0.35} r={Math.max(1.8, pr * 0.3)} fill="#FFFFFF" />
    </G>
  );
}

function ClosedEye({ x, y }: { x: number; y: number }) {
  return <Path d={`M${x - 12} ${y} Q${x} ${y + 11} ${x + 12} ${y}`} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />;
}

function Eyes({ id, y, iris }: { id: EyesId; y: number; iris: string }) {
  switch (id) {
    case 'two':
      return (
        <G>
          <Eye x={78} y={y} r={14} pr={6} dx={2} iris={iris} />
          <Eye x={122} y={y} r={14} pr={6} dx={2} iris={iris} />
        </G>
      );
    case 'one':
      return <Eye x={100} y={y} r={22} pr={10} dy={2} iris={iris} />;
    case 'three':
      return (
        <G>
          <Eye x={74} y={y + 2} r={10} pr={4.5} iris={iris} />
          <Eye x={100} y={y - 8} r={11} pr={5} iris={iris} />
          <Eye x={126} y={y + 2} r={10} pr={4.5} iris={iris} />
        </G>
      );
    case 'four':
      return (
        <G>
          <Eye x={82} y={y - 8} r={9} pr={4} iris={iris} />
          <Eye x={118} y={y - 8} r={9} pr={4} iris={iris} />
          <Eye x={76} y={y + 12} r={8} pr={3.5} iris={iris} />
          <Eye x={124} y={y + 12} r={8} pr={3.5} iris={iris} />
        </G>
      );
    case 'sparkle':
      return (
        <G>
          <Eye x={78} y={y} r={17} pr={11} iris={iris} />
          <Eye x={122} y={y} r={17} pr={11} iris={iris} />
          <Circle cx={73} cy={y + 5} r={2.5} fill="#FFFFFF" />
          <Circle cx={117} cy={y + 5} r={2.5} fill="#FFFFFF" />
        </G>
      );
    case 'googly':
      return (
        <G>
          <Eye x={78} y={y + 2} r={12} pr={6} dx={-4} dy={3} iris={iris} />
          <Eye x={122} y={y - 2} r={17} pr={7} dx={5} dy={-5} iris={iris} />
        </G>
      );
    case 'sleepy':
      return (
        <G>
          <ClosedEye x={78} y={y} />
          <ClosedEye x={122} y={y} />
        </G>
      );
    case 'wink':
      return (
        <G>
          <Eye x={78} y={y} r={14} pr={6} dx={2} iris={iris} />
          <Path d={`M110 ${y + 2} Q122 ${y - 10} 134 ${y + 2}`} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'angry':
      return (
        <G>
          <Eye x={78} y={y + 2} r={13} pr={6} dx={2} dy={2} iris={iris} />
          <Eye x={122} y={y + 2} r={13} pr={6} dx={-2} dy={2} iris={iris} />
          <Path d={`M62 ${y - 14} L94 ${y - 3}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <Path d={`M138 ${y - 14} L106 ${y - 3}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />
        </G>
      );
    case 'heart':
      return (
        <G fill="#FF4D8D" stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path d={heartPath(78, y, 14)} />
          <Path d={heartPath(122, y, 14)} />
          <Circle cx={73} cy={y - 4} r={3} fill="#FFFFFF" strokeWidth={0} />
          <Circle cx={117} cy={y - 4} r={3} fill="#FFFFFF" strokeWidth={0} />
        </G>
      );
    case 'star':
      return (
        <G fill="#FFD23F" stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path d={starPath(78, y, 17)} />
          <Path d={starPath(122, y, 17)} />
        </G>
      );
    case 'robot': {
      const glow = iris === INK ? '#4CC9F0' : iris;
      return (
        <G>
          <Rect x={56} y={y - 16} width={88} height={32} rx={16} fill={INK} />
          <Rect x={62} y={y - 10} width={76} height={20} rx={10} fill="#1B1F33" />
          <Circle cx={80} cy={y} r={8} fill={glow} />
          <Circle cx={120} cy={y} r={8} fill={glow} />
          <Circle cx={83} cy={y - 3} r={2.5} fill="#FFFFFF" />
          <Circle cx={123} cy={y - 3} r={2.5} fill="#FFFFFF" />
          <Line x1={66} y1={y + 6} x2={134} y2={y + 6} stroke="#FFFFFF" strokeOpacity={0.15} strokeWidth={2} />
        </G>
      );
    }
  }
}

function browY(eyes: EyesId, eyeY: number): number {
  if (eyes === 'one') return eyeY - 32;
  if (eyes === 'robot') return eyeY - 26;
  if (eyes === 'sparkle' || eyes === 'googly' || eyes === 'star') return eyeY - 27;
  if (eyes === 'three' || eyes === 'four') return eyeY - 25;
  return eyeY - 22;
}

function Brows({ id, y, single }: { id: BrowsId; y: number; single: boolean }) {
  if (id === 'none') return null;
  if (id === 'unibrow' || single) {
    return <Path d={`M66 ${y} Q83 ${y - 9} 100 ${y - 2} Q117 ${y - 9} 134 ${y}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
  }
  // Drawn for the left eye; the right brow is mirrored.
  const left = (() => {
    switch (id) {
      case 'happy':
        return <Path d={`M67 ${y + 2} Q78 ${y - 7} 89 ${y + 2}`} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />;
      case 'angry':
        return <Path d={`M67 ${y - 4} L90 ${y + 4}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case 'worried':
        return <Path d={`M67 ${y + 4} L90 ${y - 4}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case 'bushy':
        return <Rect x={65} y={y - 5} width={26} height={9} rx={4.5} fill={INK} />;
    }
  })();
  return (
    <G>
      {left}
      <G transform={MIRROR}>{left}</G>
    </G>
  );
}

function Nose({ id, y }: { id: NoseId; y: number }) {
  switch (id) {
    case 'none':
      return null;
    case 'button':
      return (
        <G>
          <Ellipse cx={100} cy={y} rx={6} ry={4.5} fill={INK} />
          <Circle cx={98} cy={y - 1.5} r={1.5} fill="#FFFFFF" />
        </G>
      );
    case 'pig':
      return (
        <G>
          <Ellipse cx={100} cy={y} rx={11} ry={8} fill="#FFB3C7" stroke={INK} strokeWidth={2.5} />
          <Ellipse cx={96} cy={y} rx={2} ry={3} fill={INK} />
          <Ellipse cx={104} cy={y} rx={2} ry={3} fill={INK} />
        </G>
      );
    case 'beak':
      return <Path d={`M89 ${y - 5} L111 ${y - 5} L100 ${y + 9} Z`} fill="#FFB020" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />;
    case 'long':
      return (
        <Path
          d={`M96 ${y - 6} Q118 ${y - 6} 130 ${y + 1} Q132 ${y + 5} 128 ${y + 6} Q114 ${y + 7} 96 ${y + 6} Q92 ${y} 96 ${y - 6} Z`}
          fill="#FFB37A"
          stroke={INK}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      );
    case 'heart':
      return <Path d={heartPath(100, y, 7)} fill="#FF6B8B" stroke={INK} strokeWidth={2} />;
  }
}

function Mouth({ id, y }: { id: MouthId; y: number }) {
  const smile = `M82 ${y} Q100 ${y + 18} 118 ${y}`;
  switch (id) {
    case 'smile':
      return <Path d={smile} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />;
    case 'open':
      return (
        <G>
          <Path d={`M78 ${y} Q100 ${y + 34} 122 ${y} Z`} fill="#5A1A2B" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <Ellipse cx={100} cy={y + 12} rx={9} ry={4.5} fill="#FF8FA3" />
        </G>
      );
    case 'fangs':
      return (
        <G>
          <Path d={`M86 ${y + 5} L90 ${y + 16} L94 ${y + 8} Z`} fill="#FFFFFF" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <Path d={`M106 ${y + 8} L110 ${y + 16} L114 ${y + 5} Z`} fill="#FFFFFF" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <Path d={smile} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'tongue':
      return (
        <G>
          <Path d={`M93 ${y + 7} Q93 ${y + 22} 100 ${y + 22} Q107 ${y + 22} 107 ${y + 7} Z`} fill="#FF8FA3" stroke={INK} strokeWidth={2.5} />
          <Path d={smile} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'oh':
      return <Ellipse cx={100} cy={y + 6} rx={8} ry={10} fill="#5A1A2B" stroke={INK} strokeWidth={3} />;
    case 'zigzag':
      return (
        <Path d={`M78 ${y + 4} l7 6 l7 -6 l7 6 l7 -6 l7 6 l7 -6`} stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      );
    case 'grin':
      return (
        <G stroke={INK} strokeLinejoin="round">
          <Path d={`M76 ${y} Q100 ${y + 30} 124 ${y} Z`} fill="#FFFFFF" strokeWidth={3} />
          <Path d={`M78 ${y + 3} Q100 ${y + 12} 122 ${y + 3}`} fill="none" strokeWidth={2} />
          <Line x1={92} y1={y + 3} x2={92} y2={y + 18} strokeWidth={2} />
          <Line x1={108} y1={y + 3} x2={108} y2={y + 18} strokeWidth={2} />
        </G>
      );
    case 'buck':
      return (
        <G>
          <Rect x={92} y={y + 6} width={8} height={11} rx={2} fill="#FFFFFF" stroke={INK} strokeWidth={2} />
          <Rect x={100} y={y + 6} width={8} height={11} rx={2} fill="#FFFFFF" stroke={INK} strokeWidth={2} />
          <Path d={smile} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'cat':
      return <Path d={`M82 ${y} Q91 ${y + 11} 100 ${y + 1} Q109 ${y + 11} 118 ${y}`} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />;
    case 'shout':
      return (
        <G>
          <Ellipse cx={100} cy={y + 10} rx={15} ry={13} fill="#5A1A2B" stroke={INK} strokeWidth={3} />
          <Ellipse cx={100} cy={y + 17} rx={8} ry={4} fill="#FF8FA3" />
        </G>
      );
  }
}

function Cheeks({ id, y }: { id: CheeksId; y: number }) {
  const left = (() => {
    switch (id) {
      case 'none':
        return null;
      case 'blush':
        return <Circle cx={66} cy={y} r={7} fill="#FF8FA3" fillOpacity={0.45} />;
      case 'freckles':
        return (
          <G fill="#8D5A3B" fillOpacity={0.6}>
            <Circle cx={62} cy={y - 2} r={1.8} />
            <Circle cx={69} cy={y - 4} r={1.8} />
            <Circle cx={66} cy={y + 3} r={1.8} />
          </G>
        );
      case 'whiskers':
        return (
          <G stroke={INK} strokeWidth={2} strokeLinecap="round">
            <Line x1={66} y1={y - 3} x2={42} y2={y - 9} />
            <Line x1={66} y1={y} x2={40} y2={y} />
            <Line x1={66} y1={y + 3} x2={42} y2={y + 9} />
          </G>
        );
      case 'hearts':
        return <Path d={heartPath(66, y, 5)} fill="#FF6B8B" />;
    }
  })();
  if (!left) return null;
  return (
    <G>
      {left}
      <G transform={MIRROR}>{left}</G>
    </G>
  );
}

// ---------- Head, wings, tail ----------

// Drawn behind the body, so the bottoms of horns and ears hide inside it.
function Top({ id, t, color, accent }: { id: TopId; t: number; color: string; accent: string }) {
  switch (id) {
    case 'none':
      return null;
    case 'horns':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path d={`M80 ${t + 14} Q68 ${t - 18} 58 ${t - 30} Q82 ${t - 16} 94 ${t + 10} Z`} fill={accent} />
          <Path d={`M120 ${t + 14} Q132 ${t - 18} 142 ${t - 30} Q118 ${t - 16} 106 ${t + 10} Z`} fill={accent} />
        </G>
      );
    case 'unicorn':
      return (
        <G stroke={INK} strokeLinejoin="round">
          <Path d={`M91 ${t + 10} L100 ${t - 36} L109 ${t + 10} Z`} fill="#FFE066" strokeWidth={3} />
          <Line x1={95} y1={t - 6} x2={106} y2={t - 12} strokeWidth={2} />
          <Line x1={97} y1={t - 18} x2={104} y2={t - 22} strokeWidth={2} />
        </G>
      );
    case 'bunny':
      return (
        <G stroke={INK} strokeWidth={3}>
          <G transform={`rotate(-14 82 ${t - 14})`}>
            <Ellipse cx={82} cy={t - 14} rx={12} ry={32} fill={color} />
            <Ellipse cx={82} cy={t - 14} rx={5} ry={20} fill={accent} strokeWidth={0} />
          </G>
          <G transform={`rotate(14 118 ${t - 14})`}>
            <Ellipse cx={118} cy={t - 14} rx={12} ry={32} fill={color} />
            <Ellipse cx={118} cy={t - 14} rx={5} ry={20} fill={accent} strokeWidth={0} />
          </G>
        </G>
      );
    case 'cat':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path d={`M68 ${t + 18} L74 ${t - 22} L98 ${t + 8} Z`} fill={color} />
          <Path d={`M132 ${t + 18} L126 ${t - 22} L102 ${t + 8} Z`} fill={color} />
          <Path d={`M76 ${t + 4} L77 ${t - 10} L88 ${t + 4} Z`} fill={accent} strokeWidth={0} />
          <Path d={`M124 ${t + 4} L123 ${t - 10} L112 ${t + 4} Z`} fill={accent} strokeWidth={0} />
        </G>
      );
    case 'antenna':
      return (
        <G>
          <Line x1={90} y1={t + 10} x2={78} y2={t - 26} stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <Line x1={110} y1={t + 10} x2={122} y2={t - 26} stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <Circle cx={78} cy={t - 28} r={8} fill={accent} stroke={INK} strokeWidth={3} />
          <Circle cx={122} cy={t - 28} r={8} fill={accent} stroke={INK} strokeWidth={3} />
        </G>
      );
    case 'spikes':
      return (
        <G fill={accent} stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path d={`M66 ${t + 18} L76 ${t - 12} L88 ${t + 12} Z`} />
          <Path d={`M88 ${t + 12} L100 ${t - 22} L112 ${t + 12} Z`} />
          <Path d={`M112 ${t + 12} L124 ${t - 12} L134 ${t + 18} Z`} />
        </G>
      );
    case 'mohawk':
      return (
        <G fill={accent} stroke={INK} strokeWidth={3} strokeLinejoin="round">
          {[
            [78, 18],
            [92, 28],
            [108, 28],
            [122, 18],
          ].map(([x, h]) => (
            <Path key={x} d={`M${x - 9} ${t + 12} Q${x - 7} ${t - h + 4} ${x + 2} ${t - h} Q${x + 4} ${t - h + 14} ${x + 9} ${t + 12} Z`} />
          ))}
        </G>
      );
    case 'sprout':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Line x1={100} y1={t + 10} x2={100} y2={t - 22} strokeLinecap="round" />
          <Path d={`M100 ${t - 18} Q80 ${t - 40} 70 ${t - 20} Q86 ${t - 8} 100 ${t - 18} Z`} fill="#3DDC97" />
          <Path d={`M100 ${t - 22} Q120 ${t - 46} 132 ${t - 26} Q116 ${t - 12} 100 ${t - 22} Z`} fill="#3DDC97" />
        </G>
      );
    case 'mushroom':
      return (
        <G>
          <Path
            d={`M60 ${t + 10} Q60 ${t - 36} 100 ${t - 36} Q140 ${t - 36} 140 ${t + 10} Q100 ${t} 60 ${t + 10} Z`}
            fill="#FF5A5F"
            stroke={INK}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Circle cx={84} cy={t - 16} r={6} fill="#FFFFFF" />
          <Circle cx={108} cy={t - 24} r={7} fill="#FFFFFF" />
          <Circle cx={124} cy={t - 6} r={5} fill="#FFFFFF" />
        </G>
      );
    case 'flame':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path
            d={`M100 ${t + 12} C76 ${t + 4} 80 ${t - 20} 92 ${t - 36} C94 ${t - 22} 104 ${t - 24} 102 ${t - 44} C120 ${t - 28} 126 ${t - 2} 100 ${t + 12} Z`}
            fill="#FF7B29"
          />
          <Path d={`M100 ${t + 6} C90 ${t} 92 ${t - 12} 98 ${t - 20} C102 ${t - 10} 112 ${t - 6} 100 ${t + 6} Z`} fill="#FFD23F" strokeWidth={0} />
        </G>
      );
    case 'curl':
      return (
        <Path
          d={`M100 ${t + 8} C98 ${t - 14} 118 ${t - 24} 118 ${t - 10} C118 ${t - 1} 105 ${t - 3} 107 ${t - 12}`}
          stroke={INK}
          strokeWidth={4.5}
          fill="none"
          strokeLinecap="round"
        />
      );
    case 'crown':
      return (
        <G>
          <Path
            d={`M74 ${t + 12} L74 ${t - 20} L87 ${t - 6} L100 ${t - 28} L113 ${t - 6} L126 ${t - 20} L126 ${t + 12} Z`}
            fill="#FFC93C"
            stroke={INK}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Circle cx={100} cy={t - 6} r={4} fill="#FF6B6B" />
          <Circle cx={84} cy={t + 2} r={3} fill="#4CC9F0" />
          <Circle cx={116} cy={t + 2} r={3} fill="#4CC9F0" />
        </G>
      );
    case 'wizard':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path
            d={`M74 ${t + 8} Q90 ${t - 18} 100 ${t - 50} Q116 ${t - 60} 130 ${t - 46} Q114 ${t - 46} 110 ${t - 34} Q116 ${t - 12} 126 ${t + 8} Z`}
            fill="#5B3DB5"
          />
          <Ellipse cx={100} cy={t + 10} rx={42} ry={9} fill="#5B3DB5" />
          <Path d={starPath(97, t - 12, 8)} fill="#FFE066" strokeWidth={0} />
          <Circle cx={108} cy={t - 30} r={3} fill="#FFE066" strokeWidth={0} />
          <Circle cx={88} cy={t - 2} r={2.5} fill="#FFE066" strokeWidth={0} />
        </G>
      );
    case 'halo':
      return (
        <G fill="none">
          <Ellipse cx={100} cy={t - 26} rx={32} ry={9} stroke={INK} strokeWidth={11} />
          <Ellipse cx={100} cy={t - 26} rx={32} ry={9} stroke="#FFD23F" strokeWidth={6} />
          <Ellipse cx={92} cy={t - 32} rx={8} ry={2} stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={2} />
        </G>
      );
  }
}

// Draws the left wing; the caller mirrors it for the right side.
function Wing({ id, l, w, color, accent }: { id: WingsId; l: number; w: number; color: string; accent: string }) {
  switch (id) {
    case 'none':
      return null;
    case 'bat':
      return (
        <Path
          d={`M${l + 12} ${w - 6} L${l - 44} ${w - 36} L${l - 38} ${w - 8} L${l - 54} ${w + 6} L${l - 32} ${w + 14} L${l - 38} ${w + 32} L${l + 12} ${w + 18} Z`}
          fill={accent}
          stroke={INK}
          strokeWidth={3}
          strokeLinejoin="round"
        />
      );
    case 'dragon':
      return (
        <G stroke={INK} strokeLinejoin="round">
          <Path
            d={`M${l + 12} ${w - 10} L${l - 30} ${w - 50} L${l - 60} ${w - 20} Q${l - 48} ${w - 14} ${l - 46} ${w} Q${l - 34} ${w - 4} ${l - 28} ${w + 14} Q${l - 12} ${w + 6} ${l + 12} ${w + 14} Z`}
            fill={accent}
            strokeWidth={3}
          />
          <Path d={`M${l - 30} ${w - 50} L${l - 46} ${w} M${l - 30} ${w - 50} L${l - 28} ${w + 14}`} strokeWidth={2} fill="none" />
        </G>
      );
    case 'feather':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path
            d={`M${l + 12} ${w - 8} C${l - 26} ${w - 44} ${l - 62} ${w - 14} ${l - 52} ${w + 8} C${l - 42} ${w + 30} ${l - 14} ${w + 30} ${l + 12} ${w + 16} Z`}
            fill="#FFFFFF"
          />
          <Path d={`M${l - 10} ${w - 4} L${l - 40} ${w + 2}`} strokeWidth={2} fill="none" strokeLinecap="round" />
          <Path d={`M${l - 8} ${w + 8} L${l - 34} ${w + 16}`} strokeWidth={2} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'angel':
      return (
        <G fill="#FFFFFF" stroke={INK} strokeWidth={2.5}>
          <Ellipse cx={l - 22} cy={w - 16} rx={30} ry={12} transform={`rotate(-28 ${l - 22} ${w - 16})`} />
          <Ellipse cx={l - 22} cy={w} rx={26} ry={10} transform={`rotate(-8 ${l - 22} ${w})`} />
          <Ellipse cx={l - 14} cy={w + 14} rx={20} ry={8} transform={`rotate(12 ${l - 14} ${w + 14})`} />
        </G>
      );
    case 'butterfly':
      return (
        <G stroke={INK} strokeWidth={3}>
          <Ellipse cx={l - 22} cy={w - 14} rx={28} ry={22} fill={accent} />
          <Ellipse cx={l - 14} cy={w + 18} rx={18} ry={15} fill={color} />
          <Circle cx={l - 28} cy={w - 16} r={7} fill="#FFFFFF" strokeWidth={0} />
        </G>
      );
    case 'fairy':
      return (
        <G stroke="#4CC9F0" strokeWidth={2.5}>
          <Ellipse cx={l - 18} cy={w - 12} rx={30} ry={14} fill="#CFF4FF" fillOpacity={0.85} transform={`rotate(-30 ${l - 18} ${w - 12})`} />
          <Ellipse cx={l - 14} cy={w + 14} rx={22} ry={10} fill="#CFF4FF" fillOpacity={0.85} transform={`rotate(25 ${l - 14} ${w + 14})`} />
        </G>
      );
    case 'leaf':
      return (
        <G stroke={INK} strokeLinejoin="round">
          <Path d={`M${l + 12} ${w} Q${l - 20} ${w - 42} ${l - 52} ${w - 30} Q${l - 40} ${w + 6} ${l + 12} ${w + 8} Z`} fill="#3DDC97" strokeWidth={3} />
          <Path d={`M${l + 8} ${w + 3} Q${l - 20} ${w - 12} ${l - 46} ${w - 28}`} fill="none" strokeWidth={2} />
        </G>
      );
    case 'rainbow': {
      const cx = l + 12;
      const bands: [number, string][] = [
        [56, '#FF6B6B'],
        [46, '#FFC93C'],
        [36, '#3DDC97'],
        [26, '#4CC9F0'],
      ];
      return (
        <G fill="none" strokeLinecap="round">
          <Path d={`M${cx - 62} ${w + 2} A62 62 0 0 1 ${cx} ${w - 60}`} stroke={INK} strokeWidth={3} />
          <Path d={`M${cx - 20} ${w + 2} A20 20 0 0 1 ${cx} ${w - 18}`} stroke={INK} strokeWidth={3} />
          {bands.map(([r, c]) => (
            <Path key={r} d={`M${cx - r} ${w} A${r} ${r} 0 0 1 ${cx} ${w - r}`} stroke={c} strokeWidth={11} strokeLinecap="butt" />
          ))}
        </G>
      );
    }
    case 'phoenix':
      return (
        <G stroke={INK} strokeLinejoin="round">
          <Path
            d={`M${l + 12} ${w - 6} C${l - 10} ${w - 30} ${l - 30} ${w - 50} ${l - 60} ${w - 46} C${l - 44} ${w - 36} ${l - 44} ${w - 28} ${l - 52} ${w - 18} C${l - 34} ${w - 16} ${l - 34} ${w - 8} ${l - 46} ${w + 2} C${l - 28} ${w + 4} ${l - 22} ${w + 12} ${l - 26} ${w + 22} C${l - 8} ${w + 14} ${l + 4} ${w + 18} ${l + 12} ${w + 14} Z`}
            fill="#FF7B29"
            strokeWidth={3}
          />
          <Path
            d={`M${l + 8} ${w - 2} C${l - 8} ${w - 20} ${l - 24} ${w - 34} ${l - 42} ${w - 34} C${l - 30} ${w - 22} ${l - 32} ${w - 12} ${l - 36} ${w - 4} C${l - 22} ${w - 2} ${l - 16} ${w + 6} ${l - 16} ${w + 12} Z`}
            fill="#FFD23F"
            strokeWidth={0}
          />
        </G>
      );
  }
}

function Tail({ id, r, b, color, accent }: { id: TailId; r: number; b: number; color: string; accent: string }) {
  switch (id) {
    case 'none':
      return null;
    case 'dragon':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path
            d={`M${r - 15} ${b - 38} C${r + 25} ${b - 32} ${r + 35} ${b - 52} ${r + 40} ${b - 70} C${r + 46} ${b - 44} ${r + 30} ${b - 8} ${r - 15} ${b - 12} Z`}
            fill={color}
          />
          <Path d={`M${r + 27} ${b - 64} L${r + 42} ${b - 90} L${r + 55} ${b - 63} Z`} fill={accent} />
        </G>
      );
    case 'fluffy':
      return (
        <G stroke={INK} strokeWidth={3}>
          <Circle cx={r + 14} cy={b - 44} r={13} fill={accent} />
          <Circle cx={r + 32} cy={b - 38} r={15} fill={accent} />
          <Circle cx={r + 20} cy={b - 24} r={18} fill={accent} />
        </G>
      );
    case 'curly':
      return (
        <Noodle
          d={`M${r - 12} ${b - 22} C${r + 30} ${b - 16} ${r + 42} ${b - 56} ${r + 22} ${b - 62} C${r + 6} ${b - 64} ${r + 6} ${b - 42} ${r + 22} ${b - 44}`}
          color={color}
        />
      );
    case 'fish':
      return (
        <Path
          d={`M${r - 14} ${b - 32} L${r + 36} ${b - 62} L${r + 26} ${b - 28} L${r + 38} ${b + 2} Z`}
          fill={accent}
          stroke={INK}
          strokeWidth={3}
          strokeLinejoin="round"
        />
      );
    case 'mermaid':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path d={`M${r - 15} ${b - 36} Q${r + 18} ${b - 34} ${r + 24} ${b - 54} L${r + 32} ${b - 50} Q${r + 28} ${b - 18} ${r - 15} ${b - 14} Z`} fill={color} />
          <Path
            d={`M${r + 28} ${b - 52} Q${r + 6} ${b - 70} ${r + 6} ${b - 86} Q${r + 24} ${b - 76} ${r + 30} ${b - 62} Q${r + 38} ${b - 80} ${r + 58} ${b - 82} Q${r + 50} ${b - 62} ${r + 28} ${b - 52} Z`}
            fill={accent}
          />
        </G>
      );
    case 'lightning':
      return (
        <Path
          d={`M${r - 12} ${b - 32} L${r + 22} ${b - 42} L${r + 12} ${b - 54} L${r + 46} ${b - 68} L${r + 28} ${b - 48} L${r + 38} ${b - 40} L${r - 12} ${b - 16} Z`}
          fill="#FFD23F"
          stroke={INK}
          strokeWidth={3}
          strokeLinejoin="round"
        />
      );
    case 'lion':
      return (
        <G>
          <Noodle d={`M${r - 12} ${b - 22} C${r + 20} ${b - 18} ${r + 30} ${b - 30} ${r + 30} ${b - 50}`} color={color} width={7} />
          <G fill={accent} stroke={INK} strokeWidth={2.5}>
            <Circle cx={r + 24} cy={b - 58} r={8} />
            <Circle cx={r + 36} cy={b - 58} r={8} />
            <Circle cx={r + 30} cy={b - 66} r={8} />
          </G>
        </G>
      );
    case 'star':
      return (
        <G>
          <Noodle d={`M${r - 12} ${b - 22} C${r + 20} ${b - 18} ${r + 26} ${b - 34} ${r + 28} ${b - 48}`} color={color} width={7} />
          <Path d={starPath(r + 30, b - 60, 15)} fill="#FFD23F" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        </G>
      );
    case 'comet':
      return (
        <G>
          <Noodle d={`M${r - 12} ${b - 24} C${r + 14} ${b - 24} ${r + 22} ${b - 40} ${r + 26} ${b - 54}`} color={color} width={7} />
          <G strokeLinecap="round" strokeWidth={6}>
            <Line x1={r + 40} y1={b - 72} x2={r + 66} y2={b - 78} stroke="#FF8FC7" />
            <Line x1={r + 44} y1={b - 64} x2={r + 70} y2={b - 60} stroke="#4CC9F0" />
            <Line x1={r + 40} y1={b - 56} x2={r + 62} y2={b - 42} stroke="#3DDC97" />
          </G>
          <Path d={starPath(r + 30, b - 64, 17)} fill="#FFE066" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        </G>
      );
    case 'peacock': {
      const bx = r - 6;
      const by = b - 34;
      return (
        <G stroke={INK} strokeWidth={2.5}>
          {[-80, -55, -30, -5, 20].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const fx = bx + Math.cos(rad) * 34;
            const fy = by + Math.sin(rad) * 34;
            const ex = bx + Math.cos(rad) * 50;
            const ey = by + Math.sin(rad) * 50;
            return (
              <G key={deg}>
                <Ellipse cx={fx} cy={fy} rx={26} ry={10} fill="#3DDC97" transform={`rotate(${deg} ${fx} ${fy})`} />
                <Circle cx={ex} cy={ey} r={8} fill="#2E86DE" />
                <Circle cx={ex} cy={ey} r={3.5} fill="#7B5CFF" strokeWidth={0} />
              </G>
            );
          })}
        </G>
      );
    }
  }
}

// ---------- Body parts ----------

function Pattern({ id, a, accent }: { id: PatternId; a: Anchors; accent: string }) {
  const spots: [number, number, number][] = [
    [62, a.mouthY - 2, 9],
    [140, a.mouthY + 8, 11],
    [80, a.bottom - 16, 7],
    [124, a.top + 16, 7],
    [70, a.top + 26, 6],
    [112, a.bottom - 12, 8],
  ];
  switch (id) {
    case 'none':
      return null;
    case 'spots':
      return (
        <G fill={accent} fillOpacity={0.75}>
          {spots.map(([x, y, r]) => (
            <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
          ))}
        </G>
      );
    case 'stripes': {
      const rows: number[] = [];
      for (let y = a.top + 6; y < a.bottom; y += 24) rows.push(y);
      return (
        <G fill={accent} fillOpacity={0.6}>
          {rows.map((y) => (
            <Rect key={y} x={0} y={y} width={200} height={9} />
          ))}
        </G>
      );
    }
    case 'belly': {
      const cy = (a.mouthY + a.bottom) / 2 + 8;
      return <Ellipse cx={100} cy={cy} rx={34} ry={(a.bottom - a.mouthY) / 2 + 2} fill={accent} fillOpacity={0.9} />;
    }
    case 'hearts':
      return (
        <G fill={accent} fillOpacity={0.85}>
          {spots.map(([x, y, r]) => (
            <Path key={`${x}-${y}`} d={heartPath(x, y, r * 1.4)} />
          ))}
        </G>
      );
    case 'stars':
      return (
        <G fill={accent} fillOpacity={0.85}>
          {spots.map(([x, y, r]) => (
            <Path key={`${x}-${y}`} d={starPath(x, y, r * 1.7)} />
          ))}
        </G>
      );
    case 'zigzag': {
      const zig = (y: number) => {
        let d = `M20 ${y}`;
        for (let x = 20; x < 180; x += 16) d += ` L${x + 8} ${y - 8} L${x + 16} ${y}`;
        return d;
      };
      return (
        <G stroke={accent} strokeWidth={6} fill="none" strokeLinejoin="round" strokeOpacity={0.8}>
          <Path d={zig(a.mouthY + 24)} />
          <Path d={zig(a.top + 20)} />
        </G>
      );
    }
    case 'patches':
      return (
        <G fill={accent} fillOpacity={0.8}>
          <Ellipse cx={58} cy={a.mouthY + 8} rx={22} ry={16} />
          <Ellipse cx={142} cy={a.top + 32} rx={20} ry={14} />
          <Ellipse cx={124} cy={a.bottom - 10} rx={18} ry={12} />
        </G>
      );
    case 'galaxy': {
      const cy = (a.top + a.bottom) / 2 + 10;
      return (
        <G>
          <Ellipse cx={100} cy={cy} rx={90} ry={30} fill="#1B1446" fillOpacity={0.55} transform={`rotate(-20 100 ${cy})`} />
          <Ellipse cx={100} cy={cy} rx={60} ry={13} fill="#FF8FC7" fillOpacity={0.45} transform={`rotate(-20 100 ${cy})`} />
          <G fill="#FFFFFF">
            {spots.map(([x, y, r]) => (
              <Path key={`${x}-${y}`} d={starPath(x, y, r * 0.75)} />
            ))}
            <Circle cx={92} cy={a.mouthY + 16} r={1.8} />
            <Circle cx={150} cy={a.top + 50} r={1.8} />
            <Circle cx={56} cy={a.bottom - 30} r={1.8} />
          </G>
        </G>
      );
    }
    case 'rainbow': {
      const cy = a.bottom + 26;
      return (
        <G fill="none" strokeWidth={11} strokeOpacity={0.9}>
          {['#FF6B6B', '#FF9F43', '#FFE066', '#3DDC97', '#4CC9F0', '#B39DFF'].map((c, i) => (
            <Circle key={c} cx={100} cy={cy} r={86 - i * 11} stroke={c} />
          ))}
        </G>
      );
    }
  }
}

/** Legs are drawn behind the body. Returns where the ground shadow goes. */
function legsGround(id: LegsId, b: number): number {
  if (id === 'tall') return b + 22;
  if (id === 'none' || id === 'tentacles') return b + 20;
  if (id === 'wheels') return b + 18;
  return b + 10;
}

function Legs({ id, b, color, accent }: { id: LegsId; b: number; color: string; accent: string }) {
  switch (id) {
    case 'none':
      return null;
    case 'round':
      return (
        <G fill={color} stroke={INK} strokeWidth={STROKE - 1}>
          <Ellipse cx={76} cy={b + 2} rx={16} ry={9} />
          <Ellipse cx={124} cy={b + 2} rx={16} ry={9} />
        </G>
      );
    case 'tall':
      return (
        <G fill={color} stroke={INK} strokeWidth={STROKE - 1}>
          <Rect x={72} y={b - 14} width={12} height={30} rx={5} />
          <Rect x={116} y={b - 14} width={12} height={30} rx={5} />
          <Ellipse cx={74} cy={b + 16} rx={14} ry={7} />
          <Ellipse cx={126} cy={b + 16} rx={14} ry={7} />
        </G>
      );
    case 'paws':
      return (
        <G>
          <G fill={color} stroke={INK} strokeWidth={STROKE - 1}>
            <Ellipse cx={74} cy={b + 3} rx={20} ry={11} />
            <Ellipse cx={126} cy={b + 3} rx={20} ry={11} />
          </G>
          <G stroke={INK} strokeWidth={2} strokeLinecap="round">
            {[66, 74, 82, 118, 126, 134].map((x) => (
              <Line key={x} x1={x} y1={b + 7} x2={x} y2={b + 12} />
            ))}
          </G>
        </G>
      );
    case 'tentacles':
      return (
        <G>
          {[66, 88, 112, 134].map((x, i) => (
            <Noodle key={x} d={`M${x} ${b - 8} Q${x + (i < 2 ? -8 : 8)} ${b + 6} ${x + (i < 2 ? 2 : -2)} ${b + 16}`} color={color} width={8} />
          ))}
        </G>
      );
    case 'wheels':
      return (
        <G>
          <Rect x={70} y={b} width={60} height={8} rx={4} fill="#A0A4B8" stroke={INK} strokeWidth={2.5} />
          {[74, 126].map((x) => (
            <G key={x}>
              <Circle cx={x} cy={b + 6} r={13} fill={INK} />
              <Circle cx={x} cy={b + 6} r={5} fill={accent} />
            </G>
          ))}
        </G>
      );
  }
}

/** Draws the left arm (raised for 'wave'); the caller mirrors it for the right side. */
function Arm({ id, l, y, color, accent }: { id: ArmsId; l: number; y: number; color: string; accent: string }) {
  switch (id) {
    case 'none':
      return null;
    case 'stubby':
      return <Ellipse cx={l - 4} cy={y} rx={15} ry={9} fill={color} stroke={INK} strokeWidth={3} transform={`rotate(-30 ${l - 4} ${y})`} />;
    case 'long':
      return (
        <G>
          <Noodle d={`M${l + 8} ${y} C${l - 18} ${y + 4} ${l - 28} ${y + 18} ${l - 26} ${y + 32}`} color={color} width={7} />
          <Circle cx={l - 26} cy={y + 36} r={7} fill={color} stroke={INK} strokeWidth={3} />
        </G>
      );
    case 'wave':
      return (
        <G>
          <Noodle d={`M${l + 8} ${y} C${l - 14} ${y - 4} ${l - 26} ${y - 22} ${l - 24} ${y - 40}`} color={color} width={7} />
          <Circle cx={l - 24} cy={y - 44} r={7} fill={color} stroke={INK} strokeWidth={3} />
        </G>
      );
    case 'claws':
      return (
        <G stroke={INK} strokeLinejoin="round">
          <Noodle d={`M${l + 8} ${y} L${l - 14} ${y + 4}`} color={color} width={8} />
          <Path
            d={`M${l - 12} ${y + 4} C${l - 30} ${y - 26} ${l - 58} ${y - 10} ${l - 50} ${y + 12} L${l - 36} ${y + 2} L${l - 46} ${y - 6} C${l - 34} ${y - 12} ${l - 24} ${y - 4} ${l - 20} ${y + 6} C${l - 28} ${y + 18} ${l - 44} ${y + 26} ${l - 48} ${y + 16} L${l - 34} ${y + 12} Z`}
            fill={accent}
            strokeWidth={3}
          />
        </G>
      );
    case 'tentacle':
      return (
        <Noodle
          d={`M${l + 8} ${y} C${l - 20} ${y - 10} ${l - 30} ${y + 18} ${l - 18} ${y + 28} C${l - 10} ${y + 34} ${l - 22} ${y + 42} ${l - 30} ${y + 36}`}
          color={color}
          width={7}
        />
      );
    case 'robot':
      return (
        <G stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Rect x={l - 22} y={y - 6} width={30} height={12} rx={4} fill="#A0A4B8" />
          <Rect x={l - 32} y={y + 2} width={12} height={22} rx={4} fill="#A0A4B8" />
          <Circle cx={l - 26} cy={y} r={7} fill={accent} />
          <Path d={`M${l - 30} ${y + 24} L${l - 38} ${y + 36} M${l - 22} ${y + 24} L${l - 14} ${y + 36}`} fill="none" strokeWidth={4} strokeLinecap="round" />
        </G>
      );
  }
}

/** Worn on top of everything else. */
function Accessory({ id, a, color, clipId }: { id: AccessoryId; a: Anchors; color: string; clipId: string }) {
  const t = a.top;
  const y = a.eyeY;
  switch (id) {
    case 'none':
      return null;
    case 'glasses':
      return (
        <G stroke={INK} strokeWidth={4} fill="#FFFFFF" fillOpacity={0.15}>
          <Circle cx={78} cy={y} r={18} />
          <Circle cx={122} cy={y} r={18} />
          <Path d={`M96 ${y - 2} Q100 ${y - 6} 104 ${y - 2}`} fill="none" />
          <Circle cx={78} cy={y} r={18} stroke={color} strokeWidth={2} fill="none" />
          <Circle cx={122} cy={y} r={18} stroke={color} strokeWidth={2} fill="none" />
        </G>
      );
    case 'sunglasses':
      return (
        <G>
          <Rect x={58} y={y - 12} width={38} height={24} rx={9} fill={INK} />
          <Rect x={104} y={y - 12} width={38} height={24} rx={9} fill={INK} />
          <Line x1={94} y1={y - 6} x2={106} y2={y - 6} stroke={INK} strokeWidth={4} />
          <Line x1={64} y1={y - 5} x2={74} y2={y - 8} stroke={color} strokeWidth={3} strokeLinecap="round" />
          <Line x1={110} y1={y - 5} x2={120} y2={y - 8} stroke={color} strokeWidth={3} strokeLinecap="round" />
        </G>
      );
    case 'bow':
      return (
        <G fill={color} stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path d={`M128 ${t + 14} L108 ${t} L110 ${t + 28} Z`} />
          <Path d={`M128 ${t + 14} L148 ${t} L146 ${t + 28} Z`} />
          <Circle cx={128} cy={t + 14} r={6} />
        </G>
      );
    case 'partyhat':
      return (
        <G>
          <Path d={`M82 ${t + 10} L100 ${t - 38} L118 ${t + 10} Z`} fill={color} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <Circle cx={94} cy={t - 4} r={3} fill="#FFFFFF" />
          <Circle cx={104} cy={t - 18} r={3} fill="#FFFFFF" />
          <Circle cx={106} cy={t + 2} r={3} fill="#FFFFFF" />
          <Circle cx={100} cy={t - 40} r={6} fill="#FFE066" stroke={INK} strokeWidth={2.5} />
        </G>
      );
    case 'bowtie': {
      const by = a.mouthY + 26;
      return (
        <G fill={color} stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <Path d={`M100 ${by} L78 ${by - 13} L78 ${by + 13} Z`} />
          <Path d={`M100 ${by} L122 ${by - 13} L122 ${by + 13} Z`} />
          <Circle cx={100} cy={by} r={6} />
        </G>
      );
    }
    case 'scarf': {
      const sy = a.mouthY + 18;
      return (
        <G>
          <G clipPath={`url(#${clipId})`}>
            <Rect x={0} y={sy} width={200} height={14} fill={color} />
            <Line x1={0} y1={sy} x2={200} y2={sy} stroke={INK} strokeWidth={3} />
            <Line x1={0} y1={sy + 14} x2={200} y2={sy + 14} stroke={INK} strokeWidth={3} />
          </G>
          <Rect x={116} y={sy + 6} width={15} height={32} rx={4} fill={color} stroke={INK} strokeWidth={3} transform={`rotate(-12 116 ${sy + 6})`} />
        </G>
      );
    }
    case 'flower':
      return (
        <G stroke={INK} strokeWidth={2.5}>
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return <Circle key={deg} cx={128 + 9 * Math.cos(rad)} cy={t + 10 + 9 * Math.sin(rad)} r={7} fill={color} />;
          })}
          <Circle cx={128} cy={t + 10} r={6} fill="#FFD23F" />
        </G>
      );
    case 'headphones':
      return (
        <G>
          <Path d={`M54 ${y} C54 ${t - 34} 146 ${t - 34} 146 ${y}`} stroke={INK} strokeWidth={7} fill="none" strokeLinecap="round" />
          <Rect x={42} y={y - 14} width={18} height={30} rx={8} fill={color} stroke={INK} strokeWidth={3} />
          <Rect x={140} y={y - 14} width={18} height={30} rx={8} fill={color} stroke={INK} strokeWidth={3} />
        </G>
      );
    case 'cape': {
      // The cape itself hangs behind the body (see CapeBack); this is the clasp in front.
      const cy = a.mouthY + 22;
      return (
        <G stroke={INK} strokeWidth={2.5} strokeLinejoin="round">
          <Path d={`M76 ${cy - 8} L100 ${cy} L84 ${cy + 6} Z`} fill={color} />
          <Path d={`M124 ${cy - 8} L100 ${cy} L116 ${cy + 6} Z`} fill={color} />
          <Circle cx={100} cy={cy} r={6} fill="#FFC93C" />
        </G>
      );
    }
    case 'medal': {
      const my = a.mouthY + 14;
      return (
        <G stroke={INK} strokeWidth={2.5} strokeLinejoin="round">
          <Path d={`M84 ${my} L96 ${my + 22} L104 ${my + 22} L92 ${my} Z`} fill={color} />
          <Path d={`M116 ${my} L104 ${my + 22} L96 ${my + 22} L108 ${my} Z`} fill={color} />
          <Circle cx={100} cy={my + 32} r={12} fill="#FFC93C" />
          <Path d={starPath(100, my + 32, 7)} fill="#FFF1A8" strokeWidth={0} />
        </G>
      );
    }
  }
}

function CapeBack({ a, color }: { a: Anchors; color: string }) {
  const r = 200 - a.left;
  return (
    <Path
      d={`M${a.left + 10} ${a.mouthY + 10} Q100 ${a.mouthY} ${r - 10} ${a.mouthY + 10} L${r + 24} ${a.bottom + 10} Q100 ${a.bottom + 22} ${a.left - 24} ${a.bottom + 10} Z`}
      fill={color}
      stroke={INK}
      strokeWidth={3}
      strokeLinejoin="round"
    />
  );
}

type Props = {
  look: CreatureLook;
  size: number;
  /** 'face' zooms in on the face, so small face differences are easy to see. */
  focus?: 'full' | 'face';
};

export function CreatureView({ look, size, focus = 'full' }: Props) {
  const clipId = 'body' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const a = BODY[look.body];
  const right = 200 - a.left;
  const noseY = (a.eyeY + a.mouthY) / 2 + 3;

  const faceCenter = (a.eyeY + a.mouthY) / 2;
  const view = focus === 'face' ? { x: 36, y: faceCenter - 64, w: 128, h: 128 } : FULL_VIEW;
  // 'wave' raises the left arm; the right arm then hangs down normally.
  const rightArm: ArmsId = look.arms === 'wave' ? 'long' : look.arms;

  const sizes = look.sizes;
  const eyeScale = scaleAround(sizes.eyes, 100, a.eyeY);
  const wingScale = scaleAround(sizes.wings, a.left + 10, a.wingY);
  const armScale = scaleAround(sizes.arms, a.armL + 8, a.armY);
  const topScale = scaleAround(sizes.top, 100, a.top + 10);
  const glasses = look.accessory === 'glasses' || look.accessory === 'sunglasses';
  // Hats sit on the head, so they are drawn in front of the body; horns and ears grow from behind it.
  const topInFront = look.top === 'crown' || look.top === 'wizard';
  const shineId = 'shine' + clipId;
  // A shiny color is a gradient; parts accept it like any other color.
  const color = look.shine ? `url(#${shineId})` : look.color;

  return (
    <Svg width={size} height={(size * view.h) / view.w} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}>
      <Defs>
        <ClipPath id={clipId}>
          <Path d={a.path} />
        </ClipPath>
        {look.shine && (
          <LinearGradient id={shineId} gradientUnits="userSpaceOnUse" x1={40} y1={30} x2={160} y2={200}>
            {SHINE_STOPS[look.shine].map((c, i, all) => (
              <Stop key={i} offset={i / (all.length - 1)} stopColor={c} />
            ))}
          </LinearGradient>
        )}
      </Defs>

      <Ellipse
        cx={100}
        cy={legsGround(look.legs, a.bottom)}
        rx={look.legs === 'none' ? 44 : 62}
        ry={7}
        fill={INK}
        fillOpacity={look.legs === 'none' ? 0.07 : 0.1}
      />
      <G transform={scaleAround(sizes.tail, right - 10, a.bottom - 25)}>
        <Tail id={look.tail} r={right} b={a.bottom} color={color} accent={look.accent} />
      </G>
      <G transform={wingScale}>
        <Wing id={look.wings} l={a.left} w={a.wingY} color={color} accent={look.accent} />
      </G>
      <G transform={MIRROR}>
        <G transform={wingScale}>
          <Wing id={look.wings} l={a.left} w={a.wingY} color={color} accent={look.accent} />
        </G>
      </G>
      <G transform={armScale}>
        <Arm id={look.arms} l={a.armL} y={a.armY} color={color} accent={look.accent} />
      </G>
      <G transform={MIRROR}>
        <G transform={armScale}>
          <Arm id={rightArm} l={a.armL} y={a.armY} color={color} accent={look.accent} />
        </G>
      </G>
      {look.accessory === 'cape' && <CapeBack a={a} color={look.extra} />}
      {!topInFront && (
        <G transform={topScale}>
          <Top id={look.top} t={a.top} color={color} accent={look.accent} />
        </G>
      )}
      <Legs id={look.legs} b={a.bottom} color={color} accent={look.accent} />

      <Path d={a.path} fill={color} />
      <G clipPath={`url(#${clipId})`}>
        <Pattern id={look.pattern} a={a} accent={look.accent} />
        {look.shine === 'galaxy' && (
          <G fill="#FFFFFF">
            {[[64, 0.3], [132, 0.45], [96, 0.7], [150, 0.8], [58, 0.85], [118, 0.2]].map(([x, k]) => (
              <Circle key={x} cx={x} cy={a.top + (a.bottom - a.top) * k} r={2.2} />
            ))}
          </G>
        )}
        <Ellipse cx={72} cy={a.top + 24} rx={26} ry={16} fill="#FFFFFF" fillOpacity={0.28} transform={`rotate(-25 72 ${a.top + 24})`} />
      </G>
      <Path d={a.path} fill="none" stroke={INK} strokeWidth={STROKE} strokeLinejoin="round" />

      <Cheeks id={look.cheeks} y={a.mouthY - 6} />
      {/* Brows (and glasses, below) grow with the eyes, so the face stays together. */}
      <G transform={eyeScale}>
        <Eyes id={look.eyes} y={a.eyeY} iris={look.eye} />
        <Brows id={look.brows} y={browY(look.eyes, a.eyeY)} single={look.eyes === 'one'} />
      </G>
      <G transform={scaleAround(sizes.mouth, 100, a.mouthY + 6)}>
        <Mouth id={look.mouth} y={a.mouthY} />
      </G>
      <G transform={scaleAround(sizes.nose, 100, noseY)}>
        <Nose id={look.nose} y={noseY} />
      </G>
      {topInFront && (
        <G transform={topScale}>
          <Top id={look.top} t={a.top} color={color} accent={look.accent} />
        </G>
      )}
      <G transform={glasses ? eyeScale : undefined}>
        <Accessory id={look.accessory} a={a} color={look.extra} clipId={clipId} />
      </G>
    </Svg>
  );
}
