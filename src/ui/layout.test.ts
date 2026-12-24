import { describe, expect, it } from "vitest";
import { layoutFor, NOTE_H, tagTop, type Box } from "./layout";

// every screen the game must work on, in points (CLAUDE.md), with what the edges take up
const SCREENS: [string, number, number, number, number][] = [
  ["iPhone SE", 375, 667, 2, 0],
  ["iPhone", 390, 844, 3, 34],
  ["iPhone in Safari", 390, 664, 3, 0],
  ["big iPhone", 440, 956, 3, 34],
  ["iPad upright", 820, 1180, 2, 20],
  ["iPad mini upright", 744, 1133, 2, 20],
  ["iPad on its side", 1180, 820, 2, 20],
  ["iPad mini on its side", 1133, 744, 2, 20],
  ["big iPad on its side", 1366, 1024, 2, 20],
];
const apart = (a: Box, b: Box) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe.each(SCREENS)("the interface on an %s", (_name, w, h, dpr, bottom) => {
  const l = layoutFor(w, h, dpr, { bottom, left: 0 }), n = l.tags.w * 3 + l.tags.gap * 2;
  const tags: Box = { x: l.tags.x, y: tagTop(l), w: n, h: l.tags.h + 2 };
  const note: Box = { x: l.note.x, y: l.note.foot - NOTE_H, w: l.note.w, h: NOTE_H + 2 };
  const faces = l.faces.map((f) => ({ ...f, h: 53 })); // with the name and job under each
  const all: Box[] = [...faces, l.home, l.big, tags, note, l.day];

  it("keeps everything on the screen, and nothing on top of anything else", () => {
    for (const b of all) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect((b.x + b.w) * l.u).toBeLessThanOrEqual(w + 2);
      expect((b.y + b.h) * l.u).toBeLessThanOrEqual(h + 2);
    }
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(apart(a, b), JSON.stringify([a, b])).toBe(true)));
  });

  it("has nothing to press smaller than a fingertip", () => {
    for (const b of [...faces, l.home, l.big, { ...tags, w: l.tags.w }]) expect(Math.min(b.w, b.h) * l.u).toBeGreaterThanOrEqual(44);
  });

  it("leaves most of the screen to the map, and says how much it covers", () => {
    const { left, right, top, bottom: under } = l.covered;
    expect(((w - left - right) * (h - top - under)) / (w * h)).toBeGreaterThan(0.65);
    expect(under).toBeCloseTo((l.h - l.day.y + 1) * l.u, 6);
  });

  it("keeps the map's credit clear of the home bar's edge", () => {
    expect((l.credit.y + 7) * l.u).toBeLessThanOrEqual(h);
  });
});
