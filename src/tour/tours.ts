import type { TranslationKey } from '@/i18n';

/**
 * One step of a guided tour. With `target` the step points at that view; with `waitFor` it moves on
 * only when the child does the thing (learning by doing), otherwise a "next" button moves on.
 */
export type TourStep = { target?: string; text: TranslationKey; waitFor?: string };

const steps = (list: TourStep[]) => list;

const tours = {
  welcome: steps([{ text: 'tour.welcome.1' }, { target: 'home.createFirst', text: 'tour.welcome.2', waitFor: 'nav:lab' }]),
  home: steps([
    { target: 'home.friend', text: 'tour.home.1' },
    { target: 'home.lab', text: 'tour.home.2' },
    { target: 'home.story', text: 'tour.home.3' },
    { target: 'home.sound', text: 'tour.home.4' },
    { target: 'home.quest', text: 'tour.home.5' },
    { target: 'home.code', text: 'tour.home.6' },
    { target: 'home.arcade', text: 'tour.home.arcade' },
    { target: 'home.stars', text: 'tour.home.7' },
    { text: 'tour.home.8' },
  ]),
  lab: steps([
    { target: 'lab.stage', text: 'tour.lab.1' },
    { target: 'lab.colors', text: 'tour.lab.2', waitFor: 'lab.color' },
    { target: 'lab.groups', text: 'tour.lab.3' },
    { target: 'lab.options', text: 'tour.lab.4', waitFor: 'lab.option' },
    { target: 'lab.tools', text: 'tour.lab.5' },
    { target: 'lab.next', text: 'tour.lab.6' },
  ]),
  stories: steps([{ target: 'stories.new', text: 'tour.stories.1' }]),
  storyNew: steps([
    { target: 'storyNew.heroes', text: 'tour.storyNew.1' },
    { target: 'storyNew.next', text: 'tour.storyNew.2' },
  ]),
  storyEdit: steps([
    { target: 'story.canvas', text: 'tour.storyEdit.1', waitFor: 'story.stroke' },
    { target: 'story.panel', text: 'tour.storyEdit.2' },
    { target: 'story.modes', text: 'tour.storyEdit.3' },
    { target: 'story.pages', text: 'tour.storyEdit.4' },
    { target: 'story.header', text: 'tour.storyEdit.5' },
  ]),
  songs: steps([{ target: 'songs.new', text: 'tour.songs.1' }]),
  songEdit: steps([
    { target: 'song.instruments', text: 'tour.songEdit.1' },
    { target: 'song.canvas', text: 'tour.songEdit.2', waitFor: 'song.stroke' },
    { target: 'song.play', text: 'tour.songEdit.3', waitFor: 'song.play' },
    { target: 'song.tools', text: 'tour.songEdit.4' },
  ]),
  arcade: steps([
    { target: 'arcade.tokens', text: 'tour.arcade.1' },
    { target: 'arcade.earn', text: 'tour.arcade.2' },
    { target: 'arcade.games', text: 'tour.arcade.3' },
  ]),
  quests: steps([
    { target: 'quests.list', text: 'tour.quests.1' },
    { target: 'quests.treasure', text: 'tour.quests.2' },
  ]),
  treasure: steps([
    { target: 'treasure.stars', text: 'tour.treasure.1' },
    { target: 'treasure.list', text: 'tour.treasure.2' },
  ]),
  code: steps([
    { target: 'code.first', text: 'tour.code.1' },
    { target: 'code.samples', text: 'tour.code.2' },
    { target: 'code.lessons', text: 'tour.code.3' },
  ]),
  studio: steps([
    { target: 'studio.stage', text: 'tour.studio.1' },
    { target: 'studio.strip', text: 'tour.studio.2' },
    { target: 'studio.palette', text: 'tour.studio.3' },
    { target: 'studio.code', text: 'tour.studio.4' },
    { target: 'studio.start', text: 'tour.studio.5' },
  ]),
  firstGame: steps([
    { target: 'studio.stage', text: 'tour.firstGame.1' },
    { target: 'pal:hat-flag', text: 'tour.firstGame.2', waitFor: 'add:hat-flag' },
    { target: 'cat:control', text: 'tour.firstGame.3', waitFor: 'cat:control' },
    { target: 'pal:forever', text: 'tour.firstGame.4', waitFor: 'add:forever' },
    { target: 'cat:motion', text: 'tour.firstGame.5', waitFor: 'cat:motion' },
    { target: 'pal:move', text: 'tour.firstGame.6', waitFor: 'add:move' },
    { target: 'pal:bounce', text: 'tour.firstGame.7', waitFor: 'add:bounce' },
    { target: 'studio.code', text: 'tour.firstGame.8' },
    { target: 'studio.start', text: 'tour.firstGame.9', waitFor: 'start' },
    { text: 'tour.firstGame.10' },
  ]),
};

export type TourId = keyof typeof tours;
export const TOURS: Record<TourId, TourStep[]> = tours;
