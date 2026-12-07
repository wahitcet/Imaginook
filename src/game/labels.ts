import type { TranslationKey } from '@/i18n';
import { ANIM_EMOJI, BANNER_EMOJI, DIR_EMOJI, FX_EMOJI, INSTRUMENT_EMOJI, KEY_EMOJI } from './blocks';
import type { Cond, GBlock, Hat, Key, Variable } from './types';

export type T = (key: TranslationKey, params?: Record<string, string>) => string;

/** What pickers and chips need to know about the rest of the game. */
export type EditorCtx = {
  t: T;
  /** The sprite being edited, or null for the stage. */
  selfId: string | null;
  sprites: { id: string; label: string }[];
  variables: Variable[];
  backdrops: { id: string; label: string }[];
  addVariable: (name: string, emoji: string) => string;
};

export function spriteLabel(ctx: EditorCtx, id: string): string {
  return ctx.sprites.find((s) => s.id === id)?.label ?? '?';
}

export function placeLabel(ctx: EditorCtx, place: string): string {
  const { t } = ctx;
  switch (place) {
    case 'random':
      return `🎲 ${t('game.place.random')}`;
    case 'center':
      return `🎯 ${t('game.place.center')}`;
    case 'top':
      return `⬆️ ${t('game.place.top')}`;
    case 'finger':
      return `👆 ${t('game.place.finger')}`;
    default:
      return spriteLabel(ctx, place);
  }
}

export function targetLabel(ctx: EditorCtx, target: string): string {
  if (target === 'edge') return `🧱 ${ctx.t('game.target.edge')}`;
  if (target === 'finger') return `👆 ${ctx.t('game.place.finger')}`;
  return spriteLabel(ctx, target);
}

export function varLabel(ctx: EditorCtx, id: string | undefined): string {
  const v = ctx.variables.find((x) => x.id === id);
  return v ? `${v.emoji} ${v.name}` : `❔ ${ctx.t('game.pickVar')}`;
}

export function keyLabel(key: Key): string {
  return KEY_EMOJI[key];
}

export function condLabel(ctx: EditorCtx, c: Cond): string {
  const { t } = ctx;
  switch (c.k) {
    case 'touch':
      return t('game.c.touch', { target: targetLabel(ctx, c.target) });
    case 'key':
      return t('game.c.key', { key: keyLabel(c.key) });
    case 'var':
      return `${varLabel(ctx, c.varId)} ${c.op} ${c.n}`;
    case 'chance':
      return `🎲 ${t('game.c.chance')}`;
  }
}

const fmtSecs = (t: T, n: number) => t('game.secs', { n: String(n).replace('.', ',') });

/** The text on one value chip of a block or hat. */
export function chipText(ctx: EditorCtx, owner: GBlock | Hat, field: string): string {
  const { t } = ctx;
  const o = owner as Record<string, unknown>;
  const v = o[field];
  const kind = 'kind' in owner ? owner.kind : `hat-${owner.e}`;
  switch (field) {
    case 'n':
      if (kind === 'changeVar') return (v as number) > 0 ? `+${v}` : String(v);
      return String(v);
    case 'deg':
      return `${v}°`;
    case 'secs':
      return (kind === 'say' || kind === 'think') && v === 0 ? '∞' : fmtSecs(t, v as number);
    case 'by':
      return (v as number) > 0 ? `+${v}` : String(v);
    case 'pitch':
      return `♪${v}`;
    case 'dir':
      return DIR_EMOJI[v as keyof typeof DIR_EMOJI];
    case 'side':
      return v === 'right' ? `↻ ${t('game.side.right')}` : `↺ ${t('game.side.left')}`;
    case 'to':
      if (kind === 'backdrop') return v === 'next' ? `⏭️ ${t('game.next')}` : (ctx.backdrops.find((b) => b.id === v)?.label ?? '?');
      if (typeof v === 'string' && v in DIR_EMOJI) return DIR_EMOJI[v as keyof typeof DIR_EMOJI];
      return placeLabel(ctx, v as string);
    case 'place':
      return placeLabel(ctx, v as string);
    case 'text':
      if (kind === 'say' && o.varId) return varLabel(ctx, o.varId as string);
      return (v as string) || t('code.say.hello');
    case 'color':
      return ' ';
    case 'anim':
      return `${ANIM_EMOJI[v as keyof typeof ANIM_EMOJI]} ${t(`game.anim.${v as 'jump'}`)}`;
    case 'instrument':
      return INSTRUMENT_EMOJI[v as keyof typeof INSTRUMENT_EMOJI];
    case 'fx':
      return `${FX_EMOJI[v as keyof typeof FX_EMOJI]} ${t(`instrument.${v as 'cat'}`)}`;
    case 'cond':
      return condLabel(ctx, v as Cond);
    case 'msg':
      return `${v}`;
    case 'banner':
      return `${BANNER_EMOJI[v as keyof typeof BANNER_EMOJI]} ${t(`game.banner.${v as 'win'}`)}`;
    case 'varId':
      return varLabel(ctx, v as string);
    case 'key':
      return keyLabel(v as Key);
    case 'target':
      return targetLabel(ctx, v as string);
    case 'backdropId':
      return ctx.backdrops.find((b) => b.id === v)?.label ?? `❔ ${t('game.pickBackdrop')}`;
    default:
      return String(v);
  }
}

/** Splits a block's sentence ("{n} adım ilerle") into words and chip places. */
export function templateParts(template: string): { text?: string; field?: string }[] {
  const parts: { text?: string; field?: string }[] = [];
  const re = /\{(\w+)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(template))) {
    if (m.index > last) parts.push({ text: template.slice(last, m.index).trim() });
    parts.push({ field: m[1] });
    last = m.index + m[0].length;
  }
  if (last < template.length) parts.push({ text: template.slice(last).trim() });
  return parts.filter((p) => p.field || p.text);
}
