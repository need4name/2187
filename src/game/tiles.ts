// What the screen and the tile worker say to each other.
import type { Scenery } from "../camp/look";
import type { LevelN } from "../map/render";

export type ToTiles =
  | { type: "load"; url: string }
  /** how the town looks now */
  | { type: "scenery"; scenery: Scenery }
  /** the tiles wanted, nearest first, and how the one you've got was drawn, if you've got it */
  | { type: "want"; tiles: [string, string | null][] };
export type FromTiles =
  | { type: "ready"; w: number; h: number; start: [number, number]; credit: string }
  /** a tile in full colour, and as your people remember it once they've moved on; `sign` says what was on it */
  | { type: "tile"; key: string; sign: string; pixels: ArrayBuffer; memory: ArrayBuffer }
  | { type: "error"; message: string };

/** A tile's name: "level/tx/ty". */
export const tileKey = (level: LevelN, tx: number, ty: number) => `${level}/${tx}/${ty}`;
