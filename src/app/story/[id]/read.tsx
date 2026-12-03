import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useMemo, useState } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { BigButton, Bobbing, Screen } from '@/components/ui';
import { tint } from '@/creatures/color';
import { CreatureView } from '@/creatures/CreatureView';
import { songUri, tunePlayer } from '@/music/sounds';
import { useAppStore } from '@/store/AppStore';
import { useSongStore } from '@/store/SongStore';
import { useStoryStore } from '@/store/StoryStore';
import { PageCanvas } from '@/stories/PageCanvas';
import { ReadingText, readingTime } from '@/stories/ReadingText';
import { CANVAS_H, CANVAS_W } from '@/stories/types';
import { colors, fonts, radius, shadow } from '@/theme';

const TEXT_SIZES = [18, 22, 26, 30, 34] as const;
/** Pause after a page is read before the next one turns, in auto-read. */
const TURN_PAUSE_MS = 1200;
const COVER_MS = 3000;

/** Holds the newest value of something for handlers that are created only once. */
class Latest<T> {
  value: T | null = null;
  set(value: T) {
    this.value = value;
  }
}

const lockPortrait = () => ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});

/** -1 is the cover, 0..n-1 the pages, n the closing page. */
export default function StoryReader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useAppStore();
  const { stories } = useStoryStore();
  const { songs } = useSongStore();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const landscape = screenWidth > screenHeight;
  const story = stories.find((s) => s.id === id);
  const [index, setIndex] = useState(-1);
  const [turn] = useState(() => new Animated.Value(0));
  const [turning] = useState(() => new Latest<boolean>());
  const [autoPlay, setAutoPlay] = useState(false);
  const [textSize, setTextSize] = useState(1);
  // When the current page opened, to light up words at reading pace on pages without a voice.
  const [openedAt, setOpenedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  // The space left between the header and the buttons, so a sideways page always fits on screen.
  const [area, setArea] = useState({ width: 0, height: 0 });

  const page = story && index >= 0 && index < story.pages.length ? story.pages[index] : null;
  const player = useAudioPlayer(page?.audio ?? null);
  const status = useAudioPlayerStatus(player);

  // The book can be read sideways: turning the phone turns the book. Back to upright when leaving.
  useEffect(() => {
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => void lockPortrait();
  }, []);

  const toggleSideways = () => {
    ScreenOrientation.lockAsync(landscape ? ScreenOrientation.OrientationLock.PORTRAIT_UP : ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  };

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

  const total = story?.pages.length ?? 0;
  const text = page?.text.trim() ?? '';
  const voiced = !!page?.audio;
  const textTime = readingTime(text);
  // Whether this page's voice has started, so auto-read waits for it to finish.
  const heard = voiced && (status.playing || status.currentTime > 0.05);

  // A clock for lighting up words on pages read without a voice.
  const pacing = autoPlay && !!page && !voiced && text.length > 0;
  useEffect(() => {
    if (!pacing) return;
    const timer = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(timer);
  }, [pacing]);

  let progress: number | null = null;
  if (voiced && heard && status.duration > 0) progress = status.playing ? status.currentTime / status.duration : 1;
  else if (pacing) progress = Math.min(1, (now - openedAt) / textTime);

  const goTo = (next: number) => {
    if (!story || next < -1 || next > total || turning.value) return;
    // Taps during the turn are ignored, so two quick taps never skip from a stale page.
    turning.set(true);
    const forward = next > index;
    Animated.timing(turn, { toValue: forward ? 1 : -1, duration: 200, useNativeDriver: true }).start(() => {
      player.pause();
      setIndex(next);
      if (next >= total) setAutoPlay(false);
      setOpenedAt(Date.now());
      setNow(Date.now());
      turn.setValue(forward ? -1 : 1);
      Animated.timing(turn, { toValue: 0, duration: 260, useNativeDriver: true }).start(() => turning.set(false));
    });
  };

  // Auto-read: the cover waits a moment, each page waits for its voice (or a calm reading time), then turns.
  const done = voiced ? heard && !status.playing : true;
  useEffect(() => {
    if (!autoPlay || !story || index >= total) return;
    let wait: number;
    if (index === -1) wait = COVER_MS;
    else if (voiced && !heard) wait = 4000 + textTime; // the voice did not start: do not get stuck
    else if (voiced) wait = done ? TURN_PAUSE_MS : -1;
    else wait = textTime + TURN_PAUSE_MS;
    if (wait < 0) return;
    const timer = setTimeout(() => goTo(index + 1), wait);
    return () => clearTimeout(timer);
    // goTo is recreated every render; only these values decide when to turn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, index, voiced, heard, done, textTime, total, story]);

  // Swipe left or right anywhere on the book to turn the page. The swipe handler is made once and
  // calls the latest page-turn through this holder.
  const [swipeTo] = useState(() => new Latest<(step: number) => void>());
  useEffect(() => {
    swipeTo.set((step: number) => {
      setAutoPlay(false);
      goTo(index + step);
    });
  });
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_e, g) => {
          if (g.dx < -60) swipeTo.value?.(1);
          if (g.dx > 60) swipeTo.value?.(-1);
        },
      }),
    [swipeTo],
  );

  if (!story) return <Redirect href="/stories" />;

  const coverColor = tint(story.hero.look.color, 0.55);
  const fontSize = TEXT_SIZES[textSize];
  // Sideways, the picture takes the left and the words the right.
  const canvasWidth = landscape
    ? Math.min((area.width || screenWidth) * 0.58, (((area.height || screenHeight - 200) - 44) * CANVAS_W) / CANVAS_H)
    : Math.min(screenWidth - 32, 560);

  const replay = () => {
    void player.seekTo(0);
    player.play();
  };

  const startAuto = () => {
    if (autoPlay) {
      setAutoPlay(false);
      player.pause();
      return;
    }
    setAutoPlay(true);
    if (index >= total) goTo(-1);
    else if (page?.audio && !status.playing) replay();
    setOpenedAt(Date.now());
  };

  let content;
  if (index === -1) {
    content = (
      <View style={[s.cover, { backgroundColor: coverColor }, landscape && s.coverWide]}>
        <View style={landscape ? s.coverSide : s.coverStack}>
          <Text style={s.coverTitle}>{story.title}</Text>
          <Text style={s.coverHero}>{t('reader.hero', { name: story.hero.name })}</Text>
          {!autoPlay && <BigButton label={t('reader.start')} emoji="📖" onPress={() => goTo(0)} color={colors.card} textColor={colors.ink} />}
        </View>
        <Bobbing>
          <CreatureView look={story.hero.look} size={landscape ? Math.min(220, screenHeight - 170) : Math.min(260, screenWidth - 100)} />
        </Bobbing>
      </View>
    );
  } else if (page) {
    content = (
      <View style={[s.pageWrap, landscape && s.pageWide]}>
        <View style={s.canvasFrame}>
          <PageCanvas page={page} width={canvasWidth} />
        </View>
        <View style={landscape ? s.textSide : s.textBelow}>
          {text.length > 0 && <ReadingText text={text} progress={progress} fontSize={fontSize} />}
          {page.audio && !autoPlay && (
            <Pressable onPress={status.playing ? () => player.pause() : replay} style={({ pressed }) => [s.listen, pressed && s.pressed]} accessibilityRole="button">
              <Text style={s.listenText}>{status.playing ? `⏸️ ${t('recorder.pause')}` : `🔊 ${t('reader.replay')}`}</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  } else {
    content = (
      <View style={[s.cover, { backgroundColor: coverColor }, landscape && s.coverWide]}>
        <View style={landscape ? s.coverSide : s.coverStack}>
          <Text style={s.theEnd}>{t('reader.theEnd')}</Text>
          <View style={s.endButtons}>
            <BigButton label={t('reader.again')} emoji="🔁" onPress={() => goTo(-1)} color={colors.card} textColor={colors.ink} />
            <BigButton label={t('reader.backToShelf')} emoji="📚" onPress={() => router.replace('/stories')} />
          </View>
        </View>
        <Bobbing>
          <CreatureView look={{ ...story.hero.look, eyes: 'sparkle', mouth: 'open' }} size={landscape ? Math.min(200, screenHeight - 170) : Math.min(220, screenWidth - 120)} />
        </Bobbing>
      </View>
    );
  }

  const pageTurn = {
    opacity: turn.interpolate({ inputRange: [-1, -0.6, 0, 0.6, 1], outputRange: [0, 1, 1, 1, 0] }),
    transform: [
      { perspective: 900 },
      { translateX: turn.interpolate({ inputRange: [-1, 0, 1], outputRange: [80, 0, -80] }) },
      { rotateY: turn.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-70deg', '0deg', '70deg'] }) },
    ],
  };

  return (
    <Screen
      title={story.title}
      right={
        <View style={s.headerButtons}>
          <HeaderButton label="A−" onPress={() => setTextSize(Math.max(0, textSize - 1))} disabled={textSize === 0} a11y={t('reader.smaller')} />
          <HeaderButton label="A+" onPress={() => setTextSize(Math.min(TEXT_SIZES.length - 1, textSize + 1))} disabled={textSize === TEXT_SIZES.length - 1} a11y={t('reader.bigger')} />
          <HeaderButton label="🔄" onPress={toggleSideways} a11y={t('reader.rotate')} />
        </View>
      }
    >
      <View style={s.flex} onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })} {...swipe.panHandlers}>
        <ScrollView contentContainerStyle={[s.content, landscape && s.contentWide]}>
          <Animated.View style={pageTurn}>{content}</Animated.View>
        </ScrollView>
      </View>
      <View style={[s.nav, landscape && s.navWide]}>
        <Pressable
          onPress={() => {
            setAutoPlay(false);
            goTo(index - 1);
          }}
          disabled={index === -1}
          style={({ pressed }) => [s.navButton, index === -1 && s.off, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel="<"
        >
          <Text style={s.navText}>◀</Text>
        </Pressable>
        <View style={s.middle}>
          <Pressable onPress={startAuto} style={({ pressed }) => [s.auto, autoPlay && s.autoOn, pressed && s.pressed]} accessibilityRole="button">
            <Text style={[s.autoText, autoPlay && s.autoTextOn]}>{autoPlay ? `⏸️ ${t('reader.stop')}` : `▶️ ${t('reader.autoPlay')}`}</Text>
          </Pressable>
          {index >= 0 && (
            <View style={s.dots}>
              {story.pages.map((p, i) => (
                <View key={p.id} style={[s.dot, i === index && s.dotActive]} />
              ))}
            </View>
          )}
        </View>
        <Pressable
          onPress={() => {
            setAutoPlay(false);
            goTo(index + 1);
          }}
          disabled={index >= total}
          style={({ pressed }) => [s.navButton, s.navNext, index >= total && s.off, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel=">"
        >
          <Text style={[s.navText, s.navTextNext]}>▶</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

function HeaderButton({ label, onPress, disabled, a11y }: { label: string; onPress: () => void; disabled?: boolean; a11y: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.headerButton, disabled && s.off, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={4}
    >
      <Text style={s.headerButtonText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  headerButtons: { flexDirection: 'row', gap: 6 },
  headerButton: { minWidth: 42, height: 42, borderRadius: 21, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, ...shadow },
  headerButtonText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  content: { padding: 16, paddingBottom: 24, flexGrow: 1 },
  contentWide: { paddingVertical: 8 },
  cover: { borderRadius: radius.lg, padding: 24, alignItems: 'center', gap: 18, ...shadow },
  coverWide: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 16 },
  coverStack: { alignItems: 'center', gap: 16, alignSelf: 'stretch' },
  coverSide: { flex: 1, alignItems: 'center', gap: 16 },
  coverTitle: { fontSize: 32, lineHeight: 40, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  coverHero: { fontSize: 18, fontFamily: fonts.semibold, color: colors.ink },
  theEnd: { fontSize: 44, fontFamily: fonts.bold, color: colors.ink },
  endButtons: { alignSelf: 'stretch', gap: 12 },
  pageWrap: { alignItems: 'center', gap: 16 },
  pageWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  canvasFrame: { borderRadius: 21, borderWidth: 3, borderColor: colors.line, ...shadow },
  textBelow: { alignSelf: 'stretch', alignItems: 'center', gap: 14 },
  textSide: { flex: 1, gap: 14, paddingTop: 4 },
  listen: { backgroundColor: colors.mint, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 12, alignSelf: 'center' },
  listenText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  nav: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 20, paddingTop: 8, gap: 12 },
  navWide: { paddingBottom: 10, paddingTop: 4 },
  navButton: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  navNext: { backgroundColor: colors.primary },
  navText: { fontSize: 26, color: colors.ink },
  navTextNext: { color: '#FFFFFF' },
  middle: { flex: 1, alignItems: 'center', gap: 8 },
  auto: { backgroundColor: colors.sun, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, ...shadow },
  autoOn: { backgroundColor: colors.ink },
  autoText: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  autoTextOn: { color: '#FFFFFF' },
  dots: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line },
  dotActive: { backgroundColor: colors.primary, width: 22 },
  off: { opacity: 0.35 },
  pressed: { transform: [{ scale: 0.94 }] },
});
