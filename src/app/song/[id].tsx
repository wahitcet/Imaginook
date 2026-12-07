import { useAudioPlayer } from 'expo-audio';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import { MusicCanvas } from '@/music/MusicCanvas';
import { playNote, releaseNotePlayers, songUri, warmUpInstrument } from '@/music/sounds';
import { stepSeconds } from '@/music/synth';
import {
  COLS,
  FUNNY_INSTRUMENTS,
  INSTRUMENTS,
  MAX_SONG_STROKES,
  TEMPOS,
  instrumentRewardId,
  type InstrumentId,
  type MusicStroke,
  type TempoId,
} from '@/music/types';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { useSongStore } from '@/store/SongStore';
import { colors, fonts, radius, shadow } from '@/theme';

const MAX_UNDO = 40;

export default function SoundPainter() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, friend, isOpen } = useAppStore();
  const { target, emit } = useTourContext();
  const { songs, updateSong, deleteSong } = useSongStore();
  const { width: screenWidth } = useWindowDimensions();
  const song = songs.find((s) => s.id === id);

  const [instrument, setInstrument] = useState<InstrumentId>('piano');
  const [erase, setErase] = useState(false);
  const [history, setHistory] = useState<MusicStroke[][]>([]);
  const [playing, setPlaying] = useState(false);
  const [activeCol, setActiveCol] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [playhead] = useState(() => new Animated.Value(0));
  const [bounce] = useState(() => new Animated.Value(0));
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  const clock = useRef<ReturnType<typeof setInterval> | null>(null);
  const playingNow = useRef(false);
  const player = useAudioPlayer(null);

  // Note players are only loaded while the child draws; during a song they are let go so the
  // song has the sound system to itself.
  // Loaded a moment after the last instrument tap: tapping through instruments fast must not open
  // and close ten players each time (the tap's own preview note still sounds right away).
  useEffect(() => {
    if (playing) return;
    const timer = setTimeout(() => warmUpInstrument(instrument), 350);
    return () => clearTimeout(timer);
  }, [instrument, playing]);
  useEffect(() => releaseNotePlayers, []);

  // Dance while the music plays.
  useEffect(() => {
    if (!playing || !song) return;
    const beat = stepSeconds(song.tempo) * 2000;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, { toValue: 1, duration: beat / 2, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(bounce, { toValue: 0, duration: beat / 2, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      bounce.setValue(0);
    };
  }, [playing, song, bounce]);

  const stop = useCallback(() => {
    if (clock.current) clearInterval(clock.current);
    clock.current = null;
    animation.current?.stop();
    animation.current = null;
    player.pause();
    playingNow.current = false;
    setPlaying(false);
    setActiveCol(null);
  }, [player]);

  useEffect(() => stop, [stop]);

  const singing = useMemo(() => activeCol !== null && !!song?.strokes.some((s) => s.cells.some(([c]) => c === activeCol)), [activeCol, song?.strokes]);

  const onNote = useCallback((inst: InstrumentId, row: number) => playNote(inst, row), []);

  const onStroke = useCallback(
    (stroke: MusicStroke) => {
      if (!song) return;
      if (song.strokes.length >= MAX_SONG_STROKES) {
        setNotice(t('song.full'));
        return;
      }
      setHistory((h) => [...h, song.strokes].slice(-MAX_UNDO));
      updateSong(song.id, (s) => ({ ...s, strokes: [...s.strokes, stroke] }));
      emit('song.stroke');
    },
    [song, updateSong, t, emit],
  );

  const onErase = useCallback(
    (index: number) => {
      if (!song) return;
      setHistory((h) => [...h, song.strokes].slice(-MAX_UNDO));
      updateSong(song.id, (s) => ({ ...s, strokes: s.strokes.filter((_, i) => i !== index) }));
    },
    [song, updateSong],
  );

  if (!song) return <Redirect href="/songs" />;

  const canvasWidth = Math.min(screenWidth - 32, 560);
  const look = friend?.look ?? DEFAULT_LOOK;

  const play = () => {
    // A ref, not `playing`: two fast taps land before React re-renders, and both would start a clock.
    if (playingNow.current) {
      stop();
      return;
    }
    emit('song.play');
    playingNow.current = true;
    if (clock.current) clearInterval(clock.current);
    releaseNotePlayers();
    player.replace(songUri(song));
    player.play();
    setPlaying(true);
    playhead.setValue(0);
    // The play line follows the music itself, not a separate timer: it waits for the sound to
    // really start (slow tablets need a moment) and then glides on the native side, so a busy
    // app can never make the line and the music drift apart.
    const step = stepSeconds(song.tempo);
    const total = COLS * step;
    const askedAt = Date.now();
    let started = false;
    clock.current = setInterval(() => {
      const t = player.currentTime;
      if (!started) {
        if (t <= 0) {
          if (Date.now() - askedAt > 4000) stop(); // the sound never came: give up quietly
          return;
        }
        started = true;
        playhead.setValue(t / step);
        const anim = Animated.timing(playhead, {
          toValue: COLS,
          duration: Math.max(0, (total - t) * 1000),
          easing: Easing.linear,
          useNativeDriver: true,
        });
        animation.current = anim;
        anim.start();
      }
      if (t >= total || !player.playing) {
        stop();
        return;
      }
      // Light up the notes under the play line, and let the creature sing them.
      const col = Math.min(COLS - 1, Math.floor(t / step));
      setActiveCol((prev) => (prev === col ? prev : col));
    }, 40);
  };

  const setTempo = (tempo: TempoId) => {
    stop();
    updateSong(song.id, (s) => ({ ...s, tempo }));
  };

  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    updateSong(song.id, (s) => ({ ...s, strokes: prev }));
    setNotice(null);
  };

  const confirmDelete = () => {
    Alert.alert(t('song.delete'), t('song.deleteText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          stop();
          deleteSong(song.id);
          router.replace('/songs');
        },
      },
    ]);
  };

  const translateY = bounce.interpolate({ inputRange: [0, 1], outputRange: [0, -14] });
  const rotate = bounce.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] });
  const hint = erase ? t('song.eraseHint') : song.template && song.strokes.length < 3 ? t('song.templateHint') : t('song.hint');

  return (
    <Screen
      tour="songEdit"
      title={song.title}
      right={
        <Pressable
          onPress={confirmDelete}
          style={({ pressed }) => [s.roundButton, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={t('common.delete')}
        >
          <Text style={s.roundEmoji}>🗑️</Text>
        </Pressable>
      }
    >
      <ScrollView contentContainerStyle={s.content} scrollEnabled={!playing} keyboardShouldPersistTaps="handled">
        <View style={s.stage}>
          <Animated.View style={{ transform: [{ translateY }, { rotate }] }}>
            <CreatureView look={singing ? { ...look, mouth: 'open' } : look} size={104} />
          </Animated.View>
          <View style={s.stageRight}>
            <View style={s.bubble}>
              <Text style={s.bubbleText}>{notice ?? hint}</Text>
            </View>
            <View ref={target('song.play')} style={s.playRow}>
              <Pressable onPress={play} style={({ pressed }) => [s.playButton, playing && s.stopButton, pressed && s.pressed]} accessibilityRole="button">
                <Text style={s.playText}>{playing ? `⏹ ${t('song.stop')}` : `▶ ${t('song.play')}`}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={s.tempoRow}>
          {(Object.keys(TEMPOS) as TempoId[]).map((tempo) => (
            <Pressable key={tempo} onPress={() => setTempo(tempo)} style={[s.tempo, song.tempo === tempo && s.tempoActive]} accessibilityRole="button">
              <Text style={[s.tempoText, song.tempo === tempo && s.tempoTextActive]}>
                {tempo === 'slow' ? '🐢' : tempo === 'normal' ? '🚶' : '🐇'} {t(`tempo.${tempo}`)}
              </Text>
            </Pressable>
          ))}
        </View>

        <View ref={target('song.canvas')} style={s.canvasFrame}>
          <MusicCanvas
            song={song}
            width={canvasWidth - 6}
            instrument={instrument}
            erase={erase}
            disabled={playing}
            onStroke={onStroke}
            onErase={onErase}
            onNote={onNote}
            playhead={playhead}
            playing={playing}
            activeCol={activeCol}
          />
        </View>

        <View ref={target('song.instruments')} style={s.instruments}>
          {[...INSTRUMENTS, ...FUNNY_INSTRUMENTS.filter((i) => isOpen(instrumentRewardId(i.id)))].map((inst) => {
            const selected = !erase && instrument === inst.id;
            return (
              <Pressable
                key={inst.id}
                onPress={() => {
                  setInstrument(inst.id);
                  setErase(false);
                  playNote(inst.id, 4);
                }}
                style={({ pressed }) => [s.instrument, { backgroundColor: inst.color }, selected && s.instrumentSelected, pressed && s.pressed]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={s.instrumentEmoji}>{inst.emoji}</Text>
                <Text style={s.instrumentName}>{t(`instrument.${inst.id}`)}</Text>
              </Pressable>
            );
          })}
        </View>

        {FUNNY_INSTRUMENTS.some((i) => !isOpen(instrumentRewardId(i.id))) && (
          <Pressable onPress={() => router.push('/treasure')} style={({ pressed }) => [s.funny, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.funnyText}>
              🎁 {t('song.funny')}: {FUNNY_INSTRUMENTS.map((i) => i.emoji).join(' ')} →
            </Text>
          </Pressable>
        )}

        <View ref={target('song.tools')} style={s.tools}>
          <Pressable onPress={() => setErase(!erase)} style={({ pressed }) => [s.tool, erase && s.toolActive, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.toolText}>🧽 {t('song.eraser')}</Text>
          </Pressable>
          <Pressable
            onPress={undo}
            disabled={history.length === 0}
            style={({ pressed }) => [s.tool, history.length === 0 && s.toolDisabled, pressed && s.pressed]}
            accessibilityRole="button"
          >
            <Text style={s.toolText}>↩️ {t('lab.undo')}</Text>
          </Pressable>
        </View>

        <Text style={s.label}>🏷️ {t('song.name')}</Text>
        <TextInput value={song.title} onChangeText={(title) => updateSong(song.id, (s) => ({ ...s, title }))} maxLength={40} style={s.input} />
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  roundButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  roundEmoji: { fontSize: 22 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stageRight: { flex: 1, gap: 10 },
  bubble: { backgroundColor: colors.card, borderRadius: radius.md, padding: 12, ...shadow },
  bubbleText: { fontSize: 15, lineHeight: 20, fontFamily: fonts.semibold, color: colors.ink },
  playRow: { flexDirection: 'row' },
  playButton: {
    flex: 1,
    backgroundColor: colors.mint,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  stopButton: { backgroundColor: colors.coral },
  playText: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink },
  tempoRow: { flexDirection: 'row', gap: 8 },
  tempo: { flex: 1, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, alignItems: 'center' },
  tempoActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  tempoText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  tempoTextActive: { color: '#FFFFFF' },
  canvasFrame: { alignSelf: 'center', borderRadius: 19, borderWidth: 3, borderColor: colors.line, backgroundColor: colors.card, ...shadow },
  instruments: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  instrument: {
    flexBasis: '30%',
    flexGrow: 1,
    borderRadius: radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 4,
    borderColor: 'transparent',
    borderBottomWidth: 6,
    borderBottomColor: 'rgba(0,0,0,0.2)',
  },
  instrumentSelected: { borderColor: colors.ink, transform: [{ scale: 1.05 }] },
  instrumentEmoji: { fontSize: 30 },
  instrumentName: { fontSize: 15, fontFamily: fonts.bold, color: '#FFFFFF' },
  tools: { flexDirection: 'row', gap: 10 },
  funny: { alignSelf: 'stretch', backgroundColor: colors.sun, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  funnyText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  tool: { flex: 1, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, alignItems: 'center' },
  toolActive: { borderColor: colors.primary, backgroundColor: '#EFE8FF' },
  toolDisabled: { opacity: 0.4 },
  toolText: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  label: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink, marginTop: 6 },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  pressed: { transform: [{ scale: 0.95 }] },
});
