import { Fragment, useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { TranslationKey } from '@/i18n';
import { colors, fonts, radius, shadow } from '@/theme';
import {
  CATEGORY,
  COND_INFO,
  DIR_LABEL,
  EVENT_INFO,
  KIND_LABEL,
  NOTE_INSTRUMENTS,
  PALETTE,
  SAY_PRESETS,
  blockColor,
  blockEmoji,
  cycleSecond,
  cycleValue,
  type Category,
  type PaletteEntry,
} from './blocks';
import { findBlock, insertBlock, locate, removeBlock, replaceBlock, shiftBlock, updateScript, type Cursor } from './editing';
import { FOREVER, isContainer, type Block, type Script } from './types';

type T = (key: TranslationKey, params?: Record<string, string>) => string;

export type Editing = {
  scripts: Script[];
  cursor: Cursor;
  selected: string | null;
  setCursor: (c: Cursor) => void;
  select: (scriptId: string, blockId: string) => void;
  add: (entry: PaletteEntry) => void;
  change: (scriptId: string, blockId: string, fn: (b: Block) => Block) => void;
  remove: (scriptId: string, blockId: string) => void;
  shift: (scriptId: string, blockId: string, delta: -1 | 1) => void;
  /** Moves the cursor out of a loop or if, to just under it. */
  after: (scriptId: string, blockId: string) => void;
  clearAll: () => void;
};

/** The editing state shared by the script view and the block drawer. */
export function useEditing(scripts: Script[], onChange: (scripts: Script[]) => void): Editing {
  const firstId = scripts[0]?.id ?? '';
  const [cursor, setCursorState] = useState<Cursor>(() => ({
    scriptId: firstId,
    parentId: null,
    index: scripts[0]?.blocks.length ?? 0,
  }));
  const [selected, setSelected] = useState<string | null>(null);

  const setCursor = useCallback((c: Cursor) => {
    setCursorState(c);
    setSelected(null);
  }, []);

  const select = useCallback(
    (scriptId: string, blockId: string) => {
      const script = scripts.find((s) => s.id === scriptId);
      const at = script && locate(script.blocks, blockId);
      if (!at) return;
      setSelected(blockId);
      setCursorState({ scriptId, parentId: at.parentId, index: at.index + 1 });
    },
    [scripts],
  );

  const add = useCallback(
    (entry: PaletteEntry) => {
      const block = entry.make();
      const script = scripts.find((s) => s.id === cursor.scriptId) ?? scripts[0];
      if (!script) return;
      // A cursor inside a block that was deleted falls back to the end of the script.
      const parentOk = cursor.parentId === null || findBlock(script.blocks, cursor.parentId);
      const c = parentOk ? { ...cursor, scriptId: script.id } : { scriptId: script.id, parentId: null, index: script.blocks.length };
      onChange(updateScript(scripts, c.scriptId, (blocks) => insertBlock(blocks, c.parentId, c.index, block)));
      // Next blocks go right after this one, or inside it when it is a loop or an if.
      setCursorState(isContainer(block) ? { scriptId: c.scriptId, parentId: block.id, index: 0 } : { ...c, index: c.index + 1 });
      setSelected(block.id);
    },
    [scripts, cursor, onChange],
  );

  const change = useCallback(
    (scriptId: string, blockId: string, fn: (b: Block) => Block) => onChange(updateScript(scripts, scriptId, (blocks) => replaceBlock(blocks, blockId, fn))),
    [scripts, onChange],
  );

  const remove = useCallback(
    (scriptId: string, blockId: string) => {
      const script = scripts.find((s) => s.id === scriptId);
      const at = script && locate(script.blocks, blockId);
      onChange(updateScript(scripts, scriptId, (blocks) => removeBlock(blocks, blockId)));
      setSelected(null);
      if (at) setCursorState({ scriptId, parentId: at.parentId, index: at.index });
    },
    [scripts, onChange],
  );

  const shift = useCallback(
    (scriptId: string, blockId: string, delta: -1 | 1) => {
      const next = updateScript(scripts, scriptId, (blocks) => shiftBlock(blocks, blockId, delta));
      onChange(next);
      const at = locate(next.find((s) => s.id === scriptId)?.blocks ?? [], blockId);
      if (at)
        setCursorState({
          scriptId,
          parentId: at.parentId,
          index: at.index + 1,
        });
    },
    [scripts, onChange],
  );

  const after = useCallback(
    (scriptId: string, blockId: string) => {
      const script = scripts.find((s) => s.id === scriptId);
      const at = script && locate(script.blocks, blockId);
      if (!at) return;
      setSelected(null);
      setCursorState({ scriptId, parentId: at.parentId, index: at.index + 1 });
    },
    [scripts],
  );

  const clearAll = useCallback(() => {
    onChange(scripts.map((s) => ({ ...s, blocks: [] })));
    setSelected(null);
    setCursorState({ scriptId: firstId, parentId: null, index: 0 });
  }, [scripts, onChange, firstId]);

  return {
    scripts,
    cursor,
    selected,
    setCursor,
    select,
    add,
    change,
    remove,
    shift,
    after,
    clearAll,
  };
}

// ---------------------------------------------------------------- script view

type ViewProps = {
  editing: Editing;
  t: T;
  /** Move blocks show a step count chip (free play); lessons use single steps. */
  allowSteps: boolean;
  allowForever: boolean;
  /** Blocks running right now, to light them up. */
  running: Set<string>;
  disabled: boolean;
};

export function ScriptView({ editing, t, allowSteps, allowForever, running, disabled }: ViewProps) {
  const [sayFor, setSayFor] = useState<{
    scriptId: string;
    block: Extract<Block, { kind: 'say' }>;
  } | null>(null);
  const { scripts, cursor } = editing;

  const caret = (scriptId: string, parentId: string | null, index: number) =>
    !disabled && cursor.scriptId === scriptId && cursor.parentId === parentId && cursor.index === index ? (
      <View key={`caret-${index}`} style={s.caret}>
        <Text style={s.caretText}>＋</Text>
      </View>
    ) : null;

  const renderList = (scriptId: string, blocks: Block[], parentId: string | null) => (
    <>
      {caret(scriptId, parentId, 0)}
      {blocks.map((b, i) => (
        <Fragment key={b.id}>
          <BlockRow
            block={b}
            scriptId={scriptId}
            editing={editing}
            t={t}
            allowSteps={allowSteps}
            allowForever={allowForever}
            running={running}
            disabled={disabled}
            onSay={(block) => setSayFor({ scriptId, block })}
            renderBody={(inner) => (
              <View style={[s.body, { borderLeftColor: blockColor(b) }]}>
                {inner.body.length === 0 ? (
                  <Pressable
                    disabled={disabled}
                    onPress={() =>
                      editing.setCursor({
                        scriptId,
                        parentId: inner.id,
                        index: 0,
                      })
                    }
                    style={[s.emptySlot, cursor.parentId === inner.id && s.emptySlotActive]}
                    accessibilityRole="button"
                  >
                    <Text style={s.emptySlotText}>＋ {t('code.putInside')}</Text>
                  </Pressable>
                ) : (
                  renderList(scriptId, inner.body, inner.id)
                )}
              </View>
            )}
          />
          {caret(scriptId, parentId, i + 1)}
        </Fragment>
      ))}
    </>
  );

  return (
    <View style={s.scripts}>
      {scripts.map((script) => {
        const info = EVENT_INFO[script.event];
        return (
          <View key={script.id} style={s.script}>
            <Pressable
              disabled={disabled}
              onPress={() =>
                editing.setCursor({
                  scriptId: script.id,
                  parentId: null,
                  index: 0,
                })
              }
              style={[s.hat, { backgroundColor: info.color }]}
              accessibilityRole="button"
            >
              <Text style={s.hatText}>
                {info.emoji} {t(info.label)}
              </Text>
            </Pressable>
            <View style={s.list}>
              {script.blocks.length === 0 && cursor.scriptId !== script.id ? (
                <Pressable
                  onPress={() =>
                    editing.setCursor({
                      scriptId: script.id,
                      parentId: null,
                      index: 0,
                    })
                  }
                  style={s.emptySlot}
                >
                  <Text style={s.emptySlotText}>＋ {t('code.tapToAdd')}</Text>
                </Pressable>
              ) : (
                renderList(script.id, script.blocks, null)
              )}
            </View>
          </View>
        );
      })}
      <SayPicker
        t={t}
        value={sayFor?.block.text ?? null}
        onClose={() => setSayFor(null)}
        onPick={(text) => {
          if (sayFor)
            editing.change(sayFor.scriptId, sayFor.block.id, (b) => ({
              ...b,
              text,
            }));
          setSayFor(null);
        }}
      />
    </View>
  );
}

type RowProps = {
  block: Block;
  scriptId: string;
  editing: Editing;
  t: T;
  allowSteps: boolean;
  allowForever: boolean;
  running: Set<string>;
  disabled: boolean;
  onSay: (block: Extract<Block, { kind: 'say' }>) => void;
  renderBody: (b: Extract<Block, { body: Block[] }>) => React.ReactNode;
};

function BlockRow({ block: b, scriptId, editing, t, allowSteps, allowForever, running, disabled, onSay, renderBody }: RowProps) {
  const selected = editing.selected === b.id;
  const color = blockColor(b);
  const chipPress = () => editing.change(scriptId, b.id, (x) => cycleValue(x, allowForever));
  const label = b.kind === 'move' ? t(DIR_LABEL[b.dir]) : t(KIND_LABEL[b.kind]);

  const chips: React.ReactNode[] = [];
  const chip = (key: string, text: string, onPress: () => void, extra?: object) =>
    chips.push(
      <Pressable key={key} disabled={disabled} onPress={onPress} style={[s.chip, extra]} hitSlop={6} accessibilityRole="button">
        <Text style={s.chipText}>{text}</Text>
      </Pressable>,
    );
  switch (b.kind) {
    case 'move':
      if (allowSteps) chip('n', String(b.n), chipPress);
      break;
    case 'say':
      chip('text', b.text || t('code.say.hello'), () => onSay(b));
      break;
    case 'color':
      chip('color', ' ', chipPress, { backgroundColor: b.color, minWidth: 34 });
      break;
    case 'note':
      chip('inst', NOTE_INSTRUMENTS.find((i) => i.id === b.instrument)?.emoji ?? '🎹', () => editing.change(scriptId, b.id, cycleSecond));
      chip('pitch', `♪${b.pitch + 1}`, chipPress);
      break;
    case 'wait':
      chip('n', t('code.seconds', { n: String(b.n) }), chipPress);
      break;
    case 'repeat':
      chip('n', b.n === FOREVER ? '∞' : `${b.n}×`, chipPress);
      break;
    case 'if':
      chip('cond', `${COND_INFO[b.cond].emoji} ${t(COND_INFO[b.cond].label)}`, chipPress);
      break;
  }

  return (
    <View>
      {/* The value chips sit beside the tap area, not inside it, so a tap on a chip never also selects the block. */}
      <View style={[s.block, { backgroundColor: color }, selected && s.blockSelected, running.has(b.id) && s.blockRunning]}>
        <Pressable
          disabled={disabled}
          onPress={() => editing.select(scriptId, b.id)}
          style={s.blockTap}
          accessibilityRole="button"
          accessibilityState={{ selected }}
        >
          <Text style={s.blockEmoji}>{blockEmoji(b)}</Text>
          <Text style={s.blockLabel}>{label}</Text>
        </Pressable>
        {chips}
      </View>
      {selected && !disabled && (
        <View style={s.actions}>
          <SmallButton label="⬆️" onPress={() => editing.shift(scriptId, b.id, -1)} />
          <SmallButton label="⬇️" onPress={() => editing.shift(scriptId, b.id, 1)} />
          {isContainer(b) && <SmallButton label={`⤵️ ${t('code.inside')}`} onPress={() => editing.setCursor({ scriptId, parentId: b.id, index: 0 })} />}
          <SmallButton label={`🗑️ ${t('common.delete')}`} onPress={() => editing.remove(scriptId, b.id)} danger />
        </View>
      )}
      {isContainer(b) && (
        <>
          {renderBody(b)}
          {/* The loop's floor: tapping it puts the next blocks under the loop, not inside it. */}
          <Pressable
            disabled={disabled}
            onPress={() => editing.after(scriptId, b.id)}
            hitSlop={{ top: 4, bottom: 6, right: 40 }}
            style={[s.cap, { backgroundColor: color }]}
            accessibilityRole="button"
            accessibilityLabel={t('code.afterLoop')}
          />
          {!disabled && editing.cursor.parentId === b.id && (
            <Pressable onPress={() => editing.after(scriptId, b.id)} style={({ pressed }) => [s.after, pressed && s.pressed]} accessibilityRole="button">
              <Text style={s.afterText}>⤵️ {t('code.afterLoop')}</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

function SmallButton({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.small, danger && s.smallDanger, pressed && s.pressed]} accessibilityRole="button" hitSlop={4}>
      <Text style={s.smallText}>{label}</Text>
    </Pressable>
  );
}

function SayPicker({ t, value, onClose, onPick }: { t: T; value: string | null; onClose: () => void; onPick: (text: string) => void }) {
  const [text, setText] = useState('');
  const [openFor, setOpenFor] = useState<string | null>(null);
  // Start the box with the current words each time the picker opens.
  if (value !== null && openFor !== value) {
    setOpenFor(value);
    setText(value);
  }
  if (value === null && openFor !== null) setOpenFor(null);

  return (
    <Modal visible={value !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose}>
        <Pressable style={s.sheet} onPress={() => {}}>
          <Text style={s.sheetTitle}>💬 {t('code.sayWhat')}</Text>
          <View style={s.presets}>
            {SAY_PRESETS.map((key) => (
              <Pressable key={key} onPress={() => onPick(t(key))} style={({ pressed }) => [s.preset, pressed && s.pressed]} accessibilityRole="button">
                <Text style={s.presetText}>{t(key)}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput value={text} onChangeText={setText} maxLength={30} placeholder={t('code.sayOwn')} style={s.input} />
          <Pressable onPress={() => onPick(text.trim())} style={({ pressed }) => [s.ok, pressed && s.pressed]} accessibilityRole="button">
            <Text style={s.okText}>✓ {t('common.save')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---------------------------------------------------------------- block drawer

export function Palette({ editing, t, keys, disabled }: { editing: Editing; t: T; keys: string[]; disabled: boolean }) {
  const entries = PALETTE.filter((e) => keys.includes(e.key));
  const categories = [...new Set(entries.map((e) => e.category))] as Category[];
  const [tab, setTab] = useState<Category>(categories[0] ?? 'move');
  const current = categories.includes(tab) ? tab : categories[0];
  const shown = categories.length > 2 ? entries.filter((e) => e.category === current) : entries;

  return (
    <View style={s.palette}>
      {categories.length > 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
          {categories.map((c) => (
            <Pressable
              key={c}
              onPress={() => setTab(c)}
              style={[s.tab, { borderColor: CATEGORY[c].color }, current === c && { backgroundColor: CATEGORY[c].color }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: current === c }}
            >
              <Text style={[s.tabText, current === c && s.tabTextActive]}>
                {CATEGORY[c].emoji} {t(CATEGORY[c].label)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <View style={s.drawer}>
        {shown.map((e) => {
          const sample = e.make();
          return (
            <Pressable
              key={e.key}
              disabled={disabled}
              onPress={() => editing.add(e)}
              style={({ pressed }) => [s.paletteBlock, { backgroundColor: CATEGORY[e.category].color }, disabled && s.disabled, pressed && s.pressed]}
              accessibilityRole="button"
            >
              <Text style={s.paletteEmoji}>{blockEmoji(sample)}</Text>
              <Text style={s.paletteLabel}>{sample.kind === 'move' ? t(DIR_LABEL[sample.dir]) : t(KIND_LABEL[sample.kind])}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  scripts: { gap: 14 },
  script: { alignSelf: 'stretch' },
  hat: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 12,
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.15)',
  },
  hatText: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  list: { paddingLeft: 6, paddingTop: 4, gap: 4 },
  block: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: 'transparent',
    borderBottomWidth: 6,
    borderBottomColor: 'rgba(0,0,0,0.2)',
  },
  blockTap: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', paddingVertical: 4 },
  blockSelected: { borderColor: colors.ink },
  blockRunning: { borderColor: '#FFF36B', transform: [{ scale: 1.06 }] },
  blockEmoji: { fontSize: 24 },
  blockLabel: { fontSize: 17, fontFamily: fonts.bold, color: '#FFFFFF' },
  chip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    minWidth: 34,
    alignItems: 'center',
    maxWidth: 170,
  },
  chipText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  body: {
    marginLeft: 10,
    paddingLeft: 10,
    paddingVertical: 4,
    borderLeftWidth: 10,
    gap: 4,
  },
  cap: {
    width: 90,
    height: 18,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderTopRightRadius: 10,
  },
  after: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: '#EFE8FF',
  },
  afterText: { fontSize: 14, fontFamily: fonts.bold, color: colors.primary },
  caret: {
    alignSelf: 'flex-start',
    height: 22,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: colors.primary,
    justifyContent: 'center',
  },
  caretText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 14 },
  emptySlot: {
    alignSelf: 'flex-start',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.inkSoft,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  emptySlotActive: { borderColor: colors.primary, backgroundColor: '#EFE8FF' },
  emptySlotText: {
    fontSize: 15,
    fontFamily: fonts.semibold,
    color: colors.inkSoft,
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
    marginBottom: 2,
    flexWrap: 'wrap',
  },
  small: {
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 2,
    borderColor: colors.line,
  },
  smallDanger: { borderColor: colors.coral },
  smallText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  palette: {
    backgroundColor: colors.card,
    paddingTop: 8,
    paddingBottom: 10,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    ...shadow,
  },
  tabs: { gap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  tab: {
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  tabText: { fontSize: 14, fontFamily: fonts.bold, color: colors.ink },
  tabTextActive: { color: '#FFFFFF' },
  drawer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
  },
  paletteBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderBottomWidth: 5,
    borderBottomColor: 'rgba(0,0,0,0.2)',
  },
  paletteEmoji: { fontSize: 22 },
  paletteLabel: { fontSize: 15, fontFamily: fonts.bold, color: '#FFFFFF' },
  disabled: { opacity: 0.45 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(43,45,66,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 18,
    gap: 12,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  sheetTitle: { fontSize: 20, fontFamily: fonts.bold, color: colors.ink },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: {
    backgroundColor: '#EFE8FF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  presetText: { fontSize: 16, fontFamily: fonts.semibold, color: colors.ink },
  input: {
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 18,
    fontFamily: fonts.semibold,
    color: colors.ink,
  },
  ok: {
    backgroundColor: colors.mint,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  okText: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  pressed: { transform: [{ scale: 0.95 }] },
});
