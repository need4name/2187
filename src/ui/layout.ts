// Where everything on the interface goes (bible 14.2), in art pixels. On a phone, and an iPad held upright, it all sits
// along the bottom within reach of a thumb. On an iPad on its side, people are down the left, the day runs along the
// bottom, and the choices are by your right thumb. Pure sums, so every size of screen can be tested.
import { screenPixels, type Edges, type Standing } from "../map/camera";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** home: everyone's in. plan: the sentence that sends some of them out. foot: out on the street with them. above: they're
 *  out, and you're looking on from high up. */
export type Kind = "home" | "plan" | "foot" | "above";
export interface Layout {
  kind: Kind;
  /** everything along the bottom, or people down the side */
  shape: "tray" | "side";
  /** points to an art pixel */
  u: number;
  /** the screen */
  w: number;
  h: number;
  /** the panel down the side, if there is one */
  panel: number;
  /** what the interface covers of the map, in points */
  covered: Edges;
  /** what else stands on the map, in points: usually, while there's a note, and while there are tags under it */
  standing: Record<"bare" | "note" | "tags", Standing>;
  /** the strip of the day */
  day: Box;
  /** how tall a face is with the name and job under it */
  named: number;
  /** each face of a group out on foot, in walking order */
  faces: Box[];
  /** everyone at home, in a line that slides under a finger if it's longer than this; the first face starts `from` its
   *  corner and each is `every` further along */
  people: Box & { from: { x: number; y: number }; every: number; down: boolean };
  /** what's written above the faces: how you stand, or the sentence. On an iPad on its side the sentence is a note of its own */
  words: Box;
  /** how you stand, on the side panel */
  stores: Box;
  /** home, and the group that's out, as tiles to touch */
  tiles: { home: Box; group: Box };
  /** the quieter button, and the big one */
  home: Box;
  big: Box;
  /** the note stands on this line, and is this wide; `low` = where it stands when no tags hang below it */
  note: { x: number; w: number; foot: number; low: number };
  /** the string the tags hang from: its height, how far it runs, and the tags' own sizes */
  tags: { y: number; from: number; to: number; x: number; w: number; h: number; gap: number };
  /** the last line at the very bottom: who the map is by */
  credit: Box;
}

const FACE = 32;
export const NOTE_H = 38;
/** how tall the sentence is on a wide screen, where it stands by itself */
export const SENTENCE_H = 92;
/** the words under a face: how far down they start in art pixels, and how tall they are in points */
export const WORDS_AT = 37;
const WORDS = 27.5;
/** the home tile is narrower than the rest, so touches this far to each side of it count too */
export const BESIDE = 3;
const DROP = 3; // how far a tag hangs below the string

export function layoutFor(width: number, height: number, dpr: number, safe: { bottom: number; left: number; top?: number } = { bottom: 0, left: 0 }, kind: Kind = "foot"): Layout {
  const u = screenPixels(dpr) / dpr, w = Math.ceil(width / u), h = Math.ceil(height / u), inset = Math.ceil(safe.bottom / u), above = safe.top ?? 0;
  const named = WORDS_AT + Math.ceil(WORDS / u);
  const across = (high: number): Standing => ({ above: high * u, corner: { w: 0, h: 0 } });
  if (width > height && height >= 600) {
    const foot = Math.max(13, inset), panel = 60 + Math.ceil(safe.left / u), day = { x: 0, y: h - foot - 3 - 22, w, h: 22 }, x0 = panel - 60, y0 = 26 + Math.ceil(above / u);
    const wide = 232, x = w - 8 - wide, y = day.y - 42, right = (high: number): Standing => ({ above: 0, corner: { w: (wide + 14) * u, h: high * u } });
    const stores = { x: x0 + 5, y: day.y - 38, w: 54, h: 34 };
    return {
      kind, shape: "side", u, w, h, day, named,
      panel: panel + 4, covered: { left: (panel + 4) * u, right: 0, top: above, bottom: (h - day.y + 1) * u },
      standing: { bare: right(kind === "plan" ? 50 + SENTENCE_H : 42), note: right(50 + NOTE_H), tags: right(100 + NOTE_H) },
      faces: [0, 1, 2].map((i) => ({ x: x0 + 19, y: y0 + i * 66, w: FACE, h: 34 })),
      people: { x: x0, y: y0 - 18, w: 60, h: stores.y - 4 - (y0 - 18), from: { x: 16, y: 18 }, every: 62, down: true },
      words: { x: x + 1, y: y - 8 - SENTENCE_H, w: wide - 2, h: SENTENCE_H },
      stores, tiles: { home: { x: x0 + 14, y: y0, w: FACE, h: 34 }, group: { x: x0 + 7, y: y0 + 66, w: 47, h: 34 } },
      home: { x: x + 1, y, w: 112, h: 32 },
      big: { x: x + 119, y, w: 113, h: 32 },
      note: { x, w: wide, foot: y - 58, low: y - 8 },
      tags: { y: y - 53, from: x - 6, to: w, x: x + 1, w: 74, h: 42, gap: 4 },
      credit: { x: panel + 8, y: day.y + 25, w: w - panel - 16, h: foot },
    };
  }
  // at home there's a line over the faces to say how you stand, and room for the whole sentence when you're sending them
  const extra = kind === "home" ? 19 : kind === "plan" ? (width < 600 ? Math.ceil(110 / u) + 2 : 52) : 0;
  const foot = Math.max(9, inset), tray = 31 + named + extra + foot, top = h - tray, row = top + 29 + extra;
  const nw = Math.min(w - 12, 232), tw = 50, all = 3 * tw + 8, big = { x: w - 46, y: row, w: 40, h: 34 };
  return {
    kind, shape: "tray", u, w, h, named, day: { x: 0, y: top + 1, w, h: 20 },
    panel: 0, covered: { left: 0, right: 0, top: above, bottom: tray * u }, standing: { bare: across(0), note: across(NOTE_H + 7), tags: across(NOTE_H + 58) },
    faces: [0, 1, 2].map((i) => ({ x: 6 + i * 40, y: row, w: FACE, h: 34 })),
    people: { x: 0, y: row - 1, w: big.x - 1, h: named + 1, from: { x: 6, y: 1 }, every: 40, down: false },
    words: { x: 8, y: top + 26, w: w - 16, h: extra },
    stores: { x: 8, y: top + 27, w: w - 16, h: 14 },
    tiles: { home: { x: 5, y: row, w: 26, h: 34 }, group: { x: 38, y: row, w: 47, h: 34 } },
    home: { x: w - 89, y: row, w: 34, h: 34 },
    big,
    note: { x: Math.floor((w - nw) / 2), w: nw, foot: top - 58, low: top - 7 },
    tags: { y: top - 51, from: 0, to: w, x: Math.floor((w - all) / 2), w: tw, h: 42, gap: 4 },
    credit: { x: 6, y: row + named + 2, w: w - 12, h: foot },
  };
}
export const tagTop = (l: Layout) => l.tags.y + DROP;
