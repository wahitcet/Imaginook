import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BigButton, Screen } from '@/components/ui';
import { CreatureView } from '@/creatures/CreatureView';
import { newId, type Creature } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { useStoryStore } from '@/store/StoryStore';
import { CARD_EMOJI, CARD_STYLE, ITEMS, PLACES, TWISTS, newPage, pick, type CardKind, type ItemId, type PlaceId, type TwistId } from '@/stories/types';
import { colors, fonts, radius, shadow } from '@/theme';

type Cards = { place: PlaceId; twist: TwistId; item: ItemId };
const DECKS: Record<CardKind, readonly string[]> = { place: PLACES, twist: TWISTS, item: ITEMS };

function drawDifferent<T extends string>(deck: readonly T[], current: T): T {
  let next = pick(deck);
  while (next === current && deck.length > 1) next = pick(deck);
  return next;
}

export default function NewStory() {
  const { t, creatures, friendId } = useAppStore();
  const { target } = useTourContext();
  const { createStory } = useStoryStore();

  const [step, setStep] = useState<'hero' | 'cards' | 'title'>('hero');
  const [hero, setHero] = useState<Creature | null>(creatures.find((c) => c.id === friendId) ?? creatures[0] ?? null);
  const [drawn, setDrawn] = useState<Cards>(() => ({ place: pick(PLACES), twist: pick(TWISTS), item: pick(ITEMS) }));
  const [revealed, setRevealed] = useState<Record<CardKind, boolean>>({ place: false, twist: false, item: false });
  const [title, setTitle] = useState('');

  if (creatures.length === 0 || !hero) {
    return (
      <Screen title={t('story.new')}>
        <View style={s.center}>
          <Text style={s.big}>🧪</Text>
          <Text style={s.question}>{t('story.needCreature')}</Text>
          <BigButton label={t('home.createFirst')} color={colors.mint} textColor={colors.ink} onPress={() => router.replace('/lab')} />
        </View>
      </Screen>
    );
  }

  const create = () => {
    const id = newId();
    const now = Date.now();
    createStory({
      id,
      title: title.trim() || t('story.defaultTitle', { name: hero.name }),
      hero: { name: hero.name, look: hero.look },
      ...drawn,
      pages: [newPage()],
      createdAt: now,
      updatedAt: now,
    });
    router.replace(`/story/${id}/edit`);
  };

  if (step === 'hero') {
    return (
      <Screen title={t('story.new')} tour="storyNew">
        <ScrollView contentContainerStyle={s.content}>
          <Text style={s.question}>{t('story.pickHero')}</Text>
          <View ref={target('storyNew.heroes')} style={s.heroGrid}>
            {creatures.map((c) => (
              <Pressable key={c.id} onPress={() => setHero(c)} style={[s.heroCard, c.id === hero.id && s.heroSelected]}>
                <CreatureView look={c.look} size={120} />
                <Text style={s.heroName} numberOfLines={1}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
          <View ref={target('storyNew.next')} collapsable={false}>
            <BigButton label={t('lab.next')} emoji="➡️" onPress={() => setStep('cards')} style={s.next} />
          </View>
        </ScrollView>
      </Screen>
    );
  }

  if (step === 'cards') {
    const allRevealed = revealed.place && revealed.twist && revealed.item;
    return (
      <Screen title={t('story.drawCards')}>
        <ScrollView contentContainerStyle={s.content}>
          <Text style={s.question}>{t('story.tapCards')}</Text>
          {(['place', 'twist', 'item'] as const).map((kind) => (
            <StoryCard
              key={kind}
              kind={kind}
              value={drawn[kind]}
              revealed={revealed[kind]}
              onReveal={() => setRevealed((r) => ({ ...r, [kind]: true }))}
              onRedraw={() => setDrawn((d) => ({ ...d, [kind]: drawDifferent(DECKS[kind], d[kind]) }))}
            />
          ))}
          {allRevealed && <BigButton label={t('lab.next')} emoji="➡️" onPress={() => setStep('title')} style={s.next} />}
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen title={t('story.titleStep')}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.cover}>
          <CreatureView look={hero.look} size={190} />
        </View>
        <Text style={s.question}>{t('story.askTitle')}</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={t('story.defaultTitle', { name: hero.name })}
          placeholderTextColor={colors.inkSoft}
          maxLength={40}
          style={s.input}
        />
        <BigButton label={t('story.start')} emoji="✏️" color={colors.mint} textColor={colors.ink} onPress={create} style={s.next} />
      </ScrollView>
    </Screen>
  );
}

function StoryCard({
  kind,
  value,
  revealed,
  onReveal,
  onRedraw,
}: {
  kind: CardKind;
  value: string;
  revealed: boolean;
  onReveal: () => void;
  onRedraw: () => void;
}) {
  const { t } = useAppStore();
  const [flip] = useState(() => new Animated.Value(1));
  const style = CARD_STYLE[kind];

  // Squeeze the card flat, swap its face, then open it again: a simple flip that works everywhere.
  const turn = (atMiddle: () => void) => {
    Animated.timing(flip, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      atMiddle();
      Animated.timing(flip, { toValue: 1, duration: 170, useNativeDriver: true }).start();
    });
  };

  return (
    <Animated.View style={[s.card, { borderColor: style.color, transform: [{ scaleX: flip }] }]}>
      {revealed ? (
        <View style={s.cardFace}>
          <Text style={s.cardEmoji}>{CARD_EMOJI[value as keyof typeof CARD_EMOJI]}</Text>
          <View style={s.flex}>
            <Text style={[s.cardKind, { color: style.color }]}>
              {style.emoji} {t(`card.${kind}` as TranslationKey)}
            </Text>
            <Text style={s.cardText}>{t(`card.${kind}.${value}` as TranslationKey)}</Text>
          </View>
          <Pressable onPress={() => turn(onRedraw)} style={s.redraw} accessibilityRole="button" accessibilityLabel={t('story.redraw')} hitSlop={6}>
            <Text style={s.redrawText}>🔄</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable onPress={() => turn(onReveal)} style={[s.cardBack, { backgroundColor: style.color }]} accessibilityRole="button">
          <Text style={s.cardBackEmoji}>{style.emoji}</Text>
          <Text style={s.cardBackText}>{t(`card.${kind}` as TranslationKey)}</Text>
          <Text style={s.cardBackHint}>{t('story.tapToOpen')}</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  big: { fontSize: 64 },
  question: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  heroGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  heroCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: 8, alignItems: 'center', borderWidth: 4, borderColor: 'transparent', ...shadow },
  heroSelected: { borderColor: colors.primary, backgroundColor: '#F1ECFF' },
  heroName: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink, maxWidth: 120 },
  next: { marginTop: 8 },
  card: { borderRadius: radius.lg, borderWidth: 4, backgroundColor: colors.card, minHeight: 110, overflow: 'hidden', ...shadow },
  cardFace: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12, flex: 1 },
  cardEmoji: { fontSize: 46 },
  cardKind: { fontSize: 14, fontFamily: fonts.bold },
  cardText: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink, lineHeight: 26 },
  redraw: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  redrawText: { fontSize: 22 },
  cardBack: { flex: 1, minHeight: 110, alignItems: 'center', justifyContent: 'center', padding: 12 },
  cardBackEmoji: { fontSize: 36 },
  cardBackText: { fontSize: 20, fontFamily: fonts.bold, color: '#FFFFFF' },
  cardBackHint: { fontSize: 14, fontFamily: fonts.semibold, color: '#FFFFFF', opacity: 0.9 },
  cover: { alignItems: 'center' },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    borderWidth: 3,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 22,
    fontFamily: fonts.bold,
    color: colors.ink,
  },
});
