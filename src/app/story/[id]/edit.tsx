import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { newId } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import Svg from 'react-native-svg';

import { STICKER_PACK_IDS, STICKER_PACKS, stickerRewardId } from '@/rewards/catalog';
import { useAppStore } from '@/store/AppStore';
import { useStoryStore } from '@/store/StoryStore';
import { useSongStore } from '@/store/SongStore';
import { deleteAudioFile } from '@/stories/files';
import { PageCanvas, clampScale, type Brush } from '@/stories/PageCanvas';
import { pickPhoto, type PhotoSource } from '@/stories/photos';
import { Recorder } from '@/stories/Recorder';
import { SCENE_BASE, SceneArt } from '@/stories/scenes';
import { SongPicker } from '@/stories/SongPicker';
import { ColorRow, PhotoButtons, StickerTray } from '@/stories/StickerTray';
import {
  BRUSH_SIZES,
  CANVAS_H,
  CANVAS_W,
  CARD_EMOJI,
  CARD_STYLE,
  INK_COLORS,
  MAX_PAGES,
  PAGE_BGS,
  SCENES,
  newPage,
  type CardKind,
  type Sticker,
  type StickerContent,
  type Story,
  type StoryPage,
  type Stroke,
} from '@/stories/types';
import { colors, fonts, radius, shadow } from '@/theme';

type Mode = 'draw' | 'sticker' | 'write' | 'song';
type Snapshot = { index: number; page: StoryPage };

const MAX_UNDO = 40;

/** The guiding question for each page, and the story card it relates to. */
function promptFor(index: number, story: Story): { key: TranslationKey; card?: CardKind } {
  if (index === 0) return { key: 'prompt.start', card: 'place' };
  if (index === 1) return { key: 'prompt.twist', card: 'twist' };
  if (index === 2) return { key: 'prompt.item', card: 'item' };
  if (index === 3 || index === story.pages.length - 1) return { key: 'prompt.end' };
  return { key: 'prompt.more' };
}

export default function StoryEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, creatures, isOpen } = useAppStore();
  const { stories, updateStory, deleteStory } = useStoryStore();
  const { songs } = useSongStore();
  const { width: screenWidth } = useWindowDimensions();
  const story = stories.find((s) => s.id === id);

  const [pageIndex, setPageIndex] = useState(0);
  const [mode, setMode] = useState<Mode>('draw');
  const [brush, setBrush] = useState<Brush>({ color: INK_COLORS[0], width: BRUSH_SIZES[1], erase: false });
  const [showBg, setShowBg] = useState(false);
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [shapeColor, setShapeColor] = useState<string>(INK_COLORS[4]);
  const [photoBusy, setPhotoBusy] = useState(false);

  const index = story ? Math.min(pageIndex, story.pages.length - 1) : 0;
  const page = story?.pages[index];

  /** Changes the current page; `remember` keeps the old version for undo (typing does not, or undo would go letter by letter). */
  const changePage = useCallback(
    (fn: (p: StoryPage) => StoryPage, remember = true) => {
      if (!story || !page) return;
      if (remember) setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), { index, page }]);
      updateStory(story.id, (s) => ({ ...s, pages: s.pages.map((p, i) => (i === index ? fn(p) : p)) }));
    },
    [story, page, index, updateStory],
  );

  const onStroke = useCallback((stroke: Stroke) => changePage((p) => ({ ...p, strokes: [...p.strokes, stroke] })), [changePage]);
  const onMoveSticker = useCallback(
    (stickerId: string, x: number, y: number) =>
      changePage((p) => ({ ...p, stickers: p.stickers.map((st) => (st.id === stickerId ? { ...st, x, y } : st)) })),
    [changePage],
  );

  const onResizeSticker = useCallback(
    (stickerId: string, scale: number) =>
      changePage((p) => ({ ...p, stickers: p.stickers.map((st) => (st.id === stickerId ? { ...st, scale: clampScale(scale) } : st)) })),
    [changePage],
  );

  if (!story || !page) return <Redirect href="/stories" />;

  const canvasWidth = Math.min(screenWidth - 32, 520);

  const goTo = (next: number) => {
    setPageIndex(next);
    setSelectedSticker(null);
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    updateStory(story.id, (s) => ({ ...s, pages: s.pages.map((p, i) => (i === last.index ? last.page : p)) }));
    goTo(last.index);
  };

  const addPage = () => {
    if (story.pages.length >= MAX_PAGES) {
      Alert.alert(t('editor.full'));
      return;
    }
    updateStory(story.id, (s) => {
      const pages = [...s.pages];
      pages.splice(index + 1, 0, newPage(page.bg));
      return { ...s, pages };
    });
    // Page numbers shift, so old undo steps would point at the wrong page.
    setHistory([]);
    goTo(index + 1);
  };

  const deletePage = () =>
    Alert.alert(t('editor.deletePage'), t('editor.deletePageText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteAudioFile(page.audio);
          updateStory(story.id, (s) => ({ ...s, pages: s.pages.filter((_, i) => i !== index) }));
          setHistory([]);
          goTo(Math.max(0, index - 1));
        },
      },
    ]);

  const deleteWholeStory = () =>
    Alert.alert(t('editor.deleteStory'), t('editor.deleteStoryText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          router.replace('/stories');
          deleteStory(story.id);
        },
      },
    ]);

  const addSticker = (sticker: StickerContent) => {
    const stickerId = newId();
    changePage((p) => ({ ...p, stickers: [...p.stickers, { ...sticker, id: stickerId, x: CANVAS_W / 2, y: CANVAS_H / 2, scale: 1 }] }));
    setSelectedSticker(stickerId);
  };

  const resizeSticker = (delta: number) =>
    changePage((p) => ({
      ...p,
      stickers: p.stickers.map((st) => (st.id === selectedSticker ? { ...st, scale: clampScale(st.scale + delta) } : st)),
    }));

  const selected = page.stickers.find((st) => st.id === selectedSticker);

  /** Changes the chosen sticker's own settings (bubble words, shape color...). */
  const changeSelected = (fn: (st: Sticker) => Sticker, remember = true) =>
    changePage((p) => ({ ...p, stickers: p.stickers.map((st) => (st.id === selectedSticker ? fn(st) : st)) }), remember);

  const addPhoto = async (source: PhotoSource, asBackground: boolean) => {
    if (photoBusy) return;
    setPhotoBusy(true);
    try {
      const photo = await pickPhoto(source, asBackground);
      if (photo === 'denied') Alert.alert(t('editor.cameraDenied'));
      else if (photo && asBackground) changePage((p) => ({ ...p, photo: photo.uri }));
      else if (photo) addSticker({ kind: 'photo', uri: photo.uri, aspect: photo.aspect });
    } catch {
      Alert.alert(t('editor.photoFailed'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const removeSticker = () => {
    changePage((p) => ({ ...p, stickers: p.stickers.filter((st) => st.id !== selectedSticker) }));
    setSelectedSticker(null);
  };

  const prompt = promptFor(index, story);
  const isLast = index === story.pages.length - 1;

  return (
    <Screen
      title={story.title}
      right={
        <View style={s.headerButtons}>
          <RoundButton emoji="🗑️" label={t('editor.deleteStory')} onPress={deleteWholeStory} />
          <RoundButton
            emoji="🎵"
            label={t('editor.songTitle')}
            onPress={() => {
              setMode(mode === 'song' ? 'draw' : 'song');
              setSelectedSticker(null);
            }}
            color={mode === 'song' || story.song ? colors.pink : colors.card}
          />
          <RoundButton emoji="📖" label={t('editor.read')} onPress={() => router.push(`/story/${story.id}/read`)} color={colors.sun} />
        </View>
      }
    >
      <KeyboardAvoidingView behavior="height" style={s.flex}>
        <View style={s.pageBar}>
          <RoundButton emoji="◀️" label="<" onPress={() => goTo(index - 1)} disabled={index === 0} />
          <Text style={s.pageLabel}>{t('editor.page', { n: String(index + 1), total: String(story.pages.length) })}</Text>
          {isLast ? (
            <RoundButton emoji="➕" label={t('editor.addPage')} onPress={addPage} color={colors.mint} />
          ) : (
            <RoundButton emoji="▶️" label=">" onPress={() => goTo(index + 1)} />
          )}
          <View style={s.flex} />
          {!isLast && <RoundButton emoji="➕" label={t('editor.addPage')} onPress={addPage} color={colors.mint} />}
          {story.pages.length > 1 && <RoundButton emoji="✂️" label={t('editor.deletePage')} onPress={deletePage} />}
        </View>

        <View style={s.canvasFrame}>
          <PageCanvas
            page={page}
            width={canvasWidth}
            mode={mode === 'draw' || mode === 'sticker' ? mode : 'view'}
            brush={brush}
            onStroke={onStroke}
            selectedSticker={selectedSticker}
            onSelectSticker={setSelectedSticker}
            onMoveSticker={onMoveSticker}
            onResizeSticker={onResizeSticker}
          />
        </View>

        <View style={s.modes}>
          {(
            [
              ['draw', '🖍️', 'editor.draw'],
              ['sticker', '⭐', 'editor.stickers'],
              ['write', '✍️', 'editor.write'],
            ] as const
          ).map(([key, emoji, label]) => (
            <Pressable
              key={key}
              onPress={() => {
                setMode(key);
                setSelectedSticker(null);
              }}
              style={[s.mode, mode === key && s.modeActive]}
            >
              <Text style={[s.modeText, mode === key && s.modeTextActive]}>
                {emoji} {t(label)}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView style={s.flex} contentContainerStyle={s.panel} keyboardShouldPersistTaps="handled">
          {mode === 'draw' && (
            <>
              <View style={s.swatches}>
                {INK_COLORS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setBrush({ ...brush, color: c, erase: false })}
                    style={[s.swatch, { backgroundColor: c }, !brush.erase && brush.color === c && s.swatchSelected]}
                    accessibilityRole="button"
                  />
                ))}
              </View>
              <View style={s.toolRow}>
                {BRUSH_SIZES.map((size) => (
                  <Pressable
                    key={size}
                    onPress={() => setBrush({ ...brush, width: size })}
                    style={[s.tool, brush.width === size && s.toolActive]}
                    accessibilityRole="button"
                  >
                    <View style={{ width: size + 4, height: size + 4, borderRadius: size, backgroundColor: brush.erase ? colors.inkSoft : brush.color, borderWidth: 1, borderColor: colors.line }} />
                  </Pressable>
                ))}
                <Pressable onPress={() => setBrush({ ...brush, erase: !brush.erase })} style={[s.tool, brush.erase && s.toolActive]} accessibilityLabel={t('editor.eraser')}>
                  <Text style={s.toolEmoji}>🧽</Text>
                </Pressable>
                <Pressable onPress={() => setShowBg(!showBg)} style={[s.tool, showBg && s.toolActive]} accessibilityLabel={t('editor.background')}>
                  <Text style={s.toolEmoji}>🖼️</Text>
                </Pressable>
                <Pressable onPress={undo} disabled={history.length === 0} style={[s.tool, history.length === 0 && s.toolOff]} accessibilityLabel={t('lab.undo')}>
                  <Text style={s.toolEmoji}>↩️</Text>
                </Pressable>
              </View>
              {showBg && (
                <>
                  <Text style={s.trayTitle}>{t('editor.colors')}</Text>
                  <View style={s.swatches}>
                    {PAGE_BGS.map((c) => (
                      <Pressable
                        key={c}
                        onPress={() => changePage((p) => ({ ...p, bg: c, scene: null, photo: null }))}
                        style={[s.swatch, s.bgSwatch, { backgroundColor: c }, !page.scene && !page.photo && page.bg === c && s.swatchSelected]}
                        accessibilityRole="button"
                      />
                    ))}
                  </View>
                  <Text style={s.trayTitle}>{t('editor.scenes')}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tray}>
                    {SCENES.map((scene) => (
                      <Pressable
                        key={scene}
                        onPress={() => changePage((p) => ({ ...p, scene, photo: null, bg: SCENE_BASE[scene] }))}
                        style={[s.scene, !page.photo && page.scene === scene && s.sceneSelected]}
                        accessibilityRole="button"
                        accessibilityLabel={t(`scene.${scene}`)}
                      >
                        <Svg width={84} height={63} viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}>
                          <SceneArt scene={scene} />
                        </Svg>
                        <Text style={s.sceneName}>{t(`scene.${scene}`)}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <Text style={s.trayTitle}>📷 {t('editor.photo')}</Text>
                  <PhotoButtons onPhoto={(source) => addPhoto(source, true)} busy={photoBusy} />
                  {(page.photo || page.scene) && (
                    <TextButton
                      label={`✖️ ${t('editor.removePicture')}`}
                      onPress={() => changePage((p) => ({ ...p, scene: null, photo: null, bg: PAGE_BGS[0] }))}
                    />
                  )}
                </>
              )}
            </>
          )}

          {mode === 'sticker' && (
            <>
              {selected ? (
                <>
                  <View style={s.toolRow}>
                    <TextButton label={`➖ ${t('editor.smaller')}`} onPress={() => resizeSticker(-0.2)} />
                    <TextButton label={`➕ ${t('editor.bigger')}`} onPress={() => resizeSticker(0.2)} />
                    {selected.kind === 'bubble' && (
                      <TextButton
                        label={`↔️ ${t('editor.flip')}`}
                        onPress={() => changeSelected((st) => (st.kind === 'bubble' ? { ...st, flip: !st.flip } : st))}
                      />
                    )}
                    <TextButton label="🗑️" onPress={removeSticker} />
                    <Pressable onPress={undo} disabled={history.length === 0} style={[s.tool, history.length === 0 && s.toolOff]} accessibilityLabel={t('lab.undo')}>
                      <Text style={s.toolEmoji}>↩️</Text>
                    </Pressable>
                  </View>
                  <Text style={s.hint}>{t('editor.resizeHint')}</Text>
                  {selected.kind === 'bubble' && (
                    <>
                      <Text style={s.trayTitle}>💬 {t('editor.bubbleText')}</Text>
                      <TextInput
                        value={selected.text}
                        onChangeText={(text) => changeSelected((st) => (st.kind === 'bubble' ? { ...st, text } : st), false)}
                        placeholder={t('editor.bubblePlaceholder')}
                        placeholderTextColor={colors.inkSoft}
                        maxLength={60}
                        style={s.bubbleInput}
                      />
                    </>
                  )}
                  {selected.kind === 'shape' && (
                    <ColorRow
                      value={selected.color}
                      onChange={(color) => {
                        setShapeColor(color);
                        changeSelected((st) => (st.kind === 'shape' ? { ...st, color } : st));
                      }}
                    />
                  )}
                </>
              ) : (
                <Text style={s.hint}>{t('editor.stickerHint')}</Text>
              )}
              <StickerTray
                creatures={[{ id: 'hero', look: story.hero.look }, ...creatures.map((c) => ({ id: c.id, look: c.look }))]}
                treasure={STICKER_PACK_IDS.filter((p) => isOpen(stickerRewardId(p))).flatMap((p) => STICKER_PACKS[p])}
                onAdd={addSticker}
                onPhoto={addPhoto}
                photoBusy={photoBusy}
                shapeColor={shapeColor}
                onShapeColor={setShapeColor}
              />
              {STICKER_PACK_IDS.some((p) => !isOpen(stickerRewardId(p))) && (
                <Pressable onPress={() => router.push('/treasure')} style={({ pressed }) => [s.morePacks, pressed && s.pressed]} accessibilityRole="button">
                  <Text style={s.morePacksText}>🎁 {t('editor.morePacks')} →</Text>
                </Pressable>
              )}
            </>
          )}

          {mode === 'write' && (
            <>
              <View style={s.promptRow}>
                <CreatureView look={story.hero.look} size={64} />
                <View style={s.prompt}>
                  <Text style={s.promptText}>{t(prompt.key, { name: story.hero.name })}</Text>
                  {prompt.card && (
                    <Text style={[s.cardChip, { backgroundColor: CARD_STYLE[prompt.card].color }]}>
                      {CARD_EMOJI[story[prompt.card]]} {t(`card.${prompt.card}.${story[prompt.card]}` as TranslationKey)}
                    </Text>
                  )}
                </View>
              </View>
              <TextInput
                value={page.text}
                onChangeText={(text) => changePage((p) => ({ ...p, text }), false)}
                placeholder={t('editor.placeholder')}
                placeholderTextColor={colors.inkSoft}
                multiline
                maxLength={400}
                style={s.textInput}
              />
              <Text style={s.trayTitle}>{t('editor.orVoice')}</Text>
              <Recorder key={page.id} uri={page.audio} onChange={(audio) => changePage((p) => ({ ...p, audio }), false)} />
            </>
          )}

          {mode === 'song' && (
            <>
              <Text style={s.trayTitle}>🎵 {t('editor.songTitle')}</Text>
              <Text style={s.hint}>{t('editor.songHint')}</Text>
              <SongPicker value={story.song ?? null} onChange={(song) => updateStory(story.id, (st) => ({ ...st, song }))} />
              {songs.length > 0 && (
                <>
                  <Text style={[s.trayTitle, s.spaced]}>{t('editor.pageSong')}</Text>
                  <SongPicker
                    value={page.song ?? null}
                    onChange={(song) => changePage((p) => ({ ...p, song }), false)}
                    noneLabel={t('editor.sameSong')}
                    noneEmoji="📖"
                  />
                </>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function RoundButton({ emoji, label, onPress, disabled, color = colors.card }: { emoji: string; label: string; onPress: () => void; disabled?: boolean; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.round, { backgroundColor: color }, disabled && s.toolOff, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
    >
      <Text style={s.roundEmoji}>{emoji}</Text>
    </Pressable>
  );
}

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.textButton, pressed && s.pressed]} accessibilityRole="button">
      <Text style={s.textButtonLabel}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  headerButtons: { flexDirection: 'row', gap: 8 },
  pageBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  pageLabel: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink, minWidth: 92, textAlign: 'center' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0,0,0,0.15)',
  },
  roundEmoji: { fontSize: 20 },
  canvasFrame: { alignSelf: 'center', borderRadius: 21, borderWidth: 3, borderColor: colors.line, ...shadow },
  modes: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  mode: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.card, ...shadow },
  modeActive: { backgroundColor: colors.primary },
  modeText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  modeTextActive: { color: '#FFFFFF' },
  panel: { padding: 16, gap: 12, paddingBottom: 32 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: colors.line },
  bgSwatch: { borderRadius: 10 },
  swatchSelected: { borderColor: colors.ink, borderWidth: 4, transform: [{ scale: 1.12 }] },
  toolRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  tool: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.line,
  },
  toolActive: { borderColor: colors.primary, backgroundColor: '#F1ECFF' },
  toolOff: { opacity: 0.35 },
  toolEmoji: { fontSize: 24 },
  hint: { fontSize: 16, fontFamily: fonts.semibold, color: colors.inkSoft },
  trayTitle: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  tray: { gap: 10 },
  scene: { alignItems: 'center', gap: 4, padding: 4, borderRadius: radius.sm, borderWidth: 3, borderColor: colors.line, backgroundColor: colors.card, overflow: 'hidden' },
  sceneSelected: { borderColor: colors.primary },
  sceneName: { fontSize: 13, fontFamily: fonts.bold, color: colors.ink },
  spaced: { marginTop: 8 },
  bubbleInput: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, borderColor: colors.primary, paddingHorizontal: 14, paddingVertical: 10, fontSize: 19, fontFamily: fonts.bold, color: colors.ink },
  morePacks: { alignSelf: 'flex-start', backgroundColor: colors.sun, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  morePacksText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  textButton: { paddingHorizontal: 14, height: 50, borderRadius: 16, backgroundColor: colors.card, justifyContent: 'center', borderWidth: 3, borderColor: colors.line },
  textButtonLabel: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  promptRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prompt: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, gap: 6, ...shadow },
  promptText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  cardChip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontSize: 14, fontFamily: fonts.bold, color: colors.ink, overflow: 'hidden' },
  textInput: {
    minHeight: 110,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: colors.line,
    padding: 14,
    fontSize: 19,
    lineHeight: 26,
    fontFamily: fonts.medium,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  pressed: { transform: [{ scale: 0.94 }] },
});
