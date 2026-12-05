import { isContainer, type Block, type Script } from './types';

/** Where the next block goes: a script, the block list inside a loop or if (or the script itself when null), and a position. */
export type Cursor = {
  scriptId: string;
  parentId: string | null;
  index: number;
};

function mapList(blocks: Block[], parentId: string | null, fn: (list: Block[]) => Block[]): Block[] {
  if (parentId === null) return fn(blocks);
  return blocks.map((b) => {
    if (!isContainer(b)) return b;
    if (b.id === parentId) return { ...b, body: fn(b.body) };
    return { ...b, body: mapList(b.body, parentId, fn) };
  });
}

export function insertBlock(blocks: Block[], parentId: string | null, index: number, block: Block): Block[] {
  return mapList(blocks, parentId, (list) => [...list.slice(0, index), block, ...list.slice(index)]);
}

export function removeBlock(blocks: Block[], id: string): Block[] {
  return blocks.filter((b) => b.id !== id).map((b) => (isContainer(b) ? { ...b, body: removeBlock(b.body, id) } : b));
}

export function replaceBlock(blocks: Block[], id: string, fn: (b: Block) => Block): Block[] {
  return blocks.map((b) => {
    if (b.id === id) return fn(b);
    return isContainer(b) ? { ...b, body: replaceBlock(b.body, id, fn) } : b;
  });
}

/** Which list a block sits in, and where. */
export function locate(blocks: Block[], id: string, parentId: string | null = null): { parentId: string | null; index: number } | null {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.id === id) return { parentId, index: i };
    if (isContainer(b)) {
      const inner = locate(b.body, id, b.id);
      if (inner) return inner;
    }
  }
  return null;
}

/** Moves a block one place up or down in its own list. */
export function shiftBlock(blocks: Block[], id: string, delta: -1 | 1): Block[] {
  const at = locate(blocks, id);
  if (!at) return blocks;
  return mapList(blocks, at.parentId, (list) => {
    const to = at.index + delta;
    if (to < 0 || to >= list.length) return list;
    const copy = [...list];
    [copy[at.index], copy[to]] = [copy[to], copy[at.index]];
    return copy;
  });
}

export function updateScript(scripts: Script[], scriptId: string, fn: (blocks: Block[]) => Block[]): Script[] {
  return scripts.map((s) => (s.id === scriptId ? { ...s, blocks: fn(s.blocks) } : s));
}

export function findBlock(blocks: Block[], id: string): Block | null {
  for (const b of blocks) {
    if (b.id === id) return b;
    if (isContainer(b)) {
      const inner = findBlock(b.body, id);
      if (inner) return inner;
    }
  }
  return null;
}
