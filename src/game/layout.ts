import { hasBody, hasElse, type Branch, type GBlock, type GScript } from './types';

/** Where a list of blocks lives: a script's top list, or the body / else part of a loop or if. */
export type ListLoc = { scriptId: string; parentId: string | null; branch: Branch };
export type Gap = ListLoc & { index: number; x: number; y: number };

export type LayoutNode =
  | { t: 'hat'; script: GScript; x: number; y: number }
  | { t: 'block'; block: GBlock; scriptId: string; x: number; y: number }
  | { t: 'arm'; block: GBlock; x: number; y: number; h: number }
  | { t: 'foot'; block: GBlock; x: number; y: number }
  | { t: 'elseBar'; block: GBlock; x: number; y: number }
  | { t: 'empty'; loc: ListLoc; x: number; y: number };

// Fixed sizes: drawing and drop targets both come from these numbers, so they always agree.
export const ROW_H = 46;
export const HAT_H = 48;
const GAP = 6;
const EMPTY_H = 36;
const ELSE_H = 30;
/** Tall enough to read as the loop's floor, and to keep "inside, at the end" and "after the loop" well apart for a finger. */
export const FOOT_H = 26;
export const INDENT = 34;
const SCRIPT_GAP = 26;
const LEFT = 10;
const TOP = 10;

export function layoutScripts(scripts: GScript[]): { nodes: LayoutNode[]; gaps: Gap[]; height: number; scriptTops: Record<string, number> } {
  const nodes: LayoutNode[] = [];
  const gaps: Gap[] = [];
  const scriptTops: Record<string, number> = {};

  const list = (blocks: GBlock[], x: number, y: number, loc: ListLoc): number => {
    if (blocks.length === 0 && loc.parentId !== null) {
      gaps.push({ ...loc, index: 0, x, y });
      nodes.push({ t: 'empty', loc, x, y });
      return y + EMPTY_H + GAP;
    }
    blocks.forEach((block, index) => {
      gaps.push({ ...loc, index, x, y });
      nodes.push({ t: 'block', block, scriptId: loc.scriptId, x, y });
      y += ROW_H;
      if (hasBody(block)) {
        const armTop = y;
        y = list(block.body, x + INDENT, y + 4, { scriptId: loc.scriptId, parentId: block.id, branch: 'body' });
        if (hasElse(block)) {
          nodes.push({ t: 'elseBar', block, x, y: y - 2 });
          y = list(block.else, x + INDENT, y + ELSE_H, { scriptId: loc.scriptId, parentId: block.id, branch: 'else' });
        }
        nodes.push({ t: 'arm', block, x, y: armTop - 2, h: y - armTop + 2 });
        nodes.push({ t: 'foot', block, x, y });
        y += FOOT_H;
      }
      y += GAP;
    });
    gaps.push({ ...loc, index: blocks.length, x, y });
    return y;
  };

  let y = TOP;
  for (const script of scripts) {
    scriptTops[script.id] = y;
    nodes.push({ t: 'hat', script, x: LEFT, y });
    y = list(script.blocks, LEFT, y + HAT_H + GAP, { scriptId: script.id, parentId: null, branch: 'body' });
    y += SCRIPT_GAP;
  }
  return { nodes, gaps, height: y + 120, scriptTops };
}

/**
 * The drop target nearest to the dragged block's top-left corner, or null when nothing is close enough.
 * Like Scratch, how far left or right the block is held counts: held under a loop's edge it goes after
 * the loop, held indented it goes inside. (Before, sideways position was ignored and a block dropped
 * just under a loop always slipped inside it.)
 */
export function nearestGap(gaps: Gap[], x: number, y: number): Gap | null {
  let best: Gap | null = null;
  let bestD = Infinity;
  for (const g of gaps) {
    const dy = y - g.y;
    const dx = Math.max(0, Math.abs(x - g.x) - 10);
    if (dy < -36 || dy > 44) continue;
    const d = Math.abs(dy) + dx * 0.9;
    if (d < bestD) {
      bestD = d;
      best = g;
    }
  }
  return bestD < 70 ? best : null;
}

// ------------------------------------------------------------------ tree edits

function editList(blocks: GBlock[], loc: ListLoc, fn: (list: GBlock[]) => GBlock[]): GBlock[] {
  if (loc.parentId === null) return fn(blocks);
  return blocks.map((b) => {
    if (b.id === loc.parentId) {
      if (loc.branch === 'else' && hasElse(b)) return { ...b, else: fn(b.else) };
      if (hasBody(b)) return { ...b, body: fn(b.body) } as GBlock;
      return b;
    }
    let next = b;
    if (hasBody(next)) next = { ...next, body: editList(next.body, loc, fn) } as GBlock;
    if (hasElse(next)) next = { ...next, else: editList(next.else, loc, fn) };
    return next;
  });
}

export function insertAt(scripts: GScript[], loc: ListLoc, index: number, block: GBlock): GScript[] {
  return scripts.map((s) => (s.id === loc.scriptId ? { ...s, blocks: editList(s.blocks, loc, (l) => [...l.slice(0, index), block, ...l.slice(index)]) } : s));
}

function removeFrom(blocks: GBlock[], id: string): GBlock[] {
  return blocks
    .filter((b) => b.id !== id)
    .map((b) => {
      let next = b;
      if (hasBody(next)) next = { ...next, body: removeFrom(next.body, id) } as GBlock;
      if (hasElse(next)) next = { ...next, else: removeFrom(next.else, id) };
      return next;
    });
}

export function removeBlockById(scripts: GScript[], id: string): GScript[] {
  return scripts.map((s) => ({ ...s, blocks: removeFrom(s.blocks, id) }));
}

function replaceIn(blocks: GBlock[], id: string, fn: (b: GBlock) => GBlock): GBlock[] {
  return blocks.map((b) => {
    if (b.id === id) return fn(b);
    let next = b;
    if (hasBody(next)) next = { ...next, body: replaceIn(next.body, id, fn) } as GBlock;
    if (hasElse(next)) next = { ...next, else: replaceIn(next.else, id, fn) };
    return next;
  });
}

export function replaceBlockById(scripts: GScript[], id: string, fn: (b: GBlock) => GBlock): GScript[] {
  return scripts.map((s) => ({ ...s, blocks: replaceIn(s.blocks, id, fn) }));
}

/** Where a block sits: its list and position. */
export function locateBlock(scripts: GScript[], id: string): (ListLoc & { index: number }) | null {
  const search = (blocks: GBlock[], loc: ListLoc): (ListLoc & { index: number }) | null => {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.id === id) return { ...loc, index: i };
      if (hasBody(b)) {
        const r = search(b.body, { scriptId: loc.scriptId, parentId: b.id, branch: 'body' });
        if (r) return r;
      }
      if (hasElse(b)) {
        const r = search(b.else, { scriptId: loc.scriptId, parentId: b.id, branch: 'else' });
        if (r) return r;
      }
    }
    return null;
  };
  for (const s of scripts) {
    const r = search(s.blocks, { scriptId: s.id, parentId: null, branch: 'body' });
    if (r) return r;
  }
  return null;
}

export function findGBlock(scripts: GScript[], id: string): GBlock | null {
  let found: GBlock | null = null;
  const walk = (blocks: GBlock[]) => {
    for (const b of blocks) {
      if (found) return;
      if (b.id === id) found = b;
      if (hasBody(b)) walk(b.body);
      if (hasElse(b)) walk(b.else);
    }
  };
  scripts.forEach((s) => walk(s.blocks));
  return found;
}

/** Whether a list location still exists (its parent block may have been deleted). */
export function locExists(scripts: GScript[], loc: ListLoc): boolean {
  if (!scripts.some((s) => s.id === loc.scriptId)) return false;
  return loc.parentId === null || findGBlock(scripts, loc.parentId) !== null;
}
