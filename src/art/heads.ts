// A small head for everyone, placed by hand, for the day line and for the beads on the map's strings (bible 14.2).
import crew from "../content/people/crew.json";
import { col, shift } from "../map/palette";
import { blank, type Pixels } from "./pixels";

const FACE = ["...........", "...........", "...........", ".KNNNMMMMK.", ".KNNMMMMMK.", ".KNLMMMLLK.", ".LNoMMMoLK.", ".LNMMMMMLK.", ".KNMMLLMLK.", ".KNMLLLMLK.", "..KMMMMLK..", "...KKKKK..."];
const W = 11, H = 12;
interface Hair {
  /** 1 2 3: their hair, dark to light. h H: a hood. S: a shaved head */
  rows: string[];
  colour: string;
  /** the white marks some paint on their faces */
  marks?: [number, number][];
}
const HAIR: Record<string, Hair> = {
  mara: { rows: ["...233.....", "..23331....", ".2222222...", ".22222222..", ".2.....2...", "1..........", "1.........1", "1.........1"], colour: "ink:1", marks: [[5, 3], [5, 4]] },
  tomas: { rows: ["...........", "...11111...", "..1111111..", ".111111111.", ".1.......1.", "...........", "...........", "...........", ".1.......1.", ".111...111.", "..1111111..", "...11111..."], colour: "ink:0" },
  wen: { rows: ["...hhhhh...", "..hHHHHhh..", ".hHHHHHhhh.", ".hH11111hh.", "hH1.....1hh", "hH.......hh", "hH.......hh", "hH.......hh", "hH.......hh", "hHh.....hhh", ".hHh...hhh.", "..hhhhhhh.."], colour: "ink:1", marks: [[3, 7], [7, 7]] },
  idris: { rows: ["...11111...", "..1212121..", ".121212121.", ".11111111..", "11.......11", "12.......21", "11.......11", "12.......21", "11.......11", "12.......21", "11.......11", "12.......21"], colour: "ink:1", marks: [[2, 7], [2, 8], [8, 7], [8, 8]] },
  jo: { rows: ["...333.....", "..3333333..", ".333322222.", ".33322222..", ".3.......2.", ".2........."], colour: "rust:1" },
  bea: { rows: ["...........", "...SSSSS...", "..SSSSSSS..", ".SSSSSSSSS."], colour: "ink:1", marks: [[3, 4], [4, 4], [5, 4], [6, 4], [7, 4]] },
  nell: { rows: ["...33333...", "..3333333..", ".333333333.", ".33.....33.", "33.......33", "33.......33", "33.......33", "33.......33", "33.......33", "33.......33", "33.......33", "33.......33"], colour: "dust:3" },
  kit: { rows: ["..2.2.2.2..", ".222222222.", ".222222222.", ".22222222..", ".2.......2."], colour: "wood:0" },
};
export const HEAD = { w: W + 2, h: H + 2 };

/** Somebody's head, with a line one pixel wide round it. */
export function headPixels(who: string, rim: number): Pixels {
  const { rows, colour, marks } = HAIR[who], skin = (crew as unknown as Record<string, { skin: string }>)[who].skin;
  const ink: Record<string, number> = {
    K: col(`${skin}:0`), L: col(`${skin}:1`), M: col(`${skin}:2`), N: col(`${skin}:3`), S: col(`${skin}:1`), o: col("ink:0"),
    "1": col(colour), "2": shift(colour, 1), "3": shift(colour, 2), h: col("sand:1"), H: col("sand:2"),
  };
  const at = new Uint32Array(W * H), out = blank(HEAD.w, HEAD.h);
  for (const picture of [FACE, rows]) picture.forEach((r, j) => [...r].forEach((ch, i) => ch !== "." && (at[j * W + i] = ink[ch])));
  for (const [x, y] of marks ?? []) at[y * W + x] = col("dust:5");
  const on = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H && at[j * W + i] !== 0;
  for (let j = -1; j <= H; j++)
    for (let i = -1; i <= W; i++) out.px[(j + 1) * out.w + i + 1] = on(i, j) ? at[j * W + i] : on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1) ? rim : 0;
  return out;
}

// ---- the dead from far above: a bald head with hollow eyes, three of them placed by hand
const DEAD = [[".zzz.", "zzzzx", "zezex", "zzzxx", ".zmx."], [".zzz.", "zzzzx", "ezezx", "zzzxx", ".mxx."], ["..zz.", ".zzzx", "zzeze", "zzzzx", ".xmx."]];

/** One of the dead as a small head with a dark line round it, seven pixels square; two more with a red edge outside
 *  that when it has noticed you. */
export function deadHeadPixels(which: number, after = false): Pixels {
  const rows = DEAD[which % DEAD.length], pad = after ? 2 : 1, size = 5 + 2 * pad, out = blank(size, size), ink: Record<string, number> = { z: col("ash:3"), x: col("ash:2"), e: col("ink:0"), m: col("red:0") };
  const on = (i: number, j: number) => j >= 0 && j < 5 && i >= 0 && i < 5 && rows[j][i] !== ".";
  const beside = (is: (i: number, j: number) => boolean, i: number, j: number) => is(i - 1, j) || is(i + 1, j) || is(i, j - 1) || is(i, j + 1);
  const line = (i: number, j: number) => !on(i, j) && beside(on, i, j);
  for (let j = -pad; j < 5 + pad; j++) for (let i = -pad; i < 5 + pad; i++) out.px[(j + pad) * size + i + pad] = on(i, j) ? ink[rows[j][i]] : line(i, j) ? col("ink:1") : after && beside(line, i, j) ? col("red:3") : 0;
  return out;
}
