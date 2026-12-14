/* eslint-disable react/no-unknown-property -- three.js props (react-three-fiber), not DOM attributes */
import { useFrame } from '@react-three/fiber';
import { memo, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, type BufferGeometry } from 'three';

import type { CreatureLook } from '@/creatures/types';
import { matte, SHADOW_GEO, SHADOW_MAT, UNIT_BOX, UNIT_CYL, VERTEX_MAT } from '../world3d/kit';
import {
  bagGeo,
  coinGeo,
  counterGeo,
  dirtyPlateGeo,
  dishGeo,
  heroGeo,
  kitchenWallGeo,
  lampGeo,
  limbGeo,
  machineGeo,
  padIconGeo,
  personBodyGeo,
  pictureGeo,
  plantGeo,
  registerGeo,
  tableGeo,
  takeawayGeo,
  trashGeo,
  trayGeo,
  treeGeo,
  arrowGeo,
  passShelfGeo,
  recipeBoardGeo,
  slotPlateGeo,
} from './models';
import type { Customer, DinerSim, Machine, Pad, Sfx, Staff, Table, Vec, Walker } from './sim';
import { DOOR, IN_MAX, KITCHEN_Z, MACHINE_X, MACHINES, REGISTER, ROOM_D, ROOM_WIDTHS, TABLE_SLOTS, TAKEAWAY, TRASH, type DishId, type ItemId, type MachineId, type VenueTheme } from './venues';

/**
 * The restaurant in 3D (react-three-fiber). Every piece moves itself each frame from the sim's objects; what a
 * piece looks like (how many buns on the counter, which table look) is read through `useSel`, so only that piece
 * re-renders.
 */

/** A value read from the sim every frame; the component re-renders only when it changes. */
export function useSel<T extends string | number | boolean>(read: () => T): T {
  const [value, setValue] = useState(read);
  const last = useRef(value);
  useFrame(() => {
    const next = read();
    if (next !== last.current) {
      last.current = next;
      setValue(next);
    }
  });
  return value;
}

export const smooth = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
export const angleTo = (from: number, to: number) => {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const splitItems = <T extends string>(key: string) => (key ? (key.split(',') as T[]) : []);

export function Shadow({ r, x = 0, z = 0 }: { r: number; x?: number; z?: number }) {
  return <mesh geometry={SHADOW_GEO} material={SHADOW_MAT} rotation-x={-Math.PI / 2} position={[x, 0.012, z]} scale={r} />;
}

export function Geo({ geo, ...rest }: { geo: BufferGeometry } & Record<string, unknown>) {
  return <mesh geometry={geo} material={VERTEX_MAT} {...rest} />;
}

/** Grows a group from nothing when it first appears. */
export function usePop(rate = 3) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (ref.current && ref.current.scale.x < 1) ref.current.scale.setScalar(Math.min(1, ref.current.scale.x + dt * rate));
  });
  return ref;
}

// ---------------------------------------------------------------- driver and camera

export function Driver({ sim, stick, paused, onSfx }: { sim: DinerSim; stick: MutableRefObject<Vec>; paused: MutableRefObject<boolean>; onSfx: (e: Sfx) => void }) {
  useFrame((_, dt) => {
    if (paused.current) return;
    sim.step(Math.min(dt, 0.05), stick.current);
    for (const e of sim.drain()) onSfx(e);
  });
  return null;
}

export function CameraRig({ sim }: { sim: DinerSim }) {
  const at = useRef({ x: 0, z: sim.hero.z });
  useFrame(({ camera, size }, dt) => {
    const h = sim.hero;
    const k = smooth(dt, 4);
    // A tall phone screen sees little from side to side: pull back and widen the view so the room still fits.
    const aspect = size.width / size.height;
    const far = aspect < 1 ? Math.min(1.45, 0.66 / aspect) : 1;
    const fov = aspect < 1 ? 48 : 40;
    if (camera instanceof PerspectiveCamera && camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const reach = Math.max(0, sim.roomW / 2 - 3.4);
    at.current.x += (Math.max(-reach, Math.min(reach, h.x * 0.8)) - at.current.x) * k;
    // On a tall screen the camera already sees past the door; stop it earlier so the road does not fill the bottom.
    at.current.z += (Math.max(-3.6, Math.min(aspect < 1 ? 2.4 : 4.8, h.z)) - at.current.z) * k;
    camera.position.set(at.current.x, 11.5 * far, at.current.z + 8.6 * far);
    camera.lookAt(at.current.x, 0, at.current.z + 0.6);
  });
  return null;
}

export function Lights() {
  return (
    <>
      <hemisphereLight args={['#FFFFFF', '#B9A88F', 1.9]} />
      <directionalLight position={[5, 12, 7]} intensity={2.1} />
      <ambientLight intensity={0.35} />
    </>
  );
}

// ---------------------------------------------------------------- the room

const tileMatrix = new Matrix4();
const MAX_COLS = ROOM_WIDTHS[ROOM_WIDTHS.length - 1];

function Floor({ theme, width }: { theme: VenueTheme; width: number }) {
  const a = useRef<InstancedMesh>(null);
  const b = useRef<InstancedMesh>(null);
  const half = Math.ceil((MAX_COLS * ROOM_D) / 2);
  useLayoutEffect(() => {
    let ia = 0;
    let ib = 0;
    for (let i = 0; i < width; i++)
      for (let j = 0; j < ROOM_D; j++) {
        tileMatrix.makeScale(0.98, 0.04, 0.98).setPosition(-width / 2 + 0.5 + i, -0.02, -ROOM_D / 2 + 0.5 + j);
        if ((i + j) % 2 === 0) a.current?.setMatrixAt(ia++, tileMatrix);
        else b.current?.setMatrixAt(ib++, tileMatrix);
      }
    for (const [mesh, n] of [
      [a.current, ia],
      [b.current, ib],
    ] as const) {
      if (!mesh) continue;
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }, [width]);
  return (
    <>
      <mesh geometry={UNIT_BOX} material={matte(theme.floor[1])} scale={[width, 0.03, ROOM_D]} position={[0, -0.035, 0]} />
      <instancedMesh ref={a} args={[UNIT_BOX, matte(theme.floor[0]), half]} />
      <instancedMesh ref={b} args={[UNIT_BOX, matte(theme.floor[1]), half]} />
    </>
  );
}

const Room = memo(function Room({ theme, decor, tier, width, takeaway }: { theme: VenueTheme; decor: boolean; tier: number; width: number; takeaway: boolean }) {
  const wallH = 3;
  const wall = matte(theme.wall);
  const trim = matte(theme.wallTrim);
  const frontZ = ROOM_D / 2;
  const doorW = 2.2;
  const sideW = (width - doorW) / 2;
  const kitchenFloorD = KITCHEN_Z + ROOM_D / 2 + 0.3;
  const lampXs = TABLE_SLOTS.filter((s) => Math.abs(s.x) < width / 2).map((s) => s);
  return (
    <group>
      {/* Outside: grass, a sidewalk, the road and trees. */}
      <mesh geometry={UNIT_BOX} material={matte('#8BCB5B')} scale={[140, 0.05, 80]} position={[0, -0.09, 0]} />
      <mesh geometry={UNIT_BOX} material={matte('#E3DDD2')} scale={[120, 0.04, 3.4]} position={[0, -0.06, frontZ + 2]} />
      <mesh geometry={UNIT_BOX} material={matte('#6D6E73')} scale={[120, 0.04, 6]} position={[0, -0.07, frontZ + 6.6]} />
      {[-1, 1].flatMap((sx) =>
        [0, 1, 2].map((i) => (
          <group key={`${sx}:${i}`} position={[sx * (width / 2 + 2.2 + i * 1.6), 0, i === 2 ? -3 : frontZ + 1.2 - i * 3]}>
            <Shadow r={0.9} />
            <Geo geo={treeGeo()} />
          </group>
        )),
      )}
      <Floor theme={theme} width={width} />
      {/* Walls: back and sides full height, the front low so the camera sees in. */}
      <mesh geometry={UNIT_BOX} material={wall} scale={[width + 0.6, wallH, 0.3]} position={[0, wallH / 2, -ROOM_D / 2 - 0.15]} />
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh geometry={UNIT_BOX} material={wall} scale={[0.3, wallH, ROOM_D]} position={[sx * (width / 2 + 0.15), wallH / 2, 0]} />
          <mesh geometry={UNIT_BOX} material={trim} scale={[0.34, 0.5, ROOM_D]} position={[sx * (width / 2 + 0.14), 0.25, 0]} />
          <mesh geometry={UNIT_BOX} material={wall} scale={[sideW, 0.9, 0.3]} position={[sx * (doorW / 2 + sideW / 2), 0.45, frontZ + 0.15]} />
          <mesh geometry={UNIT_BOX} material={trim} scale={[sideW, 0.12, 0.36]} position={[sx * (doorW / 2 + sideW / 2), 0.92, frontZ + 0.15]} />
          {/* Door posts; the sign over the door is thin so it never hides the floor from the camera. */}
          <mesh geometry={UNIT_BOX} material={trim} scale={[0.2, 2.6, 0.3]} position={[sx * (doorW / 2 + 0.1), 1.3, frontZ + 0.15]} />
        </group>
      ))}
      <mesh geometry={UNIT_BOX} material={matte(theme.brand)} scale={[doorW + 0.6, 0.32, 0.36]} position={[0, 2.5, frontZ + 0.15]} />
      <mesh geometry={UNIT_BOX} material={matte('#FFFFFF')} scale={[doorW, 0.12, 0.38]} position={[0, 2.5, frontZ + 0.15]} />
      <mesh geometry={UNIT_BOX} material={matte(theme.wallTrim)} scale={[1.6, 0.02, 0.9]} position={[0, 0.005, DOOR.z - 0.1]} />

      {/* Kitchen: white floor, tiled wall with hood and shelves, counters on both sides of the machines. */}
      <mesh geometry={UNIT_BOX} material={matte('#ECEFF1')} scale={[width, 0.03, kitchenFloorD]} position={[0, 0.002, -ROOM_D / 2 + kitchenFloorD / 2]} />
      {Array.from({ length: Math.floor(width / 1.2) }, (_, i) => (
        <mesh key={i} geometry={UNIT_BOX} material={matte('#CFD8DC')} scale={[0.02, 0.031, kitchenFloorD]} position={[-width / 2 + 0.6 + i * 1.2, 0.003, -ROOM_D / 2 + kitchenFloorD / 2]} />
      ))}
      <Geo geo={kitchenWallGeo(theme, width)} position={[0, 0, -ROOM_D / 2 + 0.03]} />
      {[-1, 1].map((sx) => {
        const inner = MACHINE_X[MACHINE_X.length - 1] + 1.2;
        const w = width / 2 - inner;
        return w > 0.2 ? <Geo key={sx} geo={counterGeo(theme, w)} position={[sx * (inner + w / 2), 0, KITCHEN_Z - 0.25]} /> : null;
      })}

      <group position={[REGISTER.x, 0, REGISTER.z]}>
        <Shadow r={0.8} />
        <Geo geo={registerGeo(theme)} />
      </group>
      {takeaway && (
        <group position={[TAKEAWAY.x, 0, TAKEAWAY.z]}>
          <Geo geo={takeawayGeo(theme)} />
        </group>
      )}
      <group position={[TRASH.x, 0, TRASH.z]}>
        <Shadow r={0.35} />
        <Geo geo={trashGeo()} />
      </group>
      {decor && (
        <>
          {[
            [-width / 2 + 0.6, ROOM_D / 2 - 0.7, true],
            [width / 2 - 0.6, ROOM_D / 2 - 0.7, true],
            [-width / 2 + 0.6, -1.4, false],
            [width / 2 - 0.6, -1.4, false],
            [-width / 2 + 0.6, 1.7, false],
            [width / 2 - 0.6, 1.7, false],
          ].map(([x, z, big], i) => (
            <group key={i} position={[x as number, 0, z as number]}>
              <Shadow r={0.3} />
              <Geo geo={plantGeo(big as boolean)} />
            </group>
          ))}
          {[-1, 1].map((sx) => (
            <Geo key={sx} geo={pictureGeo(theme.accent)} position={[sx * (width / 2 - 0.02), 1.9, 3.2]} rotation-y={-sx * (Math.PI / 2)} />
          ))}
        </>
      )}
      {tier >= 1 && lampXs.map((s) => <Geo key={`${s.x}:${s.z}`} geo={lampGeo(theme)} position={[s.x, 2.9, s.z]} />)}
    </group>
  );
});

export function RoomFor({ sim, theme }: { sim: DinerSim; theme: VenueTheme }) {
  const decor = useSel(() => sim.decor);
  const tier = useSel(() => sim.tier);
  const width = useSel(() => sim.roomW);
  const takeaway = useSel(() => sim.takeaway.open);
  return <Room theme={theme} decor={decor} tier={tier} width={width} takeaway={takeaway} />;
}

// ---------------------------------------------------------------- kitchen

const FLAMES = new Set<MachineId>(['grill', 'steakGrill', 'pizzaOven']);
const STEAM = new Set<MachineId>(['fryer', 'donutFryer', 'soupPot', 'saucePan', 'coffee']);
const OVENS = new Set<MachineId>(['bunOven', 'cakeOven', 'cookieOven', 'pizzaOven']);
const STEAM_MAT = new MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.45, depthWrite: false });
const FLAME_MATS = ['#FF6D00', '#FFAB00', '#FF3D00'].map((c) => new MeshBasicMaterial({ color: c }));

/** Flames under a grill, steam over a fryer, a pulsing glow in an oven: only while the machine is working. */
function MachineFx({ m }: { m: Machine }) {
  const g = useRef<Group>(null);
  const parts = useRef<(Mesh | null)[]>([]);
  const glowMesh = useRef<Mesh>(null);
  const [glow] = useState(() => new MeshBasicMaterial({ color: '#FFB74D', transparent: true, opacity: 0.6 }));
  useFrame(({ clock }) => {
    const working = m.t > 0;
    const t = clock.elapsedTime;
    if (g.current) g.current.visible = working || FLAMES.has(m.id);
    parts.current.forEach((p, i) => {
      if (!p) return;
      if (STEAM.has(m.id)) {
        const k = (t * 0.6 + i / 3) % 1;
        p.position.set(-0.3 + i * 0.3, 1.5 + k * 0.9, -0.05);
        p.scale.setScalar(0.08 + k * 0.14);
        p.visible = working;
      } else if (FLAMES.has(m.id)) {
        const k = 0.6 + Math.abs(Math.sin(t * 9 + i * 2)) * (working ? 0.8 : 0.3);
        p.scale.set(0.05, 0.12 * k, 0.05);
      }
    });
    const lit = glowMesh.current?.material;
    if (lit instanceof MeshBasicMaterial) lit.opacity = working ? 0.45 + Math.sin(t * 6) * 0.25 : 0.15;
  });
  const flameSpots = m.id === 'pizzaOven' ? [-0.12, 0, 0.12] : [-0.5, -0.25, 0, 0.25, 0.5];
  return (
    <group ref={g}>
      {STEAM.has(m.id) && [0, 1, 2].map((i) => <mesh key={i} ref={(r) => void (parts.current[i] = r)} geometry={SHADOW_GEO} material={STEAM_MAT} rotation-x={-0.3} />)}
      {FLAMES.has(m.id) &&
        flameSpots.map((x, i) => (
          <mesh
            key={i}
            ref={(r) => void (parts.current[i] = r)}
            geometry={UNIT_CYL}
            material={FLAME_MATS[i % 3]}
            position={m.id === 'pizzaOven' ? [x, 1.24, 0.3] : [x, 1.08, 0.31]}
            scale={[0.05, 0.12, 0.05]}
          />
        ))}
      {OVENS.has(m.id) && m.id !== 'pizzaOven' && <mesh ref={glowMesh} geometry={UNIT_BOX} material={glow} position={[0, 1.36, 0.325]} scale={[0.86, 0.33, 0.01]} />}
    </group>
  );
}

/** Machine body scale: wider and a little taller than the plain counters, so the kitchen is the star. */
const MACHINE_SCALE: [number, number, number] = [1.28, 1.08, 1.2];
const SLOT_STEP = 0.27;
const ARROW_GAP = 0.3;

/** x positions of the pass plates: ingredients on the left, an arrow, then what is ready. */
function passLayout(inN: number, outN: number) {
  const gap = inN > 0 ? ARROW_GAP : 0;
  const total = (inN + outN - 1) * SLOT_STEP + gap;
  const x0 = -total / 2;
  const ins = Array.from({ length: inN }, (_, i) => x0 + i * SLOT_STEP);
  const outs = Array.from({ length: outN }, (_, i) => x0 + (inN + i) * SLOT_STEP + gap);
  const arrowX = x0 + (inN - 1) * SLOT_STEP + (SLOT_STEP + gap) / 2;
  return { ins, outs, arrowX, width: Math.min(2.36, total + 0.42) };
}

function MachineView({ m, theme }: { m: Machine; theme: VenueTheme }) {
  const out = useSel(() => m.out);
  const input = useSel(() => m.input);
  const pop = usePop();
  const bar = useRef<Mesh>(null);
  const making = useRef<Group>(null);
  const showMaking = !OVENS.has(m.id) && m.id !== 'fridge';
  const inItem = m.def.in;
  const lay = passLayout(inItem ? IN_MAX : 0, m.def.max);
  useFrame(() => {
    if (bar.current) {
      bar.current.scale.x = Math.max(0.001, m.t) * 1.3;
      bar.current.position.x = -0.65 + (m.t * 1.3) / 2;
    }
    if (making.current) {
      making.current.visible = m.t > 0;
      making.current.scale.setScalar(0.5 + m.t * 0.9);
    }
  });
  return (
    <group ref={pop} position={[m.x, 0, KITCHEN_Z - 0.45]} scale={0.01}>
      <Shadow r={1.25} />
      <Geo geo={machineGeo(m.id, theme)} scale={MACHINE_SCALE} />
      <group scale={MACHINE_SCALE}>
        <MachineFx m={m} />
      </group>
      {/* The pass in front: orange plates for ingredients, green plates for what is ready. */}
      <group position={[0, 0, 0.83]}>
        <Geo geo={passShelfGeo(lay.width)} />
        {lay.ins.map((x, i) => (
          <group key={`i${i}`} position={[x, 1.03, 0]}>
            <Geo geo={slotPlateGeo('in')} />
            {inItem && i < input && <Geo geo={dishGeo(inItem)} position={[0, 0.035, 0]} scale={1.15} />}
          </group>
        ))}
        {inItem && <Geo geo={arrowGeo('#455A64')} position={[lay.arrowX, 1.12, 0]} scale={1.1} />}
        {lay.outs.map((x, i) => (
          <group key={`o${i}`} position={[x, 1.03, 0]}>
            <Geo geo={slotPlateGeo('out')} />
            {i < out && <Geo geo={dishGeo(m.def.out)} position={[0, 0.035, 0]} scale={1.15} />}
          </group>
        ))}
      </group>
      {showMaking && (
        <group ref={making} position={[0, 1.32, 0.15]} visible={false}>
          <Geo geo={dishGeo(m.def.out)} scale={1.2} />
        </group>
      )}
      {/* Recipe board: "this → that", with the cooking progress under it. */}
      <group position={[0, 2.62, 0.45]} rotation-x={0.35}>
        <Geo geo={recipeBoardGeo(1.6, theme)} />
        {inItem ? (
          <>
            <Geo geo={dishGeo(inItem)} position={[-0.48, -0.1, 0.05]} rotation-x={0.6} scale={2.1} />
            <Geo geo={arrowGeo('#FFFFFF')} position={[0, 0, 0.06]} scale={1.3} />
            <Geo geo={dishGeo(m.def.out)} position={[0.48, -0.1, 0.05]} rotation-x={0.6} scale={2.1} />
          </>
        ) : (
          <Geo geo={dishGeo(m.def.out)} position={[0, -0.1, 0.05]} rotation-x={0.6} scale={2.4} />
        )}
        <mesh geometry={UNIT_BOX} material={matte('#11181C')} scale={[1.36, 0.09, 0.04]} position={[0, -0.4, 0.02]} />
        <mesh ref={bar} geometry={UNIT_BOX} material={matte('#3DDC97')} scale={[0.01, 0.07, 0.05]} position={[-0.65, -0.4, 0.03]} />
      </group>
    </group>
  );
}

/** Plain counter where a machine is not bought yet. */
function EmptySlot({ x, theme }: { x: number; theme: VenueTheme }) {
  return <Geo geo={counterGeo(theme, 2.4)} position={[x, 0, KITCHEN_Z - 0.25]} />;
}

export function Kitchen({ sim, theme }: { sim: DinerSim; theme: VenueTheme }) {
  const key = useSel(() => sim.machines.map((m) => m.index).join(','));
  const built = new Set(key.split(',').map(Number));
  return (
    <>
      {MACHINE_X.map((x, i) => {
        const m = sim.machines.find((mm) => mm.index === i);
        return built.has(i) && m ? <MachineView key={i} m={m} theme={theme} /> : <EmptySlot key={`e${i}`} x={x} theme={theme} />;
      })}
    </>
  );
}

// ---------------------------------------------------------------- tables and the takeaway window

const SEAT_SPOTS: [number, number][] = [
  [-0.22, -0.12],
  [0.22, 0.12],
  [-0.22, 0.14],
  [0.22, -0.14],
  [0, 0],
  [0, -0.24],
];

function OrderBubble({ order, y = 2.15 }: { order: DishId[]; y?: number }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = y + Math.sin(clock.elapsedTime * 3) * 0.06;
  });
  const w = 0.35 + order.length * 0.36;
  return (
    <group ref={g} position={[0, y, 0]} rotation-x={-0.55}>
      <mesh geometry={UNIT_CYL} material={matte('#FFFFFF')} rotation-x={Math.PI / 2} scale={[w / 2, 0.04, 0.32]} />
      <mesh geometry={UNIT_BOX} material={matte('#FFFFFF')} rotation-z={Math.PI / 4} scale={[0.16, 0.16, 0.04]} position={[0, -0.3, 0]} />
      {order.map((d, i) => (
        <Geo key={i} geo={dishGeo(d)} position={[-(order.length - 1) * 0.18 + i * 0.36, -0.12, 0.08]} rotation-x={0.75} scale={1.25} />
      ))}
    </group>
  );
}

function CoinStack({ n, x, y, z }: { n: number; x: number; y: number; z: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Geo key={i} geo={coinGeo()} position={[x + (i % 2) * 0.16, y + Math.floor(i / 2) * 0.03, z]} />
      ))}
    </>
  );
}

function TableView({ sim, t, theme }: { sim: DinerSim; t: Table; theme: VenueTheme }) {
  const tier = useSel(() => sim.tier);
  const key = useSel(() => `${t.state}|${t.order.join(',')}|${t.served.join(',')}|${t.coins > 0 ? Math.min(6, Math.ceil(t.coins / 6)) : 0}`);
  const pop = usePop();
  const [state, orderStr, servedStr, coinStr] = key.split('|');
  const order = splitItems<DishId>(orderStr);
  const served = splitItems<DishId>(servedStr);
  const top = tier === 0 ? 0.78 : tier === 1 ? 0.8 : 0.79;
  return (
    <group ref={pop} position={[t.x, 0, t.z]} scale={0.01}>
      <Shadow r={1.15} />
      <Geo geo={tableGeo(tier, theme)} />
      {state !== 'dirty' && served.map((d, i) => <Geo key={i} geo={dishGeo(d)} position={[SEAT_SPOTS[i % 6][0], top, SEAT_SPOTS[i % 6][1]]} />)}
      {state === 'dirty' && (
        <>
          <Geo geo={dirtyPlateGeo()} position={[-0.25, top, 0]} />
          <Geo geo={dirtyPlateGeo()} position={[0.22, top, 0.08]} />
          {Array.from({ length: Number(coinStr) }, (_, i) => (
            <Geo key={i} geo={coinGeo()} position={[0.02, top + 0.02 + i * 0.03, -0.2]} />
          ))}
        </>
      )}
      {state === 'order' && order.length > 0 && <OrderBubble order={order} />}
    </group>
  );
}

export function Tables({ sim, theme }: { sim: DinerSim; theme: VenueTheme }) {
  const n = useSel(() => sim.tables.length);
  return (
    <>
      {sim.tables.slice(0, n).map((t) => (
        <TableView key={t.slot} sim={sim} t={t} theme={theme} />
      ))}
    </>
  );
}

export function TakeawayView({ sim }: { sim: DinerSim }) {
  const ta = sim.takeaway;
  const key = useSel(() => `${ta.open}|${ta.customer !== null ? ta.order.join(',') : ''}|${Math.min(8, Math.ceil(ta.coins / 6))}`);
  const [open, orderStr, coins] = key.split('|');
  if (open !== 'true') return null;
  const order = splitItems<DishId>(orderStr);
  return (
    <group position={[TAKEAWAY.x, 0, TAKEAWAY.z]}>
      <CoinStack n={Number(coins)} x={-0.6} y={1.02} z={0} />
      {order.length > 0 && <OrderBubble order={order} y={2.9} />}
    </group>
  );
}

// ---------------------------------------------------------------- people

type PersonKind = 'guest' | 'cook' | 'waiter' | 'host' | 'busser';

function Person({
  w,
  shirt,
  skin,
  hair,
  kind,
  theme,
  seated,
  carry,
  bag,
}: {
  w: Walker;
  shirt: string;
  skin: string;
  hair: string;
  kind: PersonKind;
  theme: VenueTheme;
  seated?: () => boolean;
  carry?: () => ItemId[];
  bag?: () => boolean;
}) {
  const g = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  // Each person starts their step at a different point, so a group does not walk in lockstep.
  const phase = useRef((w.x * 7.3 + w.z * 3.1) % 6);
  const pants = kind === 'guest' ? '#37474F' : '#263238';
  const carryKey = useSel(() => (carry ? carry().join(',') : ''));
  const hasBag = useSel(() => (bag ? bag() : false));
  const items = splitItems<ItemId>(carryKey);
  useFrame((_, dt) => {
    const grp = g.current;
    if (!grp) return;
    const sit = seated?.() ?? false;
    if (w.moving) phase.current += dt * 11;
    const swing = w.moving ? Math.sin(phase.current) * 0.7 : 0;
    grp.position.set(w.x, sit ? 0.1 : w.moving ? Math.abs(Math.sin(phase.current)) * 0.05 : 0, w.z);
    grp.rotation.y += angleTo(grp.rotation.y, w.face) * smooth(dt, 12);
    if (legL.current && legR.current) {
      legL.current.rotation.x = sit ? -Math.PI / 2 : swing;
      legR.current.rotation.x = sit ? -Math.PI / 2 : -swing;
    }
    if (armL.current && armR.current) {
      const hold = items.length > 0;
      armL.current.rotation.x = hold ? -1.3 : -swing * 0.8;
      armR.current.rotation.x = hold ? -1.3 : hasBag ? -0.3 : swing * 0.8;
    }
  });
  return (
    <group ref={g}>
      <Shadow r={0.3} />
      <Geo geo={personBodyGeo(shirt, skin, hair, kind, theme.brand)} />
      <group ref={legL} position={[-0.09, 0.44, 0]}>
        <Geo geo={limbGeo(pants, 0.26)} />
      </group>
      <group ref={legR} position={[0.09, 0.44, 0]}>
        <Geo geo={limbGeo(pants, 0.26)} />
      </group>
      <group ref={armL} position={[-0.24, 0.95, 0]}>
        <Geo geo={limbGeo(shirt, 0.24)} />
      </group>
      <group ref={armR} position={[0.24, 0.95, 0]}>
        <Geo geo={limbGeo(shirt, 0.24)} />
        {hasBag && <Geo geo={bagGeo(theme)} position={[0.02, -0.62, 0.05]} />}
      </group>
      {items.length > 0 && (
        <group position={[0, 0.95, 0.38]}>
          <Geo geo={trayGeo()} scale={0.7} />
          {items.map((d, i) => (
            <Geo key={i} geo={dishGeo(d)} position={[i % 2 ? 0.09 : -0.09, 0.02 + Math.floor(i / 2) * 0.12, 0]} />
          ))}
        </group>
      )}
    </group>
  );
}

function Heart({ c }: { c: Customer }) {
  const g = useRef<Group>(null);
  useFrame(() => {
    if (!g.current) return;
    g.current.visible = c.happy > 0;
    g.current.position.set(c.x, 1.75 + (1.6 - c.happy) * 0.4, c.z);
  });
  return (
    <group ref={g} visible={false}>
      <mesh geometry={UNIT_CYL} material={matte('#FF4D7D')} scale={[0.09, 0.05, 0.09]} position={[-0.07, 0, 0]} rotation-x={Math.PI / 2} />
      <mesh geometry={UNIT_CYL} material={matte('#FF4D7D')} scale={[0.09, 0.05, 0.09]} position={[0.07, 0, 0]} rotation-x={Math.PI / 2} />
      <mesh geometry={UNIT_BOX} material={matte('#FF4D7D')} scale={[0.15, 0.15, 0.05]} position={[0, -0.07, 0]} rotation-z={Math.PI / 4} />
    </group>
  );
}

export function Customers({ sim, theme }: { sim: DinerSim; theme: VenueTheme }) {
  const ids = useSel(() => sim.customers.map((c) => c.id).join(','));
  const list = ids ? ids.split(',').map(Number) : [];
  return (
    <>
      {list.map((id) => {
        const c = sim.customers.find((x) => x.id === id);
        if (!c) return null;
        return (
          <group key={id}>
            <Person w={c} shirt={c.color} skin={c.skin} hair={c.hair} kind="guest" theme={theme} seated={() => c.state === 'seated'} bag={() => c.bag} />
            <Heart c={c} />
          </group>
        );
      })}
    </>
  );
}

const STAFF_LOOK: Record<Staff['kind'], { skin: string; hair: string }> = {
  cook: { skin: '#E0AC86', hair: '#3B2A20' },
  waiter: { skin: '#F5D0B5', hair: '#6B4226' },
  host: { skin: '#C68B5E', hair: '#1E1E1E' },
  busser: { skin: '#FFE0C4', hair: '#B5562A' },
};

export function StaffView({ sim, theme }: { sim: DinerSim; theme: VenueTheme }) {
  const n = useSel(() => sim.staff.length);
  return (
    <>
      {sim.staff.slice(0, n).map((s) => (
        <Person
          key={s.id}
          w={s}
          shirt={s.kind === 'cook' ? '#FFFFFF' : s.kind === 'host' ? '#263238' : theme.brand}
          skin={STAFF_LOOK[s.kind].skin}
          hair={STAFF_LOOK[s.kind].hair}
          kind={s.kind}
          theme={theme}
          carry={() => s.carry}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------- the child's creature

export function Hero({ sim, look }: { sim: DinerSim; look: CreatureLook }) {
  const h = sim.hero;
  const g = useRef<Group>(null);
  const body = useRef<Group>(null);
  const phase = useRef(0);
  const carryKey = useSel(() => h.carry.join(','));
  const full = useSel(() => h.carry.length >= h.tray);
  const items = splitItems<ItemId>(carryKey);
  useFrame(({ clock }, dt) => {
    if (!g.current || !body.current) return;
    if (h.moving) phase.current += dt * 12;
    g.current.position.set(h.x, 0, h.z);
    g.current.rotation.y += angleTo(g.current.rotation.y, h.face) * smooth(dt, 14);
    body.current.position.y = h.moving ? Math.abs(Math.sin(phase.current)) * 0.12 : Math.sin(clock.elapsedTime * 1.7) * 0.015;
    const squash = h.moving ? 1 + Math.sin(phase.current * 2) * 0.05 : 1;
    body.current.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  });
  return (
    <group ref={g}>
      <Shadow r={0.42} />
      <group ref={body}>
        <Geo geo={heroGeo(look.color, look.accent, look.eye)} />
        {items.length > 0 && (
          <group position={[0, 0.62, 0.5]}>
            <Geo geo={trayGeo()} />
            {items.map((d, i) => (
              <Geo key={i} geo={dishGeo(d)} position={[i % 2 ? 0.11 : -0.11, 0.015 + Math.floor(i / 2) * 0.16, (i % 4 < 2 ? 0 : 0.05) - 0.02]} />
            ))}
          </group>
        )}
        {full && <mesh geometry={UNIT_BOX} material={matte('#FF5A5A')} scale={[0.5, 0.12, 0.04]} position={[0, 1.35, 0]} />}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------- shop pads

function PadView({ sim, pad, theme }: { sim: DinerSim; pad: Pad; theme: VenueTheme }) {
  const fill = useRef<Mesh>(null);
  const icon = useRef<Group>(null);
  const root = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const k = pad.paid / pad.cost;
    if (fill.current) fill.current.scale.set(0.58 * Math.sqrt(k) + 0.001, 0.05, 0.58 * Math.sqrt(k) + 0.001);
    if (icon.current) {
      icon.current.position.y = 0.55 + Math.sin(clock.elapsedTime * 2.5 + pad.x) * 0.08;
      icon.current.rotation.y += dt * 1.2;
    }
    if (root.current) {
      const target = sim.onPad === pad ? 1.12 + Math.sin(clock.elapsedTime * 10) * 0.03 : 1;
      root.current.scale.setScalar(root.current.scale.x + (target - root.current.scale.x) * smooth(dt, 10));
    }
  });
  const k = pad.kind;
  const machineOut = k.k === 'machine' ? sim.venue.machines[k.index] : null;
  const iconGeo = machineOut ? dishGeo(MACHINES[machineOut].out) : padIconGeo(k.k === 'staff' ? k.staff : k.k, theme);
  return (
    <group ref={root} position={[pad.x, 0, pad.z]} scale={0.01}>
      <mesh geometry={UNIT_CYL} material={matte('#FFFFFF')} scale={[0.72, 0.04, 0.72]} position={[0, 0.02, 0]} />
      <mesh geometry={UNIT_CYL} material={matte(theme.brand)} scale={[0.64, 0.045, 0.64]} position={[0, 0.025, 0]} />
      <mesh ref={fill} geometry={UNIT_CYL} material={matte('#3DDC97')} scale={[0.001, 0.05, 0.001]} position={[0, 0.03, 0]} />
      <mesh geometry={UNIT_CYL} material={matte('#FFC93C')} scale={[0.12, 0.06, 0.12]} position={[0, 0.035, 0.45]} />
      <group ref={icon} position={[0, 0.55, 0]} scale={machineOut ? 2.2 : 1}>
        <Geo geo={iconGeo} />
      </group>
    </group>
  );
}

export function Pads({ sim, theme }: { sim: DinerSim; theme: VenueTheme }) {
  const ids = useSel(() => sim.visiblePads.map((p) => p.id).join(','));
  const list = ids ? ids.split(',') : [];
  return (
    <>
      {list.map((id) => {
        const pad = sim.pads.find((p) => p.id === id);
        return pad ? <PadView key={id} sim={sim} pad={pad} theme={theme} /> : null;
      })}
    </>
  );
}

// ---------------------------------------------------------------- coins

export function FlyingCoins({ sim }: { sim: DinerSim }) {
  const refs = useRef<(Mesh | null)[]>([]);
  const geo = useMemo(() => coinGeo(), []);
  useFrame(() => {
    const h = sim.hero;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const f = sim.flying[i];
      if (!f || f.t < 0) {
        m.visible = false;
        return;
      }
      m.visible = true;
      const t = f.t;
      m.position.set(f.x + (h.x - f.x) * t, f.y + (1.2 - f.y) * t + Math.sin(t * Math.PI) * 1.2, f.z + (h.z - f.z) * t);
      m.rotation.set(Math.PI / 2, 0, t * 12);
    });
  });
  return (
    <>
      {Array.from({ length: 24 }, (_, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} geometry={geo} material={VERTEX_MAT} visible={false} scale={1.4} />
      ))}
    </>
  );
}

export function RegisterCoins({ sim }: { sim: DinerSim }) {
  const n = useSel(() => Math.min(10, Math.ceil(sim.register / 8)));
  return <CoinStack n={n} x={REGISTER.x + 0.25} y={1.02} z={REGISTER.z} />;
}
