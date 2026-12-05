import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TranslationKey } from '@/i18n';
import { colors, fonts } from '@/theme';
import { G_CATEGORY, HAT_EMOJI, KIND_CAT, KIND_EMOJI } from './blocks';
import { chipText, templateParts, type EditorCtx } from './labels';
import { HAT_H, ROW_H } from './layout';
import type { GBlock, Hat } from './types';

type Props = {
  owner: GBlock | Hat;
  ctx: EditorCtx;
  /** Tapping a chip; without it chips are just labels (in the drawer, or while dragging). */
  onChip?: (field: string) => void;
  selected?: boolean;
  running?: boolean;
  compact?: boolean;
};

export const isHat = (o: GBlock | Hat): o is Hat => 'e' in o;

export function faceColor(o: GBlock | Hat): string {
  return isHat(o) ? G_CATEGORY.events.color : G_CATEGORY[KIND_CAT[o.kind]].color;
}

export const BlockFace = memo(function BlockFace({ owner, ctx, onChip, selected, running, compact }: Props) {
  const hat = isHat(owner);
  const key = (hat ? `game.h.${owner.e}` : `game.b.${owner.kind}`) as TranslationKey;
  const parts = templateParts(ctx.t(key));
  const emoji = hat ? HAT_EMOJI[owner.e] : KIND_EMOJI[owner.kind];
  const color = faceColor(owner);

  return (
    <View
      style={[s.face, hat ? s.hat : null, { backgroundColor: color, height: compact ? 40 : hat ? HAT_H : ROW_H }, selected && s.selected, running && s.running]}
    >
      <Text style={[s.emoji, compact && s.emojiCompact]}>{emoji}</Text>
      {parts.map((p, i) =>
        p.field ? (
          <Chip key={i} owner={owner} field={p.field} ctx={ctx} onPress={onChip ? () => onChip(p.field!) : undefined} compact={compact} />
        ) : (
          <Text key={i} style={[s.text, compact && s.textCompact]} numberOfLines={1}>
            {p.text}
          </Text>
        ),
      )}
    </View>
  );
});

function Chip({ owner, field, ctx, onPress, compact }: { owner: GBlock | Hat; field: string; ctx: EditorCtx; onPress?: () => void; compact?: boolean }) {
  const isColor = field === 'color';
  const label = chipText(ctx, owner, field);
  const style = [
    s.chip,
    compact && s.chipCompact,
    field === 'cond' && s.cond,
    isColor && { backgroundColor: (owner as { color: string }).color, minWidth: 30 },
  ];
  if (!onPress)
    return (
      <View style={style}>
        <Text style={[s.chipText, compact && s.textCompact]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    );
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => [style, pressed && s.pressed]} accessibilityRole="button">
      <Text style={s.chipText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  hat: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 2 },
  selected: { borderColor: colors.ink, borderWidth: 3 },
  running: { borderColor: '#FFF36B', borderWidth: 4 },
  emoji: { fontSize: 20 },
  emojiCompact: { fontSize: 17 },
  text: { fontSize: 15, fontFamily: fonts.bold, color: '#FFFFFF' },
  textCompact: { fontSize: 13 },
  chip: { backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, minWidth: 28, alignItems: 'center', maxWidth: 180 },
  chipCompact: { paddingHorizontal: 6, paddingVertical: 1 },
  cond: { borderRadius: 8, backgroundColor: '#EAF6FF' },
  chipText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  pressed: { transform: [{ scale: 0.92 }] },
});
