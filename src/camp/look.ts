// What a camp looks like on the map just now, as plain facts: yours, or anybody else's. Worked out where the rules run,
// and drawn by src/camp/draw.ts wherever it's needed.
import type { Dress } from "../map/dress";
import type { Sky } from "../world/calendar";
import type { P, Post } from "../world/types";

/** blue is yours; violet somebody else's; green a friend's; red one that's at war with you */
export type Tint = "blue" | "violet" | "red" | "green";
/** what they built their wall out of */
export type Stuff = "yours" | "stone" | "boats" | "boxes" | "brick" | "plate";
export interface Thing {
  what: "beds" | "cloth" | "tanks" | "wood" | "crates" | "stove" | "well" | "tent" | "graves" | "racks" | "site";
  x: number;
  y: number;
  /** how many, or how far along: rows of beds, tanks in a row, graves, tenths of a job done */
  n: number;
  /** beds: how many rows are under glass; -1 = nothing growing. A site: how big it is */
  m?: number;
}
export interface CampLook {
  id: string;
  ring: P[];
  gate: P;
  middle: P;
  fire: P;
  tint: Tint | null;
  stuff: Stuff;
  /** each stretch of wall: what it's made of (0 junk to 3 plate), how badly it's worn (3 = it's given way), and whether it's been patched since */
  posts: Record<Post, { tier: number; bad: 0 | 1 | 2 | 3; patched: boolean }>;
  things: Thing[];
  lamps: P[];
  lit: boolean;
  towers: P[];
  traps: Post[];
  /** stretches that gave way not long ago: a few small red flags, so you can see where it went wrong */
  flags: Post[];
  /** solar panels, and the pieces of the map they and the mast go on */
  panels: number;
  mast: boolean;
  /** buildings that are theirs: pieces of the map, tinted whole wherever they stand */
  roofs: number[];
  /** the outlines of the ones outside its wall */
  owned: P[][];
  /** a longer wall that's only stakes and string so far */
  stakes: P[] | null;
  /** nobody lives there any more */
  gone: boolean;
}

/** Everything about the town that shows on its map. */
export interface Scenery {
  camps: CampLook[];
  /** the dead are known to sleep under these roofs: pieces of the map */
  nests: number[];
  /** doors standing open where somebody's been in, or the dead come and go */
  doors: { x: number; y: number; out: P; dead: boolean }[];
  /** the time of year, and the weather, as they show on the ground */
  dress: Dress;
  /** what's coming out of the sky */
  sky: Sky;
}
export const NOTHING: Scenery = { camps: [], nests: [], doors: [], dress: "plain", sky: "clear" };

const box = (r: readonly P[]) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))];
export interface Signed {
  /** changes whenever the camp has to be drawn again */
  sign: string;
  box: number[];
}
/** What marks a camp's picture as out of date, and the part of the map it covers. */
export function signed(c: CampLook): Signed {
  const a = box(c.ring), b = c.stakes ? box(c.stakes) : a;
  return { sign: JSON.stringify(c), box: [Math.min(a[0], b[0]) - 20, Math.min(a[1], b[1]) - 20, Math.max(a[2], b[2]) + 20, Math.max(a[3], b[3]) + 30] };
}
