// Everyone out on the street, as they stand on the map: sketches to be drawn properly later (docs/TODO.md, "Come back
// and do the art properly"), but the rules they're drawn to are agreed (bible 7.7). Your people stand straight, wear
// colour and a gold scarf. The dead are bent, bare-headed and in colourless rags, and grey-green belongs to them
// alone. A red edge, outside the figure's own dark outline, means that one has noticed you.
import crew from "../content/people/crew.json";
import { col, shift } from "../map/palette";
import { blank, mirror, type Pixels } from "./pixels";

/** Which pixel of the picture is at their feet. */
export interface Figure extends Pixels {
  fx: number;
  fy: number;
}

// ---- your people, facing right. h hair, f F skin, C c d clothes light to dark, l L legs, b feet, p P pack
const PLAIN = ["..hhh..", ".hhffh.", "..fFf..", ".CCCcc.", "CCCCccc", "CCCCccc", "fCCCccF", ".lllLL.", ".ll.LL.", ".ll.LL.", ".bb.bb."];
const HOOD = ["..CCC..", ".CCffc.", ".CfFfc.", "CCCCccc", "CCCCccc", "CCCCccc", "fCCCccF", ".lllLL.", ".ll.LL.", ".ll.LL.", ".bb.bb."];
const PACK = ["..hhh..", ".hhffh.", "..fFf..", "pCCCcc.", "pCCCccc", "PCCCccc", "PCCCccF", ".lllLL.", ".ll.LL.", ".ll.LL.", ".bb.bb."];
const PLAIN_LOW = [".......", ".......", ".......", "...hhh.", "..hhffh", "...fFf.", ".CCCcc.", "CCCCccF", "fCCccc.", ".llLLL.", ".bb.bb."];
const HOOD_LOW = [".......", ".......", ".......", "...CCC.", "..CCffc", "..CfFfc", ".CCCcc.", "CCCCccF", "fCCccc.", ".llLLL.", ".bb.bb."];
const PACK_LOW = [".......", ".......", ".......", "...hhh.", "..hhffh", "p..fFf.", "pCCCcc.", "PCCCccF", "PCCccc.", ".llLLL.", ".bb.bb."];
const SHAPES: Record<string, { up: string[]; low: string[] }> = { plain: { up: PLAIN, low: PLAIN_LOW }, hood: { up: HOOD, low: HOOD_LOW }, pack: { up: PACK, low: PACK_LOW } };
/** mid-stride: the last two rows, standing and creeping */
const STRIDE = ["ll...LL", "bb...bb"], STRIDE_LOW = ["ll..LLL", "bb...bb"];

// ---- the dead. z Z x skin light to dark, e eye, m mouth, C c d rags, l L legs, b feet. Second pictures: mid-step
const LURCH = ["......zzz...", ".....zzzzx..", ".....zezex..", "...CCxzmzx..", "..CCCdxx....", ".CCCdczzzzzZ", ".CdCCcc...z.", ".zCCdcc.....", ".z.CCdc.....", ".x.zl.lz....", "...l...zL...", "..bb....bb.."];
const DRAG = ["............", "..zzz.......", ".zzzzx......", ".ezezx......", ".zmzxCCc....", "..xxCCdcc...", "..zCCdCccc..", "..zCdCCc.z..", ".zZ.CCdc.z..", "....zl.l.zZ.", "....l...lL..", "...bb....LLb"];
const SHAMBLE = ["............", "...zzz......", "..zzzzx.....", "..zezex.....", "..xzmzxCc...", "..CxxCCcc...", ".zCCdCCccz..", ".zCdCCdccz..", ".zZCCCdc.z..", ".x..lz.l.zZ.", "....l..L..x.", "...bb..bb..."];
const HUNT = [".......zzz..", "......zzzzx.", "......zezex.", "....CCxzmmx.", "...CCCdxzzzZ", "..CCCdcc....", "..CdCCczzzzZ", "...CCdccc...", "..llzlLLL...", ".lllz..zLLL.", "lll......LLL", "bb........bb"];
/** folded over at the waist, head and arms hanging: the back of a coat, and a bald crown below it */
const BOWED = ["............", "............", "....CCc.....", "...CCCcc....", "..CCdccxzz..", "..CCCc.zzzx.", "..CdCc.zzzx.", "..CCcc.xzx..", "...ll.z..z..", "...lL.z..z..", "...lL.Z.....", "...bbb......"];
/** one that used to lift for a living: twice as broad, and the arms aren't arms. Drawn back, and coming down */
const BIG_UP = ["...........sSs....", "....zzz...sSSs....", "...zzzzx..sSs.....", "...zezex.sSs......", "..CCxzmxCsS.......", ".CCCCCCCCks.......", "CCCdCCCCcc........", "sCCdCCCCcc........", "SsCCCCCccc........", "Ss.CdCCccd........", "sS.CCCCccd........", ".s.CCCcccd........", "...lll.LLL........", "...lll..LLL.......", "...lll...LL.......", "..bbbb..bbbb......"];
const BIG_DOWN = ["..................", "....zzz...........", "...zzzzx..........", "...zezex..........", "..CCxzmxC.........", ".CCCCCCCCks.......", "CCCdCCCCcsSs......", "sCCdCCCCc.sSSsss..", "SsCCCCCccc..sSSSS.", "Ss.CdCCccd....sS..", "sS.CCCCccd........", ".s.CCCcccd........", "...lll.LLL........", "..lll...LLL.......", "..lll....LL.......", ".bbbb...bbbb......"];
/** the same one going somewhere, or nowhere: the arms hang to its knees and swing */
const BIG_WALKS = ["....zzz...........", "...zzzzx..........", "...zezex..........", "..CCxzmxC.........", ".CCCCCCCCk........", "CCCdCCCCcss.......", "sCCdCCCCcsSs......", "SsCCCCCcc.sSs.....", "Ss.CdCCcd..sSs....", "sS.CCCCcd..sSSs...", ".s.CCCccd...sss...", "...lll.LLL........", "...lll..LLL.......", "...lll...LL.......", "..bbbb..bbbb......"];
const BIG_WALKS_ON = ["....zzz...........", "...zzzzx..........", "...zezex..........", "..CCxzmxC.........", ".CCCCCCCCk........", "sCCdCCCCcs........", "SsCdCCCCcsS.......", "sSCCCCCcc.sS......", ".SsCdCCcd.Ss......", ".sSsCCCcd.sSs.....", "..ssCCccd.sSs.....", "....lllLLL.s......", "....lllLL.........", "...lll.LLL........", "..bbbb.bbbb......."];
/** one that isn't coming: bolt upright, arms down, head over on one side */
const LISTENING = [".....zzz..", "....zzzzz.", "....zzzez.", "....zezzx.", "....xxx...", "...CCCc...", "..CCCCcc..", "..zCCCcz..", "..zCdCcz..", "..zCdCcz..", "..xCCCcx..", "...CCCc...", "...ll.L...", "...ll.L...", "...bb.bb.."];
const step = (rows: string[], legs: string[]) => [...rows.slice(0, rows.length - legs.length), ...legs];
// the ones out in the sun (bible 7.3). r R burnt skin, v V what's coming off it, o O a cooler running red hot, k K the
// fins of one that works, p P plate
/** cooking: its face turned up to it, its arms forgotten */
const COOKING = ["............", "............", "............", ".....rRz....", "....rRzez...", "....xzzzm...", ".....xzz....", "...rCCxCc...", "..rRCdCCcr..", "..z.CCdCcz..", "..z.CdCCcz..", "..x.CCCdcx..", "....ll.L....", "....ll.L....", "...bb..bb..."];
/** not bothered: straight-backed, off somewhere, and a row of fins down its spine */
const FINNED = [".....zzz....", "....zzzzz...", "....zzeze...", "....xzzzm...", "...k.xxx....", "..Kk.CCCc...", "...kCCCCcc..", "..KkCdCCcz..", "...kCCCdcz..", "..KzCCCCc.z.", "...zCdCCc...", "....ll.L....", "...ll...L...", "...bb...bb.."];
/** the cooler's been got at. It can't stand still, and it glows where its back ought to be */
const SMOKING = ["............", "............", ".......zzz..", "......zzzzx.", "...o..zezex.", "..oOo.xzmzx.", "...OoCCxx...", "...oCOCdc...", "..zCCdCCcz..", "..zCdCCdc.z.", "..Z.CCCdc.z.", ".x...lz.l...", "....l...L...", "...bb...bb.."];
/** army: shoulders like a door, plate over the lot, and one long eye */
const PLATED = ["....PPPP.....", "...PPPPPp....", "...PPkkkK....", "....zzmz.....", "..PPPxxPPPp..", ".PPPpCCcPPPp.", ".Pp.CCCCc.Pp.", ".Pp.CCdCc.Pp.", ".zz.PPPPp.zz.", ".z..CCdCc..z.", "....PPcPp....", "....PP.Pp....", "....PP.Pp....", "...bbb.bbb..."];
const PLATED_AFTER = [".......PPPP.", "......PPPPPp", "......PPkkkK", "....PPPzmmz.", "...PPPpPzzzZ", "..PPCdCc....", "..PpCCczzzzZ", "...CCdccc...", "..PPlPppp...", ".PPP.p..PPp.", "PPp......PPp", "bb........bb"];
const BURNING = ["............", "...v...zzz..", ".v....zzzzx.", "..o...zezex.", ".ooOCCxzmmx.", "o.OOoCdxzzzZ", "..oOCdcc....", "..CoCCczzzzZ", "...CCdccc...", "..llzlLLL...", ".lllz..zLLL.", "lll......LLL", "bb........bb"];
/** in the order of WALKS in src/street/opening.ts, then the one that's after you, then one asleep; which way each picture faces */
const DEAD: { rows: [string[], string[]]; left: boolean }[] = [
  { rows: [SHAMBLE, step(SHAMBLE, [".x..lzl..zZ.", ".....lL...x.", "....bb.bb..."])], left: true },
  { rows: [DRAG, step(DRAG, ["....zl.l.zZ.", "....l..lL...", "...bb...LLb."])], left: true },
  { rows: [LURCH, step(LURCH, [".x..zllz....", "....l.zL....", "...bb..bb..."])], left: false },
  { rows: [HUNT, step(HUNT, ["..zzlLLL....", "...lz.LLL...", "...ll..LL...", "...bb...bb.."])], left: false },
  { rows: [BOWED, BOWED], left: false },
  { rows: [BIG_UP, BIG_DOWN], left: false },
  { rows: [LISTENING, LISTENING], left: false },
  { rows: [BIG_WALKS, BIG_WALKS_ON], left: false },
  { rows: [COOKING, step(COOKING, [".....llL....", ".....l.L....", "....bb.bb..."])], left: false },
  { rows: [FINNED, step(FINNED, [".....lLl....", ".....lL.....", "....bbbb...."])], left: false },
  { rows: [SMOKING, step(SMOKING, [".x..lz..l...", ".....l.L....", "....bb.bb..."])], left: false },
  { rows: [PLATED, step(PLATED, ["....PPPp.....", ".....PPp.....", "....bbbbb...."])], left: false },
  { rows: [PLATED_AFTER, step(PLATED_AFTER, ["..PPlPpp....", "...PP.PPp...", "...PP..PP...", "...bb...bb.."])], left: false },
  { rows: [BURNING, step(BURNING, ["..zzlLLL....", "...lz.LLL...", "...ll..LL...", "...bb...bb.."])], left: false },
];
export const HUNTING = 3, ASLEEP = 4, BIG = 5, STILL = 6, BIG_WALK = 7, SUNNED = 8, WALKER = 9, BURNER = 10, HUNTER = 11, HUNTER_AFTER = 12, BURNING_UP = 13;
/** What comes off them in the heat, in four places it might have got to by now: it's drawn over the top, with no edge. */
const STEAM: [number, number][][] = [[[0, -1], [1, -3]], [[1, -2], [0, -4]], [[1, -1], [0, -3]], [[0, -2], [1, -4]]];
/** killed, and lying where they fell: on their backs, and on their sides; or dropped in the heat, face down */
const FALLEN: Record<string, string[]> = {
  face: [".......rr...", "...CCCrRRz..", "llCCdCrRzzx.", "bLlCCCCcxx..", "..bL..z..zz."],
  burnt: [".......zz...", "bl..CoCzzz..", "bLlCOooCxxx.", "..LlCOccxx..", "...zz..z...."],
  back: ["..zz........", ".zzzzCCCc...", ".xezzCdCcclL", "..xxCCCcclLb", ".zz..z......"],
  side: [".......zz...", "bl..CCCzzz..", "bLlCCdCzezx.", "..LlCCccxx..", "...zz..z...."],
};
const RAGS = [["dust:1", "dust:0"], ["dust:0", "ink:3"], ["sand:0", "dust:0"], ["ink:3", "ink:2"], ["dust:1", "ink:3"]];
/** the quick ones have run out of everything they had on */
const BARE = ["ash:2", "ash:1"];
/** what's left of their hair: none on some */
const HAIR = [null, "ink:2", null, "dust:1", "wood:0"];

const N4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** Rows of letters to pixels, with a dark outline round them, and a second one in another colour outside that. */
function figure(rows: string[], keys: Record<string, number>, rim = 0): Pixels {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length, p = blank(w + 4, h + 4);
  const at = (i: number, j: number) => (j >= 0 && j < h && i >= 0 && i < rows[j].length && rows[j][i] !== "." ? keys[rows[j][i]] : 0);
  const edge = (i: number, j: number) => !at(i, j) && N4.some(([a, b]) => at(i + a, j + b));
  for (let j = -2; j < h + 2; j++)
    for (let i = -2; i < w + 2; i++) {
      const c = at(i, j);
      p.px[(j + 2) * p.w + i + 2] = c || (edge(i, j) ? col("ink:1") : rim && N4.some(([a, b]) => edge(i + a, j + b)) ? rim : 0);
    }
  return p;
}

const HEAT = { r: col("rust:1"), R: col("rust:2"), o: col("rust:4"), O: col("rust:3"), K: col("cyan:1"), v: col("dust:3"), P: col("ink:3"), p: col("ink:2") };
/** A little of it coming off them, above column `x`, `n` steps on. */
function smoke(p: Pixels, n: number, x: number) {
  const top = Array.from({ length: p.h }, (_, y) => p.px[y * p.w + x + 2] || p.px[y * p.w + x + 1]).findIndex(Boolean);
  for (const [i, j] of STEAM[n % STEAM.length]) {
    const at = (top + j) * p.w + x + 2 + i;
    if (top + j >= 0 && !p.px[at]) p.px[at] = col(j < -2 ? "dust:3" : "dust:4");
  }
}

interface Looks { shape: string; wears: [string, number]; hair: [string, number]; skin: string }

/** One of your people. `low` = creeping; `stride` = mid-step. */
export function personFigure(who: string, low: boolean, stride: boolean, left: boolean): Figure {
  const me = (crew as unknown as Record<string, Looks>)[who], cloth = me.wears.join(":");
  let rows = SHAPES[me.shape][low ? "low" : "up"];
  if (stride) rows = step(rows, low ? STRIDE_LOW : STRIDE);
  // yours: a gold scarf over the head, seen best from above
  const top = rows.findIndex((r) => /[^.]/.test(r));
  rows = rows.map((r, j) => (j === top ? r.replace(/[hC]/g, "g") : j === top + 1 ? r.replace(/[hC]/, "G") : r));
  const p = figure(rows, {
    h: col(me.hair.join(":")), f: col(`${me.skin}:2`), F: col(`${me.skin}:1`), C: col(cloth), c: shift(cloth, -1), d: shift(cloth, -2),
    l: col("dust:1"), L: col("dust:0"), b: col("ink:1"), p: col("wood:2"), P: col("wood:1"), g: col("gold:3"), G: col("gold:2"),
  });
  return { ...(left ? mirror(p) : p), fx: 5, fy: p.h - 2 };
}

/** One of the dead. `walks` = which way it walks (HUNTING when it's after you; ASLEEP on its feet). `after`: the red edge.
 *  `bare`: one of the quick ones. */
export function deadFigure(walks: number, stride: boolean, rags: number, hair: number, left: boolean, after = walks === HUNTING || walks === BIG, bare = false, steam = -1): Figure {
  const pose = DEAD[walks], r = bare ? BARE : RAGS[rags % RAGS.length], h = walks >= ASLEEP || bare ? null : HAIR[hair % HAIR.length];
  let rows = pose.rows[stride ? 1 : 0];
  if (steam >= 0 && walks !== SUNNED) rows = ["............", "............", ...rows];
  if (h) {
    // the crown, and a strand down the back of the head
    const k = rows.findIndex((q) => q.includes("zz")), back = pose.left ? rows[k + 1].lastIndexOf("z") : rows[k + 1].indexOf("z");
    const put = (q: string, i: number) => (q[i] !== "." ? q.slice(0, i) + "h" + q.slice(i + 1) : q);
    rows = rows.map((q, j) => (j === k ? q.replace(/z/g, "h") : j === k + 1 || j === k + 2 ? put(q, back) : q));
  }
  const p = figure(rows, {
    z: col("ash:3"), Z: col("ash:2"), x: col("ash:1"), d: col("ash:2"), e: col("ink:0"), m: col("red:0"), C: col(r[0]), c: col(r[1]),
    l: col("dust:0"), L: col("ink:3"), b: col("ash:1"), h: h ? col(h) : 0, s: col("dust:4"), S: col("dust:2"), k: col("cyan:2"), ...HEAT,
  }, after ? col("red:3") : 0);
  if (steam >= 0) smoke(p, steam, walks === BURNER || walks === BURNING_UP ? 5 : 8);
  return { ...(left !== pose.left ? mirror(p) : p), fx: walks === BIG || walks === BIG_WALK ? (left ? p.w - 9 : 8) : 7, fy: p.h - 3 };
}

/** One of the dead that won't get up again. */
export function fallenFigure(how: string, rags: number, left: boolean, steam = -1): Figure {
  const r = RAGS[rags % RAGS.length], p = figure([...(steam >= 0 ? ["............", "............", "............"] : []), ...FALLEN[how]], { z: col("ash:2"), Z: col("ash:1"), x: col("ash:1"), d: col("ash:1"), e: col("ink:0"), C: col(r[0]), c: col(r[1]), l: col("dust:0"), L: col("ink:3"), b: col("ash:1"), ...HEAT });
  if (steam >= 0) smoke(p, steam, how === "burnt" ? 6 : 8);
  return { ...(left ? mirror(p) : p), fx: 7, fy: p.h - 3 };
}
