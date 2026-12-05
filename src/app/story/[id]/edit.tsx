import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { Screen } from '@/components/ui';
import { newId } from '@/creatures/types';
import Svg from 'react-native-svg';

import { STICKER_PACK_IDS, STICKER_PACKS, stickerRewardId } from '@/rewards/catalog';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { useStoryStore } from '@/store/StoryStore';
import { useSongStore } from '@/store/SongStore';
import { deleteAudioFile } from '@/stories/files';
import { boundsOf, moveStroke, outlineAround, pathPoints, scaleStroke } from '@/stories/geometry';
import { PageCanvas, clampScale, type Brush, type DrawTool } from '@/stories/PageCanvas';
import { pickPhoto, type PhotoSource } from '@/stories/photos';
import { PageTip, ReadyCheck, StoryPath } from '@/stories/Guidance';
import { HowToDraw } from '@/stories/HowToDraw';
import { Recorder } from '@/stories/Recorder';
import { SCENE_BASE, SceneArt } from '@/stories/scenes';
import { SongPicker } from '@/stories/SongPicker';
import { ColorRow, PhotoButtons, StickerTray } from '@/stories/StickerTray';
import {
  BRUSH_SIZES,
  CANVAS_H,
  CANVAS_W,
  INK_COLORS,
  MAX_PAGES,
  PAGE_BGS,
  SCENES,
  newPage,
  type Sticker,
  type StickerContent,
  type StoryPage,
  type Point,
  type Stroke,
} from '@/stories/types';
import { colors, fonts, radius, shadow } from '@/theme';

type Mode = 'draw' | 'sticker' | 'write' | 'song' | 'check';
type Snapshot = { index: number; page: StoryPage };

const MAX_UNDO = 40;

/** Changes a line together with the paint inside it, so a shape always moves as one. */
function withPaint(strokes: Stroke[], i: number, fn: (st: Stroke) => Stroke): Stroke[] {
  // Grabbing the paint means grabbing its shape.
  const own = strokes[i];
  const id = own?.fill ? own.of : own?.id;
  return strokes.map((st) => ((id && (st.id === id || st.of === id)) || st === own ? fn(st) : st));
}

export default function StoryEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, creatures, isOpen } = useAppStore();
  const { target, emit } = useTourContext();
  const { stories, updateStory, deleteStory } = useStoryStore();
  const { songs } = useSongStore();
  const { width: screenWidth } = useWindowDimensions();
  const story = stories.find((s) => s.id === id);

  const [pageIndex, setPageIndex] = useState(0);
  const [mode, setMode] = useState<Mode>('draw');
  const [brush, setBrush] = useState<Brush>({ color: INK_COLORS[0], width: BRUSH_SIZES[1], tool: 'pen', neat: false });
  const [selectedStroke, setSelectedStroke] = useState<number | null>(null);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const [showTips, setShowTips] = useState(true);
  const [showHow, setShowHow] = useState(false);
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
      if (remember) {
        setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), { index, page }]);
        setFuture([]);
      }
      updateStory(story.id, (s) => ({ ...s, pages: s.pages.map((p, i) => (i === index ? fn(p) : p)) }));
    },
    [story, page, index, updateStory],
  );

  const onStroke = useCallback(
    (stroke: Stroke) => {
      changePage((p) => ({ ...p, strokes: [...p.strokes, stroke] }));
      emit('story.stroke');
    },
    [changePage, emit],
  );
  const onMoveSticker = useCallback(
    (stickerId: string, x: number, y: number) => changePage((p) => ({ ...p, stickers: p.stickers.map((st) => (st.id === stickerId ? { ...st, x, y } : st)) })),
    [changePage],
  );

  const onResizeSticker = useCallback(
    (stickerId: string, scale: number) =>
      changePage((p) => ({ ...p, stickers: p.stickers.map((st) => (st.id === stickerId ? { ...st, scale: clampScale(scale) } : st)) })),
    [changePage],
  );

  const onMoveStroke = useCallback(
    (i: number, dx: number, dy: number) => changePage((p) => ({ ...p, strokes: withPaint(p.strokes, i, (st) => moveStroke(st, dx, dy)) })),
    [changePage],
  );

  /** Tapping a fill picks the outline it belongs to, so the shape moves as one. */
  const onSelectStroke = useCallback(
    (i: number | null) => {
      const st = i === null ? undefined : page?.strokes[i];
      const outline = st?.fill && st.of ? (page?.strokes.findIndex((o) => o.id === st.of) ?? -1) : -1;
      setSelectedStroke(outline >= 0 ? outline : i);
    },
    [page],
  );

  const onFill = useCallback(
    (point: Point) => {
      if (!page) return;
      const i = outlineAround(page.strokes, point);
      if (i === null) {
        // Outside every shape: paint the page itself (a photo or scene stays as it is).
        if (!page.photo && !page.scene) changePage((p) => ({ ...p, bg: brush.color }));
        return;
      }
      changePage((p) => {
        const outline = p.strokes[i];
        const id = outline.id ?? newId();
        const d = /z\s*$/i.test(outline.d) ? outline.d : `${outline.d} Z`;
        // A new color replaces the old paint; the paint sits just under its outline.
        const rest = p.strokes.map((st, j) => (j === i ? { ...st, id } : st)).filter((st) => !(st.fill && st.of === id));
        const at = rest.findIndex((st) => st.id === id);
        return { ...p, strokes: [...rest.slice(0, at), { d, color: brush.color, width: 0, fill: true, of: id }, ...rest.slice(at)] };
      });
      setSelectedStroke(null);
    },
    [page, changePage, brush.color],
  );

  if (!story || !page) return <Redirect href="/stories" />;

  const canvasWidth = Math.min(screenWidth - 32, 520);

  const goTo = (next: number) => {
    setPageIndex(next);
    setSelectedSticker(null);
    setSelectedStroke(null);
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [...f, { index: last.index, page: story.pages[last.index] }]);
    updateStory(story.id, (s) => ({ ...s, pages: s.pages.map((p, i) => (i === last.index ? last.page : p)) }));
    goTo(last.index);
  };

  const redo = () => {
    const next = future[future.length - 1];
    if (!next) return;
    setFuture((f) => f.slice(0, -1));
    setHistory((h) => [...h, { index: next.index, page: story.pages[next.index] }]);
    updateStory(story.id, (s) => ({ ...s, pages: s.pages.map((p, i) => (i === next.index ? next.page : p)) }));
    goTo(next.index);
  };

  const clearDrawing = () => {
    if (page.strokes.length === 0) return;
    changePage((p) => ({ ...p, strokes: [] }));
    setSelectedStroke(null);
  };

  const chooseTool = (tool: DrawTool) => {
    setBrush({ ...brush, tool });
    setSelectedStroke(null);
  };

  const chosenStroke = brush.tool === 'select' && selectedStroke !== null ? page.strokes[selectedStroke] : undefined;

  const scaleChosen = (factor: number) => {
    if (!chosenStroke || selectedStroke === null) return;
    const box = boundsOf(pathPoints(chosenStroke.d));
    const center = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    changePage((p) => ({ ...p, strokes: withPaint(p.strokes, selectedStroke, (st) => scaleStroke(st, center, factor)) }));
  };

  const deleteChosen = () => {
    if (!chosenStroke || selectedStroke === null) return;
    const id = chosenStroke.id;
    changePage((p) => ({ ...p, strokes: p.strokes.filter((st, j) => j !== selectedStroke && !(id && st.of === id)) }));
    setSelectedStroke(null);
  };

  const pickColor = (color: string) => {
    setBrush({ ...brush, color });
    // With a line chosen, a color tap repaints that line.
    if (chosenStroke && selectedStroke !== null) {
      changePage((p) => ({ ...p, strokes: p.strokes.map((st, j) => (j === selectedStroke ? { ...st, color } : st)) }));
    }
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

  const isLast = index === story.pages.length - 1;

  return (
    <Screen
      tour="storyEdit"
      title={story.title}
      right={
        <View ref={target('story.header')} style={s.headerButtons}>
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
          <RoundButton
            emoji="📖"
            label={t('editor.read')}
            onPress={() => {
              // First a friendly "is my book ready?" check, which has its own read button.
              setMode(mode === 'check' ? 'draw' : 'check');
              setSelectedSticker(null);
              setSelectedStroke(null);
            }}
            color={colors.sun}
          />
        </View>
      }
    >
      <KeyboardAvoidingView behavior="height" style={s.flex}>
        <View ref={target('story.pages')} style={s.pageBar}>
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

        {showTips && (mode === 'draw' || mode === 'sticker' || mode === 'write') && (
          <PageTip key={page.id} story={story} index={index} onClose={() => setShowTips(false)} />
        )}

        <View ref={target('story.canvas')} style={s.canvasFrame}>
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
            onFill={onFill}
            selectedStroke={selectedStroke}
            onSelectStroke={onSelectStroke}
            onMoveStroke={onMoveStroke}
          />
        </View>

        <View ref={target('story.modes')} style={s.modes}>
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
                setSelectedStroke(null);
              }}
              style={[s.mode, mode === key && s.modeActive]}
            >
              <Text style={[s.modeText, mode === key && s.modeTextActive]}>
                {emoji} {t(label)}
              </Text>
            </Pressable>
          ))}
        </View>

        <ScrollView ref={target('story.panel')} style={s.flex} contentContainerStyle={s.panel} keyboardShouldPersistTaps="handled">
          {mode === 'draw' && (
            <>
              <View style={s.toolRow}>
                {(
                  [
                    ['pen', '✏️', 'editor.pen'],
                    ['eraser', '🧽', 'editor.eraser'],
                    ['fill', '🪣', 'editor.bucket'],
                    ['select', '👆', 'editor.select'],
                  ] as const
                ).map(([tool, emoji, label]) => (
                  <Pressable
                    key={tool}
                    onPress={() => chooseTool(tool)}
                    style={[s.toolChip, brush.tool === tool && s.toolChipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: brush.tool === tool }}
                  >
                    <Text style={s.toolChipEmoji}>{emoji}</Text>
                    <Text style={[s.toolChipText, brush.tool === tool && s.toolChipTextActive]}>{t(label)}</Text>
                  </Pressable>
                ))}
              </View>
              {brush.tool === 'fill' && <Text style={s.hint}>{t('editor.fillHint')}</Text>}
              {brush.tool === 'select' && <Text style={s.hint}>{t(chosenStroke ? 'editor.selectedHint' : 'editor.selectHint')}</Text>}
              {chosenStroke && (
                <View style={s.toolRow}>
                  <TextButton label={`➖ ${t('editor.smaller')}`} onPress={() => scaleChosen(1 / 1.2)} />
                  <TextButton label={`➕ ${t('editor.bigger')}`} onPress={() => scaleChosen(1.2)} />
                  <TextButton label="🗑️" onPress={deleteChosen} />
                </View>
              )}
              {brush.tool !== 'eraser' && (
                <View style={s.swatches}>
                  {INK_COLORS.map((c) => (
                    <Pressable
                      key={c}
                      onPress={() => pickColor(c)}
                      style={[s.swatch, { backgroundColor: c }, (chosenStroke ? chosenStroke.color === c : brush.color === c) && s.swatchSelected]}
                      accessibilityRole="button"
                    />
                  ))}
                </View>
              )}
              {(brush.tool === 'pen' || brush.tool === 'eraser') && (
                <View style={s.toolRow}>
                  {BRUSH_SIZES.map((size) => (
                    <Pressable
                      key={size}
                      onPress={() => setBrush({ ...brush, width: size })}
                      style={[s.tool, brush.width === size && s.toolActive]}
                      accessibilityRole="button"
                    >
                      <View
                        style={{
                          width: size + 4,
                          height: size + 4,
                          borderRadius: size,
                          backgroundColor: brush.tool === 'eraser' ? colors.inkSoft : brush.color,
                          borderWidth: 1,
                          borderColor: colors.line,
                        }}
                      />
                    </Pressable>
                  ))}
                  {brush.tool === 'pen' && (
                    <Pressable
                      onPress={() => setBrush({ ...brush, neat: !brush.neat })}
                      style={[s.tool, s.neatTool, brush.neat && s.toolActive]}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: brush.neat }}
                      accessibilityLabel={t('editor.neat')}
                    >
                      <Text style={s.toolEmoji}>📐</Text>
                      <Text style={[s.neatText, brush.neat && s.neatTextOn]}>{t(brush.neat ? 'editor.neatOn' : 'editor.neatOff')}</Text>
                    </Pressable>
                  )}
                </View>
              )}
              {brush.tool === 'pen' && brush.neat && <Text style={s.hint}>{t('editor.neatHint')}</Text>}
              <View style={s.toolRow}>
                <Pressable
                  onPress={undo}
                  disabled={history.length === 0}
                  style={[s.tool, history.length === 0 && s.toolOff]}
                  accessibilityLabel={t('lab.undo')}
                >
                  <Text style={s.toolEmoji}>↩️</Text>
                </Pressable>
                <Pressable
                  onPress={redo}
                  disabled={future.length === 0}
                  style={[s.tool, future.length === 0 && s.toolOff]}
                  accessibilityLabel={t('editor.redo')}
                >
                  <Text style={s.toolEmoji}>↪️</Text>
                </Pressable>
                <Pressable
                  onPress={clearDrawing}
                  disabled={page.strokes.length === 0}
                  style={[s.tool, page.strokes.length === 0 && s.toolOff]}
                  accessibilityLabel={t('editor.clear')}
                >
                  <Text style={s.toolEmoji}>🧹</Text>
                </Pressable>
                <Pressable onPress={() => setShowBg(!showBg)} style={[s.tool, showBg && s.toolActive]} accessibilityLabel={t('editor.background')}>
                  <Text style={s.toolEmoji}>🖼️</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() => setShowHow(!showHow)}
                style={({ pressed }) => [s.howButton, showHow && s.howButtonOn, pressed && s.pressed]}
                accessibilityRole="button"
              >
                <Text style={s.howButtonText}>✏️ {t('how.open')}</Text>
              </Pressable>
              {showHow && <HowToDraw color={brush.color} />}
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
                    <Pressable
                      onPress={undo}
                      disabled={history.length === 0}
                      style={[s.tool, history.length === 0 && s.toolOff]}
                      accessibilityLabel={t('lab.undo')}
                    >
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
              <StoryPath key={`path-${page.id}`} story={story} index={index} />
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

          {mode === 'check' && (
            <ReadyCheck
              story={story}
              onGoTo={(p, item) => {
                goTo(p);
                setMode(item === 'words' ? 'write' : 'draw');
              }}
              onRead={() => router.push(`/story/${story.id}/read`)}
            />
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

function RoundButton({
  emoji,
  label,
  onPress,
  disabled,
  color = colors.card,
}: {
  emoji: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
}) {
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
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 46,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: colors.line,
  },
  toolChipActive: { borderColor: colors.primary, backgroundColor: '#F1ECFF' },
  toolChipEmoji: { fontSize: 20 },
  toolChipText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  toolChipTextActive: { color: colors.primary },
  neatTool: { width: 'auto', flexDirection: 'row', gap: 4, paddingHorizontal: 10 },
  neatText: { fontSize: 14, fontFamily: fonts.bold, color: colors.inkSoft },
  neatTextOn: { color: colors.primary },
  toolEmoji: { fontSize: 24 },
  hint: { fontSize: 16, fontFamily: fonts.semibold, color: colors.inkSoft },
  trayTitle: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  tray: { gap: 10 },
  scene: {
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: radius.sm,
    borderWidth: 3,
    borderColor: colors.line,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  sceneSelected: { borderColor: colors.primary },
  sceneName: { fontSize: 13, fontFamily: fonts.bold, color: colors.ink },
  spaced: { marginTop: 8 },
  bubbleInput: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 19,
    fontFamily: fonts.bold,
    color: colors.ink,
  },
  howButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
  },
  howButtonOn: { borderColor: colors.primary, backgroundColor: '#F1ECFF' },
  howButtonText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  morePacks: { alignSelf: 'flex-start', backgroundColor: colors.sun, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  morePacksText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  textButton: {
    paddingHorizontal: 14,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.card,
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.line,
  },
  textButtonLabel: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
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
