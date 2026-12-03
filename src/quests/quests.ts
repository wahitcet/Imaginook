import {
  BODY_COLORS,
  HABITATS,
  MAX_SIZE,
  MIN_SIZE,
  SIZABLE,
  type Creature,
  type CreatureLook,
  type HabitatId,
} from '@/creatures/types';
import { INSTRUMENTS, TEMPLATES, songEvents, type BaseInstrumentId, type Song, type TemplateId } from '@/music/types';
import { EMOJI_STICKERS, type Story, type StoryPage } from '@/stories/types';

export type Section = 'lab' | 'story' | 'sound';
export const SECTIONS: Section[] = ['lab', 'story', 'sound'];

/** Something shown next to a quest, so the child sees exactly what to make. */
export type QuestParam =
  | { kind: 'part'; part: keyof CreatureLook; option: string; face?: boolean }
  | { kind: 'color'; color: string }
  | { kind: 'emoji'; emoji: string }
  | { kind: 'habitat'; id: HabitatId }
  | { kind: 'instruments'; ids: BaseInstrumentId[] }
  | { kind: 'template'; id: TemplateId }
  | null;

export type Quest = { id: string; section: Section; key: string; param: QuestParam };

type Data = { creatures: Creature[]; stories: Story[]; songs: Song[] };

type QuestKind = {
  key: string;
  param?: (rng: () => number) => QuestParam;
  done: (data: Data, param: QuestParam) => boolean;
};

// ---- Helpers ----

const pickFrom = <T,>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

const hasContent = (p: StoryPage) => p.strokes.length > 0 || p.stickers.length > 0 || p.text.trim().length > 0 || !!p.audio;
const words = (s: Story) => s.pages.reduce((n, p) => n + p.text.split(/\s+/).filter(Boolean).length, 0);
const anyCreature = (data: Data, fn: (c: Creature) => boolean) => data.creatures.some(fn);
const anyStory = (data: Data, fn: (s: Story) => boolean) => data.stories.some(fn);
const anyPage = (data: Data, fn: (p: StoryPage) => boolean) => data.stories.some((s) => s.pages.some(fn));
const anySong = (data: Data, fn: (s: Song) => boolean) => data.songs.some(fn);
const instruments = (s: Song) => new Set(s.strokes.map((st) => st.instrument));
const noteCount = (s: Song) => songEvents(s.strokes).length;
const cells = (s: Song) => s.strokes.flatMap((st) => st.cells);

const partParam =
  (part: keyof CreatureLook, options: readonly string[], face = false) =>
  (rng: () => number): QuestParam => ({ kind: 'part', part, option: pickFrom(rng, options), face });
const lookHas = (param: QuestParam) => (c: Creature) =>
  param?.kind === 'part' && (c.look[param.part] as unknown) === param.option;

// ---- The quest pool ----

const KINDS: Record<Section, QuestKind[]> = {
  lab: [
    { key: 'wings', done: (d) => anyCreature(d, (c) => c.look.wings !== 'none') },
    { key: 'eyes', param: partParam('eyes', ['one', 'three', 'four', 'heart', 'star', 'googly', 'sleepy'], true), done: (d, p) => anyCreature(d, lookHas(p)) },
    { key: 'top', param: partParam('top', ['unicorn', 'bunny', 'cat', 'antenna', 'mushroom', 'flame', 'sprout']), done: (d, p) => anyCreature(d, lookHas(p)) },
    { key: 'legs', param: partParam('legs', ['tentacles', 'wheels', 'paws', 'tall']), done: (d, p) => anyCreature(d, lookHas(p)) },
    { key: 'tail', param: partParam('tail', ['dragon', 'fish', 'mermaid', 'lightning', 'fluffy']), done: (d, p) => anyCreature(d, lookHas(p)) },
    {
      key: 'color',
      param: (rng) => ({ kind: 'color', color: pickFrom(rng, BODY_COLORS) }),
      done: (d, p) => anyCreature(d, (c) => p?.kind === 'color' && c.look.color === p.color && !c.look.shine),
    },
    { key: 'huge', done: (d) => anyCreature(d, (c) => SIZABLE.some((part) => c.look.sizes[part] === MAX_SIZE)) },
    { key: 'tiny', done: (d) => anyCreature(d, (c) => SIZABLE.some((part) => c.look.sizes[part] === MIN_SIZE)) },
    {
      key: 'habitat',
      param: (rng) => ({ kind: 'habitat', id: pickFrom(rng, HABITATS) }),
      done: (d, p) => anyCreature(d, (c) => p?.kind === 'habitat' && c.habitat === p.id),
    },
  ],
  story: [
    { key: 'pages3', done: (d) => anyStory(d, (s) => s.pages.filter(hasContent).length >= 3) },
    { key: 'voice', done: (d) => anyPage(d, (p) => !!p.audio) },
    {
      key: 'sticker',
      param: (rng) => ({ kind: 'emoji', emoji: pickFrom(rng, EMOJI_STICKERS) }),
      done: (d, p) => anyPage(d, (pg) => pg.stickers.some((st) => st.kind === 'emoji' && p?.kind === 'emoji' && st.emoji === p.emoji)),
    },
    { key: 'friends', done: (d) => anyPage(d, (p) => p.stickers.filter((st) => st.kind === 'creature').length >= 2) },
    { key: 'words', done: (d) => anyStory(d, (s) => words(s) >= 20) },
    { key: 'night', done: (d) => anyPage(d, (p) => p.bg === '#2B2D42' && p.strokes.length > 0) },
    { key: 'colors', done: (d) => anyPage(d, (p) => new Set(p.strokes.filter((s) => !s.erase).map((s) => s.color)).size >= 4) },
    { key: 'music', done: (d) => d.stories.some((s) => !!s.song) || anyPage(d, (p) => !!p.song) },
  ],
  sound: [
    {
      key: 'duo',
      param: (rng) => {
        const first = pickFrom(rng, INSTRUMENTS).id;
        const rest = INSTRUMENTS.filter((i) => i.id !== first);
        return { kind: 'instruments', ids: [first, pickFrom(rng, rest).id] };
      },
      done: (d, p) => anySong(d, (s) => p?.kind === 'instruments' && p.ids.every((id) => instruments(s).has(id))),
    },
    { key: 'four', done: (d) => anySong(d, (s) => instruments(s).size >= 4) },
    { key: 'fast', done: (d) => anySong(d, (s) => s.tempo === 'fast' && noteCount(s) >= 12) },
    { key: 'slow', done: (d) => anySong(d, (s) => s.tempo === 'slow' && noteCount(s) >= 12) },
    { key: 'highLow', done: (d) => anySong(d, (s) => cells(s).some(([, r]) => r === 0) && cells(s).some(([, r]) => r === 9)) },
    { key: 'wide', done: (d) => anySong(d, (s) => cells(s).some(([c]) => c <= 1) && cells(s).some(([c]) => c >= 30)) },
    {
      key: 'template',
      param: (rng) => ({ kind: 'template', id: pickFrom(rng, TEMPLATES) }),
      done: (d, p) => anySong(d, (s) => p?.kind === 'template' && s.template === p.id && noteCount(s) >= 10),
    },
    { key: 'drums', done: (d) => anySong(d, (s) => songEvents(s.strokes).filter((e) => e.instrument === 'drum').length >= 10) },
  ],
};

// ---- Days ----

/** The local calendar day, like 2026-12-02. */
export function dayKey(date: Date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

export function startOfDay(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** A small seeded random generator, so everyone gets the same quests all day long. */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One quest from each section, chosen by the date. */
export function dailyQuests(day: string): Quest[] {
  const rng = seeded(day);
  return SECTIONS.map((section) => {
    const kind = pickFrom(rng, KINDS[section]);
    return { id: `${section}.${kind.key}`, section, key: kind.key, param: kind.param ? kind.param(rng) : null };
  });
}

/** Only things made or changed today count. */
export function isQuestDone(quest: Quest, data: Data, day: string): boolean {
  const since = startOfDay(day);
  const today: Data = {
    creatures: data.creatures.filter((c) => (c.updatedAt ?? c.createdAt) >= since),
    stories: data.stories.filter((s) => s.updatedAt >= since),
    songs: data.songs.filter((s) => s.updatedAt >= since),
  };
  const kind = KINDS[quest.section].find((k) => k.key === quest.key);
  return !!kind && kind.done(today, quest.param);
}
