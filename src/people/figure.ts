// Anybody as they stand on the map, facing right: sketches to be drawn properly later (docs/TODO.md), but to the agreed
// rules (bible 7.7). Your people stand straight, wear colour and a gold scarf; other camps' people go bare-headed; the
// dead (src/art/figures.ts) are bent, bald and grey-green. Machines are never made in anybody's shape.
import { blank, mirror, type Pixels } from "../art/pixels";
import { col, shift } from "../map/palette";
import { HAIR, type Look } from "./portrait";

export interface Figure extends Pixels {
  fx: number;
  fy: number;
}
/** What the map needs to draw somebody: far less than their whole face. */
export interface Dress {
  shape: string;
  cloth: string;
  hair: string;
  skin: string;
}
export const dressOf = (p: Look): Dress => {
  const skin = String(p.pheno.skin), [ramp, i] = HAIR[p.hair] ?? HAIR.brown;
  return { shape: p.top === "hood" && p.shape !== "machine" && p.shape !== "child" ? "hood" : p.face ?? p.shape, cloth: `${p.shirt[0]}:${Math.min(p.shirt[1] + 2, 3)}`, hair: p.style === "shaved" || p.style === "balding" ? `${skin}:1` : `${ramp}:${ramp === "dust" ? i + 1 : i}`, skin };
};

// h hair, f F skin, C c d clothes light to dark, l L legs, b feet, p P pack
const PLAIN = ["..hhh..", ".hhffh.", "..fFf..", ".CCCcc.", "CCCCccc", "CCCCccc", "fCCCccF", ".lllLL.", ".ll.LL.", ".ll.LL.", ".bb.bb."];
const HOOD = ["..CCC..", ".CCffc.", ".CfFfc.", "CCCCccc", "CCCCccc", "CCCCccc", "fCCCccF", ".lllLL.", ".ll.LL.", ".ll.LL.", ".bb.bb."];
const PACK = ["..hhh..", ".hhffh.", "..fFf..", "pCCCcc.", "pCCCccc", "PCCCccc", "PCCCccF", ".lllLL.", ".ll.LL.", ".ll.LL.", ".bb.bb."];
const PLAIN_LOW = [".......", ".......", ".......", "...hhh.", "..hhffh", "...fFf.", ".CCCcc.", "CCCCccF", "fCCccc.", ".llLLL.", ".bb.bb."];
const HOOD_LOW = [".......", ".......", ".......", "...CCC.", "..CCffc", "..CfFfc", ".CCCcc.", "CCCCccF", "fCCccc.", ".llLLL.", ".bb.bb."];
const PACK_LOW = [".......", ".......", ".......", "...hhh.", "..hhffh", "p..fFf.", "pCCCcc.", "PCCCccF", "PCCccc.", ".llLLL.", ".bb.bb."];
const CHILD = [".......", ".......", ".......", "..hhh..", ".hhffh.", "..fFf..", ".CCCcc.", ".CCCcc.", ".fllLF.", "..l.L..", "..b.b.."];
const SHAPES: Record<string, { up: string[]; low: string[] }> = { plain: { up: PLAIN, low: PLAIN_LOW }, hood: { up: HOOD, low: HOOD_LOW }, pack: { up: PACK, low: PACK_LOW }, child: { up: CHILD, low: CHILD } };
/** mid-stride: the last two rows, standing and creeping */
const STRIDE = ["ll...LL", "bb...bb"], STRIDE_LOW = ["ll..LLL", "bb...bb"], STRIDE_CHILD = [".ll.LL.", ".b...b."];

/** machines: D d the case, k glass, C light, w l what it carries, s stalk or legs */
const MACHINE: Record<string, [string[], string[]]> = {
  "machine:keeper": [["...ss.......", "....ss......", "..DDDDDDD...", ".DkkkkkkDd..", ".DkCCCCkDd..", ".DDDDDDDdd..", "..ddddddd...", "...sssss....", "..kk...kk..."], ["...ss.......", "....ss......", "..DDDDDDD...", ".DkkkkkkDd..", ".DkCCCCkDd..", ".DDDDDDDdd..", "..ddddddd...", "...sssss....", "...kk.kk...."]],
  "machine:porter": [["..wwwlll....", "..wwwlll....", ".DDDDDDDDkk.", "DDDDDDDDDkC.", "dDDDDDDDdkk.", ".dddddddd...", ".ss.s..s.ss.", ".s..s..s..s.", ".k..k..k..k."], ["..wwwlll....", "..wwwlll....", ".DDDDDDDDkk.", "DDDDDDDDDkC.", "dDDDDDDDdkk.", ".dddddddd...", ".s.ss..ss.s.", "s...s.s...s.", "k...k.k...k."]],
  "machine:lantern": [["...DDD......", "..DkkkD.....", "..DkCkDd....", "..DkkkDd....", "...DDDd.....", "....ss......", "....ss......", ".....ss.....", ".....ss.....", "....s.ss....", "...ss..ss..."], ["...DDD......", "..DkkkD.....", "..DkCkDd....", "..DkkkDd....", "...DDDd.....", "....ss......", "....ss......", ".....ss.....", ".....ss.....", ".....sss....", "....ss.ss..."]],
};

const N4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
/** Rows of letters to pixels, with a dark outline round them. */
function figure(rows: string[], keys: Record<string, number>): Pixels {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length, p = blank(w + 4, h + 4);
  const at = (i: number, j: number) => (j >= 0 && j < h && i >= 0 && i < rows[j].length && rows[j][i] !== "." ? keys[rows[j][i]] : 0);
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) p.px[(j + 2) * p.w + i + 2] = at(i, j) || (N4.some(([a, b]) => at(i + a, j + b)) ? col("ink:1") : 0);
  return p;
}

/** Somebody on the map. `low` = creeping; `stride` = mid-step; `yours` = with the gold scarf, or whoever's it's in the colours of. */
export function figureOf(me: Dress, low: boolean, stride: boolean, left: boolean, yours: boolean | [number, number]): Figure {
  const machine = me.shape.startsWith("machine") ? (MACHINE[me.shape] ?? MACHINE["machine:porter"]) : null;
  if (machine) {
    const p = figure(machine[stride ? 1 : 0], { D: col("dust:4"), d: col("dust:2"), k: col("ink:1"), C: col("cyan:3"), w: col("wood:3"), l: col("sand:2"), s: col("dust:1") });
    return { ...(left ? mirror(p) : p), fx: 7, fy: p.h - 2 };
  }
  const shape = SHAPES[me.shape] ?? SHAPES.plain;
  let rows = shape[low ? "low" : "up"];
  if (stride) rows = [...rows.slice(0, -2), ...(shape === SHAPES.child ? STRIDE_CHILD : low ? STRIDE_LOW : STRIDE)];
  if (yours) {
    // a gold scarf over the head, seen best from above
    const top = rows.findIndex((r) => /[^.]/.test(r));
    rows = rows.map((r, j) => (j === top ? r.replace(/[hC]/g, "g") : j === top + 1 ? r.replace(/[hC]/, "G") : r));
  }
  const p = figure(rows, {
    h: col(me.hair), f: col(`${me.skin}:2`), F: col(`${me.skin}:1`), C: col(me.cloth), c: shift(me.cloth, -1), d: shift(me.cloth, -2), l: col("dust:1"), L: col("dust:0"), b: col("ink:1"), p: col("wood:2"), P: col("wood:1"),
    g: Array.isArray(yours) ? yours[0] : col("gold:3"), G: Array.isArray(yours) ? yours[1] : col("gold:2"),
  });
  return { ...(left ? mirror(p) : p), fx: 5, fy: p.h - 2 };
}
