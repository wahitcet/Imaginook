import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BigButton, Screen } from '@/components/ui';
import { tint } from '@/creatures/color';
import { CreatureView } from '@/creatures/CreatureView';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { useStoryStore } from '@/store/StoryStore';
import { colors, fonts, radius, shadow } from '@/theme';

export default function Bookshelf() {
  const { t } = useAppStore();
  const { target } = useTourContext();
  const { stories } = useStoryStore();

  return (
    <Screen title={t('section.story')} tour="stories">
      <ScrollView contentContainerStyle={s.content}>
        <View ref={target('stories.new')} collapsable={false}>
          <BigButton label={t('story.new')} emoji="✨" color={colors.sky} textColor={colors.ink} onPress={() => router.push('/story/new')} />
        </View>

        <Text style={s.heading}>📚 {t('story.shelf')}</Text>
        {stories.length === 0 ? (
          <Text style={s.empty}>{t('story.emptyShelf')}</Text>
        ) : (
          <View style={s.grid}>
            {stories.map((story) => (
              <View key={story.id} style={s.bookWrap}>
                <Pressable
                  onPress={() => router.push(`/story/${story.id}/read`)}
                  style={({ pressed }) => [s.book, { backgroundColor: tint(story.hero.look.color, 0.45) }, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <View style={s.spine} />
                  <CreatureView look={story.hero.look} size={110} />
                  <Text style={s.title} numberOfLines={2}>
                    {story.title}
                  </Text>
                  <Text style={s.pages}>{t('story.pageCount', { count: String(story.pages.length) })}</Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push(`/story/${story.id}/edit`)}
                  style={({ pressed }) => [s.edit, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={s.editText}>✏️ {t('story.edit')}</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  heading: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink, marginTop: 24, marginBottom: 12 },
  empty: { fontSize: 17, fontFamily: fonts.medium, color: colors.inkSoft, lineHeight: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  bookWrap: { flexBasis: '46%', flexGrow: 1, gap: 8 },
  book: {
    borderRadius: radius.md,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    padding: 12,
    paddingLeft: 22,
    alignItems: 'center',
    minHeight: 210,
    ...shadow,
  },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 12, backgroundColor: 'rgba(0,0,0,0.12)' },
  title: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center', marginTop: 4 },
  pages: { fontSize: 13, fontFamily: fonts.semibold, color: colors.inkSoft, marginTop: 2 },
  edit: { backgroundColor: colors.card, borderRadius: 999, paddingVertical: 8, alignItems: 'center', borderWidth: 2, borderColor: colors.line },
  editText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  pressed: { transform: [{ scale: 0.97 }] },
});
