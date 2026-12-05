import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Screen } from '@/components/ui';
import { newId } from '@/creatures/types';
import { AssetPicker } from '@/game/AssetPicker';
import { STAGE_ALLOWED } from '@/game/blocks';
import { CodeEditor } from '@/game/CodeEditor';
import { Game, type RSprite } from '@/game/engine';
import { pageSprites } from '@/game/storyLink';
import { BackdropView, GamePad, GameStage, SpriteImage } from '@/game/GameStage';
import type { EditorCtx } from '@/game/labels';
import { STAGE_H, STAGE_W, usesKeys, type Backdrop, type DistOmit, type Key, type GScript, type GameProject, type Sprite, type SpriteLook } from '@/game/types';
import { playNote, releaseNotePlayers } from '@/music/sounds';
import type { InstrumentId } from '@/music/types';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { useCodeStore } from '@/store/CodeStore';
import { useStoryStore } from '@/store/StoryStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function GameStudioScreen() {
  const { id, first } = useLocalSearchParams<{ id: string; first?: string }>();
  const { games } = useCodeStore();
  const game = games.find((g) => g.id === id);
  if (!game) return <Redirect href="/code" />;
  return <Studio project={game} first={first === '1'} />;
}

function Studio({ project, first }: { project: GameProject; first: boolean }) {
  const { t, creatures } = useAppStore();
  const { target: tourTarget, emit, start: startTour } = useTourContext();
  // Opened from "make my first game": the step-by-step guide builds it together with the child.
  useEffect(() => {
    if (!first) return;
    const timer = setTimeout(() => startTour('firstGame'), 700);
    return () => clearTimeout(timer);
  }, [first, startTour]);
  const { stories } = useStoryStore();
  const { updateGame, deleteGame } = useCodeStore();
  const { width, height } = useWindowDimensions();

  const [target, setTarget] = useState<string>(project.sprites[0]?.id ?? 'stage');
  const [running, setRunning] = useState(false);
  const [sprites, setSprites] = useState<RSprite[]>([]);
  const [vars, setVars] = useState<Record<string, number>>({});
  const [backdrop, setBackdrop] = useState(0);
  const [banner, setBanner] = useState<'win' | 'lose' | null>(null);
  const [adding, setAdding] = useState<'sprite' | 'backdrop' | null>(null);
  const [full, setFull] = useState(false);
  const [engine, setEngine] = useState<Game | null>(null);

  const update = (fn: (p: GameProject) => GameProject) => updateGame(project.id, fn);

  const makeGame = (p: GameProject) => {
    const g = new Game(p, {
      onSprites: (list) => setSprites([...list]),
      onVars: (v) => setVars(v),
      onBackdrop: setBackdrop,
      onBanner: setBanner,
      onStopped: () => setRunning(false),
      playNote: (instrument, pitch) =>
        playNote(instrument as InstrumentId, instrument in { piano: 1, xylophone: 1, drum: 1, bell: 1, flute: 1, bass: 1 } ? 10 - pitch : 5),
    });
    setSprites(g.sprites);
    setVars(g.vars);
    return g;
  };

  // While building, the stage shows the project as saved; a running (or just finished) game keeps its own copy.
  const [built, setBuilt] = useState<GameProject | null>(null);
  if (!running && built !== project) {
    setBuilt(project);
    setEngine(makeGame(project));
    setBanner(null);
    setBackdrop((b) => Math.min(b, Math.max(0, project.backdrops.length - 1)));
  }

  useEffect(
    () => () => {
      releaseNotePlayers();
    },
    [],
  );
  useEffect(() => () => engine?.stop(), [engine]);

  // On a computer the arrow keys and space work like the on-screen pad.
  useEffect(() => {
    if (Platform.OS !== 'web' || !running || !engine) return;
    const keyOf = (e: KeyboardEvent): Key | null =>
      (({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ' ': 'a' }) as Record<string, Key>)[e.key] ?? null;
    const down = (e: KeyboardEvent) => {
      const key = keyOf(e);
      if (!key || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      e.preventDefault();
      if (!e.repeat) engine.keyDown(key);
    };
    const up = (e: KeyboardEvent) => {
      const key = keyOf(e);
      if (key) engine.keyUp(key);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [engine, running]);

  const start = () => {
    emit('start');
    engine?.stop();
    const g = makeGame(project);
    setEngine(g);
    setBackdrop(0);
    setBanner(null);
    setRunning(true);
    g.start();
  };
  const stop = () => {
    engine?.stop();
    setRunning(false);
    setEngine(makeGame(project));
    setBanner(null);
  };

  const selected = project.sprites.find((sp) => sp.id === target) ?? null;
  const scripts = selected ? selected.scripts : project.stageScripts;
  const setScripts = (next: GScript[]) =>
    update((p) =>
      selected ? { ...p, sprites: p.sprites.map((sp) => (sp.id === selected.id ? { ...sp, scripts: next } : sp)) } : { ...p, stageScripts: next },
    );

  const labelOf = (sp: Sprite) => {
    if (sp.name) return sp.look.kind === 'emoji' ? `${sp.look.emoji} ${sp.name}` : sp.name;
    if (sp.look.kind === 'creature') {
      const look = sp.look;
      return creatures.find((c) => c.id === look.creatureId)?.name ?? '🐾';
    }
    if (sp.look.kind === 'emoji') return sp.look.emoji;
    return '🖼️';
  };
  const backdropLabel = (b: Backdrop, i: number) => {
    if (b.kind === 'scene') return `🏞️ ${t(`scene.${b.scene}`)}`;
    if (b.kind === 'color') return `🎨 ${i + 1}`;
    const story = stories.find((s) => s.id === b.storyId);
    return `📖 ${story?.title ?? ''} ${(story?.pages.findIndex((pg) => pg.id === b.pageId) ?? 0) + 1}`;
  };

  const ctx = useMemo<EditorCtx>(
    () => ({
      t,
      selfId: selected?.id ?? null,
      sprites: project.sprites.map((sp) => ({ id: sp.id, label: labelOf(sp) })),
      variables: project.variables,
      backdrops: project.backdrops.map((b, i) => ({ id: b.id, label: backdropLabel(b, i) })),
      addVariable: (name, emoji) => {
        const existing = project.variables.find((v) => v.name === name);
        if (existing) return existing.id;
        const id = newId();
        update((p) => ({ ...p, variables: [...p.variables, { id, name, emoji }] }));
        return id;
      },
    }),
    // labelOf / backdropLabel / update read only these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, selected?.id, project.sprites, project.variables, project.backdrops, creatures, stories],
  );

  const addSprite = (look: SpriteLook, name: string) => {
    const sprite: Sprite = {
      id: newId(),
      name,
      look,
      x: STAGE_W / 2 + (Math.random() - 0.5) * 120,
      y: STAGE_H / 2 + (Math.random() - 0.5) * 80,
      size: 100,
      scripts: [],
    };
    update((p) => ({ ...p, sprites: [...p.sprites, sprite] }));
    setTarget(sprite.id);
    setAdding(null);
  };
  const addBackdrop = (b: DistOmit<Backdrop, 'id'>) => {
    // A story page brings its characters along: they stand where they stood on the page, ready to be coded.
    const story = b.kind === 'page' ? stories.find((st) => st.id === b.storyId) : undefined;
    const page = b.kind === 'page' ? story?.pages.find((pg) => pg.id === b.pageId) : undefined;
    const fresh = page && story ? pageSprites(page, story.hero.name) : [];
    update((p) => ({ ...p, backdrops: [...p.backdrops, { ...b, id: newId() } as Backdrop], sprites: [...p.sprites, ...fresh] }));
    if (fresh[0]) setTarget(fresh[0].id);
    setBackdrop(project.backdrops.length);
    setAdding(null);
  };
  const removeBackdrop = (id: string) => update((p) => ({ ...p, backdrops: p.backdrops.filter((b) => b.id !== id) }));
  const changeSprite = (fn: (sp: Sprite) => Sprite) =>
    selected && update((p) => ({ ...p, sprites: p.sprites.map((sp) => (sp.id === selected.id ? fn(sp) : sp)) }));
  const removeSprite = () => {
    if (!selected) return;
    Alert.alert(t('game.deleteSprite'), labelOf(selected), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          update((p) => ({ ...p, sprites: p.sprites.filter((sp) => sp.id !== selected.id) }));
          setTarget('stage');
        },
      },
    ]);
  };
  const confirmDelete = () =>
    Alert.alert(t('game.deleteGame'), t('game.deleteGameText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          engine?.stop();
          deleteGame(project.id);
          router.replace('/code');
        },
      },
    ]);

  const threeCols = width >= 900;
  const editorWide = width >= 600;
  // On a phone the stage is small while building (so the code has room) and big while playing.
  const compact = !threeCols && !running && width < 700;
  const stageWidth = threeCols
    ? Math.min(width * 0.36, 520)
    : compact
      ? Math.min((width - 32) * 0.55, (height * 0.22 * STAGE_W) / STAGE_H)
      : Math.min(width - 24, 640, (height * (running ? 0.45 : 0.34) * STAGE_W) / STAGE_H);
  const pad = usesKeys(project);

  if (!engine) return null;

  const stageView = (w: number) => (
    <GameStage
      project={project}
      game={engine}
      sprites={sprites}
      vars={vars}
      backdrop={backdrop}
      banner={banner}
      width={w}
      editing={!running && !full}
      selectedId={target}
      creatures={creatures}
      stories={stories}
      t={t}
      onSelectSprite={setTarget}
      onMoveSprite={(id, x, y) => update((p) => ({ ...p, sprites: p.sprites.map((sp) => (sp.id === id ? { ...sp, x, y } : sp)) }))}
    />
  );

  const controls = (
    <View style={s.controls}>
      <Pressable
        ref={tourTarget('studio.start')}
        onPress={running ? stop : start}
        style={({ pressed }) => [s.play, running && s.stopBtn, pressed && s.pressed]}
        accessibilityRole="button"
      >
        <Text style={s.playText}>{running ? `⏹ ${t('code.stop')}` : `🚩 ${t('game.start')}`}</Text>
      </Pressable>
      <Pressable
        onPress={() => {
          setFull(true);
          if (!running) start();
        }}
        style={({ pressed }) => [s.round, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={t('game.fullscreen')}
      >
        <Text style={s.roundText}>⛶</Text>
      </Pressable>
    </View>
  );

  const strip = (
    <ScrollView ref={tourTarget('studio.strip')} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
      <Pressable onPress={() => setTarget('stage')} style={[s.stripItem, target === 'stage' && s.stripOn]} accessibilityRole="button">
        <View style={s.stripStage} pointerEvents="none">
          <BackdropView backdrop={project.backdrops[0]} width={52} stories={stories} />
        </View>
        <Text style={s.stripText}>{t('game.stage')}</Text>
      </Pressable>
      {project.sprites.map((sp) => (
        <Pressable key={sp.id} onPress={() => setTarget(sp.id)} style={[s.stripItem, target === sp.id && s.stripOn]} accessibilityRole="button">
          <View style={s.stripThumb} pointerEvents="none">
            <SpriteImage look={sp.look} width={40} creatures={creatures} />
          </View>
          <Text style={s.stripText} numberOfLines={1}>
            {labelOf(sp)}
          </Text>
        </Pressable>
      ))}
      <Pressable onPress={() => setAdding('sprite')} style={[s.stripItem, s.stripAdd]} accessibilityRole="button">
        <Text style={s.plus}>＋</Text>
        <Text style={s.stripText}>{t('game.addSprite')}</Text>
      </Pressable>
    </ScrollView>
  );

  const targetBar = selected ? (
    <View style={s.bar}>
      <SmallBtn label="➖" onPress={() => changeSprite((sp) => ({ ...sp, size: Math.max(30, sp.size - 10) }))} />
      <Text style={s.barText}>📏 {selected.size}</Text>
      <SmallBtn label="➕" onPress={() => changeSprite((sp) => ({ ...sp, size: Math.min(300, sp.size + 10) }))} />
      <SmallBtn
        label={selected.hidden ? `🫥 ${t('game.hiddenStart')}` : `👀 ${t('game.visibleStart')}`}
        onPress={() => changeSprite((sp) => ({ ...sp, hidden: !sp.hidden }))}
      />
      <SmallBtn label="🗑️" onPress={removeSprite} danger />
    </View>
  ) : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.bar}>
      {project.backdrops.map((b, i) => (
        <View key={b.id} style={[s.bdChip, backdrop === i && s.stripOn]}>
          <Pressable onPress={() => setBackdrop(i)} accessibilityRole="button">
            <Text style={s.barText} numberOfLines={1}>
              {i + 1}. {backdropLabel(b, i)}
            </Text>
          </Pressable>
          {project.backdrops.length > 1 && (
            <Pressable onPress={() => removeBackdrop(b.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.delete')}>
              <Text style={s.bdX}>✕</Text>
            </Pressable>
          )}
        </View>
      ))}
      <SmallBtn label={`＋ ${t('game.addBackdrop')}`} onPress={() => setAdding('backdrop')} />
    </ScrollView>
  );

  const editor = (
    <CodeEditor
      key={target}
      scripts={scripts}
      onChange={setScripts}
      ctx={ctx}
      allowed={(key) => !!selected || STAGE_ALLOWED.has(key)}
      wide={editorWide}
      disabled={running}
    />
  );

  const fullW = Math.min(width - 16, ((height - (pad ? 200 : 90)) * STAGE_W) / STAGE_H);

  return (
    <Screen
      tour={first ? undefined : 'studio'}
      title={project.title}
      right={
        <Pressable
          onPress={confirmDelete}
          style={({ pressed }) => [s.round, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('common.delete')}
        >
          <Text style={s.roundText}>🗑️</Text>
        </Pressable>
      }
    >
      {threeCols ? (
        <View style={s.row}>
          <ScrollView style={{ width: stageWidth + 24, flexGrow: 0 }} contentContainerStyle={s.left}>
            <View ref={tourTarget('studio.stage')} collapsable={false}>
              {stageView(stageWidth)}
            </View>
            {controls}
            {running && pad && <GamePad game={engine} size={50} />}
            {strip}
            {targetBar}
            <TitleInput value={project.title} onChange={(title) => update((p) => ({ ...p, title }))} t={t} />
          </ScrollView>
          <View style={s.flex}>{editor}</View>
        </View>
      ) : (
        <View style={s.flex}>
          <View style={s.top}>
            {compact ? (
              <View style={s.compactRow}>
                <View ref={tourTarget('studio.stage')} collapsable={false}>
                  {stageView(stageWidth)}
                </View>
                <View style={s.compactSide}>{controls}</View>
              </View>
            ) : (
              <>
                <View ref={tourTarget('studio.stage')} collapsable={false}>
                  {stageView(stageWidth)}
                </View>
                {controls}
              </>
            )}
            {running && pad && <GamePad game={engine} size={44} />}
            {!running && strip}
            {!running && targetBar}
          </View>
          {editor}
        </View>
      )}

      <AssetPicker mode={adding} creatures={creatures} stories={stories} t={t} onSprite={addSprite} onBackdrop={addBackdrop} onClose={() => setAdding(null)} />

      <Modal visible={full} animationType="fade" onRequestClose={() => setFull(false)} supportedOrientations={['portrait', 'landscape']}>
        <SafeAreaView style={s.full}>
          <View style={s.fullTop}>
            <Pressable onPress={() => setFull(false)} style={({ pressed }) => [s.round, pressed && s.pressed]} accessibilityRole="button">
              <Text style={s.roundText}>✕</Text>
            </Pressable>
            <Text style={s.fullTitle} numberOfLines={1}>
              {project.title}
            </Text>
            <Pressable onPress={start} style={({ pressed }) => [s.play, s.fullPlay, pressed && s.pressed]} accessibilityRole="button">
              <Text style={s.playText}>🔄 {t('game.again')}</Text>
            </Pressable>
          </View>
          <View style={s.fullStage}>{stageView(fullW)}</View>
          {pad && <GamePad game={engine} size={64} />}
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

function SmallBtn({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.small, danger && s.smallDanger, pressed && s.pressed]} accessibilityRole="button">
      <Text style={s.barText}>{label}</Text>
    </Pressable>
  );
}

function TitleInput({ value, onChange, t }: { value: string; onChange: (v: string) => void; t: (k: 'game.name') => string }) {
  return (
    <View style={s.titleBox}>
      <Text style={s.titleLabel}>🏷️ {t('game.name')}</Text>
      <TextInput value={value} onChangeText={onChange} maxLength={40} style={s.input} />
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
  left: { padding: 12, gap: 10 },
  top: { paddingHorizontal: 12, gap: 8, paddingBottom: 4 },
  controls: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  compactRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  compactSide: { flex: 1 },
  play: {
    flex: 1,
    backgroundColor: colors.mint,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  stopBtn: { backgroundColor: colors.coral },
  playText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  roundText: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink },
  strip: { gap: 8, paddingVertical: 2 },
  stripItem: { width: 72, alignItems: 'center', padding: 4, borderRadius: 14, borderWidth: 3, borderColor: 'transparent', backgroundColor: colors.card },
  stripOn: { borderColor: colors.primary },
  stripStage: { width: 52, height: 39, borderRadius: 6, overflow: 'hidden' },
  stripThumb: { height: 40, justifyContent: 'center' },
  stripText: { fontSize: 12, fontFamily: fonts.bold, color: colors.ink, maxWidth: 66 },
  stripAdd: { justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.inkSoft },
  plus: { fontSize: 24, color: colors.inkSoft, fontFamily: fonts.bold },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'nowrap' },
  barText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink, maxWidth: 160 },
  small: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line },
  smallDanger: { borderColor: colors.coral },
  bdChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  bdX: { fontSize: 13, color: colors.inkSoft, fontFamily: fonts.bold },
  titleBox: { gap: 4 },
  titleLabel: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  full: { flex: 1, backgroundColor: '#1F2033', gap: 10, paddingBottom: 16 },
  fullTop: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingTop: 6 },
  fullTitle: { flex: 1, fontSize: 18, fontFamily: fonts.bold, color: '#FFFFFF' },
  fullPlay: { flex: 0, paddingHorizontal: 18 },
  fullStage: { flex: 1, justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.95 }] },
});
