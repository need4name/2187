// The look of the interface (bible 14.2). By day it's pale recovered plastic with its faded strata showing along the
// edge; after dark the same pieces in ink, with a dark red-brown lip. Gold is for the one big button and for whatever
// most people would pick. Every piece is drawn in art pixels at the screen's own size, then handed to the page as a
// frame that stretches round whatever words are in it, so nothing is ever blurred.
import { Art, toCanvas, type Pixels } from "../art/pixels";
import { col, darker } from "../map/palette";
import { screenPixels } from "../map/camera";
import { knot } from "../street/thread";

export interface Press {
  face: number;
  lit: number;
  lip: readonly [number, number];
  edge: number;
}
export interface Theme {
  name: "day" | "dark";
  /** the ground the interface stands on, and notes and pages */
  card: Press;
  /** something to press on a page */
  plain: Press;
  quiet: Press;
  off: Press;
  gold: Press;
  ink: number;
  soft: number;
  offInk: number;
  bad: number;
  /** a thin line between rows */
  line: number;
  /** a dark line, for something standing */
  edgeLine: number;
  strata: readonly number[];
}
const c = col;
const GOLD: Press = { face: c("gold:3"), lit: c("gold:4"), lip: [c("gold:2"), c("gold:0")], edge: c("dust:0") };
export const THEMES: Record<Theme["name"], Theme> = {
  day: {
    name: "day",
    card: { face: c("sand:4"), lit: c("dust:5"), lip: [c("sand:2"), c("brick:3")], edge: c("dust:0") },
    plain: { face: c("dust:5"), lit: c("dust:5"), lip: [c("sand:3"), c("sand:1")], edge: c("dust:0") },
    quiet: { face: c("sand:3"), lit: c("sand:4"), lip: [c("sand:2"), c("sand:0")], edge: c("dust:0") },
    off: { face: c("sand:3"), lit: c("sand:3"), lip: [c("sand:3"), c("sand:1")], edge: c("dust:2") },
    gold: GOLD, ink: c("ink:2"), soft: c("dust:0"), offInk: c("dust:1"), bad: c("red:1"), line: c("sand:3"), edgeLine: c("dust:1"), strata: [c("brick:3"), c("sand:2"), c("denim:3")],
  },
  dark: {
    name: "dark",
    card: { face: c("ink:2"), lit: c("ink:3"), lip: [c("ink:1"), c("brick:0")], edge: c("ink:0") },
    plain: { face: c("ink:3"), lit: c("dust:0"), lip: [c("ink:1"), c("brick:0")], edge: c("ink:0") },
    quiet: { face: c("ink:3"), lit: c("dust:0"), lip: [c("ink:2"), c("ink:1")], edge: c("ink:0") },
    off: { face: c("ink:2"), lit: c("ink:2"), lip: [c("ink:2"), c("ink:1")], edge: c("ink:1") },
    gold: { ...GOLD, edge: c("ink:0") }, ink: c("dust:5"), soft: c("dust:3"), offInk: c("dust:2"), bad: c("red:3"), line: c("ink:3"), edgeLine: c("dust:1"), strata: [c("brick:1"), c("ink:3"), c("denim:0")],
  },
};
export const STRING = { gold: c("gold:3"), under: c("gold:0") };
export const KNOT: [number, number, number] = [c("gold:0"), c("gold:3"), c("gold:4")];
/** Behind a face: your camp's blue at home, bare ground when they're out, the camp's own colour for somebody else. */
export const GROUND = { home: c("denim:3"), out: c("sand:3"), other: c("dust:3"), machine: c("ink:3") };
export const css = (px: number) => `rgb(${px & 255},${(px >>> 8) & 255},${(px >>> 16) & 255})`;

/** How far in the corners reach: the outline and its steps. The lip adds two at the bottom. */
export const CUT = 4, LIP = 2;
function frame(p: Press): Art {
  const a = new Art(2 * CUT + 3, 2 * CUT + 3 + LIP);
  a.block(1, 1, a.w - 2, a.h - 2 - LIP, p);
  return a;
}
function url(p: Pixels, s: number): string {
  const big = document.createElement("canvas"), ctx = big.getContext("2d")!;
  big.width = p.w * s;
  big.height = p.h * s;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(toCanvas(p), 0, 0, big.width, big.height);
  return `url(${big.toDataURL()})`;
}
const madeOf = (w: number, h: number, on: (a: Art) => void) => {
  const a = new Art(w, h);
  on(a);
  return a;
};
const made = new Map<string, Record<string, string>>();
/** Everything the page's styles need, for a screen this sharp. */
export function piecesFor(name: Theme["name"], dpr: number): Record<string, string> {
  const s = screenPixels(dpr), key = `${name}/${dpr}`, had = made.get(key);
  if (had) return had;
  const t = THEMES[name], u = (n: number) => `${(n * s) / dpr}px`;
  const out: Record<string, string> = {
    "--u": u(1), "--cut": `${CUT * s} ${CUT * s} ${(CUT + LIP) * s} ${CUT * s} fill`, "--round": `${u(CUT)} ${u(CUT)} ${u(CUT + LIP)} ${u(CUT)}`,
    "--card": url(frame(t.card), s), "--plain": url(frame(t.plain), s), "--quiet": url(frame(t.quiet), s), "--off": url(frame(t.off), s), "--gold": url(frame(t.gold), s),
    "--knot": url(madeOf(5, 5, (a) => knot((x, y, k) => a.dot(x, y, k), 2, 2, KNOT)), s),
    "--bead": url(madeOf(3, 3, (a) => (a.rect(0, 0, 3, 3, c("gold:3")), a.rect(0, 2, 3, 1, c("gold:1")), a.rect(2, 0, 1, 3, c("gold:1")))), s),
    "--across": url(madeOf(1, 2, (a) => (a.dot(0, 0, STRING.gold), a.dot(0, 1, STRING.under))), s),
    "--down": url(madeOf(2, 1, (a) => (a.dot(0, 0, STRING.gold), a.dot(1, 0, STRING.under))), s),
    "--hole": url(madeOf(3, 3, (a) => [[1, 1], [0, 1], [2, 1], [1, 0], [1, 2]].forEach(([x, y]) => a.dot(x, y, t.card.edge))), s),
    "--ink": css(t.ink), "--soft": css(t.soft), "--faint": css(t.offInk), "--bad": css(t.bad), "--line": css(t.line), "--face": css(t.card.face), "--edge": css(t.card.edge), "--gold-ink": css(c("ink:2")), "--gold-soft": css(c("ink:3")), "--gold-bad": css(c("red:0")),
    "--screen": css(c(name === "day" ? "cyan:1" : "cyan:2")), "--string": css(c("gold:2")), "--string-under": css(c("gold:0")),
  };
  made.set(key, out);
  return out;
}
export { darker };
