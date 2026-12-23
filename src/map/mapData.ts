// The map file for a start (public/maps/NAME.json, made by tools/map/build_map.py), and the shape the game reads
// it into. Coordinates are map units, 2 to the metre, from the map's top-left corner.

export interface RawMap {
  name: string;
  units_per_metre: number;
  w: number; // tenths of a unit
  h: number;
  chunk: number;
  origin: { lon: number; lat: number };
  start: [number, number];
  credit: string;
  ground: { x: number; y: number; l: [string, number[][][]][] }[];
  pieces: RawPiece[];
}

export interface RawPiece {
  r: number[][]; // rings, flat x,y pairs in tenths of a unit; the first is the outline, the rest holes
  L: number; // how far the roof is lifted above the ground, in units
  w: string; // wall colour
  k: 0 | 1 | 2; // roof: flat, red tile, grey slate
  f?: number; // flat roof tone (dust ramp)
  ac?: [number, number]; // a dead air-conditioning box on a flat roof
  n?: [number, number]; // the normal of a pitched roof's lit slope, thousandths
  c?: [number, number]; // a pitched roof's centre
  s?: [0 | 1, string]; // a shop: shuttered or glass, and its fascia colour
}

export type GroundKind = "green" | "water" | "park" | "pave" | "ped" | "road";

export interface Poly {
  rings: Float64Array[]; // each ring x,y,x,y... in units
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Piece extends Poly {
  index: number; // far to near: the order pieces are drawn in
  lift: number;
  wall: string;
  roof: 0 | 1 | 2;
  flat: number;
  ac: [number, number] | null;
  normal: [number, number];
  centre: [number, number];
  shop: { shut: boolean; fascia: string } | null;
}

export interface GameMap {
  name: string;
  w: number; // units
  h: number;
  start: [number, number];
  credit: string;
  chunk: number; // units
  chunksX: number;
  ground: Map<number, { kind: GroundKind; polys: Poly[] }[]>; // by chunk index cy * chunksX + cx
  pieces: Piece[];
  bucket: number; // units
  bucketsX: number;
  buckets: Map<number, number[]>; // piece indices whose drawn area may reach each bucket
}

function toPoly(rings: number[][]): Poly {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const out = rings.map((r) => {
    const a = new Float64Array(r.length);
    for (let i = 0; i < r.length; i += 2) {
      const x = r[i] / 10, y = r[i + 1] / 10;
      a[i] = x;
      a[i + 1] = y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    return a;
  });
  return { rings: out, x0, y0, x1, y1 };
}

/** How far below and to the right of its outline a piece can draw: its wall, its shadow. */
export function reach(lift: number): { right: number; down: number } {
  return { right: Math.max(1, lift * 0.5) + 1, down: lift + 2 };
}

export function readMap(raw: RawMap): GameMap {
  const chunk = raw.chunk / 10;
  const w = raw.w / 10, h = raw.h / 10;
  const chunksX = Math.ceil(w / chunk);
  const ground = new Map<number, { kind: GroundKind; polys: Poly[] }[]>();
  for (const c of raw.ground) {
    ground.set(c.y * chunksX + c.x, c.l.map(([kind, polys]) => ({ kind: kind as GroundKind, polys: polys.map(toPoly) })));
  }
  const pieces: Piece[] = raw.pieces.map((p, index) => ({
    ...toPoly(p.r),
    index,
    lift: p.L,
    wall: p.w,
    roof: p.k,
    flat: p.f ?? 2,
    ac: p.ac ? [p.ac[0] / 10, p.ac[1] / 10] : null,
    normal: p.n ? [p.n[0] / 1000, p.n[1] / 1000] : [0, 0],
    centre: p.c ? [p.c[0] / 10, p.c[1] / 10] : [0, 0],
    shop: p.s ? { shut: p.s[0] === 1, fascia: p.s[1] } : null,
  }));
  const bucket = 64;
  const bucketsX = Math.ceil(w / bucket);
  const buckets = new Map<number, number[]>();
  for (const p of pieces) {
    const r = reach(p.lift);
    const bx0 = Math.max(0, Math.floor(p.x0 / bucket)), bx1 = Math.floor((p.x1 + r.right) / bucket);
    const by0 = Math.max(0, Math.floor(p.y0 / bucket)), by1 = Math.floor((p.y1 + r.down) / bucket);
    for (let by = by0; by <= by1; by++)
      for (let bx = bx0; bx <= bx1; bx++) {
        const k = by * bucketsX + bx;
        let list = buckets.get(k);
        if (!list) buckets.set(k, (list = []));
        list.push(p.index);
      }
  }
  return { name: raw.name, w, h, start: [raw.start[0] / 10, raw.start[1] / 10], credit: raw.credit, chunk, chunksX, ground, pieces, bucket, bucketsX, buckets };
}
