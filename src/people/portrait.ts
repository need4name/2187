// Somebody's portrait, 64 pixels square, put together from the agreed parts (art/people, tools/art/portrait_kit.py): the
// same parts, placed by the same hand, picked by their genes and by what they wear. The two are compared pixel by pixel
// in portrait.test.ts, so a change to one has to be made to the other.
import palette from "../../art/palette.json";
import { blank, type Pixels } from "../art/pixels";
import { col } from "../map/palette";
import { bundle } from "./baby";

export type Stage = "baby" | "child" | "young" | "adult" | "elder";
/** Everything that decides how somebody looks. */
export interface Look {
  sex: "F" | "M";
  stage: Stage;
  /** what their genes show: skin, face, eyes… */
  pheno: Record<string, string | number>;
  /** black, brown, red, blonde, grey or white */
  hair: string;
  style: string;
  beard: string;
  top: string;
  shirt: [string, number];
  trim: [string, number];
  mark: string[];
  seed: number;
  /** how they stand on the map: plain, pack, hood, or machine */
  shape: string;
  /** a portrait drawn for them alone */
  face: string | null;
}

const S = 64;
export const HAIR: Record<string, [string, number]> = { black: ["ink", 1], brown: ["wood", 0], red: ["rust", 1], blonde: ["sand", 1], grey: ["dust", 2], white: ["dust", 3] };
const EYES: Record<string, [string, number]> = { brown: ["wood", 2], hazel: ["wood", 4], green: ["olive", 3], blue: ["denim", 3], grey: ["dust", 2] };
const FIXED: Record<string, [string, number]> = { white: ["dust", 4], zinc: ["dust", 5], pupil: ["ink", 0], shine: ["dust", 5] };
const LONG = Object.fromEntries(Object.entries((palette as { ramps: Record<string, { colours: string[] }> }).ramps).map(([k, v]) => [k, v.colours.length]));
type Pt = readonly [number, number];
type Spans = Map<number, [number, number]>;
/** the nearest whole number, halves going to the even one */
const near = (x: number) => {
  const f = Math.floor(x), d = x - f;
  return d < 0.5 ? f : d > 0.5 ? f + 1 : f % 2 === 0 ? f : f + 1;
};
const clamp3 = (n: number) => Math.max(0, Math.min(3, n));

/** Skin shades K L M N, hair 1 2 3, cloth u v w x, a second cloth a b c d, and a few that never change. */
export class Sheet {
  g: (string | null)[][] = Array.from({ length: S }, () => new Array(S).fill(null));
  set(x: number, y: number, ink: string | null) {
    if (x >= 0 && y >= 0 && x < S && y < S) this.g[y][x] = ink;
  }
  get = (x: number, y: number) => (x >= 0 && y >= 0 && x < S && y < S ? this.g[y][x] : null);
  px(pts: readonly Pt[], ink: string) {
    for (const [x, y] of pts) this.set(x, y, ink);
  }
  h(y: number, x0: number, x1: number, ink: string) {
    for (let x = x0; x <= x1; x++) this.set(x, y, ink);
  }
  v(x: number, y0: number, y1: number, ink: string) {
    for (let y = y0; y <= y1; y++) this.set(x, y, ink);
  }
  disc(cx: number, cy: number, r: number, ink: string) {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.g[y][x] = ink;
  }
  line([x0, y0]: Pt, [x1, y1]: Pt, ink: string) {
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), x = x0, y = y0;
    const xs = x1 < x0 ? -1 : 1, ys = y1 < y0 ? -1 : 1, n = Math.max(dx, dy), flat = dx > dy;
    if (!flat) [dx, dy] = [dy, dx];
    let e = 2 * dy - dx;
    for (let i = 0; i < n; i++) {
      this.set(x, y, ink);
      if (e >= 0 && dy > 0) {
        if (flat) y += ys;
        else x += xs;
        e -= 2 * dx;
      }
      e += 2 * dy;
      if (flat) x += xs;
      else y += ys;
    }
    this.set(x1, y1, ink);
  }
  /** A filled shape: every pixel its edges pass through, and everything between them. */
  poly(pts: readonly Pt[], ink: string) {
    const edges: { x0: number; y0: number; dx: number; top: number; end: number }[] = [], n = pts.length;
    let top = Infinity, end = -Infinity;
    for (let i = 0; i < n; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
      top = Math.min(top, y0, y1);
      end = Math.max(end, y0, y1);
      if (y0 === y1) this.h(y0, Math.min(x0, x1), Math.max(x0, x1), ink);
      else edges.push({ x0, y0, dx: Math.fround((x1 - x0) / (y1 - y0)), top: Math.min(y0, y1), end: Math.max(y0, y1) });
    }
    for (let y = Math.max(0, top); y <= Math.min(S, end); y++) {
      const xs: number[] = [];
      edges.forEach((c, i) => {
        if (y < c.top || y > c.end) return;
        const at = Math.fround((y - c.y0) * c.dx + c.x0);
        xs.push(at);
        if (y === c.end && y < end) xs.push(at);
        else if (c.dx !== 0 && Math.round(at) === at) {
          // where two edges meet in a corner, the corner isn't left standing by itself
          for (let k = 0; k < i; k++) {
            const o = edges[k];
            if ((c.dx > 0 && o.dx <= 0) || (c.dx < 0 && o.dx >= 0) || at !== Math.fround((y - o.y0) * o.dx + o.x0)) continue;
            const by = y === end ? -1 : 1, mine = (y + by - c.y0) * c.dx + c.x0;
            if (y + by >= o.top && y + by <= o.end) {
              const theirs = (y + by - o.y0) * o.dx + o.x0;
              if (at > mine + 1 && at > theirs + 1) xs[xs.length - 1] = Math.round(Math.max(mine, theirs)) + 1;
              else if (at < mine - 1 && at < theirs - 1) xs[xs.length - 1] = Math.round(Math.min(mine, theirs)) - 1;
            }
            break;
          }
        }
      });
      xs.sort((a, b) => a - b);
      let from = 0;
      for (let i = 1; i < xs.length; i += 2) {
        const b = Math.ceil(xs[i] - 0.5);
        if (b < from) continue;
        this.h(y, Math.max(from, Math.floor(xs[i - 1] + 0.5)), b, ink);
        from = b + 1;
      }
    }
  }
}

// ------------------------------------------------------------------------------------------ clothes
function tee(c: Sheet, bw: number, [u, v, w, x]: readonly string[] = ["u", "v", "w", "x"], pocket = true) {
  c.poly([[23, 46], [40, 46], [50 + bw, 49], [58 + bw, 54], [63, 60], [63, 63], [0, 63], [0, 59], [5 - bw, 53], [13 - bw, 48]], w);
  c.poly([[0, 59], [5 - bw, 53], [13 - bw, 48], [20, 47], [14 - bw, 52], [9 - bw, 58], [7, 63], [0, 63]], x);
  c.poly([[44, 48], [50 + bw, 49], [58 + bw, 54], [63, 60], [63, 63], [46, 63], [48, 56]], v);
  c.line([5 - bw, 53], [13 - bw, 48], u);
  c.line([13 - bw, 48], [22, 46], u);
  c.line([41, 46], [50 + bw, 49], v);
  c.line([50 + bw, 49], [58 + bw, 54], u);
  c.line([58 + bw, 54], [63, 60], u);
  c.line([12 - bw, 50], [16 - bw, 57], v);
  c.line([53 + bw, 53], [55 + bw, 63], u);
  c.line([38, 54], [42, 63], v);
  if (!pocket) return;
  c.line([14, 57], [22, 57], v);
  c.line([14, 57], [14, 63], v);
  c.line([22, 57], [22, 63], v);
  c.px([[15, 58], [16, 58], [17, 58]], x);
}

function body(c: Sheet, top: string, bw: number) {
  const trim = ["a", "b", "c", "d"];
  if (top === "vest") {
    tee(c, bw, ["K", "L", "M", "N"], false);
    vest(c);
  } else if (top === "shirt") {
    tee(c, bw, undefined, false);
    c.poly([[28, 46], [36, 46], [32, 51]], "M");
    c.line([28, 46], [32, 51], "L");
    c.poly([[22, 45], [28, 46], [31, 51], [25, 49]], "x");
    c.line([22, 45], [25, 49], "u");
    c.line([25, 49], [31, 51], "u");
    c.poly([[41, 45], [36, 46], [33, 51], [38, 49]], "w");
    c.line([41, 45], [38, 49], "u");
    c.line([38, 49], [33, 51], "u");
    c.v(32, 51, 63, "u");
    for (const y of [54, 58, 62]) c.set(33, y, "x");
    for (const x0 of [15, 41]) {
      c.h(55, x0, x0 + 7, "u");
      c.v(x0, 55, 63, "v");
      c.v(x0 + 7, 55, 63, "v");
      c.h(56, x0 + 1, x0 + 6, x0 > 30 ? "u" : "v");
    }
  } else if (top === "coat") {
    tee(c, bw, trim, false);
    c.poly([[13 - bw, 48], [23, 46], [26, 47], [29, 63], [0, 63], [0, 59], [5 - bw, 53]], "x");
    c.poly([[40, 46], [50 + bw, 49], [58 + bw, 54], [63, 60], [63, 63], [35, 63], [37, 47]], "v");
    c.poly([[19, 48], [26, 47], [29, 63], [20, 63]], "w");
    c.poly([[23, 46], [26, 47], [28, 56], [24, 52]], "x");
    c.line([24, 52], [28, 56], "u");
    c.line([26, 47], [29, 63], "u");
    c.poly([[40, 46], [37, 47], [35, 56], [39, 52]], "w");
    c.line([39, 52], [35, 56], "u");
    c.line([37, 47], [35, 63], "u");
    c.line([5 - bw, 53], [13 - bw, 48], "u");
    c.line([13 - bw, 48], [22, 46], "u");
    c.line([50 + bw, 49], [58 + bw, 54], "u");
    c.line([58 + bw, 54], [63, 60], "u");
    c.poly([[44, 55], [56, 55], [56, 58], [44, 58]], "d");
    c.poly([[51, 58], [56, 58], [56, 63], [51, 63]], "d");
    c.px([[45, 56], [47, 56]], "c");
    c.line([5, 57], [11, 57], "c");
    c.line([3, 60], [11, 60], "c");
  } else if (top === "poncho") poncho(c);
  else if (top === "overalls") {
    tee(c, bw, trim, false);
    c.poly([[23, 51], [41, 51], [42, 63], [22, 63]], "w");
    c.poly([[23, 51], [27, 51], [26, 63], [22, 63]], "x");
    c.poly([[37, 51], [41, 51], [42, 63], [38, 63]], "v");
    for (const [x0, y0, x1, y1] of [[23, 46, 24, 51], [39, 46, 39, 51]]) {
      c.line([x0, y0], [x1, y1], "w");
      c.line([x0 + 1, y0], [x1 + 1, y1], "w");
      c.line([x0 - 1, y0], [x1 - 1, y1], "u");
      c.line([x0 + 2, y0], [x1 + 2, y1], "u");
    }
    c.px([[24, 51], [25, 51], [39, 51], [40, 51]], "d");
    c.h(51, 22, 42, "u");
    c.line([23, 51], [22, 63], "u");
    c.line([41, 51], [42, 63], "u");
    c.h(54, 29, 35, "u");
    c.v(29, 54, 59, "u");
    c.v(35, 54, 59, "u");
    c.h(59, 29, 35, "u");
  } else tee(c, bw);
}

/** The body turns away from the light on the right, the tops of the shoulders catch it, and the head throws a soft
 *  shadow on the chest. */
function form(c: Sheet) {
  for (let y = 44; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const k = c.get(x, y), ramp = k && k.length === 1 ? ("uvwx".includes(k) ? "uvwx" : "abcd".includes(k) ? "abcd" : null) : null;
      if (!k || !ramp) continue;
      const dx = x + 0.5 - 31.5;
      let d = -dx / 22;
      if (Math.abs(dx) > 12 && y < 53 - Math.abs(dx) * 0.12) d += 0.6;
      if ((dx / 9) ** 2 + ((y - 45) / 6) ** 2 < 1) d -= 1;
      if (Math.abs(dx) > 26) d -= 0.5;
      c.set(x, y, ramp[clamp3(ramp.indexOf(k) + near(d))]);
    }
}

function vest(c: Sheet) {
  const cx = 31.5, lerp = (y: number, a: Pt, b: Pt) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  const neck = (x: number) => {
    const dx = Math.abs(x + 0.5 - cx);
    return dx < 6.5 ? 53 - dx * 0.95 : 46;
  };
  for (let y = 46; y < 64; y++) {
    const [xl, xr] = y < 54 ? [lerp(y, [22, 46], [19, 54]), lerp(y, [42, 46], [45, 54])] : [lerp(y, [19, 54], [17, 63]), lerp(y, [45, 54], [47, 63])];
    for (let x = 0; x < 64; x++) {
      if (!(xl - 0.5 <= x && x <= xr + 0.5) || y < neck(x)) continue;
      const dx = x + 0.5 - cx, half = (xr - xl) / 2 + 0.5, t = Math.max(-0.99, Math.min(0.99, dx / half)), u = x + 1, v = y + (Math.abs(t) > 0.7 ? 1 : 0);
      const fu = u % 4, fv = v % 4, over = (Math.floor(u / 4) + Math.floor(v / 4)) % 2 === 0;
      let lit = 2.4 - 1.5 * t - (t > 0.65 ? 0.8 : 0);
      if ((dx / 8) ** 2 + ((y - 46) / 6) ** 2 < 1) lit -= 1;
      lit += (over ? fv < 1 : fu < 1) ? 0.7 : (over ? fv === 3 : fu === 3) ? -1 : 0;
      c.set(x, y, "uvwx"[clamp3(near(lit))]);
    }
    const l = near(xl), r = near(xr);
    c.set(l, y, "u");
    c.set(r, y, "u");
    if (["M", "N", "L"].includes(c.get(r + 1, y) ?? "")) c.set(r + 1, y, y > 50 ? "K" : "L");
  }
  for (let x = 24; x < 40; x++) {
    const y0 = Math.ceil(neck(x));
    if (y0 >= 46 && y0 < 64) c.set(x, y0, "u");
  }
}

function poncho(c: Sheet) {
  const cx = 31.5;
  for (let y = 44; y < 64; y++) {
    const hw = 7 + 26 * Math.sin((Math.min(1, Math.max(0, (y - 44) / 19)) * Math.PI) / 2) ** 0.8;
    for (let x = 0; x < 64; x++) {
      const dx = x + 0.5 - cx;
      if (Math.abs(dx) > hw) continue;
      const ph = (y - 44 + 0.016 * dx * dx) % 8, trim = ph >= 5 && ph < 7, band = ph < 2.5;
      let lit = 2 - dx / 14 - Math.max(0, y - 52) * 0.04;
      if (y > 50) lit += Math.sin((x - 5) / 4.2) * Math.min(1, (y - 50) / 6);
      if ((dx / 9) ** 2 + ((y - 44) / 5.5) ** 2 < 1) lit -= 1.1;
      let level = clamp3(near(lit));
      if (band && level < 3 && (x + y) % 4 === 0) level = Math.max(0, level - 1);
      c.set(x, y, (trim ? "abcd" : "uvwx")[level]);
    }
    c.set(Math.trunc(cx - hw), y, "u");
    c.set(Math.min(63, Math.trunc(cx + hw)), y, "u");
  }
  for (let x = 24; x < 40; x++) {
    c.set(x, 44, x < 33 ? "x" : "w");
    c.set(x, 45, x < 33 ? "w" : "v");
    c.set(x, 46, "u");
  }
  c.set(23, 45, "u");
  c.set(40, 45, "u");
}

function hood(c: Sheet, sp: Spans, chin: number, under: (string | null)[][]) {
  const cx = 31.5, cy = 19, outer = (y: number) => (y <= cy ? 18.5 * Math.sqrt(Math.max(0, 1 - ((y - cy) / 19.5) ** 2)) : 18.5 - (y - cy) * 0.12);
  const open = (x: number, y: number) => y >= 10 && y <= chin && sp.has(y) && x >= sp.get(y)![0] - 1 && x <= sp.get(y)![1] + 1;
  for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) if (Math.abs(x + 0.5 - cx) <= outer(y) && !open(x, y)) c.set(x, y, x < cx - 6 ? "x" : x > cx + 8 ? "v" : "w");
  for (let y = 10; y <= chin; y++)
    if (sp.has(y)) {
      c.set(sp.get(y)![0] - 2, y, "u");
      c.set(sp.get(y)![1] + 2, y, "u");
    }
  c.h(9, sp.get(10)![0] - 1, sp.get(10)![1] + 1, "u");
  c.h(chin + 1, sp.get(chin)![0] - 1, sp.get(chin)![1] + 1, "u");
  for (let y = 0; y < 48; y++) {
    c.set(Math.trunc(cx - outer(y)), y, "u");
    c.set(Math.trunc(cx + outer(y)), y, "u");
  }
  c.line([19, 38], [17, 47], "v");
  c.line([44, 38], [46, 47], "u");
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (["1", "2", "3"].includes(c.get(x, y) ?? "") && !open(x, y)) c.set(x, y, under[y][x]);
}

// ------------------------------------------------------------------------------------------ the face
function spans(shape: string): Spans {
  const sp: Spans = new Map([[4, [28, 35]], [5, [25, 38]], [6, [23, 40]], [7, [22, 41]], [8, [21, 42]], [9, [20, 43]], [10, [20, 43]]]);
  const put = (from: number, rows: [number, number][]) => rows.forEach((r, i) => sp.set(from + i, r));
  for (let y = 11; y < 22; y++) sp.set(y, [19, 43]);
  for (let y = 22; y < 28; y++) sp.set(y, [20, 43]);
  put(28, [[21, 43], [21, 43], [21, 43], [22, 42], [22, 42], [22, 42], [23, 42], [23, 42], [24, 41], [24, 41], [25, 40], [25, 40], [27, 39], [28, 38], [30, 37], [31, 36]]);
  if (shape === "narrow")
    put(22, [[20, 42], [20, 42], [21, 42], [21, 42], [21, 42], [21, 42], [22, 41], [22, 41], [22, 41], [23, 41], [23, 41], [23, 40], [24, 40], [24, 40], [25, 39], [25, 39], [26, 38], [26, 38], [27, 37], [28, 37], [29, 36], [30, 35], [31, 34]]);
  else if (shape === "broad") {
    for (let y = 22; y < 39; y++) sp.set(y, y < 30 ? [19, 44] : [20, 44]);
    put(39, [[20, 43], [21, 43], [22, 42], [24, 41], [26, 39]]);
  } else if (shape === "round") {
    for (let y = 22; y < 32; y++) sp.set(y, [18, 44]);
    put(32, [[19, 44], [19, 44], [20, 43], [20, 43], [21, 42], [22, 42], [23, 41], [25, 40], [27, 38], [29, 36]]);
    sp.delete(42);
    sp.delete(43);
  }
  return sp;
}
/** Fuller cheeks, and a chin one row shorter. */
function youthful(sp: Spans): Spans {
  const chin = Math.max(...sp.keys()), out: Spans = new Map([...sp].filter(([y]) => y < 26));
  [...sp.keys()].filter((y) => y >= 26 && y !== 34).sort((a, b) => a - b).forEach((y, i) => {
    const [l, r] = sp.get(y)!, ny = 26 + i, full = ny <= chin - 5 ? 1 : 0;
    out.set(ny, [l - full, r + full]);
  });
  return out;
}
function elderLines(c: Sheet, sp: Spans, chin: number) {
  const [l, r] = sp.get(21)!;
  c.px([[l + 2, 20], [l + 2, 22], [r - 2, 20], [r - 2, 22]], "L");
  c.h(25, 24, 28, "L");
  c.h(25, 36, 39, "L");
  c.px([[29, 31], [28, 32], [28, 33], [27, 34], [27, 35], [37, 31], [37, 32], [38, 33], [38, 34], [38, 35], [28, 37], [28, 38], [37, 37], [37, 38]], "L");
  c.h(chin + 3, 29, 33, "L");
  c.h(chin + 5, 30, 34, "L");
}

const EYE: Record<string, string[]> = {
  almond: ["..CCC..", ".CKKKK.", "KKwiiwK", ".wwiiw.", "..lll.."],
  round: ["..CCC..", ".CKKKC.", ".KwiiwK", "KwwiiwK", ".wwwww.", "..lll.."],
  hooded: ["..HHH..", ".HHHHH.", "HHHHHKK", "KwwiiwK", ".wwiiw.", "..lll.."],
  narrow: [".......", ".CCCCC.", ".KKKKK.", "KwwiiwK", "..lll.."],
  monolid: [".......", "KKKK...", ".KKKKKK", "..wiiKK", "..wiiw.", "...ll.."],
};
const flip = (row: string) => [...row].reverse().join("").slice(0, -1);
function eyes(c: Sheet, shape: string) {
  const ink: Record<string, string> = { C: "L", H: "L", K: "K", w: "white", i: "iris", l: "L" };
  for (const [side, x0] of [[0, 23], [1, 35]]) {
    const cells: Pt[] = [];
    (EYE[shape] ?? EYE.almond).forEach((r, j) => {
      const row = (side ? flip(r) : r).replace("iiw", "iii");
      [...row].forEach((ch, k) => {
        if (ch !== ".") c.set(x0 + k, 19 + j, ink[ch]);
        if (ch === "i") cells.push([x0 + k, 19 + j]);
      });
    });
    const xs = [...new Set(cells.map((q) => q[0]))].sort((a, b) => a - b), ys = [...new Set(cells.map((q) => q[1]))].sort((a, b) => a - b);
    c.set(xs[xs.length >> 1], ys[ys.length - 1], "pupil");
    if (ys.length > 1) c.set(xs[xs.length - 1], ys[0], "shine");
  }
}
const BROWS: Record<string, string[]> = {
  light: [".........", ".........", "...DDmD..", ".mD......"],
  arched: ["..DDD....", ".D...DDD.", "D........", "........."],
  heavy: [".........", "..DDDDDD.", "DDDDmDDDD", "DD......."],
};
const NOSES: Record<string, string[]> = {
  small: ["..........", "..........", "..........", "....N.....", "....N.L...", "....N.L...", "....NNL...", "...LNNNL..", "...KLLK..."],
  straight: ["...N......", "...N..L...", "...N..L...", "...N..L...", "...N..L...", "...N..L...", "...N..L...", "...NN.L...", "..LNNNLL..", "..LKLLKL.."],
  hooked: ["...N......", "...N..L...", "...N..LL..", "...N...L..", "...N..LL..", "...N..L...", "...N..L...", "...NN.L...", "..LNNNNL..", "..LKNNKL..", "....LL...."],
  broad: ["...N......", "...N..L...", "...N..L...", "...N..L...", "...N..L...", "...NN.L...", "..NNN.LL..", ".LNNNNNLL.", "LLNNNNNNLL", "LKKLLLLKKL", ".LL....LL."],
};
const LIPS: Record<string, string[]> = {
  thin: [".........", ".........", "KKKKKKKK.", "...SSS..."],
  average: [".........", ".........", ".KUUUUUK.", "KKKKKKKKK", "..OOOOO..", "...SSS..."],
  full: ["..UU.UU..", ".UUUUUUU.", "KKKKKKKKK", ".OOOOOOO.", ".OOOOOOO.", "..SSSSS..", "...SSS..."],
};
const stamp = (c: Sheet, rows: string[], x: number, y: number, ink: (ch: string) => string) => rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== "." && c.set(x + i, y + j, ink(ch))));

function sunmark(c: Sheet, m: string, chin: number) {
  if (m === "line" || m === "line+dots") c.v(32, 15, 22, "zinc");
  if (m === "dots") c.px([[25, 26], [27, 26], [37, 26], [39, 26]], "zinc");
  else if (m === "line+dots") c.px([[25, 26], [38, 26]], "zinc");
  else if (m === "bar") c.h(16, 25, 38, "zinc");
  else if (m === "cheek") {
    c.v(22, 26, 30, "zinc");
    c.v(40, 26, 30, "zinc");
  } else if (m === "chin") c.px([[32, chin - 2], [33, chin - 2]], "zinc");
  else if (m === "temple") c.px([[21, 17], [21, 18]], "zinc");
  else if (m === "browdot") c.set(32, 17, "zinc");
}

// ------------------------------------------------------------------------------------------ hair
type Rows = [number, number, number][];
const TOP: Rows = [[3, 28, 35], [4, 25, 38], [5, 23, 40], [6, 21, 42], [7, 20, 43], [8, 19, 44], [9, 19, 44], [10, 18, 44], [11, 18, 44], [12, 18, 44]];
function shortHair(c: Sheet) {
  for (const [y, l, r] of TOP) c.h(y, l, r, "2");
  c.h(13, 18, 44, "2");
  c.h(14, 18, 22, "2");
  c.h(14, 41, 44, "2");
  c.px([[30, 14], [31, 14], [32, 14]], "2");
  for (let y = 15; y < 21; y++) {
    c.h(y, 18, 20, "2");
    c.h(y, 43, 44, "2");
  }
  c.poly([[22, 6], [27, 4], [33, 4], [28, 6], [24, 9], [21, 11]], "3");
  c.line([22, 10], [27, 7], "3");
  c.line([30, 6], [36, 6], "3");
  c.line([26, 11], [32, 9], "3");
  c.line([35, 9], [42, 11], "1");
  c.line([37, 12], [43, 13], "1");
  for (const [y, l, r] of TOP) c.px([[l, y], [r, y]], "1");
  c.h(2, 29, 34, "1");
  c.px([[28, 3], [35, 3], [18, 13], [44, 13]], "1");
}
function hairOn(c: Sheet, style: string, seed: number) {
  if (style === "short") shortHair(c);
  else if (style === "cropped") {
    for (const [y, l, r] of [[4, 27, 36], [5, 24, 39], [6, 22, 41], [7, 21, 42], [8, 20, 43], [9, 20, 43], [10, 19, 43], [11, 19, 43], [12, 19, 43]]) c.h(y, l, r, "1");
    c.h(13, 19, 23, "1");
    c.h(13, 40, 43, "1");
    c.line([23, 6], [29, 5], "2");
    c.line([21, 9], [25, 7], "2");
    for (let y = 14; y < 20; y++) c.px([[19, y], [43, y]], "1");
  } else if (style === "shaved") {
    for (const [y, l, r] of [[4, 28, 35], [5, 25, 38], [6, 23, 40], [7, 22, 41], [8, 21, 42], [9, 20, 43], [10, 20, 43], [11, 19, 43], [12, 19, 43]]) c.h(y, l + 1, r - 1, "L");
    c.poly([[24, 6], [29, 5], [26, 8]], "N");
  } else if (style === "balding") {
    for (let y = 12; y < 23; y++) {
      c.h(y, 17, 20, "2");
      c.h(y, 42, 44, "2");
    }
    c.h(11, 18, 21, "2");
    c.h(11, 41, 43, "2");
    c.px([[17, 22], [18, 23]], "1");
    c.poly([[25, 6], [30, 5], [27, 8]], "N");
  } else if (style === "long") longFront(c, seed);
  else if (style === "bun") {
    shortHair(c);
    c.disc(23, 4, 4, "2");
    c.px([[21, 2], [22, 2], [21, 3]], "3");
    c.px([[19, 3], [19, 4], [20, 1], [23, 0], [26, 1], [27, 3]], "1");
  } else if (style === "curly") {
    const rows: Rows = [[1, 28, 35], [2, 24, 39], [3, 22, 41], [4, 20, 43], [5, 19, 44], [6, 18, 45], [7, 18, 45], [8, 17, 45], [9, 17, 45], [10, 17, 45], [11, 17, 45], [12, 17, 45]];
    for (const [y, l, r] of rows) c.h(y, l, r, "2");
    c.h(13, 17, 45, "2");
    c.h(14, 17, 23, "2");
    c.h(14, 40, 45, "2");
    for (let y = 15; y < 21; y++) {
      c.h(y, 17, 20, "2");
      c.h(y, 43, 45, "2");
    }
    for (const [x, y] of [[23, 3], [27, 2], [31, 2], [35, 3], [21, 6], [25, 5], [29, 5], [33, 6], [19, 9], [23, 8], [27, 9], [37, 8], [20, 13], [24, 12]]) {
      c.px([[x, y], [x + 1, y - 1]], "3");
      c.set(x + 2, y, "1");
    }
    for (const [y, l, r] of rows) {
      if (y % 2) c.px([[l - 1, y], [r + 1, y]], "2");
      c.px([[l, y], [r, y]], "1");
    }
    for (let x = 28; x < 36; x += 2) c.set(x, 0, "1");
  } else if (style === "afro") {
    for (let y = 0; y < 14; y++) for (let x = 15; x < 48; x++) if ((x - 31) ** 2 + (y - 13) ** 2 <= 256) c.set(x, y, "2");
    c.h(14, 18, 23, "2");
    c.h(14, 40, 46, "2");
    for (let y = 15; y < 30; y++) {
      const dx = Math.trunc(Math.sqrt(Math.max(0, 256 - (y - 13) ** 2)));
      c.h(y, 31 - dx, 20, "2");
      c.h(y, 43, 31 + dx, "2");
    }
    for (const [x, y] of [[22, 2], [27, 1], [33, 1], [19, 5], [24, 4], [29, 4], [17, 9], [22, 8], [27, 8], [16, 14], [21, 12], [17, 19], [16, 24]]) c.px([[x, y], [x + 1, y - 1], [x + 2, y - 1]], "3");
    for (const [x, y] of [[38, 4], [42, 8], [44, 13], [45, 19], [41, 3], [36, 9], [40, 12], [45, 25]]) c.px([[x, y], [x + 1, y]], "1");
    for (let a = 0; a < 360; a += 10) {
      const x = near(31 + 16 * Math.cos((a * Math.PI) / 180)), y = near(13 + 16 * Math.sin((a * Math.PI) / 180));
      if (y < 31 && (x <= 20 || x >= 43 || y <= 13)) c.set(x, y, "1");
    }
  } else if (style === "locs") locsFront(c, seed);
}

// locs: every rope is one strand, from the crown, round the skull to the hairline, and down to the shoulders
type Leg = readonly [Pt, Pt, Pt, Pt];
const bend = ([p, q, r, s]: Leg): Pt[] =>
  Array.from({ length: 61 }, (_, i) => {
    const t = i / 60, u = 1 - t;
    return [u ** 3 * p[0] + 3 * u * u * t * q[0] + 3 * u * t * t * r[0] + t ** 3 * s[0], u ** 3 * p[1] + 3 * u * u * t * q[1] + 3 * u * t * t * r[1] + t ** 3 * s[1]] as Pt;
  });
function strand(c: Sheet, legs: readonly Leg[], k: number) {
  const pts = legs.flatMap(bend);
  const thick = (r: number, ink: string) => {
    for (const [x, y] of pts) for (let j = Math.trunc(y - r) - 1; j < Math.trunc(y + r) + 2; j++) for (let i = Math.trunc(x - r) - 1; i < Math.trunc(x + r) + 2; i++) if ((i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 <= r * r) c.set(i, j, ink);
  };
  thick(1.9, "1");
  thick(1.05, "2");
  let long = 0, last = pts[0];
  for (const [x, y] of pts) {
    long += Math.sqrt((x - last[0]) ** 2 + (y - last[1]) ** 2);
    last = [x, y];
    const ph = (long + k * 1.3) % 3.2;
    if (ph < 1.1) c.set(Math.trunc(x - 0.3), Math.trunc(y - 0.3), "3");
    else if (ph > 2 && ph < 2.4) c.set(Math.trunc(x + 0.5), Math.trunc(y), "1");
  }
}
const ROPES = 9;
function rope(seed: number, s: number, i: number): Leg[] {
  const cx = 31.5, f = i / (ROPES - 1), hx = cx + s * (15.5 - 13 * f), hy = 8 + 4.5 * f, fx = cx + s * (16.5 - 4.5 * f), end = 45 + ((Math.floor(seed / (i + 2)) + i * 3) % 5);
  return [
    [[cx + s * (0.5 + f), 1.5 + 0.5 * f], [cx + s * (1 + 8 * (1 - f)), 1.5 + 2 * f], [hx + s * (1 - f), hy - 4 - 2 * f], [hx, hy]],
    [[hx, hy], [hx + s * 4 * f, hy + 2.5 * f], [fx, hy + 1 + 2 * f], [fx, hy + 10]],
    [[fx, hy + 10], [fx, hy + 20], [fx + s * 0.5, end - 10], [fx + s, end]],
  ];
}
const SCALP: Rows = [[5, 20, 43], [6, 19, 44], [7, 18, 45], [8, 18, 45], [9, 17, 46], [10, 17, 46], [11, 17, 46]];
function scalp(c: Sheet, first: Rows, last: number) {
  const rows: Rows = [...first, ...SCALP, [12, 17, last], [13, 17, 21]];
  for (const [y, l, r] of rows) c.h(y, l, r, "1");
  for (const [y, l, r] of rows.slice(-2)) c.h(y, 63 - r, 63 - l, "1");
}
function locsBack(c: Sheet) {
  [21.5, 24.5, 39, 42].forEach((x, k) => strand(c, [[[x, 14], [x, 26], [x, 36], [x + (x < 31 ? -0.5 : 0.5), 46 + (k % 2)]]], k));
}
function locsFront(c: Sheet, seed: number) {
  scalp(c, [[1, 28, 35], [2, 25, 38], [3, 23, 40], [4, 21, 42]], 23);
  for (let i = 0; i < ROPES; i++) for (const s of [-1, 1]) strand(c, rope(seed + (s > 0 ? 1 : 0), s, i), i + (s > 0 ? 3 : 0));
}
// long straight hair: wide soft locks from a side parting
function longBack(c: Sheet, seed: number) {
  c.poly([[15, 14], [48, 14], [49, 30], [50, 47], [46, 49], [40, 48], [24, 48], [18, 49], [13, 47], [14, 30]], "1");
  for (let x = 16; x < 48; x += 3) c.v(x, 20, 46 + ((x * 7 + seed) % 3), "2");
}
function longFront(c: Sheet, seed: number) {
  scalp(c, [[2, 27, 36], [3, 24, 39], [4, 22, 41]], 22);
  const part = 27.5, cx = 31.5, cy = 15.5, a0 = Math.acos((part - cx) / 13.5);
  for (const [side, n] of [[-1, 4], [1, 7]])
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), rx = 14 - 1.5 * f, ry = 13 - 0.8 * f, a1 = side < 0 ? Math.PI - 0.12 : 0.12, head: Pt[] = [];
      for (let k = 0; k < 41; k++) {
        const t = a0 + ((a1 - a0) * k) / 40;
        head.push([cx + rx * Math.cos(t), cy - ry * Math.sin(t)]);
      }
      const [hx, hy] = head[40], end = 47 + ((Math.floor(seed / (i + 2)) + i) % 3), fx = hx + side * (0.5 - 0.5 * f), [from, to] = i % 2 ? [4, 9] : [5, 8];
      const pts = [...head, ...bend([[hx, hy], [hx, hy + 12], [fx, end - 12], [fx + side * 0.8, end]])];
      for (const [x, y] of pts) for (let j = Math.trunc(y) - 2; j < Math.trunc(y) + 3; j++) for (let q = Math.trunc(x) - 2; q < Math.trunc(x) + 3; q++) if ((q + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 <= 1.7 ** 2) c.set(q, j, "2");
      for (const [x, y] of pts) if (c.get(Math.trunc(x + 1.3), Math.trunc(y)) === "2") c.set(Math.trunc(x + 1.3), Math.trunc(y), "1");
      for (const [x, y] of pts) if (from <= y && y <= to) c.set(Math.trunc(x - 0.6), Math.trunc(y), "3");
    }
  c.px([[Math.trunc(part), 2], [Math.trunc(part), 3]], "1");
}

function facialHair(c: Sheet, kind: string, sp: Spans, chin: number) {
  const mouth = (x: number, y: number) => x >= 29 && x <= 36 && y >= 34 && y <= 37;
  if (kind === "stubble") {
    for (let y = 33; y <= chin; y++) {
      const s = sp.get(y);
      if (s) for (let x = s[0] + 1; x < s[1]; x++) if (["M", "N"].includes(c.get(x, y) ?? "") && !mouth(x, y)) c.set(x, y, "L");
    }
  } else if (kind === "beard") {
    for (let y = 31; y < chin + 2; y++) {
      const [l, r] = sp.get(y) ?? sp.get(chin)!;
      for (let x = l; x <= r; x++) if (!mouth(x, y) && !(x >= 30 && x <= 35 && y <= 32)) c.set(x, y, "2");
    }
    c.h(33, 29, 36, "2");
    c.h(34, 28, 30, "2");
    c.h(34, 35, 37, "2");
    for (let y = 31; y < chin + 2; y++) {
      const [l, r] = sp.get(y) ?? sp.get(chin)!;
      c.px([[l, y], [r, y]], "1");
    }
    c.h(chin + 1, ...sp.get(chin)!, "1");
    c.px([[25, 36], [27, 39], [30, 41]], "3");
  } else if (kind === "moustache") {
    c.h(33, 29, 36, "2");
    c.h(34, 28, 37, "2");
    c.px([[28, 34], [37, 34]], "1");
    c.px([[30, 33], [31, 33]], "3");
  }
}

// ------------------------------------------------------------------------------------------ the portrait
/** Which part goes with their nose: a hook wins, otherwise how wide it is. */
const noseOf = (ph: Look["pheno"]) => String(ph.nose ?? (ph.noseHook === "hooked" ? "hooked" : (ph.noseWidth ?? "straight")));

export function portrait(p: Look): Pixels {
  if (p.stage === "baby") {
    const b = new Sheet();
    bundle(b, p);
    return paint(b.g, p);
  }
  const ph = p.pheno, c = new Sheet(), young = p.stage === "young" || p.stage === "child";
  const build = Number(ph.build ?? 0) - (p.sex === "F" ? 0.3 : 0), bw = p.stage === "child" ? -2 : build > 0.35 ? 2 : build < -0.35 ? -2 : 0;
  const nw = (p.stage === "child" ? -1 : build > 0.35 ? 1 : build < -0.35 || p.sex === "F" ? -1 : 0) - (young ? 1 : 0);
  body(c, p.top, bw);
  if (p.top !== "poncho" && p.top !== "vest") form(c);
  const under = c.g.map((r) => r.slice()), hooded = p.top === "hood";
  if (!hooded) {
    if (p.style === "afro") c.disc(31, 13, 16, "2");
    if (p.style === "locs") locsBack(c);
    if (p.style === "long") longBack(c, p.seed);
  }
  let sp = spans(String(ph.face));
  if (young) sp = youthful(sp);
  const chin = Math.max(...sp.keys());
  // the neck
  c.poly([[26 - nw, 38], [37 + nw, 38], [38 + nw, 47], [25 - nw, 47]], "M");
  c.poly([[33, 40], [37 + nw, 38], [38 + nw, 47], [34, 47]], "L");
  for (let y = chin + 1; y < chin + 4; y++) c.h(y, 26 - nw, 37 + nw, "L");
  // the head
  for (const [y, [l, r]] of sp) c.h(y, l, r, "M");
  for (const [y, [l, r]] of sp) {
    c.set(r, y, "K");
    c.set(l, y, y < 34 ? "L" : "K");
    const below = sp.get(y + 1);
    for (let x = l; x <= r; x++) if (!below || x < below[0] || x > below[1]) c.set(x, y, "K");
  }
  for (let y = 14; y < 38; y++) if (sp.has(y)) c.h(y, sp.get(y)![1] - 2, sp.get(y)![1] - 1, "L");
  c.poly([[21, 15], [24, 13], [26, 17], [24, 23], [22, 23]], "N");
  c.poly([[22, 25], [26, 25], [27, 28], [25, 31], [22, 30]], "N");
  // the ears sit against the cheek, however wide the face is
  const dl = sp.get(25)![0] - 19, dr = sp.get(25)![1] - 43, L = (pts: Pt[]) => pts.map(([x, y]) => [x + dl, y] as Pt), R = (pts: Pt[]) => pts.map(([x, y]) => [x + dr, y] as Pt);
  if (ph.ears === "out") {
    c.poly(L([[14, 20], [19, 20], [20, 24], [19, 30], [16, 31], [14, 26]]), "M");
    c.px(L([[15, 23], [16, 24], [16, 25], [16, 26], [15, 27]]), "L");
    c.v(13 + dl, 21, 27, "K");
    c.px(L([[14, 29], [15, 30], [16, 31], [17, 31]]), "K");
    c.poly(R([[44, 21], [46, 21], [47, 24], [46, 28], [44, 28]]), "M");
    c.v(47 + dr, 22, 27, "K");
    c.v(45 + dr, 23, 26, "L");
  } else {
    c.poly(L([[16, 21], [19, 20], [20, 24], [19, 30], [17, 30], [16, 26]]), "M");
    c.px(L([[17, 23], [17, 24], [18, 25], [18, 26], [17, 27]]), "L");
    c.v(16 + dl, 22, 28, "K");
    c.px(L([[17, 29], [17, 30], [18, 30]]), "K");
    c.v(44 + dr, 22, 27, "L");
    c.v(45 + dr, 23, 26, "K");
  }
  eyes(c, String(ph.eyeShape));
  (BROWS[String(ph.brows)] ?? BROWS.arched).forEach((r, j) => [[r, 22], [flip(r), 34]].forEach(([row, x0]) => [...(row as string)].forEach((ch, k) => ch !== "." && c.set((x0 as number) + k, 15 + j, ch === "D" ? "1" : "2"))));
  stamp(c, NOSES[noseOf(ph)] ?? NOSES.straight, 28, 22, (ch) => ch);
  stamp(c, LIPS[String(ph.lips)] ?? LIPS.average, 28, 33, (ch) => ({ U: "L", K: "K", O: "N", S: "L" })[ch]!);
  if (ph.face !== "round") c.h(chin - 3, 32, 34, "N");
  if (p.stage === "elder") elderLines(c, sp, chin);
  if (ph.freckles === "freckles") c.px([[23, 27], [25, 28], [27, 27], [24, 30], [30, 27], [35, 27], [37, 27], [39, 28], [38, 30], [29, 25], [36, 25]], "L");
  for (const m of p.mark) sunmark(c, m, chin);
  hairOn(c, p.style, p.seed);
  facialHair(c, p.beard, sp, chin);
  if (hooded) hood(c, sp, chin, under);
  return paint(p.stage === "child" ? smaller(c.g, chin) : c.g, p);
}

/** A child: a shorter face under the same brow, and lower down in the picture. */
function smaller(g: (string | null)[][], chin: number): (string | null)[][] {
  const rows = [24, 27, 31, 36, chin + 2].sort((a, b) => a - b), across = [22, 29, 34, 41], out = g.filter((_, y) => !rows.includes(y)).map((r) => {
    const kept = r.filter((_, x) => !across.includes(x));
    return [r[0], r[0], ...kept, r[S - 1], r[S - 1]];
  });
  const gap = Array.from({ length: 6 }, () => new Array<string | null>(S).fill(null));
  return [...gap, ...out].slice(0, S);
}

function paint(g: (string | null)[][], p: Look): Pixels {
  const out = blank(S, S), hair = HAIR[p.hair] ?? HAIR.brown, iris = EYES[String(p.pheno.eyeColour)] ?? EYES.brown, seen = new Map<string, number>();
  const ink = (k: string): number => {
    const at = "KLMN".indexOf(k), h = "123".indexOf(k), u = "uvwx".indexOf(k), t = "abcd".indexOf(k);
    const [ramp, i] = k.length > 1 ? (k === "iris" ? iris : FIXED[k]) : at >= 0 ? [String(p.pheno.skin), at] : h >= 0 ? [hair[0], hair[1] + h] : u >= 0 ? [p.shirt[0], p.shirt[1] + u] : [p.trim[0], p.trim[1] + t];
    return col(`${ramp}:${Math.max(0, Math.min(LONG[ramp] - 1, i))}`);
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const k = g[y]?.[x];
      if (!k) continue;
      let c = seen.get(k);
      if (c === undefined) seen.set(k, (c = ink(k)));
      out.px[y * S + x] = c;
    }
  return out;
}
