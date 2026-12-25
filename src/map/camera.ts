// Where the screen is on the map (9.7): one of the fixed zoom levels, never a sliding zoom. Each art pixel is the same
// size at every level and lands on whole screen pixels, so the pixel art stays crisp. The camera looks at the middle
// of the part of the screen the interface leaves free. Pure sums, so they can be tested.
import { LEVELS, type LevelN } from "./render";

export type { LevelN } from "./render";

/** Each art pixel is about 2 points on screen (9.7): 5/3 of a point, so a phone 390 points wide shows the street
 *  view's agreed 58 m across, rounded to whole screen pixels. */
export const POINTS_PER_PIXEL = 5 / 3;
export const screenPixels = (dpr: number) => Math.max(1, Math.round(POINTS_PER_PIXEL * dpr));

/** What the interface covers along each side, in points. */
export interface Edges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** `above` = a strip right across the bottom this tall; `corner` = a block in the bottom right corner. */
export interface Standing {
  above: number;
  corner: { w: number; h: number };
}

export class Camera {
  level: LevelN = 2;
  /** the place on the map in the middle of the free part of the screen, in map units */
  x = 0;
  y = 0;
  /** the screen, in screen pixels, and how many of them make a point */
  W = 1;
  H = 1;
  dpr = 1;
  covered: Edges = { left: 0, right: 0, top: 0, bottom: 0 };
  /** what's standing on the free part for now, along its bottom edge: a note, tags, buttons (in points) */
  standing: Standing = { above: 0, corner: { w: 0, h: 0 } };
  mapW = 0;
  mapH = 0;

  /** screen pixels to an art pixel */
  get s() {
    return screenPixels(this.dpr);
  }
  /** art pixels to a map unit */
  get apu() {
    return LEVELS[this.level].apu;
  }
  /** map units to a point on screen */
  get unitsPerPoint() {
    return this.dpr / (this.s * this.apu);
  }
  /** the free part of the screen, in screen pixels: its middle and its size */
  get free() {
    const { left, right, top, bottom } = this.covered, d = this.dpr;
    const w = Math.max(1, this.W - (left + right) * d), h = Math.max(1, this.H - (top + bottom) * d);
    return { x: left * d + w / 2, y: top * d + h / 2, w, h };
  }
  /** what's left of it above anything standing along the bottom */
  get clear() {
    const f = this.free, up = Math.min(f.h / 2, this.standing.above * this.dpr);
    return { ...f, y: f.y - up / 2, h: f.h - up };
  }
  /** the screen's top left corner, in screen pixels from the map's own corner at this level */
  get corner(): [number, number] {
    const f = this.free, k = this.apu * this.s;
    return [Math.round(this.x * k - f.x), Math.round(this.y * k - f.y)];
  }
  /** a place on the map, on the screen (in screen pixels) */
  toScreen(x: number, y: number): [number, number] {
    const [cx, cy] = this.corner, k = this.apu * this.s;
    return [x * k - cx, y * k - cy];
  }
  /** a point on the screen (in points), on the map */
  toMap(px: number, py: number): [number, number] {
    const [cx, cy] = this.corner, k = this.apu * this.s;
    return [(px * this.dpr + cx) / k, (py * this.dpr + cy) / k];
  }
  /** whether you can see a place: it's on the clear part of the screen */
  shows(x: number, y: number): boolean {
    const [X, Y] = this.toScreen(x, y), f = this.clear;
    return Math.abs(X - f.x) <= f.w / 2 && Math.abs(Y - f.y) <= f.h / 2;
  }
  /** where on the edge of the clear part to point at a place that isn't on it, this many points in, in screen pixels */
  edge(x: number, y: number, inset: number): [number, number] {
    const f = this.clear, [X, Y] = this.toScreen(x, y), i = inset * this.dpr, dx = X - f.x, dy = Y - f.y;
    const k = Math.min(dx ? (f.w / 2 - i) / Math.abs(dx) : Infinity, dy ? (f.h / 2 - i) / Math.abs(dy) : Infinity);
    let px = f.x + dx * k, py = f.y + dy * k;
    // not behind the block in the corner: slide along the edge until it's clear of it
    const left = f.x + f.w / 2 - this.standing.corner.w * this.dpr - i, top = f.y + f.h / 2 - this.standing.corner.h * this.dpr - i;
    if (this.standing.corner.w && px > left && py > top) {
      if (px - left < py - top) px = left;
      else py = top;
    }
    return [px, py];
  }
  /** where to look so that a place is in the very middle of the clear part of the screen */
  centre(x: number, y: number): [number, number] {
    const f = this.free, c = this.clear, k = this.apu * this.s;
    return [x + (f.x - c.x) / k, y + (f.y - c.y) / k];
  }
  /** where to look so that a whole box is in the clear part, and out from under the block in the corner: over or up, whichever's less, as far as there's room */
  centreOn(x0: number, y0: number, x1: number, y1: number, spare: number): [number, number] {
    const c = this.clear, k = this.apu * this.s, m = spare * this.dpr, { corner } = this.standing, w = (x1 - x0) * k, h = (y1 - y0) * k, at = this.centre((x0 + x1) / 2, (y0 + y1) / 2);
    const over = w / 2 + m - c.w / 2 + corner.w * this.dpr, up = h / 2 + m - c.h / 2 + corner.h * this.dpr;
    if (!corner.w || over <= 0 || up <= 0) return at;
    const left = Math.max(0, (c.w - w) / 2 - m), high = Math.max(0, (c.h - h) / 2 - m);
    if (over <= left && (up > high || over <= up)) at[0] += over / k;
    else if (up <= high) at[1] += up / k;
    else {
      at[0] += left / k;
      at[1] += high / k;
    }
    return at;
  }
  /** the closest level, from `nearest` outwards, that shows a box on the map with so many points to spare all round */
  levelFor(w: number, h: number, spare: number, nearest: LevelN): LevelN {
    const c = this.clear, room = 2 * spare * this.dpr;
    for (let n = nearest; n < 5; n++) if (w * LEVELS[n].apu * this.s <= c.w - room && h * LEVELS[n].apu * this.s <= c.h - room) return n;
    return 5;
  }
  look(x: number, y: number) {
    this.x = Math.min(this.mapW, Math.max(0, x));
    this.y = Math.min(this.mapH, Math.max(0, y));
  }
  /** change level, keeping the map under a point on the screen where it is */
  jump(to: LevelN, px: number, py: number) {
    const [x, y] = this.toMap(px, py), f = this.free;
    this.level = to;
    const k = this.unitsPerPoint;
    this.look(x - (px - f.x / this.dpr) * k, y - (py - f.y / this.dpr) * k);
  }
  /**
   * Where to look so that a place is inside a box in the middle of the clear part of the screen (so much of its width
   * and height). Where it looks now, if it is already.
   */
  within(x: number, y: number, part: number): [number, number] {
    const f = this.clear, k = this.apu * this.s, [X, Y] = this.toScreen(x, y);
    const over = (d: number, half: number) => (d > half ? d - half : d < -half ? d + half : 0);
    let along = over(X - f.x, (f.w * part) / 2), down = over(Y - f.y, (f.h * part) / 2);
    // and out from under the block in the corner, whichever way's shorter
    const { corner } = this.standing, m = 40 * this.dpr, left = X - along - (f.x + f.w / 2 - corner.w * this.dpr - m), up = Y - down - (f.y + f.h / 2 - corner.h * this.dpr - m);
    if (corner.w && left > 0 && up > 0) {
      if (left < up) along += left;
      else down += up;
    }
    return [this.x + along / k, this.y + down / k];
  }
}

/**
 * Move one number towards another, setting off and stopping softly, in roughly `time` seconds: the same whatever the
 * frame rate. Gives back where it is now and how fast it's going.
 */
export function settle(at: number, speed: number, to: number, time: number, dt: number): [number, number] {
  const w = 2 / time, f = Math.exp(-w * dt), off = at - to, k = speed + w * off;
  return [to + (off + k * dt) * f, (speed - w * k * dt) * f];
}
