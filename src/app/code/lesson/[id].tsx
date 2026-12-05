import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { CodeControls } from '@/code/CodeControls';
import { CHAPTERS, LESSONS, blocksUsed, gardenDone, lessonById, nextLesson } from '@/code/lessons';
import type { Run, Speed } from '@/code/runner';
import { Palette, ScriptView, useEditing } from '@/code/ScriptEditor';
import { Stage } from '@/code/Stage';
import { emptyScripts, type CodeEvent, type Script } from '@/code/types';
import { useRun, type StageHandle } from '@/code/useRun';
import { BigButton, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lesson = lessonById(id);
  // Each lesson is its own screen instance, so a fresh lesson always starts clean.
  if (!lesson) return <Redirect href="/code" />;
  return <Lesson key={lesson.id} lessonId={lesson.id} />;
}

function Lesson({ lessonId }: { lessonId: string }) {
  const lesson = lessonById(lessonId)!;
  const { t, friend, solveLesson, codeSolved } = useAppStore();
  const { width, height } = useWindowDimensions();
  const chapter = CHAPTERS.find((c) => c.id === lesson.chapter)!;
  const number = LESSONS.indexOf(lesson) + 1;
  const firstOfChapter = LESSONS.find((l) => l.chapter === lesson.chapter) === lesson;

  const [scripts, setScripts] = useState<Script[]>(() => emptyScripts(!!lesson.events));
  const [speed, setSpeed] = useState<Speed>('normal');
  const [message, setMessage] = useState<TranslationKey | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [intro, setIntro] = useState(firstOfChapter && !codeSolved.includes(lesson.id));
  const [won, setWon] = useState<{ newStar: boolean } | null>(null);
  const used = blocksUsed(scripts);
  const tooMany = lesson.maxBlocks !== undefined && used > lesson.maxBlocks;

  const onSettled = (run: Run, event: CodeEvent) => {
    if (run.oops) {
      setMessage(run.oops === 'bump' ? 'code.oops.bump' : run.oops === 'noFlower' ? 'code.oops.noFlower' : 'code.oops.tooLong');
      return;
    }
    let done: boolean;
    if (lesson.needs) done = lesson.needs.every((need) => run.log.has(need));
    else done = event === 'start' && gardenDone(lesson, run.x, run.y, run.items, run.watered);
    if (done && tooMany) {
      setMessage('code.tooMany');
      return;
    }
    if (done) {
      setWon({ newStar: solveLesson(lesson.id) });
      return;
    }
    if (lesson.needs) setMessage(scripts.some((s) => s.event === 'tap' && s.blocks.length > 0) ? 'code.tapMe' : 'code.notYet');
    else setMessage('code.notYet');
  };

  const stage = useRef<StageHandle>(null);
  const runner = useRun(stage, {
    world: lesson.world,
    scripts,
    speed,
    stopOnOops: true,
    defaultSay: t('code.say.hello'),
    onSettled,
  });
  const editing = useEditing(scripts, (next) => {
    setScripts(next);
    setMessage(null);
  });

  const wide = width >= 760;
  const stageWidth = wide ? Math.min(width * 0.44, 520) : Math.min(width - 32, 460, (height * 0.36 * lesson.world.cols) / lesson.world.rows);
  const look = friend?.look ?? DEFAULT_LOOK;
  const goalText = message
    ? t(message, { n: String(lesson.maxBlocks ?? 0) })
    : lesson.maxBlocks !== undefined
      ? `${t(lesson.goal)} ${t('code.maxBlocks', { n: String(lesson.maxBlocks) })}`
      : t(lesson.goal);

  const play = () => {
    setMessage(null);
    if (runner.active) runner.reset();
    else runner.start();
  };

  const next = nextLesson(lesson.id);

  const top = (
    <View style={s.top}>
      <View style={s.goalRow}>
        <CreatureView look={look} size={58} />
        <View style={[s.bubble, message && message !== 'code.tapMe' && s.bubbleOops]}>
          <Text style={s.bubbleText}>{goalText}</Text>
          {showHint && <Text style={s.hint}>💡 {t(lesson.hint)}</Text>}
        </View>
      </View>
      <Stage
        ref={stage}
        world={lesson.world}
        items={runner.items}
        watered={runner.watered}
        look={look}
        width={stageWidth}
        onTapCreature={lesson.events ? runner.tap : undefined}
      />
      <CodeControls
        t={t}
        active={runner.active}
        onPlay={play}
        onReset={() => {
          runner.reset();
          setMessage(null);
        }}
        speed={speed}
        onSpeed={setSpeed}
        extra={
          <Pressable
            onPress={() => setShowHint(!showHint)}
            style={({ pressed }) => [s.tool, showHint && s.toolOn, pressed && s.pressed]}
            accessibilityRole="button"
          >
            <Text style={s.toolText}>💡</Text>
          </Pressable>
        }
        counter={lesson.maxBlocks !== undefined ? { used, max: lesson.maxBlocks } : undefined}
      />
    </View>
  );

  const code = (
    <ScrollView style={s.codeScroll} contentContainerStyle={s.code} keyboardShouldPersistTaps="handled">
      <ScriptView editing={editing} t={t} allowSteps={false} allowForever={false} running={runner.running} disabled={runner.active} />
      {used > 0 && !runner.active && (
        <Pressable onPress={editing.clearAll} style={s.clear} accessibilityRole="button">
          <Text style={s.clearText}>🧹 {t('code.clear')}</Text>
        </Pressable>
      )}
    </ScrollView>
  );

  return (
    <Screen
      title={`${number}. ${t(chapter.title)}`}
      right={
        <Pressable onPress={() => setIntro(true)} style={({ pressed }) => [s.round, pressed && s.pressed]} accessibilityRole="button">
          <Text style={s.roundText}>📘</Text>
        </Pressable>
      }
    >
      {wide ? (
        <View style={s.wide}>
          <ScrollView style={s.wideLeft} contentContainerStyle={s.wideLeftContent}>
            {top}
          </ScrollView>
          <View style={s.wideRight}>
            {code}
            <Palette editing={editing} t={t} keys={lesson.palette} disabled={runner.active} />
          </View>
        </View>
      ) : (
        <View style={s.column}>
          {top}
          {code}
          <Palette editing={editing} t={t} keys={lesson.palette} disabled={runner.active} />
        </View>
      )}

      <Modal visible={intro} transparent animationType="fade" onRequestClose={() => setIntro(false)}>
        <View style={s.backdrop}>
          <View style={s.card}>
            <Text style={s.cardEmoji}>{chapter.emoji}</Text>
            <Text style={s.cardTitle}>{t(chapter.title)}</Text>
            <CreatureView look={look} size={110} />
            <Text style={s.cardText}>{t(chapter.intro)}</Text>
            <BigButton label={t('code.letsGo')} emoji="🚀" onPress={() => setIntro(false)} color={chapter.color} />
          </View>
        </View>
      </Modal>

      <Modal visible={won !== null} transparent animationType="fade" onRequestClose={() => setWon(null)}>
        <View style={s.backdrop}>
          <View style={s.card}>
            <Text style={s.cardEmoji}>🎉</Text>
            <Text style={s.cardTitle}>{t('code.won')}</Text>
            <CreatureView look={{ ...look, mouth: 'grin' }} size={110} />
            {won?.newStar && <Text style={s.star}>+1 ⭐</Text>}
            {next ? (
              <BigButton
                label={t('code.nextLesson')}
                emoji="➡️"
                onPress={() => router.replace(`/code/lesson/${next.id}`)}
                color={colors.mint}
                textColor={colors.ink}
              />
            ) : (
              <Text style={s.cardText}>{t('code.allDone')}</Text>
            )}
            <BigButton
              label={next ? t('code.stay') : t('code.toWorkshop')}
              small
              color={colors.card}
              textColor={colors.ink}
              onPress={() => (next ? setWon(null) : router.replace('/code'))}
            />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const s = StyleSheet.create({
  column: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bubble: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 10,
    gap: 4,
    ...shadow,
  },
  bubbleOops: { backgroundColor: '#FFF1D6' },
  bubbleText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  hint: {
    fontSize: 14,
    lineHeight: 19,
    fontFamily: fonts.medium,
    color: colors.inkSoft,
  },
  codeScroll: { flex: 1 },
  code: { padding: 16, paddingBottom: 24 },
  clear: {
    alignSelf: 'flex-start',
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  clearText: { fontSize: 15, fontFamily: fonts.bold, color: colors.inkSoft },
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
  toolOn: { borderColor: colors.sun, backgroundColor: '#FFF6D6' },
  toolText: { fontSize: 20 },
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
  wideLeft: { flex: 1 },
  wideLeftContent: { paddingBottom: 24 },
  wideRight: { flex: 1.1, borderLeftWidth: 2, borderLeftColor: colors.line },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(43,45,66,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 22,
    gap: 12,
    alignItems: 'center',
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
  cardEmoji: { fontSize: 44 },
  cardTitle: {
    fontSize: 26,
    fontFamily: fonts.bold,
    color: colors.ink,
    textAlign: 'center',
  },
  cardText: {
    fontSize: 17,
    lineHeight: 24,
    fontFamily: fonts.medium,
    color: colors.ink,
    textAlign: 'center',
  },
  star: { fontSize: 28, fontFamily: fonts.bold, color: '#E8A400' },
  pressed: { transform: [{ scale: 0.95 }] },
});
