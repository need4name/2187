import { describe, expect, it } from "vitest";
import { sightOver, type Round, type Trail } from "./sight";

const W = 120, H = 90;
const over = (rounds: Round[], trail: Trail | null = null) => {
  const px = new Uint32Array(W * H).fill(7);
  sightOver(px, W, H, rounds, 4, trail);
  return (x: number, y: number) => px[y * W + x] >>> 24;
};

describe("what they can see", () => {
  it("is all there close by, falls away in two hard steps, and then there's nothing", () => {
    const see = over([{ x: 60, y: 45, r: 20 }]), along = Array.from({ length: 40 }, (_, k) => see(60 + k, 45));
    expect(along[0]).toBe(255);
    expect([...new Set(along)]).toEqual([255, 158, 77, 0]);
    expect(along.indexOf(158)).toBe(21);
    expect(along.filter((v) => v === 158)).toHaveLength(4);
    expect(along.filter((v) => v === 77)).toHaveLength(4);
  });

  it("never comes to a point at the top, bottom or sides", () => {
    for (const r of [20, 25.5, 40]) {
      const see = over([{ x: 60, y: 45, r }]), top = 45 - Math.floor(r);
      let wide = 0;
      for (let x = 0; x < W; x++) if (see(x, top) === 255) wide++;
      expect(wide).toBeGreaterThan(3);
    }
  });

  it("shows the brighter of two rounds where they meet", () => {
    const a = { x: 40, y: 45, r: 20 }, b = { x: 70, y: 45, r: 20 }, see = over([a, b]), [one, two] = [over([a]), over([b])];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) expect(see(x, y)).toBe(Math.max(one(x, y), two(x, y)));
  });

  it("keeps the way they came half lit, and never dims what they can see now", () => {
    const see = over([{ x: 90, y: 45, r: 12 }], { line: [[10, 45], [90, 45]], r: 10 });
    expect(see(20, 45)).toBe(84);
    expect(see(20, 34)).toBe(42);
    expect(see(20, 5)).toBe(0);
    expect(see(90, 45)).toBe(255);
  });
});
