// The tiles of the map the screen has, and asking the worker for the ones it needs, the nearest first. Each is kept in
// full colour and as it's remembered (14.1: colour only where your people can see). When something on a tile changes, the
// old one stays up until the new one comes.
import type { Scenery } from "../camp/look";
import type { Camera, LevelN } from "../map/camera";
import { col } from "../map/palette";
import { LEVELS, TILE } from "../map/render";
import { tileKey, type FromTiles, type ToTiles } from "./tiles";

const KEEP = 72; // tiles kept in memory
export const OPEN_GROUND = col("sand:3"); // shown where a tile is still being drawn

export type Picture = ImageBitmap | HTMLCanvasElement;
export interface Tile {
  colour: Picture;
  memory: Picture;
  px: Uint32Array;
  sign: string;
}

async function picture(pixels: ArrayBuffer): Promise<Picture> {
  const data = new ImageData(new Uint8ClampedArray(pixels), TILE, TILE);
  if (typeof createImageBitmap === "function") return createImageBitmap(data);
  const c = document.createElement("canvas");
  c.width = c.height = TILE;
  c.getContext("2d")!.putImageData(data, 0, 0);
  return c;
}
const drop = (t: Tile) => [t.colour, t.memory].forEach((p) => "close" in p && p.close());

export class TileStore {
  private worker = new Worker(new URL("./tileWorker.ts", import.meta.url), { type: "module" });
  private tiles = new Map<string, Tile>();
  private asked = "";
  private closed = false;
  private changes = 0;
  /** tiles you're likely to want next, once the ones on screen are done; each is only asked for ahead of time once */
  private later: string[] = [];
  private foreseen = new Set<string>();

  constructor(url: string, private on: { ready(m: Extract<FromTiles, { type: "ready" }>): void; tile(): void; error(message: string): void }) {
    this.worker.onmessage = (e: MessageEvent<FromTiles>) => void this.hear(e.data);
    this.send({ type: "load", url });
  }
  private send(m: ToTiles) {
    this.worker.postMessage(m);
  }
  private async hear(m: FromTiles) {
    if (m.type === "ready") return this.on.ready(m);
    if (m.type === "error") return this.on.error(m.message);
    const [colour, memory] = await Promise.all([picture(m.pixels), picture(m.memory)]);
    const tile = { colour, memory, px: new Uint32Array(m.pixels), sign: m.sign };
    if (this.closed) return drop(tile);
    const old = this.tiles.get(m.key);
    if (old) drop(old);
    this.tiles.delete(m.key);
    this.tiles.set(m.key, tile);
    for (const [k, t] of this.tiles) {
      if (this.tiles.size <= KEEP) break;
      drop(t);
      this.tiles.delete(k);
    }
    this.asked = "";
    this.on.tile();
  }
  /** The town looks different: whatever's changed is drawn again. */
  dress(scenery: Scenery) {
    this.changes++;
    this.send({ type: "scenery", scenery });
    this.on.tile();
  }
  /** Have the tiles ready for some other views the size of this one. */
  soon(cam: Camera, views: { level: LevelN; x: number; y: number }[]) {
    for (const { level, x, y } of views) {
      const k = LEVELS[level].apu, w = cam.W / cam.s / 2, h = cam.H / cam.s / 2;
      for (let ty = Math.max(0, Math.floor((y * k - h) / TILE)); ty * TILE < y * k + h; ty++)
        for (let tx = Math.max(0, Math.floor((x * k - w) / TILE)); tx * TILE < x * k + w; tx++) {
          const key = tileKey(level, tx, ty);
          if (this.foreseen.has(key)) continue;
          this.foreseen.add(key);
          if (!this.tiles.has(key)) this.later.push(key);
        }
    }
  }
  get(level: LevelN, tx: number, ty: number): Tile | undefined {
    return this.tiles.get(tileKey(level, tx, ty));
  }
  /** the map's own pixel at an art pixel of a level */
  groundAt(level: LevelN, x: number, y: number): number {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE), t = this.get(level, tx, ty);
    return t ? t.px[(y - ty * TILE) * TILE + x - tx * TILE] : OPEN_GROUND;
  }
  /** The tiles on screen now; asks for the ones that are missing or out of date, and for the ring just off screen. */
  onScreen(cam: Camera): { tx: number; ty: number; tile: Tile }[] {
    const [cx, cy] = cam.corner, k = TILE * cam.s;
    const tx0 = Math.floor(cx / k), ty0 = Math.floor(cy / k), tx1 = Math.floor((cx + cam.W - 1) / k), ty1 = Math.floor((cy + cam.H - 1) / k);
    const maxTx = Math.ceil((cam.mapW * cam.apu) / TILE) - 1, maxTy = Math.ceil((cam.mapH * cam.apu) / TILE) - 1;
    const out: { tx: number; ty: number; tile: Tile }[] = [], want: [number, string, string | null][] = [];
    for (let ty = Math.max(0, ty0 - 1); ty <= Math.min(maxTy, ty1 + 1); ty++)
      for (let tx = Math.max(0, tx0 - 1); tx <= Math.min(maxTx, tx1 + 1); tx++) {
        const key = tileKey(cam.level, tx, ty), tile = this.tiles.get(key), seen = tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1;
        if (tile) {
          this.tiles.delete(key);
          this.tiles.set(key, tile); // most recently used last
          if (seen) out.push({ tx, ty, tile });
        }
        want.push([(seen ? 0 : 1000) + (tile ? 500 : 0) + Math.hypot(tx - (tx0 + tx1) / 2, ty - (ty0 + ty1) / 2), key, tile?.sign ?? null]);
      }
    this.later = this.later.filter((key) => !this.tiles.has(key));
    const now = want.sort((a, b) => a[0] - b[0]).map(([, key, sign]) => [key, sign] as [string, string | null]), had = new Set(now.map((n) => n[0]));
    const list = [...now, ...this.later.filter((key) => !had.has(key)).map((key) => [key, null] as [string, null])], sign = `${this.changes}|${list.map((l) => l.join()).join(";")}`;
    if (sign !== this.asked) {
      this.asked = sign;
      this.send({ type: "want", tiles: list });
    }
    return out;
  }
  close() {
    this.closed = true;
    this.worker.terminate();
    for (const t of this.tiles.values()) drop(t);
    this.tiles.clear();
  }
}
