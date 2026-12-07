import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** The home screen's line icons (white strokes on a colored button). */
export type HomeIcon = 'games' | 'creature' | 'draw' | 'music' | 'code' | 'play' | 'gear' | 'star' | 'gallery' | 'quests';

export function Icon({ name, size = 40, color = '#FFFFFF' }: { name: HomeIcon; size?: number; color?: string }) {
  const stroke = { stroke: color, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'games' && (
        <>
          <Rect x={2.5} y={7} width={19} height={11} rx={5.5} {...stroke} />
          <Path d="M7.5 10.5v4M5.5 12.5h4" {...stroke} />
          <Circle cx={15.5} cy={11.5} r={1.1} fill={color} />
          <Circle cx={18} cy={13.5} r={1.1} fill={color} />
        </>
      )}
      {name === 'creature' && (
        <>
          <Circle cx={12} cy={13.5} r={7.5} {...stroke} />
          <Path d="M7 8L5.5 3.5 9.5 6.5M17 8l1.5-4.5-4 3" {...stroke} />
          <Circle cx={9.5} cy={12.5} r={1.2} fill={color} />
          <Circle cx={14.5} cy={12.5} r={1.2} fill={color} />
          <Path d="M9.5 16q2.5 2 5 0" {...stroke} />
        </>
      )}
      {name === 'draw' && (
        <>
          <Path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 013 3L8 18.5z" {...stroke} />
          <Path d="M13.5 7l3 3" {...stroke} />
        </>
      )}
      {name === 'music' && (
        <>
          <Path d="M9 18V5l11-2v13" {...stroke} />
          <Circle cx={6.5} cy={18} r={2.5} {...stroke} />
          <Circle cx={17.5} cy={16} r={2.5} {...stroke} />
        </>
      )}
      {name === 'code' && (
        <>
          <Rect x={3} y={4} width={8} height={7} rx={2} {...stroke} />
          <Rect x={13} y={13} width={8} height={7} rx={2} {...stroke} />
          <Path d="M7 11v3a2 2 0 002 2h4" {...stroke} />
        </>
      )}
      {name === 'play' && <Path d="M7 4.5v15l12.5-7.5z" fill="#FFFFFF" stroke="#7A4200" strokeWidth={1.4} strokeLinejoin="round" />}
      {name === 'gear' && (
        <>
          <Circle cx={12} cy={12} r={3.2} {...stroke} strokeWidth={2} />
          <Path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" {...stroke} strokeWidth={2} />
        </>
      )}
      {name === 'star' && (
        <Path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#FFC93C" stroke="#E0A400" strokeWidth={1.2} strokeLinejoin="round" />
      )}
      {name === 'gallery' && (
        <>
          <Rect x={3} y={4.5} width={18} height={15} rx={3} {...stroke} strokeWidth={2} />
          <Circle cx={9} cy={10} r={1.8} {...stroke} strokeWidth={2} />
          <Path d="M4 17.5l5-4.5 4 3.5 3-2.5 4 3.5" {...stroke} strokeWidth={2} />
        </>
      )}
      {name === 'quests' && (
        <>
          <Rect x={4} y={4} width={16} height={17} rx={3} {...stroke} strokeWidth={2} />
          <Path d="M8 2.5v3M16 2.5v3M8.5 13l2.5 2.5 4.5-5" {...stroke} strokeWidth={2} />
        </>
      )}
    </Svg>
  );
}
