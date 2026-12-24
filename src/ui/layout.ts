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
export interface Layout {
  kind: "tray" | "side";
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
  /** each face, in walking order */
  faces: Box[];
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
const DROP = 3; // how far a tag hangs below the string

export function layoutFor(width: number, height: number, dpr: number, safe: { bottom: number; left: number } = { bottom: 0, left: 0 }): Layout {
  const u = screenPixels(dpr) / dpr, w = Math.ceil(width / u), h = Math.ceil(height / u), inset = Math.ceil(safe.bottom / u);
  const across = (high: number): Standing => ({ above: high * u, corner: { w: 0, h: 0 } });
  if (width > height && height >= 600) {
    const foot = Math.max(13, inset), panel = 60 + Math.ceil(safe.left / u), day = { x: 0, y: h - foot - 3 - 22, w, h: 22 };
    const wide = 232, x = w - 8 - wide, y = day.y - 42, right = (high: number): Standing => ({ above: 0, corner: { w: (wide + 14) * u, h: high * u } });
    return {
      kind: "side", u, w, h, day,
      panel: panel + 4, covered: { left: (panel + 4) * u, right: 0, top: 0, bottom: (h - day.y + 1) * u }, standing: { bare: right(42), note: right(50 + NOTE_H), tags: right(100 + NOTE_H) },
      faces: [0, 1, 2].map((i) => ({ x: panel - 60 + 19, y: 26 + i * 66, w: FACE, h: 34 })),
      home: { x: x + 1, y, w: 112, h: 32 },
      big: { x: x + 119, y, w: 113, h: 32 },
      note: { x, w: wide, foot: y - 58, low: y - 8 },
      tags: { y: y - 53, from: x - 6, to: w, x: x + 1, w: 74, h: 42, gap: 4 },
      credit: { x: panel + 8, y: day.y + 25, w: w - panel - 16, h: foot },
    };
  }
  const foot = Math.max(9, inset), tray = 84 + foot, top = h - tray, row = top + 29;
  const nw = Math.min(w - 12, 232), tw = 50, all = 3 * tw + 8;
  return {
    kind: "tray", u, w, h, day: { x: 0, y: top + 1, w, h: 20 },
    panel: 0, covered: { left: 0, right: 0, top: 0, bottom: tray * u }, standing: { bare: across(0), note: across(NOTE_H + 7), tags: across(NOTE_H + 58) },
    faces: [0, 1, 2].map((i) => ({ x: 6 + i * 40, y: row, w: FACE, h: 34 })),
    home: { x: w - 89, y: row, w: 34, h: 34 },
    big: { x: w - 46, y: row, w: 40, h: 34 },
    note: { x: Math.floor((w - nw) / 2), w: nw, foot: top - 58, low: top - 7 },
    tags: { y: top - 51, from: 0, to: w, x: Math.floor((w - all) / 2), w: tw, h: 42, gap: 4 },
    credit: { x: 6, y: top + 84, w: w - 12, h: foot },
  };
}
export const tagTop = (l: Layout) => l.tags.y + DROP;
