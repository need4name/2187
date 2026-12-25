// The weather that moves (agreed: art/map/seasons.png; bible 14.1): rain and snow blown in from the west as short strokes
// on a regular pattern, never scattered at random; sand streaming on the wind; and the burning light of a summer noon.
import { col } from "../map/palette";
import type { Sky } from "../world/calendar";

type Kind = "rain" | "storm" | "snow" | "dust";
interface Fall {
  /** how big the pattern is before it repeats, and what's in it, in art pixels */
  w: number;
  h: number;
  dots(put: (x: number, y: number) => void): void;
  /** how far it jumps each time, and how often, in thousandths of a second */
  step: [number, number];
  every: number;
  day: string;
  night: string;
}
/** A stroke falling down and to the east. */
const stroke = (put: (x: number, y: number) => void, x: number, y: number, long: number) => {
  for (let k = 0; k < long; k++) put(x + Math.floor((k * 3) / 5), y + k);
};
const FALLS: Record<Kind, Fall> = {
  rain: { w: 20, h: 40, dots: (put) => [[2, 0], [12, 10], [6, 20], [17, 30]].forEach(([x, y]) => stroke(put, x, y, 5)), step: [6, 11], every: 70, day: "dust:4", night: "dust:1" },
  storm: { w: 20, h: 40, dots: (put) => [[1, 0], [11, 5], [5, 13], [16, 19], [0, 26], [10, 33]].forEach(([x, y]) => stroke(put, x, y, 7)), step: [9, 15], every: 55, day: "dust:4", night: "dust:1" },
  snow: { w: 36, h: 44, dots: (put) => [[4, 3], [21, 9], [31, 18], [12, 22], [25, 31], [6, 38]].forEach(([x, y]) => put(x, y)), step: [1, 2], every: 110, day: "dust:3", night: "dust:2" },
  dust: { w: 144, h: 28, dots: (put) => {
    for (let x = 0; x < 144; x++) for (const at of [2, 17]) if (at === 2 ? x % 72 < 58 : (x + 30) % 48 < 27) put(x, at + Math.round(4 * Math.sin((2 * Math.PI * x) / 144)));
  }, step: [7, 0], every: 60, day: "sand:4", night: "dust:1" },
};
const kindOf = (sky: Sky): Kind | null => (sky === "rain" || sky === "storm" || sky === "snow" || sky === "dust" ? sky : null);
/** Somebody who's asked their phone for less movement gets the weather held still. */
const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Falling {
  private made = new Map<string, HTMLCanvasElement>();
  /** Is there anything moving in this sky? */
  static moves = (sky: Sky) => !calm && kindOf(sky) !== null;

  /** Over the whole picture, at `s` screen pixels to an art pixel. */
  draw(ctx: CanvasRenderingContext2D, sky: Sky, night: boolean, s: number, now: number) {
    const kind = kindOf(sky);
    if (!kind) return;
    const f = FALLS[kind], key = `${kind}/${night}/${s}`;
    let one = this.made.get(key);
    if (!one) {
      if (this.made.size > 12) this.made.clear();
      this.made.set(key, (one = document.createElement("canvas")));
      one.width = f.w * s;
      one.height = f.h * s;
      const c = one.getContext("2d")!, k = col(night ? f.night : f.day);
      c.fillStyle = `rgb(${k & 255},${(k >>> 8) & 255},${(k >>> 16) & 255})`;
      f.dots((x, y) => c.fillRect((((x % f.w) + f.w) % f.w) * s, (((y % f.h) + f.h) % f.h) * s, s, s));
    }
    const n = calm ? 0 : Math.floor(now / f.every), ox = ((n * f.step[0]) % f.w) * s, oy = ((n * f.step[1]) % f.h) * s, pattern = ctx.createPattern(one, "repeat");
    if (!pattern) return;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.fillStyle = pattern;
    ctx.fillRect(-ox, -oy, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }
}

/** The noon light of high summer: warm, with the brights burnt out. How strong, from 0 to 2, and what it's made of. */
export const NOON: [GlobalCompositeOperation, string][][] = [
  [],
  [["soft-light", "rgb(186,136,118)"], ["color-dodge", "rgb(4,9,10)"]],
  [["soft-light", "rgb(222,146,112)"], ["color-dodge", "rgb(8,18,20)"]],
  [["soft-light", "rgb(242,152,104)"], ["color-dodge", "rgb(18,28,26)"]],
];
/** It builds through the morning, peaks at noon, and it's strongest on the worst days. */
export const noonAt = (hour: number, sky: Sky, summer: boolean): number => {
  if (!summer || (sky !== "clear" && sky !== "scorch" && sky !== "cloud")) return 0;
  const n = hour >= 11 && hour < 15.2 ? 2 : (hour >= 9 && hour < 11) || (hour >= 15.2 && hour < 17) ? 1 : 0;
  return sky === "cloud" ? Math.min(1, n) : sky === "scorch" ? n + (n ? 1 : 0) : n;
};
/** Under rain clouds the light goes out of everything a little. */
export const GLOOM: Partial<Record<Sky, string>> = { rain: "rgb(230,230,230)", storm: "rgb(204,204,206)", snow: "rgb(238,238,238)" };
