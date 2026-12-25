// The ones who run the Glass Hall, drawn by hand. Never made in anybody's shape: a desk that talks, something that
// carries, something that looks. Cyan belongs to machines alone.
import { Art, type Pixels } from "../art/pixels";
import { col } from "../map/palette";

const C = (name: string) => col(name);

/** A help desk on an arm: one long pane with a level line in it, and eleven small lamps underneath. */
function keeper(): Art {
  const a = new Art(64, 64);
  // the arm it hangs from, folded behind it
  a.rect(44, 0, 7, 13, C("ink:2"));
  a.rect(45, 0, 4, 13, C("dust:1"));
  a.rect(45, 0, 1, 13, C("dust:2"));
  a.rect(29, 9, 22, 7, C("ink:2"));
  a.rect(30, 10, 20, 4, C("dust:1"));
  a.rect(30, 10, 20, 1, C("dust:2"));
  a.disc(47, 12, 4, C("ink:2"));
  a.disc(47, 12, 3, C("dust:2"));
  a.disc(47, 12, 1, C("ink:3"));
  a.rect(26, 14, 10, 5, C("ink:2"));
  a.rect(27, 14, 8, 5, C("dust:1"));
  // the case
  a.shape(5, 18, 54, 29, C("ink:1"), [4, 2, 1, 1]);
  a.shape(6, 19, 52, 27, C("dust:2"), [4, 2, 1, 1]);
  a.shape(6, 19, 52, 23, C("dust:4"), [4, 2, 1, 1]);
  a.rect(10, 19, 44, 1, C("dust:5"));
  a.rect(54, 23, 3, 18, C("dust:3"));
  a.rect(10, 41, 44, 1, C("dust:3"));
  // the pane
  a.shape(10, 23, 43, 13, C("ink:2"), [2, 1]);
  a.shape(11, 24, 41, 11, C("ink:1"), [1]);
  a.rect(13, 25, 9, 1, C("ink:3"));
  a.rect(13, 26, 5, 1, C("ink:3"));
  a.rect(16, 29, 31, 1, C("cyan:3"));
  a.rect(15, 30, 33, 1, C("cyan:1"));
  a.rect(18, 28, 27, 1, C("cyan:1"));
  a.dot(47, 29, C("cyan:2"));
  a.dot(15, 29, C("cyan:2"));
  // eleven lamps
  for (let i = 0; i < 11; i++) {
    a.rect(16 + i * 3, 38, 2, 2, C("ink:3"));
    if (i < 7) a.dot(16 + i * 3, 38, C("cyan:2"));
  }
  // chips and scrapes, and somebody's hand-painted flower that's been left where it is
  a.rect(8, 21, 3, 1, C("dust:2"));
  a.rect(48, 43, 5, 1, C("dust:1"));
  a.dot(52, 21, C("dust:2"));
  a.rows(["..p..", ".pyp.", "..p..", "..g..", ".gg.."], 7, 36, C("brick:4"));
  a.dot(9, 37, C("sand:4"));
  a.rect(9, 39, 1, 2, C("olive:3"));
  // a slot with a strip of paper coming out, and the speaker
  a.rect(22, 47, 20, 3, C("ink:2"));
  a.rect(25, 48, 13, 12, C("sand:4"));
  a.rect(25, 48, 13, 1, C("sand:2"));
  a.rect(37, 49, 1, 11, C("sand:3"));
  a.rect(27, 51, 8, 1, C("dust:2"));
  a.rect(27, 53, 6, 1, C("dust:2"));
  a.rect(27, 55, 9, 1, C("dust:2"));
  a.rect(27, 57, 4, 1, C("dust:2"));
  for (const x of [11, 14, 17]) a.rect(x, 47, 1, 4, C("ink:3"));
  for (const x of [46, 49, 52]) a.rect(x, 47, 1, 4, C("ink:3"));
  return a;
}

/** A carrier on four legs: low, broad and scuffed, with somebody's load strapped to its back. */
function porter(): Art {
  const a = new Art(64, 64);
  // the load: three crates and a rolled sheet
  a.rect(13, 6, 20, 15, C("ink:1"));
  a.rect(14, 7, 18, 13, C("wood:3"));
  a.rect(14, 7, 18, 2, C("wood:4"));
  a.rect(29, 9, 3, 11, C("wood:2"));
  a.rect(32, 10, 18, 11, C("ink:1"));
  a.rect(33, 11, 16, 9, C("sand:2"));
  a.rect(33, 11, 16, 2, C("sand:3"));
  a.rect(46, 13, 3, 7, C("sand:1"));
  a.rect(16, 1, 28, 6, C("ink:1"));
  a.rect(17, 2, 26, 4, C("olive:2"));
  a.rect(17, 2, 26, 1, C("olive:3"));
  for (const x of [20, 40]) {
    a.rect(x, 1, 3, 20, C("ink:2"));
    a.rect(x + 1, 1, 1, 20, C("dust:3"));
  }
  // the legs
  for (const [x, far] of [[8, 0], [49, 0], [17, 1], [41, 1]] as const) {
    a.rect(x, 38, 8, 25, C("ink:1"));
    a.rect(x + 1, 38, 6, 24, C(far ? "dust:0" : "dust:1"));
    if (!far) a.rect(x + 1, 38, 2, 24, C("dust:2"));
    a.rect(x + 1, 47, 6, 2, C("ink:2"));
    a.rect(x - 1, 60, 10, 4, C("ink:1"));
    a.rect(x, 61, 8, 3, C("ink:3"));
  }
  // the body
  a.shape(4, 20, 56, 23, C("ink:1"), [4, 2, 1, 1]);
  a.shape(5, 21, 54, 21, C("dust:1"), [4, 2, 1, 1]);
  a.shape(5, 21, 54, 15, C("rust:2"), [4, 2, 1, 1]);
  a.rect(9, 21, 46, 1, C("rust:4"));
  a.rect(6, 25, 5, 10, C("rust:3"));
  a.rect(53, 25, 5, 10, C("rust:1"));
  a.rect(9, 35, 46, 1, C("rust:1"));
  // where the paint has worn through at the corners and along the front
  a.rect(8, 23, 4, 1, C("dust:3"));
  a.rect(44, 34, 9, 1, C("dust:2"));
  a.rect(12, 33, 3, 2, C("dust:2"));
  a.rect(51, 23, 3, 2, C("dust:2"));
  // two lenses, not quite a pair
  a.disc(23, 29, 6, C("ink:1"));
  a.disc(23, 29, 4, C("ink:3"));
  a.disc(23, 29, 2, C("cyan:1"));
  a.dot(22, 28, C("cyan:3"));
  a.dot(23, 28, C("cyan:3"));
  a.dot(22, 29, C("cyan:2"));
  a.disc(40, 30, 4, C("ink:1"));
  a.disc(40, 30, 2, C("cyan:1"));
  a.dot(39, 29, C("cyan:3"));
  // a chalk tally somebody keeps on its side
  for (let i = 0; i < 4; i++) a.rect(29 + i * 2, 38, 1, 3, C("dust:5"));
  a.rect(28, 39, 9, 1, C("dust:5"));
  return a;
}

/** One great lens on a thin stalk, with its shutter half drawn. */
function lantern(): Art {
  const a = new Art(64, 64);
  // the stalk, jointed once, and the cable that runs down it
  for (let y = 40; y < 64; y++) {
    const x = y < 52 ? 34 + Math.round((y - 40) / 4) : 37 - Math.round((y - 52) / 6);
    a.rect(x - 1, y, 7, 1, C("ink:1"));
    a.rect(x, y, 5, 1, C("dust:1"));
    a.rect(x, y, 2, 1, C("dust:2"));
  }
  a.disc(39, 52, 5, C("ink:1"));
  a.disc(39, 52, 4, C("dust:2"));
  a.disc(39, 52, 1, C("ink:2"));
  for (let y = 40; y < 64; y++) a.rect(28 + Math.round(Math.sin((y - 40) / 4) * 2), y, 2, 1, C("ink:2"));
  // the lamp's body behind the lens, turned a little to its left
  a.shape(30, 9, 27, 28, C("ink:1"), [6, 4, 3, 2, 1, 1]);
  a.shape(31, 10, 25, 26, C("dust:2"), [6, 4, 3, 2, 1, 1]);
  a.shape(31, 10, 25, 9, C("dust:3"), [6, 4, 3, 2, 1, 1]);
  for (const x of [46, 49, 52]) a.rect(x, 17, 1, 13, C("ink:3"));
  // the lens
  a.disc(27, 23, 20, C("ink:1"));
  a.disc(27, 23, 19, C("dust:3"));
  a.disc(28, 24, 18, C("dust:1"));
  a.disc(27, 23, 16, C("ink:1"));
  a.disc(27, 23, 13, C("cyan:0"));
  a.disc(27, 24, 9, C("cyan:1"));
  a.disc(27, 25, 5, C("cyan:2"));
  a.disc(27, 26, 2, C("cyan:3"));
  // the shutter: blades drawn down from the top, each edge catching the light
  for (let y = 7; y < 20; y++)
    for (let x = 11; x < 44; x++) {
      if ((x - 27) ** 2 + (y - 23) ** 2 > 16 * 16 + 16) continue;
      const edge = 19 - Math.abs(((x - 11) % 11) - 5) * 0.5;
      if (y < edge) a.dot(x, y, (x - 11) % 11 === 0 ? C("ink:1") : y > edge - 1.6 ? C("dust:2") : C("ink:3"));
    }
  a.rect(17, 29, 2, 3, C("cyan:3"));
  a.dot(19, 32, C("cyan:3"));
  // a rag tied round it to stop the rattle
  a.rect(31, 40, 9, 4, C("ink:1"));
  a.rect(32, 40, 7, 3, C("brick:3"));
  a.rect(37, 43, 3, 5, C("brick:2"));
  return a;
}

const DRAWN: Record<string, () => Art> = { "machine:keeper": keeper, "machine:porter": porter, "machine:lantern": lantern };
/** One of the three who speak for the hall; any other is another carrier. */
export const machinePortrait = (face: string): Pixels => (DRAWN[face] ?? porter)();

/** Small heads for them (11 × 12): d D the case, k the glass, c C the light, w l what it carries, s the stalk. */
export const MACHINE_HEADS: Record<string, string[]> = {
  "machine:keeper": ["......s....", "...ssss....", "...s.......", ".DDDDDDDDd.", ".DkkkkkkkD.", ".DkcCCCckD.", ".DkkkkkkkD.", ".DDDDDDDdd.", ".DkDkDkDkd.", ".dddddddd..", "...DDDD....", "...DDDD...."],
  "machine:porter": ["..wwwww....", "..wwwlllll.", "..wwwlllll.", ".DDDDDDDDD.", ".DkkDDDkDd.", "DDkCkDkCkdd", "DDkkkDDkDdd", ".DDDDDDDDd.", ".ddddddddd.", ".dd.....dd.", ".dd.....dd.", ".kk.....kk."],
  "machine:lantern": ["...DDDD....", "..DkkkkDdd.", ".DkkkkkkDdd", ".Dkkkkkkkdd", ".DkccckkDdd", ".DkcCckkDd.", "..DkkkkDdd.", "...DDDD....", "......ss...", "......ss...", ".....ss....", ".....ss...."],
};
export const machineInk = (): Record<string, number> => ({ D: C("dust:4"), d: C("dust:2"), k: C("ink:1"), c: C("cyan:2"), C: C("cyan:3"), w: C("wood:3"), l: C("sand:2"), s: C("dust:1") });
