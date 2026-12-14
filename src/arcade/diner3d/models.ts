import type { BufferGeometry } from 'three';

import { model, type Model } from '../world3d/kit';
import type { ItemId, MachineId, VenueTheme } from './venues';

/** Low-poly models for the restaurant, built from the kit. All sizes in meters; y=0 is the floor (or the plate). */

const WHITE = '#FAFAF7';
const PLATE = '#F2F2EE';
const WOOD = '#B07A4A';
const WOOD_DARK = '#7A4E2D';
const METAL = '#B8C0C8';
const METAL_DARK = '#6E7780';

// ---------------------------------------------------------------- dishes (about 30 cm across)

const plate = (m: Model, r = 0.15) => m.cyl(r, r * 0.8, 0.025, PLATE, { p: [0, 0.0125, 0] }, 18);
const bowl = (m: Model, color: string, fill: string) => {
  m.cyl(0.13, 0.07, 0.09, color, { p: [0, 0.045, 0] }, 16);
  m.cyl(0.115, 0.115, 0.01, fill, { p: [0, 0.088, 0] }, 16);
};
const glass = (m: Model, fill: string) => {
  m.cyl(0.06, 0.05, 0.18, '#DDEFF7', { p: [0, 0.09, 0] }, 12);
  m.cyl(0.055, 0.046, 0.14, fill, { p: [0, 0.075, 0] }, 12);
};

const DISH_MAKERS: Record<ItemId, (m: Model) => void> = {
  bun: (m) => {
    m.cyl(0.11, 0.1, 0.04, '#E0A458', { p: [0, 0.02, 0] }, 14);
    m.dome(0.11, '#E8A24E', { p: [0, 0.05, 0], s: [1, 0.7, 1] }, 12);
    for (const [x, z] of [[0.03, 0.02], [-0.04, 0.01], [0.0, -0.05]] as const) m.ball(0.008, '#FFF4D6', { p: [x, 0.125, z] }, 6);
  },
  dough: (m) => m.ball(0.1, '#FFF3D6', { p: [0, 0.06, 0], s: [1, 0.6, 1] }, 12),
  rawPizza: (m) => {
    m.cyl(0.16, 0.16, 0.02, '#F3DEB0', { p: [0, 0.01, 0] }, 20);
    m.cyl(0.14, 0.14, 0.01, '#E64A19', { p: [0, 0.025, 0] }, 20);
    for (let i = 0; i < 6; i++) m.box(0.03, 0.006, 0.03, '#FFF9C4', { p: [Math.cos(i) * 0.08, 0.033, Math.sin(i) * 0.08] });
  },
  sponge: (m) => m.cyl(0.11, 0.11, 0.08, '#FFE082', { p: [0, 0.04, 0] }, 18),
  cookieDough: (m) => m.ball(0.08, '#A1887F', { p: [0, 0.05, 0], s: [1, 0.7, 1] }, 10),
  noodles: (m) => {
    for (let i = 0; i < 4; i++) m.torus(0.05 + i * 0.012, 0.01, '#FFE082', { p: [0, 0.015 + i * 0.012, 0], r: [Math.PI / 2, 0, i] }, 12);
  },
  rawSteak: (m) => {
    m.cyl(0.13, 0.11, 0.015, '#ECEFF1', { p: [0, 0.008, 0] }, 14);
    m.cyl(0.08, 0.08, 0.035, '#E57373', { p: [0, 0.03, 0], s: [1.3, 1, 0.85] }, 12);
    m.box(0.1, 0.006, 0.01, '#FFCDD2', { p: [0, 0.05, 0], r: [0, 0.5, 0] });
  },
  burger: (m) => {
    m.cyl(0.12, 0.11, 0.05, '#E0A458', { p: [0, 0.025, 0] });
    m.cyl(0.13, 0.13, 0.04, '#6B3A1E', { p: [0, 0.07, 0] });
    m.box(0.22, 0.012, 0.22, '#FFC93C', { p: [0, 0.095, 0], r: [0, 0.6, 0] });
    m.cyl(0.135, 0.135, 0.015, '#6CC04A', { p: [0, 0.105, 0] });
    m.cyl(0.12, 0.12, 0.02, '#E8463B', { p: [0, 0.12, 0] });
    m.dome(0.125, '#E8A24E', { p: [0, 0.13, 0], s: [1, 0.75, 1] });
    for (const [x, z] of [
      [0.04, 0.03],
      [-0.05, 0.02],
      [0.0, -0.06],
      [0.06, -0.03],
    ] as const)
      m.ball(0.008, '#FFF4D6', { p: [x, 0.215, z] }, 6);
  },
  fries: (m) => {
    m.cyl(0.08, 0.06, 0.14, '#E53935', { p: [0, 0.07, 0] }, 4);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      m.box(0.022, 0.16, 0.022, '#FFD54F', { p: [Math.cos(a) * 0.035, 0.18 + (i % 3) * 0.015, Math.sin(a) * 0.035], r: [Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15] });
    }
    m.box(0.06, 0.05, 0.003, '#FFEB3B', { p: [0, 0.08, 0.06] });
  },
  cola: (m) => {
    m.cyl(0.065, 0.05, 0.2, '#E53935', { p: [0, 0.1, 0] });
    m.cyl(0.066, 0.066, 0.02, WHITE, { p: [0, 0.21, 0] });
    m.cyl(0.008, 0.008, 0.14, '#FFFFFF', { p: [0.02, 0.27, 0], r: [0, 0, -0.25] }, 6);
    m.box(0.005, 0.06, 0.08, WHITE, { p: [0, 0.1, 0.0], r: [0, Math.PI / 2, 0], s: [1, 1, 1] });
  },
  pizza: (m) => {
    plate(m, 0.18);
    m.cyl(0.165, 0.165, 0.025, '#E8B86D', { p: [0, 0.04, 0] }, 20);
    m.cyl(0.145, 0.145, 0.012, '#D84315', { p: [0, 0.055, 0] }, 20);
    m.cyl(0.14, 0.14, 0.008, '#FFE082', { p: [0, 0.062, 0] }, 20);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.085;
      m.cyl(0.025, 0.025, 0.01, '#B71C1C', { p: [Math.cos(a) * r, 0.07, Math.sin(a) * r] }, 10);
    }
    m.box(0.02, 0.008, 0.02, '#43A047', { p: [0.05, 0.072, 0.07] });
    m.box(0.02, 0.008, 0.02, '#43A047', { p: [-0.07, 0.072, -0.03] });
  },
  juice: (m) => {
    glass(m, '#FFA726');
    m.cyl(0.035, 0.035, 0.01, '#FFB74D', { p: [0.05, 0.18, 0], r: [0, 0, Math.PI / 2] }, 10);
    m.cyl(0.006, 0.006, 0.12, '#66BB6A', { p: [-0.02, 0.22, 0], r: [0, 0, 0.3] }, 6);
  },
  salad: (m) => {
    bowl(m, WHITE, '#7CB342');
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      m.ball(0.035, i % 3 === 0 ? '#E53935' : i % 3 === 1 ? '#8BC34A' : '#558B2F', { p: [Math.cos(a) * 0.06, 0.1, Math.sin(a) * 0.06] }, 8);
    }
    m.box(0.05, 0.01, 0.02, '#FFEE58', { p: [0, 0.12, 0] });
  },
  icecream: (m) => {
    m.cone(0.05, 0.16, '#D9A05B', { p: [0, 0.08, 0], r: [Math.PI, 0, 0] }, 10);
    m.ball(0.06, '#FF8FC7', { p: [0, 0.18, 0] });
    m.ball(0.055, '#FFF3E0', { p: [0, 0.255, 0] });
    m.ball(0.018, '#E53935', { p: [0, 0.32, 0] }, 8);
  },
  cake: (m) => {
    plate(m);
    m.cyl(0.11, 0.11, 0.05, '#FFF3E0', { p: [0, 0.05, 0] }, 18);
    m.cyl(0.112, 0.112, 0.015, '#F06292', { p: [0, 0.082, 0] }, 18);
    m.cyl(0.11, 0.11, 0.05, '#FFF3E0', { p: [0, 0.115, 0] }, 18);
    m.cyl(0.115, 0.115, 0.02, '#F48FB1', { p: [0, 0.15, 0] }, 18);
    m.ball(0.022, '#C62828', { p: [0, 0.175, 0] }, 8);
  },
  donut: (m) => {
    plate(m, 0.13);
    m.torus(0.065, 0.035, '#D7A35E', { p: [0, 0.055, 0], r: [Math.PI / 2, 0, 0] });
    m.torus(0.065, 0.03, '#F06292', { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 6; i++) m.box(0.015, 0.006, 0.005, ['#FFF176', '#4FC3F7', '#FFFFFF'][i % 3], { p: [Math.cos(i) * 0.065, 0.1, Math.sin(i) * 0.065], r: [0, i, 0] });
  },
  coffee: (m) => {
    m.cyl(0.1, 0.09, 0.015, WHITE, { p: [0, 0.008, 0] }, 16);
    m.cyl(0.06, 0.05, 0.1, WHITE, { p: [0, 0.065, 0] }, 14);
    m.cyl(0.054, 0.054, 0.005, '#6D4C41', { p: [0, 0.112, 0] }, 14);
    m.dome(0.03, '#EFEBE9', { p: [0, 0.112, 0], s: [1, 0.4, 1] }, 10);
    m.torus(0.03, 0.01, WHITE, { p: [0.065, 0.065, 0] }, 10);
  },
  cookie: (m) => {
    plate(m, 0.13);
    for (let i = 0; i < 3; i++) {
      m.cyl(0.07, 0.07, 0.022, '#C68B4E', { p: [i * 0.01 - 0.01, 0.04 + i * 0.024, i * 0.008], r: [0, 0, (i - 1) * 0.06] }, 14);
      for (let k = 0; k < 4; k++) m.ball(0.01, '#4E342E', { p: [Math.cos(k * 1.7) * 0.04, 0.054 + i * 0.024, Math.sin(k * 1.7) * 0.04] }, 6);
    }
  },
  lemonade: (m) => {
    glass(m, '#FFF176');
    m.cyl(0.035, 0.035, 0.01, '#FFEB3B', { p: [0.05, 0.18, 0], r: [0, 0, Math.PI / 2] }, 10);
    m.ball(0.02, '#81C784', { p: [-0.02, 0.17, 0.02] }, 6);
    m.cyl(0.006, 0.006, 0.12, '#F06292', { p: [-0.02, 0.22, 0], r: [0, 0, 0.3] }, 6);
  },
  soup: (m) => {
    m.cyl(0.15, 0.12, 0.015, WHITE, { p: [0, 0.008, 0] }, 18);
    bowl(m, WHITE, '#EF6C00');
    m.ball(0.015, '#FFF8E1', { p: [0.03, 0.095, 0.02] }, 6);
    m.box(0.03, 0.006, 0.015, '#43A047', { p: [-0.03, 0.095, -0.01] });
  },
  steak: (m) => {
    plate(m, 0.17);
    m.cyl(0.09, 0.09, 0.04, '#6D3B24', { p: [-0.02, 0.045, 0], s: [1.25, 1, 0.85] }, 14);
    for (let i = 0; i < 3; i++) m.box(0.12, 0.004, 0.008, '#3E1F12', { p: [-0.02, 0.066, -0.03 + i * 0.03], r: [0, 0.5, 0] });
    m.ball(0.03, '#7CB342', { p: [0.1, 0.045, 0.04] }, 8);
    m.box(0.05, 0.03, 0.02, '#FFCA28', { p: [0.1, 0.04, -0.05] });
  },
  pasta: (m) => {
    m.cyl(0.16, 0.12, 0.02, WHITE, { p: [0, 0.01, 0] }, 18);
    for (let i = 0; i < 6; i++) m.torus(0.05 + (i % 3) * 0.02, 0.012, '#FFD54F', { p: [Math.cos(i) * 0.02, 0.035 + i * 0.008, Math.sin(i) * 0.02], r: [Math.PI / 2, 0, i] }, 12);
    m.dome(0.05, '#D84315', { p: [0, 0.08, 0], s: [1, 0.5, 1] }, 10);
    m.box(0.025, 0.006, 0.015, '#43A047', { p: [0.01, 0.105, 0] });
  },
};

/** Any carried thing: a dish or a part on its way to one. */
export const dishGeo = (id: ItemId): BufferGeometry => model(`dish:${id}`, DISH_MAKERS[id]);

// ---------------------------------------------------------------- tables and chairs, three looks

/** A table with two chairs facing each other along x. tier 0 simple wood, 1 cozy, 2 fancy. */
export const tableGeo = (tier: number, theme: VenueTheme): BufferGeometry =>
  model(`table:${tier}:${theme.brand}`, (m) => {
    if (tier === 0) {
      m.box(1.1, 0.07, 0.78, WOOD, { p: [0, 0.74, 0] });
      for (const [x, z] of [
        [-0.48, -0.32],
        [0.48, -0.32],
        [-0.48, 0.32],
        [0.48, 0.32],
      ])
        m.box(0.06, 0.72, 0.06, WOOD_DARK, { p: [x, 0.36, z] });
      for (const sx of [-1, 1]) {
        m.cyl(0.2, 0.2, 0.06, '#C62828', { p: [sx * 0.85, 0.46, 0] }, 16);
        m.cyl(0.04, 0.04, 0.43, METAL, { p: [sx * 0.85, 0.215, 0] }, 8);
        m.cyl(0.17, 0.17, 0.02, METAL_DARK, { p: [sx * 0.85, 0.01, 0] }, 16);
      }
      m.cyl(0.035, 0.035, 0.1, '#E53935', { p: [0.3, 0.83, 0.2] }, 8);
      m.cyl(0.035, 0.035, 0.1, '#FFC107', { p: [0.38, 0.83, 0.2] }, 8);
    } else if (tier === 1) {
      m.cyl(0.6, 0.6, 0.06, WOOD, { p: [0, 0.75, 0] }, 24);
      m.cyl(0.62, 0.62, 0.012, '#FFFFFF', { p: [0, 0.787, 0] }, 24);
      for (let i = 0; i < 8; i++) m.box(0.15, 0.002, 0.15, '#E53935', { p: [Math.cos((i / 8) * Math.PI * 2) * 0.38, 0.795, Math.sin((i / 8) * Math.PI * 2) * 0.38], r: [0, (i / 8) * Math.PI * 2, 0] });
      m.cyl(0.07, 0.1, 0.72, WOOD_DARK, { p: [0, 0.36, 0] }, 12);
      m.cyl(0.32, 0.36, 0.04, WOOD_DARK, { p: [0, 0.02, 0] }, 16);
      for (const sx of [-1, 1]) {
        const x = sx * 0.9;
        m.box(0.46, 0.06, 0.46, WOOD, { p: [x, 0.47, 0] });
        m.box(0.44, 0.03, 0.44, theme.brand, { p: [x, 0.515, 0] });
        m.box(0.06, 0.62, 0.46, WOOD, { p: [x + sx * 0.22, 0.79, 0] });
        m.box(0.03, 0.08, 0.36, WOOD_DARK, { p: [x + sx * 0.2, 0.95, 0] });
        for (const [dx, dz] of [
          [-0.19, -0.19],
          [0.19, -0.19],
          [-0.19, 0.19],
          [0.19, 0.19],
        ])
          m.box(0.05, 0.45, 0.05, WOOD_DARK, { p: [x + dx, 0.225, dz] });
      }
      m.cyl(0.04, 0.05, 0.12, '#FFFFFF', { p: [0, 0.85, 0] }, 10);
      m.ball(0.045, '#FFC93C', { p: [0, 0.94, 0] }, 8);
    } else {
      m.cyl(0.66, 0.66, 0.05, WOOD_DARK, { p: [0, 0.76, 0] }, 28);
      m.cyl(0.7, 0.74, 0.78, '#FFFFFF', { p: [0, 0.395, 0] }, 28);
      m.cyl(0.71, 0.71, 0.03, theme.accent, { p: [0, 0.77, 0] }, 28);
      for (const sx of [-1, 1]) {
        const x = sx * 0.98;
        m.box(0.56, 0.16, 0.54, theme.brand, { p: [x, 0.48, 0] });
        m.box(0.52, 0.08, 0.5, '#FFFFFF', { p: [x, 0.58, 0], s: [1, 1, 1] });
        m.box(0.14, 0.72, 0.56, theme.brand, { p: [x + sx * 0.25, 0.82, 0] });
        m.box(0.5, 0.2, 0.1, theme.brand, { p: [x, 0.64, -0.27] });
        m.box(0.5, 0.2, 0.1, theme.brand, { p: [x, 0.64, 0.27] });
        for (const [dx, dz] of [
          [-0.22, -0.22],
          [0.22, -0.22],
          [-0.22, 0.22],
          [0.22, 0.22],
        ])
          m.cyl(0.03, 0.02, 0.4, theme.accent, { p: [x + dx, 0.2, dz] }, 8);
      }
      m.cyl(0.05, 0.07, 0.2, '#B3E5FC', { p: [0.15, 0.89, -0.15] }, 10);
      m.ball(0.05, '#E91E63', { p: [0.15, 1.04, -0.15] }, 8);
      m.ball(0.04, '#FF80AB', { p: [0.19, 1.0, -0.12] }, 8);
      m.cyl(0.025, 0.025, 0.12, '#FFF8E1', { p: [-0.15, 0.85, 0.15] }, 8);
      m.cone(0.015, 0.04, '#FFB300', { p: [-0.15, 0.93, 0.15] }, 6);
    }
  });

export const coinGeo = () => model('coin', (m) => m.cyl(0.07, 0.07, 0.025, '#FFC93C', {}, 14).cyl(0.05, 0.05, 0.028, '#FFB000', {}, 14));
export const dirtyPlateGeo = () =>
  model('dirtyPlate', (m) => {
    m.cyl(0.14, 0.11, 0.02, PLATE, { p: [0, 0.01, 0] }, 16);
    m.ball(0.02, '#A1887F', { p: [0.04, 0.025, 0.02] }, 6);
    m.ball(0.015, '#8D6E63', { p: [-0.05, 0.025, -0.01] }, 6);
  });

// ---------------------------------------------------------------- the kitchen

const STEEL = '#C9D1D8';
const STEEL_DARK = '#8A949E';
const BLACK = '#2A2D33';

/** A steel cabinet the machine stands on: 1.7 m wide, counter height, with doors and a kick plate. */
function cabinet(m: Model, top: string) {
  m.box(1.72, 0.92, 0.95, STEEL, { p: [0, 0.46, 0] });
  m.box(1.76, 0.06, 1.0, top, { p: [0, 0.95, 0] });
  m.box(1.72, 0.08, 0.9, BLACK, { p: [0, 0.04, 0.01] });
  for (const x of [-0.42, 0.42]) {
    m.box(0.8, 0.7, 0.02, '#DDE3E8', { p: [x, 0.5, 0.48] });
    m.box(0.3, 0.03, 0.03, STEEL_DARK, { p: [x, 0.78, 0.5] });
  }
}

/** A closed oven body with a glowing window; the window glow is animated by the scene. */
function oven(m: Model, body: string, trim: string, inner: string) {
  m.box(1.3, 0.75, 0.75, body, { p: [0, 1.36, -0.08] });
  m.box(1.32, 0.08, 0.77, trim, { p: [0, 1.76, -0.08] });
  m.box(0.95, 0.42, 0.03, BLACK, { p: [0, 1.36, 0.3] });
  m.box(0.85, 0.32, 0.02, '#FF9E40', { p: [0, 1.36, 0.31] });
  for (let i = 0; i < 3; i++) m.dome(0.09, inner, { p: [-0.25 + i * 0.25, 1.26, 0.2], s: [1, 0.8, 1] }, 10);
  m.box(0.8, 0.03, 0.05, STEEL, { p: [0, 1.62, 0.33] });
  for (let i = 0; i < 3; i++) m.cyl(0.035, 0.035, 0.03, BLACK, { p: [-0.5 + i * 0.12, 1.66, 0.32], r: [Math.PI / 2, 0, 0] }, 10);
  m.box(0.08, 0.08, 0.02, '#69F0AE', { p: [0.52, 1.66, 0.32] });
}

function fryerBody(m: Model, oil: string) {
  m.box(1.2, 0.32, 0.72, STEEL, { p: [0, 1.14, -0.05] });
  for (const x of [-0.3, 0.3]) {
    m.box(0.5, 0.03, 0.5, oil, { p: [x, 1.31, -0.05] });
    m.box(0.42, 0.18, 0.36, '#9EA7AF', { p: [x, 1.4, 0.0], r: [0.35, 0, 0] });
    m.box(0.04, 0.04, 0.35, BLACK, { p: [x, 1.52, 0.3], r: [0.35, 0, 0] });
  }
  m.box(1.2, 0.5, 0.06, STEEL_DARK, { p: [0, 1.5, -0.42] });
}

function stove(m: Model) {
  m.box(1.3, 0.12, 0.72, BLACK, { p: [0, 1.04, -0.05] });
  for (const x of [-0.32, 0.32]) {
    m.torus(0.15, 0.02, '#555B63', { p: [x, 1.11, -0.05], r: [Math.PI / 2, 0, 0] }, 14);
  }
  for (let i = 0; i < 4; i++) m.cyl(0.03, 0.03, 0.03, '#E0E0E0', { p: [-0.45 + i * 0.3, 1.02, 0.32], r: [Math.PI / 2, 0, 0] }, 8);
}

/** Bins of ingredients sunk into the counter, e.g. for toppings or salad. */
function bins(m: Model, colors: string[]) {
  m.box(1.4, 0.06, 0.6, STEEL_DARK, { p: [0, 1.0, -0.1] });
  colors.forEach((c, i) => {
    const x = -0.55 + (i * 1.1) / Math.max(1, colors.length - 1);
    m.box(0.3, 0.06, 0.45, STEEL, { p: [x, 1.04, -0.1] });
    m.box(0.26, 0.03, 0.41, c, { p: [x, 1.07, -0.1] });
    for (let k = 0; k < 3; k++) m.ball(0.03, c, { p: [x - 0.06 + k * 0.06, 1.1, -0.1 + (k - 1) * 0.08] }, 6);
  });
}

function glassHood(m: Model) {
  m.box(1.4, 0.02, 0.4, '#CFEFFF', { p: [0, 1.55, -0.05], r: [-0.4, 0, 0] });
  for (const x of [-0.68, 0.68]) m.cyl(0.015, 0.015, 0.5, STEEL, { p: [x, 1.3, -0.15] }, 6);
}

const MACHINE_MAKERS: Record<MachineId, (m: Model, theme: VenueTheme) => void> = {
  bunOven: (m) => oven(m, '#B0BEC5', '#E74C3C', '#E8A24E'),
  grill: (m) => {
    m.box(1.4, 0.16, 0.75, BLACK, { p: [0, 1.06, -0.05] });
    m.box(1.3, 0.02, 0.62, '#3B3F45', { p: [0, 1.15, -0.05] });
    for (let i = 0; i < 7; i++) m.box(0.02, 0.025, 0.6, '#6E747C', { p: [-0.54 + i * 0.18, 1.17, -0.05] });
    for (const [x, z] of [[-0.42, -0.2], [-0.1, 0.1], [0.22, -0.18], [0.45, 0.12]] as const) m.cyl(0.11, 0.11, 0.04, '#6B3A1E', { p: [x, 1.19, z] }, 12);
    m.box(1.4, 0.55, 0.06, STEEL, { p: [0, 1.4, -0.45] });
    for (let i = 0; i < 3; i++) m.box(0.12, 0.1, 0.12, ['#6CC04A', '#E8463B', '#FFC93C'][i], { p: [-0.3 + i * 0.3, 1.72, -0.38] });
  },
  fryer: (m) => {
    fryerBody(m, '#E8B13A');
    for (const x of [-0.3, 0.3]) for (let i = 0; i < 6; i++) m.box(0.02, 0.12, 0.02, '#FFD54F', { p: [x - 0.1 + (i % 3) * 0.1, 1.5, -0.02 + Math.floor(i / 3) * 0.08] });
  },
  soda: (m, theme) => {
    m.box(0.95, 1.05, 0.6, theme.brand, { p: [0, 1.5, -0.18] });
    m.box(0.85, 0.36, 0.04, '#FFFFFF', { p: [0, 1.78, 0.13] });
    m.ball(0.12, theme.brand, { p: [0, 1.78, 0.16], s: [1, 1, 0.3] }, 12);
    for (let i = 0; i < 3; i++) m.cyl(0.035, 0.035, 0.12, STEEL, { p: [-0.28 + i * 0.28, 1.28, 0.1] }, 8);
    m.box(0.85, 0.04, 0.32, STEEL_DARK, { p: [0, 1.0, 0.0] });
    for (let i = 0; i < 5; i++) m.cyl(0.05, 0.04, 0.07, '#FFFFFF', { p: [0.65, 1.0 + i * 0.05, -0.1] }, 10);
  },
  doughTable: (m) => {
    m.box(1.4, 0.05, 0.75, '#D7A86E', { p: [0, 1.0, -0.05] });
    m.box(0.6, 0.01, 0.4, '#FFFFFF', { p: [-0.2, 1.03, -0.05] });
    m.cyl(0.04, 0.04, 0.5, '#B07A4A', { p: [0.35, 1.06, 0.1], r: [0, 0, Math.PI / 2] }, 10);
    m.cyl(0.18, 0.14, 0.25, '#ECEFF1', { p: [0.5, 1.15, -0.25] }, 14);
    m.dome(0.16, '#FFF8E1', { p: [0.5, 1.27, -0.25] }, 12);
  },
  toppings: (m) => bins(m, ['#D84315', '#FFE082', '#43A047', '#B71C1C']),
  pizzaOven: (m) => {
    m.box(1.5, 0.2, 0.9, '#8D6E63', { p: [0, 1.05, -0.1] });
    m.dome(0.68, '#B5563A', { p: [0, 1.15, -0.15], s: [1, 0.85, 0.75] }, 16);
    for (let i = 0; i < 8; i++) m.box(0.2, 0.08, 0.05, '#9E4A31', { p: [Math.cos((i / 8) * Math.PI) * 0.62, 1.2 + Math.sin((i / 8) * Math.PI) * 0.45, 0.28], r: [0, 0, (i / 8) * Math.PI - Math.PI / 2] });
    m.box(0.55, 0.32, 0.12, '#1B1B1B', { p: [0, 1.32, 0.32] });
    m.box(0.45, 0.16, 0.02, '#FF7043', { p: [0, 1.26, 0.39] });
    m.cyl(0.1, 0.12, 0.6, '#795548', { p: [0.3, 1.85, -0.35] }, 10);
    for (let i = 0; i < 3; i++) m.cyl(0.05, 0.05, 0.45, '#6D4C41', { p: [-0.55, 1.2 + i * 0.1, 0.3 - i * 0.02], r: [0, 0, Math.PI / 2] }, 8);
  },
  juicer: (m) => {
    m.box(0.5, 0.6, 0.5, '#FFA726', { p: [0, 1.3, -0.1] });
    m.dome(0.2, '#FFE0B2', { p: [0, 1.6, -0.1] }, 12);
    m.cyl(0.25, 0.2, 0.15, '#8D6E63', { p: [-0.5, 1.07, 0] }, 14);
    for (let i = 0; i < 6; i++) m.ball(0.07, '#FB8C00', { p: [-0.5 + Math.cos(i) * 0.12, 1.18, Math.sin(i) * 0.12] }, 8);
  },
  saladBar: (m) => {
    bins(m, ['#7CB342', '#E53935', '#FFEE58', '#8BC34A']);
    glassHood(m);
  },
  iceCream: (m) => {
    m.box(1.4, 0.3, 0.75, '#E1F5FE', { p: [0, 1.12, -0.05] });
    m.box(1.36, 0.02, 0.7, '#B3E5FC', { p: [0, 1.28, -0.05], r: [-0.15, 0, 0] });
    for (let i = 0; i < 5; i++) {
      const c = ['#FF8FC7', '#FFF3E0', '#8D6E63', '#A5D6A7', '#FFE082'][i];
      m.box(0.22, 0.05, 0.45, c, { p: [-0.5 + i * 0.25, 1.24, -0.05] });
      m.ball(0.06, c, { p: [-0.5 + i * 0.25, 1.28, -0.05] }, 8);
    }
    for (let i = 0; i < 4; i++) m.cone(0.04, 0.12, '#D9A05B', { p: [0.8, 1.35 + i * 0.06, -0.2], r: [Math.PI, 0, 0] }, 8);
  },
  cakeOven: (m) => oven(m, '#F8BBD0', '#EC407A', '#FFE082'),
  decorate: (m) => {
    m.cyl(0.25, 0.25, 0.04, STEEL, { p: [0, 1.02, -0.05] }, 18);
    m.cyl(0.04, 0.04, 0.1, STEEL_DARK, { p: [0, 0.98, -0.05] }, 8);
    m.cone(0.08, 0.25, '#FFFFFF', { p: [0.45, 1.15, 0], r: [0, 0, 1.2] }, 8);
    m.cone(0.08, 0.25, '#F48FB1', { p: [-0.45, 1.15, 0], r: [0, 0, -1.2] }, 8);
    for (let i = 0; i < 3; i++) m.cyl(0.06, 0.06, 0.12, ['#FFEB3B', '#81D4FA', '#CE93D8'][i], { p: [-0.5 + i * 0.12, 1.06, -0.32] }, 10);
  },
  donutFryer: (m) => {
    fryerBody(m, '#E8B13A');
    for (const x of [-0.3, 0.3]) for (let i = 0; i < 2; i++) m.torus(0.06, 0.03, '#D7A35E', { p: [x - 0.08 + i * 0.16, 1.34, -0.05], r: [Math.PI / 2, 0, 0] }, 12);
  },
  coffee: (m) => {
    m.box(1.1, 0.6, 0.6, '#B0BEC5', { p: [0, 1.3, -0.15] });
    m.box(1.12, 0.06, 0.62, '#3E2723', { p: [0, 1.63, -0.15] });
    for (const x of [-0.25, 0.25]) {
      m.cyl(0.07, 0.06, 0.1, STEEL_DARK, { p: [x, 1.2, 0.17] }, 10);
      m.box(0.05, 0.05, 0.2, BLACK, { p: [x, 1.2, 0.3] });
    }
    for (let i = 0; i < 4; i++) m.cyl(0.04, 0.035, 0.06, '#FFFFFF', { p: [-0.36 + i * 0.24, 1.69, -0.15] }, 10);
    m.box(0.95, 0.03, 0.25, STEEL_DARK, { p: [0, 1.0, 0.1] });
  },
  lemonade: (m) => {
    for (const x of [-0.35, 0.35]) {
      m.cyl(0.2, 0.2, 0.55, '#FFF9C4', { p: [x, 1.3, -0.1] }, 14);
      m.cyl(0.21, 0.21, 0.04, STEEL, { p: [x, 1.6, -0.1] }, 14);
      m.box(0.06, 0.08, 0.1, STEEL, { p: [x, 1.08, 0.12] });
      for (let i = 0; i < 3; i++) m.cyl(0.05, 0.05, 0.01, '#FFEB3B', { p: [x + (i - 1) * 0.08, 1.3, 0.08], r: [Math.PI / 2, 0, 0] }, 10);
    }
  },
  cookieBowl: (m) => {
    m.box(0.4, 0.12, 0.45, '#E57373', { p: [0, 1.04, -0.05] });
    m.box(0.15, 0.55, 0.15, '#E57373', { p: [0, 1.35, -0.22] });
    m.box(0.35, 0.15, 0.4, '#E57373', { p: [0, 1.62, -0.08] });
    m.cyl(0.2, 0.13, 0.22, STEEL, { p: [0, 1.22, 0.0] }, 14);
    m.dome(0.16, '#A1887F', { p: [0, 1.3, 0.0] }, 12);
    for (let i = 0; i < 3; i++) m.ball(0.05, '#8D6E63', { p: [0.5, 1.03, -0.1 + i * 0.12] }, 8);
  },
  cookieOven: (m) => oven(m, '#BCAAA4', '#5D4037', '#C68B4E'),
  soupPot: (m) => {
    stove(m);
    m.cyl(0.3, 0.27, 0.42, STEEL, { p: [-0.25, 1.32, -0.05] }, 16);
    m.cyl(0.27, 0.27, 0.02, '#EF6C00', { p: [-0.25, 1.52, -0.05] }, 16);
    m.cyl(0.015, 0.015, 0.5, '#5D4037', { p: [-0.1, 1.65, -0.05], r: [0, 0, -0.4] }, 6);
    m.cyl(0.2, 0.18, 0.2, STEEL, { p: [0.35, 1.2, -0.05] }, 14);
  },
  fridge: (m) => {
    m.box(1.3, 1.2, 0.7, '#ECEFF1', { p: [0, 1.6, -0.1] });
    m.box(0.02, 1.16, 0.02, STEEL_DARK, { p: [0, 1.6, 0.26] });
    for (const x of [-0.1, 0.1]) m.box(0.04, 0.4, 0.05, STEEL_DARK, { p: [x, 1.6, 0.28] });
    m.box(0.3, 0.1, 0.02, '#4FC3F7', { p: [-0.35, 2.05, 0.26] });
  },
  steakGrill: (m) => {
    m.box(1.4, 0.16, 0.75, BLACK, { p: [0, 1.06, -0.05] });
    for (let i = 0; i < 9; i++) m.box(0.02, 0.025, 0.6, '#8A8F96', { p: [-0.6 + i * 0.15, 1.16, -0.05] });
    for (const x of [-0.3, 0.3]) m.cyl(0.13, 0.13, 0.04, '#8D4A2B', { p: [x, 1.19, -0.05], s: [1.3, 1, 0.8] }, 12);
    m.box(1.4, 0.55, 0.06, STEEL, { p: [0, 1.4, -0.45] });
  },
  noodleTable: (m) => {
    m.box(1.4, 0.05, 0.75, '#D7A86E', { p: [0, 1.0, -0.05] });
    m.box(0.35, 0.25, 0.3, STEEL, { p: [-0.35, 1.15, -0.1] });
    m.cyl(0.03, 0.03, 0.3, BLACK, { p: [-0.15, 1.2, -0.1], r: [0, 0, Math.PI / 2] }, 8);
    m.cyl(0.015, 0.015, 0.9, STEEL_DARK, { p: [0.3, 1.5, -0.2], r: [0, 0, Math.PI / 2] }, 6);
    for (let i = 0; i < 8; i++) m.box(0.015, 0.4, 0.015, '#FFE082', { p: [-0.05 + i * 0.09, 1.3, -0.2] });
  },
  saucePan: (m) => {
    stove(m);
    for (const x of [-0.32, 0.32]) {
      m.cyl(0.22, 0.2, 0.12, STEEL_DARK, { p: [x, 1.17, -0.05] }, 16);
      m.cyl(0.2, 0.2, 0.01, x < 0 ? '#D84315' : '#FFE082', { p: [x, 1.23, -0.05] }, 16);
      m.box(0.3, 0.03, 0.04, BLACK, { p: [x, 1.2, 0.3] });
    }
  },
};

/** One kitchen machine on its cabinet. */
export const machineGeo = (id: MachineId, theme: VenueTheme): BufferGeometry =>
  model(`machine:${id}:${theme.brand}`, (m) => {
    cabinet(m, theme.counterTop);
    MACHINE_MAKERS[id](m, theme);
  });

/** The kitchen around the machines: tiled back wall, a steel hood, shelves with pans and jars. */
export const kitchenWallGeo = (theme: VenueTheme, width: number) =>
  model(`kitchenWall:${theme.brand}:${width}`, (m) => {
    m.box(width, 2.2, 0.06, '#FFFFFF', { p: [0, 1.4, 0] });
    for (let x = -width / 2 + 0.3; x < width / 2; x += 0.6) m.box(0.015, 2.2, 0.065, '#E3E7EA', { p: [x, 1.4, 0] });
    for (let y = 0.5; y < 2.5; y += 0.3) m.box(width, 0.015, 0.065, '#E3E7EA', { p: [0, y, 0] });
    m.box(width, 0.12, 0.08, theme.wallTrim, { p: [0, 2.55, 0.02] });
    // Hood over the machines.
    m.box(Math.min(width - 1, 10.6), 0.45, 0.9, STEEL, { p: [0, 2.6, 0.5] });
    m.box(Math.min(width - 1, 10.6), 0.06, 0.95, STEEL_DARK, { p: [0, 2.36, 0.5] });
    // Shelves at the sides with pots, pans and jars.
    for (const sx of [-1, 1]) {
      const x = sx * (width / 2 - 0.9);
      m.box(1.4, 0.05, 0.35, '#B07A4A', { p: [x, 1.9, 0.2] });
      m.cyl(0.14, 0.12, 0.18, STEEL_DARK, { p: [x - 0.4, 2.02, 0.2] }, 12);
      m.cyl(0.08, 0.08, 0.2, '#FFCC80', { p: [x, 2.03, 0.2] }, 10);
      m.cyl(0.08, 0.08, 0.2, '#EF9A9A', { p: [x + 0.2, 2.03, 0.2] }, 10);
      m.cyl(0.15, 0.15, 0.04, BLACK, { p: [x + 0.45, 1.55, 0.06], r: [Math.PI / 2, 0, 0] }, 14);
      m.box(0.04, 0.3, 0.03, BLACK, { p: [x + 0.45, 1.3, 0.06] });
    }
  });

/** Plain counter between and beside the machines. */
export const counterGeo = (theme: VenueTheme, width: number): BufferGeometry =>
  model(`counter:${theme.brand}:${width}`, (m) => {
    m.box(width, 0.95, 0.95, theme.counter, { p: [0, 0.475, 0] });
    m.box(width + 0.06, 0.06, 1.0, theme.counterTop, { p: [0, 0.98, 0] });
    m.box(width, 0.08, 0.92, '#4A2E22', { p: [0, 0.04, 0.01] });
  });

/** The takeaway window: a counter in the front wall with a menu board and a little roof. */
export const takeawayGeo = (theme: VenueTheme) =>
  model(`takeaway:${theme.brand}`, (m) => {
    m.box(1.9, 0.95, 0.8, theme.counter, { p: [0, 0.475, 0] });
    m.box(1.96, 0.06, 0.86, theme.counterTop, { p: [0, 0.98, 0] });
    for (const x of [-0.95, 0.95]) m.box(0.1, 1.5, 0.1, theme.wallTrim, { p: [x, 1.7, 0.2] });
    m.box(2.3, 0.1, 0.9, theme.brand, { p: [0, 2.48, 0.45], r: [0.2, 0, 0] });
    for (let i = 0; i < 5; i++) m.box(0.46, 0.11, 0.92, i % 2 ? '#FFFFFF' : theme.brand, { p: [-0.92 + i * 0.46, 2.5, 0.45], r: [0.2, 0, 0] });
    m.box(0.9, 0.45, 0.05, '#263238', { p: [0, 2.1, 0.22] });
    for (let i = 0; i < 3; i++) m.box(0.6, 0.04, 0.06, '#FFF59D', { p: [0, 2.22 - i * 0.1, 0.22] });
    m.box(0.3, 0.2, 0.25, '#455A64', { p: [0.6, 1.11, -0.1] });
  });

export const bagGeo = (theme: VenueTheme) =>
  model(`bag:${theme.brand}`, (m) => {
    m.box(0.26, 0.32, 0.16, '#C8A27A', { p: [0, 0.16, 0] });
    m.box(0.265, 0.07, 0.165, theme.brand, { p: [0, 0.2, 0] });
    m.box(0.26, 0.04, 0.16, '#B08A62', { p: [0, 0.34, 0] });
  });

export const registerGeo = (theme: VenueTheme) =>
  model(`register:${theme.brand}`, (m) => {
    m.box(1.1, 0.95, 0.7, theme.counter, { p: [0, 0.475, 0] });
    m.box(1.16, 0.06, 0.76, theme.counterTop, { p: [0, 0.98, 0] });
    m.box(0.4, 0.22, 0.32, '#455A64', { p: [-0.2, 1.12, -0.05] });
    m.box(0.3, 0.16, 0.04, '#81D4FA', { p: [-0.2, 1.3, -0.12], r: [-0.3, 0, 0] });
  });

export const trashGeo = () =>
  model('trash', (m) => {
    m.cyl(0.26, 0.22, 0.7, '#607D8B', { p: [0, 0.35, 0] }, 14);
    m.cyl(0.28, 0.28, 0.06, '#455A64', { p: [0, 0.72, 0] }, 14);
    m.box(0.12, 0.05, 0.05, '#37474F', { p: [0, 0.78, 0] });
  });

export const plantGeo = (big: boolean) =>
  model(`plant:${big}`, (m) => {
    m.cyl(0.22, 0.17, 0.4, '#D88C5A', { p: [0, 0.2, 0] }, 12);
    m.cyl(0.2, 0.2, 0.03, '#5D4037', { p: [0, 0.39, 0] }, 12);
    const h = big ? 1.2 : 0.7;
    m.cyl(0.03, 0.04, h * 0.6, '#5D4037', { p: [0, 0.4 + h * 0.3, 0] }, 6);
    m.ball(big ? 0.38 : 0.26, '#43A047', { p: [0, 0.4 + h * 0.75, 0] }, 10);
    m.ball(big ? 0.28 : 0.18, '#66BB6A', { p: [0.15, 0.4 + h * 0.9, 0.08] }, 10);
    m.ball(big ? 0.25 : 0.16, '#2E7D32', { p: [-0.14, 0.4 + h * 0.62, -0.06] }, 10);
  });

export const lampGeo = (theme: VenueTheme) =>
  model(`lamp:${theme.brand}`, (m) => {
    m.cyl(0.01, 0.01, 0.8, '#333333', { p: [0, 0.4, 0] }, 4);
    m.cone(0.25, 0.22, theme.brand, { p: [0, -0.1, 0] }, 14);
    m.ball(0.08, '#FFF8C4', { p: [0, -0.2, 0] }, 8);
  });

export const pictureGeo = (color: string) =>
  model(`picture:${color}`, (m) => {
    m.box(1.0, 0.75, 0.05, '#6D4C41');
    m.box(0.86, 0.6, 0.06, '#FFFDE7');
    m.ball(0.12, '#FFC93C', { p: [0.22, 0.12, 0.03], s: [1, 1, 0.2] }, 10);
    m.cone(0.25, 0.35, color, { p: [-0.12, -0.1, 0.035], s: [1, 1, 0.1] }, 3);
    m.cone(0.18, 0.25, '#66BB6A', { p: [0.15, -0.15, 0.04], s: [1, 1, 0.1] }, 3);
  });

export const treeGeo = () =>
  model('tree', (m) => {
    m.cyl(0.12, 0.16, 1.2, '#795548', { p: [0, 0.6, 0] }, 8);
    m.ball(0.8, '#4CAF50', { p: [0, 1.7, 0] }, 10);
    m.ball(0.6, '#66BB6A', { p: [0.4, 2.1, 0.2] }, 10);
    m.ball(0.55, '#388E3C', { p: [-0.4, 1.9, -0.2] }, 10);
  });

// ---------------------------------------------------------------- people

/** A person's body without arms and legs (those swing). Shirt color and the like come from the key. */
export const personBodyGeo = (shirt: string, skin: string, hair: string, kind: 'guest' | 'cook' | 'waiter' | 'host' | 'busser', brand: string) =>
  model(`person:${shirt}:${skin}:${hair}:${kind}:${brand}`, (m) => {
    m.capsule(0.2, 0.28, shirt, { p: [0, 0.72, 0] });
    if (kind !== 'guest') m.box(0.3, 0.38, 0.05, kind === 'busser' ? '#90A4AE' : '#FFFFFF', { p: [0, 0.66, 0.18] });
    if (kind === 'waiter' || kind === 'host') m.box(0.12, 0.05, 0.04, kind === 'host' ? brand : '#212121', { p: [0, 0.92, 0.2] });
    m.ball(0.2, skin, { p: [0, 1.17, 0] }, 14);
    m.ball(0.032, '#2B2D42', { p: [-0.07, 1.2, 0.17] }, 6);
    m.ball(0.032, '#2B2D42', { p: [0.07, 1.2, 0.17] }, 6);
    m.box(0.08, 0.02, 0.02, '#C2185B', { p: [0, 1.1, 0.19] });
    m.ball(0.035, '#FF8A80', { p: [-0.12, 1.13, 0.15] }, 6);
    m.ball(0.035, '#FF8A80', { p: [0.12, 1.13, 0.15] }, 6);
    if (kind === 'cook') {
      m.cyl(0.16, 0.15, 0.18, '#FFFFFF', { p: [0, 1.42, 0] }, 12);
      m.ball(0.2, '#FFFFFF', { p: [0, 1.56, 0] }, 12);
    } else {
      m.dome(0.21, hair, { p: [0, 1.2, -0.02], s: [1, 0.9, 1] }, 14);
      if (kind === 'waiter' || kind === 'busser') m.cyl(0.2, 0.21, 0.07, brand, { p: [0, 1.36, 0] }, 14);
    }
  });

export const limbGeo = (color: string, len: number) => model(`limb:${color}:${len}`, (m) => m.capsule(0.065, len, color, { p: [0, -len / 2 - 0.03, 0] }));

/** The child's creature, low-poly: round body in its own colors, big eyes, little horns. */
export const heroGeo = (color: string, accent: string, eye: string) =>
  model(`hero:${color}:${accent}:${eye}`, (m) => {
    m.ball(0.42, color, { p: [0, 0.55, 0], s: [1, 0.95, 0.9] }, 18);
    m.ball(0.28, accent, { p: [0, 0.48, 0.17], s: [1, 1, 0.6] }, 14);
    for (const sx of [-1, 1]) {
      m.ball(0.11, '#FFFFFF', { p: [sx * 0.14, 0.72, 0.33] }, 12);
      m.ball(0.06, eye, { p: [sx * 0.14, 0.72, 0.42] }, 10);
      m.ball(0.02, '#FFFFFF', { p: [sx * 0.14 + 0.02, 0.75, 0.47] }, 6);
      m.cone(0.07, 0.2, accent, { p: [sx * 0.2, 1.0, 0], r: [0, 0, -sx * 0.4] }, 8);
      m.ball(0.05, '#FF8A80', { p: [sx * 0.26, 0.6, 0.3] }, 6);
    }
    m.torus(0.06, 0.018, '#2B2D42', { p: [0, 0.58, 0.38], r: [0, 0, Math.PI] }, 10);
  });

export const trayGeo = () =>
  model('tray', (m) => {
    m.box(0.5, 0.025, 0.36, '#90A4AE');
    m.box(0.52, 0.04, 0.02, '#78909C', { p: [0, 0.015, 0.18] });
    m.box(0.52, 0.04, 0.02, '#78909C', { p: [0, 0.015, -0.18] });
  });

/** Small floating icons above the shop pads. */
export const padIconGeo = (kind: string, theme: VenueTheme) =>
  model(`padicon:${kind}:${theme.brand}`, (m) => {
    switch (kind) {
      case 'table':
        m.box(0.5, 0.05, 0.36, WOOD, { p: [0, 0.32, 0] });
        m.box(0.05, 0.3, 0.05, WOOD_DARK, { p: [0, 0.15, 0] });
        m.box(0.3, 0.03, 0.3, WOOD_DARK, { p: [0, 0.015, 0] });
        break;
      case 'tier':
        m.ball(0.12, '#FFC93C', { p: [0, 0.3, 0] }, 10);
        for (let i = 0; i < 5; i++)
          m.cone(0.07, 0.22, '#FFC93C', { p: [Math.cos((i / 5) * Math.PI * 2) * 0.16, 0.3 + Math.sin((i / 5) * Math.PI * 2) * 0.16, 0], r: [0, 0, (i / 5) * Math.PI * 2 - Math.PI / 2] }, 6);
        break;
      case 'cook':
        m.cyl(0.16, 0.15, 0.18, '#FFFFFF', { p: [0, 0.1, 0] }, 12);
        m.ball(0.2, '#FFFFFF', { p: [0, 0.26, 0] }, 12);
        break;
      case 'waiter':
        m.box(0.4, 0.025, 0.28, '#90A4AE', { p: [0, 0.2, 0] });
        m.cyl(0.04, 0.04, 0.2, '#B0BEC5', { p: [0, 0.1, 0] }, 8);
        m.dome(0.12, '#ECEFF1', { p: [0, 0.22, 0] }, 12);
        break;
      case 'host':
        m.box(0.3, 0.4, 0.04, '#FFFFFF', { p: [0, 0.25, 0] });
        m.box(0.24, 0.03, 0.05, theme.brand, { p: [0, 0.35, 0] });
        m.box(0.24, 0.03, 0.05, '#90A4AE', { p: [0, 0.27, 0] });
        m.box(0.24, 0.03, 0.05, '#90A4AE', { p: [0, 0.19, 0] });
        break;
      case 'busser':
        m.box(0.36, 0.08, 0.22, '#4FC3F7', { p: [0, 0.2, 0] });
        m.ball(0.06, '#E1F5FE', { p: [0.1, 0.28, 0] }, 8);
        m.ball(0.05, '#E1F5FE', { p: [-0.06, 0.3, 0.04] }, 8);
        break;
      case 'tray':
        m.box(0.5, 0.025, 0.36, '#90A4AE', { p: [0, 0.15, 0] });
        m.box(0.12, 0.08, 0.12, '#FFC93C', { p: [-0.1, 0.2, 0] });
        m.box(0.12, 0.08, 0.12, '#FF7043', { p: [0.1, 0.2, 0] });
        break;
      case 'decor':
        m.cyl(0.12, 0.09, 0.18, '#D88C5A', { p: [0, 0.09, 0] }, 10);
        m.ball(0.18, '#43A047', { p: [0, 0.32, 0] }, 10);
        break;
      case 'takeaway':
        m.box(0.3, 0.36, 0.2, '#C8A27A', { p: [0, 0.18, 0] });
        m.box(0.305, 0.08, 0.205, theme.brand, { p: [0, 0.22, 0] });
        m.torus(0.08, 0.015, '#B08A62', { p: [0, 0.4, 0] }, 10);
        break;
      case 'expand':
        m.box(0.08, 0.5, 0.4, theme.wall, { p: [0, 0.25, 0] });
        m.box(0.3, 0.06, 0.06, theme.accent, { p: [0.2, 0.25, 0] });
        m.cone(0.09, 0.16, theme.accent, { p: [0.4, 0.25, 0], r: [0, 0, -Math.PI / 2] }, 8);
        m.box(0.3, 0.06, 0.06, theme.accent, { p: [-0.2, 0.25, 0] });
        m.cone(0.09, 0.16, theme.accent, { p: [-0.4, 0.25, 0], r: [0, 0, Math.PI / 2] }, 8);
        break;
      case 'next':
        m.box(0.5, 0.36, 0.4, '#FFFFFF', { p: [0, 0.18, 0] });
        m.cone(0.4, 0.26, theme.accent, { p: [0, 0.49, 0], r: [0, Math.PI / 4, 0] }, 4);
        m.box(0.14, 0.22, 0.02, theme.brand, { p: [0, 0.11, 0.21] });
        break;
      default:
        m.ball(0.15, theme.accent, { p: [0, 0.2, 0] }, 10);
    }
  });

// ---------------------------------------------------------------- the pass: what a machine needs and what it made

/** A steel ledge along the front of a machine, at counter height, where its plates sit. */
export function passShelfGeo(width: number): BufferGeometry {
  return model(`pass:${width}`, (m) => {
    m.box(width, 0.05, 0.42, STEEL, { p: [0, 1.0, 0] });
    m.box(width, 0.08, 0.03, STEEL_DARK, { p: [0, 0.99, 0.21] });
    for (const x of [-width / 2 + 0.08, width / 2 - 0.08]) m.box(0.05, 0.22, 0.05, STEEL_DARK, { p: [x, 0.88, 0.12] });
  });
}

/**
 * One place on the pass. Orange plates wait for an ingredient, green ones hold something ready to take: a child counts
 * empty and full plates instead of reading numbers.
 */
export function slotPlateGeo(kind: 'in' | 'out'): BufferGeometry {
  return model(`slot:${kind}`, (m) => {
    const rim = kind === 'in' ? '#FFB74D' : '#66BB6A';
    const face = kind === 'in' ? '#FFE0B2' : '#C8E6C9';
    m.cyl(0.135, 0.12, 0.03, rim, { p: [0, 0.015, 0] }, 18);
    m.cyl(0.11, 0.11, 0.032, face, { p: [0, 0.018, 0] }, 18);
  });
}

/** A fat arrow pointing to +x: "this becomes that". */
export function arrowGeo(color = '#FFFFFF'): BufferGeometry {
  return model(`arrow:${color}`, (m) => {
    m.box(0.16, 0.06, 0.07, color, { p: [-0.05, 0, 0] });
    m.cone(0.09, 0.14, color, { p: [0.09, 0, 0], r: [0, 0, -Math.PI / 2] }, 4);
  });
}

/** The recipe board over a machine. */
export function recipeBoardGeo(width: number, theme: VenueTheme): BufferGeometry {
  return model(`board:${width}:${theme.brand}`, (m) => {
    m.box(width + 0.1, 0.62, 0.05, theme.brand, { p: [0, 0, -0.01] });
    m.box(width, 0.52, 0.06, '#263238', { p: [0, 0, 0] });
    for (const x of [-width / 2 + 0.15, width / 2 - 0.15]) m.box(0.02, 0.5, 0.02, STEEL_DARK, { p: [x, 0.5, -0.03] });
  });
}
