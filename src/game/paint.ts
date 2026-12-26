// Draws the town, one picture at a time (bible 7.7, 9.7, 14.1, 14.2). By day: what your people can see in full colour,
// everywhere else the way they remember it. After dark: grey, with whatever a lamp or a fire falls on, and your own yard
// as plain as day. Over that go the string, the boards on places, the gates and everyone about, the furthest first. From
// far above, a group is its leader's head on the string and the dead are small bald heads. The ground is put together
// small, in art pixels, then blown up whole, so nothing ever falls between two pixels.
import { ASLEEP, BIG, BIG_WALK, BURNER, BURNING_UP, deadFigure, fallenFigure, HUNTER, HUNTER_AFTER, HUNTING, STILL, SUNNED, WALKER, type Figure } from "../art/figures";
import { deadHeadPixels } from "../art/heads";
import { toCanvas, type Pixels } from "../art/pixels";
import { pointerPixels } from "../art/pointer";
import { signPixels } from "../art/signs";
import { gateOf } from "../camp/draw";
import { NOTHING, type Scenery } from "../camp/look";
import { inTint, scarfOf, shaded } from "../camp/tint";
import type { Camera, LevelN } from "../map/camera";
import { col } from "../map/palette";
import { fillRings } from "../map/raster";
import { LEVELS, TILE } from "../map/render";
import { dressOf, figureOf, type Dress } from "../people/figure";
import { headOf } from "../people/head";
import { HAIR, type Look } from "../people/portrait";
import { longAgo, remembered } from "../street/marks";
import { R, type Pace } from "../street/rules";
import { around, dashes, Dots, eachPixel, knot, pairs, soften, stitches, string, type P } from "../street/thread";
import { lengthOf } from "../street/lines";
import type { Ghost } from "./ghosts";
import type { Body, Moment, Sign, Staked, Zed } from "./messages";
import type { Between } from "./playback";
import { poolsOver, sightOver, type Round } from "./sight";
import { Falling, GLOOM, NOON, noonAt } from "./sky";
import { OPEN_GROUND, type TileStore } from "./tileStore";
import { cutAt } from "./tracks";

const names = new Map<number, string>();
const css = (px: number) => {
  let name = names.get(px);
  if (!name) names.set(px, (name = `rgb(${px & 255},${(px >>> 8) & 255},${(px >>> 16) & 255})`));
  return name;
};
const GOLD = [0, 1, 2, 3, 4].map((i) => col(`gold:${i}`)), KNOT: [number, number, number] = [GOLD[0], GOLD[3], GOLD[4]], INK = col("ink:0"), RED = col("red:2"), CYAN = [1, 2, 3].map((i) => col(`cyan:${i}`));
/** Beyond what they can see the ground loses its colour, but the string keeps its gold, dimmed, so it can be followed. */
const dimmed = (c: number) => (c === GOLD[4] ? GOLD[3] : c === GOLD[3] ? GOLD[2] : remembered(c));
const same = (c: number) => c;
const FAT: Record<LevelN, number> = { 1: 4, 2: 1, 3: 1, 4: 1, 5: 1 };
const STRIDE: Record<Pace | "dead" | "hunting", number> = { creep: 1, walk: 1.5, run: 2.2, dead: 0.9, hunting: 2 };
const LIFT = 1.5, COMING = 26, TRAIL = 60, HEADS_APART = 5, CLEAR_OF_LEAD = 10;
/** what the dark does to a colour: most of it gone, and nearly all of the light */
const GREY = "rgb(128,128,128)", NIGHT = "rgb(98,98,106)", NIGHT_FAR = "rgb(150,150,160)", WARM = "rgb(255,232,186)", YARD = "rgb(222,221,221)", HEARTH = "rgb(236,196,140)", COLD = "rgb(176,236,240)";
const DUSK = ["rgb(250,228,206)", "rgb(238,198,166)"], DAWN = ["rgb(246,234,232)", "rgb(222,208,216)"];

/** Everything the picture's made from, besides where everybody is. */
export interface Scene {
  scenery: Scenery;
  signs: Sign[];
  routes: Record<string, number[]>;
  plan: number[] | null;
  stakes: Staked | null;
  /** the place you're thinking of sending somebody */
  picked: string | null;
  looks: Record<string, Look>;
  night: boolean;
  dawn: number;
  dusk: number;
  /** the days are going by: hold the light still */
  still: boolean;
  /** which group the view's keeping up with */
  follow: string | null;
}
interface Figured extends Figure {
  img: HTMLCanvasElement;
}
interface Standing {
  x: number;
  y: number;
  figure: Figured;
}
type Shade = "" | "dark" | "red";
/** a colour laid over the whole picture, and how */
type Light = [GlobalCompositeOperation, string];
type Place = { x: number; y: number };

function small(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}
const mixed = (px: number, k: number, [r, g, b]: [number, number, number]) => {
  const L = ((px & 255) * 0.299 + ((px >>> 8) & 255) * 0.587 + ((px >>> 16) & 255) * 0.114) * k;
  return ((255 << 24) | (Math.round(Math.min(255, L * b + 6)) << 16) | (Math.round(Math.min(255, L * g + 6)) << 8) | Math.round(Math.min(255, L * r + 6))) >>> 0;
};
/** What's lit from the inside, in one of the dead: a machine's eye, and a cooler that's running red hot. */
const LIT = new Set([col("cyan:2"), col("rust:4")]);
/** Somebody in the dark, or with the red of danger round them. */
function inDark(f: Figure, how: Shade, yours: boolean): Figure {
  if (!how) return f;
  const px = f.px.map((c) => (c >>> 24 ? (!yours && LIT.has(c) ? c : mixed(c, yours ? 0.52 : 0.34, yours ? [1, 0.98, 1.06] : [0.98, 1, 1.02])) : 0));
  if (how === "red") {
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= f.w || y >= f.h ? 0 : f.px[y * f.w + x]);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (at(x, y) && (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1))) px[y * f.w + x] = col("red:1");
  }
  return { ...f, px };
}
const CLOTHS = ["dust:3", "sand:3", "wood:3", "denim:3", "olive:3", "rust:2", "brick:3", "sea:3"], SKINS = ["skinA", "skinB", "skinC", "skinAB"], HAIRS = Object.keys(HAIR);
/** Somebody nobody's introduced: the same every time for the same number. */
export function anyDress(who: string): Dress {
  if (who.startsWith("machine")) return { shape: who.split(":").slice(0, 2).join(":"), cloth: "dust:3", hair: "ink:1", skin: "skinA" };
  const n = Number(who.split(":")[1] ?? 0) * 7919 + 13, [ramp, i] = HAIR[HAIRS[n % HAIRS.length]];
  return { shape: n % 5 === 0 ? "hood" : n % 7 === 0 ? "pack" : "plain", cloth: CLOTHS[(n >> 3) % CLOTHS.length], hair: `${ramp}:${i}`, skin: SKINS[(n >> 5) % SKINS.length] };
}

export class Painter {
  private base = small(1, 1);
  private lit = small(1, 1);
  private glow = small(1, 1);
  private masks = new Map<string, { ctx: CanvasRenderingContext2D; px: Uint32Array; sign: string }>();
  private figures = new Map<string, Figured>();
  private heads = new Map<string, HTMLCanvasElement>();
  private gates = new Map<string, { art: Pixels; img: HTMLCanvasElement; x: number; y: number }>();
  private pointers: Record<number, HTMLCanvasElement> = {};
  private boards = new Map<string, Pixels>();
  private rings: { for: number[]; sign: string; rings: P[][][] } | null = null;
  private dresses = new Map<string, { of: Look; dress: Dress; key: string }>();
  /** the dead whose heads were showing a moment ago keep showing, so they don't come and go */
  private showing = new Set<number>();
  scene: Scene = { scenery: NOTHING, signs: [], routes: {}, plan: null, stakes: null, picked: null, looks: {}, night: false, dawn: 6, dusk: 20, still: false, follow: null };

  constructor(private out: CanvasRenderingContext2D, private tiles: TileStore) {}

  private figure(key: string, make: () => Figure): Figured {
    let f = this.figures.get(key);
    if (!f) {
      const made = make();
      f = { ...made, img: toCanvas(made) };
      if (this.figures.size > 1500) this.figures.clear();
      this.figures.set(key, f);
    }
    return f;
  }
  private head(key: string, make: () => Pixels): HTMLCanvasElement {
    let h = this.heads.get(key);
    if (!h) this.heads.set(key, (h = toCanvas(make())));
    return h;
  }
  private dress(who: string): { dress: Dress; key: string } {
    const of = this.scene.looks[who], had = this.dresses.get(who);
    if (had && had.of === of) return had;
    const dress = of ? dressOf(of) : anyDress(who), made = { of, dress, key: `${dress.shape}/${dress.cloth}/${dress.hair}/${dress.skin}` };
    this.dresses.set(who, made);
    return made;
  }
  /** A picture to cut others out with, only worked out again when something about it changes. */
  private mask(name: string, w: number, h: number, sign: string, fill: (px: Uint32Array) => void): HTMLCanvasElement {
    let m = this.masks.get(name);
    if (!m) this.masks.set(name, (m = { ctx: small(w, h), px: new Uint32Array(w * h), sign: "" }));
    const full = `${w}/${h}/${sign}`;
    if (full === m.sign) return m.ctx.canvas;
    m.sign = full;
    if (m.ctx.canvas.width !== w || m.ctx.canvas.height !== h) {
      m.ctx.canvas.width = w;
      m.ctx.canvas.height = h;
      m.px = new Uint32Array(w * h);
    }
    fill(m.px);
    m.ctx.putImageData(new ImageData(new Uint8ClampedArray(m.px.buffer as ArrayBuffer), w, h), 0, 0);
    return m.ctx.canvas;
  }

  /** Everyone near enough to see as a figure, between one moment and the next, the furthest first. */
  private everyone({ a, b, u }: Between, apu: number, shade: (x: number, y: number) => Shade): Standing[] {
    const fire = b.lights.find((l) => l.hearth), warm = (p: Place) => !!fire && (fire.x - p.x) ** 2 + (fire.y - p.y) ** 2 < (fire.r * 0.8) ** 2;
    const mid = (p: number, q: number) => p + (q - p) * u, out: Standing[] = [];
    const feet = (was: Place, now: Place) => (was.x === now.x && was.y === now.y ? { x: Math.round(now.x * apu), y: Math.round(now.y * apu) } : { x: mid(was.x, now.x) * apu, y: mid(was.y, now.y) * apu });
    const were = new Map(a.bodies.map((p) => [p.who, p])), pace = b.foot?.pace ?? "walk";
    for (const p of b.bodies) {
      const old = were.get(p.who), was: Body = old && Math.hypot(old.x - p.x, old.y - p.y) < 30 ? old : p, far = p.low ? STRIDE.creep : pace === "run" ? STRIDE.run : STRIDE.walk;
      const stride = p.moving && Math.floor(mid(was.walked, p.walked) / far) % 2 === 1, { dress, key } = this.dress(p.who), how: Shade = shade(p.x, p.y) ? "dark" : "", tint = warm(p) ? undefined : p.tint;
      out.push({ ...feet(was, p), figure: this.figure(`${key}/${!!p.low}/${stride}/${p.left}/${p.scarf ?? p.yours}/${tint ?? ""}/${how}`, () => {
        const f = figureOf(dress, !!p.low, stride, p.left, p.scarf ? scarfOf(p.scarf) : p.yours);
        return inDark(tint ? { ...f, ...inTint(tint, f) } : f, how, true);
      }) });
    }
    const before = new Map(a.dead.map((d) => [d.id, d]));
    for (const d of b.dead) {
      const old = before.get(d.id), was: Zed = old && Math.hypot(old.x - d.x, old.y - d.y) < 30 ? old : d, step = Math.floor(mid(was.walked, d.walked) / (d.after ? STRIDE.hunting : STRIDE.dead)) % 2 === 1, bare = d.kind === "quick", walks = d.kind === "big" ? (d.knocks ? BIG : BIG_WALK) : d.kind === "still" ? STILL : d.kind === "burns" ? (d.after ? BURNING_UP : BURNER) : d.kind === "hunts" ? (d.after ? HUNTER_AFTER : HUNTER) : d.after ? HUNTING : d.asleep ? ASLEEP : d.kind === "slow" ? SUNNED : d.kind === "walks" ? WALKER : d.walks, how = shade(d.x, d.y), edge: Shade = how && d.after ? "red" : how;
      // what's coming off them, a little further up every so often
      const steam = d.steam ? ((b.n + d.id * 7) >> 3) % 4 : -1;
      if (d.down) out.push({ ...feet(was, d), figure: this.figure(`d${d.kind}/${d.rags}/${d.left}/${steam}/${how}`, () => inDark(fallenFigure(d.kind === "burns" ? "burnt" : "face", d.rags, d.left, steam), how, false)) });
      else out.push({ ...feet(was, d), figure: this.figure(`z${walks}/${step}/${d.rags}/${d.hair}/${d.left}/${d.after}/${bare}/${edge}/${steam}`, () => inDark(deadFigure(walks, step, d.rags, d.hair, d.left, d.after, bare, steam), edge, false)) });
    }
    for (const l of b.lying) {
      const how: Shade = shade(l.x, l.y) ? "dark" : "";
      out.push({ x: Math.round(l.x * apu), y: Math.round(l.y * apu), figure: this.figure(`l${l.how}/${l.rags}/${l.left}/${how}`, () => inDark(fallenFigure(l.how, l.rags, l.left), how, false)) });
    }
    return out.sort((p, q) => p.y - q.y);
  }

  /** The dead from far above: a small head each, but where they stand close together one head stands for a few. */
  private theirHeads({ a, b, u }: Between, apu: number, leads: P[]): { x: number; y: number; img: HTMLCanvasElement }[] {
    const before = new Map(a.dead.map((d) => [d.id, d])), out: { x: number; y: number; img: HTMLCanvasElement }[] = [], cells = new Map<number, Zed[]>(), kept: Zed[] = [], size = HEADS_APART / apu;
    const rank = (d: Zed) => (d.after ? 0 : this.showing.has(d.id) ? 1 : 2);
    for (const d of b.dead.filter((q) => !q.down).sort((p, q) => rank(p) - rank(q) || p.id - q.id)) {
      const cx = Math.floor(d.x / size), cy = Math.floor(d.y / size);
      let clear = true;
      for (let j = -1; j <= 1 && clear; j++) for (let i = -1; i <= 1 && clear; i++) for (const k of cells.get((cy + j) * 65536 + cx + i) ?? []) if (Math.max(Math.abs(k.x - d.x), Math.abs(k.y - d.y)) < size) clear = false;
      if (!clear) continue;
      kept.push(d);
      const k = cy * 65536 + cx, l = cells.get(k);
      if (l) l.push(d);
      else cells.set(k, [d]);
    }
    this.showing = new Set(kept.map((d) => d.id));
    for (const d of kept) {
      const was = before.get(d.id) ?? d;
      let x = (was.x + (d.x - was.x) * u) * apu, y = (was.y + (d.y - was.y) * u) * apu;
      for (const lead of leads) {
        // never hidden behind a leader's own head: beside it instead
        const dx = x - lead[0], dy = y - lead[1], away = Math.hypot(dx, dy);
        if (away < CLEAR_OF_LEAD) [x, y] = away > 0.01 ? [lead[0] + (dx / away) * CLEAR_OF_LEAD, lead[1] + (dy / away) * CLEAR_OF_LEAD] : [x + CLEAR_OF_LEAD, y];
      }
      out.push({ x, y, img: this.head(`dead/${d.id % 3}/${d.after}`, () => deadHeadPixels(d.id, d.after)) });
    }
    return out.sort((p, q) => p.y - q.y);
  }

  /** Every string there is: the group you're with, the others, and the one you're thinking of. */
  private threads(m: Moment, spots: Map<string, P>, level: LevelN, apu: number, box: [number, number, number, number]): Dots {
    const f = FAT[level], { far } = LEVELS[level], thick = level === 1 ? 2 : 1, to = new Dots(...box, thick), bend = 6 * f * Math.min(1, apu / 2), { foot } = m, { routes, plan, stakes, scenery } = this.scene;
    const tie = (x: number, y: number) => knot((X, Y, c) => to.put(X, Y, c), Math.round(x), Math.round(y), KNOT), home = scenery.camps.find((c) => c.id === "home"), gate = (home?.gate ?? [0, 0]).map((v) => v * apu) as P;
    if (foot && foot.line.length > 2 && !far) {
      const sign = `${level}/${foot.heard.walk}`;
      if (!this.rings || this.rings.for !== foot.line || this.rings.sign !== sign) {
        // round the part of the way that's out on the street: nobody hears them inside the wall
        const ways = [foot.line].map((way) => soften(pairs(way, apu), bend).map(([x, y]) => [x, y - LIFT * apu] as P));
        this.rings = { for: foot.line, sign, rings: (["run", "walk", "creep"] as const).map((p) => ways.map((way) => around(way, foot.heard[p] * apu))) };
      }
      const [run, walk, creep] = this.rings.rings, k = level === 1 ? 2 : 1;
      for (const ring of run) dashes(to, ring, GOLD[1], 3 * k, 5 * k);
      for (const ring of walk) dashes(to, ring, GOLD[1], 5 * k, 4 * k);
      for (const ring of creep) dashes(to, ring, GOLD[2], 7 * k, 2 * k);
    }
    if (plan && plan.length > 2) {
      stitches(to, soften(pairs(plan, apu), bend), GOLD[3], GOLD[0], 5 * thick, 3 * thick, 0);
      tie(...gate);
    }
    if (stakes) {
      for (const l of stakes.lines) {
        const line = pairs(l, apu), every = Math.max(6, 12 * apu);
        string(to, line, GOLD[3], GOLD[0]);
        let next = 0;
        eachPixel(line, (x, y, d) => {
          if (d < next) return;
          next += every;
          for (let k = far ? -1 : -3 * f; k <= f; k++) to.put(Math.round(x), Math.round(y) + k, k < 0 ? GOLD[4] : GOLD[1]);
        });
      }
      for (let i = 0; i + 1 < stakes.ties.length; i += 2) tie(stakes.ties[i] * apu, stakes.ties[i + 1] * apu);
    }
    let tied = !!plan;
    for (const g of m.out) {
      if (foot?.id === g.id) continue;
      const line = routes[g.id], lead = spots.get(g.id);
      if (!line || line.length < 4 || !lead) continue;
      const behind = cutAt(line, g.d);
      string(to, soften(pairs(behind, apu), bend), GOLD[3], GOLD[0]);
      if (!g.back && !g.inside) {
        const left = lengthOf(line) - g.d;
        if (left > 2) {
          const on = [lead, ...pairs(line.slice(Math.max(0, behind.length - 2)), apu).slice(1)];
          stitches(to, soften(on, bend), GOLD[3], GOLD[0], (far ? 3 : 4) * thick, (far ? 2 : 3) * thick, 8 * f);
        }
      }
      tied = true;
    }
    if (foot) {
      const lead = spots.get(foot.id);
      if (foot.string.length > 2) {
        string(to, soften(pairs(foot.string, apu), bend), GOLD[3], GOLD[0]);
        tied = true;
      }
      if (lead && foot.way.length > 2) {
        const way = [lead, ...pairs(foot.way, apu).slice(1)], end = way[way.length - 1];
        stitches(to, soften(way, bend), GOLD[3], GOLD[0], (far ? 3 : 4) * thick, (far ? 2 : 3) * thick, 8 * f);
        tie(...end);
      }
    }
    if (tied && (far || level === 3)) tie(...gate);
    return to;
  }

  /** A name, and whatever they last told everybody, over somebody's head. */
  private tag({ W, H, dpr }: Camera, x: number, feet: number, high: number, f: number, { name, says }: Ghost, yours: P[]) {
    if (x < 0 || x > W || feet < 0 || feet > H) return;
    const { out } = this, s = Math.ceil((5 / 3) * dpr), big = Math.round(6.6 * s), small = Math.round(6 * s), fonts = [`700 ${big}px Manrope, sans-serif`, `500 ${small}px Manrope, sans-serif`];
    out.save();
    out.textBaseline = "alphabetic";
    out.textAlign = "left";
    const wide = Math.ceil(Math.max(...[name, says].map((t, i) => ((out.font = fonts[i]), out.measureText(t).width))) / s) + 8, tall = 19, X = Math.round(Math.max(2 * s, Math.min(W - (wide + 2) * s, x - (wide / 2) * s))), over = Math.round(feet - high - tall * s), under = Math.round(feet + (3 + 3 * f) * s);
    // never over your own people: under its feet instead, or not at all
    const clear = (y: number) => y >= 2 * s && !yours.some(([px, py]) => px > X - 5 * f * s && px < X + (wide + 5 * f) * s && py > y - 2 * s && py < y + (tall + 15 * f) * s), Y = clear(over) ? over : clear(under) ? under : null;
    if (Y === null) return out.restore();
    out.fillStyle = css(CYAN[0]);
    out.fillRect(Math.round(x), Y === over ? Y + tall * s : Y - 3 * s, s, 3 * s);
    out.fillStyle = css(INK);
    out.fillRect(X + s, Y, (wide - 2) * s, tall * s);
    out.fillRect(X, Y + s, wide * s, (tall - 2) * s);
    for (const [i, t] of [name, says].entries()) {
      out.font = fonts[i];
      out.fillStyle = css(CYAN[i ? 1 : 2]);
      out.fillText(t, X + 4 * s, Y + (i ? 15.5 : 8) * s);
    }
    out.restore();
  }

  private falling = new Falling();
  /** Something's moving in the sky, whether or not anybody is. */
  get weather() {
    return Falling.moves(this.scene.scenery.sky);
  }
  /** What time of day the light says it is: how strongly to colour it, if at all. */
  private tone(hour: number): string | null {
    const { night, dawn, dusk, still } = this.scene;
    if (night || still) return null;
    if (hour > dusk - 0.6) return DUSK[1];
    if (hour > dusk - 1.6) return DUSK[0];
    if (hour < dawn + 0.5) return DAWN[1];
    if (hour < dawn + 1.3) return DAWN[0];
    return null;
  }

  /** `flat`: nobody's about yet: only the map. Gives back where the pointer at the edge is, in screen pixels. */
  draw(cam: Camera, show: Between | null, back: { x: number; y: number } | null): { pointer: [number, number] | null } {
    const { s, apu, level } = cam, { far } = LEVELS[level], f = FAT[level], [cx, cy] = cam.corner, x0 = Math.floor(cx / s), y0 = Math.floor(cy / s), w = Math.ceil(cam.W / s) + 1, h = Math.ceil(cam.H / s) + 1;
    const { base, lit, glow, out, scene } = this, faded = far ? longAgo : remembered, { night } = scene;
    if (base.canvas.width !== w || base.canvas.height !== h)
      for (const c of [base, lit, glow]) {
        c.canvas.width = w;
        c.canvas.height = h;
      }
    const tiles = this.tiles.onScreen(cam);
    base.globalCompositeOperation = "source-over";
    base.fillStyle = css(faded(OPEN_GROUND));
    base.fillRect(0, 0, w, h);
    for (const { tx, ty, tile } of tiles) base.drawImage(tile.memory, tx * TILE - x0, ty * TILE - y0);
    const over = (c: CanvasRenderingContext2D, how: GlobalCompositeOperation, colour: string) => {
      c.globalCompositeOperation = how;
      c.fillStyle = colour;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = "source-over";
    };
    if (night) over(base, "multiply", far ? NIGHT_FAR : NIGHT);

    out.imageSmoothingEnabled = false;
    const blowUp = () => out.drawImage(base.canvas, 0, 0, w, h, x0 * s - cx, y0 * s - cy, w * s, h * s);
    if (!show) {
      blowUp();
      return { pointer: null };
    }

    const { a, b, u } = show, were = new Map(a.out.map((g) => [g.id, g])), spots = new Map<string, P>(), mids = new Map<string, P>();
    for (const g of b.out) {
      const was = were.get(g.id), from = was && Math.hypot(was.x - g.x, was.y - g.y) < 60 ? was : g, x = from.x + (g.x - from.x) * u, y = from.y + (g.y - from.y) * u;
      mids.set(g.id, [x, y]);
      spots.set(g.id, [x * apu, y * apu]);
    }
    const lights: Round[] = night ? b.lights.map((l) => ({ x: Math.round(l.x * apu) - x0, y: Math.round(l.y * apu) - y0, r: l.r * apu })) : [];
    const home = scene.scenery.camps.find((c) => c.id === "home"), ring = home && !home.gone ? home.ring : null;
    // is somebody standing in the dark?
    const inRing = (x: number, y: number) => {
      if (!ring) return false;
      let c = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c;
      return c;
    };
    const shade = (x: number, y: number): Shade => (!night || inRing(x, y) || b.lights.some((l) => (l.x - x) ** 2 + ((l.y - y) * 1.15) ** 2 < (l.r * 0.72) ** 2) ? "" : "dark");
    const everyone = far ? [] : this.everyone(show, apu, shade);
    const lines = this.threads(b, spots, level, apu, [x0, y0, x0 + w, y0 + h]);
    const mark = (ctx: CanvasRenderingContext2D, ink: (c: number) => number) => {
      for (let i = 0, was = -1; i < lines.cs.length; i++) {
        if (lines.cs[i] !== was) ctx.fillStyle = css(ink((was = lines.cs[i])));
        ctx.fillRect(lines.xs[i] - x0, lines.ys[i] - y0, lines.fat, lines.fat);
      }
    };
    const signs = (ctx: CanvasRenderingContext2D, ink: (c: number) => number) => {
      const k = level === 1 ? 2 : 1;
      for (const sign of scene.signs) {
        const key = `${sign.what}/${sign.own ? "own" : sign.done ? "done" : ""}`;
        let art = this.boards.get(key);
        if (!art) this.boards.set(key, (art = signPixels(sign.what, sign.own ? "own" : sign.done ? "done" : "")));
        const half = art.w >> 1, X = Math.floor(sign.x * apu) - half * k - x0, Y = Math.floor(sign.y * apu) - half * k - y0, own = scene.picked === sign.id ? same : ink; // the place you're thinking of stands out
        if (X < -20 || Y < -20 || X > w + 20 || Y > h + 20) continue;
        if (!far)
          for (let j = 2; j < (art.h + 2) * k; j++)
            for (let i = 2; i < (art.w + 2) * k; i++)
              if (i >= art.w * k || j >= art.h * k) {
                ctx.fillStyle = css(ink(shaded(this.tiles.groundAt(level, X + x0 + i - 1, Y + y0 + j - 1))));
                ctx.fillRect(X + i - 1, Y + j - 1, 1, 1);
              }
        for (let j = 0; j < art.h; j++)
          for (let i = 0; i < art.w; i++) {
            ctx.fillStyle = css(own(art.px[j * art.w + i]));
            ctx.fillRect(X + i * k, Y + j * k, k, k);
          }
      }
    };
    if (!far) {
      mark(base, scene.plan ? same : dimmed);
      signs(base, remembered);
    }

    // what they can see now, laid over what they remember
    const edge = far ? 2 : 4 * f, rounds: Round[] = b.eyes.map((e, i) => {
      const was = a.eyes[i], from = was && a.eyes.length === b.eyes.length && Math.hypot(was.x - e.x, was.y - e.y) < 60 ? was : e;
      return { x: Math.round((from.x + (e.x - from.x) * u) * apu) - x0, y: Math.round((from.y + (e.y - from.y) * u) * apu) - y0, r: e.r * apu };
    }).filter((r) => r.x + r.r + 2 * edge > 0 && r.y + r.r + 2 * edge > 0 && r.x - r.r - 2 * edge < w && r.y - r.r - 2 * edge < h);
    const trails: P[][] = [];
    if (far) for (const g of b.out) {
      const line = g.id === b.foot?.id ? b.foot.string : scene.routes[g.id] ? cutAt(scene.routes[g.id], g.d) : null;
      if (line && line.length > 2) trails.push(pairs(line, apu).map(([x, y]) => [x - x0, y - y0] as P));
    }
    const colours = (c: CanvasRenderingContext2D) => {
      c.globalCompositeOperation = "source-over";
      c.fillStyle = css(OPEN_GROUND);
      c.fillRect(0, 0, w, h);
      for (const { tx, ty, tile } of tiles) c.drawImage(tile.colour, tx * TILE - x0, ty * TILE - y0);
      if (!far) {
        mark(c, same);
        signs(c, same);
      }
      // everyone's shadow: the ground one step darker, down and to the right
      for (const p of everyone)
        for (let j = 0; j < 2; j++)
          for (let i = -1; i < 6 - j; i++) {
            const X = Math.round(p.x) + i * f, Y = Math.round(p.y) + (j - 1) * f;
            if (X < x0 || Y < y0 || X >= x0 + w || Y >= y0 + h) continue;
            for (let q = 0; q < f; q++)
              for (let r = 0; r < f; r++) {
                c.fillStyle = css(shaded(this.tiles.groundAt(level, X + r, Y + q)));
                c.fillRect(X + r - x0, Y + q - y0, 1, 1);
              }
          }
    };
    const cut = (c: CanvasRenderingContext2D, m: HTMLCanvasElement) => {
      c.globalCompositeOperation = "destination-in";
      c.drawImage(m, 0, 0);
      c.globalCompositeOperation = "source-over";
      base.drawImage(c.canvas, 0, 0);
    };
    // a camp's colour never changes with the weather or the time of day (bible 14.1), so the light falls round it
    const { sky, dress, camps } = scene.scenery, noon = night || scene.still ? 0 : noonAt(b.hour, sky, dress === "hot"), fall = (c: CanvasRenderingContext2D, light: Light[]) => {
      if (!light.length) return;
      c.save();
      c.beginPath();
      c.rect(0, 0, w, h);
      for (const { gone, tint, ring: wall, owned } of camps)
        if (!gone && tint) for (const line of [wall, ...owned]) line.forEach(([x, y], i) => (i ? c.lineTo(Math.round(x * apu) - x0, Math.round(y * apu) - y0) : c.moveTo(Math.round(x * apu) - x0, Math.round(y * apu) - y0)));
      c.clip("evenodd");
      for (const [how, colour] of light) over(c, how, colour);
      c.restore();
    };
    if (noon > 1) fall(base, NOON[noon - 1]);
    if (rounds.length || trails.length) {
      colours(lit);
      fall(lit, NOON[noon]);
      if (night) {
        over(lit, "saturation", GREY);
        over(lit, "multiply", NIGHT);
      }
      const wide = TRAIL * apu, end = trails.map((t) => t[t.length - 1].map(Math.round).join(",")).join(";");
      cut(lit, this.mask("sight", w, h, [edge, end, trails.map((t) => `${t.length}@${t[0].map(Math.round)}`), ...rounds.flatMap((r) => [r.x, r.y, r.r])].join(), (px) => sightOver(px, w, h, rounds, edge, trails, wide)));
    }
    if (night) {
      const warm = lights.filter((_, i) => !b.lights[i].cold && !b.lights[i].hearth), cold = lights.filter((_, i) => b.lights[i].cold), sign = (l: Round[]) => l.map((r) => `${r.x},${r.y},${r.r}`).join(";");
      for (const [name, l, tone] of [["warm", warm, WARM], ["cold", cold, COLD]] as const) {
        if (!l.length) continue;
        colours(glow);
        over(glow, "multiply", tone);
        cut(glow, this.mask(name, w, h, sign(l), (px) => poolsOver(px, w, h, l)));
      }
      // your own yard stays nearly as plain as day, and there's the fire
      if (ring) {
        const flat = Float64Array.from(ring.flat()), hearth = lights.filter((_, i) => b.lights[i].hearth);
        colours(glow);
        over(glow, "multiply", YARD);
        cut(glow, this.mask("yard", w, h, `${x0}/${y0}/${apu}/${flat.length}/${flat[0]}/${flat[1]}`, (px) => {
          px.fill(0);
          fillRings([flat], apu, x0, y0, w, h, (row, p, q) => px.fill(0xff000000, row * w + p, row * w + q));
        }));
        if (hearth.length) {
          colours(glow);
          over(glow, "saturation", GREY);
          over(glow, "multiply", HEARTH);
          over(glow, "lighter", "rgb(58,36,8)");
          cut(glow, this.mask("hearth", w, h, sign(hearth), (px) => poolsOver(px, w, h, hearth)));
        }
      }
    }
    const tone = this.tone(b.hour);
    fall(base, [...(tone ? [["multiply", tone] as Light] : []), ...(!night && GLOOM[sky] ? [["multiply", GLOOM[sky]!] as Light] : [])]);
    // from far above the string and the signs are what you steer by, so they're never dimmed
    if (far) {
      mark(base, same);
      signs(base, night ? dimmed : same);
    }
    // arrows nobody else can see: never dimmed by the dark, since they aren't there
    if (!far) for (let i = 0; i + 3 < b.arrows.length; i += 4) {
      const [x, y, dx, dy] = b.arrows.slice(i, i + 4), h = Math.round(x * 7 + y * 13), beat = b.n + h * 5;
      if (beat % 46 < 3 || (h % 4 === 0 && beat % 97 < 60)) continue; // some of them hardly work any more
      const X = Math.round(x * apu), Y = Math.round(y * apu), r = 13 * f;
      for (let j = -r; j <= r; j++) for (let q = -r; q <= r; q++) {
        // how far along the arrow, and how far off to the side
        const on = (q * dx + j * dy) / f, off = Math.abs(j * dx - q * dy) / f, k = on + off + 3;
        if (off > 4.4 || k < -6 || k >= 9 || (((k % 6) + 6) % 6) > 2.4) continue;
        base.fillStyle = css((beat >> 3) % 4 === Math.floor((k + 6) / 6) ? CYAN[2] : CYAN[1]);
        base.fillRect(X + q - x0, Y + j - y0, 1, 1);
      }
    }
    blowUp();

    // the rest goes on at the screen's own pixels, so it glides along with the view instead of trembling against it
    const put = (x: number, y: number, img: HTMLCanvasElement) => out.drawImage(img, Math.round(x * s) - (img.width >> 1) * s - cx, Math.round(y * s) - (img.height >> 1) * s - cy, img.width * s, img.height * s);
    const theirs = (g: Moment["out"][number]) => {
      const look = scene.looks[g.who], rim = g.late ? RED : g.id === scene.follow ? GOLD[3] : INK;
      return look ? this.head(`${g.who}/${rim}/${JSON.stringify(look).length}/${look.style}${look.hair}`, () => headOf(look, rim)) : null;
    };
    if (far) for (const d of this.theirHeads(show, apu, [...spots.values()])) put(d.x, d.y, d.img);
    else {
      const A = level === 1 ? 2 : apu;
      for (const c of scene.scenery.camps) {
        if (c.gone && c.id !== "home") continue;
        const [gx, gy] = c.gate;
        if (gx * apu < x0 - 60 * f || gy * apu < y0 - 60 * f || gx * apu > x0 + w + 60 * f || gy * apu > y0 + h + 60 * f) continue;
        // it opens for a group going out or coming in, never for whoever's only stood behind it
        const open = b.out.some((g) => Math.hypot(g.x - gx, g.y - gy) < COMING), dark = night && shade(gx, gy) !== "", key = `${c.id}/${c.tint}/${A}/${open}/${dark}/${c.gate}/${c.posts.gate.tier}`;
        let gate = this.gates.get(key);
        if (!gate) {
          const g = gateOf(c, A, open), art = dark ? { ...g.art, px: g.art.px.map((v) => (v ? mixed(v, 0.4, [1, 1, 1.05]) : 0)) } : g.art;
          this.gates.set(key, (gate = { ...g, img: toCanvas(art) }));
        }
        out.drawImage(gate.img, gate.x * f * s - cx, gate.y * f * s - cy, gate.art.w * f * s, gate.art.h * f * s);
      }
      for (const { x, y, figure: g } of everyone) out.drawImage(g.img, Math.round(x * s) - g.fx * f * s - cx, Math.round(y * s) - g.fy * f * s - cy, g.w * f * s, g.h * f * s);
    }
    // the groups' heads, from home's height upwards
    if (level >= 3)
      for (const g of b.out) {
        const [x, y] = spots.get(g.id)!, img = theirs(g);
        if (img && (far || g.inside)) put(x, y, img);
      }

    this.falling.draw(out, sky, night, s, performance.now());
    if (!far && b.ghost && b.n % 61 > 1) {
      const d = b.dead.find((z) => z.id === b.ghost!.id), was = a.dead.find((z) => z.id === b.ghost!.id) ?? d;
      if (d && was) this.tag(cam, (was.x + (d.x - was.x) * u) * apu * s - cx, (was.y + (d.y - was.y) * u) * apu * s - cy, (d.kind === "big" ? 27 : 17) * f * s, f, b.ghost, b.bodies.filter((p) => p.yours).map((p) => [p.x * apu * s - cx, p.y * apu * s - cy]));
    }

    // which way to go back to them, or home, when you've looked away
    if (!back || cam.shows(back.x, back.y)) return { pointer: null };
    const pointer = cam.edge(back.x, back.y, 20), [X, Y] = cam.toScreen(back.x, back.y), turn = Math.round((Math.atan2(Y - pointer[1], X - pointer[0]) / Math.PI) * 32), p = (this.pointers[turn] ??= toCanvas(pointerPixels((turn / 32) * Math.PI)));
    out.drawImage(p, Math.round(pointer[0]) - ((p.width - 1) / 2) * s, Math.round(pointer[1]) - ((p.height - 1) / 2) * s, p.width * s, p.height * s);
    return { pointer };
  }
}
export { mixed, R };
