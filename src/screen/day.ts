// The day line (bible 14.2): a strip of sky from five in the morning round to five again, coloured by the light of the
// day it is, so it's mostly gold in June and mostly ink in December. The sun rides along a gold string knotted into the
// eight parts of the day; whoever's out is tied on at the hour they're due. The dead stand in the dark part, a few at
// dusk, shoulder to shoulder by midnight. While the days are going by, the string pays out a knot for each.
import type { Art, Pixels } from "../art/pixels";
import { col, darker } from "../map/palette";

export const FROM = 5; // the hour the strip starts and ends
/** How the sky goes round first light and round nightfall, in hours either side. */
const MORNING: [number, string][] = [[-9, "ink:2"], [-1.9, "ink:3"], [-1.1, "dust:0"], [-0.6, "dust:1"], [-0.15, "brick:3"], [0.35, "rust:4"], [0.95, "sand:3"], [2, "sand:4"]];
const EVENING: [number, string][] = [[-2.6, "sand:3"], [-1.5, "rust:4"], [-0.8, "brick:3"], [-0.15, "brick:1"], [0.5, "ink:3"], [1.6, "ink:2"]];
function skyAt(t: number, dawn: number, dusk: number): number {
  let c = "ink:2";
  for (const [k, to] of MORNING) if (t >= dawn + k) c = to;
  if (t >= Math.max(dawn + 3, 10.5)) c = "dust:5";
  if (t >= Math.min(dusk - 3.6, 14.5)) c = "sand:4";
  for (const [k, to] of EVENING) if (t >= dusk + k) c = to;
  for (const [k, to] of MORNING) if (k > -3 && t >= dawn + 24 + k) c = to;
  return col(c);
}

// four of the dead, waist up
const FACES = [
  ["..zz...", ".zzzz..", ".ezezx.", ".zzmx..", "..xxCc.", ".CCCcc.", "CCCCccc", "CCCCccc", "CCCCccc", "CCCCccc"],
  ["...zz..", "..zzzx.", ".zezex.", "..zmzx.", ".CCxx..", "CCCCcc.", "CCCCccc", "CCCCccc", "CCCCccc", "CCCCccc"],
  [".......", ".zzz...", "zzzzx..", "ezezx..", "zzmxCc.", ".xCCccc", "CCCCccc", "CCCCccc", "CCCCccc", "CCCCccc"],
  ["z......", "zx.zz..", ".x.zzz.", ".CzezeX", ".CCzmzx", ".CCCxxc", ".CCCccc", ".CCCccc", ".CCCccc", ".CCCccc"],
];
const ORDER = [1, 2, 0, 3, 1, 2, 0, 1, 3, 0, 2, 1, 0, 2], TALLER = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0];

/** Where they stand: a few pixels apart, wide at dusk, shoulder to shoulder in the dead of night, wide again at first light. */
function crowd(art: Art, y: number, h: number, w: number, dawn: number, dusk: number, now: number, since: number | null) {
  const hour = w / 24, one = (x: number, face: number, up: number, behind: boolean) => {
    const rows = FACES[face], top = y + h - 12 - up - (behind ? 3 : 0), spent = FROM + x / hour < now, z = behind ? 1 : spent ? 2 : 3;
    const cols: Record<string, number> = { z: col(`ash:${z}`), x: col(`ash:${behind ? 0 : 1}`), X: col(`ash:${behind ? 0 : 1}`), e: col("ink:0"), m: col("ink:1"), C: col(behind ? "ink:3" : "dust:0"), c: col("ink:3") };
    const at = (i: number, j: number) => j >= 0 && j < rows.length && i >= 0 && i < 7 && rows[j][i] !== ".";
    for (let j = -1; j < rows.length && top + j < y + h; j++)
      for (let i = -1; i < 8; i++) {
        if (at(i, j)) art.dot(x - 3 + i, top + j, cols[rows[j][i]]);
        else if (at(i - 1, j) || at(i + 1, j) || at(i, j + 1)) art.dot(x - 3 + i, top + j, col("ink:1"));
      }
  };
  const wide = Math.min(1.35, hour / 9.75), front: [number, number, number][] = [], back: [number, number][] = [];
  // the dark runs over both ends of the strip in winter
  for (const [a, b] of since !== null ? [[since, FROM + 24.5]] : [[FROM - 3, dawn - 0.9], [dusk - 0.75, dawn + 24 - 0.9]]) {
    let n = a < FROM ? 5 : 0;
    for (let x = (a - FROM) * hour; FROM + x / hour <= b; n++) {
      const t = FROM + x / hour, in_ = Math.min(t - a, b - t);
      if (x > 2 && x < w - 2) front.push([Math.round(x), ORDER[n % 14], TALLER[n % 14]]);
      if (in_ > 1.6 && x > 0 && x < w - 4) back.push([Math.round(x + 4 * wide), ORDER[(n + 5) % 14] % 3]);
      x += (in_ < 1.45 ? 9.6 : 7.3) * wide;
    }
  }
  for (const [x, face] of back) one(x, face, 0, true);
  for (const [x, face, up] of front) one(x, face, up, false);
}

/** Somebody leading a group, at the hour they're due home, with their head already drawn. */
export interface Tied {
  head: Pixels;
  hour: number;
  tomorrow: boolean;
}
export const across = (hour: number, w: number) => Math.round(((hour < FROM ? hour + 24 : hour) - FROM) * (w / 24));

/** Where each head goes along the line: at its hour, but never on top of another. */
export function spotsFor(due: readonly { hour: number; tomorrow: boolean }[], w: number): number[] {
  const order = due.map((d, i) => ({ i, x: Math.max(7, Math.min(w - 8, d.tomorrow && d.hour >= FROM ? w - 8 : across(d.hour, w))) })).sort((a, b) => a.x - b.x), out: number[] = [];
  let last = -99;
  for (const d of order) out[d.i] = last = Math.max(d.x, last + 11);
  // if that pushed any off the end, push them back
  let end = w - 8;
  for (const d of order.reverse()) out[d.i] = end = Math.min(out[d.i], end + (end === w - 8 ? 0 : -11));
  return out;
}

/** After dark, as ever; or not at all, or from an hour on and never mind the light: there was a day before any of them. */
export type Dead = "nights" | "none" | number;
/** Draw the strip across a picture, `w` wide and `h` tall. `now` = the hour; `days` = how many have gone by, while they are. */
export function dayLine(art: Art, y: number, w: number, h: number, now: number, light: { dawn: number; dusk: number }, due: readonly Tied[], days: number | null, dead: Dead = "nights") {
  const { dawn, dusk } = light, hour = w / 24, sy = y + h - 5, at = now < FROM ? now + 24 : now, dark = (t: number) => t > dusk + 0.2 && t < dawn + 24 - 0.4 || t < dawn - 0.4;
  if (days !== null) {
    // the days are going by: one colour of sky, and a string with a knot in it for every one of them
    art.rect(0, y, w, h, col("sand:4"));
    art.rect(0, y + h - 9, w, 4, col("sand:3"));
    art.rect(0, sy, w, 1, col("gold:2"));
    art.rect(0, sy + 1, w, 1, col("gold:0"));
    const gap = 8, room = Math.floor((w - 24) / gap);
    for (let k = Math.max(0, days - room); k < days; k++) {
      const x = 10 + (k - Math.max(0, days - room)) * gap, week = (k + 1) % 7 === 0;
      art.rect(x - 1, sy - (week ? 3 : 1), 3, week ? 7 : 3, col("gold:0"));
      art.rect(x, sy - (week ? 2 : 0), 1, week ? 5 : 1, col("gold:3"));
    }
    const x = 12 + Math.min(days, room) * gap;
    art.disc(x, sy - 1, 5, col("gold:1"));
    art.disc(x, sy - 1, 4, col("gold:3"));
    art.disc(x, sy - 1, 2, col("gold:4"));
    return;
  }
  for (let x = 0; x < w; x++) {
    const t = FROM + (x + 0.5) / hour, c = skyAt(t, dawn, dusk);
    art.rect(x, y, 1, h, t < at ? darker(c) : c); // the part of the day already spent
  }
  if (dead !== "none") crowd(art, y, h, w, dawn, dusk, at, dead === "nights" ? null : dead);
  for (let x = 0; x < w; x++) {
    const t = FROM + (x + 0.5) / hour;
    art.dot(x, sy, t < at ? col(dark(t) ? "ink:3" : "dust:1") : col(dark(t) ? "gold:2" : "gold:1"));
  }
  for (let k = 1; k < 8; k++) {
    const x = Math.round((k * w) / 8), t = FROM + x / hour;
    art.rect(x - 1, sy - 1, 3, 3, t < at ? col("dust:1") : col(dark(t) ? "gold:1" : "gold:0"));
    art.dot(x, sy, t < at ? col("dust:2") : col("gold:3"));
  }
  const spots = spotsFor(due, w);
  due.forEach((d, i) => art.paste(d.head, spots[i] - 6, sy - 12));
  const x = across(at, w);
  if (!dark(at)) {
    art.disc(x, sy - 1, 5, col("gold:1"));
    art.disc(x, sy - 1, 4, col("gold:3"));
    art.disc(x, sy - 1, 2, col("gold:4"));
  } else {
    art.disc(x, sy - 1, 4, col("gold:0"));
    art.disc(x, sy - 1, 3, col("gold:2"));
    art.disc(x, sy - 1, 1, col("gold:4"));
  }
}
