import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius } from '@/theme';
import { deleteAudioFile } from './files';
import { MAX_RECORDING_MS } from './types';

const RECORDING_OPTIONS = { ...RecordingPresets.HIGH_QUALITY, directory: 'document' as const };

function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Record, listen to and delete the child's voice for one page. Recordings stay on the phone. */
export function Recorder({ uri, onChange }: { uri: string | null; onChange: (uri: string | null) => void }) {
  const { t } = useAppStore();
  const recorder = useAudioRecorder(RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(recorder);
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const [denied, setDenied] = useState(false);

  const start = async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setDenied(true);
      return;
    }
    setDenied(false);
    player.pause();
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
  };

  const stop = async () => {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (recorder.uri) {
      deleteAudioFile(uri);
      onChange(recorder.uri);
    }
  };

  // Keep pages short and files small.
  const tooLong = recorderState.isRecording && recorderState.durationMillis >= MAX_RECORDING_MS;
  useEffect(() => {
    if (tooLong) void stop();
    // stop() is recreated every render; only the time limit should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tooLong]);

  const togglePlay = () => {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish || status.currentTime >= status.duration - 0.05) void player.seekTo(0);
    player.play();
  };

  const remove = () =>
    Alert.alert(t('recorder.deleteTitle'), '', [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          player.pause();
          deleteAudioFile(uri);
          onChange(null);
        },
      },
    ]);

  if (recorderState.isRecording) {
    return (
      <View style={s.row}>
        <Pressable onPress={stop} style={({ pressed }) => [s.big, s.stop, pressed && s.pressed]} accessibilityRole="button">
          <Text style={s.bigText}>⏹️ {t('recorder.stop')}</Text>
        </Pressable>
        <View style={s.liveDot} />
        <Text style={s.time}>{formatTime(recorderState.durationMillis)}</Text>
      </View>
    );
  }

  return (
    <View>
      <View style={s.row}>
        {uri ? (
          <>
            <Pressable onPress={togglePlay} style={({ pressed }) => [s.big, s.play, pressed && s.pressed]} accessibilityRole="button">
              <Text style={s.bigText}>{status.playing ? `⏸️ ${t('recorder.pause')}` : `▶️ ${t('recorder.listen')}`}</Text>
            </Pressable>
            <Pressable onPress={start} style={({ pressed }) => [s.small, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={t('recorder.again')}>
              <Text style={s.smallText}>🎙️</Text>
            </Pressable>
            <Pressable onPress={remove} style={({ pressed }) => [s.small, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={t('common.delete')}>
              <Text style={s.smallText}>🗑️</Text>
            </Pressable>
          </>
        ) : (
          <Pressable onPress={start} style={({ pressed }) => [s.big, s.record, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.bigText}>🎙️ {t('recorder.record')}</Text>
          </Pressable>
        )}
      </View>
      {denied && <Text style={s.denied}>{t('recorder.denied')}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  big: {
    flex: 1,
    minHeight: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  record: { backgroundColor: colors.coral },
  stop: { backgroundColor: colors.ink },
  play: { backgroundColor: colors.mint },
  bigText: { fontSize: 18, fontFamily: fonts.bold, color: '#FFFFFF' },
  small: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.line,
  },
  smallText: { fontSize: 24 },
  liveDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.coral },
  time: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink, minWidth: 56 },
  denied: { marginTop: 6, fontSize: 15, fontFamily: fonts.semibold, color: colors.coral },
  pressed: { transform: [{ scale: 0.96 }] },
});
