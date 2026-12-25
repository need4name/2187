// People and the dead as they stand indoors, twice the size they are on the map and to the same rules (bible 7.7): yours
// stand straight, wear colour and a gold scarf; the dead are bent, bald and grey-green; a red edge means it's after
// somebody. What each of them is doing is all in how they stand. Sketches, to be drawn properly later (docs/TODO.md).
import { blank, mirror, type Pixels } from "../art/pixels";
import { col, shift } from "../map/palette";
import type { Dress, Figure } from "../people/figure";

// ---- people, facing right. h H hair, f F skin, e eyes, g G scarf, C c d clothes, l L legs, b boots, w W what's in their hand
const HEAD = ["....hhhhh....", "...hhhhhhH...", "...hhfffffh..", "...hffefef...", "...hffffff...", "....FffffF..."];
const HOODED = ["....CCCCC....", "...CCCCCCc...", "...CCfffffc..", "...CfFeFef...", "...CffffFc...", "....CfffFc..."];
const BODY = ["....ggggGG...", "...CggggGcc..", "..CCCCCccccd.", "..CCCCCccccd.", "..CCdCCccdcd.", "..CCdCCccdcd.", "..CCdCCccdcd.", "..ff.CCcc.FF."];
const LEGS = ["....lllLLL...", "....lll.LLL..", "....ll...LL..", "....ll...LL..", "...bbb..bbb.."];
const STEP_A = ["...lllLLLL...", "..lll...LLL..", ".lll.....LL..", ".bb......LLb.", ".bb.......bb."], STEP_B = ["....lllLL....", "....lllLL....", ".....llLL....", ".....llLL....", ".....bbbb...."];
const LOW_HEAD = [".............", ".............", ".............", ".............", ".............", "......hhhhh..", ".....hhhhhhH.", ".....hhffffff", ".....hffefeff", ".....hFffffF."];
const LOW_HOODED = [".............", ".............", ".............", ".............", ".............", "......CCCCC..", ".....CCCCCCc.", ".....CCfffffc", ".....CfFeFefc", ".....CCffffc."];
const LOW_BODY = ["...ggggGGF...", "..CCCCggcc...", ".CCCCCcccccFF", ".CCdCCccddFF.", ".CdCCCccc...."], LOW_REACH = ["...ggggGGF..F", "..CCCCggcccFF", ".CCCCCccccc..", ".CCdCCccdd...", ".CdCCCccc...."];
const LOW_LEGS = ["..lllllLLL...", "..lll.LLLL...", "..ll...LL....", "..bbb..bbb..."], LOW_STEP = ["..lllllLLL...", "...llLLLLL...", "...ll..LLL...", "...bbb..bbb.."];
const RAISED = ["....ggggGGFFw", "...CggggcccFw", "..CCCCCcccc..", "..CCCCCccc...", "..CCdCCcc....", "..CCdCCcc....", ".ff.dCCcc....", ".f...CCcc...."], OVER = ["............w", "............w", "............w", "...........ww", "...........w.", "...........W."];
const SWUNG = ["....ggggGG.......", "...CggggGccc.....", "..CCCCCcccccFF...", "..CCCCCccc..FFWww", "..CCdCCcc......ww", "..CCdCCcc........", "..CCdCCcc........", "..ff.CCcc........"];
const AIMED = ["....ggggGG.......", "...CggggGccc.....", "..CCCCCccccccFkkk", "..CCCCCcccc..Fk..", "..CCdCCcc........", "..CCdCCcc........", "..CCdCCcc........", "..ff.CCcc........"];
const LAID = ["..hhhh...........", ".hhfffh.CCCc.....", ".hfefffgCCCccllL.", ".HfFfFggCCcccllLb", "..HFF.GCCccclllbb", "....ff...FF......"];

// ---- the dead. z Z x skin, e eyes, m mouth, C c d rags, l L legs, b feet
const ASLEEP = [".............", ".............", ".............", "...CCCc......", "..CCCCccc....", "..CCdCCcccxx.", "..CCdCCcczzzx", "..CCCCcczzzzz", "..CdCCccczzzx", "..CdCCcc.xzx.", "..CCCCcc.z..z", "...CCccc.z..z", "...lllLL.z..z", "...lllLL.Z..Z", "...ll.LL.x..x", "...ll.LL.....", "...ll.LL.....", "...ll.LL.....", "..bbb.bbb...."];
const STIRRED = [".............", ".............", ".......zzz...", "...CC.zzzzz..", "..CCCCzzezez.", "..CCdCCzzzzx.", "..CCdCCcxmx..", "..CCCCccccx..", "..CdCCcccz...", "..CdCCcc.zz..", "..CCCCcc..z..", "...CCccc..z..", "...lllLL..Z..", "...lllLL..x..", "...ll.LL.....", "...ll.LL.....", "...ll.LL.....", "...ll.LL.....", "..bbb.bbb...."];
const UP = [".....zzz.....", "....zzzzz....", "....zzezez...", "....zzzzzx...", ".....xzmmx...", "...CCxxxc....", "..CCCCCccc...", "..CCdCCcccc..", "..CzdCCcczc..", "..zzCCdcczz..", "..zZCCCccczz.", "..zZCdCCcc.zz", "..zz.CCcc...z"];
const UP_A = ["..x..llLL....", ".....ll.LLL..", "....lll..LL..", "....lz...zL..", "....ll...LL..", "...bbb...bbb."], UP_B = ["..x..llLL....", ".....llLL....", ".....lzLL....", ".....ll.LL...", "....lll.LL...", "....bb..bbb.."];
const LISTENS = ["......zzz....", "..z..zzzzz...", "..zz.zzzzez..", "...zzzzzzzx..", "...zzxzzmx...", "...Czxxxc....", "..CCCCCccc...", "..CCdCCcccc..", "..CCdCCcczc..", "..CCCCdcczz..", "...CCCCccczz.", "...CdCCcc..zz", ".....CCcc...z"];
const AFTER = ["........zzz.....", ".......zzzzz....", ".......zzezez...", ".......zzzzzx...", "....CCCxzmmm....", "...CCCCCxmmx....", "..CCCCCcczzzzzzZ", "..CCdCCccc......", "..CCdCCcccczzzzZ", "..CCCCCccc......", "...CdCCcc.......", "...CCCCcc.......", "....CCcc........"];
const AFTER_A = ["...lllLLLL......", "..lll...LLL.....", ".lll.....LLL....", ".zl........LL...", ".ll.........LL..", "bbb.........bbb."], AFTER_B = ["....lllLLL......", "....lll.LLL.....", ".....ll..LL.....", "....lll..LL.....", "....ll...LL.....", "...bbb...bbb...."];
const DOWN = ["..zzz.............", ".zzzzzCCCCc.......", ".zezzzCCdCCccllL..", ".xzzxxCCCCccclllLb", "..xx.zzCCcc.llLLbb", ".....zz..zz......."], CURLED = [".........zzz......", "bb.CCCCCzzzzz.....", "blllCCdCCzezzx....", ".LLllCCCCcxzx.....", "..LLL.CCcc.zz.....", "......zz...z......"];
const RAGS = [["dust:1", "dust:0"], ["dust:0", "ink:3"], ["sand:0", "dust:0"], ["ink:3", "ink:2"], ["dust:1", "ink:3"]], HAIR = [null, "ink:2", null, "dust:1", "wood:0"];

// ---- machines on guard: a case, a lamp, legs that aren't legs
const MACHINE = [["......ss......", ".....DDDD.....", "....DkkkkD....", "...DkCCCCkD...", "...DkCkkCkD...", "...DkCCCCkD...", "....DkkkkD....", ".....dddd.....", "......ss......", "......ss......", ".....DDDD.....", "....DDDDDd....", "....DDDDDd....", "....dddddd....", "...ss.ss.ss...", "...s..ss..s...", "..ss..ss..ss..", "..kk..kk..kk.."]];

const N4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
function cut(rows: readonly string[], keys: Record<string, number>, rim = 0): Pixels {
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length, p = blank(w + 4, h + 4);
  const at = (i: number, j: number) => (j >= 0 && j < h && i >= 0 && i < rows[j].length && rows[j][i] !== "." ? (keys[rows[j][i]] ?? 0) : 0), edge = (i: number, j: number) => !at(i, j) && N4.some(([a, b]) => at(i + a, j + b));
  for (let j = -2; j < h + 2; j++) for (let i = -2; i < w + 2; i++) p.px[(j + 2) * p.w + i + 2] = at(i, j) || (edge(i, j) ? col("ink:1") : rim && N4.some(([a, b]) => edge(i + a, j + b)) ? rim : 0);
  return p;
}
const turned = (p: Pixels, left: boolean, fx: number, w = p.w): Figure => (left ? { ...mirror(p), fx: w - 1 - fx, fy: p.h - 3 } : { ...p, fx, fy: p.h - 3 });

export type Pose = "stand" | "step" | "step2" | "low" | "lowstep" | "reach" | "raise" | "swing" | "aim" | "laid";
/** One of yours, or one of somebody else's. `yours`: with the gold scarf. `lamp`: carrying a light. `rim`: seen you. */
export function personAt(me: Dress, pose: Pose, left: boolean, o: { yours?: boolean | [number, number]; lamp?: boolean; rim?: boolean | "gold"; pack?: boolean; chip?: boolean } = {}): Figure {
  const hood = me.shape === "hood", low = pose === "low" || pose === "lowstep" || pose === "reach";
  let rows: string[];
  if (pose === "laid") rows = LAID;
  else if (low) rows = [...(hood ? LOW_HOODED : LOW_HEAD), ...(pose === "reach" ? LOW_REACH : LOW_BODY), ...(pose === "lowstep" ? LOW_STEP : LOW_LEGS)];
  else {
    const head = hood ? HOODED : HEAD, legs = pose === "step" ? STEP_A : pose === "step2" ? STEP_B : pose === "swing" || pose === "raise" ? STEP_A : LEGS;
    rows = [...(pose === "raise" ? head.map((r, j) => [...r].map((c, i) => (OVER[j][i] !== "." ? OVER[j][i] : c)).join("")) : head), ...(pose === "raise" ? RAISED : pose === "swing" ? SWUNG : pose === "aim" ? AIMED : BODY), ...legs];
  }
  if (!o.yours) rows = rows.map((r) => r.replace(/g/g, "C").replace(/G/g, "c"));
  if ((o.pack || me.shape === "pack") && pose !== "laid") {
    const from = low ? 10 : 7;
    rows = rows.map((r, j) => (j >= from && j < from + 6 ? (low ? ["p", "Pp"] : ["pp", "Ppp"])[Number(j > from + 1)].padStart(low ? 2 : 3, ".") + r.slice(low ? 2 : 3) : r));
  }
  if (o.lamp && !low) rows = rows.map((r, j) => (j >= 13 && j < 17 ? r.padEnd(13, ".").slice(0, 11) + ["yyy", "yYy", "yYy", "yyy"][j - 13] : r));
  const p = cut(rows, {
    h: col(me.hair), H: shift(me.hair, -1), f: col(`${me.skin}:2`), F: col(`${me.skin}:1`), e: col("ink:1"), g: Array.isArray(o.yours) ? o.yours[0] : col("gold:3"), G: Array.isArray(o.yours) ? o.yours[1] : col("gold:2"), C: col(me.cloth), c: shift(me.cloth, -1), d: shift(me.cloth, -2),
    l: col("dust:1"), L: col("dust:0"), b: col("ink:2"), p: col("wood:3"), P: col("wood:1"), w: col("dust:4"), W: col("wood:3"), k: col("ink:3"), y: col("gold:2"), Y: col("gold:4"),
  }, o.rim ? col(o.rim === "gold" ? "gold:3" : "red:3") : 0);
  // whatever's in their head, lit up behind the eye
  if (o.chip && !low && pose !== "laid") for (const [x, y, c] of [[5, 3, "cyan:3"], [5, 4, "cyan:3"], [4, 3, "cyan:2"], [5, 2, "cyan:2"], [4, 4, "cyan:1"], [6, 3, "cyan:1"]] as const) p.px[(y + 2) * p.w + x + 2] = col(c);
  return turned(p, left, pose === "laid" ? 9 : 8);
}
/** Something warm, seen through whatever's in the way: only the shape of it, hot in the middle. `cold`: nearly out. */
export function warmth(f: Figure, cold: boolean): Figure {
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < f.w && y < f.h && f.px[y * f.w + x] !== 0, steps = (cold ? ["sea:0", "sea:0", "sea:1", "sea:2"] : ["rust:0", "rust:1", "rust:2", "rust:3"]).map(col), px = new Uint32Array(f.px.length);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (on(x, y)) {
    let d = 1;
    for (; d < 4; d++) if (!(on(x - d, y) && on(x + d, y) && on(x, y - d) && on(x, y + d))) break;
    px[y * f.w + x] = steps[d - 1];
  }
  return { ...f, px };
}
export const machineAt = (left: boolean, rim: boolean): Figure =>
  turned(cut(MACHINE[0], { D: col("dust:4"), d: col("dust:2"), k: col("ink:1"), C: col("cyan:3"), s: col("dust:1") }, rim ? col("red:3") : 0), left, 8);

/** One of the dead: how it stands says how far awake it is. `was`: what they had on this morning. */
export function deadAt(is: 0 | 1 | 2 | 3 | "down", kind: string, stride: boolean, rags: number, hair: number, left: boolean, was?: Dress): Figure {
  const [C, c] = kind === "quick" ? ["ash:2", "ash:1"] : RAGS[rags % RAGS.length], h = was ? was.hair : kind === "quick" || kind === "hears" ? null : HAIR[hair % HAIR.length];
  let rows = is === "down" ? (rags % 2 ? CURLED : DOWN) : is === 0 ? ASLEEP : is === 1 ? STIRRED : is === 2 ? [...(kind === "hears" ? LISTENS : UP), ...(stride ? UP_B : UP_A)] : [...AFTER, ...(stride ? AFTER_B : AFTER_A)];
  if (h && is !== 0 && is !== "down") {
    // what's left of it, over the crown and down the back
    const k = rows.findIndex((r) => r.includes("zzz")), from = rows[k + 1].indexOf("zz");
    rows = rows.map((r, j) => (j === k ? r.replace(/z/g, "h") : j === k + 1 || j === k + 2 ? r.slice(0, from) + "h" + r.slice(from + 1) : r));
  }
  if (kind === "big" && is !== "down") {
    // half as broad again and a head taller, all of it in the shoulders
    const chest = is === 0 ? 5 : is === 1 ? 7 : 7;
    const wide = rows.map((r) => {
      const at = r.search(/[Ccd]/), body = r.match(/[Ccd]{3,}/);
      return body ? r.slice(0, at + 2) + r.slice(at + 1, at + 2).repeat(4) + r.slice(at + 2) : `..${r}`;
    });
    rows = [...wide.slice(0, chest + 1), wide[chest], wide[chest], ...wide.slice(chest + 1)];
  }
  const p = cut(rows, { z: col("ash:3"), Z: col("ash:2"), x: col("ash:1"), e: col("ink:0"), m: col("red:0"), C: was ? col(was.cloth) : col(C), c: was ? shift(was.cloth, -1) : col(c), d: was ? shift(was.cloth, -2) : is === "down" ? col("ash:1") : col("ash:2"), l: col("dust:0"), L: col("ink:3"), b: col("ash:1"), h: h ? col(h) : 0 }, is === 3 ? col("red:3") : 0);
  return turned(p, left, kind === "big" ? 9 : is === "down" ? 10 : 7);
}
