// What people put in a yard: food beds, water tanks, a cloth for shade, a stack of wood, tents, graves. Few and big, so a
// camp reads at a glance. Sketches to a plan (docs/TODO.md), drawn by whole map units; A = pixels to a unit, 1 or 2.
import { col, darker } from "../map/palette";
import type { Thing } from "./look";

export interface Brush {
  A: number;
  put(x: number, y: number, c: number): void;
  dim(x: number, y: number): void;
}
/** How much ground each takes up, in map units: wide, deep. */
export const SIZE: Record<Thing["what"], [number, number]> = { beds: [34, 14], cloth: [30, 21], tanks: [26, 17], wood: [13, 9], crates: [14, 12], stove: [8, 9], well: [10, 10], tent: [17, 12], graves: [28, 8], racks: [26, 12], site: [20, 12] };

const FIRE_SMALL = ["..a.b.a..", ".bsssssb.", "assssgssa", ".bsgGgsb.", "asrgGgrsa", ".bsrgrsb.", "..a.b.a.."];
const FIRE = [
  ".....bb..bb......", "..bbbaa..aabbb...", "..baa.ssss.aab...", "bb..ssdddss..bbb.", "aa.ssdgGgdss.aab.", "..ssddgGGgdds..a.", "bbssdrgGGgrdssbb.",
  "aasdwrggGgrwdsaa.", "..sdWwrggrwWds...", "bb.ssdwrrwdss.bb.", "aab..sWddWs..baa.", "..abbb.ss.bbba...", "....aa.bb.aa.....",
];
const BED = [".oO..Oo.", "oOOooOOo", "oOoooOoo", ".oo..oo.", "........", "........"];

const box = (b: Brush, x: number, y: number, w: number, h: number, each: (x: number, y: number, i: number, j: number) => void) => {
  const X = Math.round(x * b.A), Y = Math.round(y * b.A), W = Math.round(w * b.A), H = Math.round(h * b.A);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) each(X + i, Y + j, i, j);
};
const edge = (b: Brush, x: number, y: number, w: number, h: number, c = "ink:2") => {
  const X = Math.round(x * b.A) - 1, Y = Math.round(y * b.A) - 1, W = Math.round(w * b.A) + 2, H = Math.round(h * b.A) + 2, ink = col(c);
  for (let i = 0; i < W; i++) {
    b.put(X + i, Y, ink);
    b.put(X + i, Y + H - 1, ink);
  }
  for (let j = 0; j < H; j++) {
    b.put(X, Y + j, ink);
    b.put(X + W - 1, Y + j, ink);
  }
};
/** a solid thing: its top, its front face, and its shadow */
export function solid(b: Brush, x: number, y: number, w: number, h: number, tall: number, top: (i: number, j: number) => number, front: (i: number, j: number) => number) {
  box(b, x + 2, y + 2, w, h + tall, (X, Y) => b.dim(X, Y));
  edge(b, x, y, w, h + tall);
  box(b, x, y, w, h, (X, Y, i, j) => b.put(X, Y, top(i, j)));
  box(b, x, y + h, w, tall, (X, Y, i, j) => b.put(X, Y, front(i, j)));
}

export function drawFire(b: Brush, x: number, y: number) {
  const rows = b.A > 1 ? FIRE : FIRE_SMALL, keys: Record<string, string> = { a: "dust:2", b: "dust:3", s: "dust:1", d: "dust:0", w: "wood:2", W: "wood:1", g: "gold:3", G: "gold:4", r: "rust:3" };
  const fx = Math.round(x * b.A) - (rows[0].length >> 1), fy = Math.round(y * b.A) - (rows.length >> 1);
  rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== "." && b.put(fx + i, fy + j, col(keys[ch]))));
}

const DRAW: Record<Thing["what"], (b: Brush, t: Thing, yours: boolean) => void> = {
  beds(b, { x, y, n, m = 0 }) {
    const { A } = b, bare = m < 0;
    for (let r = 0; r < n; r++) {
      const glass = r < m;
      box(b, x, y + r * 5, 34, 3, (X, Y, i, j) => {
        const green = A === 1 ? (j === 0 ? "olive:2" : j === 1 && i % 2 === 0 ? "olive:3" : "wood:1") : BED[j][i % 8] === "." ? "wood:1" : BED[j][i % 8] === "o" ? "olive:2" : "olive:3";
        b.put(X, Y, col(bare && !glass ? (A > 1 && (i + j) % 5 === 0 ? "wood:2" : "wood:1") : green));
      });
      if (!glass) continue;
      // windows laid over the rows: pale frames, and light along the top edge
      box(b, x, y + r * 5, 34, 3, (X, Y, i, j) => {
        if (j === 0 || i % (A > 1 ? 17 : 8) === 0 || i === 34 * A - 1) b.put(X, Y, col(j === 0 ? "dust:5" : "dust:4"));
        else if (A > 1 && (i + j) % 17 === 6) b.put(X, Y, col("denim:3"));
      });
    }
  },
  cloth(b, { x, y }, yours) {
    // on four poles, its shadow lying clear of it
    box(b, x + 4, y + 7, 30, 15, (X, Y) => b.dim(X, Y));
    for (const px of [x, x + 29]) box(b, px, y + 15, 1, 6, (X, Y) => b.put(X, Y, col("wood:0")));
    edge(b, x, y, 30, 15);
    box(b, x, y, 30, 15, (X, Y, i, j) => {
      const c = col((i / b.A) % 6 < 3 ? (yours ? "gold:3" : "dust:2") : yours ? "sand:4" : "dust:5");
      b.put(X, Y, j >= 13 * b.A ? darker(c) : c);
    });
  },
  tanks(b, { x, y, n }) {
    for (let k = 0; k < n; k++) solid(b, x + 9 * k, y + 6 - 3 * k, 7, 6, 4, (i, j) => col(b.A > 1 && !(j === 0 || i === 0) && j < 9 && j > 2 && i > 3 && i < 10 ? "denim:2" : "denim:3"), () => col("denim:1"));
  },
  wood(b, { x, y, n }) {
    solid(b, x, y, 12, 2 + n, 1 + n, (_i, j) => col(b.A > 1 && j % 4 === 3 ? "wood:2" : "wood:3"), (i, j) => col(b.A > 1 && (i + (j >> 1) * 2) % 4 < 2 && j % 2 === 0 ? "wood:3" : "wood:1"));
  },
  crates(b, { x, y, n }) {
    const one = (X: number, Y: number) => solid(b, X, Y, 6, 3, 3, (i, j) => col(b.A > 1 && (i === 0 || j === 0) ? "wood:4" : "wood:3"), (i) => col(b.A > 1 && i % 4 === 3 ? "wood:1" : "wood:2"));
    if (n > 1) one(x + 7, y + 5);
    one(x, y + 6);
    if (n > 2) one(x + 3, y);
  },
  stove(b, { x, y }) {
    solid(b, x, y + 3, 6, 3, 3, () => col("dust:1"), (i, j) => col(j > 0 && i > b.A && i < 5 * b.A - 1 ? "rust:3" : "dust:0"));
    box(b, x + 4, y - 3, 1, 7, (X, Y) => b.put(X, Y, col("ink:3")));
  },
  well(b, { x, y }) {
    solid(b, x, y + 3, 8, 4, 3, (i, j) => col(i > b.A && i < 7 * b.A - 1 && j > 0 && j < 4 * b.A - 1 ? "denim:1" : "dust:3"), (i) => col(b.A > 1 && i % 5 === 4 ? "dust:0" : "dust:1"));
    box(b, x + 8, y - 2, 1, 9, (X, Y) => b.put(X, Y, col("ink:2")));
    box(b, x + 4, y - 2, 5, 1, (X, Y) => b.put(X, Y, col("rust:2")));
  },
  tent(b, { x, y, n }) {
    // two slopes of canvas either side of a ridge, a dark way in at the front
    const cloth = [["sand:4", "sand:2"], ["dust:4", "dust:2"], ["sand:3", "sand:1"]][n % 3].map(col);
    box(b, x + 2, y + 3, 15, 9, (X, Y) => b.dim(X, Y));
    edge(b, x, y, 14, 10);
    box(b, x, y, 14, 10, (X, Y, i, j) => {
      const mid = 7 * b.A, seam = Math.abs(i - mid) < 1;
      b.put(X, Y, j > 6 * b.A && Math.abs(i - mid) < (j - 6 * b.A) * 0.8 + 0.5 ? col("ink:2") : seam ? col("wood:2") : i < mid ? cloth[0] : cloth[1]);
    });
  },
  graves(b, { x, y, n }) {
    for (let k = 0; k < n; k++) {
      const X = x + (k % 7) * 4, Y = y + Math.floor(k / 7) * 8;
      box(b, X, Y + 2, 3, 4, (px, py, _i, j) => b.put(px, py, col(j === 0 ? "wood:3" : "wood:2")));
      box(b, X + 1, Y - 1, 1, 3, (px, py) => b.put(px, py, col("dust:5")));
      box(b, X, Y, 3, 1, (px, py) => b.put(px, py, col("dust:5")));
    }
  },
  racks(b, { x, y, n }) {
    for (let k = 0; k < n; k++) solid(b, x + k * 9, y, 7, 3, 6, () => col("dust:4"), (i, j) => col(j % (b.A * 2) === 0 ? "ink:3" : i % 4 === 1 && j % (b.A * 2) === 1 ? "cyan:2" : "dust:2"));
  },
  site(b, { x, y, n, m = 0 }) {
    // four stakes and a gold string round what's going to be there, and what's been brought for it so far
    const W = 14 + m * 4, H = 9;
    box(b, x, y, W, H, (X, Y, i, j) => {
      const ends = (i === 0 || i === W * b.A - 1) && (j === 0 || j === H * b.A - 1);
      if (ends) for (let k = 0; k < 2 * b.A; k++) b.put(X, Y - k, col("wood:1"));
      else if ((i === 0 || i === W * b.A - 1 || j === 0 || j === H * b.A - 1) && (i + j) % 4 < 3) b.put(X, Y, col("gold:3"));
    });
    const some = Math.max(2, Math.round((W - 5) * Math.min(1, n / 10)));
    solid(b, x + 2, y + 3, some, 2, 2, (i) => col(i % 5 === 4 ? "wood:2" : "wood:4"), () => col("wood:2"));
  },
};
export const drawThing = (b: Brush, t: Thing, yours: boolean) => DRAW[t.what](b, t, yours);
