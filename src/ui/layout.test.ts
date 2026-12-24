import { describe, expect, it } from "vitest";
import { BESIDE, layoutFor, NOTE_H, tagTop, type Box, type Kind } from "./layout";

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
  const shown = (kind: Kind) => {
    const l = layoutFor(w, h, dpr, { bottom, left: 0 }, kind), named = (b: Box): Box => ({ ...b, h: l.named }), side = l.shape === "side", n = l.tags.w * 3 + l.tags.gap * 2;
    const tags: Box = { x: l.tags.x, y: tagTop(l), w: n, h: l.tags.h + 2 }, note: Box = { x: l.note.x, y: l.note.foot - NOTE_H, w: l.note.w, h: NOTE_H + 2 }, low: Box = { ...note, y: l.note.low - NOTE_H };
    const stores = side ? [l.stores] : [], homeTile = named({ ...l.tiles.home, x: l.tiles.home.x - BESIDE, w: l.tiles.home.w + 2 * BESIDE });
    const press = {
      home: [l.big],
      plan: side ? [l.home, l.big] : [l.big],
      foot: [...l.faces.map(named), l.home, l.big, { ...tags, w: l.tags.w }],
      above: [homeTile, named(l.tiles.group), l.big, ...(side ? [l.home] : [])],
    }[kind];
    const all = {
      home: [l.people, l.big, l.day, low, l.stores],
      plan: [l.people, l.big, l.day, l.words, ...(side ? [l.home] : []), ...stores],
      foot: [...l.faces.map(named), l.home, l.big, l.day, tags, note],
      above: [homeTile, named(l.tiles.group), l.big, l.day, tags, note, ...(side ? [l.home] : []), ...stores],
    }[kind];
    return { l, press, all };
  };

  describe.each(["home", "plan", "foot", "above"] as const)("%s", (kind) => {
    const { l, press, all } = shown(kind);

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
      for (const b of press) expect(Math.min(b.w, b.h) * l.u).toBeGreaterThanOrEqual(43);
    });

    it("leaves most of the screen to the map, and says how much it covers", () => {
      const { left, right, top, bottom: under } = l.covered;
      expect(((w - left - right) * (h - top - under)) / (w * h)).toBeGreaterThan(kind === "plan" ? 0.58 : 0.65);
      expect(under).toBeCloseTo((l.h - l.day.y + 1) * l.u, 6);
    });

    it("keeps the map's credit clear of the home bar's edge, and under everything else", () => {
      expect((l.credit.y + 7) * l.u).toBeLessThanOrEqual(h);
      if (l.shape === "tray") expect(l.credit.y).toBeGreaterThanOrEqual(l.big.y + l.named);
    });
  });

  it("shows at least four faces at home before you slide along", () => {
    const { people } = shown("home").l, room = people.down ? people.h - people.from.y : people.w - people.from.x;
    expect(room / people.every).toBeGreaterThan(4);
  });
});
