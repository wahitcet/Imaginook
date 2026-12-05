import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BigButton, Bobbing, Screen } from '@/components/ui';
import { tint } from '@/creatures/color';
import { CreatureView } from '@/creatures/CreatureView';
import { DEFAULT_LOOK } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import { dayKey } from '@/quests/quests';
import { useAppStore } from '@/store/AppStore';
import { colors, radius, shadow, fonts } from '@/theme';
import { useFirstVisitTour, useTourContext } from '@/tour/TourProvider';

type Section = { key: TranslationKey; tour: string; emoji: string; color: string; href?: '/lab' | '/stories' | '/songs' | '/quests' | '/code' | '/arcade' };

const SECTIONS: Section[] = [
  { key: 'section.lab', tour: 'home.lab', emoji: '🧪', color: colors.mint, href: '/lab' },
  { key: 'section.story', tour: 'home.story', emoji: '📖', color: colors.sky, href: '/stories' },
  { key: 'section.sound', tour: 'home.sound', emoji: '🎵', color: colors.coral, href: '/songs' },
  { key: 'section.quest', tour: 'home.quest', emoji: '⭐', color: colors.sun, href: '/quests' },
  { key: 'section.code', tour: 'home.code', emoji: '🤖', color: '#B39DFF', href: '/code' },
  { key: 'section.arcade', tour: 'home.arcade', emoji: '🕹️', color: '#FF9F43', href: '/arcade' },
];

const LOGO_COLORS = [colors.primary, colors.coral, colors.sun, colors.mint, colors.sky, colors.pink];

function Logo() {
  return (
    <Text style={s.logo} accessibilityRole="header">
      {'Imaginook'.split('').map((letter, i) => (
        <Text key={i} style={{ color: LOGO_COLORS[i % LOGO_COLORS.length] }}>
          {letter}
        </Text>
      ))}
    </Text>
  );
}

export default function Home() {
  const { t, friend, creatures, stars, quests } = useAppStore();
  const questsDone = quests.day === dayKey() ? quests.done.length : 0;
  const { target, start, emit } = useTourContext();
  useFirstVisitTour(friend ? 'home' : 'welcome');

  const topBar = (
    <View style={s.topBar}>
      <Logo />
      <View style={s.topRight}>
        <Pressable
          onPress={() => start(friend ? 'home' : 'welcome')}
          style={({ pressed }) => [s.gear, pressed && s.pressed]}
          accessibilityRole="button"
          hitSlop={8}
        >
          <Text style={s.gearText}>❓</Text>
        </Pressable>
        <Pressable
          ref={target('home.stars')}
          onPress={() => router.push('/treasure')}
          style={({ pressed }) => [s.starPill, pressed && s.pressed]}
          accessibilityRole="button"
        >
          <Text style={s.starText}>⭐ {stars}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/settings')} style={s.gear} accessibilityRole="button" hitSlop={8}>
          <Text style={s.gearText}>⚙️</Text>
        </Pressable>
      </View>
    </View>
  );

  if (!friend) {
    return (
      <Screen>
        {topBar}
        <ScrollView contentContainerStyle={s.welcome}>
          <View style={[s.halo, { backgroundColor: tint(DEFAULT_LOOK.color) }]}>
            <Bobbing>
              <CreatureView look={DEFAULT_LOOK} size={275} />
            </Bobbing>
          </View>
          <Text style={s.welcomeTitle}>{t('home.welcomeTitle')}</Text>
          <Text style={s.welcomeText}>{t('home.welcomeText')}</Text>
          <View ref={target('home.createFirst')} collapsable={false}>
            <BigButton
              label={t('home.createFirst')}
              emoji="🧪"
              onPress={() => {
                emit('nav:lab');
                router.push('/lab');
              }}
              color={colors.mint}
            />
          </View>
        </ScrollView>
      </Screen>
    );
  }

  return (
    <Screen>
      {topBar}
      <ScrollView contentContainerStyle={s.content}>
        <Pressable ref={target('home.friend')} onPress={() => router.push(`/creature/${friend.id}`)} style={s.friendArea}>
          <View style={s.bubble}>
            <Text style={s.bubbleText}>{t('home.hello', { name: friend.name })}</Text>
            <View style={s.bubbleTail} />
          </View>
          <View style={[s.halo, { backgroundColor: tint(friend.look.color) }]}>
            <Bobbing>
              <CreatureView look={friend.look} size={255} />
            </Bobbing>
          </View>
        </Pressable>

        <View style={s.grid}>
          {SECTIONS.map((section) => {
            const href = section.href;
            return (
              <Pressable
                key={section.key}
                ref={target(section.tour)}
                disabled={!href}
                onPress={() => href && router.push(href)}
                style={({ pressed }) => [s.tile, { backgroundColor: section.color }, !href && s.tileSoon, pressed && s.pressed]}
                accessibilityRole="button"
              >
                <Text style={s.tileEmoji}>{section.emoji}</Text>
                <Text style={s.tileLabel}>{t(section.key)}</Text>
                {!href && <Text style={s.soon}>{t('common.comingSoon')}</Text>}
                {section.href === '/quests' && <Text style={s.questCount}>{questsDone}/3 ✅</Text>}
              </Pressable>
            );
          })}
        </View>

        <View style={s.smallRow}>
          <Pressable onPress={() => router.push('/treasure')} style={({ pressed }) => [s.smallTile, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.smallEmoji}>🎁</Text>
            <Text style={s.smallLabel}>{t('home.treasure')}</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/gallery')} style={({ pressed }) => [s.smallTile, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.smallEmoji}>🖼️</Text>
            <Text style={s.smallLabel}>{t('home.gallery')}</Text>
          </Pressable>
        </View>

        <Text style={s.sectionTitle}>{t('home.myCreatures')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shelf}>
          {creatures.map((c) => (
            <Pressable key={c.id} onPress={() => router.push(`/creature/${c.id}`)} style={s.shelfItem}>
              <CreatureView look={c.look} size={110} />
              <Text style={s.shelfName} numberOfLines={1}>
                {c.name}
              </Text>
            </Pressable>
          ))}
          <Pressable onPress={() => router.push('/lab')} style={[s.shelfItem, s.shelfNew]}>
            <Text style={s.plus}>+</Text>
            <Text style={s.shelfName}>{t('home.newCreature')}</Text>
          </Pressable>
        </ScrollView>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  logo: { fontSize: 32, fontFamily: fonts.bold, letterSpacing: 0.5 },
  halo: { width: 270, height: 270, borderRadius: 135, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  starPill: { backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, ...shadow },
  starText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  gear: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  gearText: { fontSize: 22 },

  welcome: { alignItems: 'center', padding: 24, gap: 16 },
  welcomeTitle: { fontSize: 28, fontFamily: fonts.bold, color: colors.ink, textAlign: 'center' },
  welcomeText: { fontSize: 18, lineHeight: 26, fontFamily: fonts.medium, color: colors.inkSoft, textAlign: 'center', marginBottom: 8 },

  content: { padding: 20, paddingBottom: 40 },
  friendArea: { alignItems: 'center' },
  bubble: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 12,
    maxWidth: '90%',
    marginBottom: 6,
    ...shadow,
  },
  bubbleText: { fontSize: 18, fontFamily: fonts.semibold, color: colors.ink, textAlign: 'center' },
  bubbleTail: {
    position: 'absolute',
    bottom: -8,
    alignSelf: 'center',
    width: 16,
    height: 16,
    backgroundColor: colors.card,
    transform: [{ rotate: '45deg' }],
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 120,
    borderRadius: radius.lg,
    padding: 16,
    justifyContent: 'flex-end',
    borderBottomWidth: 6,
    borderBottomColor: 'rgba(0,0,0,0.15)',
  },
  tileSoon: { opacity: 0.55 },
  tileEmoji: { fontSize: 38, marginBottom: 6 },
  tileLabel: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  questCount: {
    position: 'absolute',
    top: 14,
    right: 14,
    fontSize: 15,
    fontFamily: fonts.bold,
    color: colors.ink,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  smallRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  smallTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    borderBottomWidth: 5,
    borderBottomColor: colors.line,
    ...shadow,
  },
  smallEmoji: { fontSize: 28 },
  smallLabel: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  soon: { fontSize: 13, fontFamily: fonts.semibold, color: colors.ink, opacity: 0.8 },
  pressed: { transform: [{ scale: 0.96 }] },

  sectionTitle: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink, marginTop: 28, marginBottom: 12 },
  shelf: { gap: 12, paddingRight: 8 },
  shelfItem: {
    width: 120,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 10,
    alignItems: 'center',
    ...shadow,
  },
  shelfName: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink, marginTop: 4 },
  shelfNew: { justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed', borderColor: colors.line, elevation: 0, shadowOpacity: 0 },
  plus: { fontSize: 44, fontFamily: fonts.bold, color: colors.primary },
});
