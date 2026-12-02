import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';

function newQuestion() {
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 6 + Math.floor(Math.random() * 4);
  return { a, b };
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];

/**
 * A grown-ups-only door: a multiplication most 7-10 year olds cannot answer yet.
 * Google Play's Families policy expects one in front of settings and outside links.
 */
export function ParentalGate({ onPass }: { onPass: () => void }) {
  const { t } = useAppStore();
  const [question, setQuestion] = useState(newQuestion);
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState(false);
  const [shake] = useState(() => new Animated.Value(0));

  const press = (key: string) => {
    if (key === '⌫') {
      setAnswer((v) => v.slice(0, -1));
      return;
    }
    if (key === '✓') {
      if (Number(answer) === question.a * question.b) {
        onPass();
        return;
      }
      setWrong(true);
      setAnswer('');
      setQuestion(newQuestion());
      Animated.sequence(
        [10, -10, 8, -8, 0].map((toValue) => Animated.timing(shake, { toValue, duration: 50, useNativeDriver: true })),
      ).start();
      return;
    }
    setWrong(false);
    setAnswer((v) => (v.length < 3 ? v + key : v));
  };

  return (
    <View style={s.wrap}>
      <Text style={s.lock}>🔒</Text>
      <Text style={s.title}>{t('gate.title')}</Text>
      <Text style={s.hint}>{t('gate.hint')}</Text>
      <Animated.View style={[s.questionBox, { transform: [{ translateX: shake }] }]}>
        <Text style={s.question}>
          {question.a} × {question.b} =
        </Text>
        <Text style={[s.answer, !answer && s.answerEmpty]}>{answer || '?'}</Text>
      </Animated.View>
      <Text style={[s.wrong, !wrong && s.hidden]}>{t('gate.wrong')}</Text>
      <View style={s.pad}>
        {KEYS.map((key) => (
          <Pressable
            key={key}
            onPress={() => press(key)}
            style={({ pressed }) => [s.key, key === '✓' && s.keyOk, pressed && s.pressed]}
            accessibilityRole="button"
            accessibilityLabel={key === '⌫' ? 'delete' : key === '✓' ? 'ok' : key}
          >
            <Text style={[s.keyText, key === '✓' && s.keyOkText]}>{key}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center', padding: 20, gap: 8 },
  lock: { fontSize: 44 },
  title: { fontSize: 24, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  hint: { fontSize: 16, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center' },
  questionBox: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 24, paddingVertical: 14, ...shadow },
  question: { fontSize: 34, fontFamily: fonts.bold, color: colors.ink },
  answer: { fontSize: 34, fontFamily: fonts.bold, color: colors.primary, minWidth: 64, textAlign: 'center' },
  answerEmpty: { color: colors.line },
  wrong: { fontSize: 15, fontFamily: fonts.bold, color: colors.coral },
  hidden: { opacity: 0 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', width: 276, gap: 12, justifyContent: 'center' },
  key: { width: 80, height: 64, borderRadius: radius.md, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4, borderBottomColor: colors.line },
  keyOk: { backgroundColor: colors.primary, borderBottomColor: 'rgba(0,0,0,0.2)' },
  keyText: { fontSize: 26, fontFamily: fonts.bold, color: colors.ink },
  keyOkText: { color: '#FFFFFF' },
  pressed: { transform: [{ scale: 0.94 }] },
});
