import type { GameSfx } from '../audio';
import type { Draggable } from '../fx';
import { Fx } from '../skia/fx';
import type { PowerKind } from '../skia/hud';
import { buildScript, DROPS, spaceStars, type Script } from './script';
import { SPACE_WORLDS, type SpacePart } from './worlds';

export const H = 720;
export const MAX_HEARTS = 3;
const SHIP_R = 24;
const SCROLL = 140;

export type EnemyKind = 'comet' | 'zig' | 'alien' | 'swarm' | 'asteroid' | 'rock';
export type Enemy = {
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  t: number;
  phase: number;
  baseX: number;
  /** Where an alien stops to hover. */
  stopY: number;
  shoot: number;
  goo: boolean;
  flash: number;
  spin: number;
  dead?: boolean;
};
export type Boss = { x: number; y: number; hp: number; max: number; t: number; mode: 'enter' | 'fight' | 'dead'; fan: number; ring: number; flash: number; mouth: number; hits: number };
export type Shot = { x: number; y: number; vx: number; vy: number };
export type Goo = { x: number; y: number; vx: number; vy: number; r: number; t: number };
export type Loose = { x: number; y: number; vx: number; vy: number; t: number };
export type Pickup = { x: number; y: number; kind: PowerKind; t: number };
export type Flame = { x: number; y: number; vx: number; vy: number; life: number; size: number };

/**
 * The space trip as plain numbers: step() moves it, the drawing code only reads it. The camera never moves;
 * the starfield's `scroll` makes it feel like flying up.
 */
export class SpaceSim implements Draggable {
  script: Script;
  world: number;
  w: number;
  /** World units per screen pixel, for turning finger drags into world moves. */
  private perPx: number;
  time = 0;
  scroll = 0;
  ship: { x: number; y: number; tx: number; ty: number; vx: number; tilt: number };
  hearts = MAX_HEARTS;
  stars = 0;
  score = 0;
  combo = 0;
  comboTime = 0;
  shield = false;
  magnet = 0;
  bolt = 0;
  hurt = 0;
  freeze = 0;
  muzzle = 0;
  state: 'run' | 'won' | 'lost' = 'run';
  endTime = 0;
  enemies: Enemy[] = [];
  boss: Boss | null = null;
  shots: Shot[] = [];
  goos: Goo[] = [];
  loose: Loose[] = [];
  pickups: Pickup[] = [];
  flames: Flame[] = [];
  fx = new Fx();
  events: GameSfx[] = [];
  hint: { part: SpacePart; life: number } | null = null;
  keys = { left: false, right: false, up: false, down: false };
  private next = 0;
  private hintIndex = 0;
  private shootT = 0.4;
  private flameT = 0;
  private grabFrom = { x: 0, y: 0 };

  constructor(levelIndex: number, width: number, perPx: number) {
    this.script = buildScript(levelIndex);
    this.world = this.script.level.world;
    this.w = width;
    this.perPx = perPx;
    this.ship = { x: width / 2, y: H * 0.8, tx: width / 2, ty: H * 0.8, vx: 0, tilt: 0 };
  }

  get theme() {
    return SPACE_WORLDS[this.world];
  }

  get progress() {
    return Math.min(1, this.time / this.script.level.length);
  }

  get levelStars() {
    return this.state === 'won' ? spaceStars(this.stars, this.script.starsTotal) : 0;
  }

  // ---- input: a finger drags the rocket relative to where it went down ----

  grab() {
    this.grabFrom = { x: this.ship.tx, y: this.ship.ty };
  }

  drag(dx: number, dy: number) {
    this.ship.tx = this.grabFrom.x + dx * this.perPx * 1.15;
    this.ship.ty = this.grabFrom.y + dy * this.perPx * 1.15;
    this.clampTarget();
  }

  release() {}

  /** Arrow keys on the web steer the rocket too. */
  setKey(key: 'left' | 'right' | 'up' | 'down', down: boolean) {
    this.keys[key] = down;
  }

  private clampTarget() {
    const s = this.ship;
    s.tx = Math.max(36, Math.min(this.w - 36, s.tx));
    s.ty = Math.max(260, Math.min(H - 70, s.ty));
  }

  step(dt: number) {
    this.time += dt;
    this.fx.step(dt);
    this.stepFlames(dt);
    if (this.freeze > 0) {
      this.freeze -= dt;
      return;
    }
    this.scroll += SCROLL * dt * (this.state === 'won' ? 1 + this.endTime * 3 : 1);
    this.hurt = Math.max(0, this.hurt - dt);
    this.magnet = Math.max(0, this.magnet - dt);
    this.bolt = Math.max(0, this.bolt - dt);
    this.muzzle = Math.max(0, this.muzzle - dt);
    this.comboTime -= dt;
    if (this.comboTime <= 0) this.combo = 0;
    if (this.hint) {
      this.hint.life += dt;
      if (this.hint.life > 3.2) this.hint = null;
    }

    this.moveShip(dt);
    if (this.state === 'run') {
      this.spawnDue();
      this.fire(dt);
    }
    this.stepShots(dt);
    this.stepEnemies(dt);
    this.stepBoss(dt);
    this.stepGoo(dt);
    this.stepLoot(dt);
    this.checkEnd(dt);
  }

  private moveShip(dt: number) {
    const s = this.ship;
    const k = this.keys;
    const kx = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    const ky = (k.down ? 1 : 0) - (k.up ? 1 : 0);
    if (kx || ky) {
      s.tx += kx * 460 * dt;
      s.ty += ky * 460 * dt;
      this.clampTarget();
    }
    if (this.state === 'won') {
      // Zoom off the top of the screen.
      s.ty -= (300 + this.endTime * 900) * dt;
      s.y = s.ty;
    }
    const nx = s.x + (s.tx - s.x) * Math.min(1, dt * 14);
    s.vx = dt > 0 ? (nx - s.x) / dt : 0;
    s.x = nx;
    if (this.state !== 'won') s.y += (s.ty - s.y) * Math.min(1, dt * 14);
    s.tilt += (Math.max(-22, Math.min(22, s.vx / 35)) - s.tilt) * Math.min(1, dt * 10);
  }

  private stepFlames(dt: number) {
    if (this.state !== 'lost') {
      this.flameT -= dt;
      while (this.flameT <= 0) {
        this.flameT += 0.025;
        const s = this.ship;
        this.flames.push({ x: s.x + (Math.random() - 0.5) * 12, y: s.y + 46, vx: (Math.random() - 0.5) * 40, vy: 260 + Math.random() * 120, life: 0, size: 7 + Math.random() * 6 });
      }
    }
    for (const f of this.flames) {
      f.life += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    if (this.flames.length) this.flames = this.flames.filter((f) => f.life < 0.32);
  }

  private spawnDue() {
    const W = this.w;
    while (this.next < this.script.spawns.length && this.script.spawns[this.next].t <= this.time) {
      const sp = this.script.spawns[this.next++];
      const x = sp.fx * W;
      switch (sp.kind) {
        case 'ribbon':
          for (let i = 0; i < 5; i++) this.loose.push({ x: x + Math.sin(i * 1.3) * 30, y: -30 - i * 46, vx: 0, vy: 150, t: i });
          break;
        case 'power':
          this.pickups.push({ x, y: -30, kind: sp.power ?? 'shield', t: 0 });
          break;
        default:
          this.enemies.push(this.makeEnemy(sp.kind, x, sp.goo ?? false));
      }
    }
    const hint = this.script.hints[this.hintIndex];
    if (hint && hint.t <= this.time) {
      this.hint = { part: hint.part, life: 0 };
      this.hintIndex++;
    }
    // The boss arrives when the waves are over.
    if (this.script.level.boss && !this.boss && this.time >= this.script.level.length) {
      const max = 40 + this.world * 14;
      this.boss = { x: W / 2, y: -170, hp: max, max, t: 0, mode: 'enter', fan: 2.5, ring: 6, flash: 0, mouth: 0, hits: 0 };
      this.events.push('whoosh');
      const hint2 = this.script.hints.find((h) => h.part === 'boss');
      if (hint2) this.hint = { part: 'boss', life: 0 };
    }
  }

  private makeEnemy(kind: EnemyKind | 'swarm', x: number, goo: boolean): Enemy {
    const speedUp = 1 + this.world * 0.1;
    const base = { x, y: -40, vx: 0, vy: 0, r: 20, hp: 1, t: 0, phase: Math.random() * 6, baseX: x, stopY: 0, shoot: 1.2 + Math.random(), goo, flash: 0, spin: 0 };
    switch (kind) {
      case 'comet':
        return { ...base, kind, vy: (240 + Math.random() * 80) * speedUp, vx: (Math.random() - 0.5) * 60, r: 20 };
      case 'zig':
        return { ...base, kind, vy: 200 * speedUp, r: 18 };
      case 'alien':
        return { ...base, kind, vy: 150, r: 28, hp: 2, stopY: 140 + Math.random() * 120 };
      case 'swarm':
        return { ...base, kind, vy: 110 * speedUp, r: 24, hp: 1 };
      case 'asteroid':
        return { ...base, kind, vy: 110 * speedUp, vx: (Math.random() - 0.5) * 40, r: 38, hp: 4, spin: Math.random() * 360 };
      case 'rock':
        return { ...base, kind, r: 18, hp: 1 };
    }
  }

  private fire(dt: number) {
    this.shootT -= dt;
    if (this.shootT > 0) return;
    this.shootT = 0.2;
    const s = this.ship;
    this.shots.push({ x: s.x, y: s.y - 62, vx: 0, vy: -980 });
    if (this.bolt > 0) {
      this.shots.push({ x: s.x - 10, y: s.y - 56, vx: -260, vy: -940 });
      this.shots.push({ x: s.x + 10, y: s.y - 56, vx: 260, vy: -940 });
    }
    this.muzzle = 0.06;
  }

  private stepShots(dt: number) {
    for (const sh of this.shots) {
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
    }
    for (const sh of this.shots) {
      if (sh.y < -40) continue;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = sh.x - e.x;
        const dy = sh.y - e.y;
        if (dx * dx + dy * dy < (e.r + 9) * (e.r + 9)) {
          this.fx.sparks(sh.x, sh.y, '#FFF3B0', 3, 0.5, 0);
          sh.y = -999;
          e.hp -= 1;
          e.flash = 0.1;
          if (e.hp <= 0) this.kill(e);
          else this.events.push('land');
          break;
        }
      }
      const b = this.boss;
      if (sh.y > -40 && b && b.mode === 'fight') {
        const dx = (sh.x - b.x) / 92;
        const dy = (sh.y - b.y) / 80;
        if (dx * dx + dy * dy < 1) {
          sh.y = -999;
          this.hitBoss(b, sh.x);
        }
      }
    }
    if (this.shots.length) this.shots = this.shots.filter((sh) => sh.y > -40 && sh.x > -40 && sh.x < this.w + 40);
  }

  private stepEnemies(dt: number) {
    const s = this.ship;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      switch (e.kind) {
        case 'comet':
        case 'rock':
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          break;
        case 'zig':
          e.y += e.vy * dt;
          e.x = e.baseX + Math.sin(e.t * 2.6 + e.phase) * this.w * 0.22;
          break;
        case 'alien': {
          // Glide in, hover and wobble a while, then leave.
          if (e.t < 7) e.y += (e.stopY - e.y) * Math.min(1, dt * 2);
          else e.y += 170 * dt;
          e.x = e.baseX + Math.sin(e.t * 1.6 + e.phase) * 60;
          if (e.goo && e.t > 1 && e.t < 7) {
            e.shoot -= dt;
            if (e.shoot <= 0) {
              e.shoot = 2.3;
              this.goos.push({ x: e.x, y: e.y + 20, vx: (s.x - e.x) * 0.25, vy: 220, r: 11, t: 0 });
            }
          }
          break;
        }
        case 'swarm':
          e.y += e.vy * dt;
          e.x = e.baseX + Math.sin(e.t * 2 + e.phase) * 26;
          break;
        case 'asteroid':
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.spin += dt * 40;
          break;
      }
      if (e.kind === 'rock') e.spin += dt * 120;
      // Bumping into the rocket.
      if (this.state === 'run') {
        const dx = e.x - s.x;
        const dy = e.y - s.y;
        const rr = e.r + SHIP_R;
        if (dx * dx + dy * dy < rr * rr) {
          if (this.hurtShip()) {
            e.hp = 0;
            this.kill(e, false);
          }
        }
      }
    }
    if (this.enemies.length) this.enemies = this.enemies.filter((e) => !e.dead && e.y < H + 80 && e.x > -100 && e.x < this.w + 100);
  }

  private kill(e: Enemy, reward = true) {
    e.dead = true;
    this.fx.sparks(e.x, e.y, e.kind === 'alien' || e.kind === 'swarm' ? this.theme.alien : e.kind === 'comet' || e.kind === 'zig' ? this.theme.comet : '#E8D9C4', 12, 1, 0);
    this.fx.ring(e.x, e.y, '#FFFFFF', e.r * 2.2, 0);
    this.fx.puffs(e.x, e.y + 4, e.kind === 'asteroid' ? 8 : 4, e.r / 24, '#D8CFE8', 0);
    this.fx.shake = Math.max(this.fx.shake, e.kind === 'asteroid' ? 7 : 3);
    this.events.push('shield');
    if (e.kind === 'asteroid')
      for (const d of [-1, 1]) {
        const rock = this.makeEnemy('rock', e.x + d * 14, false);
        rock.y = e.y;
        rock.vx = d * 130;
        rock.vy = 170;
        this.enemies.push(rock);
      }
    if (!reward) return;
    this.combo = this.comboTime > 0 ? this.combo + 1 : 1;
    this.comboTime = 1.2;
    const mult = Math.min(4, 1 + Math.floor(this.combo / 3));
    const base = { comet: 10, zig: 15, alien: 20, swarm: 10, asteroid: 15, rock: 5 }[e.kind];
    this.score += base * mult;
    this.fx.text(e.x, e.y - 20, `+${base * mult}`, '#FFFFFF', mult > 1 ? 28 : 22);
    const n = DROPS[e.kind];
    for (let i = 0; i < n; i++) this.loose.push({ x: e.x, y: e.y, vx: (i - (n - 1) / 2) * 70 + (Math.random() - 0.5) * 30, vy: -120 - Math.random() * 60, t: Math.random() * 6 });
  }

  private hitBoss(b: Boss, x: number) {
    b.hp -= 1;
    b.hits += 1;
    b.flash = 0.08;
    this.fx.sparks(x, b.y + 40, '#FFF3B0', 3, 0.6, 0);
    this.events.push('land');
    // Every few hits a star pops out.
    if (b.hits % Math.max(1, Math.floor(b.max / DROPS.boss)) === 0 && b.hp > 0)
      this.loose.push({ x: b.x + (Math.random() - 0.5) * 80, y: b.y + 40, vx: (Math.random() - 0.5) * 160, vy: -100, t: 0 });
    if (b.hp <= 0) {
      b.mode = 'dead';
      b.t = 0;
      this.score += 300;
      this.fx.text(b.x, b.y - 60, '+300', '#FFE45C', 40);
      this.fx.shake = 18;
      this.fx.flash = 0.4;
      this.fx.flashColor = '#FFFFFF';
      this.events.push('clear');
      for (let i = 0; i < 4; i++) this.fx.ring(b.x + (Math.random() - 0.5) * 90, b.y + (Math.random() - 0.5) * 70, '#FFFFFF', 90, 0);
      this.fx.sparks(b.x, b.y, this.theme.boss.body, 40, 1.6, 0);
      this.fx.confetti(b.x, b.y, 30);
      this.goos = [];
    }
  }

  private stepBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);
    b.mouth = Math.max(0, b.mouth - dt);
    if (b.mode === 'enter') {
      b.y += (170 - b.y) * Math.min(1, dt * 1.6);
      if (b.y > 160) b.mode = 'fight';
      return;
    }
    if (b.mode === 'dead') {
      b.y += 40 * dt;
      return;
    }
    const angry = b.hp < b.max / 2;
    b.x = this.w / 2 + Math.sin(b.t * (angry ? 1.1 : 0.8)) * (this.w / 2 - 110);
    b.y = 170 + Math.sin(b.t * 1.7) * 14;
    b.fan -= dt;
    b.ring -= dt;
    if (b.fan <= 0) {
      b.fan = angry ? 1.7 : 2.4;
      b.mouth = 0.4;
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.32;
        this.goos.push({ x: b.x, y: b.y + 60, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, r: 12, t: 0 });
      }
    }
    if (b.ring <= 0) {
      b.ring = angry ? 5.5 : 7;
      b.mouth = 0.6;
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + b.t;
        this.goos.push({ x: b.x, y: b.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140 + 40, r: 11, t: 0 });
      }
    }
    // Touching the boss itself hurts too.
    const dx = (this.ship.x - b.x) / 110;
    const dy = (this.ship.y - b.y) / 95;
    if (this.state === 'run' && dx * dx + dy * dy < 1) this.hurtShip();
  }

  private stepGoo(dt: number) {
    const s = this.ship;
    for (const g of this.goos) {
      g.t += dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (this.state === 'run') {
        const dx = g.x - s.x;
        const dy = g.y - s.y;
        const rr = g.r + SHIP_R - 4;
        if (dx * dx + dy * dy < rr * rr && this.hurtShip()) g.y = H + 999;
      }
    }
    if (this.goos.length) this.goos = this.goos.filter((g) => g.y < H + 40 && g.y > -60 && g.x > -40 && g.x < this.w + 40);
  }

  private stepLoot(dt: number) {
    const s = this.ship;
    for (const l of this.loose) {
      l.t += dt;
      const dx = s.x - l.x;
      const dy = s.y - l.y;
      const d2 = dx * dx + dy * dy;
      if (this.magnet > 0 && d2 < 260 * 260) {
        l.x += dx * Math.min(1, dt * 6);
        l.y += dy * Math.min(1, dt * 6);
      } else {
        l.vy = Math.min(180, l.vy + 320 * dt);
        l.vx *= 0.96;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
      }
      if (this.state !== 'lost' && d2 < 40 * 40) {
        this.fx.sparks(l.x, l.y, '#FFE45C', 6, 0.7, 0);
        l.y = H + 999;
        this.stars += 1;
        this.score += 10;
        this.fx.text(s.x, s.y - 70, '+10', '#FFE45C', 22);
        this.events.push('coin');
      }
    }
    if (this.loose.length) this.loose = this.loose.filter((l) => l.y < H + 40);
    for (const p of this.pickups) {
      p.t += dt;
      p.y += 110 * dt;
      const dx = s.x - p.x;
      const dy = s.y - p.y;
      if (this.state === 'run' && dx * dx + dy * dy < 46 * 46) {
        p.y = H + 999;
        if (p.kind === 'shield') this.shield = true;
        else if (p.kind === 'magnet') this.magnet = 10;
        else if (p.kind === 'bolt') this.bolt = 9;
        else this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
        this.events.push('power');
        this.fx.sparks(s.x, s.y, '#FFFFFF', 14, 1, 0);
        this.fx.ring(s.x, s.y, '#FFFFFF', 80, 0);
      }
    }
    if (this.pickups.length) this.pickups = this.pickups.filter((p) => p.y < H + 40);
  }

  /** The rocket is hit. Returns whether it counted (not while blinking). */
  private hurtShip(): boolean {
    if (this.hurt > 0 || this.state !== 'run') return false;
    const s = this.ship;
    if (this.shield) {
      this.shield = false;
      this.hurt = 0.8;
      this.fx.ring(s.x, s.y, '#5CD6FF', 90, 0);
      this.fx.sparks(s.x, s.y, '#5CD6FF', 16, 1, 0);
      this.fx.shake = 8;
      this.events.push('shield');
      return true;
    }
    this.hearts -= 1;
    this.hurt = 1.6;
    this.freeze = 0.08;
    this.combo = 0;
    this.fx.hit(14, '#FF4D6D');
    this.fx.sparks(s.x, s.y, '#FFFFFF', 12, 1, 0);
    this.events.push('hurt');
    if (this.hearts <= 0) {
      this.state = 'lost';
      this.events.push('fail');
      this.fx.sparks(s.x, s.y, '#FF9F43', 30, 1.5, 0);
      this.fx.sparks(s.x, s.y, '#FFE45C', 20, 1.2, 0);
      this.fx.ring(s.x, s.y, '#FFFFFF', 120, 0);
      this.fx.puffs(s.x, s.y, 12, 2, '#C9C3D9', 0);
    }
    return true;
  }

  private checkEnd(dt: number) {
    if (this.state !== 'run') {
      this.endTime += dt;
      if (this.state === 'won' && this.endTime < 1.2 && Math.random() < 0.4) this.fx.confetti(Math.random() * this.w, -10, 1);
      return;
    }
    const lv = this.script.level;
    const bossDone = this.boss?.mode === 'dead' && this.boss.t > 0.9;
    const wavesDone = !lv.boss && this.time >= lv.length + 2.5;
    if (bossDone || wavesDone) {
      this.state = 'won';
      this.score += 100 + this.hearts * 50;
      this.fx.text(this.w / 2, 300, '+' + (100 + this.hearts * 50), '#FFE45C', 40);
      this.fx.confetti(this.w / 2, 220, 40);
      if (!bossDone) this.events.push('clear');
      this.events.push('whoosh');
      this.goos = [];
    }
  }

  drain() {
    const list = this.events;
    this.events = [];
    return list;
  }
}
