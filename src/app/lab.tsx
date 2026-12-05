import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';

import { BigButton, Bobbing, Screen } from '@/components/ui';
import { tint } from '@/creatures/color';
import { CreatureView } from '@/creatures/CreatureView';
import {
  ACCENT_COLORS,
  ACCESSORIES,
  ARMS,
  BODIES,
  BODY_COLORS,
  BROWS,
  CHEEKS,
  DEFAULT_LOOK,
  EYES,
  EYE_COLORS,
  FOODS,
  HABITATS,
  LEGS,
  MOUTHS,
  NOSES,
  PATTERNS,
  POWERS,
  TAILS,
  TOPS,
  MAX_SIZE,
  MIN_SIZE,
  SIZABLE,
  TRAIT_EMOJI,
  WINGS,
  SHINES,
  SHINE_BASE,
  SHINE_STOPS,
  isPremiumPart,
  partRewardId,
  newId,
  randomLook,
  randomName,
  type CreatureLook,
  type FoodId,
  type HabitatId,
  type PowerId,
  type SizablePart,
} from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { COSTS, shineRewardId } from '@/rewards/catalog';
import { useAppStore } from '@/store/AppStore';
import { useTourContext } from '@/tour/TourProvider';
import { colors, radius, shadow, fonts } from '@/theme';

type PartKey = 'body' | 'legs' | 'arms' | 'pattern' | 'eyes' | 'brows' | 'nose' | 'mouth' | 'cheeks' | 'top' | 'wings' | 'tail' | 'accessory';
type GroupKey = 'body' | 'face' | 'extras' | 'color';

const PARTS: Record<PartKey, { options: readonly string[]; emoji: string; face?: boolean }> = {
  body: { options: BODIES, emoji: '🫧' },
  legs: { options: LEGS, emoji: '🦶' },
  arms: { options: ARMS, emoji: '💪' },
  pattern: { options: PATTERNS, emoji: '🐆' },
  eyes: { options: EYES, emoji: '👀', face: true },
  brows: { options: BROWS, emoji: '🤨', face: true },
  nose: { options: NOSES, emoji: '👃', face: true },
  mouth: { options: MOUTHS, emoji: '👄', face: true },
  cheeks: { options: CHEEKS, emoji: '😊', face: true },
  top: { options: TOPS, emoji: '🦄' },
  wings: { options: WINGS, emoji: '🪽' },
  tail: { options: TAILS, emoji: '🦎' },
  accessory: { options: ACCESSORIES, emoji: '🎀' },
};

const GROUPS: { key: GroupKey; emoji: string; parts: PartKey[] }[] = [
  { key: 'body', emoji: '🫧', parts: ['body', 'legs', 'arms', 'pattern'] },
  { key: 'face', emoji: '😊', parts: ['eyes', 'brows', 'nose', 'mouth', 'cheeks'] },
  { key: 'extras', emoji: '✨', parts: ['top', 'wings', 'tail', 'accessory'] },
  { key: 'color', emoji: '🎨', parts: [] },
];

const MAX_UNDO = 30;

export default function Lab() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t, creatures, saveCreature, isOpen } = useAppStore();
  const { target, emit } = useTourContext();
  // A locked treasure the child tapped: explain how to open it.
  const [lockedCost, setLockedCost] = useState<number | null>(null);
  const { width } = useWindowDimensions();
  const existing = creatures.find((c) => c.id === id);

  const [step, setStep] = useState<'look' | 'identity'>('look');
  const [group, setGroup] = useState<GroupKey>('body');
  const [part, setPart] = useState<PartKey>('body');
  const [look, setLookState] = useState<CreatureLook>(existing?.look ?? DEFAULT_LOOK);
  const [history, setHistory] = useState<CreatureLook[]>([]);

  // Every change remembers the previous look, so the child can freely try things and undo.
  const setLook = (next: CreatureLook) => {
    setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), look]);
    setLookState(next);
  };
  const undo = () => {
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory((h) => h.slice(0, -1));
    setLookState(previous);
  };
  const chooseGroup = (key: GroupKey) => {
    setGroup(key);
    const first = GROUPS.find((g) => g.key === key)?.parts[0];
    if (first) setPart(first);
  };
  const groupParts = GROUPS.find((g) => g.key === group)?.parts ?? [];
  const [name, setName] = useState(existing?.name ?? '');
  const [power, setPower] = useState<PowerId | null>(existing?.power ?? null);
  const [habitat, setHabitat] = useState<HabitatId | null>(existing?.habitat ?? null);
  const [food, setFood] = useState<FoodId | null>(existing?.food ?? null);
  const [showNameHint, setShowNameHint] = useState(false);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setShowNameHint(true);
      return;
    }
    const creatureId = existing?.id ?? newId();
    saveCreature({
      id: creatureId,
      name: trimmed,
      look,
      power,
      habitat,
      food,
      createdAt: existing?.createdAt ?? Date.now(),
    });
    // Editing came from the creature's card, so go back to it; a new creature gets its card now.
    if (existing) router.back();
    else router.replace(`/creature/${creatureId}`);
  };

  if (step === 'identity') {
    return (
      <Screen title={t('lab.identityTitle')}>
        <KeyboardAvoidingView behavior="height" style={s.flex}>
          <ScrollView contentContainerStyle={s.identity} keyboardShouldPersistTaps="handled">
            <View style={s.identityTop}>
              <Pressable onPress={() => setStep('look')}>
                <CreatureView look={look} size={165} />
              </Pressable>
              <View style={s.flex}>
                <Text style={s.label}>{t('lab.name')}</Text>
                <TextInput
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    setShowNameHint(false);
                  }}
                  placeholder={t('lab.namePlaceholder')}
                  placeholderTextColor={colors.inkSoft}
                  maxLength={16}
                  style={s.input}
                />
                <BigButton small emoji="🎲" label={t('lab.randomName')} color={colors.sun} textColor={colors.ink} onPress={() => setName(randomName())} />
              </View>
            </View>
            {showNameHint && <Text style={s.hint}>{t('lab.needName')}</Text>}

            <TraitPicker title={t('lab.power')} prefix="power" options={POWERS} value={power} onChange={setPower} />
            <TraitPicker title={t('lab.habitat')} prefix="habitat" options={HABITATS} value={habitat} onChange={setHabitat} />
            <TraitPicker title={t('lab.food')} prefix="food" options={FOODS} value={food} onChange={setFood} />

            <BigButton label={t('common.save')} emoji="✨" color={colors.mint} textColor={colors.ink} onPress={save} style={s.saveButton} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>
    );
  }

  // Three thumbnails per row on phones; capped so tablets get more columns instead of giant thumbnails.
  const thumbSize = Math.min(120, Math.floor((width - 32 - 2 * 10) / 3) - 12);
  const partInfo = PARTS[part];

  return (
    <Screen title={t('lab.title')} tour="lab">
      <View ref={target('lab.stage')} style={[s.stage, { backgroundColor: tint(look.color) }]}>
        <View style={[s.stageBlob, s.stageBlobA]} />
        <View style={[s.stageBlob, s.stageBlobB]} />
        <Bobbing distance={6}>
          <CreatureView look={look} size={Math.min(270, width - 110)} />
        </Bobbing>
        <Pressable
          onPress={undo}
          disabled={history.length === 0}
          style={({ pressed }) => [s.roundButton, s.undo, history.length === 0 && s.roundButtonOff, pressed && s.roundPressed]}
          accessibilityRole="button"
          accessibilityLabel={t('lab.undo')}
        >
          <Text style={s.roundEmoji}>↩️</Text>
        </Pressable>
        <Pressable
          ref={target('lab.tools')}
          onPress={() => setLook(randomLook(isOpen))}
          style={({ pressed }) => [s.roundButton, s.dice, pressed && s.dicePressed]}
          accessibilityRole="button"
          accessibilityLabel={t('lab.shuffle')}
        >
          <Text style={s.roundEmoji}>🎲</Text>
        </Pressable>
      </View>

      <ScrollView ref={target('lab.colors')} horizontal showsHorizontalScrollIndicator={false} style={s.noGrow} contentContainerStyle={s.colorStrip}>
        {BODY_COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => {
              setLook({ ...look, color: c, shine: null });
              emit('lab.color');
            }}
            style={[s.stripSwatch, { backgroundColor: c }, c === look.color && !look.shine && s.stripSwatchSelected]}
            accessibilityRole="button"
          />
        ))}
      </ScrollView>

      <View ref={target('lab.groups')} style={s.groups}>
        {GROUPS.map((item) => {
          const active = item.key === group;
          return (
            <Pressable key={item.key} onPress={() => chooseGroup(item.key)} style={[s.group, active && s.groupActive]}>
              <Text style={s.groupEmoji}>{item.emoji}</Text>
              <Text style={[s.groupLabel, active && s.groupLabelActive]} numberOfLines={1}>
                {t(`group.${item.key}` as TranslationKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {groupParts.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.noGrow} contentContainerStyle={s.tabs}>
          {groupParts.map((key) => {
            const active = key === part;
            return (
              <Pressable key={key} onPress={() => setPart(key)} style={[s.tab, active && s.tabActive]}>
                <Text style={[s.tabLabel, active && s.tabLabelActive]}>
                  {PARTS[key].emoji} {t(`part.${key}` as TranslationKey)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {group !== 'color' && isSizable(part) && (
        <SizeStepper label={t('lab.size')} value={look.sizes[part]} onChange={(level) => setLook({ ...look, sizes: { ...look.sizes, [part]: level } })} />
      )}

      <ScrollView ref={target('lab.options')} style={s.flex} contentContainerStyle={s.options}>
        {group === 'color' ? (
          <View style={s.colorArea}>
            <Text style={s.label}>{t('lab.colorBody')}</Text>
            <Swatches options={BODY_COLORS} value={look.shine ? '' : look.color} onChange={(color) => setLook({ ...look, color, shine: null })} />
            <Text style={s.label}>{t('lab.shines')}</Text>
            <View style={s.swatches}>
              {SHINES.map((shine) => {
                const open = isOpen(shineRewardId(shine));
                const stops = SHINE_STOPS[shine];
                return (
                  <Pressable
                    key={shine}
                    onPress={() => (open ? setLook({ ...look, shine, color: SHINE_BASE[shine] }) : setLockedCost(COSTS.shine))}
                    style={[s.swatch, s.shineSwatch, { backgroundColor: stops[1], borderColor: stops[0] }, look.shine === shine && s.swatchSelected]}
                    accessibilityRole="button"
                  >
                    <View style={[s.shineHalf, { backgroundColor: stops[stops.length - 2] }]} />
                    <Text style={s.shineMark}>{open ? '✨' : '🔒'}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={s.label}>{t('lab.colorAccent')}</Text>
            <Swatches options={ACCENT_COLORS} value={look.accent} onChange={(accent) => setLook({ ...look, accent })} />
            <Text style={s.label}>{t('lab.colorEye')}</Text>
            <Swatches options={EYE_COLORS} value={look.eye} onChange={(eye) => setLook({ ...look, eye })} />
            <Text style={s.label}>{t('lab.colorExtra')}</Text>
            <Swatches options={ACCENT_COLORS} value={look.extra} onChange={(extra) => setLook({ ...look, extra })} />
          </View>
        ) : (
          <View style={s.optionGrid}>
            {partInfo.options.map((option) => {
              const candidate = { ...look, [part]: option } as CreatureLook;
              const selected = look[part] === option;
              const locked = isPremiumPart(part, option) && !isOpen(partRewardId(part, option));
              return (
                <Pressable
                  key={option}
                  onPress={() => {
                    if (locked) return setLockedCost(COSTS.part);
                    setLook(candidate);
                    emit('lab.option');
                  }}
                  style={({ pressed }) => [s.option, selected && s.optionSelected, locked && s.optionLocked, pressed && s.optionPressed]}
                >
                  <View style={locked && s.lockedArt}>
                    <CreatureView look={candidate} size={partInfo.face ? thumbSize * 0.8 : thumbSize} focus={partInfo.face ? 'face' : 'full'} />
                  </View>
                  {locked && <Text style={s.lockBadge}>🔒</Text>}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {lockedCost !== null && (
        <View style={s.lockNotice}>
          <Text style={s.lockNoticeText}>🎁 {t('treasure.locked', { count: String(lockedCost) })}</Text>
          <View style={s.lockNoticeRow}>
            <Pressable onPress={() => router.push('/treasure')} style={s.lockNoticeButton} accessibilityRole="button">
              <Text style={s.lockNoticeButtonText}>{t('treasure.go')} →</Text>
            </Pressable>
            <Pressable onPress={() => setLockedCost(null)} style={s.lockNoticeButton} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <Text style={s.lockNoticeButtonText}>✕</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View ref={target('lab.next')} style={s.footer}>
        <BigButton label={t('lab.next')} emoji="➡️" onPress={() => setStep('identity')} />
      </View>
    </Screen>
  );
}

function isSizable(part: string): part is SizablePart {
  return (SIZABLE as readonly string[]).includes(part);
}

/** Five big steps from tiny to huge, easy to tap for small fingers. */
function SizeStepper({ label, value, onChange }: { label: string; value: number; onChange: (level: number) => void }) {
  const levels: number[] = [];
  for (let level = MIN_SIZE; level <= MAX_SIZE; level++) levels.push(level);
  return (
    <View style={s.sizeRow}>
      <Text style={s.sizeLabel}>📏 {label}</Text>
      <Pressable
        onPress={() => onChange(Math.max(MIN_SIZE, value - 1))}
        disabled={value <= MIN_SIZE}
        style={({ pressed }) => [s.sizeButton, value <= MIN_SIZE && s.sizeButtonOff, pressed && s.optionPressed]}
        accessibilityRole="button"
        accessibilityLabel="-"
      >
        <Text style={s.sizeButtonText}>−</Text>
      </Pressable>
      <View style={s.sizeDots}>
        {levels.map((level) => (
          <Pressable
            key={level}
            onPress={() => onChange(level)}
            hitSlop={6}
            style={[s.sizeDot, { width: 12 + (level - MIN_SIZE) * 4, height: 12 + (level - MIN_SIZE) * 4 }, level <= value && s.sizeDotOn]}
          />
        ))}
      </View>
      <Pressable
        onPress={() => onChange(Math.min(MAX_SIZE, value + 1))}
        disabled={value >= MAX_SIZE}
        style={({ pressed }) => [s.sizeButton, value >= MAX_SIZE && s.sizeButtonOff, pressed && s.optionPressed]}
        accessibilityRole="button"
        accessibilityLabel="+"
      >
        <Text style={s.sizeButtonText}>+</Text>
      </Pressable>
    </View>
  );
}

function Swatches({ options, value, onChange }: { options: readonly string[]; value: string; onChange: (c: string) => void }) {
  return (
    <View style={s.swatches}>
      {options.map((c) => (
        <Pressable key={c} onPress={() => onChange(c)} style={[s.swatch, { backgroundColor: c }, c === value && s.swatchSelected]} accessibilityRole="button" />
      ))}
    </View>
  );
}

function TraitPicker<T extends PowerId | HabitatId | FoodId>({
  title,
  prefix,
  options,
  value,
  onChange,
}: {
  title: string;
  prefix: 'power' | 'habitat' | 'food';
  options: readonly T[];
  value: T | null;
  onChange: (v: T | null) => void;
}) {
  const { t } = useAppStore();
  return (
    <View style={s.trait}>
      <Text style={s.label}>{title}</Text>
      <View style={s.chips}>
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable key={option} onPress={() => onChange(selected ? null : option)} style={[s.chip, selected && s.chipSelected]}>
              <Text style={[s.chipText, selected && s.chipTextSelected]}>
                {TRAIT_EMOJI[option]} {t(`${prefix}.${option}` as TranslationKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  noGrow: { flexGrow: 0 },
  stage: {
    marginHorizontal: 16,
    marginTop: 4,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    overflow: 'hidden',
  },
  stageBlob: { position: 'absolute', borderRadius: 999, backgroundColor: '#FFFFFF' },
  stageBlobA: { width: 120, height: 120, top: -40, left: -30, opacity: 0.35 },
  stageBlobB: { width: 70, height: 70, bottom: 16, right: 24, opacity: 0.3 },
  roundButton: {
    position: 'absolute',
    top: 12,
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  roundButtonOff: { opacity: 0.35 },
  roundPressed: { transform: [{ scale: 0.92 }] },
  roundEmoji: { fontSize: 26 },
  undo: { left: 12, backgroundColor: colors.card },
  dice: { right: 12, backgroundColor: colors.sun },
  dicePressed: { transform: [{ rotate: '25deg' }, { scale: 0.92 }] },
  groups: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  group: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: 'transparent',
    ...shadow,
  },
  groupActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  groupEmoji: { fontSize: 24 },
  groupLabel: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  groupLabelActive: { color: '#FFFFFF' },
  colorStrip: { paddingHorizontal: 16, paddingTop: 12, gap: 10, alignItems: 'center' },
  stripSwatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: '#FFFFFF', ...shadow },
  stripSwatchSelected: { width: 48, height: 48, borderRadius: 24, borderColor: colors.ink, borderWidth: 4 },
  tabs: { paddingHorizontal: 16, gap: 8, paddingVertical: 10 },
  tab: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  tabActive: { borderColor: colors.primary, backgroundColor: '#F1ECFF' },
  tabLabel: { fontSize: 15, fontFamily: fonts.bold, color: colors.inkSoft },
  tabLabelActive: { color: colors.primary },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 6 },
  sizeLabel: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink, marginRight: 'auto' },
  sizeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0,0,0,0.2)',
  },
  sizeButtonOff: { opacity: 0.3 },
  sizeButtonText: { fontSize: 26, lineHeight: 30, fontFamily: fonts.bold, color: '#FFFFFF' },
  sizeDots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sizeDot: { borderRadius: 999, backgroundColor: colors.line },
  sizeDotOn: { backgroundColor: colors.primary },

  options: { padding: 16, paddingTop: 4 },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  option: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 6,
    borderWidth: 3,
    borderColor: 'transparent',
    ...shadow,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: '#F1ECFF' },
  optionPressed: { transform: [{ scale: 0.95 }] },
  optionLocked: { backgroundColor: '#FFF6DA' },
  lockedArt: { opacity: 0.45 },
  lockBadge: { position: 'absolute', top: 4, right: 6, fontSize: 20 },
  lockNotice: { marginHorizontal: 16, marginTop: 8, backgroundColor: colors.sun, borderRadius: radius.md, padding: 12, gap: 8, ...shadow },
  lockNoticeText: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  lockNoticeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  lockNoticeButton: { backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  lockNoticeButtonText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  shineSwatch: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  shineHalf: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%', transform: [{ skewY: '-20deg' }] },
  shineMark: { fontSize: 18 },

  colorArea: { gap: 10 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 },
  swatch: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: colors.line },
  swatchSelected: { borderColor: colors.ink, borderWidth: 5, transform: [{ scale: 1.1 }] },

  footer: { padding: 16, paddingBottom: 24 },

  identity: { padding: 16, paddingBottom: 40, gap: 8 },
  identityTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink, marginBottom: 6 },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    borderWidth: 3,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 22,
    fontFamily: fonts.bold,
    color: colors.ink,
    marginBottom: 8,
  },
  hint: { fontSize: 16, fontFamily: fonts.bold, color: colors.coral },
  trait: { marginTop: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 3,
    borderColor: colors.line,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 16, fontFamily: fonts.semibold, color: colors.ink },
  chipTextSelected: { color: '#FFFFFF' },
  saveButton: { marginTop: 24 },
});
