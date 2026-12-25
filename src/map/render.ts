// Drawing one square tile of the map at one zoom level, the way the agreed map cards are drawn (bible 9.7, 14.1):
// sun-bleached ground, roads with a kerb's edge, pale pavements and paved walking streets, then every building
// far to near, its wall hanging below its roof, its shadow one palette step darker down and to the right.
// A tile only ever looks at whole-map pixel positions, so neighbouring tiles always meet without a seam.
// Pure: map and tile in, pixels out.
import { cracked, dipsIn, DRESS, type Dress, type Wears } from "./dress";
import { col, darker, shift } from "./palette";
import { fillMask, fillRings } from "./raster";
import { renderFar } from "./far";
import { reach, type GameMap, type GroundKind, type Piece } from "./mapData";

export type LevelN = 1 | 2 | 3 | 4 | 5;
export interface Level {
  n: LevelN;
  apu: number; // art pixels per map unit (2 units to the metre): 8 = 16 px a metre, 2 = 4 px a metre
  lw: number; // one art pixel in units: the thinnest line
  detail: boolean; // the building view's extra detail
  far: boolean; // seen from high above: whole blocks and even roofs (far.ts)
}

export const LEVELS: Record<LevelN, Level> = {
  1: { n: 1, apu: 8, lw: 0.125, detail: true, far: false }, // the building view
  2: { n: 2, apu: 2, lw: 0.5, detail: false, far: false }, // the street view (the normal view)
  3: { n: 3, apu: 1, lw: 1, detail: false, far: false }, // the whole of your camp
  4: { n: 4, apu: 0.5, lw: 2, detail: false, far: true }, // the streets round it
  5: { n: 5, apu: 0.25, lw: 4, detail: false, far: true }, // the town
};

export const TILE = 256;
/** A wall is drawn at most this many units tall (four floors), so a tower never hides the street behind it (14.1). */
export const WALL_CAP = 5;

const C = {
  open: col("sand:3"),
  green: col("sand:2"),
  water: col("sea:2"),
  park: col("dust:2"),
  pave: col("sand:4"),
  ped: col("dust:5"),
  road: col("dust:1"),
  kerb: col("dust:0"),
  ink1: col("ink:1"),
};
const GROUND_ORDER: GroundKind[] = ["green", "water", "park", "pave", "ped"];
const ROOF = {
  1: { ramp: "brick", dark: 2, lit: 4, ridge: col("sand:4"), edge: col("brick:1") }, // red tile
  2: { ramp: "dust", dark: 1, lit: 3, ridge: col("dust:5"), edge: col("dust:0") }, // grey slate
} as const;

let scratch = new Uint8Array(1 << 16);
function mask(n: number): Uint8Array {
  if (scratch.length < n) scratch = new Uint8Array(n * 2);
  scratch.fill(0, 0, n);
  return scratch;
}

// stand-ins in the ground's pixels for things that only take a colour once it's dressed: they're no colour of their own
const GUTTER = 1, DIP = 2, RIM = 3, CRACK = 4;
/** Ground for a window of pixels (global position ox, oy; size w × h). `bare` = as if nobody had ever laid a path on it. */
export function drawGround(map: GameMap, lv: Level, ox: number, oy: number, w: number, h: number, bare = false, wears: Wears | null = null): Uint32Array {
  const g = new Uint32Array(w * h).fill(C.open);
  const kerbOff = Math.max(lv.lw, 0.5); // the kerb's face shows below a road's edge, on the pavement
  const ux0 = ox / lv.apu, uy0 = oy / lv.apu - kerbOff, ux1 = (ox + w) / lv.apu, uy1 = (oy + h) / lv.apu;
  const chunks: { kind: GroundKind; polys: { rings: Float64Array[] }[] }[][] = [];
  for (let cy = Math.max(0, Math.floor(uy0 / map.chunk)); cy <= Math.floor(uy1 / map.chunk); cy++)
    for (let cx = Math.max(0, Math.floor(ux0 / map.chunk)); cx <= Math.min(map.chunksX - 1, Math.floor(ux1 / map.chunk)); cx++) {
      const c = map.ground.get(cy * map.chunksX + cx);
      if (c) chunks.push(c);
    }
  const paint = (kind: GroundKind, colour: number) => {
    for (const c of chunks)
      for (const layer of c)
        if (layer.kind === kind)
          for (const p of layer.polys) fillRings(p.rings, lv.apu, ox, oy, w, h, (row, a, b) => g.fill(colour, row * w + a, row * w + b));
  };
  for (const kind of GROUND_ORDER) if (!bare || (kind !== "pave" && kind !== "ped")) paint(kind, C[kind]);
  // the kerb's face: the road's shape moved down, kept only where it lands on pavement or paving
  for (const c of chunks)
    for (const layer of c)
      if (layer.kind === "road")
        for (const p of layer.polys)
          fillRings(p.rings, lv.apu, ox, oy, w, h, (row, a, b) => {
            for (let i = row * w + a; i < row * w + b; i++) if (g[i] === C.pave || g[i] === C.ped) g[i] = C.kerb;
          }, 0, kerbOff);
  paint("road", wears?.gutter != null ? GUTTER : C.road);
  // whatever lies along a road's far edge: the road's shape moved down covers all of it but that
  if (wears?.gutter != null)
    for (const c of chunks)
      for (const layer of c)
        if (layer.kind === "road")
          for (const p of layer.polys)
            fillRings(p.rings, lv.apu, ox, oy, w, h, (row, a, b) => {
              for (let i = row * w + a; i < row * w + b; i++) if (g[i] === GUTTER) g[i] = C.road;
            }, 0, kerbOff);
  if (wears?.dip) dips(g, lv, ox, oy, w, h, wears.dip);
  return g;
}
/** Where water lies in winter, green comes in spring and the mud cracks in summer: always the same dips, never neat ovals. */
function dips(g: Uint32Array, lv: Level, ox: number, oy: number, w: number, h: number, wears: NonNullable<Wears["dip"]>) {
  const k = lv.apu, fine = Math.max(1, k / 2); // the cracks are drawn at the street view's pixels
  for (const d of dipsIn(ox / k, oy / k, (ox + w) / k, (oy + h) / k)) {
    const rx = d.rx * wears.size * k, ry = Math.max(0.8, d.ry * wears.size * k), parts = [[0, 0, 1], [0.5, 0.42, 0.7], [-0.45, 0.32, 0.62]].map(([a, b, f]) => [d.x * k + rx * a, d.y * k + ry * b, rx * f, ry * f]);
    const in_ = (x: number, y: number) => parts.some(([cx, cy, a, b]) => ((x + 0.5 - cx) / a) ** 2 + ((y + 0.5 - cy) / b) ** 2 <= 1);
    for (let y = Math.max(oy, Math.floor(d.y * k - ry - 1)); y < Math.min(oy + h, d.y * k + ry * 1.2 + 1); y++)
      for (let x = Math.max(ox, Math.floor(d.x * k - rx * 1.1 - 1)); x < Math.min(ox + w, d.x * k + rx * 1.25 + 1); x++) {
        const i = (y - oy) * w + x - ox;
        if ((g[i] !== C.open && g[i] !== C.green) || !in_(x, y)) continue;
        g[i] = !in_(x, y - 1) ? RIM : wears.cracks != null && !lv.far && cracked(Math.floor(x / fine), Math.floor(y / fine)) ? CRACK : DIP;
      }
  }
}
/** What each colour of plain ground turns into. */
function covers(wears: Wears): Map<number, number> {
  const G = wears.ground;
  return new Map([[C.open, wears.open], [C.green, G.green], [C.water, G.water], [C.park, G.park], [C.pave, G.pave], [C.ped, G.ped], [C.road, wears.road], [C.kerb, wears.kerb], [GUTTER, wears.gutter ?? wears.road], [DIP, wears.dip?.fill ?? 0], [RIM, wears.dip?.rim ?? 0], [CRACK, wears.dip?.cracks ?? 0]]);
}
/** Ground, as it is at this time of year. */
export function dressGround(g: Uint32Array, wears: Wears) {
  const to = covers(wears);
  for (let i = 0; i < g.length; i++) g[i] = to.get(g[i]) ?? g[i];
}

/** Every piece of building that could show in a tile, or within so many units of it, far to near. */
export function candidates(map: GameMap, lv: Level, ox: number, oy: number, size: number, more = 0): Piece[] {
  const ux0 = ox / lv.apu - more, uy0 = oy / lv.apu - more, ux1 = (ox + size) / lv.apu + more, uy1 = (oy + size) / lv.apu + more;
  const seen = new Set<number>();
  for (let by = Math.max(0, Math.floor(uy0 / map.bucket)); by <= Math.floor(uy1 / map.bucket); by++)
    for (let bx = Math.max(0, Math.floor(ux0 / map.bucket)); bx <= Math.min(map.bucketsX - 1, Math.floor(ux1 / map.bucket)); bx++)
      for (const i of map.buckets.get(by * map.bucketsX + bx) ?? []) seen.add(i);
  return [...seen].sort((a, b) => a - b).map((i) => map.pieces[i]);
}

/** One tile of the map: TILE × TILE pixels, row by row, as 32-bit RGBA. */
export function renderTile(map: GameMap, lv: Level, tx: number, ty: number, size = TILE, dress: Dress = "plain"): Uint32Array {
  const wears = DRESS[dress], white = wears.roof;
  if (lv.far) return renderFar(map, lv, tx, ty, size, wears);
  const S = size, apu = lv.apu;
  const ox = tx * S, oy = ty * S;
  // the ground, with a few rows to spare below so a shop front can see the pavement under it
  const spare = 2 * apu + 2;
  const ground = drawGround(map, lv, ox, oy, S, S + spare, false, wears);
  const isWalk = (x: number, y: number) => {
    const v = ground[y * S + x];
    return v === C.pave || v === C.ped;
  };
  const top = new Uint32Array(S * S);
  const topLift = new Float32Array(S * S);
  const shadow = new Float32Array(S * S); // the lift of the tallest building whose shadow falls here
  const contact = new Uint8Array(S * S); // the thin dark line where a wall meets the ground (building view)
  const pieces = candidates(map, lv, ox, oy, S);

  // shadows: each building's outline swept down and to the right, as far as its height throws it
  for (const p of pieces) {
    const dx = Math.max(1, p.lift * 0.5), dy = p.lift + 1;
    const mark = (row: number, a: number, b: number) => {
      for (let i = row * S + a; i < row * S + b; i++) if (shadow[i] < p.lift) shadow[i] = p.lift;
    };
    fillRings(p.rings, apu, ox, oy, S, S, mark);
    fillRings(p.rings, apu, ox, oy, S, S, mark, dx, dy);
    for (const r of p.rings) {
      const n = r.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ax = r[2 * i], ay = r[2 * i + 1], bx = r[2 * j], by = r[2 * j + 1];
        const quad = new Float64Array([ax, ay, bx, by, bx + dx, by + dy, ax + dx, ay + dy]);
        fillRings([quad], apu, ox, oy, S, S, mark);
      }
    }
  }

  // buildings, far to near
  const contactPx = lv.detail ? Math.round(0.28 * apu) : 0;
  for (const p of pieces) {
    const L = p.lift, Lw = Math.min(L, WALL_CAP);
    const LwPx = Math.round(Lw * apu);
    const k = Math.round(Math.max(lv.lw, lv.detail ? 0.6 : 1.0) * apu); // a flat roof's raised edge
    const r = reach(L);
    // the window of the roof's mask we need: the tile, widened by everything that looks at neighbouring pixels
    const rx0 = Math.max(Math.floor(p.x0 * apu) - 1, ox - k - 2);
    const rx1 = Math.min(Math.ceil(p.x1 * apu) + 1, ox + S + k + 2);
    const ry0 = Math.max(Math.floor(p.y0 * apu) - 1, oy - LwPx - contactPx - k - 2);
    const ry1 = Math.min(Math.ceil(p.y1 * apu) + 1, oy + S + k + 2);
    if (rx1 <= rx0 || ry1 <= ry0) continue;
    if (p.y0 * apu > oy + S || (p.y1 + r.down) * apu < oy || p.x0 * apu > ox + S || p.x1 * apu < ox - 1) continue;
    const rw = rx1 - rx0, rh = ry1 - ry0;
    const M = mask(rw * rh);
    fillMask(p.rings, apu, rx0, ry0, rw, rh, M);
    const m = (gx: number, gy: number) => (gx < rx0 || gx >= rx1 || gy < ry0 || gy >= ry1 ? 0 : M[(gy - ry0) * rw + (gx - rx0)]);

    // the wall: every pixel within the wall's height below the roof's lower edges
    const wall = col(p.wall), wallDark = shift(p.wall, -1);
    const shopGlass = p.shop ? (p.shop.shut ? -1 : C.ink1) : 0;
    const fascia = p.shop ? col(p.shop.fascia) : 0;
    const cx0 = Math.max(ox, rx0), cx1 = Math.min(ox + S, rx1);
    const cyEnd = Math.min(oy + S, ry1 + LwPx + contactPx);
    for (let gx = cx0; gx < cx1; gx++) {
      let lastRoof = -1e9;
      for (let gy = ry0; gy < cyEnd; gy++) {
        if (m(gx, gy)) {
          lastRoof = gy;
          continue;
        }
        const i = gy - lastRoof; // 1 = the wall's top row
        if (i > LwPx + contactPx || gy < oy) continue;
        const t = (gy - oy) * S + (gx - ox);
        if (i > LwPx) {
          contact[t] = 1;
          continue;
        }
        let c = wall;
        if (i > (Lw - 1) * apu) {
          c = wallDark; // the lowest course, in shade
          if (p.shop && isWalk(gx - ox, gy - oy + (LwPx - i) + 1)) {
            c = shopGlass === -1 ? shutter(lv, gx, gy) : shopGlass; // dark glass, or a shutter pulled down
          }
        } else if (p.shop && Lw >= 3 && i > (Lw - 2) * apu && isWalk(gx - ox, gy - oy + apu + (LwPx - i - apu) + 1)) {
          c = fascia; // the shop's sign board above its window
        } else if (Lw >= 4 && i > apu && i <= 2 * apu && Math.floor(gx / apu) % 3 >= 1) {
          c = wallDark; // upper windows
        }
        top[t] = c;
        topLift[t] = L;
      }
    }

    // the roof
    const y0 = Math.max(oy, ry0), y1 = Math.min(oy + S, ry1);
    const kd = Math.round(k * 0.7071);
    for (let gy = y0; gy < y1; gy++)
      for (let gx = cx0; gx < cx1; gx++) {
        if (!m(gx, gy)) continue;
        const t = (gy - oy) * S + (gx - ox);
        let c: number;
        if (p.roof === 0) {
          const f = p.flat;
          const inner = m(gx - k, gy) && m(gx + k, gy) && m(gx, gy - k) && m(gx, gy + k) &&
            m(gx - kd, gy - kd) && m(gx + kd, gy - kd) && m(gx - kd, gy + kd) && m(gx + kd, gy + kd);
          c = white ? (inner ? white.flat : white.lit) : inner ? col(`dust:${f}`) : col(`dust:${f + 1}`);
          if (!m(gx, gy + k)) c = white ? white.edge : col(`dust:${f - 1}`); // the edge facing down the screen, in its own shade
        } else {
          const R = ROOF[p.roof];
          const ux = (gx + 0.5) / apu, uy = (gy + 0.5) / apu;
          const sd = (ux - p.centre[0]) * p.normal[0] + (uy - p.centre[1]) * p.normal[1];
          c = white ? (sd > 0 ? white.lit : white.dark) : sd > 0 ? col(`${R.ramp}:${R.lit}`) : col(`${R.ramp}:${R.dark}`);
          if (lv.detail && !white) {
            // courses of tiles or slates, faint, parallel to the ridge
            const hw = Math.max(0.09, lv.lw / 2);
            const kk = Math.round(Math.abs(sd) / 0.9);
            if (kk >= 1 && kk <= 11 && Math.abs(Math.abs(sd) - kk * 0.9) <= hw)
              c = sd > 0 ? col(`${R.ramp}:${R.lit - 1}`) : col(`${R.ramp}:${Math.max(0, R.dark - 1)}`);
          }
          if (Math.abs(sd) <= Math.max(lv.lw / 2, lv.detail ? 0.35 : 0.8)) c = white ? white.ridge : R.ridge;
          if (!m(gx - 1, gy) || !m(gx + 1, gy) || !m(gx, gy - 1) || !m(gx, gy + 1)) c = white ? white.edge : R.edge; // where one roof meets the next
        }
        if (wears.glare !== null && !m(gx, gy - 1)) c = wears.glare;
        top[t] = c;
        topLift[t] = L;
      }
    if (p.roof === 0 && p.ac) {
      // a dead air-conditioning box
      const [bx, by] = p.ac;
      const box = (x0: number, y0b: number, x1: number, y1b: number, colour: number) => {
        const r0 = new Float64Array([x0, y0b, x1, y0b, x1, y1b, x0, y1b]);
        fillRings([r0], apu, ox, oy, S, S, (row, a, b) => {
          for (let i = row * S + a; i < row * S + b; i++) {
            top[i] = colour;
            topLift[i] = L;
          }
        });
      };
      box(bx, by, bx + 3, by + 1.4, col("dust:4"));
      box(bx, by + 1.4, bx + 3, by + 2, col("dust:1"));
    }
  }

  // put it together: the ground under shadow one step darker; roofs and walls darker only under a taller
  // building's shadow (its own never darkens it)
  const out = new Uint32Array(S * S), changes = wears.top !== DRESS.plain.top;
  if (dress !== "plain") dressGround(ground, wears);
  for (let i = 0; i < S * S; i++) {
    if (top[i] !== 0) {
      if (changes) top[i] = wears.top(top[i]);
      out[i] = shadow[i] > topLift[i] + 1 ? darker(top[i]) : top[i];
    } else {
      let c = ground[i];
      if (shadow[i] > 0) c = darker(c);
      if (contact[i]) c = darker(c);
      out[i] = c;
    }
  }
  return out;
}

const SHUT = { light: col("dust:3"), dark: col("dust:2") };
function shutter(lv: Level, gx: number, gy: number): number {
  if (lv.detail) return ((gy / lv.apu) % 0.5) >= 0.33 ? SHUT.dark : SHUT.light; // slats across
  return Math.floor(gx / lv.apu) % 2 === 0 ? SHUT.dark : SHUT.light;
}
