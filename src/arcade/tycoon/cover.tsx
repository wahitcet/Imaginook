import { Skia, SkiaPictureView } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';

import type { CoverProps, LevelGameModule } from '../levels';
import { hash } from '../skia/hud';
import { Ink, rgba, shade } from '../skia/ink';
import { drawDish, drawItem, drawPerson } from './art';
import { DISHES, H, SKIN, THEMES, VISITOR_COLORS, type DishId, type ItemId, type TycoonId, type TycoonTheme } from './config';

/**
 * Cover art for the tycoon cards in the arcade: a still picture of a busy park, water park or restaurant.
 * The games themselves are 3D (see park3d/ and diner3d/); these covers stay flat Skia drawings like the
 * other cards.
 */

const T_NOW = 1.3;

function drawSky(ink: Ink, theme: TycoonTheme, W: number, top: number) {
  ink.rect(0, 0, W, top, ink.linear(`ty-sky-${theme.sky.join()}`, 0, 0, 0, top, theme.sky));
  ink.circle(W * 0.84, top * 0.5, 30, ink.glow('#FFF3A8', 16, 0.8));
  ink.circle(W * 0.84, top * 0.5, 20, ink.fill('#FFE45C'));
  for (let i = 0; i < 3; i++) {
    const x = ((hash(i) * W + T_NOW * (8 + i * 4)) % (W + 120)) - 60;
    const y = 26 + i * 22;
    ink.oval(x, y, 30, 10, ink.fill('#FFFFFF', 0.85));
    ink.oval(x + 14, y - 6, 18, 9, ink.fill('#FFFFFF', 0.85));
  }
}

const LAYOUT: Record<'park' | 'water', ItemId[]> = {
  park: ['carousel', 'tree', 'wheel', 'candy', 'bumper', 'fountain', 'coaster', 'tree'],
  water: ['slide', 'palm', 'wave', 'icecream', 'splash', 'sunbed', 'river', 'palm'],
};
const CELLS = [0, 1, 2, 3, 5, 6, 9, 11];

function drawPark(ink: Ink, id: 'park' | 'water', theme: TycoonTheme, W: number) {
  const cols = 4;
  const rows = 4;
  const T = Math.min(118, (W - 28) / cols, 430 / rows);
  const x0 = (W - cols * T) / 2;
  const y0 = 110 + (430 - rows * T) / 2;
  const gateX = W / 2;
  const gateY = y0 + rows * T + 26;
  const skyH = y0 - 14;

  drawSky(ink, theme, W, skyH);
  ink.rect(0, skyH, W, H - skyH, ink.fill(theme.ground));
  for (let x = 6; x < W; x += 18) ink.rrect(x, skyH - 16, 8, 22, 3, ink.fill('#FFFFFF'));
  ink.rect(0, skyH - 8, W, 4, ink.fill('#FFFFFF'));
  for (let i = 0; i < 40; i++) ink.oval(hash(i * 3) * W, skyH + 10 + hash(i * 3 + 1) * (H - skyH - 130), 4, 2, ink.fill(theme.groundDark, 0.5));

  ink.rrect(x0 - 8, y0 - 8, cols * T + 16, rows * T + 16, 18, ink.fill(theme.path));
  ink.rrect(gateX - 24, y0 + rows * T, 48, gateY - y0 - rows * T + 30, 8, ink.fill(theme.path));
  for (let i = 0; i < cols * rows; i++) {
    const x = x0 + (i % cols) * T;
    const y = y0 + Math.floor(i / cols) * T;
    ink.rrect(x + 4, y + 4, T - 8, T - 8, 12, ink.fill(theme.plot));
  }
  const gy = gateY + 18;
  ink.rect(gateX - 46, gy - 58, 10, 60, ink.fill(theme.accent));
  ink.rect(gateX + 36, gy - 58, 10, 60, ink.fill(theme.accent));
  ink.rrect(gateX - 56, gy - 72, 112, 22, 11, ink.fill(theme.accent));
  for (let i = 0; i < 5; i++) ink.circle(gateX - 40 + i * 20, gy - 61, 3.5, ink.fill(Math.sin(T_NOW * 4 + i) > 0 ? '#FFF7B0' : '#FFFFFF'));

  const pk = Math.max(0.75, Math.min(1.3, T / 95));
  LAYOUT[id].forEach((item, k) => {
    const index = CELLS[k];
    const col = index % cols;
    const row = Math.floor(index / cols);
    drawItem(ink, item, x0 + (col + 0.5) * T, y0 + (row + 0.86) * T, T * 0.92, T_NOW, k, false);
  });
  // A few visitors on the path.
  for (let i = 0; i < 4; i++) {
    const x = x0 + (0.6 + i * 0.95) * T;
    const y = y0 + (2.9 + (i % 2) * 0.5) * T;
    drawPerson(ink, x, y, pk, VISITOR_COLORS[i], SKIN[i], i % 3, i, true);
  }
}

const DINER_STATIONS: DishId[] = ['burger', 'drink', 'fries', 'icecream'];

function drawDiner(ink: Ink, theme: TycoonTheme, W: number) {
  ink.rect(0, 0, W, 270, ink.linear(`ty-wall-${theme.sky.join()}`, 0, 0, 0, 270, theme.sky));
  for (let x = 0; x < W; x += 28) ink.rect(x, 0, 14, 270, ink.fill('#FFFFFF', 0.18));
  ink.rrect(W * 0.08, 80, 80, 50, 8, ink.fill('#FFFFFF'));
  ink.rrect(W * 0.08 + 4, 84, 72, 42, 6, ink.fill('#9FE0F5'));
  ink.rect(W * 0.08 + 38, 84, 4, 42, ink.fill('#FFFFFF'));
  const sz = 44;
  for (let y = 270; y < H; y += sz)
    for (let x = 0; x < W; x += sz) ink.rect(x, y, sz, sz, ink.fill(((x / sz + y / sz) | 0) % 2 ? theme.ground : theme.groundDark));
  ink.rect(0, 252, W, 22, ink.fill(shade(theme.plot, -0.25)));
  ink.rect(0, 246, W, 10, ink.fill(theme.plot));

  const sw = Math.min(118, (W - 24) / DINER_STATIONS.length);
  const sx0 = (W - sw * DINER_STATIONS.length) / 2;
  DINER_STATIONS.forEach((dish, i) => {
    const cx = sx0 + (i + 0.5) * sw;
    const x = cx - sw / 2 + 5;
    const bw = sw - 10;
    ink.rrect(x, 140, bw, 106, 12, ink.fill('#FFFFFF'));
    ink.rrect(x, 140, bw, 106, 12, ink.stroke(DISHES[dish].color, 4));
    ink.rrect(x + 8, 150, bw - 16, 50, 10, ink.fill(rgba(DISHES[dish].color, 0.25)));
    drawDish(ink, dish, cx, 176, Math.min(20, bw * 0.24));
    if (i % 2) {
      ink.oval(cx, 258, 16, 5, ink.fill('#FFFFFF'));
      drawDish(ink, dish, cx, 246, 12);
    }
  });

  const cols = W < 360 ? 2 : 3;
  const tw = Math.min(170, (W - 20) / cols);
  const tx0 = (W - tw * cols) / 2;
  for (let i = 0; i < 4; i++) {
    const x = tx0 + ((i % cols) + 0.5) * tw;
    const y = 352 + Math.floor(i / cols) * 92;
    ink.rrect(x - 58, y - 30, 24, 40, 6, ink.fill('#C98A4B'));
    ink.rrect(x + 34, y - 30, 24, 40, 6, ink.fill('#C98A4B'));
    if (i !== 1) drawPerson(ink, x - 40, y + 22, 1.15, VISITOR_COLORS[i], SKIN[i], i % 3, i, false);
    ink.rect(x - 4, y, 8, 30, ink.fill('#8B5A2B'));
    ink.oval(x, y + 30, 22, 6, ink.fill('#000000', 0.15));
    ink.oval(x, y, 44, 20, ink.fill('#FFFFFF'));
    ink.oval(x, y + 4, 44, 16, ink.fill(rgba(theme.accent, 0.25)));
    if (i === 1) {
      ink.oval(x - 12, y - 2, 12, 5, ink.fill('#D9D4E8'));
      ink.oval(x + 12, y + 2, 12, 5, ink.fill('#D9D4E8'));
    }
  }
  ink.rect(W - 74, 600, 70, 120, ink.fill(shade(theme.plot, -0.2)));
  ink.rect(W - 68, 606, 58, 120, ink.fill('#9FE0F5', 0.5));
}

function makeCover(id: TycoonId) {
  return function TycoonCover({ world, width, height }: CoverProps) {
    const picture = useMemo(() => {
      const ink = new Ink();
      const u = height / H;
      const W = width / u;
      const rec = Skia.PictureRecorder();
      const canvas = rec.beginRecording({ x: 0, y: 0, width, height });
      ink.begin(canvas);
      canvas.scale(u, u);
      const theme = THEMES[id][world % THEMES[id].length];
      if (id === 'diner') drawDiner(ink, theme, W);
      else drawPark(ink, id, theme, W);
      const pic = rec.finishRecordingAsPicture();
      ink.dispose();
      rec.dispose();
      return pic;
    }, [world, width, height]);
    useEffect(() => () => picture.dispose(), [picture]);
    return <SkiaPictureView picture={picture} style={{ width, height }} pointerEvents="none" />;
  };
}

// The arcade screen never starts these through the level runner (they open their own 3D screens).
const NoGame = () => null;

export const modules: Record<TycoonId, LevelGameModule> = {
  park: { Game: NoGame, Cover: makeCover('park') },
  water: { Game: NoGame, Cover: makeCover('water') },
  diner: { Game: NoGame, Cover: makeCover('diner') },
};
