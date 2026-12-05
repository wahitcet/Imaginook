import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CHAPTERS, LESSONS } from '@/code/lessons';
import { BigButton, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { BackdropView, SpriteImage } from '@/game/GameStage';
import { TEMPLATES, makeTemplate, type TemplateId } from '@/game/templates';
import { blankGame, countGameBlocks, type GameProject } from '@/game/types';
import { useAppStore } from '@/store/AppStore';
import { useCodeStore } from '@/store/CodeStore';
import { useStoryStore } from '@/store/StoryStore';
import { useTourContext } from '@/tour/TourProvider';
import { colors, fonts, radius, shadow } from '@/theme';

export default function CodeWorkshop() {
  const { t, friend, codeSolved, creatures } = useAppStore();
  const { games, createGame } = useCodeStore();
  const { stories } = useStoryStore();
  const { target } = useTourContext();
  const look = friend?.look ?? DEFAULT_LOOK;
  const nextUp = LESSONS.find((l) => !codeSolved.includes(l.id));

  const open = (game: GameProject) => {
    createGame(game);
    router.push(`/code/game/${game.id}`);
  };
  const newGame = () => open(blankGame(t('game.defaultTitle', { name: friend?.name ?? '' }).trim(), friend?.id ?? null));
  const firstGame = () => {
    const game = blankGame(t('game.defaultTitle', { name: friend?.name ?? '' }).trim(), friend?.id ?? null);
    createGame(game);
    router.push(`/code/game/${game.id}?first=1`);
  };
  const fromTemplate = (id: TemplateId) => open(makeTemplate(id, t, friend?.id ?? null));

  return (
    <Screen title={t('section.code')} tour="code">
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.hello}>
          <CreatureView look={look} size={96} />
          <View style={s.bubble}>
            <Text style={s.bubbleText}>{t('game.welcome')}</Text>
          </View>
        </View>

        <Text style={s.heading}>🎮 {t('game.studio')}</Text>
        <Pressable ref={target('code.first')} onPress={firstGame} style={({ pressed }) => [s.first, pressed && s.pressed]} accessibilityRole="button">
          <Text style={s.firstEmoji}>🧑‍🏫</Text>
          <View style={s.flex}>
            <Text style={s.firstTitle}>{t('tour.firstCard')}</Text>
            <Text style={s.firstText}>{t('tour.firstCardText')}</Text>
          </View>
          <Text style={s.arrow}>→</Text>
        </Pressable>
        <BigButton label={t('game.newGame')} emoji="✨" onPress={newGame} color={colors.mint} textColor={colors.ink} />

        <Text style={s.sub}>{t('game.samples')}</Text>
        <View ref={target('code.samples')} style={s.templates}>
          {TEMPLATES.map((tpl) => (
            <Pressable key={tpl.id} onPress={() => fromTemplate(tpl.id)} style={({ pressed }) => [s.template, pressed && s.pressed]} accessibilityRole="button">
              <Text style={s.templateEmoji}>{tpl.emoji}</Text>
              <Text style={s.templateTitle}>{t(tpl.title)}</Text>
              <Text style={s.templateText}>{t(tpl.text)}</Text>
            </Pressable>
          ))}
        </View>

        {games.length > 0 && <Text style={s.sub}>{t('game.myGames')}</Text>}
        {games.map((g) => (
          <Pressable
            key={g.id}
            onPress={() => router.push(`/code/game/${g.id}`)}
            style={({ pressed }) => [s.project, pressed && s.pressed]}
            accessibilityRole="button"
          >
            <View style={s.thumb} pointerEvents="none">
              <BackdropView backdrop={g.backdrops[0]} width={96} stories={stories} />
              <View style={s.thumbSprites}>
                {g.sprites.slice(0, 3).map((sp) => (
                  <SpriteImage key={sp.id} look={sp.look} width={26} creatures={creatures} />
                ))}
              </View>
            </View>
            <View style={s.projectInfo}>
              <Text style={s.projectTitle} numberOfLines={1}>
                {g.title}
              </Text>
              <Text style={s.projectMeta}>{t('game.meta', { sprites: String(g.sprites.length), blocks: String(countGameBlocks(g)) })}</Text>
            </View>
            <Text style={s.arrow}>→</Text>
          </Pressable>
        ))}

        <Text ref={target('code.lessons')} style={s.heading}>
          📚 {t('code.lessons')} · {codeSolved.filter((id) => LESSONS.some((l) => l.id === id)).length}/{LESSONS.length}
        </Text>
        <Text style={s.sub}>{nextUp ? t('code.welcome') : t('code.welcomeDone')}</Text>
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
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 760, width: '100%', alignSelf: 'center' },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...shadow },
  bubbleText: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold, color: colors.ink },
  heading: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink, marginTop: 8 },
  sub: { fontSize: 16, lineHeight: 21, fontFamily: fonts.bold, color: colors.inkSoft },
  flex: { flex: 1 },
  first: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFF4C2',
    borderRadius: radius.md,
    padding: 14,
    borderWidth: 3,
    borderColor: colors.sun,
    ...shadow,
  },
  firstEmoji: { fontSize: 36 },
  firstTitle: { fontSize: 19, fontFamily: fonts.bold, color: colors.ink },
  firstText: { fontSize: 14, fontFamily: fonts.medium, color: colors.inkSoft },
  templates: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  template: { flexBasis: '30%', flexGrow: 1, minWidth: 150, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, gap: 4, ...shadow },
  templateEmoji: { fontSize: 34 },
  templateTitle: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  templateText: { fontSize: 13, lineHeight: 18, fontFamily: fonts.medium, color: colors.inkSoft },
  chapter: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 3, padding: 12, gap: 10 },
  chapterTitle: { fontSize: 18, fontFamily: fonts.bold },
  path: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stop: { width: 56, height: 56, borderRadius: 28, borderWidth: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  stopNext: { transform: [{ scale: 1.12 }], borderStyle: 'dashed' },
  stopText: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink },
  stopTextSolved: { color: '#FFFFFF' },
  stopStar: { position: 'absolute', top: -10, right: -8, fontSize: 18 },
  project: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 10, ...shadow },
  thumb: { width: 96, height: 72, borderRadius: 10, overflow: 'hidden' },
  thumbSprites: { position: 'absolute', bottom: 4, left: 4, right: 4, flexDirection: 'row', justifyContent: 'space-around' },
  projectInfo: { flex: 1 },
  projectTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  projectMeta: { fontSize: 14, fontFamily: fonts.medium, color: colors.inkSoft },
  arrow: { fontSize: 22, color: colors.inkSoft },
  pressed: { transform: [{ scale: 0.96 }] },
});
