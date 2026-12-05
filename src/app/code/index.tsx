import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CHAPTERS, LESSONS } from '@/code/lessons';
import { blockColor, blockEmoji } from '@/code/blocks';
import { countBlocks, newProject } from '@/code/types';
import { BigButton, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { useAppStore } from '@/store/AppStore';
import { useCodeStore } from '@/store/CodeStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function CodeWorkshop() {
  const { t, friend, codeSolved } = useAppStore();
  const { projects, createProject } = useCodeStore();
  const look = friend?.look ?? DEFAULT_LOOK;
  const nextUp = LESSONS.find((l) => !codeSolved.includes(l.id));

  const startProject = () => {
    const project = newProject(t('code.defaultTitle', { name: friend?.name ?? '' }).trim());
    createProject(project);
    router.push(`/code/${project.id}`);
  };

  return (
    <Screen title={t('section.code')}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.hello}>
          <CreatureView look={look} size={96} />
          <View style={s.bubble}>
            <Text style={s.bubbleText}>{nextUp ? t('code.welcome') : t('code.welcomeDone')}</Text>
          </View>
        </View>

        <Text style={s.heading}>
          📚 {t('code.lessons')} · {codeSolved.filter((id) => LESSONS.some((l) => l.id === id)).length}/{LESSONS.length}
        </Text>
        {CHAPTERS.map((chapter) => (
          <View key={chapter.id} style={[s.chapter, { borderColor: chapter.color }]}>
            <Text style={[s.chapterTitle, { color: chapter.color }]}>
              {chapter.emoji} {t(chapter.title)}
            </Text>
            <View style={s.path}>
              {LESSONS.filter((l) => l.chapter === chapter.id).map((lesson) => {
                const solved = codeSolved.includes(lesson.id);
                const isNext = nextUp?.id === lesson.id;
                return (
                  <Pressable
                    key={lesson.id}
                    onPress={() => router.push(`/code/lesson/${lesson.id}`)}
                    style={({ pressed }) => [
                      s.stop,
                      { borderColor: chapter.color },
                      solved && { backgroundColor: chapter.color },
                      isNext && s.stopNext,
                      pressed && s.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('code.lesson')} ${LESSONS.indexOf(lesson) + 1}`}
                  >
                    <Text style={[s.stopText, solved && s.stopTextSolved]}>{LESSONS.indexOf(lesson) + 1}</Text>
                    {solved && <Text style={s.stopStar}>⭐</Text>}
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        {nextUp && (
          <BigButton label={t('code.continue')} emoji="🚀" onPress={() => router.push(`/code/lesson/${nextUp.id}`)} color={colors.sky} textColor={colors.ink} />
        )}

        <Text style={s.heading}>🎨 {t('code.free')}</Text>
        <Text style={s.sub}>{t('code.freeText')}</Text>
        <BigButton label={t('code.newProject')} emoji="✨" onPress={startProject} color={colors.mint} textColor={colors.ink} />
        {projects.length === 0 ? (
          <Text style={s.empty}>{t('code.noProjects')}</Text>
        ) : (
          projects.map((p) => {
            const blocks = p.scripts.flatMap((sc) => sc.blocks);
            return (
              <Pressable
                key={p.id}
                onPress={() => router.push(`/code/${p.id}`)}
                style={({ pressed }) => [s.project, pressed && s.pressed]}
                accessibilityRole="button"
              >
                <View style={s.projectBlocks}>
                  {blocks.slice(0, 4).map((b) => (
                    <View key={b.id} style={[s.mini, { backgroundColor: blockColor(b) }]}>
                      <Text style={s.miniText}>{blockEmoji(b)}</Text>
                    </View>
                  ))}
                  {blocks.length === 0 && <Text style={s.miniEmpty}>🧩</Text>}
                </View>
                <View style={s.projectInfo}>
                  <Text style={s.projectTitle} numberOfLines={1}>
                    {p.title}
                  </Text>
                  <Text style={s.projectMeta}>{t('code.blockCount', { n: String(p.scripts.reduce((n, sc) => n + countBlocks(sc.blocks), 0)) })}</Text>
                </View>
                <Text style={s.arrow}>→</Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...shadow },
  bubbleText: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold, color: colors.ink },
  heading: { fontSize: 21, fontFamily: fonts.bold, color: colors.ink, marginTop: 8 },
  sub: { fontSize: 15, lineHeight: 21, fontFamily: fonts.medium, color: colors.inkSoft, marginTop: -8 },
  chapter: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, padding: 12, gap: 10 },
  chapterTitle: { fontSize: 18, fontFamily: fonts.bold },
  path: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stop: { width: 56, height: 56, borderRadius: 28, borderWidth: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  stopNext: { transform: [{ scale: 1.12 }], borderStyle: 'dashed' },
  stopText: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink },
  stopTextSolved: { color: '#FFFFFF' },
  stopStar: { position: 'absolute', top: -10, right: -8, fontSize: 18 },
  empty: { fontSize: 15, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center', marginTop: 4 },
  project: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...shadow },
  projectBlocks: { width: 92, flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  mini: { width: 42, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  miniText: { fontSize: 15 },
  miniEmpty: { fontSize: 34 },
  projectInfo: { flex: 1 },
  projectTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  projectMeta: { fontSize: 14, fontFamily: fonts.medium, color: colors.inkSoft },
  arrow: { fontSize: 22, color: colors.inkSoft },
  pressed: { transform: [{ scale: 0.96 }] },
});
