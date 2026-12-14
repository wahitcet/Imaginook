/* eslint-disable react/no-unknown-property -- three.js props (react-three-fiber), not DOM attributes */
import { useFrame } from '@react-three/fiber';
import { memo, useMemo, useRef, type MutableRefObject } from 'react';
import { Group, Mesh, PerspectiveCamera } from 'three';

import type { CreatureLook } from '@/creatures/types';
import { coinGeo, heroGeo, limbGeo, padIconGeo, passShelfGeo, personBodyGeo, slotPlateGeo, treeGeo } from '../diner3d/models';
import { angleTo, Geo, Shadow, smooth, usePop, useSel } from '../diner3d/scene';
import type { VenueTheme } from '../diner3d/venues';
import { matte, UNIT_BOX, UNIT_CYL, VERTEX_MAT } from '../world3d/kit';
import { AREA_D, AREA_WIDTHS, BOOTH, BOOTH_SELL, CART, CART_MAX, GATE, PLAZA, queueSpot, rideExit, SLOTS, STAND, STOCK_MAX, type ParkTheme, type SnackId } from './defs';
import {
  balloonGeo,
  benchGeo,
  binGeo,
  boothGeo,
  bubbleGeo,
  cartGeo,
  fenceGeo,
  flowerBedGeo,
  fountainGeo,
  gateGeo,
  helpIconGeo,
  lampPostGeo,
  litterGeo,
  palmGeo,
  RIDE_LOOKS,
  snackGeo,
  standGeo,
} from './models';
import type { Pad, ParkSim, Ride, Sfx, Staff, Vec, Visitor, Walker } from './sim';

/**
 * The park in react-three-fiber. As in the restaurant, the sim is plain data stepped once per frame by <Driver>;
 * components move their objects from it in useFrame and only re-render when what they show changes.
 */

const splitIds = (key: string) => (key ? key.split(',').map(Number) : []);

export function Driver({ sim, stick, paused, onSfx }: { sim: ParkSim; stick: MutableRefObject<Vec>; paused: MutableRefObject<boolean>; onSfx: (e: Sfx) => void }) {
  useFrame((_, dt) => {
    if (paused.current) return;
    sim.step(Math.min(dt, 0.05), stick.current);
    for (const e of sim.drain()) onSfx(e);
  });
  return null;
}

export function CameraRig({ sim }: { sim: ParkSim }) {
  const at = useRef({ x: sim.hero.x, z: sim.hero.z });
  useFrame(({ camera, size }, dt) => {
    const h = sim.hero;
    const k = smooth(dt, 4);
    const aspect = size.width / size.height;
    const far = aspect < 1 ? Math.min(2, 0.9 / aspect) : 1.25;
    const fov = aspect < 1 ? 50 : 42;
    if (camera instanceof PerspectiveCamera && camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const reach = Math.max(0, sim.areaW / 2 - 4);
    at.current.x += (Math.max(-reach, Math.min(reach, h.x)) - at.current.x) * k;
    at.current.z += (Math.max(-AREA_D / 2 + 4, Math.min(AREA_D / 2 - (aspect < 1 ? 3 : 1), h.z)) - at.current.z) * k;
    camera.position.set(at.current.x, 12.5 * far, at.current.z + 9.5 * far);
    camera.lookAt(at.current.x, 0, at.current.z + 0.4);
  });
  return null;
}

export function Lights() {
  return (
    <>
      <hemisphereLight args={['#FFFFFF', '#9CB98A', 1.9]} />
      <directionalLight position={[6, 14, 8]} intensity={2.2} />
      <ambientLight intensity={0.3} />
    </>
  );
}

// ---------------------------------------------------------------- the ground

/** A flat strip from a to b, w wide, a little above the ground. */
function PathStrip({ a, b, w, color }: { a: Vec; b: Vec; w: number; color: string }) {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  return <mesh geometry={UNIT_BOX} material={matte(color)} scale={[w, 0.03, len + w * 0.6]} position={[(a.x + b.x) / 2, 0.015, (a.z + b.z) / 2]} rotation-y={Math.atan2(b.x - a.x, b.z - a.z)} />;
}

const Ground = memo(function Ground({ theme, width, water, standOpen, decor, rideSlots }: { theme: ParkTheme; width: number; water: boolean; standOpen: boolean; decor: number; rideSlots: string }) {
  const half = width / 2;
  const front = AREA_D / 2;
  const slots = splitIds(rideSlots);
  const sideLen = AREA_D;
  // Trees and palms outside the fence, and a few inside along the edges.
  const outside = useMemo(() => {
    const list: Vec[] = [];
    for (let i = 0; i < 8; i++) list.push({ x: -half - 2.5 - (i % 2) * 1.8, z: -front + 2 + i * 3.1 });
    for (let i = 0; i < 8; i++) list.push({ x: half + 2.5 + (i % 2) * 1.8, z: -front + 2.6 + i * 3.1 });
    for (let i = 0; i < Math.ceil(width / 3.4); i++) list.push({ x: -half + 1 + i * 3.4, z: -front - 2.2 - (i % 2) * 1.5 });
    return list;
  }, [half, front, width]);
  return (
    <group>
      <mesh geometry={UNIT_BOX} material={matte(theme.grass)} scale={[160, 0.05, 120]} position={[0, -0.04, 0]} />
      {/* The street in front, with the sidewalk where visitors arrive. */}
      <mesh geometry={UNIT_BOX} material={matte('#E3DDD2')} scale={[160, 0.04, 4]} position={[0, -0.02, front + 3]} />
      <mesh geometry={UNIT_BOX} material={matte('#6D6E73')} scale={[160, 0.04, 6]} position={[0, -0.02, front + 8]} />
      {Array.from({ length: 24 }, (_, i) => (
        <mesh key={i} geometry={UNIT_BOX} material={matte('#FFFFFF')} scale={[1.6, 0.045, 0.18]} position={[-46 + i * 4, -0.01, front + 8]} />
      ))}
      {/* Inside the fence. */}
      <mesh geometry={UNIT_BOX} material={matte(theme.ground)} scale={[width, 0.04, AREA_D]} position={[0, 0, 0]} />
      {water && (
        <>
          {Array.from({ length: Math.floor(width / 2) }, (_, i) => (
            <mesh key={i} geometry={UNIT_BOX} material={matte('#DCCFB4')} scale={[0.03, 0.041, AREA_D]} position={[-half + 1 + i * 2, 0.001, 0]} />
          ))}
        </>
      )}
      {/* Paths: gate to plaza, plaza to every ride's queue, and to the stand. */}
      <PathStrip a={{ x: GATE.x, z: front }} b={PLAZA} w={2.2} color={theme.path} />
      <mesh geometry={UNIT_CYL} material={matte(theme.path)} scale={[3.2, 0.03, 3.2]} position={[PLAZA.x, 0.016, PLAZA.z]} />
      {slots.map((slot) => {
        const r = 2.4;
        const tail = queueSpot(slot, r, 5);
        const head = queueSpot(slot, r, 0);
        return (
          <group key={slot}>
            <PathStrip a={head} b={tail} w={1.3} color={theme.path} />
            <PathStrip a={tail} b={PLAZA} w={1.3} color={theme.path} />
          </group>
        );
      })}
      {standOpen && <PathStrip a={{ x: STAND.x, z: STAND.z + 4 }} b={PLAZA} w={1.3} color={theme.path} />}
      {/* Fence: sides, back, front with the gate gap and the booth. */}
      {[-1, 1].map((sx) => (
        <Geo key={sx} geo={fenceGeo(theme.fence, sideLen)} position={[sx * half, 0, 0]} rotation-y={Math.PI / 2} />
      ))}
      <Geo geo={fenceGeo(theme.fence, width)} position={[0, 0, -front]} />
      <Geo geo={fenceGeo(theme.fence, half - 5.3)} position={[-(half + 5.3) / 2, 0, front]} />
      <Geo geo={fenceGeo(theme.fence, half - 2.2)} position={[(half + 2.2) / 2, 0, front]} />
      <Geo geo={gateGeo(theme)} position={[GATE.x, 0, front]} />
      <group position={[BOOTH.x, 0, BOOTH.z]}>
        <Shadow r={1.1} />
        <Geo geo={boothGeo(theme)} />
      </group>
      {/* Decoration. */}
      {outside.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <Shadow r={0.9} />
          <Geo geo={water ? palmGeo() : treeGeo()} scale={1 + (i % 3) * 0.15} />
        </group>
      ))}
      {[-1, 1].map((sx) => (
        <group key={`l${sx}`}>
          <Geo geo={lampPostGeo(theme)} position={[sx * 1.6, 0, front - 2.6]} />
          <Geo geo={benchGeo()} position={[sx * 2.4, 0, PLAZA.z - 2]} rotation-y={sx * -Math.PI / 2} />
          <Geo geo={binGeo(theme.brand)} position={[sx * 2.2, 0, front - 4.6]} />
        </group>
      ))}
      {decor >= 1 && (
        <group position={[PLAZA.x, 0, PLAZA.z]}>
          <Shadow r={1.1} />
          <Geo geo={fountainGeo(theme)} />
        </group>
      )}
      {decor >= 2 && (
        <>
          {[-1, 1].map((sx) => (
            <group key={`d${sx}`}>
              <Geo geo={flowerBedGeo()} position={[sx * 3.6, 0, PLAZA.z + 1.2]} />
              <Geo geo={balloonGeo(sx < 0 ? '#FF5A7A' : '#4CC9F0')} position={[sx * 3.6, 0.4, PLAZA.z + 1.2]} />
              <Geo geo={balloonGeo('#FFC93C')} position={[sx * 3.8, 0.5, PLAZA.z + 1.0]} />
            </group>
          ))}
        </>
      )}
    </group>
  );
});

export function GroundFor({ sim }: { sim: ParkSim }) {
  const width = useSel(() => sim.areaW);
  const standOpen = useSel(() => sim.stand.open);
  const decor = useSel(() => sim.decor);
  const rideSlots = useSel(() => sim.rides.map((r) => r.slot).join(','));
  return <Ground theme={sim.park.theme} width={width} water={sim.kind === 'water'} standOpen={standOpen} decor={decor} rideSlots={rideSlots} />;
}

// ---------------------------------------------------------------- the snack stand and cart

/** A row of plates on a shelf: n of max filled with the snack. Green = ready, orange = waiting. */
function PlateRow({ n, max, snack, kind, y, z }: { n: number; max: number; snack: SnackId; kind: 'in' | 'out'; y: number; z: number }) {
  const step = 0.3;
  const x0 = (-(max - 1) * step) / 2;
  return (
    <group position={[0, y, z]}>
      <Geo geo={passShelfGeo(max * step + 0.25)} position={[0, -1.03, 0]} />
      {Array.from({ length: max }, (_, i) => (
        <group key={i} position={[x0 + i * step, 0, 0]}>
          <Geo geo={slotPlateGeo(kind)} />
          {i < n && <Geo geo={snackGeo(snack)} position={[0, 0.035, 0]} scale={1.15} />}
        </group>
      ))}
    </group>
  );
}

export function StandView({ sim }: { sim: ParkSim }) {
  const open = useSel(() => sim.stand.open);
  const stock = useSel(() => sim.stand.stock);
  const out = useSel(() => sim.cart.out);
  const coins = useSel(() => Math.min(10, Math.ceil(sim.stand.coins / 4)));
  const bar = useRef<Mesh>(null);
  useFrame(() => {
    if (bar.current) {
      bar.current.scale.x = Math.max(0.001, sim.cart.t) * 1.2;
      bar.current.position.x = -0.6 + (sim.cart.t * 1.2) / 2;
    }
  });
  const theme = sim.park.theme;
  const snack = sim.park.snack;
  if (!open) return null;
  return (
    <>
      <group position={[STAND.x, 0, STAND.z]}>
        <Shadow r={1.4} />
        <Geo geo={standGeo(theme)} />
        {/* What is for sale, on the counter: green plates. */}
        <PlateRow n={stock} max={STOCK_MAX} snack={snack} kind="out" y={1.1} z={0.75} />
        <group position={[0, 3.25, 0.15]} scale={2.2}>
          <Geo geo={snackGeo(snack)} />
        </group>
        <CoinPile n={coins} x={-1.0} y={1.1} z={0.2} />
      </group>
      <group position={[CART.x, 0, CART.z]}>
        <Shadow r={1} />
        <Geo geo={cartGeo(theme)} />
        {/* What the cart has made, to carry to the stand: orange plates. */}
        <PlateRow n={out} max={CART_MAX} snack={snack} kind="in" y={1.1} z={0.62} />
        <mesh geometry={UNIT_BOX} material={matte('#11181C')} scale={[1.26, 0.09, 0.04]} position={[0, 2.75, 0]} />
        <mesh ref={bar} geometry={UNIT_BOX} material={matte('#3DDC97')} scale={[0.01, 0.07, 0.05]} position={[-0.6, 2.75, 0.01]} />
      </group>
    </>
  );
}

function CoinPile({ n, x, y, z }: { n: number; x: number; y: number; z: number }) {
  const geo = coinGeo();
  return (
    <group position={[x, y, z]}>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} geometry={geo} material={VERTEX_MAT} position={[(i % 2) * 0.16, Math.floor(i / 2) * 0.03 + 0.012, (i % 3) * 0.05]} scale={1.5} />
      ))}
    </group>
  );
}

/** The coins from tickets, and the mat behind the booth that shows where to stand to sell them. */
export function BoothCoins({ sim }: { sim: ParkSim }) {
  const n = useSel(() => Math.min(12, Math.ceil(sim.booth.coins / 4)));
  const mat = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!mat.current) return;
    const selling = Math.hypot(sim.hero.x - BOOTH_SELL.x, sim.hero.z - BOOTH_SELL.z) < 1.6;
    const k = (selling ? 1 : 0.92 + Math.sin(clock.elapsedTime * 4) * 0.06) * 0.8;
    mat.current.scale.set(k, 0.03, k);
  });
  return (
    <>
      <mesh ref={mat} geometry={UNIT_CYL} material={matte('#FFC93C')} scale={[0.8, 0.03, 0.8]} position={[BOOTH_SELL.x, 0.02, BOOTH_SELL.z]}>
        <mesh geometry={UNIT_CYL} material={matte('#FFFFFF')} scale={[0.82, 1.2, 0.82]} />
      </mesh>
      <group position={[BOOTH_SELL.x, 0.06, BOOTH_SELL.z]} scale={[0.9, 0.9, 0.9]}>
        <mesh geometry={UNIT_BOX} material={matte('#FF5A7A')} scale={[0.8, 0.04, 0.5]} rotation-y={0.2} />
        <mesh geometry={UNIT_BOX} material={matte('#FFFFFF')} scale={[0.5, 0.05, 0.08]} rotation-y={0.2} />
      </group>
      <CoinPile n={n} x={BOOTH.x + 0.4} y={0.78} z={BOOTH.z - 0.75} />
    </>
  );
}

// ---------------------------------------------------------------- rides

function RideView({ sim, ride }: { sim: ParkSim; ride: Ride }) {
  const look = RIDE_LOOKS[ride.id];
  const theme = sim.park.theme;
  const pop = usePop(2);
  const mover = useRef<Group>(null);
  const pieces = useRef<(Group | null)[]>([]);
  const help = useRef<Group>(null);
  const riderKey = useSel(() => ride.riders.join(','));
  const coins = useSel(() => Math.min(10, Math.ceil(ride.coins / 5)));
  const broken = useSel(() => ride.state === 'broken');
  const riders = splitIds(riderKey);
  const pieceCount = look.pieces ? look.pieces(0, 0, ride.def.time).length : 0;
  const exit = rideExit(ride.slot, ride.def.r);
  useFrame(({ clock }) => {
    const running = ride.state === 'run';
    const t = running ? ride.t : 0;
    if (mover.current && look.move) {
      const mv = look.move(ride.phase, t, ride.def.time);
      mover.current.rotation.set(mv.rx ?? 0, mv.ry ?? 0, mv.rz ?? 0);
      mover.current.position.y = (look.pivot?.[1] ?? 0) + (mv.y ?? 0);
    }
    if (look.pieces) {
      const ps = look.pieces(ride.phase, t, ride.def.time);
      ps.forEach((p, i) => {
        const g = pieces.current[i];
        if (!g) return;
        g.position.set(p.p[0], p.p[1], p.p[2]);
        g.rotation.set(0, p.ry ?? 0, p.rz ?? 0);
      });
    }
    if (help.current) {
      help.current.position.y = (ride.id === 'drop' ? 8.8 : ride.id === 'wheel' ? 6.4 : 4.4) + Math.sin(clock.elapsedTime * 4) * 0.15;
      help.current.rotation.y = clock.elapsedTime * 2;
    }
  });
  return (
    <group ref={pop} position={[ride.x, 0, ride.z]} scale={0.01}>
      <Shadow r={ride.def.r * 1.05} />
      <Geo geo={look.base(theme)} />
      {look.mover && (
        <group ref={mover} position={look.pivot ?? [0, 0, 0]}>
          <Geo geo={look.mover(theme)} />
        </group>
      )}
      {look.piece &&
        Array.from({ length: pieceCount }, (_, i) => (
          <group key={i} ref={(g) => void (pieces.current[i] = g)}>
            <Geo geo={look.piece!(theme)} />
          </group>
        ))}
      {riders.map((id, i) => (
        <Rider key={id} sim={sim} ride={ride} index={i} visitorId={id} />
      ))}
      {broken && (
        <group ref={help} position={[0, 4.4, 0]} scale={1.6}>
          <Geo geo={bubbleGeo()} scale={1.5} />
          <Geo geo={helpIconGeo(sim.kind === 'water')} position={[0, 0.02, 0.18]} scale={0.8} />
        </group>
      )}
      {/* The cash box by the exit, where riders pay. */}
      <group position={[exit.x - ride.x, 0, exit.z - ride.z]}>
        <mesh geometry={UNIT_BOX} material={matte(theme.accent)} scale={[0.5, 0.6, 0.4]} position={[0, 0.3, 0]} />
        <mesh geometry={UNIT_BOX} material={matte('#FFFFFF')} scale={[0.54, 0.06, 0.44]} position={[0, 0.62, 0]} />
        <CoinPile n={coins} x={-0.08} y={0.65} z={-0.05} />
      </group>
    </group>
  );
}

/** A visitor on a ride: just the body (arms up for fun), placed by the ride's seat rule. */
function Rider({ sim, ride, index, visitorId }: { sim: ParkSim; ride: Ride; index: number; visitorId: number }) {
  const g = useRef<Group>(null);
  const v = sim.visitors.find((x) => x.id === visitorId);
  const look = RIDE_LOOKS[ride.id];
  useFrame(() => {
    if (!g.current) return;
    const running = ride.state === 'run';
    const s = look.seat(index, ride.riders.length, ride.phase, running ? ride.t : 0, ride.def.time, running);
    g.current.position.set(s.p[0], s.p[1], s.p[2]);
    g.current.rotation.y = s.ry ?? 0;
  });
  if (!v) return null;
  return (
    <group ref={g} scale={0.8}>
      <Geo geo={personBodyGeo(v.shirt, v.skin, v.hair, 'guest', sim.park.theme.brand)} position={[0, -0.25, 0]} />
      <group position={[-0.24, 0.7, 0]} rotation-z={2.6}>
        <Geo geo={limbGeo(v.skin, 0.24)} />
      </group>
      <group position={[0.24, 0.7, 0]} rotation-z={-2.6}>
        <Geo geo={limbGeo(v.skin, 0.24)} />
      </group>
    </group>
  );
}

export function Rides({ sim }: { sim: ParkSim }) {
  const key = useSel(() => sim.rides.map((r) => r.slot).join(','));
  return (
    <>
      {splitIds(key).map((slot) => {
        const ride = sim.rideAt(slot);
        return ride ? <RideView key={slot} sim={sim} ride={ride} /> : null;
      })}
    </>
  );
}

// ---------------------------------------------------------------- people

type Look = { shirt: string; skin: string; hair: string; kind: 'guest' | 'cook' | 'waiter' | 'host' | 'busser'; swim?: boolean };

function Person({ w, look, brand, snack, carry, hidden }: { w: Walker; look: Look; brand: string; snack?: () => SnackId | null; carry?: () => number; hidden?: () => boolean }) {
  const g = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const armL = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const phase = useRef((w.x * 7.3 + w.z * 3.1) % 6);
  const held = useSel(() => (snack ? (snack() ?? '') : ''));
  const carried = useSel(() => (carry ? carry() : 0));
  const pants = look.swim ? look.skin : look.kind === 'guest' ? '#37474F' : '#263238';
  useFrame((_, dt) => {
    const grp = g.current;
    if (!grp) return;
    grp.visible = !(hidden?.() ?? false);
    if (w.moving) phase.current += dt * 11;
    const swing = w.moving ? Math.sin(phase.current) * 0.7 : 0;
    grp.position.set(w.x, w.moving ? Math.abs(Math.sin(phase.current)) * 0.05 : 0, w.z);
    grp.rotation.y += angleTo(grp.rotation.y, w.face) * smooth(dt, 12);
    if (legL.current && legR.current) {
      legL.current.rotation.x = swing;
      legR.current.rotation.x = -swing;
    }
    if (armL.current && armR.current) {
      armL.current.rotation.x = carried > 0 ? -1.3 : -swing * 0.8;
      armR.current.rotation.x = carried > 0 || held ? -1.2 : swing * 0.8;
    }
  });
  const arms = look.swim ? look.skin : look.shirt;
  return (
    <group ref={g}>
      <Shadow r={0.3} />
      <Geo geo={personBodyGeo(look.shirt, look.skin, look.hair, look.kind, brand)} />
      <group ref={legL} position={[-0.09, 0.44, 0]}>
        <Geo geo={limbGeo(pants, 0.26)} />
      </group>
      <group ref={legR} position={[0.09, 0.44, 0]}>
        <Geo geo={limbGeo(pants, 0.26)} />
      </group>
      <group ref={armL} position={[-0.24, 0.95, 0]}>
        <Geo geo={limbGeo(arms, 0.24)} />
      </group>
      <group ref={armR} position={[0.24, 0.95, 0]}>
        <Geo geo={limbGeo(arms, 0.24)} />
        {held !== '' && <Geo geo={snackGeo(held as SnackId)} position={[0, -0.3, 0.05]} rotation-x={Math.PI / 2} scale={0.9} />}
      </group>
      {carried > 0 && (
        <group position={[0, 0.95, 0.36]}>
          {Array.from({ length: carried }, (_, i) => (
            <mesh key={i} geometry={UNIT_BOX} material={matte('#FFE0B2')} scale={[0.3, 0.1, 0.24]} position={[0, i * 0.11, 0]} />
          ))}
        </group>
      )}
    </group>
  );
}

function Heart({ v }: { v: Visitor }) {
  const g = useRef<Group>(null);
  useFrame(() => {
    if (!g.current) return;
    g.current.visible = v.happy > 0 && v.state !== 'riding';
    g.current.position.set(v.x, 1.75 + (1.6 - v.happy) * 0.4, v.z);
  });
  return (
    <group ref={g} visible={false}>
      <mesh geometry={UNIT_CYL} material={matte('#FF4D7D')} scale={[0.09, 0.05, 0.09]} position={[-0.07, 0, 0]} rotation-x={Math.PI / 2} />
      <mesh geometry={UNIT_CYL} material={matte('#FF4D7D')} scale={[0.09, 0.05, 0.09]} position={[0.07, 0, 0]} rotation-x={Math.PI / 2} />
      <mesh geometry={UNIT_BOX} material={matte('#FF4D7D')} scale={[0.15, 0.15, 0.05]} position={[0, -0.07, 0]} rotation-z={Math.PI / 4} />
    </group>
  );
}

export function Visitors({ sim }: { sim: ParkSim }) {
  const ids = useSel(() => sim.visitors.map((v) => v.id).join(','));
  const swim = sim.kind === 'water';
  return (
    <>
      {splitIds(ids).map((id) => {
        const v = sim.visitors.find((x) => x.id === id);
        if (!v) return null;
        return (
          <group key={id}>
            <Person w={v} look={{ shirt: v.shirt, skin: v.skin, hair: v.hair, kind: 'guest', swim }} brand={sim.park.theme.brand} snack={() => v.snack} hidden={() => v.state === 'riding'} />
            <Heart v={v} />
          </group>
        );
      })}
    </>
  );
}

const STAFF_LOOK: Record<Staff['kind'], (water: boolean) => Look> = {
  seller: () => ({ shirt: '#FF5A7A', skin: '#E0AC86', hair: '#3B2A20', kind: 'host' }),
  fixer: (water) => (water ? { shirt: '#E53935', skin: '#C68B5E', hair: '#1E1E1E', kind: 'guest', swim: false } : { shirt: '#FF8A00', skin: '#F5D0B5', hair: '#6B4226', kind: 'busser' }),
  cleaner: () => ({ shirt: '#43A047', skin: '#8D5A3B', hair: '#1E1E1E', kind: 'busser' }),
  vendor: () => ({ shirt: '#FFFFFF', skin: '#FFE0C4', hair: '#E8C07D', kind: 'waiter' }),
  collector: () => ({ shirt: '#7B5CFF', skin: '#E0AC86', hair: '#B5562A', kind: 'host' }),
};

export function StaffView({ sim }: { sim: ParkSim }) {
  const ids = useSel(() => sim.staff.map((s) => s.id).join(','));
  return (
    <>
      {splitIds(ids).map((id) => {
        const s = sim.staff.find((x) => x.id === id);
        return s ? <Person key={id} w={s} look={STAFF_LOOK[s.kind](sim.kind === 'water')} brand={sim.park.theme.brand} carry={() => s.carry} /> : null;
      })}
    </>
  );
}

export function LitterView({ sim }: { sim: ParkSim }) {
  const ids = useSel(() => sim.litter.map((l) => l.id).join(','));
  return (
    <>
      {splitIds(ids).map((id) => {
        const l = sim.litter.find((x) => x.id === id);
        return l ? <Geo key={id} geo={litterGeo(id)} position={[l.x, 0.02, l.z]} rotation-y={id} scale={1.3} /> : null;
      })}
    </>
  );
}

export function Hero({ sim, look }: { sim: ParkSim; look: CreatureLook }) {
  const h = sim.hero;
  const g = useRef<Group>(null);
  const body = useRef<Group>(null);
  const phase = useRef(0);
  const n = useSel(() => h.carry.length);
  const full = useSel(() => h.carry.length >= h.hands);
  useFrame(({ clock }, dt) => {
    if (!g.current || !body.current) return;
    if (h.moving) phase.current += dt * 12;
    g.current.position.set(h.x, 0, h.z);
    g.current.rotation.y += angleTo(g.current.rotation.y, h.face) * smooth(dt, 14);
    body.current.position.y = h.moving ? Math.abs(Math.sin(phase.current)) * 0.12 : Math.sin(clock.elapsedTime * 1.7) * 0.015;
  });
  return (
    <group ref={g}>
      <Shadow r={0.42} />
      <group ref={body}>
        <Geo geo={heroGeo(look.color, look.accent, look.eye)} />
        {n > 0 && (
          <group position={[0, 0.66, 0.48]}>
            {Array.from({ length: n }, (_, i) => (
              <Geo key={i} geo={snackGeo(sim.park.snack)} position={[i % 2 ? 0.12 : -0.12, Math.floor(i / 2) * 0.2, 0]} />
            ))}
          </group>
        )}
        {full && <mesh geometry={UNIT_BOX} material={matte('#FF5A5A')} scale={[0.5, 0.12, 0.04]} position={[0, 1.35, 0]} />}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------- pads and coins

function PadView({ sim, pad }: { sim: ParkSim; pad: Pad }) {
  const theme = sim.park.theme;
  const fill = useRef<Mesh>(null);
  const iconRef = useRef<Group>(null);
  const root = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const k = pad.paid / pad.cost;
    if (fill.current) fill.current.scale.set(0.7 * Math.sqrt(k) + 0.001, 0.05, 0.7 * Math.sqrt(k) + 0.001);
    if (iconRef.current) {
      iconRef.current.position.y = 0.7 + Math.sin(clock.elapsedTime * 2.5 + pad.x) * 0.08;
      iconRef.current.rotation.y += dt * 1.2;
    }
    if (root.current) {
      const target = sim.onPad === pad ? 1.12 + Math.sin(clock.elapsedTime * 10) * 0.03 : 1;
      root.current.scale.setScalar(root.current.scale.x + (target - root.current.scale.x) * smooth(dt, 10));
    }
  });
  const k = pad.kind;
  const iconTheme = { brand: theme.brand, wall: theme.fence === '#FFFFFF' ? '#ECEFF1' : theme.fence, accent: theme.accent } as unknown as VenueTheme;
  let icon;
  if (k.k === 'ride') {
    const look = RIDE_LOOKS[sim.park.rides[k.slot % sim.park.rides.length]];
    icon = <Geo geo={look.base(theme)} scale={0.13} position={[0, -0.2, 0]} />;
  } else if (k.k === 'stand') icon = <Geo geo={snackGeo(sim.park.snack)} scale={2.4} />;
  else if (k.k === 'staff') {
    const map = { seller: 'host', fixer: sim.kind === 'water' ? 'help-w' : 'help', cleaner: 'busser', vendor: 'waiter', collector: 'coins' } as const;
    const key = map[k.staff];
    icon =
      key === 'help' || key === 'help-w' ? (
        <Geo geo={helpIconGeo(key === 'help-w')} scale={0.9} position={[0, 0.25, 0]} />
      ) : key === 'coins' ? (
        <CoinPile n={6} x={-0.1} y={0.1} z={0} />
      ) : (
        <Geo geo={padIconGeo(key, iconTheme)} scale={1.3} />
      );
  } else {
    const kind = k.k === 'hands' ? 'tray' : k.k;
    icon = <Geo geo={padIconGeo(kind, iconTheme)} scale={1.3} />;
  }
  return (
    <group ref={root} position={[pad.x, 0, pad.z]} scale={0.01}>
      <mesh geometry={UNIT_CYL} material={matte('#FFFFFF')} scale={[0.85, 0.04, 0.85]} position={[0, 0.02, 0]} />
      <mesh geometry={UNIT_CYL} material={matte(theme.brand)} scale={[0.76, 0.045, 0.76]} position={[0, 0.025, 0]} />
      <mesh ref={fill} geometry={UNIT_CYL} material={matte('#3DDC97')} scale={[0.001, 0.05, 0.001]} position={[0, 0.03, 0]} />
      <group ref={iconRef} position={[0, 0.7, 0]}>
        {icon}
      </group>
    </group>
  );
}

export function Pads({ sim }: { sim: ParkSim }) {
  const ids = useSel(() => sim.visiblePads.map((p) => p.id).join(','));
  return (
    <>
      {(ids ? ids.split(',') : []).map((id) => {
        const pad = sim.pads.find((p) => p.id === id);
        return pad ? <PadView key={id} sim={sim} pad={pad} /> : null;
      })}
    </>
  );
}

export function FlyingCoins({ sim }: { sim: ParkSim }) {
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

/** Empty ride spots: a dashed ring on the ground hints where the next rides go (only opened area). */
export function SlotMarks({ sim }: { sim: ParkSim }) {
  const level = useSel(() => sim.level);
  const built = useSel(() => sim.rides.map((r) => r.slot).join(','));
  const have = new Set(splitIds(built));
  return (
    <>
      {SLOTS.map((s, i) =>
        s.level <= level && !have.has(i) ? <mesh key={i} geometry={UNIT_CYL} material={matte('#FFFFFF')} scale={[2.0, 0.02, 2.0]} position={[s.x, 0.012, s.z]} /> : null,
      )}
    </>
  );
}

export const MAX_AREA = AREA_WIDTHS[AREA_WIDTHS.length - 1];
