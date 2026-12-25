// Draws map tiles away from the screen's own thread, one at a time, nearest first, with everything on them that isn't on
// the map itself: camps, nests, doors. A tile that's already drawn is only drawn again when something on it changes.
import { layCamp, layPanels } from "../camp/draw";
import { markDoors } from "../camp/doors";
import { NOTHING, signed, type Scenery } from "../camp/look";
import { blown, DRESS } from "../map/dress";
import { readMap, type GameMap, type RawMap } from "../map/mapData";
import { fillRings } from "../map/raster";
import { LEVELS, renderTile, TILE, type Level, type LevelN } from "../map/render";
import { ashen, longAgo, remembered } from "../street/marks";
import type { FromTiles, ToTiles } from "./tiles";

let map: GameMap | null = null;
let queue: [string, string | null][] = [];
let look: Scenery = NOTHING;
let camps: { sign: string; short: string; box: number[] }[] = [];
let busy = false;

const post = (m: FromTiles, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};

/** Everything that's on a tile besides the map: which camps, nests and doors. */
function on(lv: Level, tx: number, ty: number) {
  const s = TILE / lv.apu, x0 = tx * s, y0 = ty * s, x1 = x0 + s, y1 = y0 + s, m = map!;
  const here = look.camps.map((c, i) => ({ c, ...camps[i] })).filter(({ box: b }) => b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0);
  const nests = look.nests.filter((i) => m.pieces[i] && m.pieces[i].x0 < x1 && m.pieces[i].x1 > x0 && m.pieces[i].y0 < y1 && m.pieces[i].y1 > y0);
  const doors = lv.n > 3 ? [] : look.doors.filter((d) => d.x > x0 - 50 && d.x < x1 + 50 && d.y > y0 - 50 && d.y < y1 + 50);
  return { here, nests, doors, sign: `${look.dress}${look.sky === "dust" ? "~" : ""}|${here.map((h) => h.short).join()}|${nests.join()}|${doors.map((d) => `${d.x}${d.dead ? "d" : ""}`).join()}` };
}

function work() {
  if (!map || queue.length === 0) {
    busy = false;
    return;
  }
  busy = true;
  const [key, had] = queue.shift()!, [n, tx, ty] = key.split("/").map(Number), lv = LEVELS[n as LevelN], { here, nests, doors, sign } = on(lv, tx, ty);
  if (sign !== had) {
    const px = renderTile(map, lv, tx, ty, TILE, look.dress);
    markDoors(px, map, lv, tx, ty, TILE, doors);
    for (const i of nests)
      fillRings(map.pieces[i].rings, lv.apu, tx * TILE, ty * TILE, TILE, TILE, (row, a, b) => {
        for (let k = row * TILE + a; k < row * TILE + b; k++) px[k] = ashen(px[k], lv.far);
      });
    // yours last, over anything it's grown into
    for (const { c, sign: s } of [...here].reverse()) {
      layCamp(px, map, lv, tx, ty, TILE, c, s, DRESS[look.dress]);
      layPanels(px, map, lv, tx, ty, TILE, c);
    }
    const memory = px.map(look.sky === "dust" ? blown : lv.far ? longAgo : remembered);
    post({ type: "tile", key, sign, pixels: px.buffer as ArrayBuffer, memory: memory.buffer as ArrayBuffer }, [px.buffer as ArrayBuffer, memory.buffer as ArrayBuffer]);
    setTimeout(work, 0); // let a newer list of wanted tiles arrive between tiles
  } else work();
}

self.onmessage = async (e: MessageEvent<ToTiles>) => {
  const m = e.data;
  if (m.type === "load") {
    try {
      const res = await fetch(m.url);
      if (!res.ok) throw new Error(`could not load the map (${res.status})`);
      map = readMap((await res.json()) as RawMap);
      post({ type: "ready", w: map.w, h: map.h, start: map.start, credit: map.credit });
    } catch (err) {
      post({ type: "error", message: err instanceof Error ? err.message : String(err) });
    }
  } else if (m.type === "scenery") {
    look = m.scenery;
    camps = look.camps.map((c) => {
      const s = signed(c);
      return { ...s, short: hash(s.sign) };
    });
  } else queue = m.tiles;
  if (!busy) work();
};
