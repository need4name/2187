import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import scene from "../content/street/bromsgrove.json";
import { readMap } from "../map/mapData";
import { col } from "../map/palette";
import { LEVELS, renderTile } from "../map/render";
import { markNests, pieceAt, remembered } from "./marks";

const map = readMap(JSON.parse(new TextDecoder().decode(readFileSync("public/maps/marlbrook.json"))));
const light = (px: number) => (px & 255) * 0.299 + ((px >>> 8) & 255) * 0.587 + ((px >>> 16) & 255) * 0.114;

describe("a nest from outside", () => {
  const known = scene.nests.map((n) => n.id);
  const draw = (n: 1 | 2, tx: number, ty: number, size: number, who = known) => {
    const px = renderTile(map, LEVELS[n], tx, ty, size), nests = markNests(px, map, LEVELS[n], tx, ty, size, who);
    return { px, nests };
  };
  const [dx, dy] = scene.nests.find((n) => n.id === "hall")!.door;

  it("looks the same whether it's drawn on one big tile or four small ones", () => {
    for (const n of [1, 2] as const) {
      const size = 128, bx = Math.floor((dx * LEVELS[n].apu) / size), by = Math.floor((dy * LEVELS[n].apu) / size), big = draw(n, bx, by, size).px;
      for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const part = draw(n, bx * 2 + qx, by * 2 + qy, 64).px;
        let diff = 0;
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (part[y * 64 + x] !== big[(y + qy * 64) * 128 + x + qx * 64]) diff++;
        expect(diff).toBe(0);
      }
    }
  });

  it("wears the ground outside its door, and tints its roof only once they know", () => {
    const size = 256, a = LEVELS[2].apu, tx = Math.floor((dx * a) / size), ty = Math.floor((dy * a) / size);
    const plain = renderTile(map, LEVELS[2], tx, ty, size), unknown = draw(2, tx, ty, size, []), told = draw(2, tx, ty, size);
    expect(unknown.nests).toContain("hall");
    const changed = (p: Uint32Array) => p.reduce((n, c, i) => n + (c !== plain[i] ? 1 : 0), 0);
    expect(changed(unknown.px)).toBeGreaterThan(200);
    expect(changed(told.px)).toBeGreaterThan(changed(unknown.px) + 200);
    // everything it does to the ground makes it darker
    unknown.px.forEach((c, i) => c !== plain[i] && expect(light(c)).toBeLessThan(light(plain[i])));
  });

  it("is a real building, and so is every place with a sign", () => {
    for (const n of scene.nests) expect(pieceAt(map, n.inside[0], n.inside[1])).not.toBeNull();
    for (const p of scene.places) expect(pieceAt(map, p.stand[0], p.stand[1])).toBeNull();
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
