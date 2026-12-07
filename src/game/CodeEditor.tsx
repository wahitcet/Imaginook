import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, type GestureResponderEvent, type LayoutRectangle } from 'react-native';

import { useLatest } from '@/components/useLatest';

import { newId } from '@/creatures/types';
import { colors, fonts, radius } from '@/theme';
import { useTourContext } from '@/tour/TourProvider';
import { TOURS } from '@/tour/tours';
import { G_CATEGORY, G_PALETTE, type GCategory, type PaletteItem } from './blocks';
import { BlockFace, faceColor } from './BlockFace';
import { FieldPicker, type PickRequest } from './FieldPicker';
import type { EditorCtx } from './labels';
import {
  FOOT_H,
  HAT_H,
  INDENT,
  ROW_H,
  findGBlock,
  insertAt,
  layoutScripts,
  locExists,
  locateBlock,
  nearestGap,
  removeBlockById,
  replaceBlockById,
  type Gap,
  type LayoutNode,
  type ListLoc,
} from './layout';
import { cloneBlock, hasBody, type GBlock, type GScript, type Hat } from './types';

type Payload =
  | { kind: 'newBlock'; block: GBlock; key: string }
  | { kind: 'newHat'; hat: Hat; key: string }
  /** x, y: where the block sat, so its (invisible) original stays mounted and keeps the finger. */
  | { kind: 'moveBlock'; block: GBlock; x: number; y: number }
  | { kind: 'moveHat'; script: GScript };

type Cursor = ListLoc & { index: number };

type Props = {
  scripts: GScript[];
  onChange: (scripts: GScript[]) => void;
  ctx: EditorCtx;
  /** Palette keys allowed here (the stage gets fewer). */
  allowed: (key: string) => boolean;
  /** Side by side (tablet) or stacked (phone). */
  wide: boolean;
  disabled: boolean;
};

const LONG_PRESS_MS = 220;
const UNDO_LIMIT = 40;

/** Block code editor: drag blocks from the drawer into scripts, drag them around or back to delete; or just tap to add. */
export function CodeEditor({ scripts, onChange, ctx, allowed, wide, disabled }: Props) {
  const { t } = ctx;
  const [drag, setDrag] = useState<Payload | null>(null);
  const [hover, setHover] = useState<Gap | null>(null);
  const [overTrash, setOverTrash] = useState(false);
  const [picked, setSelected] = useState<string | null>(null);
  const [undoCount, setUndoCount] = useState(0);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [pick, setPick] = useState<(PickRequest & { scriptId?: string; blockId?: string }) | null>(null);
  const [category, setCategory] = useState<GCategory>('events');
  const { target, emit, active } = useTourContext();
  const tourTarget = active ? TOURS[active.id][active.step]?.target : undefined;
  const itemsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const itemPos = useRef(new Map<string, { x: number; y: number }>());
  const catsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const catPos = useRef(new Map<string, number>());
  const tourPalette = target('studio.palette');
  const paletteNode = useCallback(
    (node: ComponentRef<typeof View> | null) => {
      paletteRef.current = node;
      tourPalette(node);
    },
    [tourPalette],
  );
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [ghost] = useState(() => new Animated.ValueXY());
  const undo = useRef<GScript[][]>([]);

  // Geometry, measured when a drag starts (in window coordinates).
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const wsRef = useRef<ComponentRef<typeof View>>(null);
  const paletteRef = useRef<ComponentRef<typeof View>>(null);
  const geo = useRef({ root: null as LayoutRectangle | null, ws: null as LayoutRectangle | null, palette: null as LayoutRectangle | null, scrollY: 0 });
  const grab = useRef({ x: 24, y: 20 });
  const wsScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const finger = useRef({ x: 0, y: 0 });
  const autoScroll = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopAutoScroll = () => {
    if (autoScroll.current) clearInterval(autoScroll.current);
    autoScroll.current = null;
  };
  useEffect(() => stopAutoScroll, []);
  // The drag as it is right now: touch events can outrun React's re-render, so handlers read these, not state.
  const dragNow = useRef<Payload | null>(null);
  const hoverNow = useRef<Gap | null>(null);
  const showHover = (gap: Gap | null) => {
    const prev = hoverNow.current;
    if (prev?.scriptId === gap?.scriptId && prev?.parentId === gap?.parentId && prev?.branch === gap?.branch && prev?.index === gap?.index) return;
    hoverNow.current = gap;
    setHover(gap);
  };

  const display = useMemo(() => {
    if (drag?.kind === 'moveBlock') return removeBlockById(scripts, drag.block.id);
    return scripts;
  }, [scripts, drag]);
  const layout = useMemo(() => layoutScripts(display), [display]);
  // A selection that no longer exists (after undo) simply counts as none.
  const selected = picked && findGBlock(scripts, picked) ? picked : null;

  const commit = (next: GScript[]) => {
    undo.current = [...undo.current, scripts].slice(-UNDO_LIMIT);
    setUndoCount(undo.current.length);
    onChange(next);
  };

  // A guide step pointing at a block in the drawer: scroll it into view.
  useEffect(() => {
    if (tourTarget?.startsWith('cat:') && !wide) {
      const x = catPos.current.get(tourTarget.slice(4));
      if (x !== undefined) catsRef.current?.scrollTo({ x: Math.max(0, x - 20), animated: true });
      return;
    }
    if (!tourTarget?.startsWith('pal:')) return;
    const key = tourTarget.slice(4);
    const timer = setTimeout(() => {
      const p = itemPos.current.get(key);
      if (p) itemsRef.current?.scrollTo(wide ? { y: Math.max(0, p.y - 20), animated: true } : { x: Math.max(0, p.x - 20), animated: true });
    }, 200);
    return () => clearTimeout(timer);
  }, [tourTarget, wide, category]);

  // ---------------------------------------------------------------- drag plumbing

  const measure = () => {
    rootRef.current?.measureInWindow((x, y, width, height) => (geo.current.root = { x, y, width, height }));
    wsRef.current?.measureInWindow((x, y, width, height) => (geo.current.ws = { x, y, width, height }));
    paletteRef.current?.measureInWindow((x, y, width, height) => (geo.current.palette = { x, y, width, height }));
  };

  const inside = (r: LayoutRectangle | null, x: number, y: number) => !!r && x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;

  const begin = (payload: Payload, pageX: number, pageY: number, offset: { x: number; y: number }) => {
    measure();
    grab.current = offset;
    dragNow.current = payload;
    hoverNow.current = null;
    setDrag(payload);
    setSelected(null);
    setScrollEnabled(false);
    const root = geo.current.root;
    ghost.setValue({ x: pageX - (root?.x ?? 0) - offset.x, y: pageY - (root?.y ?? 0) - offset.y });
    finger.current = { x: pageX, y: pageY };
    // Held near the top or bottom of the code, the code scrolls by itself, so long scripts are easy to reach.
    stopAutoScroll();
    autoScroll.current = setInterval(() => {
      const { ws, scrollY } = geo.current;
      const { x, y } = finger.current;
      if (!ws || !dragNow.current || x < ws.x || x > ws.x + ws.width) return;
      const edge = 56;
      const speed = y < ws.y + edge ? -(ws.y + edge - y) / 4 : y > ws.y + ws.height - edge ? (y - (ws.y + ws.height - edge)) / 4 : 0;
      if (!speed) return;
      const max = Math.max(0, latestLayout.current.height - ws.height);
      const next = Math.min(max, Math.max(0, scrollY + Math.max(-14, Math.min(14, speed))));
      if (next === scrollY) return;
      geo.current.scrollY = next;
      wsScroll.current?.scrollTo({ y: next, animated: false });
      latestMove.current(x, y);
    }, 16);
  };

  const move = (pageX: number, pageY: number) => {
    finger.current = { x: pageX, y: pageY };
    const { root, ws, palette, scrollY } = geo.current;
    ghost.setValue({ x: pageX - (root?.x ?? 0) - grab.current.x, y: pageY - (root?.y ?? 0) - grab.current.y });
    const trash = inside(palette, pageX, pageY);
    setOverTrash((prev) => (prev === trash ? prev : trash));
    const kind = dragNow.current?.kind;
    if (!ws || trash || kind === 'newHat' || kind === 'moveHat') {
      showHover(null);
      return;
    }
    const gap = nearestGap(layout.gaps, pageX - ws.x - grab.current.x + 8, pageY - ws.y + scrollY - grab.current.y + 4);
    showHover(gap);
  };
  // The auto-scroll timer outlives renders: it reads the newest layout and move through these.
  const latestMove = useLatest(move);
  const latestLayout = useLatest(layout);

  const end = (pageX: number, pageY: number) => {
    stopAutoScroll();
    const payload = dragNow.current;
    const hover = hoverNow.current;
    const { ws, palette } = geo.current;
    dragNow.current = null;
    hoverNow.current = null;
    setDrag(null);
    setHover(null);
    setOverTrash(false);
    setScrollEnabled(true);
    if (!payload) return;
    const trash = inside(palette, pageX, pageY);
    const inWs = inside(ws, pageX, pageY);
    if (payload.kind === 'moveBlock') {
      const without = removeBlockById(scripts, payload.block.id);
      if (trash) commit(without);
      else if (hover) dropInto(without, hover, payload.block);
      return;
    }
    if (payload.kind === 'moveHat') {
      if (trash) commit(scripts.filter((s) => s.id !== payload.script.id));
      return;
    }
    if (payload.kind === 'newHat') {
      if (!inWs) return;
      addScript(payload.hat);
      emit(`add:${payload.key}`);
      return;
    }
    if (hover) dropInto(scripts, hover, payload.block);
    else if (inWs && scripts.length === 0) commit([{ id: newId(), hat: { e: 'flag' }, blocks: [payload.block] }]);
    else return;
    emit(`add:${payload.key}`);
  };

  const cancel = () => {
    stopAutoScroll();
    dragNow.current = null;
    hoverNow.current = null;
    setDrag(null);
    setHover(null);
    setOverTrash(false);
    setScrollEnabled(true);
  };

  const dropInto = (base: GScript[], gap: Gap, block: GBlock) => {
    commit(insertAt(base, gap, gap.index, block));
    setSelected(block.id);
    setCursor(hasBody(block) ? { scriptId: gap.scriptId, parentId: block.id, branch: 'body', index: 0 } : { ...gap, index: gap.index + 1 });
  };

  const addScript = (hat: Hat) => {
    const script: GScript = { id: newId(), hat, blocks: [] };
    commit([...scripts, script]);
    setCursor({ scriptId: script.id, parentId: null, branch: 'body', index: 0 });
  };

  // ---------------------------------------------------------------- tap to add

  const tapAdd = (item: PaletteItem) => {
    emit(`add:${item.key}`);
    if ('hat' in item) return addScript(item.hat());
    const block = item.make();
    let at = cursor && locExists(scripts, cursor) ? cursor : null;
    let base = scripts;
    if (!at) {
      // No place chosen yet: the end of the last script, or a new "when flag" script.
      const last = scripts[scripts.length - 1];
      if (last) at = { scriptId: last.id, parentId: null, branch: 'body', index: last.blocks.length };
      else {
        const script: GScript = { id: newId(), hat: { e: 'flag' }, blocks: [] };
        base = [script];
        at = { scriptId: script.id, parentId: null, branch: 'body', index: 0 };
      }
    }
    commit(insertAt(base, at, at.index, block));
    setSelected(block.id);
    setCursor(hasBody(block) ? { scriptId: at.scriptId, parentId: block.id, branch: 'body', index: 0 } : { ...at, index: at.index + 1 });
  };

  /** Puts the cursor right after a loop or if, outside it. */
  const cursorAfter = (blockId: string) => {
    const at = locateBlock(scripts, blockId);
    if (at) setCursor({ ...at, index: at.index + 1 });
    setSelected(null);
  };

  const selectBlock = (id: string) => {
    const at = locateBlock(scripts, id);
    setSelected(id);
    if (at) setCursor({ ...at, index: at.index + 1 });
  };

  const deleteSelected = () => {
    if (!selected) return;
    const at = locateBlock(scripts, selected);
    commit(removeBlockById(scripts, selected));
    setSelected(null);
    if (at) setCursor(at);
  };

  const copySelected = () => {
    if (!selected) return;
    const at = locateBlock(scripts, selected);
    const block = findGBlock(scripts, selected);
    if (!at || !block) return;
    const copy = cloneBlock(block);
    commit(insertAt(scripts, at, at.index + 1, copy));
    setSelected(copy.id);
  };

  const undoLast = () => {
    const prev = undo.current.pop();
    setUndoCount(undo.current.length);
    if (prev) onChange(prev);
    setSelected(null);
  };

  const applyPatch = (patch: Record<string, unknown>) => {
    if (!pick) return;
    if (pick.blockId) commit(replaceBlockById(scripts, pick.blockId, (b) => ({ ...b, ...patch }) as GBlock));
    else if (pick.scriptId) commit(scripts.map((s) => (s.id === pick.scriptId ? { ...s, hat: { ...s.hat, ...patch } as Hat } : s)));
  };

  // ---------------------------------------------------------------- render

  const caret =
    cursor && !drag
      ? layout.gaps.find((g) => g.scriptId === cursor.scriptId && g.parentId === cursor.parentId && g.branch === cursor.branch && g.index === cursor.index)
      : null;
  const items = G_PALETTE.filter((p) => allowed(p.key));
  const cats = (Object.keys(G_CATEGORY) as GCategory[]).filter((c) => items.some((i) => i.category === c));
  const cat = cats.includes(category) ? category : cats[0];
  const shown = items.filter((i) => i.category === cat);
  const dragOwner = drag ? (drag.kind === 'newHat' ? drag.hat : drag.kind === 'moveHat' ? drag.script.hat : drag.block) : null;
  const dragHandlers = { begin, move, end, cancel };

  const workspace = (
    <View ref={target('studio.code')} style={s.wsWrap}>
      <View style={s.toolbar}>
        <ToolButton label="↩️" onPress={undoLast} disabled={undoCount === 0 || disabled} />
        {/* The cursor goes inside a new loop; this is the clear way back out, to add blocks under it. */}
        {cursor?.parentId && !disabled && locExists(scripts, cursor) && (
          <ToolButton label={`⤵️ ${t('game.afterLoop')}`} onPress={() => cursorAfter(cursor.parentId!)} />
        )}
        {selected && !disabled && (
          <>
            <ToolButton label={`📄 ${t('game.copy')}`} onPress={copySelected} />
            <ToolButton label={`🗑️ ${t('common.delete')}`} onPress={deleteSelected} danger />
          </>
        )}
      </View>
      <View ref={wsRef} style={s.ws} collapsable={false}>
        <ScrollView
          ref={wsScroll}
          scrollEnabled={scrollEnabled}
          onScroll={(e) => (geo.current.scrollY = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          contentContainerStyle={{ height: Math.max(layout.height, 300), minWidth: '100%' }}
        >
          {scripts.length === 0 && !drag && <Text style={s.emptyHint}>{t('game.emptyHint')}</Text>}
          {caret && <View pointerEvents="none" style={[s.caret, { left: caret.x, top: caret.y - 5 }]} />}
          {hover && <View pointerEvents="none" style={[s.dropLine, { left: hover.x, top: hover.y - 5 }]} />}
          {(drag?.kind === 'moveBlock' ? [...layout.nodes, { t: 'block' as const, block: drag.block, scriptId: '', x: drag.x, y: drag.y }] : layout.nodes).map(
            (node) => (
              <NodeView
                key={nodeKey(node)}
                node={node}
                ctx={ctx}
                disabled={disabled}
                selected={node.t === 'block' && node.block.id === selected}
                hidden={drag?.kind === 'moveBlock' && node.t === 'block' && node.block.id === drag.block.id}
                drag={dragHandlers}
                onSelect={selectBlock}
                onCursor={setCursor}
                onAfter={cursorAfter}
                cursorInside={!!cursor && !drag && node.t === 'foot' && cursor.parentId === node.block.id}
                onChip={(owner, field, ids) => setPick({ owner, field, ...ids })}
              />
            ),
          )}
        </ScrollView>
      </View>
    </View>
  );

  const palette = (
    <View ref={paletteNode} collapsable={false} style={[s.palette, wide ? s.paletteWide : s.paletteNarrow, overTrash && s.paletteTrash]}>
      {drag && (drag.kind === 'moveBlock' || drag.kind === 'moveHat') ? (
        <View style={s.trash}>
          <Text style={s.trashText}>🗑️ {t('game.dropToDelete')}</Text>
        </View>
      ) : (
        <>
          <ScrollView
            ref={catsRef}
            horizontal={!wide}
            showsHorizontalScrollIndicator={false}
            style={s.catsScroll}
            contentContainerStyle={wide ? s.catsWide : s.cats}
          >
            {cats.map((c) => (
              <Pressable
                key={c}
                ref={target(`cat:${c}`)}
                onLayout={(e) => catPos.current.set(c, e.nativeEvent.layout.x)}
                onPress={() => {
                  setCategory(c);
                  emit(`cat:${c}`);
                }}
                style={[s.cat, { borderColor: G_CATEGORY[c].color }, cat === c && { backgroundColor: G_CATEGORY[c].color }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: cat === c }}
              >
                <Text style={[s.catText, cat === c && s.catTextOn]}>
                  {G_CATEGORY[c].emoji} {t(G_CATEGORY[c].label)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView
            ref={itemsRef}
            horizontal={!wide}
            style={wide ? s.flex : undefined}
            contentContainerStyle={wide ? s.itemsWide : s.items}
            showsHorizontalScrollIndicator={false}
          >
            {shown.map((item) => (
              <PaletteBlock
                key={item.key}
                item={item}
                ctx={ctx}
                disabled={disabled}
                onTap={tapAdd}
                drag={dragHandlers}
                wide={wide}
                tourRef={target(`pal:${item.key}`)}
                onPlaced={(x, y) => itemPos.current.set(item.key, { x, y })}
              />
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );

  return (
    <View ref={rootRef} collapsable={false} style={[s.root, wide && s.rootWide]}>
      {wide ? (
        <>
          {palette}
          {workspace}
        </>
      ) : (
        <>
          {workspace}
          {palette}
        </>
      )}
      {dragOwner && (
        <Animated.View pointerEvents="none" style={[s.ghost, { transform: ghost.getTranslateTransform() }]}>
          <BlockFace owner={dragOwner} ctx={ctx} compact />
        </Animated.View>
      )}
      <FieldPicker request={pick} ctx={ctx} onPatch={applyPatch} onClose={() => setPick(null)} />
    </View>
  );
}

const nodeKey = (n: LayoutNode) => {
  switch (n.t) {
    case 'hat':
      return `h-${n.script.id}`;
    case 'block':
      return `b-${n.block.id}`;
    case 'empty':
      return `e-${n.loc.parentId}-${n.loc.branch}`;
    default:
      return `${n.t}-${n.block.id}`;
  }
};

type DragHandlers = {
  begin: (payload: Payload, pageX: number, pageY: number, offset: { x: number; y: number }) => void;
  move: (pageX: number, pageY: number) => void;
  end: (pageX: number, pageY: number) => void;
  cancel: () => void;
};

type NodeProps = {
  node: LayoutNode;
  ctx: EditorCtx;
  disabled: boolean;
  selected: boolean;
  hidden?: boolean;
  drag: DragHandlers;
  onSelect: (id: string) => void;
  onCursor: (c: Cursor) => void;
  /** Tap on a loop's floor: the next blocks go after the loop. */
  onAfter?: (blockId: string) => void;
  /** The cursor is inside this foot's loop, so the foot offers the way out. */
  cursorInside?: boolean;
  onChip: (owner: GBlock | Hat, field: string, ids: { scriptId?: string; blockId?: string }) => void;
};

function NodeView({ node, ctx, disabled, selected, hidden, drag, onSelect, onCursor, onAfter, cursorInside, onChip }: NodeProps) {
  switch (node.t) {
    case 'hat':
    case 'block':
      return (
        <DraggableFace
          node={node}
          ctx={ctx}
          disabled={disabled}
          selected={selected}
          hidden={hidden}
          drag={drag}
          onSelect={onSelect}
          onCursor={onCursor}
          onChip={onChip}
        />
      );
    case 'arm':
      return <View pointerEvents="none" style={[s.arm, { left: node.x, top: node.y, height: node.h, backgroundColor: faceColor(node.block) }]} />;
    case 'foot':
      return (
        <Pressable
          disabled={disabled}
          onPress={() => onAfter?.(node.block.id)}
          hitSlop={{ top: 4, bottom: 6, right: 40 }}
          style={[s.foot, { left: node.x, top: node.y, backgroundColor: faceColor(node.block) }, cursorInside && s.footInvite]}
          accessibilityRole="button"
          accessibilityLabel={ctx.t('game.afterLoop')}
        >
          {cursorInside && <Text style={s.footText}>⤵️ {ctx.t('game.afterLoop')}</Text>}
        </Pressable>
      );
    case 'elseBar':
      return (
        <View pointerEvents="none" style={[s.elseBar, { left: node.x, top: node.y, backgroundColor: faceColor(node.block) }]}>
          <Text style={s.elseText}>{ctx.t('game.else')}</Text>
        </View>
      );
    case 'empty':
      return (
        <Pressable
          disabled={disabled}
          onPress={() => onCursor({ ...node.loc, index: 0 })}
          style={[s.empty, { left: node.x, top: node.y }]}
          accessibilityRole="button"
        >
          <Text style={s.emptyText}>＋ {ctx.t('code.putInside')}</Text>
        </Pressable>
      );
  }
}

/** A hat or block in a script: tap selects it, a long press picks it up. */
function DraggableFace({
  node,
  ctx,
  disabled,
  selected,
  hidden,
  drag,
  onSelect,
  onCursor,
  onChip,
}: NodeProps & { node: Extract<LayoutNode, { t: 'hat' | 'block' }> }) {
  const latest = useLatest({ node, drag, onSelect, onCursor, disabled });
  const [responder] = useState(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let dragging = false;
    let start = { x: 0, y: 0, ox: 0, oy: 0 };
    const clear = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !latest.current.disabled,
      onMoveShouldSetPanResponder: () => false,
      onPanResponderTerminationRequest: () => !dragging,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        dragging = false;
        start = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, ox: e.nativeEvent.locationX, oy: e.nativeEvent.locationY };
        clear();
        timer = setTimeout(() => {
          const { node: n, drag: d } = latest.current;
          dragging = true;
          d.begin(n.t === 'hat' ? { kind: 'moveHat', script: n.script } : { kind: 'moveBlock', block: n.block, x: n.x, y: n.y }, start.x, start.y, {
            x: start.ox,
            y: start.oy,
          });
        }, LONG_PRESS_MS);
      },
      onPanResponderMove: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        if (dragging) latest.current.drag.move(pageX, pageY);
        else if (Math.hypot(pageX - start.x, pageY - start.y) > 10) clear();
      },
      onPanResponderRelease: (e) => {
        clear();
        const { node: n, drag: d, onSelect: sel, onCursor: cur } = latest.current;
        if (dragging) d.end(e.nativeEvent.pageX, e.nativeEvent.pageY);
        else if (n.t === 'block') sel(n.block.id);
        else cur({ scriptId: n.script.id, parentId: null, branch: 'body', index: 0 });
        dragging = false;
      },
      onPanResponderTerminate: () => {
        clear();
        if (dragging) latest.current.drag.cancel();
        dragging = false;
      },
    });
  });

  const owner = node.t === 'hat' ? node.script.hat : node.block;
  const ids = node.t === 'hat' ? { scriptId: node.script.id } : { blockId: node.block.id };
  return (
    <View style={[s.abs, { left: node.x, top: node.y }, hidden && s.hidden]} {...responder.panHandlers}>
      <BlockFace owner={owner} ctx={ctx} selected={selected} onChip={disabled ? undefined : (field) => onChip(owner, field, ids)} />
    </View>
  );
}

/** A block in the drawer: tap adds it where the cursor is; a drag carries it into the code. */
function PaletteBlock({
  item,
  ctx,
  disabled,
  onTap,
  drag,
  wide,
  tourRef,
  onPlaced,
}: {
  item: PaletteItem;
  ctx: EditorCtx;
  disabled: boolean;
  onTap: (item: PaletteItem) => void;
  drag: DragHandlers;
  wide: boolean;
  tourRef: (node: ComponentRef<typeof View> | null) => void;
  onPlaced: (x: number, y: number) => void;
}) {
  const sample = useMemo(() => ('hat' in item ? item.hat() : item.make()), [item]);
  const latest = useLatest({ item, drag, onTap, disabled, wide });
  const [responder] = useState(() => {
    let dragging = false;
    let start = { x: 0, y: 0, ox: 0, oy: 0 };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !latest.current.disabled,
      onPanResponderTerminationRequest: () => !dragging,
      onPanResponderGrant: (e) => {
        dragging = false;
        start = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, ox: e.nativeEvent.locationX, oy: e.nativeEvent.locationY };
      },
      onPanResponderMove: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        const { item: it, drag: d } = latest.current;
        if (!dragging) {
          const dx = pageX - start.x;
          const dy = pageY - start.y;
          if (Math.hypot(dx, dy) < 7) return;
          // The drawer scrolls along its own direction; moving across it picks a block up.
          if (latest.current.wide && Math.abs(dy) > Math.abs(dx)) return;
          if (!latest.current.wide && Math.abs(dx) > Math.abs(dy) * 1.2) return;
          dragging = true;
          d.begin('hat' in it ? { kind: 'newHat', hat: it.hat(), key: it.key } : { kind: 'newBlock', block: it.make(), key: it.key }, start.x, start.y, {
            x: start.ox,
            y: start.oy,
          });
        }
        d.move(pageX, pageY);
      },
      onPanResponderRelease: (e) => {
        if (dragging) latest.current.drag.end(e.nativeEvent.pageX, e.nativeEvent.pageY);
        else latest.current.onTap(latest.current.item);
        dragging = false;
      },
      onPanResponderTerminate: () => {
        if (dragging) latest.current.drag.cancel();
        dragging = false;
      },
    });
  });
  return (
    <View
      ref={tourRef}
      collapsable={false}
      onLayout={(e) => onPlaced(e.nativeEvent.layout.x, e.nativeEvent.layout.y)}
      {...responder.panHandlers}
      style={[s.paletteItem, disabled && s.disabled]}
    >
      <BlockFace owner={sample} ctx={ctx} compact />
    </View>
  );
}

function ToolButton({ label, onPress, disabled, danger }: { label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.tool, danger && s.toolDanger, disabled && s.disabled, pressed && s.pressed]}
      accessibilityRole="button"
    >
      <Text style={s.toolText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  rootWide: { flexDirection: 'row' },
  flex: { flex: 1 },
  wsWrap: { flex: 1 },
  ws: { flex: 1 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 10, paddingVertical: 6, minHeight: 50, alignItems: 'center' },
  tool: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.card, borderWidth: 2, borderColor: colors.line },
  toolDanger: { borderColor: colors.coral },
  toolText: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink },
  emptyHint: {
    position: 'absolute',
    top: 30,
    left: 16,
    right: 16,
    fontSize: 16,
    lineHeight: 22,
    fontFamily: fonts.semibold,
    color: colors.inkSoft,
    textAlign: 'center',
  },
  abs: { position: 'absolute' },
  hidden: { opacity: 0 },
  caret: { position: 'absolute', width: 60, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  dropLine: { position: 'absolute', width: 120, height: 8, borderRadius: 4, backgroundColor: '#FFC93C', borderWidth: 2, borderColor: colors.ink },
  arm: { position: 'absolute', width: INDENT - 14, borderTopLeftRadius: 0, borderBottomLeftRadius: 6 },
  foot: {
    position: 'absolute',
    minWidth: 96,
    height: FOOT_H - 4,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderTopRightRadius: 10,
  },
  footInvite: { borderWidth: 2, borderColor: colors.ink, borderStyle: 'dashed' },
  footText: { fontSize: 13, fontFamily: fonts.bold, color: '#FFFFFF' },
  elseBar: { position: 'absolute', height: 26, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  elseText: { fontSize: 14, fontFamily: fonts.bold, color: '#FFFFFF' },
  empty: {
    position: 'absolute',
    height: ROW_H - 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.inkSoft,
    justifyContent: 'center',
  },
  emptyText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.inkSoft },
  palette: { backgroundColor: colors.card },
  paletteNarrow: {
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    paddingTop: 6,
    paddingBottom: 8,
    minHeight: HAT_H * 2 + 40,
    borderTopWidth: 2,
    borderColor: colors.line,
  },
  paletteWide: { width: 250, borderRightWidth: 2, borderColor: colors.line, paddingTop: 6 },
  paletteTrash: { backgroundColor: '#FFE3E3' },
  trash: { flex: 1, minHeight: 110, alignItems: 'center', justifyContent: 'center' },
  trashText: { fontSize: 18, fontFamily: fonts.bold, color: '#C0392B' },
  catsScroll: { flexGrow: 0 },
  cats: { gap: 6, paddingHorizontal: 10, paddingBottom: 6 },
  catsWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 8, paddingBottom: 8 },
  cat: { borderWidth: 2, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  catText: { fontSize: 13, fontFamily: fonts.bold, color: colors.ink },
  catTextOn: { color: '#FFFFFF' },
  items: { flexDirection: 'column', flexWrap: 'wrap', height: 2 * 46 + 8, alignContent: 'flex-start', gap: 6, paddingHorizontal: 10 },
  itemsWide: { gap: 6, paddingHorizontal: 8, paddingBottom: 30 },
  paletteItem: { alignSelf: 'flex-start' },
  ghost: { position: 'absolute', left: 0, top: 0, opacity: 0.9 },
  disabled: { opacity: 0.45 },
  pressed: { transform: [{ scale: 0.95 }] },
});
