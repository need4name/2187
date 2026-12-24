// Draws the street, one picture at a time (bible 7.7, 9.7, 14.1, 14.2): what your people can see in full colour,
// everywhere else the way they remember it, greyed; the gold string on the ground; the dashed lines round the way ahead
// while you choose; and everyone standing on it, the furthest first. From far above, a group is its leader's head on the
// string and the dead are small bald heads. The ground is put together small, in art pixels, then blown up whole, so
// nothing ever falls between two pixels.
import { ASLEEP, deadFigure, fallenFigure, HUNTING, personFigure, type Figure } from "../art/figures";
import { deadHeadPixels, headPixels } from "../art/heads";
import { toCanvas, type Pixels } from "../art/pixels";
import { pointerPixels } from "../art/pointer";
import { signPixels } from "../art/signs";
import scene from "../content/street/bromsgrove.json";
import type { Camera, LevelN } from "../map/camera";
import { col } from "../map/palette";
import { LEVELS, TILE } from "../map/render";
import { OPEN_GROUND, type TileStore } from "../map/tileStore";
import { atHome, HOME, outside } from "./home";
import { longAgo, remembered } from "./marks";
import type { DeadShown, Shown } from "./messages";
import type { Between } from "./playback";
import { R } from "./rules";
import { sightOver, type Round, type Trail } from "./sight";
import { around, dashes, Dots, knot, pairs, soften, stitches, string, type P } from "./thread";
import { gatePixels, inBlue, inShade } from "./yard";

const names = new Map<number, string>();
const css = (px: number) => {
  let name = names.get(px);
  if (!name) names.set(px, (name = `rgb(${px & 255},${(px >>> 8) & 255},${(px >>> 16) & 255})`));
  return name;
};
const GOLD = [0, 1, 2, 3, 4].map((i) => col(`gold:${i}`));
const KNOT: [number, number, number] = [GOLD[0], GOLD[3], GOLD[4]];
/** Beyond what they can see the ground loses its colour, but the string keeps its gold, dimmed, so it can be followed. */
const dimmed = (c: number) => (c === GOLD[4] ? GOLD[3] : c === GOLD[3] ? GOLD[2] : remembered(c));
const same = (c: number) => c;
/** Everything placed by hand at the street view is drawn this many times bigger in the building view, for now. */
const FAT: Record<LevelN, number> = { 1: 4, 2: 1, 3: 1, 4: 1, 5: 1 };
/** how far they get, in map units, between one step and the next */
const STRIDE = { creep: 1, walk: 1.5, run: 2.2, dead: 0.9, hunting: 2 };
const LIFT = 1.5; // map units from their feet to their middle
const COMING = 24; // map units from the gate at which somebody opens it for them
const TRAIL = 60; // map units each side of the string that they've just seen
/** art pixels between the heads of the dead from far above, and from the head of whoever leads your people */
const HEADS_APART = 5, CLEAR_OF_LEAD = 10;

export interface Drawn {
  /** where the pointer at the edge is, in screen pixels, if what it points at is off the screen */
  pointer: [number, number] | null;
}

interface Figured extends Figure {
  img: HTMLCanvasElement;
}
interface Standing {
  /** their feet, in art pixels: whole ones when they stand still */
  x: number;
  y: number;
  figure: Figured;
}
type Place = { x: number; y: number };

function small(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}

export class Painter {
  private base = small(1, 1);
  private lit = small(1, 1);
  private mask = small(1, 1);
  private seen = { px: new Uint32Array(1), sign: "" };
  private figures = new Map<string, Figured>();
  private heads = new Map<string, HTMLCanvasElement>();
  private gates = new Map<string, { art: Pixels; img: HTMLCanvasElement; x: number; y: number }>();
  private pointers: Record<number, HTMLCanvasElement> = {};
  private signs = scene.places.map((p) => ({ id: p.id, x: p.signAt[0], y: p.signAt[1], art: signPixels(p.sign) }));
  private lying = scene.lying.map((p) => ({ x: p.at[0], y: p.at[1], figure: this.figure(`lying/${p.how}/${p.rags}/${p.left}`, () => fallenFigure(p.how, p.rags, p.left)) }));
  private rings: { for: number[]; level: LevelN; rings: P[][][] } | null = null;
  /** the dead whose heads were showing a moment ago keep showing, so they don't come and go */
  private showing = new Set<number>();

  constructor(private out: CanvasRenderingContext2D, private tiles: TileStore) {}

  private figure(key: string, make: () => Figure): Figured {
    let f = this.figures.get(key);
    if (!f) {
      const made = make();
      f = { ...made, img: toCanvas(made) };
      this.figures.set(key, f);
    }
    return f;
  }
  private head(key: string, make: () => Pixels): HTMLCanvasElement {
    let h = this.heads.get(key);
    if (!h) this.heads.set(key, (h = toCanvas(make())));
    return h;
  }

  /** What they can see now, as a picture to cut the full colours out with. Only worked out again when it moves. */
  private sight(w: number, h: number, rounds: Round[], edge: number, trail: Trail | null): HTMLCanvasElement {
    const { mask, seen } = this, end = trail?.line[trail.line.length - 1];
    const sign = [w, h, edge, ...rounds.flatMap((r) => [r.x, r.y, r.r]), ...(trail ? [trail.line.length, ...trail.line[0].map(Math.round), ...end!.map(Math.round)] : [])].join();
    if (sign === seen.sign) return mask.canvas;
    seen.sign = sign;
    if (mask.canvas.width !== w || mask.canvas.height !== h) {
      mask.canvas.width = w;
      mask.canvas.height = h;
      seen.px = new Uint32Array(w * h);
    }
    sightOver(seen.px, w, h, rounds, edge, trail);
    mask.putImageData(new ImageData(new Uint8ClampedArray(seen.px.buffer as ArrayBuffer), w, h), 0, 0);
    return mask.canvas;
  }

  /** Everyone near enough to see as a figure, between one moment and the next, the furthest first. */
  private everyone({ a, b, u }: Between, apu: number): Standing[] {
    const mid = (p: number, q: number) => p + (q - p) * u, out: Standing[] = [];
    const feet = (was: Place, now: Place) => (was.x === now.x && was.y === now.y ? { x: Math.round(now.x * apu), y: Math.round(now.y * apu) } : { x: mid(was.x, now.x) * apu, y: mid(was.y, now.y) * apu });
    const { low } = b, stride = STRIDE[b.pace ?? "walk"];
    const one = (was: Place & { walked: number }, p: Place & { who: string; walked: number; left: boolean; moving: boolean }, down: boolean, far: number) => {
      const step = p.moving && Math.floor(mid(was.walked, p.walked) / far) % 2 === 1, home = atHome(HOME, p.x, p.y);
      // inside the wall they take on your camp's own colour, like everything else in there
      out.push({ ...feet(was, p), figure: this.figure(`${p.who}/${down}/${step}/${p.left}/${home}`, () => {
        const f = personFigure(p.who, down, step, p.left);
        return home ? { ...f, ...inBlue(f) } : f;
      }) });
    };
    b.camp.forEach((c, i) => {
      if (c.out || c.indoors) return;
      const was = a.camp[i];
      one(was && !was.out ? was : c, c, false, STRIDE.walk);
    });
    b.people.forEach((p, i) => one(a.people[i] ?? p, p, low, stride));
    const before = new Map(a.dead.map((d) => [d.id, d]));
    for (const d of b.dead) {
      const was = before.get(d.id) ?? d, step = Math.floor(mid(was.walked, d.walked) / (d.after ? STRIDE.hunting : STRIDE.dead)) % 2 === 1, walks = d.after ? HUNTING : d.asleep ? ASLEEP : d.walks;
      out.push({ ...feet(was, d), figure: this.figure(`${walks}/${step}/${d.rags}/${d.hair}/${d.left}`, () => deadFigure(walks, step, d.rags, d.hair, d.left)) });
    }
    for (const { x, y, figure } of this.lying) out.push({ x: Math.round(x * apu), y: Math.round(y * apu), figure });
    return out.sort((p, q) => p.y - q.y);
  }

  /** The dead from far above: a small head each, but where they stand close together one head stands for a few. */
  private theirHeads({ a, b, u }: Between, apu: number, lead: P | null): { x: number; y: number; img: HTMLCanvasElement }[] {
    const before = new Map(a.dead.map((d) => [d.id, d])), out: { x: number; y: number; img: HTMLCanvasElement }[] = [], kept: DeadShown[] = [];
    const rank = (d: DeadShown) => (d.after ? 0 : this.showing.has(d.id) ? 1 : 2);
    for (const d of [...b.dead].sort((p, q) => rank(p) - rank(q) || p.id - q.id))
      if (d.after || kept.every((k) => Math.max(Math.abs(k.x - d.x), Math.abs(k.y - d.y)) * apu >= HEADS_APART)) kept.push(d);
    this.showing = new Set(kept.map((d) => d.id));
    for (const d of kept) {
      const was = before.get(d.id) ?? d;
      let x = (was.x + (d.x - was.x) * u) * apu, y = (was.y + (d.y - was.y) * u) * apu;
      if (lead) {
        // never hidden behind the leader's own head: beside it instead
        const dx = x - lead[0], dy = y - lead[1], away = Math.hypot(dx, dy);
        if (away < CLEAR_OF_LEAD) [x, y] = away > 0.01 ? [lead[0] + (dx / away) * CLEAR_OF_LEAD, lead[1] + (dy / away) * CLEAR_OF_LEAD] : [x + CLEAR_OF_LEAD, y];
      }
      out.push({ x, y, img: this.head(`dead/${d.id % 3}/${d.after}`, () => deadHeadPixels(d.id, d.after)) });
    }
    return out.sort((p, q) => p.y - q.y);
  }

  /** The string, the way ahead and how far each pace would carry. */
  private threads(s: Shown, lead: P | null, level: LevelN, apu: number, box: [number, number, number, number]): Dots {
    const f = FAT[level], { far } = LEVELS[level], thick = level === 1 ? 2 : 1, to = new Dots(...box, thick), bend = 6 * f * Math.min(1, apu / 2);
    if (s.tags && s.line.length > 2 && !far) {
      if (!this.rings || this.rings.for !== s.line || this.rings.level !== level) {
        // round the part of the way that's out on the street: nobody hears them inside the wall
        const ways = outside(HOME, s.line).map((way) => soften(pairs(way, apu), bend).map(([x, y]) => [x, y - LIFT * apu] as P));
        this.rings = { for: s.line, level, rings: (["run", "walk", "creep"] as const).map((p) => ways.map((way) => around(way, R.heard[p] * apu))) };
      }
      const [run, walk, creep] = this.rings.rings, k = level === 1 ? 2 : 1;
      for (const ring of run) dashes(to, ring, GOLD[1], 3 * k, 5 * k);
      for (const ring of walk) dashes(to, ring, GOLD[1], 5 * k, 4 * k);
      for (const ring of creep) dashes(to, ring, GOLD[2], 7 * k, 2 * k);
    }
    const tie = (x: number, y: number) => knot((X, Y, c) => to.put(X, Y, c), Math.round(x), Math.round(y), KNOT), gate = HOME.gate.map((v) => v * apu) as P;
    if (s.plan && s.plan.way.length > 2) {
      // where you'd be sending them, loosely stitched on until they go
      stitches(to, soften(pairs(s.plan.way, apu), bend), GOLD[3], GOLD[0], 5 * thick, 3 * thick, 0);
      tie(...gate);
    }
    string(to, soften(pairs(s.string, apu), bend), GOLD[3], GOLD[0]);
    if (s.string.length > 2 && (far || level === 3)) tie(...gate);
    if (lead && s.way.length > 2) {
      const way = [lead, ...pairs(s.way, apu).slice(1)], end = way[way.length - 1];
      stitches(to, soften(way, bend), GOLD[3], GOLD[0], (far ? 3 : 4) * thick, (far ? 2 : 3) * thick, 8 * f);
      if (!scene.places.some((p) => Math.hypot(p.stand[0] * apu - end[0], p.stand[1] * apu - end[1]) < 2 * apu)) tie(...end);
    }
    return to;
  }

  draw(cam: Camera, show: Between | null): Drawn {
    const { s, apu, level } = cam, { far } = LEVELS[level], f = FAT[level], [cx, cy] = cam.corner, x0 = Math.floor(cx / s), y0 = Math.floor(cy / s), w = Math.ceil(cam.W / s) + 1, h = Math.ceil(cam.H / s) + 1;
    const { base, lit, out } = this, faded = far ? longAgo : remembered;
    if (base.canvas.width !== w || base.canvas.height !== h)
      for (const c of [base, lit]) {
        c.canvas.width = w;
        c.canvas.height = h;
      }
    const tiles = this.tiles.onScreen(cam);
    base.fillStyle = css(faded(OPEN_GROUND));
    base.fillRect(0, 0, w, h);
    for (const { tx, ty, tile } of tiles) base.drawImage(tile.memory, tx * TILE - x0, ty * TILE - y0);

    out.imageSmoothingEnabled = false;
    const blowUp = () => out.drawImage(base.canvas, 0, 0, w, h, x0 * s - cx, y0 * s - cy, w * s, h * s);
    if (!show) {
      blowUp();
      return { pointer: null };
    }

    const { a, b, u } = show, p1 = b.people[0], p0 = a.people[0] ?? p1;
    const at: P | null = p1 ? [p0.x + (p1.x - p0.x) * u, p0.y + (p1.y - p0.y) * u] : null, lead: P | null = at && [at[0] * apu, at[1] * apu];
    const everyone = far ? [] : this.everyone(show, apu);
    const lines = this.threads(b, lead, level, apu, [x0, y0, x0 + w, y0 + h]);
    const mark = (ctx: CanvasRenderingContext2D, ink: (c: number) => number) => {
      for (let i = 0, was = -1; i < lines.cs.length; i++) {
        if (lines.cs[i] !== was) ctx.fillStyle = css(ink((was = lines.cs[i])));
        ctx.fillRect(lines.xs[i] - x0, lines.ys[i] - y0, lines.fat, lines.fat);
      }
    };
    const signs = (ctx: CanvasRenderingContext2D, ink: (c: number) => number) => {
      const k = level === 1 ? 2 : 1;
      for (const sign of this.signs) {
        const X = Math.floor(sign.x * apu) - 4 * k - x0, Y = Math.floor(sign.y * apu) - 4 * k - y0, own = b.plan?.place === sign.id ? same : ink; // the place you're thinking of stands out
        if (X < -20 || Y < -20 || X > w + 20 || Y > h + 20) continue;
        for (let j = 2; j < 11 * k; j++)
          for (let i = 2; i < 11 * k; i++)
            if (!far && (i >= 9 * k || j >= 9 * k)) {
              ctx.fillStyle = css(ink(inShade(this.tiles.groundAt(level, X + x0 + i - 1, Y + y0 + j - 1))));
              ctx.fillRect(X + i - 1, Y + j - 1, 1, 1);
            }
        for (let j = 0; j < 9; j++)
          for (let i = 0; i < 9; i++) {
            ctx.fillStyle = css(own(sign.art.px[j * 9 + i]));
            ctx.fillRect(X + i * k, Y + j * k, k, k);
          }
      }
    };
    if (!far) {
      mark(base, b.plan ? same : dimmed);
      signs(base, remembered);
    }

    // what they can see now, laid over what they remember
    const edge = far ? 2 : 4 * f, rounds: Round[] = [{ x: Math.round(HOME.middle[0] * apu) - x0, y: Math.round(HOME.middle[1] * apu) - y0, r: R.lookout * apu }];
    if (lead) rounds.push({ x: Math.round(lead[0]) - x0, y: Math.round(lead[1] - LIFT * apu) - y0, r: R.sight * apu });
    const near = rounds.filter((r) => r.x + r.r + 2 * edge > 0 && r.y + r.r + 2 * edge > 0 && r.x - r.r - 2 * edge < w && r.y - r.r - 2 * edge < h);
    const trail = far && b.string.length > 2 ? { line: pairs(b.string, apu).map(([x, y]) => [x - x0, y - y0] as P), r: TRAIL * apu } : null;
    if (near.length || trail) {
      const mask = this.sight(w, h, near, edge, trail);
      lit.globalCompositeOperation = "source-over";
      lit.fillStyle = css(OPEN_GROUND);
      lit.fillRect(0, 0, w, h);
      for (const { tx, ty, tile } of tiles) lit.drawImage(tile.colour, tx * TILE - x0, ty * TILE - y0);
      if (!far) {
        mark(lit, same);
        signs(lit, same);
      }
      // everyone's shadow: the ground one step darker, down and to the right
      for (const p of everyone)
        for (let j = 0; j < 2; j++)
          for (let i = -1; i < 6 - j; i++) {
            const X = Math.round(p.x) + i * f, Y = Math.round(p.y) + (j - 1) * f;
            if (X < x0 || Y < y0 || X >= x0 + w || Y >= y0 + h) continue;
            for (let q = 0; q < f; q++)
              for (let r = 0; r < f; r++) {
                lit.fillStyle = css(inShade(this.tiles.groundAt(level, X + r, Y + q)));
                lit.fillRect(X + r - x0, Y + q - y0, 1, 1);
              }
          }
      lit.globalCompositeOperation = "destination-in";
      lit.drawImage(mask, 0, 0);
      base.drawImage(lit.canvas, 0, 0);
    }
    // from far above the string and the signs are what you steer by, so they're never dimmed
    if (far) {
      mark(base, same);
      signs(base, same);
    }
    blowUp();

    // the rest goes on at the screen's own pixels, so it glides along with the view instead of trembling against it
    if (far) {
      const put = (x: number, y: number, img: HTMLCanvasElement) => out.drawImage(img, Math.round(x * s) - (img.width >> 1) * s - cx, Math.round(y * s) - (img.height >> 1) * s - cy, img.width * s, img.height * s);
      for (const d of this.theirHeads(show, apu, lead)) put(d.x, d.y, d.img);
      if (lead) put(lead[0], lead[1], this.head(p1.who, () => headPixels(p1.who, col("ink:0"))));
    } else {
      const A = level === 1 ? 2 : apu, open = [...b.people, ...b.camp.filter((c) => c.moving)].some((p) => Math.hypot(p.x - HOME.gate[0], p.y - HOME.gate[1]) < COMING), key = `${A}/${open}`;
      let gate = this.gates.get(key);
      if (!gate) {
        const g = gatePixels(A, open);
        this.gates.set(key, (gate = { ...g, img: toCanvas(g.art) }));
      }
      out.drawImage(gate.img, gate.x * f * s - cx, gate.y * f * s - cy, gate.art.w * f * s, gate.art.h * f * s);
      for (const { x, y, figure: g } of everyone) out.drawImage(g.img, Math.round(x * s) - g.fx * f * s - cx, Math.round(y * s) - g.fy * f * s - cy, g.w * f * s, g.h * f * s);
    }

    // which way to go back to them, or home, when you've looked away
    const [bx, by] = at ?? HOME.middle;
    if (cam.shows(bx, by)) return { pointer: null };
    const pointer = cam.edge(bx, by, 20), [X, Y] = cam.toScreen(bx, by), turn = Math.round((Math.atan2(Y - pointer[1], X - pointer[0]) / Math.PI) * 32);
    const p = (this.pointers[turn] ??= toCanvas(pointerPixels((turn / 32) * Math.PI)));
    out.drawImage(p, Math.round(pointer[0]) - ((p.width - 1) / 2) * s, Math.round(pointer[1]) - ((p.height - 1) / 2) * s, p.width * s, p.height * s);
    return { pointer };
  }
}
