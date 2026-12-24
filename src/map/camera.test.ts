import { describe, expect, it } from "vitest";
import { Camera, screenPixels, settle } from "./camera";

function phone(): Camera {
  const c = new Camera();
  Object.assign(c, { W: 1170, H: 2532, dpr: 3, mapW: 6000, mapH: 12000, covered: { left: 0, right: 0, top: 0, bottom: 155 } });
  c.look(2640, 9076);
  return c;
}

describe("the camera", () => {
  it("makes an art pixel a whole number of screen pixels, about 1⅔ points", () => {
    expect([1, 2, 3].map(screenPixels)).toEqual([2, 3, 5]);
  });

  it("looks at the middle of what the interface leaves free", () => {
    const c = phone(), [x, y] = c.toScreen(2640, 9076);
    expect(Math.abs(x - 585)).toBeLessThan(1);
    expect(Math.abs(y - (2532 - 155 * 3) / 2)).toBeLessThan(1);
  });

  it("finds its way from the screen to the map and back", () => {
    const c = phone(), [x, y] = c.toMap(100, 200), [X, Y] = c.toScreen(x, y);
    expect([X / 3, Y / 3]).toEqual([expect.closeTo(100, 6), expect.closeTo(200, 6)]);
  });

  it("jumps a level without moving what's under your fingers", () => {
    const c = phone(), was = c.toMap(300, 150);
    c.jump(1, 300, 150);
    const is = c.toMap(300, 150);
    expect(Math.hypot(is[0] - was[0], is[1] - was[1])).toBeLessThan(0.1);
  });

  it("only moves when they've left the middle part, and then just enough", () => {
    const c = phone();
    expect(c.within(2645, 9080, 0.5)).toEqual([2640, 9076]);
    const [x, y] = c.within(2640 + 200, 9076, 0.5);
    expect(y).toBe(9076);
    c.look(x, y);
    const [X] = c.toScreen(2840, 9076);
    expect(Math.abs(X - (585 + 1170 / 4))).toBeLessThanOrEqual(1);
  });

  it("puts a place in the very middle of what's left above a note", () => {
    const c = phone();
    c.standing = { above: 75, corner: { w: 0, h: 0 } };
    c.look(...c.centre(2700, 9100));
    const [x, y] = c.toScreen(2700, 9100);
    expect(Math.abs(x - 585)).toBeLessThanOrEqual(1);
    expect(Math.abs(y - (2532 - (155 + 75) * 3) / 2)).toBeLessThanOrEqual(1);
  });

  it("picks the closest level that shows a whole box, however small the screen", () => {
    const c = phone();
    // 390 points across is 234 art pixels: 234 map units at the home view, half that at the street view
    expect(c.levelFor(100, 100, 5, 2)).toBe(2);
    expect(c.levelFor(200, 200, 5, 2)).toBe(3);
    expect(c.levelFor(200, 700, 5, 3)).toBe(4);
    expect(c.levelFor(5000, 5000, 5, 3)).toBe(5);
  });

  it("counts them out of sight behind a note, and points from above it", () => {
    const c = phone(), [x, y] = c.toMap(195, 660);
    expect(c.shows(x, y)).toBe(true);
    c.standing = { above: 75, corner: { w: 0, h: 0 } };
    expect(c.shows(x, y)).toBe(false);
    const [, py] = c.edge(x, y, 20);
    expect(py).toBeCloseTo((844 - 155 - 75 - 20) * 3, 3);
  });

  it("never points from behind the buttons in the corner", () => {
    const c = new Camera();
    Object.assign(c, { W: 2360, H: 1640, dpr: 2, mapW: 6000, mapH: 12000, covered: { left: 96, right: 0, top: 0, bottom: 58 }, standing: { above: 0, corner: { w: 369, h: 207 } } });
    c.look(3000, 6000);
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * 2 * Math.PI, [px, py] = c.edge(3000 + Math.cos(a) * 3000, 6000 + Math.sin(a) * 3000, 20);
      expect(px).toBeGreaterThanOrEqual((96 + 19.9) * 2);
      expect(px).toBeLessThanOrEqual((1180 - 19.9) * 2);
      expect(py).toBeLessThanOrEqual((820 - 58 - 19.9) * 2);
      expect(px > (1180 - 369) * 2 && py > (820 - 58 - 207) * 2).toBe(false);
    }
  });
});

describe("settling", () => {
  it("gets there without overshooting", () => {
    let at = 0, v = 0;
    for (let k = 0; k < 240; k++) {
      [at, v] = settle(at, v, 100, 0.6, 1 / 60);
      expect(at).toBeLessThanOrEqual(100);
    }
    expect(at).toBeCloseTo(100, 2);
  });

  it("is the same at any frame rate", () => {
    const go = (fps: number) => {
      let at = 0, v = 0;
      for (let k = 0; k < fps / 2; k++) [at, v] = settle(at, v, 100, 0.6, 1 / fps);
      return at;
    };
    expect(go(120)).toBeCloseTo(go(30), 6);
  });
});
