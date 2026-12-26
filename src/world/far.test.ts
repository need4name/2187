// The radio, at night: that everybody on it says their piece in order, stops when they stop, and tells the truth about
// the weather; and what comes of what you tell the girl on the eleventh floor.
import { describe, expect, it } from "vitest";
import { farPage } from "../tell/far";
import { plainWords } from "../tell/blocks";
import { dayOf, weatherOf } from "./calendar";
import { answer } from "./calls";
import { daysFar, plainly, VOICE, VOICES } from "./far";
import { newWorld } from "./start";
import type { World } from "./types";
import "./advance";

const start = (seed: number) => {
  const w = newWorld({ seed, hard: 1, chipped: false });
  w.t = 24 * 20 + 5;
  w.calls = [];
  w.news = [];
  w.radio = true;
  w.home.stores.charge = 500;
  return w;
};
/** So many mornings of it. `say` picks what's answered. */
function nights(w: World, n: number, o: { phase?: (day: number) => number; say?: (what: string) => string; each?: (w: World) => void } = {}) {
  for (let k = 0; k < n; k++) {
    w.t += 24;
    if (o.phase) w.below.phase = o.phase(k);
    daysFar(w);
    for (const c of w.calls.slice()) {
      const i = o.say ? c.tags.findIndex((t) => t.word === o.say!(c.what)) : 0;
      answer(w, c.id, Math.max(0, i));
    }
    o.each?.(w);
  }
}

describe("voices from further off", () => {
  it("need a radio, and something to run it on", () => {
    const a = start(1), b = start(1);
    a.radio = false;
    b.home.stores.charge = 0;
    for (const w of [a, b]) {
      nights(w, 60);
      expect(w.far).toBeUndefined();
      expect(w.news.length).toBe(0);
    }
    expect(plainWords(farPage(b).under!)).toBe("Clear nights are best.");
  });
  it("say everything they've got to say, once each and in order, and stop when they stop", () => {
    for (const seed of [2, 3, 4]) {
      const w = start(seed), heard: Record<string, string[]> = {};
      nights(w, 700, {
        phase: (k) => Math.min(4, Math.floor(k / 130)),
        each: () => {
          for (const [id, f] of Object.entries(w.far ?? {})) {
            const l = (heard[id] ??= []);
            if (l[l.length - 1] !== f.says) l.push(f.says);
          }
        },
      });
      for (const v of VOICES) {
        const l = (heard[v.id] ?? []).filter((s) => !v.still.some((x) => plainly(v, x) === s));
        expect(l.length, v.id).toBeGreaterThan(1);
        const last = v.stop && l[l.length - 1] === plainly(v, v.stop) ? l.pop() : null;
        expect(l).toEqual(v.says.slice(0, l.length).map((x) => plainly(v, x.says)));
        if (v.stops !== undefined) expect(last, `${v.id} never stopped`).toBeTruthy();
        else expect(w.far![v.id].stopped).toBeUndefined();
      }
      for (const n of w.news) expect(n.says, n.says).not.toMatch(/[{}]/);
      // and it's only the raft that's left
      expect(Object.entries(w.far!).filter(([id, f]) => !f.stopped && id !== "haru").map(([id]) => id)).toEqual(["raft"]);
      const page = farPage(w);
      expect(page.blocks.length).toBe(3 * Object.keys(w.far!).length);
      for (const b of page.blocks) if (b.is === "words") expect(b.words).not.toMatch(/[{}]/);
      // when it's all over, some of them come back on
      w.flags.ended = 1;
      nights(w, 120);
      for (const v of VOICES.filter((x) => x.back)) expect(w.far![v.id], v.id).toMatchObject({ back: true, says: plainly(v, v.back!) });
      expect(w.far!.stairs.back).toBeUndefined();
    }
  });
  it("tell the truth about the weather, before it gets here", () => {
    let told = 0;
    for (const seed of [5, 6, 7, 8]) {
      const w = start(seed);
      nights(w, 400, {
        each: () => {
          if (w.last.coming !== w.t) return;
          told++;
          const says = plainWords(w.news.filter((n) => n.at === w.t && /coming|storm|snow|hot|dust|scorch/i.test(n.says))[0].says), n = /day after tomorrow/i.test(says) ? 2 : /three days/i.test(says) ? 3 : 1;
          const sky = /storm/.test(says) ? "storm" : /snow/i.test(says) ? "snow" : /dust|brown/.test(says) ? "dust" : "scorch";
          expect(weatherOf(w, dayOf(w.t) + n).sky, `day ${dayOf(w.t)}: ${says}`).toBe(sky);
        },
      });
    }
    expect(told).toBeGreaterThan(20);
    expect(told).toBeLessThan(200);
  });
  it("she goes at noon, and finds somebody; or stays where she is, because you told her to", () => {
    const goes = start(9), stays = start(9), late = start(9), order = (w: World) => ["haru_1", "haru_2", "haru_3", "haru_3b", "haru_4", "haru_5", "haru_gone"].filter((x) => w.last[x] != null).sort((a, b) => w.last[a] - w.last[b]);
    nights(goes, 260);
    expect(order(goes)).toEqual(["haru_1", "haru_2", "haru_3", "haru_4", "haru_5"]);
    expect(goes.flags.haru).toBe(5);
    nights(stays, 260, { say: (x) => (x === "haru_2" ? "Tell her to stay up there" : x === "haru_3b" ? "Stay. Somebody'll come" : "") });
    expect(order(stays)).toEqual(["haru_1", "haru_2", "haru_3b", "haru_gone"]);
    expect(stays.far!.haru.stopped).toBeTruthy();
    nights(late, 300, { say: (x) => (x === "haru_2" ? "Tell her to stay up there" : "") });
    expect(order(late)).toEqual(["haru_1", "haru_2", "haru_3b", "haru_4", "haru_5"]);
  });
  it("is all written, and short enough for the page", () => {
    for (const v of VOICES) {
      expect(v.says[0].from ?? 0).toBe(0);
      expect(v.still.length).toBeGreaterThan(0);
      for (const s of [...v.says.map((x) => x.says), ...v.still, v.stop, v.back]) if (s) expect(s.length, s).toBeLessThan(270);
      expect(!!v.stop).toBe(v.stops !== undefined);
      expect(VOICE[v.id]).toBe(v);
    }
  });
});
