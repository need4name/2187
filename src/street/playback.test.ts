import { describe, expect, it } from "vitest";
import type { Shown } from "./messages";
import { Playback } from "./playback";

const moment = (step: number, running: boolean, game = 1) => ({ step, running, game }) as Shown;
const FRAME = 1 / 60;

/** Where it's got to, in steps. */
const at = (p: Playback, dt = FRAME) => {
  const n = p.now(dt)!;
  return { step: n.show.a.step + (n.show.b.step - n.show.a.step) * n.show.u, more: n.more };
};

describe("playing the steps back", () => {
  it("slides evenly along behind them, never back, and never past what it has", () => {
    const p = new Playback();
    p.add(moment(0, false));
    expect(at(p)).toEqual({ step: 0, more: false });
    p.add(moment(0, true));
    let was = 0, newest = 0;
    const gone: number[] = [];
    for (let f = 1; f <= 600; f++) {
      // a step every fiftieth of a thousand, give or take a wobble
      while ((newest + 1) * 0.05 + (newest % 3) * 0.004 <= f * FRAME) p.add(moment(++newest, true));
      const now = at(p).step;
      expect(now).toBeGreaterThanOrEqual(was);
      expect(now).toBeLessThanOrEqual(newest);
      if (f > 120) {
        gone.push(now - was);
        expect(newest - now).toBeLessThan(3);
      }
      was = now;
    }
    // even steps: twenty a second is a third of one each frame
    for (const g of gone) expect(Math.abs(g - 1 / 3)).toBeLessThan(0.08);
  });

  it("runs on to the last step when they stop, and then rests", () => {
    const p = new Playback();
    p.add(moment(0, true));
    for (let k = 1; k <= 5; k++) p.add(moment(k, k < 5));
    let last = at(p);
    for (let f = 0; f < 60 && last.more; f++) last = at(p);
    expect(last).toEqual({ step: 5, more: false });
  });

  it("goes straight to the beginning when they start again", () => {
    const p = new Playback();
    p.add(moment(0, true));
    for (let k = 1; k <= 9; k++) p.add(moment(k, true));
    at(p, 0.2);
    p.add(moment(0, false, 2));
    expect(at(p)).toEqual({ step: 0, more: false });
  });

  it("takes in what you do without waiting for time to pass", () => {
    const p = new Playback();
    p.add(moment(7, false));
    p.add({ ...moment(7, false), tags: [] } as Shown);
    expect(p.latest!.tags).toEqual([]);
    expect(p.now(FRAME)!.show.b.tags).toEqual([]);
  });
});
