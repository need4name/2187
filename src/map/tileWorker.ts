// Draws map tiles away from the screen's own thread, so dragging stays smooth while new tiles are made.
// The screen sends the tiles it wants, nearest first; the worker draws them one at a time, checking for a newer
// list between tiles, and sends each back as raw pixels: in full colour, and as it's remembered.
import { longAgo, markNests, remembered } from "../street/marks";
import { layHome } from "../street/yard";
import { readMap, type GameMap, type RawMap } from "./mapData";
import { LEVELS, renderTile, TILE, type LevelN } from "./render";
import type { FromWorker, ToWorker } from "./tiles";

let map: GameMap | null = null;
let queue: string[] = [];
let known: string[] = [];
let busy = false;

const post = (m: FromWorker, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

function work() {
  if (!map || queue.length === 0) {
    busy = false;
    return;
  }
  busy = true;
  const key = queue.shift()!;
  const [n, tx, ty] = key.split("/").map(Number), lv = LEVELS[n as LevelN];
  const px = renderTile(map, lv, tx, ty);
  layHome(px, map, lv, tx, ty, TILE);
  const nests = markNests(px, map, lv, tx, ty, TILE, known);
  const memory = px.map(lv.far ? longAgo : remembered);
  const pixels = px.buffer as ArrayBuffer;
  post({ type: "tile", key, nests, known: nests.filter((n) => known.includes(n)).join(), pixels, memory: memory.buffer as ArrayBuffer }, [pixels, memory.buffer as ArrayBuffer]);
  setTimeout(work, 0); // let a newer list of wanted tiles arrive between tiles
}

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === "load") {
    try {
      const res = await fetch(m.url);
      if (!res.ok) throw new Error(`could not load the map (${res.status})`);
      map = readMap((await res.json()) as RawMap);
      post({ type: "ready", w: map.w, h: map.h, start: map.start, credit: map.credit });
      if (!busy) work();
    } catch (err) {
      post({ type: "error", message: err instanceof Error ? err.message : String(err) });
    }
  } else if (m.type === "want") {
    queue = m.tiles;
    known = m.known;
    if (!busy) work();
  }
};
