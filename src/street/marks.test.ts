import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { markDoors } from "../camp/doors";
import type { Scenery } from "../camp/look";
import { readMap } from "../map/mapData";
import { col } from "../map/palette";
import { LEVELS, renderTile } from "../map/render";
import { PLACE, PLACES } from "../world/content";
import { pieceAt, remembered } from "./marks";

const map = readMap(JSON.parse(new TextDecoder().decode(readFileSync("public/maps/marlbrook.json"))));
const light = (px: number) => (px & 255) * 0.299 + ((px >>> 8) & 255) * 0.587 + ((px >>> 16) & 255) * 0.114;

describe("a door from outside", () => {
  type Door = Scenery["doors"][number];
  const door = (id: string, dead: boolean): Door => ({ x: PLACE[id].door[0], y: PLACE[id].door[1], out: PLACE[id].out, dead });
  const draw = (n: 1 | 2 | 3, tx: number, ty: number, size: number, doors: Door[]) => {
    const px = renderTile(map, LEVELS[n], tx, ty, size);
    markDoors(px, map, LEVELS[n], tx, ty, size, doors);
    return px;
  };
  const some = PLACES.filter((p) => p.out[1] > 0.4).slice(0, 6).map((p) => p.id);

  it("looks the same whether it's drawn on one big tile or four small ones", () => {
    for (const id of some)
      for (const n of [1, 2, 3] as const) {
        const d = door(id, true), size = 128, bx = Math.floor((d.x * LEVELS[n].apu) / size), by = Math.floor((d.y * LEVELS[n].apu) / size), big = draw(n, bx, by, size, [d]);
        for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const part = draw(n, bx * 2 + qx, by * 2 + qy, 64, [d]);
          let off = 0;
          for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (part[y * 64 + x] !== big[(y + qy * 64) * 128 + x + qx * 64]) off++;
          expect(off, `${id} from ${n}`).toBe(0);
        }
      }
  });
  it("shows feet have been there: a little where your people have been in, far more where the dead come and go", () => {
    for (const id of some) {
      const size = 256, { apu } = LEVELS[2], d = door(id, true), tx = Math.floor((d.x * apu) / size), ty = Math.floor((d.y * apu) / size), plain = renderTile(map, LEVELS[2], tx, ty, size);
      const changed = (p: Uint32Array) => p.reduce((n, c, i) => n + (c !== plain[i] ? 1 : 0), 0), yours = draw(2, tx, ty, size, [door(id, false)]), theirs = draw(2, tx, ty, size, [d]);
      expect(changed(yours), id).toBeGreaterThan(20);
      expect(changed(theirs), id).toBeGreaterThan(changed(yours) * 1.5);
      // everything feet do to the ground makes it darker
      for (const p of [yours, theirs]) p.forEach((c, i) => c !== plain[i] && expect(light(c)).toBeLessThan(light(plain[i])));
    }
  });
  it("is on a real building, with somewhere to stand outside it, at every place there is to go", () => {
    for (const p of PLACES) {
      // (an allotment's only a gate)
      if (p.pieces.length) expect(pieceAt(map, p.door[0] - p.out[0] * 1.5, p.door[1] - p.out[1] * 1.5), p.id).not.toBeNull();
      expect(pieceAt(map, p.stand[0], p.stand[1]), p.id).toBeNull();
    }
  });
});

describe("what they remember", () => {
  it("is darker than what they see, with most of its colour gone, and keeps light and dark in order", () => {
    const some = ["dust:5", "sand:3", "brick:3", "rust:3", "olive:2", "ink:1"].map(col);
    const spread = (px: number) => Math.max(px & 255, (px >>> 8) & 255, (px >>> 16) & 255) - Math.min(px & 255, (px >>> 8) & 255, (px >>> 16) & 255);
    for (const c of some) {
      expect(light(remembered(c))).toBeLessThan(light(c));
      expect(spread(remembered(c))).toBeLessThanOrEqual(spread(c) * 0.3 + 1);
    }
    const order = (f: (c: number) => number) => some.map((_, i) => i).sort((p, q) => light(f(some[p])) - light(f(some[q])));
    expect(order(remembered)).toEqual(order((c) => c));
  });
});
