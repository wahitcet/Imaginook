import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { PALETTE } from '@/code/blocks';
import { CodeControls } from '@/code/CodeControls';
import type { Speed } from '@/code/runner';
import { Palette, ScriptView, useEditing } from '@/code/ScriptEditor';
import { Stage } from '@/code/Stage';
import { ITEM_EMOJI, cellKey, type CodeProject, type Item, type Script } from '@/code/types';
import { useRun, type StageHandle } from '@/code/useRun';
import { Screen } from '@/components/ui';
import { DEFAULT_LOOK } from '@/creatures/types';
import { useAppStore } from '@/store/AppStore';
import { useCodeStore } from '@/store/CodeStore';
import { colors, fonts, radius, shadow } from '@/theme';

type Tool = Item | 'erase' | 'start';
const TOOLS: { id: Tool; emoji: string }[] = [
  { id: 'start', emoji: '🐾' },
  { id: 'rock', emoji: ITEM_EMOJI.rock },
  { id: 'apple', emoji: ITEM_EMOJI.apple },
  { id: 'flower', emoji: ITEM_EMOJI.flower },
  { id: 'star', emoji: ITEM_EMOJI.star },
  { id: 'erase', emoji: '🧽' },
];
const ALL_BLOCKS = PALETTE.map((e) => e.key);

export default function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { projects } = useCodeStore();
  const project = projects.find((p) => p.id === id);
  if (!project) return <Redirect href="/code" />;
  return <Project project={project} />;
}

function Project({ project }: { project: CodeProject }) {
  const { t, friend } = useAppStore();
  const { updateProject, deleteProject } = useCodeStore();
  const { width, height } = useWindowDimensions();
  const [speed, setSpeed] = useState<Speed>('normal');
  const [tool, setTool] = useState<Tool | null>(null);

  const setScripts = (scripts: Script[]) => updateProject(project.id, (p) => ({ ...p, scripts }));
  const editing = useEditing(project.scripts, setScripts);
  const stage = useRef<StageHandle>(null);
  const runner = useRun(stage, {
    world: project.world,
    scripts: project.scripts,
    speed,
    stopOnOops: false,
    defaultSay: t('code.say.hello'),
  });

  const wide = width >= 760;
  const { cols, rows } = project.world;
  const stageWidth = wide ? Math.min(width * 0.44, 560) : Math.min(width - 32, 480, (height * 0.38 * cols) / rows);
  const look = friend?.look ?? DEFAULT_LOOK;
  const [startX, startY] = project.world.start;
  // Moving the start square moves the creature there straight away.
  useEffect(() => stage.current?.reset(), [startX, startY, stage]);

  const editCell = (x: number, y: number) => {
    if (!tool) return;
    updateProject(project.id, (p) => {
      const items = { ...p.world.items };
      const key = cellKey(x, y);
      if (tool === 'start') {
        delete items[key];
        return { ...p, world: { ...p.world, start: [x, y], items } };
      }
      if (p.world.start[0] === x && p.world.start[1] === y && tool !== 'erase') return p;
      if (tool === 'erase') delete items[key];
      else items[key] = tool;
      return { ...p, world: { ...p.world, items } };
    });
  };

  const toggleBuild = () => {
    runner.reset();
    setTool(tool ? null : 'rock');
  };

  const confirmDelete = () => {
    Alert.alert(t('code.deleteProject'), t('code.deleteProjectText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          runner.reset();
          deleteProject(project.id);
          router.replace('/code');
        },
      },
    ]);
  };

  const top = (
    <View style={s.top}>
      <Stage
        ref={stage}
        world={project.world}
        items={tool ? project.world.items : runner.items}
        watered={tool ? [] : runner.watered}
        look={look}
        width={stageWidth}
        onTapCreature={tool ? undefined : runner.tap}
        onCellPress={tool ? editCell : undefined}
      />
      {tool ? (
        <View style={s.tools}>
          {TOOLS.map((x) => (
            <Pressable
              key={x.id}
              onPress={() => setTool(x.id)}
              style={[s.toolPick, tool === x.id && s.toolPicked]}
              accessibilityRole="button"
              accessibilityState={{ selected: tool === x.id }}
            >
              <Text style={s.toolEmoji}>{x.emoji}</Text>
            </Pressable>
          ))}
          <Pressable onPress={toggleBuild} style={({ pressed }) => [s.done, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.doneText}>✓</Text>
          </Pressable>
        </View>
      ) : (
        <CodeControls
          t={t}
          active={runner.active}
          onPlay={() => (runner.active ? runner.reset() : runner.start())}
          onReset={runner.reset}
          speed={speed}
          onSpeed={setSpeed}
          extra={
            <Pressable
              onPress={toggleBuild}
              style={({ pressed }) => [s.tool, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t('code.buildStage')}
            >
              <Text style={s.toolText}>🛠️</Text>
            </Pressable>
          }
        />
      )}
      <Text style={s.tip}>{tool ? t('code.buildHint') : t('code.freeHint')}</Text>
    </View>
  );

  const code = (
    <ScrollView style={s.codeScroll} contentContainerStyle={s.code} keyboardShouldPersistTaps="handled">
      <ScriptView editing={editing} t={t} allowSteps allowForever running={runner.running} disabled={runner.active} />
      <Text style={s.label}>🏷️ {t('code.projectName')}</Text>
      <TextInput value={project.title} onChangeText={(title) => updateProject(project.id, (p) => ({ ...p, title }))} maxLength={40} style={s.input} />
    </ScrollView>
  );

  return (
    <Screen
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
      {wide ? (
        <View style={s.wide}>
          <ScrollView style={s.flex} contentContainerStyle={s.wideLeft}>
            {top}
          </ScrollView>
          <View style={s.wideRight}>
            {code}
            <Palette editing={editing} t={t} keys={ALL_BLOCKS} disabled={runner.active} />
          </View>
        </View>
      ) : (
        <View style={s.flex}>
          {top}
          {code}
          <Palette editing={editing} t={t} keys={ALL_BLOCKS} disabled={runner.active} />
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 4, gap: 8 },
  tip: {
    fontSize: 13,
    fontFamily: fonts.medium,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  tools: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  toolPick: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.line,
  },
  toolPicked: { borderColor: colors.primary, backgroundColor: '#EFE8FF' },
  toolEmoji: { fontSize: 24 },
  done: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink },
  tool: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.line,
  },
  toolText: { fontSize: 20 },
  codeScroll: { flex: 1 },
  code: { padding: 16, paddingBottom: 24, gap: 8 },
  label: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.ink,
    marginTop: 18,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 17,
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  roundText: { fontSize: 22 },
  wide: { flex: 1, flexDirection: 'row' },
  wideLeft: { paddingBottom: 24 },
  wideRight: { flex: 1.1, borderLeftWidth: 2, borderLeftColor: colors.line },
  pressed: { transform: [{ scale: 0.95 }] },
});
