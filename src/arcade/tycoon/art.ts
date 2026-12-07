import { shade, type Ink } from '../skia/ink';
import type { DishId, ItemId } from './config';

/**
 * Drawings for the tycoon games: buildings, people, dishes and bubbles. Every building is drawn in a 100-unit
 * box standing on (0, 0), about 92 wide and up to 115 tall, then scaled to the plot size.
 */

const TAU = Math.PI * 2;

export function drawItem(ink: Ink, id: ItemId, cx: number, by: number, size: number, t: number, spin: number, night = false) {
  const { c } = ink;
  c.save();
  c.translate(cx, by);
  c.scale(size / 100, size / 100);
  ink.oval(0, -2, 44, 10, ink.glow('#000000', 4, 0.18));
  ITEM_ART[id](ink, t, spin, night);
  c.restore();
}

/** A wrench bubble over a broken ride, and grey smoke. */
export function drawBroken(ink: Ink, cx: number, by: number, size: number, t: number) {
  const k = size / 100;
  const y = by - 118 * k + Math.sin(t * 6) * 4;
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.7 + i / 3) % 1;
    ink.circle(cx - 16 * k + i * 14 * k, by - 60 * k - p * 40 * k, (8 + p * 10) * k, ink.fill('#8A8A9A', 0.5 * (1 - p)));
  }
  ink.circle(cx, y, 22 * Math.max(0.8, k), ink.glow('#FF9F43', 10, 0.6 + 0.3 * Math.sin(t * 8)));
  ink.circle(cx, y, 19 * Math.max(0.8, k), ink.fill('#FFFFFF'));
  ink.circle(cx, y, 19 * Math.max(0.8, k), ink.stroke('#FF9F43', 3));
  const s = Math.max(0.8, k);
  ink.c.save();
  ink.c.translate(cx, y);
  ink.c.rotate(-45, 0, 0);
  ink.rrect(-3 * s, -9 * s, 6 * s, 20 * s, 3 * s, ink.fill('#6B7280'));
  ink.circle(0, -11 * s, 7 * s, ink.fill('#6B7280'));
  ink.rect(-2.5 * s, -19 * s, 5 * s, 8 * s, ink.fill('#FFFFFF'));
  ink.c.restore();
}

type Art = (ink: Ink, t: number, spin: number, night: boolean) => void;

const lights = (ink: Ink, pts: [number, number][], t: number, night: boolean) => {
  if (!night) return;
  pts.forEach(([x, y], i) => {
    const on = Math.sin(t * 5 + i) > -0.2;
    ink.circle(x, y, 5, ink.glow('#FFE45C', 6, on ? 0.7 : 0.15));
    ink.circle(x, y, 2.2, ink.fill(on ? '#FFF7B0' : '#B9A66A'));
  });
};

const ITEM_ART: Record<ItemId, Art> = {
  carousel(ink, t, spin, night) {
    const a = t * 0.4 + spin * 2.5;
    ink.oval(0, -10, 46, 13, ink.fill('#8E5BD9'));
    ink.oval(0, -14, 44, 12, ink.fill('#C59BFF'));
    // Horses on poles going round (back ones first).
    const horses = [0, 1, 2, 3, 4, 5].map((i) => {
      const ang = a + (i * TAU) / 6;
      return { x: Math.sin(ang) * 36, z: Math.cos(ang), i, bob: Math.sin(ang * 2 + spin * 6) * 5 };
    });
    horses.sort((p, q) => p.z - q.z);
    const pole = ink.stroke('#F4D35E', 3);
    for (const h of horses) {
      const y = -16 + h.z * 4;
      ink.c.drawLine(h.x, y, h.x, -62, pole);
      const col = ['#FF6B6B', '#4CC9F0', '#FFFFFF', '#3DDC97', '#FF8FC7', '#FFC93C'][h.i];
      ink.oval(h.x, y - 22 + h.bob, 10, 6, ink.fill(shade(col, h.z < 0 ? -0.25 : 0)));
      ink.circle(h.x + 8, y - 28 + h.bob, 4.5, ink.fill(shade(col, h.z < 0 ? -0.25 : 0)));
    }
    ink.rect(-3, -64, 6, 50, ink.fill('#F4D35E'));
    // Striped tent roof.
    const cols = ['#FF5A7A', '#FFFFFF'];
    for (let i = 0; i < 8; i++) {
      const x0 = -50 + i * 12.5;
      ink.poly([0, -100, x0, -62, x0 + 12.5, -62], ink.fill(cols[i % 2]));
    }
    for (let i = 0; i < 8; i++) ink.circle(-44 + i * 12.6, -62, 6.5, ink.fill(cols[(i + 1) % 2]));
    ink.c.drawLine(0, -100, 0, -114, ink.stroke('#7A5230', 2));
    ink.poly([0, -114, 14, -110, 0, -106], ink.fill('#FFC93C'));
    lights(ink, [[-44, -62], [-22, -62], [0, -62], [22, -62], [44, -62]], t, night);
  },
  bumper(ink, t, spin) {
    ink.rrect(-46, -40, 92, 38, 12, ink.fill('#3B4CCA'));
    ink.rrect(-42, -37, 84, 31, 10, ink.fill('#6C7BFF'));
    ink.rrect(-42, -37, 84, 31, 10, ink.stroke('#FFC93C', 3));
    const a = t * 0.8 + spin * 2;
    const cars = ['#FF5A5A', '#3DDC97', '#FFC93C'];
    cars.forEach((col, i) => {
      const ang = a * (i % 2 ? -1 : 1) + i * 2.1;
      const x = Math.cos(ang) * 26;
      const y = -21 + Math.sin(ang) * 8;
      ink.rrect(x - 11, y - 7, 22, 13, 6, ink.fill(col));
      ink.rrect(x - 11, y + 2, 22, 4, 2, ink.fill('#222222', 0.5));
      ink.circle(x, y - 8, 4, ink.fill('#FFD9B8'));
      ink.c.drawLine(x + 6, y - 6, x + 6, y - 30, ink.stroke('#555555', 1.5));
      if (Math.sin(t * 9 + i * 3) > 0.7) ink.circle(x + 6, y - 31, 3, ink.glow('#7FDBFF', 4, 0.9));
    });
    ink.rect(-46, -66, 4, 28, ink.fill('#FFC93C'));
    ink.rect(42, -66, 4, 28, ink.fill('#FFC93C'));
    ink.rrect(-48, -74, 96, 12, 6, ink.fill('#FF5A7A'));
    for (let i = 0; i < 6; i++) ink.circle(-40 + i * 16, -68, 2.5, ink.fill(Math.sin(t * 6 + i) > 0 ? '#FFF7B0' : '#FFFFFF'));
  },
  wheel(ink, t, spin, night) {
    const cy = -62;
    const r = 44;
    const legs = ink.stroke('#5B4FCF', 6);
    ink.c.drawLine(-28, 0, 0, cy, legs);
    ink.c.drawLine(28, 0, 0, cy, legs);
    const a = t * 0.25 + spin * 0.8;
    ink.circle(0, cy, r, ink.stroke('#FF8FC7', 4));
    ink.circle(0, cy, r * 0.55, ink.stroke('#FFC1E0', 2));
    const spoke = ink.stroke('#FFFFFF', 2);
    for (let i = 0; i < 8; i++) {
      const ang = a + (i * TAU) / 8;
      ink.c.drawLine(0, cy, Math.cos(ang) * r, cy + Math.sin(ang) * r, spoke);
    }
    const cols = ['#FF6B6B', '#FFC93C', '#3DDC97', '#4CC9F0', '#7B5CFF', '#FF9F43', '#FF8FC7', '#2E86DE'];
    for (let i = 0; i < 8; i++) {
      const ang = a + (i * TAU) / 8;
      const x = Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      ink.c.drawLine(x, y, x, y + 6, ink.stroke('#555555', 1.5));
      ink.rrect(x - 8, y + 5, 16, 11, 4, ink.fill(cols[i]));
      ink.rect(x - 5, y + 7, 10, 3, ink.fill('#FFFFFF', 0.7));
    }
    ink.circle(0, cy, 7, ink.fill('#FFC93C'));
    if (night) for (let i = 0; i < 16; i++) {
      const ang = a + (i * TAU) / 16;
      ink.circle(Math.cos(ang) * r, cy + Math.sin(ang) * r, 3, ink.glow(i % 2 ? '#FF8FC7' : '#FFE45C', 4, 0.8));
    }
  },
  coaster(ink, t, spin, night) {
    const track = (x: number) => -34 - 34 * Math.sin(((x + 48) / 96) * Math.PI * 1.6) * (x < 20 ? 1 : 0.6) - (x < -20 ? 10 : 0);
    const sup = ink.stroke('#B0B4C8', 3);
    for (let x = -44; x <= 44; x += 11) ink.c.drawLine(x, 0, x, track(x), sup);
    const p = ink.path();
    for (let x = -48; x <= 48; x += 3) {
      if (x === -48) p.moveTo(x, track(x));
      else p.lineTo(x, track(x));
    }
    ink.draw(p, ink.stroke('#FF4D6D', 6));
    const p2 = ink.path();
    for (let x = -48; x <= 48; x += 3) {
      if (x === -48) p2.moveTo(x, track(x) + 5);
      else p2.lineTo(x, track(x) + 5);
    }
    ink.draw(p2, ink.stroke('#C02945', 2.5));
    const ph = t * 0.6 + spin * 1.6;
    for (let k = 0; k < 3; k++) {
      const x = Math.sin(ph - k * 0.22) * 40;
      const y = track(x);
      const slope = (track(x + 1) - track(x - 1)) / 2;
      ink.c.save();
      ink.c.translate(x, y - 7);
      ink.c.rotate((Math.atan(slope) * 180) / Math.PI, 0, 0);
      ink.rrect(-8, -6, 16, 10, 4, ink.fill(['#FFC93C', '#4CC9F0', '#3DDC97'][k]));
      ink.circle(0, -8, 3.5, ink.fill('#FFD9B8'));
      ink.c.restore();
    }
    lights(ink, [[-44, track(-44)], [-22, track(-22)], [0, track(0)], [22, track(22)], [44, track(44)]], t, night);
  },
  candy(ink, t) {
    ink.rrect(-30, -36, 60, 36, 6, ink.fill('#FFF2F8'));
    ink.rrect(-30, -36, 60, 10, 4, ink.fill('#FF8FC7'));
    ink.rect(-30, -66, 4, 32, ink.fill('#D96AA5'));
    ink.rect(26, -66, 4, 32, ink.fill('#D96AA5'));
    for (let i = 0; i < 6; i++) ink.rect(-36 + i * 12, -72, 12, 14, ink.fill(i % 2 ? '#FFFFFF' : '#FF5A9E'));
    for (let i = 0; i < 6; i++) ink.circle(-30 + i * 12, -58, 6, ink.fill(i % 2 ? '#FFFFFF' : '#FF5A9E'));
    const b = Math.sin(t * 2) * 2;
    ink.c.drawLine(0, -76, 0, -92 + b, ink.stroke('#C9A27A', 2));
    ink.circle(-6, -98 + b, 9, ink.fill('#FFB3DA'));
    ink.circle(6, -98 + b, 9, ink.fill('#FFB3DA'));
    ink.circle(0, -106 + b, 10, ink.fill('#FFC9E5'));
  },
  tree(ink, t) {
    ink.rect(-5, -34, 10, 34, ink.fill('#8B5A2B'));
    const sway = Math.sin(t * 1.3) * 2;
    ink.circle(-14 + sway, -44, 20, ink.fill('#3E9E43'));
    ink.circle(14 + sway, -46, 20, ink.fill('#3E9E43'));
    ink.circle(sway, -66, 24, ink.fill('#5CC25A'));
    ink.circle(-8 + sway, -72, 8, ink.fill('#8BE08A', 0.7));
    ink.circle(10 + sway, -52, 4, ink.fill('#FF5A5A'));
    ink.circle(-16 + sway, -40, 4, ink.fill('#FF5A5A'));
  },
  fountain(ink, t) {
    ink.oval(0, -12, 42, 14, ink.fill('#B8C4D6'));
    ink.oval(0, -15, 36, 10, ink.fill('#4CC9F0'));
    ink.rect(-5, -46, 10, 32, ink.fill('#B8C4D6'));
    ink.oval(0, -46, 16, 5, ink.fill('#B8C4D6'));
    const w = ink.stroke('#BFF4FF', 3, 0.9);
    for (const side of [-1, 1]) {
      const p = ink.path();
      p.moveTo(0, -50);
      p.quadTo(side * 22, -80 - Math.sin(t * 4) * 3, side * 30, -16);
      ink.draw(p, w);
    }
    for (let i = 0; i < 5; i++) {
      const ph = (t * 1.5 + i / 5) % 1;
      ink.circle((i - 2) * 8, -54 - ph * 26, 2.5, ink.fill('#E0FAFF', 1 - ph));
    }
  },
  balloon(ink, t) {
    ink.rrect(-22, -26, 44, 22, 6, ink.fill('#FFC93C'));
    ink.circle(-14, -2, 6, ink.fill('#555555'));
    ink.circle(14, -2, 6, ink.fill('#555555'));
    const cols = ['#FF5A5A', '#4CC9F0', '#3DDC97', '#FF8FC7', '#7B5CFF'];
    cols.forEach((col, i) => {
      const x = -20 + i * 10 + Math.sin(t * 2 + i) * 3;
      const y = -76 - (i % 2) * 14;
      ink.c.drawLine(0, -26, x, y + 12, ink.stroke('#666666', 1));
      ink.oval(x, y, 9, 12, ink.fill(col));
      ink.oval(x - 3, y - 4, 2.5, 4, ink.fill('#FFFFFF', 0.6));
    });
  },
  slide(ink, t, spin) {
    ink.oval(30, -10, 22, 8, ink.fill('#2EB8E6'));
    const rail = ink.stroke('#8B95A8', 3);
    ink.c.drawLine(-38, 0, -38, -88, rail);
    ink.c.drawLine(-20, 0, -20, -88, rail);
    for (let y = -10; y > -88; y -= 12) ink.c.drawLine(-38, y, -20, y, ink.stroke('#8B95A8', 2));
    ink.rect(-42, -92, 26, 6, ink.fill('#FF7B54'));
    const p = ink.path();
    p.moveTo(-18, -88);
    p.cubicTo(20, -84, -8, -30, 30, -14);
    ink.draw(p, ink.stroke('#FFC93C', 12));
    ink.draw((() => { const q = ink.path(); q.moveTo(-18, -88); q.cubicTo(20, -84, -8, -30, 30, -14); return q; })(), ink.stroke('#5CD6FF', 4, 0.8));
    if (spin > 0) {
      const k = (spin * 0.8) % 1;
      const x = -18 + k * 48;
      const y = -88 + k * 74;
      ink.circle(x, y - 6, 5, ink.fill('#FFD9B8'));
    }
    for (let i = 0; i < 3; i++) ink.circle(30 + (i - 1) * 10, -16 - Math.abs(Math.sin(t * 5 + i)) * 8, 2.5, ink.fill('#E0FAFF'));
  },
  splash(ink, t) {
    ink.oval(0, -12, 44, 15, ink.fill('#7FDBFF'));
    ink.oval(0, -12, 44, 15, ink.stroke('#FFFFFF', 3));
    ink.rect(-4, -50, 8, 38, ink.fill('#FFFFFF'));
    const p = ink.path();
    p.moveTo(-26, -48);
    p.quadTo(0, -82, 26, -48);
    p.close();
    ink.draw(p, ink.fill('#FF5A5A'));
    for (const x of [-12, 4, 14]) ink.circle(x, -58, 3.5, ink.fill('#FFFFFF'));
    for (let i = 0; i < 6; i++) {
      const ph = (t * 1.2 + i / 6) % 1;
      const x = (i % 2 ? 1 : -1) * (24 + ph * 10);
      ink.circle(x, -46 + ph * 32, 2.4, ink.fill('#BFF4FF', 1 - ph * 0.5));
    }
  },
  wave(ink, t, spin) {
    ink.rrect(-48, -46, 96, 44, 10, ink.fill('#FFFFFF'));
    ink.rrect(-44, -42, 88, 36, 8, ink.fill('#2EB8E6'));
    const w = ink.stroke('#BFF4FF', 2.5, 0.9);
    for (let row = 0; row < 3; row++) {
      const p = ink.path();
      const y = -34 + row * 10;
      for (let x = -40; x <= 40; x += 4) {
        const yy = y + Math.sin(x * 0.15 + t * 3 + row + spin) * 2.5;
        if (x === -40) p.moveTo(x, yy);
        else p.lineTo(x, yy);
      }
      ink.draw(p, w);
    }
    const fx = Math.sin(t * 0.7) * 20;
    ink.circle(fx, -22, 7, ink.stroke('#FF5A7A', 4));
  },
  river(ink, t, spin) {
    ink.oval(0, -22, 48, 22, ink.fill('#FFFFFF'));
    ink.oval(0, -22, 45, 19, ink.fill('#2EB8E6'));
    ink.oval(0, -22, 24, 9, ink.fill('#FFFFFF'));
    ink.oval(0, -22, 21, 7, ink.fill('#7BD66E'));
    for (let i = 0; i < 4; i++) {
      const a = t * 0.5 + spin + (i * TAU) / 4;
      const x = Math.cos(a) * 34;
      const y = -22 + Math.sin(a) * 13;
      ink.circle(x, y, 7, ink.stroke(['#FF5A7A', '#FFC93C', '#3DDC97', '#7B5CFF'][i], 4.5));
    }
    ink.c.drawLine(4, -24, 6, -50, ink.stroke('#8B5A2B', 3));
    for (const dx of [-12, 0, 12]) ink.oval(6 + dx * 0.8, -50, 9, 3.5, ink.fill('#3E9E43'));
  },
  spiral(ink, t, spin) {
    ink.oval(30, -10, 24, 9, ink.fill('#2EB8E6'));
    ink.rect(-36, -116, 16, 116, ink.fill('#B0B4C8'));
    ink.rect(-42, -120, 28, 8, ink.fill('#7B5CFF'));
    const pts: [number, number][] = [[-20, -114], [36, -98], [-34, -74], [34, -52], [-20, -32], [30, -14]];
    const p = ink.path();
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      p.quadTo(x1 + (x1 > x0 ? 10 : -10), (y0 + y1) / 2 - 6, x1, y1);
    }
    ink.draw(p, ink.stroke('#FF5A9E', 12));
    const q = ink.path();
    q.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      q.quadTo(x1 + (x1 > x0 ? 10 : -10), (y0 + y1) / 2 - 6, x1, y1);
    }
    ink.draw(q, ink.stroke('#FFC1E0', 4, 0.9));
    if (spin > 0) {
      const k = (spin * 0.7) % 1;
      const seg = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1)));
      const f = k * (pts.length - 1) - seg;
      const x = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * f;
      const y = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * f;
      ink.circle(x, y - 6, 5, ink.fill('#FFD9B8'));
    }
    for (let i = 0; i < 3; i++) ink.circle(30 + (i - 1) * 10, -16 - Math.abs(Math.sin(t * 5 + i)) * 8, 2.5, ink.fill('#E0FAFF'));
  },
  icecream(ink, t) {
    ink.rrect(-30, -36, 60, 36, 6, ink.fill('#E8FAFF'));
    ink.rrect(-30, -36, 60, 10, 4, ink.fill('#4CC9F0'));
    ink.rect(-30, -66, 4, 32, ink.fill('#2E86DE'));
    ink.rect(26, -66, 4, 32, ink.fill('#2E86DE'));
    for (let i = 0; i < 6; i++) ink.rect(-36 + i * 12, -72, 12, 14, ink.fill(i % 2 ? '#FFFFFF' : '#2EB8E6'));
    const b = Math.sin(t * 2) * 2;
    ink.poly([-9, -84 + b, 9, -84 + b, 0, -64 + b], ink.fill('#E3A857'));
    ink.circle(-5, -90 + b, 8, ink.fill('#FF8FC7'));
    ink.circle(5, -90 + b, 8, ink.fill('#9BF0C5'));
    ink.circle(0, -99 + b, 8, ink.fill('#FFF2C7'));
    ink.circle(2, -108 + b, 3.5, ink.fill('#FF4D6D'));
  },
  sunbed(ink, t) {
    ink.c.drawLine(-30, -6, 10, -6, ink.stroke('#FFFFFF', 4));
    ink.rrect(-32, -14, 44, 8, 3, ink.fill('#FF7B54'));
    ink.poly([12, -14, 22, -32, 28, -28, 18, -10], ink.fill('#FF7B54'));
    ink.c.drawLine(24, 0, 24, -70, ink.stroke('#8B5A2B', 3));
    const sway = Math.sin(t) * 1.5;
    for (let i = 0; i < 6; i++) {
      const a0 = Math.PI + (i * Math.PI) / 6;
      const a1 = Math.PI + ((i + 1) * Math.PI) / 6;
      ink.poly([24 + sway, -86, 24 + Math.cos(a0) * 40, -70 + Math.sin(a0) * 6, 24 + Math.cos(a1) * 40, -70 + Math.sin(a1) * 6], ink.fill(i % 2 ? '#FFFFFF' : '#FFC93C'));
    }
  },
  palm(ink, t) {
    const sway = Math.sin(t * 1.2) * 3;
    const p = ink.path();
    p.moveTo(-4, 0);
    p.quadTo(-10, -40, 4 + sway, -80);
    ink.draw(p, ink.stroke('#A0703F', 8));
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI + (i * Math.PI) / 4;
      const q = ink.path();
      q.moveTo(4 + sway, -82);
      q.quadTo(4 + sway + Math.cos(a) * 26, -96 + Math.sin(a) * 6, 4 + sway + Math.cos(a) * 42, -74 + Math.sin(a) * 18);
      ink.draw(q, ink.stroke('#3E9E43', 7));
    }
    ink.circle(0 + sway, -78, 4, ink.fill('#7A4A20'));
    ink.circle(8 + sway, -77, 4, ink.fill('#7A4A20'));
  },
  shower(ink, t) {
    ink.rrect(-22, -6, 44, 8, 4, ink.fill('#BFD7EA'));
    ink.rect(-3, -84, 6, 80, ink.fill('#9AA5B8'));
    ink.rect(-3, -86, 26, 6, ink.fill('#9AA5B8'));
    ink.oval(22, -80, 10, 4, ink.fill('#C8D2E0'));
    for (let i = 0; i < 6; i++) {
      const ph = (t * 2 + i / 6) % 1;
      ink.circle(16 + (i % 3) * 6, -76 + ph * 68, 2, ink.fill('#7FDBFF', 1 - ph * 0.6));
    }
  },
};

// ---------------------------------------------------------------- people

/** A small visitor, feet at (x, y). */
export function drawPerson(ink: Ink, x: number, y: number, k: number, color: string, skin: string, hat: number, bob: number, walking: boolean, angry = false) {
  const { c } = ink;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  ink.oval(0, 0, 10, 3, ink.fill('#000000', 0.18));
  const step = walking ? Math.sin(bob) * 4 : 0;
  const legs = ink.stroke('#3B3B58', 3.5);
  c.drawLine(-3, -10, -3 - step * 0.5, 0, legs);
  c.drawLine(3, -10, 3 + step * 0.5, 0, legs);
  const lift = walking ? Math.abs(Math.sin(bob)) * 1.5 : 0;
  ink.rrect(-8, -26 - lift, 16, 17, 6, ink.fill(color));
  ink.circle(0, -33 - lift, 8.5, ink.fill(skin));
  ink.circle(-3, -34 - lift, 1.4, ink.fill('#2B1D52'));
  ink.circle(3, -34 - lift, 1.4, ink.fill('#2B1D52'));
  if (angry) {
    c.drawLine(-5, -38 - lift, -1, -36.5 - lift, ink.stroke('#2B1D52', 1.4));
    c.drawLine(5, -38 - lift, 1, -36.5 - lift, ink.stroke('#2B1D52', 1.4));
  } else ink.oval(0, -30 - lift, 2.4, 1.3, ink.fill('#D9566B'));
  switch (hat) {
    case 1: {
      const p = ink.path();
      p.addArc({ x: -8.5, y: -42.5 - lift, width: 17, height: 14 }, 180, 180);
      p.close();
      ink.draw(p, ink.fill(shade(color, -0.3)));
      ink.rect(0, -36.5 - lift, 11, 2.5, ink.fill(shade(color, -0.3)));
      break;
    }
    case 2:
      ink.poly([4, -41 - lift, 11, -44 - lift, 11, -38 - lift], ink.fill('#FF5A9E'));
      ink.poly([4, -41 - lift, -3, -44 - lift, -3, -38 - lift], ink.fill('#FF5A9E'));
      break;
    case 3:
      ink.oval(0, -40 - lift, 13, 3, ink.fill('#F4D35E'));
      ink.oval(0, -43 - lift, 7, 4, ink.fill('#F4D35E'));
      break;
  }
  c.restore();
}

/** A thought bubble with a heart, a frown, a coin or a crumpled paper. */
export function drawBubble(ink: Ink, x: number, y: number, kind: 'heart' | 'sad' | 'coin' | 'trash', life: number) {
  const pop = life < 0.15 ? life / 0.15 : 1;
  const a = Math.min(1, (1.4 - life) * 3);
  const yy = y - life * 12;
  ink.circle(x, yy, 13 * pop, ink.fill('#FFFFFF', 0.95 * a));
  if (kind === 'heart') ink.heart(x, yy, 7 * pop, ink.fill('#FF5A7A', a));
  else if (kind === 'coin') drawCoin(ink, x, yy, 7 * pop, a);
  else if (kind === 'trash') {
    ink.poly([x - 6, yy - 5, x + 5, yy - 6, x + 6, yy + 4, x - 5, yy + 6], ink.fill('#9AA5B8', a));
    ink.c.drawLine(x - 8, yy + 8, x + 8, yy - 8, ink.stroke('#FF4D6D', 2.5, a));
  } else {
    ink.circle(x - 3.5, yy - 2, 1.6, ink.fill('#2B1D52', a));
    ink.circle(x + 3.5, yy - 2, 1.6, ink.fill('#2B1D52', a));
    const p = ink.path();
    p.moveTo(x - 5, yy + 6);
    p.quadTo(x, yy + 1, x + 5, yy + 6);
    ink.draw(p, ink.stroke('#2B1D52', 1.8, a));
  }
}

export function drawCoin(ink: Ink, x: number, y: number, r: number, alpha = 1) {
  ink.circle(x, y + r * 0.15, r, ink.fill('#C98A14', alpha));
  ink.circle(x, y, r, ink.fill('#FFD23F', alpha));
  ink.circle(x, y, r * 0.66, ink.stroke('#E8A21F', Math.max(1, r * 0.16), alpha));
  ink.oval(x - r * 0.3, y - r * 0.35, r * 0.25, r * 0.15, ink.fill('#FFFFFF', 0.7 * alpha));
}

export function drawLitter(ink: Ink, x: number, y: number, kind: number, t: number) {
  ink.circle(x, y, 14 + Math.sin(t * 5) * 1.5, ink.glow('#FFFFFF', 6, 0.35));
  if (kind === 0) ink.poly([x - 7, y - 4, x + 2, y - 8, x + 8, y - 1, x + 3, y + 6, x - 6, y + 4], ink.fill('#F4F4F4'));
  else if (kind === 1) {
    ink.oval(x - 4, y, 7, 3, ink.fill('#FFD23F'));
    ink.oval(x + 4, y + 1, 7, 3, ink.fill('#F4C430'));
  } else {
    ink.rrect(x - 5, y - 8, 10, 13, 2, ink.fill('#FF5A5A'));
    ink.rect(x - 5, y - 4, 10, 3, ink.fill('#FFFFFF'));
  }
}

// ---------------------------------------------------------------- dishes

/** A dish icon about 2s wide, centered on x, y. */
export function drawDish(ink: Ink, id: DishId, x: number, y: number, s: number, alpha = 1) {
  const { c } = ink;
  c.save();
  c.translate(x, y);
  c.scale(s / 20, s / 20);
  DISH_ART[id](ink, alpha);
  c.restore();
}

const DISH_ART: Record<DishId, (ink: Ink, a: number) => void> = {
  burger(ink, a) {
    ink.rrect(-18, 6, 36, 9, 4, ink.fill('#E39A4B', a));
    ink.rrect(-19, -1, 38, 8, 4, ink.fill('#6B3A1E', a));
    ink.rect(-19, -4, 38, 4, ink.fill('#6CCB5F', a));
    ink.rect(-17, -6, 34, 3, ink.fill('#FFD23F', a));
    const p = ink.path();
    p.addArc({ x: -18, y: -22, width: 36, height: 34 }, 180, 180);
    p.close();
    ink.draw(p, ink.fill('#F0A85A', a));
    for (const [sx, sy] of [[-8, -14], [0, -17], [8, -13], [-2, -10]]) ink.oval(sx, sy, 1.8, 1, ink.fill('#FFF6D8', a));
  },
  drink(ink, a) {
    ink.poly([-11, -12, 11, -12, 8, 17, -8, 17], ink.fill('#FFFFFF', a));
    ink.poly([-10, -6, 10, -6, 8, 6, -8.5, 6], ink.fill('#5CC6F2', a));
    ink.rrect(-13, -16, 26, 5, 2, ink.fill('#2E86DE', a));
    ink.c.drawLine(3, -16, 8, -24, ink.stroke('#FF4D6D', 3, a));
  },
  fries(ink, a) {
    const cols = ['#FFD23F', '#F4C430'];
    for (let i = 0; i < 6; i++) ink.rrect(-12 + i * 4.4, -18 + (i % 3) * 3, 4, 20, 1.5, ink.fill(cols[i % 2], a));
    ink.poly([-14, -4, 14, -4, 10, 18, -10, 18], ink.fill('#FF4D4D', a));
    ink.circle(0, 6, 4, ink.fill('#FFD23F', a));
  },
  icecream(ink, a) {
    ink.poly([-10, 0, 10, 0, 0, 22], ink.fill('#E3A857', a));
    ink.c.drawLine(-5, 4, 3, 16, ink.stroke('#C98A3A', 1.2, a));
    ink.c.drawLine(5, 4, -3, 16, ink.stroke('#C98A3A', 1.2, a));
    ink.circle(-5, -4, 8, ink.fill('#FF8FC7', a));
    ink.circle(5, -4, 8, ink.fill('#9BF0C5', a));
    ink.circle(0, -12, 8, ink.fill('#FFF2C7', a));
    ink.circle(1, -21, 3.5, ink.fill('#FF4D6D', a));
  },
  pizza(ink, a) {
    ink.poly([-16, -14, 16, -14, 0, 20], ink.fill('#FFD86B', a));
    ink.rrect(-18, -18, 36, 7, 3.5, ink.fill('#D98A3D', a));
    for (const [px, py] of [[-6, -6], [6, -5], [0, 5]]) ink.circle(px, py, 3.4, ink.fill('#D64545', a));
    ink.circle(-2, -9, 1.4, ink.fill('#3E9E43', a));
  },
  juice(ink, a) {
    ink.rrect(-10, -12, 20, 30, 3, ink.fill('#FFFFFF', a));
    ink.rect(-8, -4, 16, 20, ink.fill('#FFA733', a));
    ink.circle(10, -12, 7, ink.fill('#FFC93C', a));
    ink.circle(10, -12, 4.5, ink.fill('#FFE38A', a));
    ink.c.drawLine(-3, -4, -6, -24, ink.stroke('#3DDC97', 3, a));
  },
  salad(ink, a) {
    for (const [lx, ly, r] of [[-9, -4, 8], [0, -8, 9], [9, -4, 8]] as const) ink.circle(lx, ly, r, ink.fill('#6CCB5F', a));
    ink.circle(-4, -6, 3.5, ink.fill('#FF4D4D', a));
    ink.circle(6, -9, 3, ink.fill('#FF4D4D', a));
    ink.circle(2, -2, 2.5, ink.fill('#FFE38A', a));
    const p = ink.path();
    p.addArc({ x: -18, y: -14, width: 36, height: 32 }, 0, 180);
    p.close();
    ink.draw(p, ink.fill('#FFFFFF', a));
    ink.rect(-18, 0, 36, 2, ink.fill('#4CC9F0', a));
  },
  cake(ink, a) {
    ink.poly([-16, 0, 16, -8, 16, 16, -16, 16], ink.fill('#FFF2C7', a));
    ink.poly([-16, 5, 16, -3, 16, 2, -16, 10], ink.fill('#C77DFF', a));
    ink.poly([-16, -4, 16, -12, 16, -8, -16, 0], ink.fill('#FFFFFF', a));
    ink.circle(6, -16, 4.5, ink.fill('#FF4D6D', a));
    ink.c.drawLine(6, -20, 9, -25, ink.stroke('#3E9E43', 1.5, a));
  },
};
