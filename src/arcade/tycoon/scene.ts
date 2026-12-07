import type { SkImage } from '@shopify/react-native-skia';

import { drawFx } from '../skia/fx';
import { HUD_INK, drawCreature, drawHint, drawOverlays, drawProgress, drawShadow, drawTitle, hash } from '../skia/hud';
import { rgba, shade, type Ink } from '../skia/ink';
import { BuilderSim } from './builder';
import { DISHES, THEMES, type Goal, type TycoonId, type TycoonTheme } from './config';
import { DinerSim } from './diner';
import { drawBroken, drawBubble, drawCoin, drawDish, drawItem, drawLitter, drawPerson } from './art';

export type Words = { title: string; hints: Record<string, string> };

// ---------------------------------------------------------------- shared HUD

function drawCoins(ink: Ink, coins: number, broke: number) {
  const dx = broke > 0 ? Math.sin(broke * 40) * 6 * broke : 0;
  ink.rrect(10 + dx, 12, 118, 36, 18, ink.fill(HUD_INK, 0.55));
  drawCoin(ink, 30 + dx, 30, 12);
  ink.text(String(coins), 48 + dx, 39, 24, broke > 0 ? '#FF8A8A' : '#FFFFFF', 'left');
}

function drawGoalIcon(ink: Ink, k: Goal['k'], x: number, y: number) {
  if (k === 'coins') drawCoin(ink, x, y, 10);
  else if (k === 'happy') ink.heart(x, y, 9, ink.fill('#FF5A7A'));
  else if (k === 'served') drawDish(ink, 'burger', x, y, 10);
  else {
    ink.c.drawLine(x - 6, y + 10, x - 6, y - 10, ink.stroke('#FFFFFF', 2.5));
    ink.poly([x - 6, y - 10, x + 9, y - 5, x - 6, y], ink.fill('#FF5A7A'));
  }
}

function drawGoal(ink: Ink, W: number, goal: Goal, now: number, progress: number) {
  drawProgress(ink, W, progress, '#3DDC97');
  const label = `${Math.min(now, goal.n)}/${goal.n}`;
  const font = ink.font;
  const tw = font ? (font.setSize(20), font.getTextWidth(label)) : 40;
  const x = W / 2 - (tw + 26) / 2;
  drawGoalIcon(ink, goal.k, x + 9, 56);
  ink.text(label, x + 24, 63, 20, '#FFFFFF', 'left');
}

/** Which goal of the whole game this is, as a row of dots in the corner: done ones filled. */
function drawStages(ink: Ink, W: number, stage: number, stages: number) {
  const gap = 13;
  const x0 = W - 18 - (stages - 1) * gap;
  ink.rrect(x0 - 12, 18, (stages - 1) * gap + 24, 24, 12, ink.fill(HUD_INK, 0.55));
  for (let i = 0; i < stages; i++) {
    const done = i < stage;
    const now = i === stage;
    ink.circle(x0 + i * gap, 30, now ? 6 : 4.5, ink.fill(done ? '#FFE45C' : now ? '#FFFFFF' : '#FFFFFF', done || now ? 1 : 0.35));
  }
}

/** Level name, then the goal sentence, in the first seconds. */
function drawIntro(ink: Ink, W: number, H: number, words: Words, goal: Goal, time: number) {
  drawTitle(ink, W, words.title, time, H * 0.42);
  if (time > 3.6) return;
  const text = (words.hints[`goal.${goal.k}`] ?? '').replace('{n}', String(goal.n));
  if (!text) return;
  const a = Math.max(0, Math.min(1, time * 3, (3.6 - time) * 2));
  const font = ink.font;
  const tw = font ? (font.setSize(24), font.getTextWidth(text)) : 200;
  const size = Math.min(24, (24 * (W - 60)) / tw);
  const bw = Math.min(W - 24, (tw * size) / 24 + 40);
  ink.rrect(W / 2 - bw / 2, H * 0.42 + 22, bw, 48, 24, ink.fill(HUD_INK, 0.7 * a));
  ink.text(text, W / 2, H * 0.42 + 46 + size * 0.36, size, '#FFE45C', 'center', a);
}

function drawHintFor(ink: Ink, W: number, words: Words, hint: { key: string; life: number } | null, y: number) {
  if (!hint) return;
  const text = words.hints[hint.key];
  if (text) drawHint(ink, W, text, hint.life, y);
}

// ---------------------------------------------------------------- builder

function drawSky(ink: Ink, theme: TycoonTheme, W: number, top: number, t: number) {
  ink.rect(0, 0, W, top, ink.linear(`ty-sky-${theme.sky.join()}`, 0, 0, 0, top, theme.sky));
  if (theme.night) {
    for (let i = 0; i < 30; i++) {
      const x = hash(i) * W;
      const y = hash(i + 50) * top * 0.9;
      ink.circle(x, y, 1 + hash(i + 9) * 1.5, ink.fill('#FFFFFF', 0.4 + 0.4 * Math.sin(t * 2 + i)));
    }
    ink.circle(W * 0.82, top * 0.45, 18, ink.fill('#FFF3C4'));
    ink.circle(W * 0.82 + 7, top * 0.4, 16, ink.fill(theme.sky[0]));
  } else {
    ink.circle(W * 0.84, top * 0.5, 30, ink.glow('#FFF3A8', 16, 0.8));
    ink.circle(W * 0.84, top * 0.5, 20, ink.fill('#FFE45C'));
    for (let i = 0; i < 3; i++) {
      const x = ((hash(i) * W + t * (8 + i * 4)) % (W + 120)) - 60;
      const y = 26 + i * 22;
      ink.oval(x, y, 30, 10, ink.fill('#FFFFFF', 0.85));
      ink.oval(x + 14, y - 6, 18, 9, ink.fill('#FFFFFF', 0.85));
    }
  }
}

export function drawBuilderWorld(ink: Ink, sim: BuilderSim, theme: TycoonTheme, W: number, H: number, hero: SkImage | null) {
  const g = sim.geo;
  const lv = sim.level;
  const t = sim.time;
  const skyH = g.y0 - 14;
  drawSky(ink, theme, W, skyH, t);
  ink.rect(0, skyH, W, H - skyH, ink.fill(theme.ground));
  // Fence along the top of the park.
  for (let x = 6; x < W; x += 18) ink.rrect(x, skyH - 16, 8, 22, 3, ink.fill(theme.night ? '#B9A3D9' : '#FFFFFF'));
  ink.rect(0, skyH - 8, W, 4, ink.fill(theme.night ? '#B9A3D9' : '#FFFFFF'));
  // Grass tufts / sand dots.
  for (let i = 0; i < 40; i++) {
    const x = hash(i * 3) * W;
    const y = skyH + 10 + hash(i * 3 + 1) * (H - skyH - 130);
    ink.oval(x, y, 4, 2, ink.fill(theme.groundDark, 0.5));
  }
  // The plots and the path up from the gate.
  const pw = lv.cols * g.T;
  const ph = lv.rows * g.T;
  ink.rrect(g.x0 - 8, g.y0 - 8, pw + 16, ph + 16, 18, ink.fill(theme.path));
  ink.rrect(g.gateX - 24, g.y0 + ph, 48, g.gateY - g.y0 - ph + 30, 8, ink.fill(theme.path));
  for (let i = 0; i < sim.grid.length; i++) {
    const col = i % lv.cols;
    const row = Math.floor(i / lv.cols);
    const x = g.x0 + col * g.T;
    const y = g.y0 + row * g.T;
    const empty = !sim.grid[i];
    ink.rrect(x + 4, y + 4, g.T - 8, g.T - 8, 12, ink.fill(theme.plot));
    if (empty && sim.selected !== null && sim.state === 'run') {
      const a = 0.35 + 0.25 * Math.sin(t * 4 + i * 0.7);
      ink.rrect(x + 4, y + 4, g.T - 8, g.T - 8, 12, ink.stroke('#FFFFFF', 3, a));
      ink.text('+', x + g.T / 2, y + g.T / 2 + 12, 34, '#FFFFFF', 'center', a);
    }
  }
  // Gate arch.
  const gx = g.gateX;
  const gy = g.gateY + 18;
  ink.rect(gx - 46, gy - 58, 10, 60, ink.fill(theme.accent));
  ink.rect(gx + 36, gy - 58, 10, 60, ink.fill(theme.accent));
  ink.rrect(gx - 56, gy - 72, 112, 22, 11, ink.fill(theme.accent));
  for (let i = 0; i < 5; i++) ink.circle(gx - 40 + i * 20, gy - 61, 3.5, ink.fill(Math.sin(t * 4 + i) > 0 ? '#FFF7B0' : '#FFFFFF'));

  sim.litter.forEach((l) => drawLitter(ink, l.x, l.y, l.kind, t));

  // Rows back to front, people in each row after its buildings.
  const people = [...sim.visitors].filter((v) => v.state !== 'ride').sort((a, b) => a.y - b.y);
  let pi = 0;
  const pk = Math.max(0.75, Math.min(1.3, g.T / 95));
  const drawPeopleUntil = (yMax: number) => {
    while (pi < people.length && people[pi].y <= yMax) {
      const v = people[pi++];
      const walking = v.state === 'walk' || v.state === 'leave';
      drawPerson(ink, v.x, v.y, pk, v.color, v.skin, v.hat, v.bob, walking);
      if (v.bubble) drawBubble(ink, v.x, v.y - 52 * pk, v.bubble.kind, v.bubble.life);
    }
  };
  for (let row = 0; row < lv.rows; row++) {
    for (let col = 0; col < lv.cols; col++) {
      const i = row * lv.cols + col;
      const b = sim.grid[i];
      if (!b) continue;
      const cx = g.x0 + (col + 0.5) * g.T;
      const by = g.y0 + (row + 0.86) * g.T;
      const s = g.T * 0.92 * (1 + b.pop * 0.12);
      drawItem(ink, b.def.id, cx, by, s, b.broken ? 0 : t, b.spin, theme.night);
      if (b.broken) drawBroken(ink, cx, by, g.T, t);
      else if (b.riding.length && b.def.role !== 'decor') {
        // Little faces show who is on it.
        for (let k = 0; k < b.riding.length; k++) ink.circle(cx - 12 + k * 8, by - g.T * 0.98, 3, ink.fill('#FFFFFF', 0.85));
      }
    }
    drawPeopleUntil(g.y0 + (row + 1) * g.T);
  }
  drawPeopleUntil(Infinity);

  // The manager: the child's creature.
  const h = sim.hero;
  const hop = Math.abs(Math.sin(h.hop)) * 8;
  drawShadow(ink, h.x, h.y, 22);
  drawCreature(ink, hero, { x: h.x, y: h.y - 26 - hop, w: Math.max(60, g.T * 0.72), flip: h.flip });

  drawFx(ink, sim.fx);
}

export function drawBuilderTray(ink: Ink, sim: BuilderSim, W: number, H: number, words: Words, theme: TycoonTheme) {
  const g = sim.geo;
  ink.rrect(4, g.trayY - 6, W - 8, H - g.trayY + 20, 22, ink.fill('#FFFFFF', 0.92));
  ink.rrect(4, g.trayY - 6, W - 8, H - g.trayY + 20, 22, ink.stroke(theme.accent, 3, 0.6));
  sim.items.forEach((it, i) => {
    const x = g.trayX0 + i * g.slot;
    const cx = x + g.slot / 2;
    const sel = sim.selected === i;
    const can = sim.coins >= it.cost;
    const top = g.trayY + (sel ? -6 : 2);
    ink.rrect(x + 3, top, g.slot - 6, 100, 14, ink.fill(sel ? shade(theme.accent, 0.75) : '#F3F0FF'));
    if (sel) ink.rrect(x + 3, top, g.slot - 6, 100, 14, ink.stroke(theme.accent, 3.5));
    // Too dear for now: drawn see-through.
    if (can) ink.c.save();
    else ink.c.saveLayer(ink.fill('#000000', 0.4));
    drawItem(ink, it.id, cx, top + 66, Math.min(54, g.slot * 0.6), sel ? sim.time : 0, sel ? sim.time * 0.5 : 0, false);
    ink.c.restore();
    drawCoin(ink, cx - 14, top + 84, 7);
    ink.text(String(it.cost), cx - 4, top + 91, 18, can ? HUD_INK : '#E0465A', 'left');
    const name = words.hints[`item.${it.id}`];
    if (name && sel) {
      const font = ink.font;
      const tw = font ? (font.setSize(18), font.getTextWidth(name)) : 80;
      const bx = Math.max(8, Math.min(W - tw - 28, cx - tw / 2 - 10));
      ink.rrect(bx, top - 34, tw + 20, 28, 14, ink.fill(HUD_INK, 0.8));
      ink.text(name, bx + 10, top - 14, 18, '#FFFFFF', 'left');
    }
  });
}

export function drawBuilder(ink: Ink, sim: BuilderSim, W: number, H: number, hero: SkImage | null, words: Words, game: 'park' | 'water') {
  const theme = THEMES[game][sim.world];
  drawBuilderWorld(ink, sim, theme, W, H, hero);
  drawBuilderTray(ink, sim, W, H, words, theme);
  if (theme.night) ink.rect(0, 0, W, sim.geo.trayY - 10, ink.fill('#1B1547', 0.12));
  drawOverlays(ink, sim.fx, W, H);
  drawCoins(ink, sim.coins, sim.broke);
  drawGoal(ink, W, sim.level.goal, sim.goalNow, sim.progress);
  drawStages(ink, W, sim.stage, sim.stages);
  drawIntro(ink, W, H, { ...words, title: `${words.title} ${sim.stage + 1}/${sim.stages}` }, sim.level.goal, sim.stageTime);
  drawHintFor(ink, W, words, sim.hint, sim.geo.y0 - 6);
}

// ---------------------------------------------------------------- restaurant

export function drawDinerWorld(ink: Ink, sim: DinerSim, theme: TycoonTheme, W: number, H: number, hero: SkImage | null) {
  const t = sim.time;
  // Wall, window and the counter.
  ink.rect(0, 0, W, 270, ink.linear(`ty-wall-${theme.sky.join()}`, 0, 0, 0, 270, theme.sky));
  for (let x = 0; x < W; x += 28) ink.rect(x, 0, 14, 270, ink.fill('#FFFFFF', 0.18));
  ink.rrect(W * 0.08, 80, 80, 50, 8, ink.fill('#FFFFFF'));
  ink.rrect(W * 0.08 + 4, 84, 72, 42, 6, ink.fill('#9FE0F5'));
  ink.rect(W * 0.08 + 38, 84, 4, 42, ink.fill('#FFFFFF'));
  // Floor tiles.
  const sz = 44;
  for (let y = 270; y < H; y += sz)
    for (let x = 0; x < W; x += sz) ink.rect(x, y, sz, sz, ink.fill(((x / sz + y / sz) | 0) % 2 ? theme.ground : theme.groundDark));
  ink.rect(0, 252, W, 22, ink.fill(shade(theme.plot, -0.25)));
  ink.rect(0, 246, W, 10, ink.fill(theme.plot));

  // Stations.
  const sw = sim.stationW;
  for (const st of sim.stations) {
    const x = st.x - sw / 2 + 5;
    const bw = sw - 10;
    const top = 140 - st.pop * 6;
    ink.rrect(x, top, bw, 106 + st.pop * 6, 12, ink.fill('#FFFFFF'));
    ink.rrect(x, top, bw, 106 + st.pop * 6, 12, ink.stroke(DISHES[st.dish].color, 4));
    ink.rrect(x + 8, top + 10, bw - 16, 50, 10, ink.fill(rgba(DISHES[st.dish].color, 0.25)));
    drawDish(ink, st.dish, st.x, top + 36, Math.min(20, bw * 0.24));
    if (st.cook >= 0) {
      const k = st.cook / DISHES[st.dish].cook;
      ink.rrect(x + 8, top + 72, bw - 16, 12, 6, ink.fill('#E8E3F5'));
      ink.rrect(x + 8, top + 72, Math.max(12, (bw - 16) * k), 12, 6, ink.fill('#3DDC97'));
      for (let i = 0; i < 3; i++) {
        const p = (t * 1.3 + i / 3) % 1;
        ink.circle(st.x - 10 + i * 10, top - 4 - p * 26, 5 + p * 6, ink.fill('#FFFFFF', 0.6 * (1 - p)));
      }
    } else if (st.price === null && st.ready < 2) {
      // A little "tap me" pulse while the station is idle.
      const a = 0.5 + 0.5 * Math.sin(t * 5);
      ink.text('+', st.x, top + 92, 26, '#3DDC97', 'center', a);
    }
    for (let k = 0; k < st.ready; k++) {
      const dx = st.ready === 1 ? 0 : k === 0 ? -bw * 0.22 : bw * 0.22;
      ink.circle(st.x + dx, 252, 16, ink.glow('#FFE45C', 8, 0.6 + 0.3 * Math.sin(t * 6)));
      ink.oval(st.x + dx, 258, 16, 5, ink.fill('#FFFFFF'));
      drawDish(ink, st.dish, st.x + dx, 246, 12);
    }
    if (st.price !== null) {
      ink.rrect(x, top, bw, 106, 12, ink.fill('#2B1D52', 0.55));
      ink.rrect(st.x - 12, top + 26, 24, 20, 5, ink.fill('#FFC93C'));
      ink.circle(st.x, top + 26, 8, ink.stroke('#FFC93C', 4));
      drawCoin(ink, st.x - 16, top + 76, 9);
      ink.text(String(st.price), st.x - 4, top + 84, 22, sim.coins >= st.price ? '#FFFFFF' : '#FF8A8A', 'left');
    }
  }

  // Tables, with their guests behind them.
  const next = sim.nextTable;
  sim.tables.forEach((tb, i) => {
    if (!tb.open) {
      if (i !== next) return;
      const a = 0.55 + 0.25 * Math.sin(t * 3);
      ink.oval(tb.x, tb.y, 44, 20, ink.stroke('#FFFFFF', 3, a));
      ink.text('+', tb.x, tb.y + 10, 30, '#FFFFFF', 'center', a);
      drawCoin(ink, tb.x - 16, tb.y + 40, 9);
      ink.text(String(sim.level.tableCost), tb.x - 4, tb.y + 48, 20, sim.coins >= sim.level.tableCost ? '#FFFFFF' : '#FF8A8A', 'left');
      return;
    }
    const s = 1 + tb.pop * 0.1;
    const guest = sim.guests.find((g) => g.id === tb.guest && (g.state === 'think' || g.state === 'order' || g.state === 'eat'));
    // Chairs.
    ink.rrect(tb.x - 58, tb.y - 30, 24, 40, 6, ink.fill('#C98A4B'));
    ink.rrect(tb.x + 34, tb.y - 30, 24, 40, 6, ink.fill('#C98A4B'));
    if (guest) drawPerson(ink, guest.x, guest.y + 22, 1.15, guest.color, guest.skin, guest.hat, guest.bob, false);
    ink.rect(tb.x - 4, tb.y, 8, 30, ink.fill('#8B5A2B'));
    ink.oval(tb.x, tb.y + 30, 22, 6, ink.fill('#000000', 0.15));
    ink.oval(tb.x, tb.y, 44 * s, 20 * s, ink.fill('#FFFFFF'));
    ink.oval(tb.x, tb.y + 4, 44 * s, 16 * s, ink.fill(rgba(theme.accent, 0.25)));
    if (tb.dirty) {
      ink.oval(tb.x - 12, tb.y - 2, 12, 5, ink.fill('#D9D4E8'));
      ink.oval(tb.x + 12, tb.y + 2, 12, 5, ink.fill('#D9D4E8'));
      for (let k = 0; k < 4; k++) ink.circle(tb.x - 16 + k * 10, tb.y + (k % 2) * 3, 1.8, ink.fill('#A0703F'));
      const a = 0.5 + 0.5 * Math.sin(t * 6 + i);
      ink.star(tb.x + 30, tb.y - 22, 7, ink.fill('#FFFFFF', a), 4, 0.35);
    }
    if (!guest) return;
    if (guest.state === 'eat') {
      guest.order.forEach((dish, k) => drawDish(ink, dish, tb.x - 8 + k * 18, tb.y - 6, 9));
      if (Math.sin(guest.t * 12) > 0) drawBubble(ink, guest.x, guest.y - 52, 'heart', 0.5);
      return;
    }
    if (guest.state !== 'order') return;
    // The order bubble and a patience bar.
    const n = guest.order.length;
    const bw = 18 + n * 34;
    const bx = guest.x - bw / 2 + 10;
    const by = guest.y - 96;
    ink.rrect(bx, by, bw, 46, 14, ink.fill('#FFFFFF'));
    ink.poly([guest.x + 2, by + 44, guest.x + 14, by + 44, guest.x + 4, by + 56], ink.fill('#FFFFFF'));
    guest.order.forEach((dish, k) => {
      const dx = bx + 26 + k * 34;
      drawDish(ink, dish, dx, by + 22, 13, guest.served[k] ? 0.3 : 1);
      if (guest.served[k]) ink.c.drawLine(dx - 8, by + 24, dx + 8, by + 14, ink.stroke('#3DDC97', 4));
    });
    const k = Math.max(0, guest.patience / sim.level.patience);
    ink.rrect(bx + 6, by + 38, bw - 12, 5, 2.5, ink.fill('#E8E3F5'));
    ink.rrect(bx + 6, by + 38, (bw - 12) * k, 5, 2.5, ink.fill(k > 0.5 ? '#3DDC97' : k > 0.25 ? '#FFC93C' : '#FF5A6E'));
  });

  // Door and the line.
  ink.rect(W - 74, 600, 70, 120, ink.fill(shade(theme.plot, -0.2)));
  ink.rect(W - 68, 606, 58, 120, ink.fill('#9FE0F5', 0.5));
  for (const g of sim.guests) {
    if (g.state !== 'line' && g.state !== 'walk' && g.state !== 'leave') continue;
    drawPerson(ink, g.x, g.y + 30, 1.15, g.color, g.skin, g.hat, g.bob, g.state !== 'line', g.angry);
    if (g.state === 'line') {
      const k = Math.max(0, g.patience / sim.level.patience);
      ink.rrect(g.x - 16, g.y - 34, 32, 5, 2.5, ink.fill('#FFFFFF', 0.8));
      ink.rrect(g.x - 16, g.y - 34, 32 * k, 5, 2.5, ink.fill(k > 0.5 ? '#3DDC97' : k > 0.25 ? '#FFC93C' : '#FF5A6E'));
    }
    if (g.angry) drawBubble(ink, g.x, g.y - 30, 'sad', 0.5);
  }

  // The chef.
  const h = sim.hero;
  const hop = Math.abs(Math.sin(h.hop)) * 8;
  drawShadow(ink, h.x, h.y + 26, 24);
  drawCreature(ink, hero, { x: h.x, y: h.y - hop, w: 92, flip: h.flip });
  // Chef's hat.
  ink.rect(h.x - 13, h.y - hop - 46, 26, 12, ink.fill('#FFFFFF'));
  ink.circle(h.x - 9, h.y - hop - 52, 9, ink.fill('#FFFFFF'));
  ink.circle(h.x + 9, h.y - hop - 52, 9, ink.fill('#FFFFFF'));
  ink.circle(h.x, h.y - hop - 58, 10, ink.fill('#FFFFFF'));
  if (h.carry) {
    ink.oval(h.x + 30, h.y - hop - 10, 16, 5, ink.fill('#FFFFFF'));
    drawDish(ink, h.carry, h.x + 30, h.y - hop - 20, 12);
  }
  drawFx(ink, sim.fx);
}

export function drawDiner(ink: Ink, sim: DinerSim, W: number, H: number, hero: SkImage | null, words: Words) {
  const theme = THEMES.diner[sim.world];
  drawDinerWorld(ink, sim, theme, W, H, hero);
  drawOverlays(ink, sim.fx, W, H);
  drawCoins(ink, sim.coins, sim.broke);
  drawGoal(ink, W, sim.level.goal, sim.goalNow, sim.progress);
  drawStages(ink, W, sim.stage, sim.stages);
  drawIntro(ink, W, H, { ...words, title: `${words.title} ${sim.stage + 1}/${sim.stages}` }, sim.level.goal, sim.stageTime);
  drawHintFor(ink, W, words, sim.hint, 274);
}

export const themeOf = (id: TycoonId, world: number) => THEMES[id][world];
