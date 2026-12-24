// Small pictures made of the palette's pixels, and the few shapes everything on the interface is built from.
// Drawn in art pixels; the screen blows them up whole, never smoothed.
import { darker } from "../map/palette";

export interface Pixels {
  w: number;
  h: number;
  /** 32-bit RGBA, 0 where nothing is drawn */
  px: Uint32Array;
}

export const blank = (w: number, h: number): Pixels => ({ w, h, px: new Uint32Array(w * h) });

/** Turn a picture round to face the other way. */
export function mirror(p: Pixels): Pixels {
  const out = blank(p.w, p.h);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) out.px[y * p.w + x] = p.px[y * p.w + (p.w - 1 - x)];
  return out;
}

export function toCanvas(p: Pixels): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = p.w;
  c.height = p.h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(p.px.buffer as ArrayBuffer, p.px.byteOffset, p.px.byteLength), p.w, p.h), 0, 0);
  return c;
}

/** Stepped corners: how many pixels are left off each row, from the edge inwards. */
export const CORNERS = [3, 1, 1];

/** A picture to draw on. */
export class Art implements Pixels {
  px: Uint32Array;
  constructor(public w: number, public h: number) {
    this.px = new Uint32Array(w * h);
  }
  dot(x: number, y: number, c: number) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c;
  }
  rect(x: number, y: number, w: number, h: number, c: number) {
    const x0 = Math.max(0, x), x1 = Math.min(this.w, x + w);
    if (x1 > x0) for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) this.px.fill(c, j * this.w + x0, j * this.w + x1);
  }
  /** a solid shape with stepped corners */
  shape(x: number, y: number, w: number, h: number, c: number, corners: readonly number[] = CORNERS) {
    for (let j = 0; j < h; j++) {
      const cut = Math.max(corners[j] ?? 0, corners[h - 1 - j] ?? 0);
      this.rect(x + cut, y + j, w - 2 * cut, 1, c);
    }
  }
  /** something to press: a face, a darker lip underneath, one lit row along the top, and an outline */
  block(x: number, y: number, w: number, h: number, look: { face: number; lip: readonly number[]; lit: number; edge: number }) {
    this.shape(x - 1, y - 1, w + 2, h + look.lip.length + 2, look.edge, [CORNERS[0] + 1, ...CORNERS]);
    for (let k = look.lip.length - 1; k >= 0; k--) this.shape(x, y + k + 1, w, h, look.lip[k]);
    this.shape(x, y, w, h, look.face);
    this.rect(x + CORNERS[0], y, w - 2 * CORNERS[0], 1, look.lit);
  }
  disc(cx: number, cy: number, r: number, c: number) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r) this.dot(cx + i, cy + j, c);
  }
  /** a picture given as rows of letters; '#' is drawn in one colour, or each letter in its own */
  rows(rows: readonly string[], x: number, y: number, c: number | Record<string, number>) {
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) {
        const ch = r[i];
        if (ch === "." || ch === " ") continue;
        this.dot(x + i, y + j, typeof c === "number" ? c : c[ch]);
      }
    });
  }
  /** lay another picture on this one; `keep` can cut its corners */
  paste(p: Pixels, x: number, y: number, keep?: (i: number, j: number) => boolean) {
    for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) if (p.px[j * p.w + i] >>> 24 && (!keep || keep(i, j))) this.dot(x + i, y + j, p.px[j * p.w + i]);
  }
  /** everything in a box one palette step darker */
  shade(x: number, y: number, w: number, h: number) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.px[j * this.w + i] = darker(this.px[j * this.w + i]);
  }
}

/** Is a pixel inside a box with stepped corners? */
export const insideCorners = (w: number, h: number) => (i: number, j: number) => {
  const cut = Math.max(CORNERS[j] ?? 0, CORNERS[h - 1 - j] ?? 0);
  return i >= cut && i < w - cut;
};
