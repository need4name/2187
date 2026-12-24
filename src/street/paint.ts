// Draws the street, one picture at a time (bible 7.7, 14.1, 14.2): what your people can see in full colour, everywhere
// else the way they remember it, greyed; the gold string on the ground; the dashed lines round the way ahead while you
// choose; and everyone standing on it, the furthest first. It's all put together small, in art pixels, then blown up
// whole, so nothing ever falls between two pixels.
import { deadFigure, HUNTING, personFigure, type Figure } from "../art/figures";
import { toCanvas } from "../art/pixels";
import { pointerPixels } from "../art/pointer";
import { signPixels } from "../art/signs";
import scene from "../content/street/bromsgrove.json";
import type { Camera, LevelN } from "../map/camera";
import { col, darker } from "../map/palette";
import { TILE } from "../map/render";
import { OPEN_GROUND, type TileStore } from "../map/tileStore";
import { remembered } from "./marks";
import type { Shown } from "./messages";
import type { Between } from "./playback";
import { R } from "./rules";
import { around, dashes, Dots, knot, pairs, soften, stitches, string } from "./thread";

const css = (px: number) => `rgb(${px & 255},${(px >>> 8) & 255},${(px >>> 16) & 255})`;
const GOLD = [0, 1, 2, 3, 4].map((i) => col(`gold:${i}`));
/** Beyond what they can see the ground loses its colour, but the string keeps its gold, dimmed, so it can be followed. */
const dimmed = (c: number) => (c === GOLD[4] ? GOLD[3] : c === GOLD[3] ? GOLD[2] : remembered(c));
/** Everything placed by hand at the street view is drawn this many times bigger in the building view, for now. */
const FAT: Record<LevelN, number> = { 1: 4, 2: 1 };
/** how far they get, in map units, between one step and the next */
const STRIDE = { creep: 1, walk: 1.5, run: 2.2, dead: 0.9, hunting: 2 };
const LIFT = 1.5; // map units from their feet to their middle

export interface Drawn {
  /** where the pointer at the edge is, in screen pixels, if they're off the screen */
  pointer: [number, number] | null;
}

interface Standing {
  /** their feet, in art pixels: whole ones when they stand still */
  x: number;
  y: number;
  figure: Figure & { img: HTMLCanvasElement };
}

function small(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}

export class Painter {
  private base = small(1, 1);
  private lit = small(1, 1);
  private circles: Partial<Record<LevelN, HTMLCanvasElement>> = {};
  private figures = new Map<string, Standing["figure"]>();
  private pointers: Record<number, HTMLCanvasElement> = {};
  private signs = scene.places.map((p) => ({ x: p.signAt[0], y: p.signAt[1], art: signPixels(p.sign), img: toCanvas(signPixels(p.sign)) }));
  private rings: { for: number[]; level: LevelN; rings: [number, number][][] } | null = null;

  constructor(private out: CanvasRenderingContext2D, private tiles: TileStore) {}

  /** What they can see, as a round patch with a few hard steps at its edge. */
  private circle(level: LevelN, apu: number): HTMLCanvasElement {
    const had = this.circles[level];
    if (had) return had;
    const f = FAT[level], r = R.sight * apu, half = Math.ceil(r) + 8 * f, w = 2 * half + 1, px = new Uint32Array(w * w);
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - half, y - half) - r, a = d < 0 ? 255 : d <= 4 * f ? 158 : d <= 8 * f ? 77 : 0;
        px[y * w + x] = (a << 24) >>> 0;
      }
    return (this.circles[level] = toCanvas({ w, h: w, px }));
  }

  private figure(key: string, make: () => Figure): Standing["figure"] {
    let f = this.figures.get(key);
    if (!f) {
      const made = make();
      this.figures.set(key, (f = { ...made, img: toCanvas(made) }));
    }
    return f;
  }

  /** Everyone, between one moment and the next, the furthest first. */
  private everyone({ a, b, u }: Between, apu: number): Standing[] {
    const mid = (p: number, q: number) => p + (q - p) * u, out: Standing[] = [];
    const feet = (was: { x: number; y: number }, now: { x: number; y: number }) => (was.x === now.x && was.y === now.y ? { x: Math.round(now.x * apu), y: Math.round(now.y * apu) } : { x: mid(was.x, now.x) * apu, y: mid(was.y, now.y) * apu });
    const { low } = b, stride = STRIDE[b.pace ?? "walk"];
    b.people.forEach((p, i) => {
      const was = a.people[i] ?? p, step = p.moving && Math.floor(mid(was.walked, p.walked) / stride) % 2 === 1;
      out.push({ ...feet(was, p), figure: this.figure(`${p.who}/${low}/${step}/${p.left}`, () => personFigure(p.who, low, step, p.left)) });
    });
    const before = new Map(a.dead.map((d) => [d.id, d]));
    for (const d of b.dead) {
      const was = before.get(d.id) ?? d, step = Math.floor(mid(was.walked, d.walked) / (d.after ? STRIDE.hunting : STRIDE.dead)) % 2 === 1, walks = d.after ? HUNTING : d.walks;
      out.push({ ...feet(was, d), figure: this.figure(`${walks}/${step}/${d.rags}/${d.hair}/${d.left}`, () => deadFigure(walks, step, d.rags, d.hair, d.left)) });
    }
    return out.sort((p, q) => p.y - q.y);
  }

  /** The string, the way ahead and how far each pace would carry. */
  private threads(s: Shown, lead: [number, number], level: LevelN, apu: number, box: [number, number, number, number]): Dots {
    const f = FAT[level], thick = level === 1 ? 2 : 1, to = new Dots(...box, thick);
    if (s.tags && s.line.length > 2) {
      if (!this.rings || this.rings.for !== s.line || this.rings.level !== level) {
        const line = soften(pairs(s.line, apu), 6 * f).map(([x, y]) => [x, y - LIFT * apu] as [number, number]);
        this.rings = { for: s.line, level, rings: (["run", "walk", "creep"] as const).map((p) => around(line, R.heard[p] * apu)) };
      }
      const [run, walk, creep] = this.rings.rings, k = level === 1 ? 2 : 1;
      dashes(to, run, GOLD[1], 3 * k, 5 * k);
      dashes(to, walk, GOLD[1], 5 * k, 4 * k);
      dashes(to, creep, GOLD[2], 7 * k, 2 * k);
    }
    string(to, soften(pairs(s.string, apu), 6 * f), GOLD[3], GOLD[0]);
    if (s.way.length > 2) {
      const way = [lead, ...pairs(s.way, apu).slice(1)], end = way[way.length - 1];
      stitches(to, soften(way, 6 * f), GOLD[3], GOLD[0], 4 * thick, 3 * thick, 8 * f);
      if (!scene.places.some((p) => Math.hypot(p.stand[0] * apu - end[0], p.stand[1] * apu - end[1]) < 2 * apu)) knot((x, y, c) => to.put(x, y, c), Math.round(end[0]), Math.round(end[1]), [GOLD[0], GOLD[3], GOLD[4]]);
    }
    return to;
  }

  draw(cam: Camera, show: Between | null): Drawn {
    const { s, apu, level } = cam, [cx, cy] = cam.corner, x0 = Math.floor(cx / s), y0 = Math.floor(cy / s), w = Math.ceil(cam.W / s) + 1, h = Math.ceil(cam.H / s) + 1;
    const { base, lit, out } = this;
    if (base.canvas.width !== w || base.canvas.height !== h)
      for (const c of [base, lit]) {
        c.canvas.width = w;
        c.canvas.height = h;
      }
    const tiles = this.tiles.onScreen(cam);
    base.fillStyle = css(remembered(OPEN_GROUND));
    base.fillRect(0, 0, w, h);
    for (const { tx, ty, tile } of tiles) base.drawImage(tile.memory, tx * TILE - x0, ty * TILE - y0);

    let pointer: Drawn["pointer"] = null;
    const everyone = show ? this.everyone(show, apu) : [], f = FAT[level];
    if (show) {
      const { a, b, u } = show;
      const at: [number, number] = [a.people[0].x + (b.people[0].x - a.people[0].x) * u, a.people[0].y + (b.people[0].y - a.people[0].y) * u];
      const lead: [number, number] = [at[0] * apu, at[1] * apu];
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
          const X = Math.floor(sign.x * apu) - 4 * k - x0, Y = Math.floor(sign.y * apu) - 4 * k - y0;
          if (X < -20 || Y < -20 || X > w + 20 || Y > h + 20) continue;
          for (let j = 2; j < 11 * k; j++)
            for (let i = 2; i < 11 * k; i++)
              if (i >= 9 * k || j >= 9 * k) {
                ctx.fillStyle = css(ink(darker(this.tiles.groundAt(level, X + x0 + i - 1, Y + y0 + j - 1))));
                ctx.fillRect(X + i - 1, Y + j - 1, 1, 1);
              }
          for (let j = 0; j < 9; j++)
            for (let i = 0; i < 9; i++) {
              ctx.fillStyle = css(ink(sign.art.px[j * 9 + i]));
              ctx.fillRect(X + i * k, Y + j * k, k, k);
            }
        }
      };
      mark(base, dimmed);
      signs(base, remembered);

      // what they can see now, laid over what they remember
      const mask = this.circle(level, apu), half = (mask.width - 1) / 2, mx = Math.round(lead[0]) - half - x0, my = Math.round(lead[1] - LIFT * apu) - half - y0;
      if (mx < w && my < h && mx + mask.width > 0 && my + mask.height > 0) {
        lit.globalCompositeOperation = "source-over";
        lit.fillStyle = css(OPEN_GROUND);
        lit.fillRect(0, 0, w, h);
        for (const { tx, ty, tile } of tiles) lit.drawImage(tile.colour, tx * TILE - x0, ty * TILE - y0);
        mark(lit, (c) => c);
        signs(lit, (c) => c);
        // everyone's shadow: the ground one step darker, down and to the right
        for (const p of everyone)
          for (let j = 0; j < 2; j++)
            for (let i = -1; i < 6 - j; i++) {
              const X = Math.round(p.x) + i * f, Y = Math.round(p.y) + (j - 1) * f;
              if (X < x0 || Y < y0 || X >= x0 + w || Y >= y0 + h) continue;
              for (let q = 0; q < f; q++)
                for (let r = 0; r < f; r++) {
                  lit.fillStyle = css(darker(this.tiles.groundAt(level, X + r, Y + q)));
                  lit.fillRect(X + r - x0, Y + q - y0, 1, 1);
                }
            }
        lit.globalCompositeOperation = "destination-in";
        lit.drawImage(mask, mx, my);
        lit.globalCompositeOperation = "source-over";
        // nothing outside the circle's own box (some browsers leave it be)
        lit.clearRect(0, 0, w, my);
        lit.clearRect(0, my + mask.height, w, h);
        lit.clearRect(0, 0, mx, h);
        lit.clearRect(mx + mask.width, 0, w, h);
        base.drawImage(lit.canvas, 0, 0);
      }
      if (!cam.shows(at[0], at[1])) pointer = cam.edge(at[0], at[1], 20);
    }

    out.imageSmoothingEnabled = false;
    out.drawImage(base.canvas, 0, 0, w, h, x0 * s - cx, y0 * s - cy, w * s, h * s);
    // the figures go on at the screen's own pixels, so they glide along with the view instead of trembling against it
    for (const { x, y, figure: g } of everyone) out.drawImage(g.img, Math.round(x * s) - g.fx * f * s - cx, Math.round(y * s) - g.fy * f * s - cy, g.w * f * s, g.h * f * s);
    if (pointer) {
      const [X, Y] = cam.toScreen(show!.b.people[0].x, show!.b.people[0].y), turn = Math.round((Math.atan2(Y - pointer[1], X - pointer[0]) / Math.PI) * 32);
      const p = (this.pointers[turn] ??= toCanvas(pointerPixels((turn / 32) * Math.PI)));
      out.drawImage(p, Math.round(pointer[0]) - ((p.width - 1) / 2) * s, Math.round(pointer[1]) - ((p.height - 1) / 2) * s, p.width * s, p.height * s);
    }
    return { pointer };
  }
}
