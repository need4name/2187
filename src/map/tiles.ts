// What the screen and the tile worker say to each other.

export type ToWorker = { type: "load"; url: string } | { type: "want"; tiles: string[] };
export type FromWorker =
  | { type: "ready"; w: number; h: number; start: [number, number]; credit: string }
  | { type: "tile"; key: string; pixels: ArrayBuffer }
  | { type: "error"; message: string };

/** A tile's name: "level/tx/ty". */
export function tileKey(level: 1 | 2, tx: number, ty: number): string {
  return `${level}/${tx}/${ty}`;
}
