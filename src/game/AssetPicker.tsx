import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg from 'react-native-svg';

import { CreatureView } from '@/creatures/CreatureView';
import type { Creature } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { PageCanvas } from '@/stories/PageCanvas';
import { SCENE_BASE, SceneArt } from '@/stories/scenes';
import { EMOJI_GROUPS, EMOJI_GROUP_ICON, PAGE_BGS, SCENES, type EmojiGroupId, type Story } from '@/stories/types';
import { colors, fonts, radius } from '@/theme';
import { SpriteImage } from './GameStage';
import { pageWithoutCharacters, stickerLook } from './storyLink';
import type { Backdrop, DistOmit, SpriteLook } from './types';

type T = (key: TranslationKey, params?: Record<string, string>) => string;
type Props = {
  mode: 'sprite' | 'backdrop' | null;
  creatures: Creature[];
  stories: Story[];
  t: T;
  onSprite: (look: SpriteLook, name: string) => void;
  onBackdrop: (backdrop: DistOmit<Backdrop, 'id'>) => void;
  onClose: () => void;
};

const MORE_COLORS = ['#CDEBB0', '#BDE0FE', '#FFD6A5', '#FDFFB6', '#1B1340', '#000000'];

export function AssetPicker({ mode, creatures, stories, t, onSprite, onBackdrop, onClose }: Props) {
  const [tab, setTab] = useState<string>('first');
  if (!mode) return null;

  const spriteTabs = [
    { id: 'creatures', label: `🧪 ${t('game.add.creatures')}` },
    ...(Object.keys(EMOJI_GROUPS) as EmojiGroupId[]).map((g) => ({ id: `emoji:${g}`, label: EMOJI_GROUP_ICON[g] })),
    { id: 'stories', label: `📖 ${t('game.add.stories')}` },
  ];
  const backdropTabs = [
    { id: 'scenes', label: `🏞️ ${t('game.add.scenes')}` },
    { id: 'colors', label: `🎨 ${t('game.add.colors')}` },
    { id: 'stories', label: `📖 ${t('game.add.stories')}` },
  ];
  const tabs = mode === 'sprite' ? spriteTabs : backdropTabs;
  const current = tabs.some((x) => x.id === tab) ? tab : tabs[0].id;

  // Characters found on story pages: the hero copies, stickers and photos.
  const storyLooks: { key: string; look: SpriteLook; name: string }[] = [];
  for (const story of stories) {
    for (const page of story.pages) {
      for (const st of page.stickers) {
        const look = stickerLook(st);
        if (look) storyLooks.push({ key: st.id, look, name: st.kind === 'creature' ? story.hero.name : '' });
      }
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.title}>{mode === 'sprite' ? `＋ ${t('game.addSprite')}` : `＋ ${t('game.addBackdrop')}`}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs} style={s.tabsScroll}>
            {tabs.map((x) => (
              <Pressable key={x.id} onPress={() => setTab(x.id)} style={[s.tab, current === x.id && s.tabOn]} accessibilityRole="tab">
                <Text style={[s.tabText, current === x.id && s.tabTextOn]}>{x.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView contentContainerStyle={s.grid}>
            {mode === 'sprite' &&
              current === 'creatures' &&
              (creatures.length === 0 ? (
                <Text style={s.empty}>{t('game.add.noCreatures')}</Text>
              ) : (
                creatures.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => onSprite({ kind: 'creature', creatureId: c.id }, c.name)}
                    style={({ pressed }) => [s.cell, pressed && s.pressed]}
                    accessibilityRole="button"
                  >
                    <CreatureView look={c.look} size={64} />
                    <Text style={s.cellText} numberOfLines={1}>
                      {c.name}
                    </Text>
                  </Pressable>
                ))
              ))}
            {mode === 'sprite' &&
              current.startsWith('emoji:') &&
              EMOJI_GROUPS[current.slice(6) as EmojiGroupId].map((e) => (
                <Pressable
                  key={e}
                  onPress={() => onSprite({ kind: 'emoji', emoji: e }, '')}
                  style={({ pressed }) => [s.cell, s.emojiCell, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={s.emoji}>{e}</Text>
                </Pressable>
              ))}
            {mode === 'sprite' &&
              current === 'stories' &&
              (storyLooks.length === 0 ? (
                <Text style={s.empty}>{t('game.add.noStoryChars')}</Text>
              ) : (
                storyLooks.map((x) => (
                  <Pressable
                    key={x.key}
                    onPress={() => onSprite(x.look, x.name)}
                    style={({ pressed }) => [s.cell, pressed && s.pressed]}
                    accessibilityRole="button"
                  >
                    <SpriteImage look={x.look} width={56} creatures={creatures} />
                  </Pressable>
                ))
              ))}
            {mode === 'backdrop' &&
              current === 'scenes' &&
              SCENES.map((scene) => (
                <Pressable
                  key={scene}
                  onPress={() => onBackdrop({ kind: 'scene', scene })}
                  style={({ pressed }) => [s.thumb, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <View style={[s.thumbArt, { backgroundColor: SCENE_BASE[scene] }]}>
                    <Svg width={120} height={90} viewBox="0 0 300 225">
                      <SceneArt scene={scene} />
                    </Svg>
                  </View>
                  <Text style={s.cellText}>{t(`scene.${scene}`)}</Text>
                </Pressable>
              ))}
            {mode === 'backdrop' &&
              current === 'colors' &&
              [...PAGE_BGS, ...MORE_COLORS].map((c) => (
                <Pressable
                  key={c}
                  onPress={() => onBackdrop({ kind: 'color', color: c })}
                  style={({ pressed }) => [s.thumb, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <View style={[s.thumbArt, { backgroundColor: c }]} />
                </Pressable>
              ))}
            {mode === 'backdrop' &&
              current === 'stories' &&
              (stories.length === 0 ? (
                <Text style={s.empty}>{t('game.add.noStories')}</Text>
              ) : (
                stories.flatMap((story) =>
                  story.pages.map((page, i) => (
                    <Pressable
                      key={page.id}
                      onPress={() => onBackdrop({ kind: 'page', storyId: story.id, pageId: page.id })}
                      style={({ pressed }) => [s.thumb, pressed && s.pressed]}
                      accessibilityRole="button"
                    >
                      <View style={s.thumbArt} pointerEvents="none">
                        <PageCanvas page={pageWithoutCharacters(page)} width={120} />
                      </View>
                      <Text style={s.cellText} numberOfLines={1}>
                        {story.title} · {i + 1}
                      </Text>
                    </Pressable>
                  )),
                )
              ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(43,45,66,0.45)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center', maxHeight: '85%' },
  title: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink, marginBottom: 8 },
  tabsScroll: { flexGrow: 0, marginBottom: 10 },
  tabs: { gap: 6 },
  tab: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 2, borderColor: colors.line },
  tabOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  tabTextOn: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 10 },
  cell: { width: 88, alignItems: 'center', padding: 6, borderRadius: 14, backgroundColor: '#F7F3EA' },
  emojiCell: { width: 64, height: 64, justifyContent: 'center' },
  emoji: { fontSize: 38 },
  cellText: { fontSize: 13, fontFamily: fonts.semibold, color: colors.ink, maxWidth: 120 },
  thumb: { alignItems: 'center', gap: 4 },
  thumbArt: { width: 120, height: 90, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: colors.line },
  empty: { fontSize: 15, fontFamily: fonts.medium, color: colors.inkSoft, padding: 10 },
  pressed: { transform: [{ scale: 0.94 }] },
});
