// Somebody a few months old: a face, and a blanket. Drawn by hand in the same shades as everybody else's portrait (skin
// K L M N, hair 1 2 3, cloth u v w x, a second cloth a b c d), so the skin, the eyes and the blanket are their family's.
import type { Look, Sheet } from "./portrait";

type Pt = readonly [number, number];
/** How far each row of the face reaches, from the brow down to the chin. */
const FACE: [number, number, number][] = [
  [19, 27, 36], [20, 25, 38], [21, 24, 39], [22, 23, 40], [23, 22, 41], [24, 22, 41], [25, 21, 42], [26, 21, 42], [27, 21, 42], [28, 21, 42], [29, 21, 42], [30, 20, 43], [31, 20, 43], [32, 20, 43],
  [33, 20, 43], [34, 20, 43], [35, 21, 42], [36, 22, 41], [37, 23, 40], [38, 25, 38], [39, 28, 35],
];
/** The blanket, row by row: up over the head, in at the neck, and round the rest of them. */
const WRAP: [number, number, number][] = [
  [11, 28, 35], [12, 25, 38], [13, 23, 40], [14, 21, 42], [15, 20, 43], [16, 19, 44], [17, 18, 45], [18, 17, 46], [19, 17, 46], [20, 16, 47], [21, 16, 47], [22, 15, 48], [23, 15, 48], [24, 15, 48],
  [25, 14, 49], [26, 14, 49], [27, 14, 49], [28, 14, 49], [29, 14, 49], [30, 14, 49], [31, 14, 49], [32, 14, 49], [33, 14, 49], [34, 14, 49], [35, 14, 49], [36, 14, 49], [37, 14, 49], [38, 14, 49],
  [39, 14, 49], [40, 13, 50], [41, 12, 51], [42, 11, 52], [43, 11, 52], [44, 10, 53], [45, 10, 53], [46, 10, 53], [47, 9, 54], [48, 9, 54], [49, 9, 54], [50, 9, 54], [51, 9, 54], [52, 10, 53], [53, 10, 53],
  [54, 10, 53], [55, 11, 52], [56, 11, 52], [57, 12, 51], [58, 12, 51], [59, 13, 50], [60, 13, 50], [61, 14, 49], [62, 15, 48], [63, 16, 47],
];

export function bundle(c: Sheet, p: Look) {
  const px = (pts: Pt[], ink: string) => c.px(pts, ink), awake = p.seed % 3 !== 0;
  // the blanket: lit from the left, a dark line round it
  for (const [y, l, r] of WRAP) {
    c.h(y, l, r, "v");
    c.h(y, l + 1, Math.min(r - 1, l + 7), "w");
    c.h(y, r - 4, r - 1, "u");
    c.set(l, y, "u");
    c.set(r, y, "u");
  }
  c.h(11, 28, 35, "u");
  c.h(12, 26, 34, "w");
  c.h(13, 24, 33, "w");
  // a rolled edge round the face, with a stitch in the second cloth
  for (const [y, l, r] of FACE) {
    c.h(y, l - 4, l - 2, "x");
    c.h(y, r + 2, r + 4, "w");
    c.set(l - 5, y, "v");
    c.set(l - 1, y, "u");
    c.set(r + 1, y, "u");
  }
  c.h(15, 26, 37, "w");
  c.h(16, 24, 39, "x");
  c.h(17, 23, 40, "x");
  c.h(18, 23, 40, "u");
  px([[25, 16], [28, 16], [31, 16], [34, 16], [37, 16], [19, 22], [18, 25], [17, 28], [17, 31], [17, 34], [19, 37], [43, 22], [44, 25], [45, 28], [45, 31], [45, 34], [43, 37]], "b");
  // the face
  for (const [y, l, r] of FACE) {
    c.h(y, l, r, "M");
    c.h(y, r - 2, r, "L");
  }
  c.h(19, 27, 36, "L");
  c.h(20, 25, 27, "L");
  c.h(38, 25, 38, "L");
  c.h(39, 28, 35, "K");
  px([[24, 38], [25, 38], [37, 38], [38, 38], [22, 37], [41, 37]], "K");
  c.poly([[25, 22], [30, 21], [30, 24], [26, 26], [24, 26]], "N");
  c.poly([[22, 32], [25, 32], [26, 34], [24, 36], [22, 35]], "N");
  px([[38, 33], [39, 33], [38, 34], [39, 34]], "N");
  // what hair there is
  if (p.seed % 4) {
    const curls = p.style === "curly" || p.style === "afro" || p.style === "locs";
    c.h(19, 27, 36, "2");
    if (curls) {
      c.h(20, 25, 38, "2");
      px([[24, 21], [27, 21], [30, 21], [33, 21], [36, 21], [39, 21]], "2");
      px([[26, 19], [29, 20], [32, 19], [35, 20]], "3");
      px([[28, 20], [31, 20], [34, 19], [37, 20]], "1");
    } else {
      px([[26, 20], [27, 20], [30, 20], [31, 20], [32, 20], [35, 20], [31, 21], [32, 21], [32, 22], [33, 22]], "2");
      px([[29, 19], [30, 19], [31, 20]], "3");
      px([[33, 23], [34, 22]], "1");
    }
  }
  // eyes low down, and a long way apart
  px([[24, 27], [25, 26], [26, 26], [27, 27]], "L");
  px([[36, 27], [37, 26], [38, 26], [39, 27]], "L");
  if (awake) {
    for (const x of [24, 35]) {
      c.h(29, x + 1, x + 3, "K");
      c.set(x, 30, "K");
      c.set(x + 4, 30, "K");
      c.h(30, x + 1, x + 3, "iris");
      c.h(31, x + 1, x + 3, "iris");
      c.h(32, x + 1, x + 3, "pupil");
      px([[x + 1, 31], [x + 2, 31], [x + 2, 30]], "pupil");
      c.set(x + 1, 30, "shine");
      px([[x, 31], [x, 32], [x + 4, 31], [x + 4, 32]], "white");
      c.h(33, x + 1, x + 3, "L");
    }
  } else {
    for (const x of [24, 35]) {
      px([[x, 31], [x + 1, 32], [x + 2, 32], [x + 3, 32], [x + 4, 31]], "K");
      px([[x, 32], [x + 2, 33], [x + 4, 32]], "L");
      c.h(29, x + 1, x + 3, "N");
    }
  }
  // a button of a nose, and a mouth that hasn't decided
  px([[31, 32], [32, 32]], "N");
  px([[30, 33], [33, 33]], "L");
  px([[31, 34], [32, 34]], "K");
  px([[30, 36], [31, 36], [32, 36], [33, 36]], "K");
  px([[31, 37], [32, 37]], "N");
  if (p.pheno.freckles === "freckles") px([[27, 34], [36, 34]], "L");
  // where the blanket crosses over, and the edge of it
  c.line([14, 43], [48, 58], "u");
  c.line([14, 42], [48, 57], "x");
  c.line([14, 41], [49, 57], "x");
  c.line([49, 43], [35, 50], "u");
  c.line([49, 44], [37, 50], "v");
  c.line([13, 51], [30, 63], "u");
  c.line([14, 51], [31, 63], "v");
  for (let k = 0; k < 9; k++) c.set(17 + k * 4, 44 + Math.round(k * 1.76), "b");
  // the line round the outside, put back where a fold ran over it
  for (const [y, l, r] of WRAP) {
    c.set(l, y, "u");
    c.set(r, y, "u");
  }
}
