import { newId } from '@/creatures/types';
import type { TranslationKey } from '@/i18n';
import type { Cond, DistOmit, GBlock, GScript, GameProject, Hat, Sprite, SpriteLook, Variable } from './types';

type T = (key: TranslationKey) => string;
type Build = DistOmit<GBlock, 'id' | 'body' | 'else'> & { body?: Build[]; else?: Build[] };

/** Gives every block (and its inner blocks) an id. */
function blocks(list: Build[]): GBlock[] {
  return list.map((b) => {
    const out = { ...b, id: newId() } as GBlock & { body?: GBlock[]; else?: GBlock[] };
    if (b.body) out.body = blocks(b.body);
    if (b.else) out.else = blocks(b.else);
    return out as GBlock;
  });
}
const script = (hat: Hat, list: Build[]): GScript => ({ id: newId(), hat, blocks: blocks(list) });
const touching = (target: string): Cond => ({ k: 'touch', target });
const key = (k: 'up' | 'down' | 'left' | 'right' | 'a'): Cond => ({ k: 'key', key: k });

export const TEMPLATES = [
  { id: 'catch', emoji: '🍎', title: 'game.tpl.catch', text: 'game.tpl.catchText' },
  { id: 'ghost', emoji: '👻', title: 'game.tpl.ghost', text: 'game.tpl.ghostText' },
  { id: 'stars', emoji: '⭐', title: 'game.tpl.stars', text: 'game.tpl.starsText' },
] as const;
export type TemplateId = (typeof TEMPLATES)[number]['id'];

export function makeTemplate(id: TemplateId, t: T, heroId: string | null): GameProject {
  const now = Date.now();
  const hero = (x: number, y: number, size: number, scripts: GScript[]): Sprite => ({
    id: newId(),
    name: '',
    look: (heroId ? { kind: 'creature', creatureId: heroId } : { kind: 'emoji', emoji: '🐱' }) as SpriteLook,
    x,
    y,
    size,
    scripts,
  });
  const emoji = (name: string, e: string, x: number, y: number, size: number, scripts: GScript[], hidden = false): Sprite => ({
    id: newId(),
    name,
    look: { kind: 'emoji', emoji: e },
    x,
    y,
    size,
    hidden,
    scripts,
  });
  const score: Variable = { id: newId(), name: t('game.var.score'), emoji: '⭐' };
  const lives: Variable = { id: newId(), name: t('game.var.lives'), emoji: '❤️' };
  const time: Variable = { id: newId(), name: t('game.var.time'), emoji: '⏱️' };
  const base = { id: newId(), createdAt: now, updatedAt: now };

  if (id === 'catch') {
    const player = hero(240, 300, 90, []);
    const apple = emoji(t('game.spr.apple'), '🍎', 240, 30, 70, []);
    player.scripts = [
      script({ e: 'flag' }, [
        { kind: 'say', text: t('game.say.catch'), secs: 1 },
        {
          kind: 'forever',
          body: [
            { kind: 'if', cond: key('left'), body: [{ kind: 'walk', dir: 'left', n: 8 }] },
            { kind: 'if', cond: key('right'), body: [{ kind: 'walk', dir: 'right', n: 8 }] },
          ],
        },
      ]),
    ];
    apple.scripts = [
      script({ e: 'flag' }, [
        { kind: 'goto', place: 'top' },
        { kind: 'wait', secs: 1 },
        {
          kind: 'forever',
          body: [
            { kind: 'walk', dir: 'down', n: 2 },
            {
              kind: 'if',
              cond: touching('edge'),
              body: [
                { kind: 'changeVar', varId: lives.id, n: -1 },
                { kind: 'fx', fx: 'frog' },
                { kind: 'goto', place: 'top' },
              ],
            },
          ],
        },
      ]),
      script({ e: 'touch', target: player.id }, [
        { kind: 'changeVar', varId: score.id, n: 1 },
        { kind: 'fx', fx: 'boing' },
        { kind: 'goto', place: 'top' },
      ]),
    ];
    return {
      ...base,
      title: t('game.tpl.catch'),
      backdrops: [{ id: newId(), kind: 'scene', scene: 'meadow' }],
      variables: [score, lives],
      sprites: [player, apple],
      stageScripts: [
        script({ e: 'flag' }, [
          { kind: 'setVar', varId: score.id, n: 0 },
          { kind: 'setVar', varId: lives.id, n: 3 },
          { kind: 'waitUntil', cond: { k: 'var', varId: lives.id, op: '<', n: 1 } },
          { kind: 'stop', banner: 'lose' },
        ]),
        script({ e: 'flag' }, [
          { kind: 'waitUntil', cond: { k: 'var', varId: score.id, op: '>', n: 9 } },
          { kind: 'stop', banner: 'win' },
        ]),
      ],
    };
  }

  if (id === 'ghost') {
    const player = hero(90, 200, 85, []);
    const ghost = emoji(t('game.spr.ghost'), '👻', 420, 70, 90, []);
    const star = emoji(t('game.spr.star'), '⭐', 300, 250, 60, []);
    player.scripts = [
      script({ e: 'flag' }, [
        {
          kind: 'forever',
          body: [
            { kind: 'if', cond: key('up'), body: [{ kind: 'walk', dir: 'up', n: 5 }] },
            { kind: 'if', cond: key('down'), body: [{ kind: 'walk', dir: 'down', n: 5 }] },
            { kind: 'if', cond: key('left'), body: [{ kind: 'walk', dir: 'left', n: 5 }] },
            { kind: 'if', cond: key('right'), body: [{ kind: 'walk', dir: 'right', n: 5 }] },
          ],
        },
      ]),
      script({ e: 'touch', target: ghost.id }, [
        { kind: 'changeVar', varId: lives.id, n: -1 },
        { kind: 'fx', fx: 'cat' },
        { kind: 'say', text: t('game.say.ouch'), secs: 1 },
        { kind: 'goto', place: 'random' },
      ]),
    ];
    ghost.scripts = [
      script({ e: 'flag' }, [
        { kind: 'goto', place: 'center' },
        { kind: 'wait', secs: 1 },
        {
          kind: 'forever',
          body: [
            { kind: 'point', to: player.id },
            { kind: 'move', n: 2 },
          ],
        },
      ]),
    ];
    star.scripts = [
      script({ e: 'flag' }, [{ kind: 'goto', place: 'random' }]),
      script({ e: 'touch', target: player.id }, [
        { kind: 'changeVar', varId: score.id, n: 1 },
        { kind: 'note', instrument: 'bell', pitch: 8 },
        { kind: 'goto', place: 'random' },
      ]),
    ];
    return {
      ...base,
      title: t('game.tpl.ghost'),
      backdrops: [{ id: newId(), kind: 'scene', scene: 'night' }],
      variables: [score, lives],
      sprites: [player, ghost, star],
      stageScripts: [
        script({ e: 'flag' }, [
          { kind: 'setVar', varId: score.id, n: 0 },
          { kind: 'setVar', varId: lives.id, n: 3 },
          { kind: 'waitUntil', cond: { k: 'var', varId: lives.id, op: '<', n: 1 } },
          { kind: 'stop', banner: 'lose' },
        ]),
        script({ e: 'flag' }, [
          { kind: 'waitUntil', cond: { k: 'var', varId: score.id, op: '>', n: 4 } },
          { kind: 'stop', banner: 'win' },
        ]),
      ],
    };
  }

  // Star hunt: steer with your finger, catch the stars before the time runs out.
  const player = hero(240, 200, 80, []);
  const star = emoji(t('game.spr.star'), '⭐', 60, 60, 60, [], true);
  player.scripts = [
    script({ e: 'flag' }, [
      { kind: 'say', text: t('game.say.stars'), secs: 2 },
      { kind: 'forever', body: [{ kind: 'glide', place: 'finger', secs: 0.5 }] },
    ]),
  ];
  star.scripts = [
    script({ e: 'flag' }, [{ kind: 'hide' }, { kind: 'forever', body: [{ kind: 'wait', secs: 1 }, { kind: 'clone' }] }]),
    script({ e: 'clone' }, [{ kind: 'goto', place: 'random' }, { kind: 'show' }, { kind: 'wait', secs: 2.5 }, { kind: 'deleteClone' }]),
    script({ e: 'touch', target: player.id }, [
      { kind: 'changeVar', varId: score.id, n: 1 },
      { kind: 'note', instrument: 'bell', pitch: 9 },
      { kind: 'deleteClone' },
    ]),
  ];
  return {
    ...base,
    title: t('game.tpl.stars'),
    backdrops: [{ id: newId(), kind: 'scene', scene: 'space' }],
    variables: [score, time],
    sprites: [player, star],
    stageScripts: [
      script({ e: 'flag' }, [
        { kind: 'setVar', varId: score.id, n: 0 },
        { kind: 'setVar', varId: time.id, n: 30 },
        {
          kind: 'repeat',
          n: 30,
          body: [
            { kind: 'wait', secs: 1 },
            { kind: 'changeVar', varId: time.id, n: -1 },
          ],
        },
        { kind: 'stop', banner: 'win' },
      ]),
    ],
  };
}
