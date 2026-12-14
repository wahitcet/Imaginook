import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * A tiny low-poly modelling kit. A model is built from boxes, cylinders, spheres and the like, each with its own
 * color, then merged into ONE geometry with vertex colors: a whole table with its chairs is one draw call, which
 * keeps the scene smooth on modest phones. Models are cached by key and live as long as the app.
 */

export type V3 = [number, number, number];

type PartOpts = { p?: V3; r?: V3; s?: V3 };

export class Model {
  private parts: BufferGeometry[] = [];

  private add(g: BufferGeometry, color: string, o: PartOpts) {
    const m = new Matrix4().compose(new Vector3(...(o.p ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(o.r ?? [0, 0, 0]))), new Vector3(...(o.s ?? [1, 1, 1])));
    // Indexed and non-indexed geometries cannot be merged together: make everything non-indexed.
    const geo = (g.index ? g.toNonIndexed() : g).applyMatrix4(m);
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
    const c = new Color(color);
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new BufferAttribute(colors, 3));
    this.parts.push(geo);
    if (geo !== g) g.dispose();
    return this;
  }

  /** Box of size w×h×d; p is its center. */
  box(w: number, h: number, d: number, color: string, o: PartOpts = {}) {
    return this.add(new BoxGeometry(w, h, d), color, o);
  }
  /** Cylinder (or a cone cut short) standing up; p is its center. */
  cyl(rTop: number, rBottom: number, h: number, color: string, o: PartOpts = {}, seg = 14) {
    return this.add(new CylinderGeometry(rTop, rBottom, h, seg), color, o);
  }
  ball(r: number, color: string, o: PartOpts = {}, seg = 12) {
    return this.add(new SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), color, o);
  }
  /** Top half of a ball, flat side down at p. */
  dome(r: number, color: string, o: PartOpts = {}, seg = 12) {
    return this.add(new SphereGeometry(r, seg, Math.max(4, Math.round(seg / 2)), 0, Math.PI * 2, 0, Math.PI / 2), color, o);
  }
  cone(r: number, h: number, color: string, o: PartOpts = {}, seg = 12) {
    return this.add(new ConeGeometry(r, h, seg), color, o);
  }
  capsule(r: number, len: number, color: string, o: PartOpts = {}) {
    return this.add(new CapsuleGeometry(r, len, 4, 10), color, o);
  }
  torus(r: number, tube: number, color: string, o: PartOpts = {}, seg = 16) {
    return this.add(new TorusGeometry(r, tube, 8, seg), color, o);
  }

  build(): BufferGeometry {
    const g = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    g.computeBoundingSphere();
    return g;
  }
}

const cache = new Map<string, BufferGeometry>();

/** The model for `key`, built once by `make`. */
export function model(key: string, make: (m: Model) => void): BufferGeometry {
  let g = cache.get(key);
  if (!g) {
    const m = new Model();
    make(m);
    g = m.build();
    cache.set(key, g);
  }
  return g;
}

/** The one material every merged model uses: soft matte light, colors from the vertices. */
export const VERTEX_MAT = new MeshLambertMaterial({ vertexColors: true });

const flat = new Map<string, MeshLambertMaterial>();
/** A plain matte material of one color, for the few meshes that are not merged models. */
export function matte(color: string) {
  let m = flat.get(color);
  if (!m) {
    m = new MeshLambertMaterial({ color });
    flat.set(color, m);
  }
  return m;
}

/** Soft round shadow under things standing on the floor. Cheaper and calmer than real shadow maps. */
export const SHADOW_GEO = new CircleGeometry(1, 20);
export const SHADOW_MAT = new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.16, depthWrite: false });

export const UNIT_BOX = new BoxGeometry(1, 1, 1);
export const UNIT_CYL = new CylinderGeometry(1, 1, 1, 24);
export const UNIT_DISC = new CircleGeometry(1, 32);
export const RING_MAT = (color: string) => {
  const key = `ring:${color}`;
  let m = flat.get(key);
  if (!m) {
    m = new MeshLambertMaterial({ color, side: DoubleSide });
    flat.set(key, m);
  }
  return m;
};
