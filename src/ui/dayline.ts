// The day line (bible 14.2): a strip of sky from first light round to first light again, its colours the light of each
// hour, with the sun riding along a gold string knotted into the eight parts of the day. The dead stand in the dark
// part: a few at dusk, shoulder to shoulder by midnight, a few left at first light (7.7).
import { col, darker } from "../map/palette";
import { headPixels } from "../art/heads";
import type { Art } from "../art/pixels";

export const DAWN = 5; // the hour the strip starts and ends
const DUSK = 18.3;
const SKY: [number, string][] = [[5, "dust:0"], [5.6, "dust:1"], [6.2, "brick:3"], [6.9, "rust:4"], [7.6, "sand:3"], [9, "sand:4"], [11, "dust:5"], [14, "sand:4"], [16, "sand:3"], [17, "rust:4"], [17.7, "brick:3"], [18.3, "brick:1"], [19, "ink:3"], [20.2, "ink:2"], [27.6, "ink:3"], [28.4, "dust:0"]];
const skyAt = (hour: number) => col(SKY.reduce((had, [from, c]) => (hour >= from ? c : had), SKY[0][1]));

// four of the dead, waist up
const FACES = [
  ["..zz...", ".zzzz..", ".ezezx.", ".zzmx..", "..xxCc.", ".CCCcc.", "CCCCccc", "CCCCccc", "CCCCccc", "CCCCccc"],
  ["...zz..", "..zzzx.", ".zezex.", "..zmzx.", ".CCxx..", "CCCCcc.", "CCCCccc", "CCCCccc", "CCCCccc", "CCCCccc"],
  [".......", ".zzz...", "zzzzx..", "ezezx..", "zzmxCc.", ".xCCccc", "CCCCccc", "CCCCccc", "CCCCccc", "CCCCccc"],
  ["z......", "zx.zz..", ".x.zzz.", ".CzezeX", ".CCzmzx", ".CCCxxc", ".CCCccc", ".CCCccc", ".CCCccc", ".CCCccc"],
];
const ORDER = [1, 2, 0, 3, 1, 2, 0, 1, 3, 0, 2, 1, 0, 2], TALLER = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0];

/** Where they stand: a few pixels apart, wide at dusk, shoulder to shoulder in the dead of night, wide again at first light. */
function crowd(art: Art, x0: number, y: number, h: number, hour: number, now: number) {
  const one = (t: number, face: number, up: number, behind: boolean) => {
    const x = x0 + Math.round((t - DAWN) * hour) - 3, rows = FACES[face], top = y + h - 12 - up - (behind ? 3 : 0), spent = t < now;
    const z = behind ? 1 : spent ? 2 : 3;
    const cols: Record<string, number> = { z: col(`ash:${z}`), x: col(`ash:${behind ? 0 : 1}`), X: col(`ash:${behind ? 0 : 1}`), e: col("ink:0"), m: col("ink:1"), C: col(behind ? "ink:3" : "dust:0"), c: col("ink:3") };
    const at = (i: number, j: number) => j >= 0 && j < rows.length && i >= 0 && i < 7 && rows[j][i] !== ".";
    for (let j = -1; j < rows.length && top + j < y + h; j++)
      for (let i = -1; i < 8; i++) {
        if (at(i, j)) art.dot(x + i, top + j, cols[rows[j][i]]);
        else if (at(i - 1, j) || at(i + 1, j) || at(i, j + 1)) art.dot(x + i, top + j, col("ink:1"));
      }
  };
  const front: [number, number, number][] = [], back: [number, number][] = [];
  for (let x = (17.55 - DAWN) * hour, n = 0; DAWN + x / hour <= 28.1; n++) {
    const t = DAWN + x / hour, wide = hour / 9.75; // as wide apart on a wide screen as on a phone
    front.push([t, ORDER[n % 14], TALLER[n % 14]]);
    if (t > 19.2 && t < 26.6) back.push([DAWN + (x + 4 * wide) / hour, ORDER[(n + 5) % 14] % 3]);
    x += (t < 19 ? 9.6 : t < 26.2 ? 7.3 : 9.4) * Math.min(wide, 1.35);
  }
  for (const [t, face] of back) one(t, face, 0, true);
  for (const [t, face, up] of front) one(t, face, up, false);
}

/** Somebody leading a group, at the hour they're due home. */
export interface Due {
  who: string;
  hour: number;
}

/** Draw the strip across a picture, `w` wide and `h` tall. `now` = the hour. */
export function dayLine(art: Art, x0: number, y: number, w: number, h: number, now: number, due: readonly Due[] = []) {
  const hour = w / 24, sy = y + h - 5;
  for (let x = 0; x < w; x++) {
    const t = DAWN + (x + 0.5) / hour, c = skyAt(t);
    art.rect(x0 + x, y, 1, h, t < now ? darker(c) : c); // the part of the day already spent
  }
  crowd(art, x0, y, h, hour, now);
  for (let x = 0; x < w; x++) {
    const t = DAWN + (x + 0.5) / hour, spent = t < now;
    art.dot(x0 + x, sy, spent ? (t < DUSK ? col("dust:1") : col("ink:3")) : t < DUSK ? col("gold:1") : col("gold:2"));
  }
  for (let k = 1; k < 8; k++) {
    const x = x0 + Math.round((k * w) / 8), t = DAWN + (x - x0) / hour;
    art.rect(x - 1, sy - 1, 3, 3, t < now ? col("dust:1") : t < DUSK ? col("gold:0") : col("gold:1"));
    art.dot(x, sy, t < now ? col("dust:2") : col("gold:3"));
  }
  // whoever is out, tied on where they should be home: rimmed in gold, or in red once they're late
  for (const { who, hour: at } of due) art.paste(headPixels(who, col(at < now ? "red:3" : "gold:2")), Math.min(x0 + w - 14, x0 + Math.round((at - DAWN) * hour) - 6), sy - 12);
  const x = x0 + Math.round((now - DAWN) * hour);
  if (now < DUSK) {
    art.disc(x, sy - 1, 5, col("gold:1"));
    art.disc(x, sy - 1, 4, col("gold:3"));
    art.disc(x, sy - 1, 2, col("gold:4"));
  } else {
    art.disc(x, sy - 1, 4, col("gold:0"));
    art.disc(x, sy - 1, 3, col("gold:2"));
    art.disc(x, sy - 1, 1, col("gold:4"));
  }
}
