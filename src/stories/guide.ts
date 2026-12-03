import type { TranslationKey } from '@/i18n';
import type { Story, StoryPage } from './types';

/**
 * Gentle guidance for young writers: where a page sits in the story, ideas for what could happen,
 * tips from the hero about the page, and a "is my book ready?" check. All built in, no internet.
 */

export const STEPS = ['start', 'problem', 'solution', 'end'] as const;
export type Step = (typeof STEPS)[number];

export const STEP_EMOJI: Record<Step, string> = { start: '🌅', problem: '⚡', solution: '💡', end: '🌈' };

/** Which part of a classic story this page tells: beginning, problem, solution or ending. */
export function storyStep(index: number, total: number): Step {
  if (index === 0) return 'start';
  if (total >= 3 && index === total - 1) return 'end';
  if (index === 1) return 'problem';
  // Pages in the middle: the first half builds the problem, the second half solves it.
  return index <= Math.floor((total - 1) / 2) ? 'problem' : 'solution';
}

export const IDEA_COUNT = 5;
export const ideaKey = (step: Step, n: number) => `idea.${step}.${n}` as TranslationKey;

const hasPicture = (p: StoryPage) => p.strokes.length > 0 || p.stickers.length > 0 || !!p.scene || !!p.photo;
const hasWords = (p: StoryPage) => p.text.trim().length > 0 || !!p.audio;
const heroLook = (story: Story) => JSON.stringify(story.hero.look);
const heroOnPage = (story: Story, p: StoryPage) => p.stickers.some((st) => st.kind === 'creature' && JSON.stringify(st.look) === heroLook(story));

export type TipId = 'empty' | 'noHero' | 'noWords' | 'plainBg' | 'more' | 'bubble' | 'addEnd' | 'great';

/** What the hero would suggest for this page, most helpful first. There is always at least one. */
export function pageTips(story: Story, index: number): TipId[] {
  const p = story.pages[index];
  const tips: TipId[] = [];
  if (!hasPicture(p)) tips.push('empty');
  else {
    if (!heroOnPage(story, p)) tips.push('noHero');
    if (!p.scene && !p.photo && p.bg === '#FFFFFF') tips.push('plainBg');
    if (p.strokes.length + p.stickers.length < 3) tips.push('more');
    if (heroOnPage(story, p) && !p.stickers.some((st) => st.kind === 'bubble')) tips.push('bubble');
  }
  if (!hasWords(p)) tips.push('noWords');
  if (index === story.pages.length - 1 && story.pages.length < 4 && hasPicture(p) && hasWords(p)) tips.push('addEnd');
  if (tips.length === 0) tips.push('great');
  return tips;
}

export type CheckItem = {
  id: 'title' | 'pages' | 'pictures' | 'words' | 'hero' | 'song';
  ok: boolean;
  /** Pages (0-based) that still need this. */
  pages: number[];
  optional?: boolean;
};

export function readyCheck(story: Story): CheckItem[] {
  const missing = (fn: (p: StoryPage) => boolean) => story.pages.flatMap((p, i) => (fn(p) ? [] : [i]));
  const pictures = missing(hasPicture);
  const words = missing(hasWords);
  return [
    { id: 'title', ok: story.title.trim().length > 0, pages: [] },
    { id: 'pages', ok: story.pages.length >= 3, pages: [] },
    { id: 'pictures', ok: pictures.length === 0, pages: pictures },
    { id: 'words', ok: words.length === 0, pages: words },
    { id: 'hero', ok: story.pages.some((p) => heroOnPage(story, p)), pages: [] },
    { id: 'song', ok: !!story.song, pages: [], optional: true },
  ];
}
