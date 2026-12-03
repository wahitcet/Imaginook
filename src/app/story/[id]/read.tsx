import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { BigButton, Bobbing, Screen } from '@/components/ui';
import { tint } from '@/creatures/color';
import { CreatureView } from '@/creatures/CreatureView';
import { songUri, tunePlayer } from '@/music/sounds';
import { useAppStore } from '@/store/AppStore';
import { useSongStore } from '@/store/SongStore';
import { useStoryStore } from '@/store/StoryStore';
import { PageCanvas } from '@/stories/PageCanvas';
import { colors, fonts, radius, shadow } from '@/theme';

/** -1 is the cover, 0..n-1 the pages, n the closing page. */
export default function StoryReader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useAppStore();
  const { stories } = useStoryStore();
  const { songs } = useSongStore();
  const { width: screenWidth } = useWindowDimensions();
  const story = stories.find((s) => s.id === id);
  const [index, setIndex] = useState(-1);
  const [fade] = useState(() => new Animated.Value(1));

  const page = story && index >= 0 && index < story.pages.length ? story.pages[index] : null;
  const player = useAudioPlayer(page?.audio ?? null);
  const status = useAudioPlayerStatus(player);

  // Read each page aloud with the child's own voice as soon as it opens.
  useEffect(() => {
    if (page?.audio) player.play();
  }, [player, page?.audio]);

  // The story's song plays softly all through the book, on repeat; a page may choose its own instead.
  // The same song carries on from page to page without starting over.
  const songId = page?.song ?? story?.song ?? null;
  const song = songId ? songs.find((s) => s.id === songId) : undefined;
  const songPlayer = useAudioPlayer(null);
  const songSource = song ? songUri(song) : null;
  useEffect(() => {
    if (!songSource) {
      songPlayer.pause();
      return;
    }
    songPlayer.replace(songSource);
    tunePlayer(songPlayer, { loop: true });
    songPlayer.play();
    return () => songPlayer.pause();
  }, [songPlayer, songSource]);

  // Turn the music down while the child's voice is speaking, so every word is heard.
  // Runs after the source changes too, because a new source starts at full volume.
  useEffect(() => {
    tunePlayer(songPlayer, { volume: status.playing ? 0.18 : 0.55 });
  }, [songPlayer, songSource, status.playing]);

  if (!story) return <Redirect href="/stories" />;

  const total = story.pages.length;
  const coverColor = tint(story.hero.look.color, 0.55);
  const canvasWidth = Math.min(screenWidth - 32, 560);

  const goTo = (next: number) => {
    Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => {
      player.pause();
      setIndex(next);
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    });
  };

  const replay = () => {
    void player.seekTo(0);
    player.play();
  };

  let content;
  if (index === -1) {
    content = (
      <View style={[s.cover, { backgroundColor: coverColor }]}>
        <Text style={s.coverTitle}>{story.title}</Text>
        <Bobbing>
          <CreatureView look={story.hero.look} size={Math.min(280, screenWidth - 80)} />
        </Bobbing>
        <Text style={s.coverHero}>{t('reader.hero', { name: story.hero.name })}</Text>
        <BigButton label={t('reader.start')} emoji="📖" onPress={() => goTo(0)} color={colors.card} textColor={colors.ink} />
      </View>
    );
  } else if (page) {
    content = (
      <View style={s.pageWrap}>
        <View style={s.canvasFrame}>
          <PageCanvas page={page} width={canvasWidth} />
        </View>
        {page.text.length > 0 && <Text style={s.pageText}>{page.text}</Text>}
        {page.audio && (
          <Pressable onPress={status.playing ? () => player.pause() : replay} style={({ pressed }) => [s.listen, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.listenText}>{status.playing ? `⏸️ ${t('recorder.pause')}` : `🔊 ${t('reader.replay')}`}</Text>
          </Pressable>
        )}
      </View>
    );
  } else {
    content = (
      <View style={[s.cover, { backgroundColor: coverColor }]}>
        <Text style={s.theEnd}>{t('reader.theEnd')}</Text>
        <Bobbing>
          <CreatureView look={{ ...story.hero.look, eyes: 'sparkle', mouth: 'open' }} size={Math.min(240, screenWidth - 100)} />
        </Bobbing>
        <View style={s.endButtons}>
          <BigButton label={t('reader.again')} emoji="🔁" onPress={() => goTo(-1)} color={colors.card} textColor={colors.ink} />
          <BigButton label={t('reader.backToShelf')} emoji="📚" onPress={() => router.replace('/stories')} />
        </View>
      </View>
    );
  }

  return (
    <Screen title={story.title}>
      <ScrollView contentContainerStyle={s.content}>
        <Animated.View style={{ opacity: fade }}>{content}</Animated.View>
      </ScrollView>
      {index >= 0 && (
        <View style={s.nav}>
          <Pressable onPress={() => goTo(index - 1)} style={({ pressed }) => [s.navButton, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel="<">
            <Text style={s.navText}>◀</Text>
          </Pressable>
          <View style={s.dots}>
            {story.pages.map((p, i) => (
              <View key={p.id} style={[s.dot, i === index && s.dotActive]} />
            ))}
          </View>
          {index < total ? (
            <Pressable onPress={() => goTo(index + 1)} style={({ pressed }) => [s.navButton, s.navNext, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel=">">
              <Text style={[s.navText, s.navTextNext]}>▶</Text>
            </Pressable>
          ) : (
            <View style={s.navButtonPlaceholder} />
          )}
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 24, flexGrow: 1 },
  cover: { borderRadius: radius.lg, padding: 24, alignItems: 'center', gap: 18, ...shadow },
  coverTitle: { fontSize: 32, lineHeight: 40, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  coverHero: { fontSize: 18, fontFamily: fonts.semibold, color: colors.ink },
  theEnd: { fontSize: 44, fontFamily: fonts.bold, color: colors.ink },
  endButtons: { alignSelf: 'stretch', gap: 12 },
  pageWrap: { alignItems: 'center', gap: 16 },
  canvasFrame: { borderRadius: 21, borderWidth: 3, borderColor: colors.line, ...shadow },
  pageText: { fontSize: 22, lineHeight: 32, fontFamily: fonts.medium, color: colors.ink, alignSelf: 'stretch' },
  listen: { backgroundColor: colors.mint, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 12 },
  listenText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  nav: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 20, paddingTop: 8, gap: 12 },
  navButton: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  navNext: { backgroundColor: colors.primary },
  navButtonPlaceholder: { width: 64 },
  navText: { fontSize: 26, color: colors.ink },
  navTextNext: { color: '#FFFFFF' },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line },
  dotActive: { backgroundColor: colors.primary, width: 22 },
  pressed: { transform: [{ scale: 0.94 }] },
});
