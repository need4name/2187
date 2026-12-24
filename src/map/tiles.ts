// What the screen and the tile worker say to each other.
import type { LevelN } from "./render";

export type ToWorker =
  | { type: "load"; url: string }
  /** the tiles wanted, nearest first, and the nests your people know about, which show on the roofs */
  | { type: "want"; tiles: string[]; known: string[] };
export type FromWorker =
  | { type: "ready"; w: number; h: number; start: [number, number]; credit: string }
  /** a tile in full colour, and as your people remember it once they've moved on */
  | { type: "tile"; key: string; nests: string[]; known: string; pixels: ArrayBuffer; memory: ArrayBuffer }
  | { type: "error"; message: string };

/** A tile's name: "level/tx/ty". */
export function tileKey(level: LevelN, tx: number, ty: number): string {
  return `${level}/${tx}/${ty}`;
}
