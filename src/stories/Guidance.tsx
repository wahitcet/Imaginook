import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BigButton } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import type { TranslationKey } from '@/i18n';
import { useAppStore } from '@/store/AppStore';
import { colors, fonts, radius, shadow } from '@/theme';
import { IDEA_COUNT, STEP_EMOJI, STEPS, ideaKey, pageTips, readyCheck, storyStep, type CheckItem } from './guide';
import { CARD_EMOJI, CARD_STYLE, type CardKind, type Story } from './types';

/** The hero's tip for the page; tapping it shows the next tip, ✖ hides tips for now. */
export function PageTip({ story, index, onClose }: { story: Story; index: number; onClose: () => void }) {
  const { t } = useAppStore();
  const [turn, setTurn] = useState(0);
  const tips = pageTips(story, index);
  const tip = tips[turn % tips.length];

  return (
    <View style={s.tipRow}>
      <CreatureView look={story.hero.look} size={40} />
      <Pressable onPress={() => setTurn(turn + 1)} style={({ pressed }) => [s.tip, pressed && s.pressed]} accessibilityRole="button">
        <Text style={s.tipText} numberOfLines={2}>
          {t(`tip.${tip}` as TranslationKey, { name: story.hero.name })}
          {tips.length > 1 ? '  💡' : ''}
        </Text>
      </Pressable>
      <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('tip.hide')}>
        <Text style={s.close}>✖️</Text>
      </Pressable>
    </View>
  );
}

const STEP_CARD: Partial<Record<(typeof STEPS)[number], CardKind>> = { start: 'place', problem: 'twist', solution: 'item' };
const STEP_PROMPT = { start: 'prompt.start', problem: 'prompt.twist', solution: 'prompt.item', end: 'prompt.end' } as const;

/** Beginning → problem → solution → end, with this page's part lit up and idea cards to spark the next line. */
export function StoryPath({ story, index }: { story: Story; index: number }) {
  const { t } = useAppStore();
  const step = storyStep(index, story.pages.length);
  const [idea, setIdea] = useState<number | null>(null);
  const card = STEP_CARD[step];
  const params = {
    name: story.hero.name,
    place: t(`card.place.${story.place}` as TranslationKey),
    item: t(`card.item.${story.item}` as TranslationKey),
  };

  return (
    <View style={s.path}>
      <View style={s.steps}>
        {STEPS.map((st, i) => (
          <View key={st} style={s.stepWrap}>
            <View style={[s.step, st === step && s.stepNow]}>
              <Text style={s.stepEmoji}>{STEP_EMOJI[st]}</Text>
              <Text style={[s.stepText, st === step && s.stepTextNow]} numberOfLines={1}>
                {t(`step.${st}` as TranslationKey)}
              </Text>
            </View>
            {i < STEPS.length - 1 && <Text style={s.arrow}>›</Text>}
          </View>
        ))}
      </View>
      <View style={s.promptRow}>
        <CreatureView look={story.hero.look} size={60} />
        <View style={s.prompt}>
          <Text style={s.promptText}>{t(STEP_PROMPT[step], { name: story.hero.name })}</Text>
          {card && (
            <Text style={[s.cardChip, { backgroundColor: CARD_STYLE[card].color }]}>
              {CARD_EMOJI[story[card]]} {t(`card.${card}.${story[card]}` as TranslationKey)}
            </Text>
          )}
          {idea !== null && <Text style={s.idea}>💡 {t(ideaKey(step, idea), params)}</Text>}
        </View>
      </View>
      <Pressable
        onPress={() => setIdea(idea === null ? Math.floor(Math.random() * IDEA_COUNT) + 1 : (idea % IDEA_COUNT) + 1)}
        style={({ pressed }) => [s.ideaButton, pressed && s.pressed]}
        accessibilityRole="button"
      >
        <Text style={s.ideaButtonText}>💡 {t(idea === null ? 'idea.give' : 'idea.another')}</Text>
      </Pressable>
    </View>
  );
}

/** "Is my book ready?": a friendly checklist before reading; tapping a page number jumps there. */
export function ReadyCheck({ story, onGoTo, onRead }: { story: Story; onGoTo: (page: number, item: CheckItem['id']) => void; onRead: () => void }) {
  const { t } = useAppStore();
  const items = readyCheck(story);
  const ready = items.every((i) => i.ok || i.optional);

  return (
    <View style={s.check}>
      <Text style={s.checkTitle}>📋 {t('check.heading')}</Text>
      {items.map((item) => (
        <View key={item.id} style={s.checkItem}>
          <Text style={s.checkMark}>{item.ok ? '✅' : item.optional ? '⭐' : '⬜'}</Text>
          <View style={s.checkBody}>
            <Text style={[s.checkText, item.ok && s.checkDone]}>{t(`check.${item.id}` as TranslationKey)}</Text>
            {item.pages.length > 0 && (
              <View style={s.pageChips}>
                {item.pages.map((p) => (
                  <Pressable key={p} onPress={() => onGoTo(p, item.id)} style={({ pressed }) => [s.pageChip, pressed && s.pressed]} accessibilityRole="button">
                    <Text style={s.pageChipText}>{t('check.page', { n: String(p + 1) })} →</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>
      ))}
      <Text style={s.summary}>{t(ready ? 'check.ready' : 'check.almost', { name: story.hero.name })}</Text>
      <BigButton label={t('reader.autoPlay')} emoji="📖" onPress={onRead} color={ready ? colors.primary : colors.sun} textColor={ready ? '#FFFFFF' : colors.ink} />
    </View>
  );
}

const s = StyleSheet.create({
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingBottom: 8 },
  tip: { flex: 1, backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 2, borderColor: colors.line },
  tipText: { fontSize: 14, lineHeight: 18, fontFamily: fonts.semibold, color: colors.ink },
  close: { fontSize: 14, opacity: 0.6 },
  path: { gap: 10 },
  steps: { flexDirection: 'row', alignItems: 'center' },
  stepWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  step: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line, opacity: 0.6 },
  stepNow: { borderColor: colors.primary, backgroundColor: '#F1ECFF', opacity: 1 },
  stepEmoji: { fontSize: 18 },
  stepText: { fontSize: 12, fontFamily: fonts.bold, color: colors.inkSoft },
  stepTextNow: { color: colors.primary },
  arrow: { fontSize: 18, color: colors.inkSoft, marginHorizontal: 1 },
  promptRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prompt: { flex: 1, backgroundColor: colors.card, borderRadius: radius.md, padding: 12, gap: 6, ...shadow },
  promptText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  cardChip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontSize: 14, fontFamily: fonts.bold, color: colors.ink, overflow: 'hidden' },
  idea: { fontSize: 15, lineHeight: 20, fontFamily: fonts.semibold, color: colors.primary },
  ideaButton: { alignSelf: 'flex-start', backgroundColor: colors.sun, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  ideaButtonText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  check: { gap: 10 },
  checkTitle: { fontSize: 19, fontFamily: fonts.bold, color: colors.ink },
  checkItem: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  checkMark: { fontSize: 20 },
  checkBody: { flex: 1, gap: 6 },
  checkText: { fontSize: 16, fontFamily: fonts.semibold, color: colors.ink, paddingTop: 2 },
  checkDone: { color: colors.inkSoft },
  pageChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pageChip: { backgroundColor: colors.card, borderRadius: 999, borderWidth: 2, borderColor: colors.primary, paddingHorizontal: 10, paddingVertical: 4 },
  pageChipText: { fontSize: 14, fontFamily: fonts.bold, color: colors.primary },
  summary: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink, marginTop: 4 },
  pressed: { transform: [{ scale: 0.96 }] },
});
