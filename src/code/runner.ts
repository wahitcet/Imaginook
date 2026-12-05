import { DIR_STEP, FOREVER, cellKey, type Block, type CodeEvent, type Cond, type Dir, type Item, type NoteInstrument, type Script, type World } from './types';

/** What the stage can show. Every animation resolves when it has finished playing. */
export interface Actor {
  moveTo(x: number, y: number, ms: number): Promise<void>;
  bump(x: number, y: number, dir: Dir, ms: number): Promise<void>;
  act(kind: 'jump' | 'dance' | 'spin', ms: number): Promise<void>;
  scaleTo(scale: number, ms: number): Promise<void>;
  setColor(color: string | null): void;
  say(text: string | null): void;
}

export type Speed = 'slow' | 'normal' | 'fast';
const STEP_MS: Record<Speed, number> = { slow: 650, normal: 420, fast: 220 };

/** Something that went wrong, shown by the creature as a friendly hint. */
export type Oops = 'bump' | 'noFlower' | 'tooLong';

export type RunHooks = {
  actor: Actor;
  /** The block being run in a script, or null when the script has finished. */
  onBlock: (scriptId: string, blockId: string | null) => void;
  /** The stage's items changed (an apple was eaten, a flower watered). */
  onItems: (items: Record<string, Item>, watered: string[]) => void;
  playNote: (instrument: NoteInstrument, pitch: number) => void;
  /** Turn a say block's empty text into something to say. */
  defaultSay: string;
  /** In lessons a bump ends the run; in free play the creature just says ouch and goes on. */
  stopOnOops: boolean;
};

class Stopped extends Error {}
class OopsError extends Error {
  constructor(readonly oops: Oops) {
    super(oops);
  }
}

const SAFETY_LIMIT = 2000;

/**
 * Runs a project's scripts on the stage. One Run is one press of the green flag: it can be
 * stopped at any time, and tapping the creature starts its "when tapped" scripts alongside.
 */
export class Run {
  x: number;
  y: number;
  items: Record<string, Item>;
  watered = new Set<string>();
  scale = 1;
  oops: Oops | null = null;
  stopped = false;
  /** Which kinds of blocks ran under which event, for lessons that check "did you make it talk when tapped?". */
  readonly log = new Set<string>();
  private steps = 0;
  private running = 0;
  private wakeups: (() => void)[] = [];

  constructor(
    readonly world: World,
    readonly scripts: Script[],
    readonly hooks: RunHooks,
    readonly speed: Speed,
  ) {
    [this.x, this.y] = world.start;
    this.items = { ...world.items };
  }

  get busy() {
    return this.running > 0;
  }

  /** Runs every script of the event; resolves when they have all finished. */
  async fire(event: CodeEvent): Promise<void> {
    const scripts = this.scripts.filter((s) => s.event === event && s.blocks.length > 0);
    await Promise.all(scripts.map((s) => this.runScript(s, event)));
  }

  stop() {
    this.stopped = true;
    this.wakeups.splice(0).forEach((wake) => wake());
  }

  /** Waits for the next screen frame (or a stop), so even an empty forever loop never freezes the app. */
  private breathe(ms = 16): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        resolve();
      }
      this.wakeups.push(done);
    });
  }

  private async runScript(script: Script, event: CodeEvent) {
    this.running++;
    try {
      await this.runBlocks(script.blocks, script.id, event);
    } catch (e) {
      if (e instanceof OopsError) this.oops = e.oops;
      else if (!(e instanceof Stopped)) throw e;
    } finally {
      this.running--;
      this.hooks.onBlock(script.id, null);
    }
  }

  private check() {
    if (this.stopped) throw new Stopped();
    // Lessons always have an end; free play may loop forever on purpose.
    if (++this.steps > SAFETY_LIMIT && this.hooks.stopOnOops) throw new OopsError('tooLong');
  }

  private async runBlocks(blocks: Block[], scriptId: string, event: CodeEvent): Promise<void> {
    for (const block of blocks) {
      this.check();
      this.hooks.onBlock(scriptId, block.id);
      this.log.add(`${event}:${block.kind}`);
      await this.runBlock(block, scriptId, event);
    }
  }

  private blocked(x: number, y: number): boolean {
    return x < 0 || y < 0 || x >= this.world.cols || y >= this.world.rows || this.items[cellKey(x, y)] === 'rock';
  }

  private test(cond: Cond): boolean {
    const here = this.items[cellKey(this.x, this.y)];
    switch (cond) {
      case 'flower':
        return here === 'flower' && !this.watered.has(cellKey(this.x, this.y));
      case 'apple':
        return here === 'apple';
      case 'wallRight':
        return this.blocked(this.x + 1, this.y);
      case 'wallLeft':
        return this.blocked(this.x - 1, this.y);
      case 'wallUp':
        return this.blocked(this.x, this.y - 1);
      case 'wallDown':
        return this.blocked(this.x, this.y + 1);
    }
  }

  private async oopsOr(oops: Oops, freePlay: () => Promise<void>) {
    if (this.hooks.stopOnOops) throw new OopsError(oops);
    await freePlay();
  }

  private async runBlock(b: Block, scriptId: string, event: CodeEvent): Promise<void> {
    const ms = STEP_MS[this.speed];
    const { actor } = this.hooks;
    switch (b.kind) {
      case 'move': {
        const [dx, dy] = DIR_STEP[b.dir];
        for (let i = 0; i < b.n; i++) {
          if (this.stopped) throw new Stopped();
          const nx = this.x + dx;
          const ny = this.y + dy;
          if (this.blocked(nx, ny)) {
            await actor.bump(this.x, this.y, b.dir, ms);
            await this.oopsOr('bump', async () => {
              actor.say('😵');
              await this.breathe(ms);
              actor.say(null);
            });
            return;
          }
          this.x = nx;
          this.y = ny;
          await actor.moveTo(nx, ny, ms);
          // Walking over an apple eats it.
          const key = cellKey(nx, ny);
          if (this.items[key] === 'apple') {
            const items = { ...this.items };
            delete items[key];
            this.items = items;
            this.hooks.onItems(this.items, [...this.watered]);
          }
        }
        return;
      }
      case 'say':
        actor.say(b.text.trim() || this.hooks.defaultSay);
        await this.breathe(Math.max(1200, ms * 3));
        actor.say(null);
        return;
      case 'jump':
      case 'dance':
      case 'spin':
        await actor.act(b.kind, b.kind === 'dance' ? ms * 3 : ms * 1.6);
        return;
      case 'grow':
        this.scale = Math.min(1.6, this.scale + 0.2);
        await actor.scaleTo(this.scale, ms);
        return;
      case 'shrink':
        this.scale = Math.max(0.6, this.scale - 0.2);
        await actor.scaleTo(this.scale, ms);
        return;
      case 'color':
        actor.setColor(b.color);
        await this.breathe(ms / 2);
        return;
      case 'note':
        this.hooks.playNote(b.instrument, b.pitch);
        await this.breathe(ms);
        return;
      case 'wait':
        await this.breathe(b.n * 1000);
        return;
      case 'water': {
        const key = cellKey(this.x, this.y);
        if (this.items[key] !== 'flower' || this.watered.has(key)) {
          await this.oopsOr('noFlower', async () => {
            actor.say('💧?');
            await this.breathe(ms);
            actor.say(null);
          });
          return;
        }
        this.watered.add(key);
        this.hooks.onItems(this.items, [...this.watered]);
        await actor.act('jump', ms);
        return;
      }
      case 'repeat': {
        const times = b.n === FOREVER ? Infinity : b.n;
        for (let i = 0; i < times; i++) {
          if (this.stopped) throw new Stopped();
          await this.runBlocks(b.body, scriptId, event);
          // An empty (or silent) loop still gives the app a moment to breathe.
          await this.breathe(b.body.length === 0 ? 120 : 0);
          this.hooks.onBlock(scriptId, b.id);
        }
        return;
      }
      case 'if':
        if (this.test(b.cond)) await this.runBlocks(b.body, scriptId, event);
        return;
    }
  }
}
