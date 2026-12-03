import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { CreatureView } from '@/creatures/CreatureView';
import type { CreatureLook } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius } from '@/theme';
import { Bubble } from './PageCanvas';
import type { PhotoSource } from './photos';
import { ShapeView } from './shapes';
import { EMOJI_GROUP_ICON, EMOJI_GROUPS, INK_COLORS, SHAPES, type EmojiGroupId, type StickerContent } from './types';

type Category = 'creatures' | 'bubble' | 'shapes' | 'photo' | 'treasure' | EmojiGroupId;

const EMOJI_GROUP_IDS = Object.keys(EMOJI_GROUPS) as EmojiGroupId[];

type Props = {
  creatures: { id: string; look: CreatureLook }[];
  /** Emoji from sticker packs opened in the Treasure Chest. */
  treasure: string[];
  onAdd: (sticker: StickerContent) => void;
  onPhoto: (source: PhotoSource, asBackground: boolean) => void;
  photoBusy: boolean;
  /** Color for new shapes, shared with the shape color row. */
  shapeColor: string;
  onShapeColor: (color: string) => void;
};

/** Everything a child can put on a page, in tabs so a long list stays easy to browse. */
export function StickerTray({ creatures, treasure, onAdd, onPhoto, photoBusy, shapeColor, onShapeColor }: Props) {
  const { t } = useAppStore();
  const [category, setCategory] = useState<Category>('creatures');
  const [photoAsBackground, setPhotoAsBackground] = useState(false);

  const tabs: [Category, string][] = [
    ['creatures', '🐲'],
    ['bubble', '💬'],
    ['shapes', '⭐'],
    ['photo', '📷'],
    ...EMOJI_GROUP_IDS.map((g): [Category, string] => [g, EMOJI_GROUP_ICON[g]]),
    ...(treasure.length > 0 ? [['treasure', '🎁'] as [Category, string]] : []),
  ];

  let content;
  if (category === 'creatures') {
    content = (
      <View style={s.grid}>
        {creatures.map((c) => (
          <Pressable key={c.id} onPress={() => onAdd({ kind: 'creature', look: c.look })} style={({ pressed }) => [s.creature, pressed && s.pressed]}>
            <CreatureView look={c.look} size={70} />
          </Pressable>
        ))}
      </View>
    );
  } else if (category === 'bubble') {
    content = (
      <View style={s.grid}>
        {[false, true].map((flip) => (
          <Pressable
            key={String(flip)}
            onPress={() => onAdd({ kind: 'bubble', text: '', flip })}
            style={({ pressed }) => [s.bubbleItem, pressed && s.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t('editor.addBubble')}
          >
            <Bubble text={t('editor.bubblePlaceholder')} flip={flip} w={120} h={76} f={1.1} />
          </Pressable>
        ))}
      </View>
    );
  } else if (category === 'shapes') {
    content = (
      <>
        <Text style={s.hint}>{t('editor.pickColor')}</Text>
        <ColorRow value={shapeColor} onChange={onShapeColor} />
        <View style={s.grid}>
          {SHAPES.map((shape) => (
            <Pressable key={shape} onPress={() => onAdd({ kind: 'shape', shape, color: shapeColor })} style={({ pressed }) => [s.item, pressed && s.pressed]}>
              <ShapeView shape={shape} color={shapeColor} size={38} />
            </Pressable>
          ))}
        </View>
      </>
    );
  } else if (category === 'photo') {
    content = (
      <>
        <Text style={s.hint}>{t('editor.photoWhere')}</Text>
        <View style={s.toggle}>
          {[false, true].map((bg) => (
            <Pressable key={String(bg)} onPress={() => setPhotoAsBackground(bg)} style={[s.toggleItem, photoAsBackground === bg && s.toggleActive]}>
              <Text style={[s.toggleText, photoAsBackground === bg && s.toggleTextActive]}>
                {bg ? `🖼️ ${t('editor.asBackground')}` : `🏷️ ${t('editor.asSticker')}`}
              </Text>
            </Pressable>
          ))}
        </View>
        <PhotoButtons onPhoto={(source) => onPhoto(source, photoAsBackground)} busy={photoBusy} />
      </>
    );
  } else {
    const list = category === 'treasure' ? treasure : EMOJI_GROUPS[category];
    content = (
      <View style={s.grid}>
        {list.map((emoji) => (
          <Pressable key={emoji} onPress={() => onAdd({ kind: 'emoji', emoji })} style={({ pressed }) => [s.item, pressed && s.pressed]}>
            <Text style={s.emoji}>{emoji}</Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <View style={s.wrap}>
      <View style={s.tabs}>
        {tabs.map(([id, icon]) => (
          <Pressable
            key={id}
            onPress={() => setCategory(id)}
            style={[s.tab, category === id && s.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: category === id }}
          >
            <Text style={s.tabIcon}>{icon}</Text>
            <Text style={[s.tabText, category === id && s.tabTextActive]}>{t(`cat.${id}` as TranslationKey)}</Text>
          </Pressable>
        ))}
      </View>
      {content}
    </View>
  );
}

export function ColorRow({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <View style={s.colors}>
      {INK_COLORS.map((c) => (
        <Pressable key={c} onPress={() => onChange(c)} style={[s.swatch, { backgroundColor: c }, value === c && s.swatchSelected]} accessibilityRole="button" />
      ))}
    </View>
  );
}

export function PhotoButtons({ onPhoto, busy }: { onPhoto: (source: PhotoSource) => void; busy: boolean }) {
  const { t } = useAppStore();
  if (busy) return <ActivityIndicator size="large" color={colors.primary} style={s.busy} />;
  return (
    <View style={s.photoRow}>
      <Pressable onPress={() => onPhoto('library')} style={({ pressed }) => [s.photoButton, { backgroundColor: colors.sky }, pressed && s.pressed]} accessibilityRole="button">
        <Text style={s.photoEmoji}>🖼️</Text>
        <Text style={s.photoText}>{t('editor.gallery')}</Text>
      </Pressable>
      <Pressable onPress={() => onPhoto('camera')} style={({ pressed }) => [s.photoButton, { backgroundColor: colors.pink }, pressed && s.pressed]} accessibilityRole="button">
        <Text style={s.photoEmoji}>📸</Text>
        <Text style={s.photoText}>{t('editor.camera')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 38, borderRadius: 999, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabIcon: { fontSize: 18 },
  tabText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  tabTextActive: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: { width: 54, height: 54, borderRadius: 14, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.line },
  creature: { backgroundColor: colors.card, borderRadius: radius.sm, padding: 4, borderWidth: 2, borderColor: colors.line },
  bubbleItem: { padding: 8, borderRadius: radius.sm, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line },
  emoji: { fontSize: 30 },
  hint: { fontSize: 16, fontFamily: fonts.semibold, color: colors.inkSoft },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: colors.line },
  swatchSelected: { borderColor: colors.ink, borderWidth: 4, transform: [{ scale: 1.12 }] },
  toggle: { flexDirection: 'row', gap: 8 },
  toggleItem: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 3, borderColor: colors.line },
  toggleActive: { borderColor: colors.primary, backgroundColor: '#F1ECFF' },
  toggleText: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  toggleTextActive: { color: colors.primary },
  photoRow: { flexDirection: 'row', gap: 10 },
  photoButton: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 14, borderRadius: radius.md, borderBottomWidth: 4, borderBottomColor: 'rgba(0,0,0,0.15)' },
  photoEmoji: { fontSize: 30 },
  photoText: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  busy: { paddingVertical: 20 },
  pressed: { transform: [{ scale: 0.94 }] },
});
