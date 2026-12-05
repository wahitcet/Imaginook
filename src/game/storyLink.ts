import { newId } from '@/creatures/types';
import { CANVAS_W, type Sticker, type StoryPage } from '@/stories/types';
import { SPRITE_BASE, STAGE_W, type Sprite, type SpriteLook } from './types';

/** Story stickers that are characters (they become players); speech bubbles and shapes stay part of the picture. */
export const isCharacter = (st: Sticker) => st.kind === 'creature' || st.kind === 'emoji' || st.kind === 'photo';

/** The page drawing alone, for use as a backdrop: its characters come alive as sprites instead. */
export const pageWithoutCharacters = (page: StoryPage): StoryPage => ({ ...page, stickers: page.stickers.filter((st) => !isCharacter(st)) });

export function stickerLook(st: Sticker): SpriteLook | null {
  if (st.kind === 'creature') return { kind: 'creature', creatureId: '', look: st.look };
  if (st.kind === 'emoji') return { kind: 'emoji', emoji: st.emoji };
  if (st.kind === 'photo') return { kind: 'photo', uri: st.uri, aspect: st.aspect };
  return null;
}

// Sticker widths on a page at scale 1 (same numbers as the story page canvas).
const STICKER_W = { creature: 110, emoji: 52, photo: 100 };

/** Sprites standing where the page's characters stand, at the same size. */
export function pageSprites(page: StoryPage, heroName: string): Sprite[] {
  const k = STAGE_W / CANVAS_W;
  const out: Sprite[] = [];
  for (const st of page.stickers) {
    const look = stickerLook(st);
    if (!look) continue;
    const base = st.kind === 'photo' ? STICKER_W.photo * Math.sqrt(st.aspect) : STICKER_W[st.kind as 'creature' | 'emoji'];
    out.push({
      id: newId(),
      name: st.kind === 'creature' ? heroName : '',
      look,
      x: Math.round(st.x * k),
      y: Math.round(st.y * k),
      size: Math.round(Math.max(30, Math.min(300, ((base * st.scale * k) / SPRITE_BASE) * 100))),
      scripts: [],
    });
  }
  return out;
}
