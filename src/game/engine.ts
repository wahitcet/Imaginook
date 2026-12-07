import { Animated } from 'react-native';

import { newId } from '@/creatures/types';
import {
  SPRITE_BASE,
  STAGE_H,
  STAGE_W,
  type Cond,
  type Fx,
  type GBlock,
  type GScript,
  type GameProject,
  type Hat,
  type Key,
  type Msg,
  type NoteInstrument,
  type Place,
  type Sprite,
  type Target,
} from './types';

/** A sprite while the game runs. Clones are runtime sprites too. */
export class RSprite {
  readonly rid = newId();
  x: number;
  y: number;
  /** Degrees, 0 = right, growing clockwise (screen y points down). */
  dir = 0;
  size: number;
  visible: boolean;
  color: string | null = null;
  say: string | null = null;
  hop = 0;
  spin = 0;
  /** Animated values the stage draws from; set once per frame, so React never re-renders for movement. */
  readonly av = {
    x: new Animated.Value(0),
    y: new Animated.Value(0),
    scale: new Animated.Value(1),
    flip: new Animated.Value(1),
    rot: new Animated.Value(0),
    hop: new Animated.Value(0),
    opacity: new Animated.Value(1),
  };
  /** Called when something React must draw changes (speech bubble, color). */
  readonly lookListeners = new Set<() => void>();

  constructor(
    readonly def: Sprite,
    readonly isClone = false,
  ) {
    this.x = def.x;
    this.y = def.y;
    this.size = def.size;
    this.visible = !def.hidden;
    this.sync();
  }

  get radius() {
    return (SPRITE_BASE * this.size) / 100 / 2.2;
  }

  sync() {
    const { av } = this;
    av.x.setValue(this.x);
    av.y.setValue(this.y);
    av.scale.setValue(this.size / 100);
    av.flip.setValue(Math.cos((this.dir * Math.PI) / 180) < -0.01 ? -1 : 1);
    av.rot.setValue(this.spin);
    av.hop.setValue(this.hop);
    av.opacity.setValue(this.visible ? 1 : 0);
  }

  look() {
    this.lookListeners.forEach((l) => l());
  }
}

export type GameHooks = {
  /** Sprites were added (clones), removed or reordered. */
  onSprites: (sprites: RSprite[]) => void;
  onVars: (vars: Record<string, number>) => void;
  onBackdrop: (index: number) => void;
  onBanner: (banner: 'win' | 'lose' | null) => void;
  /** The game ended itself (an end-game block). */
  onStopped: () => void;
  playNote: (instrument: NoteInstrument | Fx, pitch: number) => void;
};

type Thread = { owner: RSprite | null; script: GScript; gen: Generator<void, void, void>; done: boolean };

const MAX_CLONES = 60;
const random = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Runs a game. Every script is a thread; each frame every thread runs until it reaches a frame
 * boundary (the end of a loop round, a wait, a glide step). So "forever: move 5" moves 5 units a
 * frame, games run at the same speed on every tablet, and no loop can freeze the app.
 */
export class Game {
  sprites: RSprite[];
  vars: Record<string, number> = {};
  backdrop = 0;
  readonly keys = new Set<Key>();
  finger: { x: number; y: number } | null = null;

  /** Where the child's finger is on the stage, in stage units. */
  setFinger(x: number, y: number) {
    this.finger = { x, y };
  }
  running = false;
  private threads: Thread[] = [];
  private touching = new Set<string>();
  private raf: number | null = null;
  private time = 0;
  private stageSprite: RSprite;

  constructor(
    readonly project: GameProject,
    readonly hooks: GameHooks,
  ) {
    this.sprites = project.sprites.map((s) => new RSprite(s));
    for (const v of project.variables) this.vars[v.id] = 0;
    // The stage runs scripts too; it gets a hidden stand-in so blocks always have someone to act on.
    this.stageSprite = new RSprite({ id: 'stage', name: '', look: { kind: 'emoji', emoji: '' }, x: -999, y: -999, size: 0, scripts: project.stageScripts });
  }

  // ------------------------------------------------------------------ control

  start() {
    this.stop();
    this.running = true;
    this.time = Date.now();
    this.hooks.onBanner(null);
    this.fire((h) => h.e === 'flag');
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    this.threads = [];
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  tap(sprite: RSprite) {
    if (!this.running) return;
    this.fire((h) => h.e === 'tap', sprite);
  }

  keyDown(key: Key) {
    if (this.keys.has(key)) return;
    this.keys.add(key);
    if (this.running) this.fire((h) => h.e === 'key' && h.key === key);
  }

  keyUp(key: Key) {
    this.keys.delete(key);
  }

  // ------------------------------------------------------------------ threads

  private owners(): (RSprite | null)[] {
    return [null, ...this.sprites];
  }

  private scriptsOf(owner: RSprite | null): GScript[] {
    return owner ? owner.def.scripts : this.project.stageScripts;
  }

  /** Starts every script whose hat matches; a script already running for the same sprite starts over. */
  private fire(match: (h: Hat) => boolean, only?: RSprite) {
    for (const owner of only ? [only] : this.owners()) {
      for (const script of this.scriptsOf(owner)) {
        if (script.blocks.length === 0 || !match(script.hat)) continue;
        if (script.hat.e === 'clone' && !owner?.isClone) continue;
        this.threads = this.threads.filter((t) => !(t.owner === owner && t.script === script));
        this.threads.push({ owner, script, gen: this.run(script.blocks, owner ?? this.stageSprite), done: false });
      }
    }
  }

  private frame = () => {
    if (!this.running) return;
    this.time = Date.now();
    // Threads started during this frame (messages, clones) get their first step next frame.
    for (const t of [...this.threads]) {
      if (t.done || !this.running) continue;
      if (t.owner && !this.sprites.includes(t.owner)) {
        t.done = true;
        continue;
      }
      try {
        if (t.gen.next().done) t.done = true;
      } catch (e) {
        if (e === STOP_ALL) break;
        if (e !== DELETE_ME) throw e;
        t.done = true;
      }
    }
    if (!this.running) return;
    this.threads = this.threads.filter((t) => !t.done);
    this.checkTouches();
    for (const s of this.sprites) s.sync();
    this.raf = requestAnimationFrame(this.frame);
  };

  /** "When I touch ..." hats fire once each time a touch begins. */
  private checkTouches() {
    const now = new Set<string>();
    for (const s of this.sprites) {
      for (const script of s.def.scripts) {
        if (script.hat.e !== 'touch' || script.blocks.length === 0) continue;
        const key = `${s.rid}:${script.id}`;
        if (this.isTouching(s, script.hat.target)) {
          now.add(key);
          if (!this.touching.has(key)) {
            this.threads = this.threads.filter((t) => !(t.owner === s && t.script === script));
            this.threads.push({ owner: s, script, gen: this.run(script.blocks, s), done: false });
          }
        }
      }
    }
    this.touching = now;
  }

  // ------------------------------------------------------------------ world

  isTouching(s: RSprite, target: Target): boolean {
    if (!s.visible) return false;
    const r = s.radius;
    if (target === 'edge') return s.x - r <= 0 || s.x + r >= STAGE_W || s.y - r <= 0 || s.y + r >= STAGE_H;
    if (target === 'finger') return !!this.finger && Math.hypot(this.finger.x - s.x, this.finger.y - s.y) < r + 8;
    // Any copy (clone) of the target counts too.
    return this.sprites.some((o) => o !== s && o.def.id === target && o.visible && Math.hypot(o.x - s.x, o.y - s.y) < r + o.radius);
  }

  private test(c: Cond, s: RSprite): boolean {
    switch (c.k) {
      case 'touch':
        return this.isTouching(s, c.target);
      case 'key':
        return this.keys.has(c.key);
      case 'var': {
        const v = this.vars[c.varId] ?? 0;
        return c.op === '>' ? v > c.n : c.op === '<' ? v < c.n : v === c.n;
      }
      case 'chance':
        return Math.random() < 0.5;
    }
  }

  private placeXY(place: Place, s: RSprite): { x: number; y: number } {
    const r = s.radius;
    switch (place) {
      case 'random':
        return { x: random(r, STAGE_W - r), y: random(r, STAGE_H - r) };
      case 'center':
        return { x: STAGE_W / 2, y: STAGE_H / 2 };
      case 'top':
        return { x: random(r, STAGE_W - r), y: r + 2 };
      case 'finger':
        return this.finger ?? { x: s.x, y: s.y };
      default: {
        const other = this.sprites.find((o) => o.def.id === place && !o.isClone) ?? this.sprites.find((o) => o.def.id === place);
        return other ? { x: other.x, y: other.y } : { x: s.x, y: s.y };
      }
    }
  }

  private setVar(id: string, value: number) {
    this.vars = { ...this.vars, [id]: Math.round(value * 100) / 100 };
    this.hooks.onVars(this.vars);
  }

  // ------------------------------------------------------------------ interpreter

  private *wait(secs: number): Generator<void, void, void> {
    const end = this.time + secs * 1000;
    do yield;
    while (this.time < end);
  }

  private *run(blocks: GBlock[], s: RSprite): Generator<void, void, void> {
    for (const b of blocks) yield* this.exec(b, s);
  }

  private *exec(b: GBlock, s: RSprite): Generator<void, void, void> {
    switch (b.kind) {
      case 'move': {
        const a = (s.dir * Math.PI) / 180;
        s.x += Math.cos(a) * b.n;
        s.y += Math.sin(a) * b.n;
        keepOnStage(s);
        return;
      }
      case 'walk': {
        if (b.dir === 'right') {
          s.x += b.n;
          s.dir = 0;
        }
        if (b.dir === 'left') {
          s.x -= b.n;
          s.dir = 180;
        }
        if (b.dir === 'up') s.y -= b.n;
        if (b.dir === 'down') s.y += b.n;
        keepOnStage(s);
        return;
      }
      case 'turn':
        s.dir = (s.dir + (b.side === 'right' ? b.deg : -b.deg) + 360) % 360;
        return;
      case 'point': {
        const fixed = { right: 0, down: 90, left: 180, up: 270 } as Record<string, number>;
        if (b.to in fixed) s.dir = fixed[b.to];
        else {
          const p = this.placeXY(b.to, s);
          if (p.x !== s.x || p.y !== s.y) s.dir = (Math.atan2(p.y - s.y, p.x - s.x) * 180) / Math.PI;
        }
        return;
      }
      case 'goto': {
        const p = this.placeXY(b.place, s);
        s.x = p.x;
        s.y = p.y;
        return;
      }
      case 'glide': {
        const p = this.placeXY(b.place, s);
        const from = { x: s.x, y: s.y };
        const start = this.time;
        const ms = Math.max(1, b.secs * 1000);
        while (this.time - start < ms) {
          const k = (this.time - start) / ms;
          s.x = from.x + (p.x - from.x) * k;
          s.y = from.y + (p.y - from.y) * k;
          yield;
        }
        s.x = p.x;
        s.y = p.y;
        return;
      }
      case 'bounce': {
        const r = s.radius;
        const a = (s.dir * Math.PI) / 180;
        let dx = Math.cos(a);
        let dy = Math.sin(a);
        if (s.x - r < 0) {
          dx = Math.abs(dx);
          s.x = r;
        }
        if (s.x + r > STAGE_W) {
          dx = -Math.abs(dx);
          s.x = STAGE_W - r;
        }
        if (s.y - r < 0) {
          dy = Math.abs(dy);
          s.y = r;
        }
        if (s.y + r > STAGE_H) {
          dy = -Math.abs(dy);
          s.y = STAGE_H - r;
        }
        s.dir = (Math.atan2(dy, dx) * 180) / Math.PI;
        return;
      }
      case 'say': {
        const text = b.varId ? `${this.project.variables.find((v) => v.id === b.varId)?.emoji ?? ''} ${this.vars[b.varId] ?? 0}` : b.text;
        s.say = text || '…';
        s.look();
        if (b.secs > 0) {
          yield* this.wait(b.secs);
          if (s.say === (text || '…')) {
            s.say = null;
            s.look();
          }
        }
        return;
      }
      case 'think': {
        const text = `💭 ${b.text || '…'}`;
        s.say = text;
        s.look();
        if (b.secs > 0) {
          yield* this.wait(b.secs);
          if (s.say === text) {
            s.say = null;
            s.look();
          }
        }
        return;
      }
      case 'show':
      case 'hide':
        s.visible = b.kind === 'show';
        return;
      case 'size':
        s.size = Math.max(10, Math.min(400, s.size + b.by));
        return;
      case 'sizeReset':
        s.size = s.def.size;
        return;
      case 'color':
        s.color = b.color;
        s.look();
        return;
      case 'anim': {
        const ms = b.anim === 'dance' ? 1200 : b.anim === 'flip' ? 700 : b.anim === 'wiggle' ? 800 : 500;
        const start = this.time;
        while (this.time - start < ms) {
          const k = (this.time - start) / ms;
          if (b.anim === 'jump') s.hop = Math.sin(k * Math.PI) * 40;
          if (b.anim === 'spin') s.spin = k * 360;
          if (b.anim === 'wiggle') s.spin = Math.sin(k * Math.PI * 8) * 14;
          if (b.anim === 'flip') {
            s.spin = k * 360;
            s.hop = Math.sin(k * Math.PI) * 60;
          }
          if (b.anim === 'dance') {
            s.spin = Math.sin(k * Math.PI * 6) * 20;
            s.hop = Math.abs(Math.sin(k * Math.PI * 6)) * 12;
          }
          yield;
        }
        s.hop = 0;
        s.spin = 0;
        return;
      }
      case 'backdrop': {
        const count = this.project.backdrops.length;
        if (count === 0) return;
        const index = b.to === 'next' ? (this.backdrop + 1) % count : this.project.backdrops.findIndex((d) => d.id === b.to);
        if (index < 0 || index === this.backdrop) return;
        this.backdrop = index;
        this.hooks.onBackdrop(index);
        const id = this.project.backdrops[index].id;
        this.fire((h) => h.e === 'backdrop' && h.backdropId === id);
        return;
      }
      case 'front':
        this.sprites = [...this.sprites.filter((o) => o !== s), s];
        this.hooks.onSprites(this.sprites);
        return;
      case 'note':
        this.hooks.playNote(b.instrument, b.pitch);
        return;
      case 'fx':
        this.hooks.playNote(b.fx, 5);
        return;
      case 'wait':
        yield* this.wait(b.secs);
        return;
      case 'repeat':
        for (let i = 0; i < b.n; i++) {
          yield* this.run(b.body, s);
          yield;
        }
        return;
      case 'forever':
        for (;;) {
          yield* this.run(b.body, s);
          yield;
        }
      case 'if':
        if (this.test(b.cond, s)) yield* this.run(b.body, s);
        return;
      case 'ifelse':
        yield* this.run(this.test(b.cond, s) ? b.body : b.else, s);
        return;
      case 'waitUntil':
        while (!this.test(b.cond, s)) yield;
        return;
      case 'repeatUntil':
        while (!this.test(b.cond, s)) {
          yield* this.run(b.body, s);
          yield;
        }
        return;
      case 'broadcast':
        this.fire((h) => h.e === 'msg' && h.msg === (b.msg as Msg));
        return;
      case 'stop':
        this.running = false;
        this.threads = [];
        if (this.raf !== null) cancelAnimationFrame(this.raf);
        this.raf = null;
        for (const o of this.sprites) o.sync();
        this.hooks.onBanner(b.banner === 'none' ? null : b.banner);
        this.hooks.onStopped();
        throw STOP_ALL;
      case 'clone': {
        if (s === this.stageSprite || this.sprites.filter((o) => o.isClone).length >= MAX_CLONES) return;
        const c = new RSprite(s.def, true);
        Object.assign(c, { x: s.x, y: s.y, dir: s.dir, size: s.size, visible: s.visible, color: s.color });
        c.sync();
        const at = this.sprites.indexOf(s);
        this.sprites = [...this.sprites.slice(0, at), c, ...this.sprites.slice(at)];
        this.hooks.onSprites(this.sprites);
        this.fire((h) => h.e === 'clone', c);
        return;
      }
      case 'deleteClone':
        if (!s.isClone) return;
        this.sprites = this.sprites.filter((o) => o !== s);
        this.threads = this.threads.filter((t) => t.owner !== s);
        this.hooks.onSprites(this.sprites);
        throw DELETE_ME;
      case 'setVar':
        this.setVar(b.varId, b.n);
        return;
      case 'changeVar':
        this.setVar(b.varId, (this.vars[b.varId] ?? 0) + b.n);
        return;
      case 'randomVar':
        this.setVar(b.varId, 1 + Math.floor(Math.random() * Math.max(1, b.n)));
        return;
    }
  }
}

const STOP_ALL = Symbol('stop all');
const DELETE_ME = Symbol('delete clone');

/** Like the edge of a sandbox: a walking sprite stops at the edge, just touching it, instead of leaving the stage. */
function keepOnStage(s: RSprite) {
  const r = s.radius;
  s.x = Math.max(r, Math.min(STAGE_W - r, s.x));
  s.y = Math.max(r, Math.min(STAGE_H - r, s.y));
}
