// A small head for anybody, for the day line, the strings on the map and the faces that follow a leader. The same few
// hand-placed pictures as the first eight had, chosen by how somebody wears their hair and coloured from their looks.
import { blank, type Pixels } from "../art/pixels";
import { col, shift } from "../map/palette";
import { MACHINE_HEADS, machineInk } from "./machines";
import { HAIR, type Look } from "./portrait";

const FACE = ["...........", "...........", "...........", ".KNNNMMMMK.", ".KNNMMMMMK.", ".KNLMMMLLK.", ".LNoMMMoLK.", ".LNMMMMMLK.", ".KNMMLLMLK.", ".KNMLLLMLK.", "..KMMMMLK..", "...KKKKK..."];
const W = 11, H = 12;
export const HEAD = { w: W + 2, h: H + 2 };

/** 1 2 3 their hair, dark to light; S a shaved head */
const STYLE: Record<string, string[]> = {
  short: ["...333.....", "..3333333..", ".333322222.", ".33322222..", ".3.......2.", ".2........."],
  bun: ["...233.....", "..23331....", ".2222222...", ".22222222..", ".2.....2...", "1..........", "1.........1", "1.........1"],
  cropped: ["...........", "...11111...", "..1111111..", ".111111111.", ".1.......1."],
  shaved: ["...........", "...SSSSS...", "..SSSSSSS..", ".SSSSSSSSS."],
  balding: ["...........", "...MMMMM...", "..NMMMMMM..", ".2NMMMMML2.", "22.......22", "2.........2", "1.........1"],
  long: ["...33333...", "..3333333..", ".333333333.", ".33.....33.", "33.......33", "33.......33", "33.......33", "33.......33", "33.......33", "33.......33", "33.......33", "33.......33"],
  curly: ["..2.2.2.2..", ".222222222.", ".232222222.", ".22222222..", ".2.......2.", "2.........2"],
  afro: ["..2222222..", ".233222222.", "22322222221", "22222222221", "22.......21", "22.......21", ".2.......1.", ".2.......1."],
  locs: ["...11111...", "..1212121..", ".121212121.", ".11111111..", "11.......11", "12.......21", "11.......11", "12.......21", "11.......11", "12.......21", "11.......11", "12.......21"],
};
const HOOD = ["...hhhhh...", "..hHHHHhh..", ".hHHHHHhhh.", ".hH11111hh.", "hH1.....1hh", "hH.......hh", "hH.......hh", "hH.......hh", "hH.......hh", "hHh.....hhh", ".hHh...hhh.", "..hhhhhhh.."];
/** a few months old: mostly blanket */
const BABY = [
  "...........", "...hhhhh...", "..hHHHHhh..", ".hHH111hhh.", ".hHNMMMLhh.", ".hHMoMoLhh.", ".hHNMMMLhh.", ".hHHMKMhhh.", "..hHHHhhh..", ".hHHHHHhhh.", "hHHHHHhhhhh", "hHHHHHhhhhh",
];
const BEARD: Record<string, string[]> = {
  beard: ["...........", "...........", "...........", "...........", "...........", "...........", "...........", "...........", ".1.......1.", ".111...111.", "..1111111..", "...11111..."],
  stubble: ["...........", "...........", "...........", "...........", "...........", "...........", "...........", "...........", "...........", ".KLL...LLK.", "..KLLLLLK.."],
  moustache: ["...........", "...........", "...........", "...........", "...........", "...........", "...........", "...........", "...11111..."],
};
/** the white marks some paint on their faces */
const MARKS: Record<string, [number, number][]> = {
  line: [[5, 3], [5, 4]], dots: [[3, 7], [7, 7]], bar: [[3, 4], [4, 4], [5, 4], [6, 4], [7, 4]], cheek: [[2, 7], [2, 8], [8, 7], [8, 8]], "line+dots": [[5, 3], [5, 4], [3, 7], [7, 7]], chin: [[5, 10]], temple: [[2, 4]], browdot: [[5, 4]],
};

/** Somebody's head, with a line one pixel wide round it. */
export function headOf(p: Look, rim: number): Pixels {
  const skin = String(p.pheno.skin), [ramp, i] = HAIR[p.hair] ?? HAIR.brown, hair = `${ramp}:${i}`, cloth = `${p.shirt[0]}:${Math.min(p.shirt[1] + 1, 3)}`;
  const ink: Record<string, number> = {
    K: col(`${skin}:0`), L: col(`${skin}:1`), M: col(`${skin}:2`), N: col(`${skin}:3`), S: col(`${skin}:1`), o: col("ink:0"), "1": col(hair), "2": shift(hair, 1), "3": shift(hair, 2), h: shift(cloth, 0), H: shift(cloth, 1),
  };
  const machine = p.face ? (MACHINE_HEADS[p.face] ?? MACHINE_HEADS["machine:porter"]) : null;
  const pictures = machine ? [machine] : p.stage === "baby" ? [BABY] : [FACE, BEARD[p.beard] ?? [], p.top === "hood" ? HOOD : (STYLE[p.style] ?? STYLE.short)];
  const at = new Uint32Array(W * H), out = blank(HEAD.w, HEAD.h), keys = machine ? machineInk() : ink;
  for (const rows of pictures) rows.forEach((r, j) => [...r].forEach((ch, x) => ch !== "." && (at[j * W + x] = keys[ch])));
  if (!machine && p.stage !== "baby") for (const m of p.mark) for (const [x, y] of MARKS[m] ?? []) at[y * W + x] = col("dust:5");
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && at[y * W + x] !== 0;
  for (let y = -1; y <= H; y++)
    for (let x = -1; x <= W; x++) out.px[(y + 1) * out.w + x + 1] = on(x, y) ? at[y * W + x] : on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) ? rim : 0;
  return out;
}
