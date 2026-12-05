import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { SAY_PRESETS } from '@/code/blocks';
import { colors, fonts, radius } from '@/theme';
import { ANIM_EMOJI, BANNER_EMOJI, DIR_EMOJI, FX_EMOJI, GAME_COLORS, INSTRUMENT_EMOJI, KEY_EMOJI, NUMBER_CHOICES, VAR_EMOJIS } from './blocks';
import { chipText, placeLabel, targetLabel, type EditorCtx } from './labels';
import { KEYS, MESSAGES, type Cond, type GBlock, type Hat, type Key } from './types';

export type PickRequest = { owner: GBlock | Hat; field: string };
type Patch = Record<string, unknown>;
type Option = { key: string; label: string; patch: Patch; color?: string };

type Props = { request: PickRequest | null; ctx: EditorCtx; onPatch: (patch: Patch) => void; onClose: () => void };

export function FieldPicker({ request, ctx, onPatch, onClose }: Props) {
  if (!request) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.title}>{chipText(ctx, request.owner, request.field)}</Text>
          <ScrollView style={s.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
            <Pane request={request} ctx={ctx} onPatch={(p) => (onPatch(p), onClose())} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Pane({ request, ctx, onPatch }: { request: PickRequest; ctx: EditorCtx; onPatch: (p: Patch) => void }) {
  const { owner, field } = request;
  const { t } = ctx;
  const kind = 'kind' in owner ? owner.kind : `hat-${owner.e}`;
  const others = ctx.sprites.filter((sp) => sp.id !== ctx.selfId);
  const value = (owner as Record<string, unknown>)[field];

  const numbers = NUMBER_CHOICES[`${kind}.${field}`];
  if (numbers) return <NumberPane value={value as number} choices={numbers} step={field === 'secs' ? 0.5 : 1} onPick={(n) => onPatch({ [field]: n })} />;

  let options: Option[] = [];
  switch (field) {
    case 'dir':
      options = (Object.keys(DIR_EMOJI) as (keyof typeof DIR_EMOJI)[]).map((d) => ({
        key: d,
        label: `${DIR_EMOJI[d]} ${t(`code.dir.${d}`)}`,
        patch: { dir: d },
      }));
      break;
    case 'side':
      options = [
        { key: 'right', label: `↻ ${t('game.side.right')}`, patch: { side: 'right' } },
        { key: 'left', label: `↺ ${t('game.side.left')}`, patch: { side: 'left' } },
      ];
      break;
    case 'to':
      if (kind === 'backdrop') {
        options = [
          { key: 'next', label: `⏭️ ${t('game.next')}`, patch: { to: 'next' } },
          ...ctx.backdrops.map((b) => ({ key: b.id, label: b.label, patch: { to: b.id } })),
        ];
      } else {
        options = [
          ...(Object.keys(DIR_EMOJI) as (keyof typeof DIR_EMOJI)[]).map((d) => ({ key: d, label: `${DIR_EMOJI[d]} ${t(`code.dir.${d}`)}`, patch: { to: d } })),
          { key: 'finger', label: placeLabel(ctx, 'finger'), patch: { to: 'finger' } },
          ...others.map((sp) => ({ key: sp.id, label: sp.label, patch: { to: sp.id } })),
        ];
      }
      break;
    case 'place':
      options = [...['random', 'center', 'top', 'finger'], ...others.map((sp) => sp.id)].map((p) => ({
        key: p,
        label: placeLabel(ctx, p),
        patch: { place: p },
      }));
      break;
    case 'target':
      options = ['edge', 'finger', ...others.map((sp) => sp.id)].map((p) => ({ key: p, label: targetLabel(ctx, p), patch: { target: p } }));
      break;
    case 'anim':
      options = (Object.keys(ANIM_EMOJI) as (keyof typeof ANIM_EMOJI)[]).map((a) => ({
        key: a,
        label: `${ANIM_EMOJI[a]} ${t(`game.anim.${a}`)}`,
        patch: { anim: a },
      }));
      break;
    case 'instrument':
      options = (Object.keys(INSTRUMENT_EMOJI) as (keyof typeof INSTRUMENT_EMOJI)[]).map((i) => ({
        key: i,
        label: `${INSTRUMENT_EMOJI[i]} ${t(`instrument.${i}`)}`,
        patch: { instrument: i },
      }));
      break;
    case 'fx':
      options = (Object.keys(FX_EMOJI) as (keyof typeof FX_EMOJI)[]).map((f) => ({
        key: f,
        label: `${FX_EMOJI[f]} ${t(`instrument.${f}`)}`,
        patch: { fx: f },
      }));
      break;
    case 'banner':
      options = (Object.keys(BANNER_EMOJI) as (keyof typeof BANNER_EMOJI)[]).map((b) => ({
        key: b,
        label: `${BANNER_EMOJI[b]} ${t(`game.banner.${b}`)}`,
        patch: { banner: b },
      }));
      break;
    case 'msg':
      options = MESSAGES.map((m) => ({ key: m, label: m, patch: { msg: m } }));
      break;
    case 'key':
      options = KEYS.map((k) => ({ key: k, label: KEY_EMOJI[k], patch: { key: k } }));
      break;
    case 'backdropId':
      options = ctx.backdrops.map((b) => ({ key: b.id, label: b.label, patch: { backdropId: b.id } }));
      break;
    case 'color':
      options = GAME_COLORS.map((c) => ({ key: c, label: ' ', patch: { color: c }, color: c }));
      break;
    case 'varId':
      return <VarPane ctx={ctx} onPick={(id) => onPatch({ varId: id })} />;
    case 'text':
      return <SayPane ctx={ctx} value={value as string} onPatch={onPatch} />;
    case 'cond':
      return <CondPane ctx={ctx} value={value as Cond} onPick={(cond) => onPatch({ cond })} />;
  }
  return <Options options={options} current={value as string} onPick={onPatch} />;
}

function Options({ options, current, onPick }: { options: Option[]; current?: string; onPick: (p: Patch) => void }) {
  return (
    <View style={s.grid}>
      {options.map((o) => (
        <Pressable
          key={o.key}
          onPress={() => onPick(o.patch)}
          style={({ pressed }) => [
            s.option,
            o.color ? { backgroundColor: o.color, width: 52, height: 52 } : null,
            current === o.key && s.optionOn,
            pressed && s.pressed,
          ]}
          accessibilityRole="button"
        >
          <Text style={s.optionText}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function NumberPane({ value, choices, step, onPick }: { value: number; choices: number[]; step: number; onPick: (n: number) => void }) {
  const [n, setN] = useState(value);
  const fmt = (x: number) => String(x).replace('.', ',');
  return (
    <View style={s.numbers}>
      <View style={s.grid}>
        {choices.map((c) => (
          <Pressable
            key={c}
            onPress={() => onPick(c)}
            style={({ pressed }) => [s.option, s.number, c === value && s.optionOn, pressed && s.pressed]}
            accessibilityRole="button"
          >
            <Text style={s.optionText}>{c > 0 && choices.some((x) => x < 0) ? `+${fmt(c)}` : fmt(c)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.stepper}>
        <Pressable onPress={() => setN(Math.round((n - step) * 10) / 10)} style={s.step} accessibilityRole="button">
          <Text style={s.stepText}>−</Text>
        </Pressable>
        <Text style={s.stepValue}>{fmt(n)}</Text>
        <Pressable onPress={() => setN(Math.round((n + step) * 10) / 10)} style={s.step} accessibilityRole="button">
          <Text style={s.stepText}>+</Text>
        </Pressable>
        <Pressable onPress={() => onPick(n)} style={s.ok} accessibilityRole="button">
          <Text style={s.okText}>✓</Text>
        </Pressable>
      </View>
    </View>
  );
}

function VarPane({ ctx, onPick }: { ctx: EditorCtx; onPick: (id: string) => void }) {
  const { t } = ctx;
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(VAR_EMOJIS[0]);
  const quick = [
    { name: t('game.var.score'), emoji: '⭐' },
    { name: t('game.var.lives'), emoji: '❤️' },
    { name: t('game.var.time'), emoji: '⏱️' },
  ].filter((q) => !ctx.variables.some((v) => v.name === q.name));
  return (
    <View style={s.numbers}>
      {ctx.variables.length > 0 && (
        <Options
          options={ctx.variables.map((v) => ({ key: v.id, label: `${v.emoji} ${v.name}`, patch: { id: v.id } }))}
          onPick={(p) => onPick(p.id as string)}
        />
      )}
      <Text style={s.sub}>＋ {t('game.newVar')}</Text>
      <View style={s.grid}>
        {quick.map((q) => (
          <Pressable
            key={q.name}
            onPress={() => onPick(ctx.addVariable(q.name, q.emoji))}
            style={({ pressed }) => [s.option, pressed && s.pressed]}
            accessibilityRole="button"
          >
            <Text style={s.optionText}>
              {q.emoji} {q.name}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={s.grid}>
        {VAR_EMOJIS.map((e) => (
          <Pressable key={e} onPress={() => setEmoji(e)} style={[s.option, s.number, emoji === e && s.optionOn]} accessibilityRole="button">
            <Text style={s.optionText}>{e}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.stepper}>
        <TextInput value={name} onChangeText={setName} placeholder={t('game.varName')} maxLength={14} style={[s.input, s.flex]} />
        <Pressable onPress={() => name.trim() && onPick(ctx.addVariable(name.trim(), emoji))} style={s.ok} accessibilityRole="button">
          <Text style={s.okText}>✓</Text>
        </Pressable>
      </View>
    </View>
  );
}

function SayPane({ ctx, value, onPatch }: { ctx: EditorCtx; value: string; onPatch: (p: Patch) => void }) {
  const { t } = ctx;
  const [text, setText] = useState(value);
  return (
    <View style={s.numbers}>
      <Options options={SAY_PRESETS.map((k) => ({ key: k, label: t(k), patch: { text: t(k), varId: undefined } }))} onPick={onPatch} />
      {ctx.variables.length > 0 && (
        <>
          <Text style={s.sub}>{t('game.sayVar')}</Text>
          <Options options={ctx.variables.map((v) => ({ key: v.id, label: `${v.emoji} ${v.name}`, patch: { varId: v.id, text: '' } }))} onPick={onPatch} />
        </>
      )}
      <View style={s.stepper}>
        <TextInput value={text} onChangeText={setText} placeholder={t('code.sayOwn')} maxLength={40} style={[s.input, s.flex]} />
        <Pressable onPress={() => onPatch({ text: text.trim(), varId: undefined })} style={s.ok} accessibilityRole="button">
          <Text style={s.okText}>✓</Text>
        </Pressable>
      </View>
    </View>
  );
}

function CondPane({ ctx, value, onPick }: { ctx: EditorCtx; value: Cond; onPick: (c: Cond) => void }) {
  const { t } = ctx;
  const [k, setK] = useState<Cond['k']>(value.k);
  const [varId, setVarId] = useState(value.k === 'var' ? value.varId : (ctx.variables[0]?.id ?? ''));
  const [op, setOp] = useState<'>' | '<' | '='>(value.k === 'var' ? value.op : '>');
  const others = ctx.sprites.filter((sp) => sp.id !== ctx.selfId);
  const tabs: { k: Cond['k']; label: string }[] = [
    { k: 'touch', label: `🤝 ${t('game.ct.touch')}` },
    { k: 'key', label: `🎮 ${t('game.ct.key')}` },
    { k: 'var', label: `🔢 ${t('game.ct.var')}` },
    { k: 'chance', label: `🎲 ${t('game.c.chance')}` },
  ];
  return (
    <View style={s.numbers}>
      <View style={s.grid}>
        {tabs.map((tab) => (
          <Pressable
            key={tab.k}
            onPress={() => (tab.k === 'chance' ? onPick({ k: 'chance' }) : setK(tab.k))}
            style={[s.tab, k === tab.k && s.tabOn]}
            accessibilityRole="tab"
          >
            <Text style={[s.optionText, k === tab.k && s.tabTextOn]}>{tab.label}</Text>
          </Pressable>
        ))}
      </View>
      {k === 'touch' && (
        <Options
          options={['edge', 'finger', ...others.map((o) => o.id)].map((p) => ({ key: p, label: targetLabel(ctx, p), patch: { target: p } }))}
          current={value.k === 'touch' ? value.target : undefined}
          onPick={(p) => onPick({ k: 'touch', target: p.target as string })}
        />
      )}
      {k === 'key' && (
        <Options
          options={KEYS.map((key) => ({ key, label: KEY_EMOJI[key], patch: { key } }))}
          current={value.k === 'key' ? value.key : undefined}
          onPick={(p) => onPick({ k: 'key', key: p.key as Key })}
        />
      )}
      {k === 'var' && (
        <>
          <VarPane ctx={ctx} onPick={setVarId} />
          <Text style={s.sub}>
            {ctx.variables.find((v) => v.id === varId)
              ? `${ctx.variables.find((v) => v.id === varId)!.emoji} ${ctx.variables.find((v) => v.id === varId)!.name}`
              : ''}
          </Text>
          <Options options={(['>', '<', '='] as const).map((o) => ({ key: o, label: o, patch: { op: o } }))} current={op} onPick={(p) => setOp(p.op as '>')} />
          {varId ? (
            <NumberPane value={value.k === 'var' ? value.n : 0} choices={NUMBER_CHOICES['var.n']} step={1} onPick={(n) => onPick({ k: 'var', varId, op, n })} />
          ) : null}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(43,45,66,0.45)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, maxWidth: 520, width: '100%', alignSelf: 'center', maxHeight: '85%' },
  title: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink, marginBottom: 10 },
  scroll: { flexGrow: 0 },
  body: { gap: 12 },
  numbers: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#F3EEFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  optionOn: { borderColor: colors.primary },
  number: { minWidth: 56 },
  optionText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  sub: { fontSize: 15, fontFamily: fonts.bold, color: colors.inkSoft },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F3EEFF', alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 26, fontFamily: fonts.bold, color: colors.ink },
  stepValue: { minWidth: 56, textAlign: 'center', fontSize: 22, fontFamily: fonts.bold, color: colors.ink },
  ok: { width: 52, height: 48, borderRadius: 24, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  okText: { fontSize: 22, fontFamily: fonts.bold, color: colors.ink },
  input: {
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 17,
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  flex: { flex: 1 },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 2, borderColor: colors.line },
  tabOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  tabTextOn: { color: '#FFFFFF' },
  pressed: { transform: [{ scale: 0.94 }] },
});
