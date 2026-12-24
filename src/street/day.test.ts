import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import scene from "../content/street/bromsgrove.json";
import { locate, readGround } from "../walk/nav";
import { nextPart } from "./camp";
import { act, running, seen, tick, type Act, type Game } from "./game";
import { atHome, HOME, outside, withHome } from "./home";
import { nearestOn } from "./lines";
import { openingScene } from "./opening";
import { near } from "./plan";
import { R } from "./rules";
import type { Dead } from "./street";

// a day that starts at home, on the real map with the wall built on it (art/ui/home_at_dawn.png and sending_a_group.png)
const nav = withHome(readGround(new Uint8Array(gunzipSync(readFileSync("public/maps/marlbrook.nav.gz")))));
const fresh = () => openingScene(nav);
const dawn = fresh();
const does = (g: Game, ...acts: Act[]) => acts.reduce((h, a) => act(h, nav, a, fresh), g);
const run = (g: Game, each: (g: Game) => void = () => {}, most = 20000): Game => {
  for (let k = 0; k < most && running(g); k++) each((g = tick(g, nav)));
  return g;
};
const everyDead = (g: Game) => [...g.street.dead, ...g.street.away];
const [cx, cy] = scene.places[0].stand;
const sent = does(dawn, { do: "plan", place: "chemist" }, { do: "send" });

/** Somebody careful: the quietest pace that's any good, and when none is they wait. */
function careful(g: Game, each?: (g: Game) => void): Game {
  for (let k = 0; k < 60; k++) {
    g = run(g, each);
    if (g.mode !== "choosing") return g;
    if (g.best) g = does(g, { do: "choose", pace: "creep" });
    else {
      g = does(g, { do: "wait" });
      for (let q = 0; q < 400 && g.mode === "waiting" && !g.best; q++) g = tick(g, nav);
      if (g.mode === "waiting") g = does(g, { do: "choose", pace: "creep" });
    }
  }
  return g;
}

describe("first light", () => {
  it("finds everyone at home, and one of them ill", () => {
    expect(dawn.mode).toBe("home");
    expect(dawn.camp.map((c) => [c.who, c.is])).toEqual([["nell", "fever"], ["mara", "free"], ["tomas", "free"], ["wen", "free"], ["idris", "free"], ["jo", "free"], ["kit", "free"], ["bea", "watch"]]);
    for (const c of dawn.camp) if (!c.indoors) expect(atHome(HOME, c.x, c.y), c.who).toBe(true);
    expect(dawn.said).toEqual({ line: "worse than before", who: "bea", says: "Nell’s fever is worse. [The chemist] might still have something." });
  });

  it("has thousands of dead in the town, none of them inside the wall or in one", () => {
    const all = everyDead(dawn);
    expect(all.length).toBeGreaterThan(8000);
    expect(all.filter((d) => d.mood === "asleep").length).toBeGreaterThan(all.length / 2);
    for (const d of all) {
      expect(atHome(HOME, d.x, d.y)).toBe(false);
      expect(locate(nav.theirs!, d.x, d.y), `${d.x}, ${d.y}`).toBeGreaterThanOrEqual(0);
    }
  });

  it("is the same every time, and the clock waits", () => {
    expect(fresh()).toEqual(dawn);
    expect(tick(dawn, nav)).toBe(dawn);
  });

  it("sees the last of them back indoors as the sun comes up", () => {
    const going = everyDead(dawn).filter((d) => d.mood === "back").length, over = dawn.street.nests[0].asleep;
    expect(going).toBeGreaterThan(1);
    const later = run(does(dawn, { do: "sun" }));
    expect(everyDead(later).filter((d) => d.mood === "back")).toHaveLength(0);
    expect(later.street.nests[0].asleep).toBe(over + going);
  });
});

describe("letting the day go by", () => {
  it("runs to the next part of the day, and no further", () => {
    const morning = run(does(dawn, { do: "sun" }));
    expect(nextPart(dawn.street.clock)).toEqual([8, "morning"]);
    expect(morning.mode).toBe("home");
    expect(morning.street.clock).toBeGreaterThanOrEqual(8);
    expect(morning.street.clock).toBeLessThan(8.05);
  });
  it("can be stopped", () => {
    let g = does(dawn, { do: "sun" });
    for (let k = 0; k < 20; k++) g = tick(g, nav);
    const stopped = does(g, { do: "stop" });
    expect(stopped.mode).toBe("home");
    expect(stopped.street.clock).toBeLessThan(8);
    expect(tick(stopped, nav)).toBe(stopped);
  });
  it("goes as far as evening, and says so", () => {
    let g = dawn;
    for (let k = 0; k < 4; k++) g = run(does(g, { do: "sun" }));
    expect(g.mode).toBe("over");
    expect(g.said!.line).toBe("evening");
    expect(does(g, { do: "sun" })).toBe(g);
    expect(does(g, { do: "again" })).toEqual(dawn);
  });
});

describe("sending somebody", () => {
  it("starts from who you'd send, and lets you change it", () => {
    const plan = does(dawn, { do: "plan", place: "chemist" });
    expect([plan.mode, plan.plan!.who]).toEqual(["planning", ["mara", "tomas", "wen"]]);
    expect(does(plan, { do: "pick", who: "tomas" }).plan!.who).toEqual(["mara", "wen"]);
    // three at most: a fourth takes the last one's place
    expect(does(plan, { do: "pick", who: "jo" }).plan!.who).toEqual(["mara", "tomas", "jo"]);
    // not the one who's ill, nor the one keeping watch
    expect(does(plan, { do: "pick", who: "nell" }).plan!.who).toEqual(["mara", "tomas", "wen"]);
    expect(does(plan, { do: "pick", who: "bea" }).plan!.who).toEqual(["mara", "tomas", "wen"]);
    const nobody = does(plan, { do: "pick", who: "mara" }, { do: "pick", who: "tomas" }, { do: "pick", who: "wen" });
    expect(does(nobody, { do: "send" })).toBe(nobody);
    expect(does(plan, { do: "leave" })).toEqual(dawn);
  });

  it("says when they'd be back, and a careful trip is", () => {
    const morning = run(does(dawn, { do: "sun" })), plan = does(morning, { do: "plan", place: "chemist" });
    let g = careful(does(plan, { do: "send" }));
    expect(g.mode).toBe("door");
    g = careful(does(g, { do: "in" }, { do: "home" }));
    expect(g.mode).toBe("home");
    expect(g.street.clock).toBeLessThan(plan.plan!.due);
  });

  it("takes them from where they are, tied in the order you named them", () => {
    expect(sent.street.people.map((p) => p.who)).toEqual(["mara", "tomas", "wen"]);
    expect(sent.camp.filter((c) => c.out).map((c) => c.who)).toEqual(["mara", "tomas", "wen"]);
    expect(sent.mode).toBe("walking");
    expect(does(dawn, { do: "plan", place: "chemist" }, { do: "pick", who: "mara" }, { do: "pick", who: "wen" }, { do: "pick", who: "tomas" }, { do: "pick", who: "kit" }, { do: "send" }).street.people.map((p) => p.who)).toEqual(["kit"]);
  });
});

describe("the wall", () => {
  it("is crossed only by the gate, by people who are never off the ground", () => {
    let was = sent.street.people, out = 0;
    run(sent, (g) => {
      g.street.people.forEach((p, i) => {
        expect(locate(nav, p.x, p.y)).toBeGreaterThanOrEqual(0);
        if (atHome(HOME, p.x, p.y) === atHome(HOME, was[i].x, was[i].y)) return;
        out++;
        expect(Math.hypot(p.x - HOME.gate[0], p.y - HOME.gate[1])).toBeLessThan(11);
      });
      was = g.street.people;
    });
    expect(out).toBe(3);
  });

  it("ties the string to the gate once they're all through it", () => {
    let g = sent;
    while (g.street.people.some((p) => atHome(HOME, p.x, p.y))) {
      expect(g.string).toEqual([]);
      g = tick(g, nav);
    }
    expect(g.string.slice(0, 2)).toEqual([...HOME.gate]);
    const last = g.street.people[2];
    expect(nearestOn(g.string, last.x, last.y).d).toBeLessThan(0.01);
  });

  it("keeps what they do inside it from being heard", () => {
    const like = everyDead(dawn)[0], [x, y] = [2150, 9103]; // just outside, near the gate
    const listening = (g: Game): Game => ({ ...g, street: { ...g.street, away: [], dead: [{ ...like, id: 0, mood: "wandering", nest: -1, x, y, spot: [x, y], goal: null, wait: 1e9, path: [] } as Dead] } });
    let g = listening(sent);
    for (let k = 0; k < 40; k++) g = tick(g, nav);
    expect(g.street.dead[0].mood).toBe("wandering");
    expect(outside(HOME, [2113, 9177, 2150, 9216])).toEqual([]);
    const [way] = outside(HOME, [2150, 9150, 2220, 9130]);
    expect(Math.hypot(way[0] - 2175, way[1] - 9143)).toBeLessThan(12);
  });

  it("counts everyone the lookout can see too, so going louder never sounds quieter", () => {
    let g = sent, asked = 0;
    for (let k = 0; k < 2000 && atHome(HOME, g.street.people[0].x, g.street.people[0].y); k++) g = tick(g, nav);
    for (let k = 0; k < 24; k++)
      for (const d of [40, 75, 120]) {
        const h = does(g, { do: "ask", x: HOME.gate[0] + Math.cos((k / 12) * Math.PI) * d, y: HOME.gate[1] + Math.sin((k / 12) * Math.PI) * d });
        if (!h.tags) continue;
        asked++;
        const says = h.tags.map((t) => t.says), all = says.findIndex((s) => /all hear|both hear/.test(s));
        if (all >= 0) for (const s of says.slice(all)) expect(s).toBe(says[all]);
        if (near(h.street).length > 9) expect(says[0]).not.toBe("they all hear");
      }
    expect(asked).toBeGreaterThan(20);
  });

  it("stops the dead: whoever follows them home is left outside, and they're safe", () => {
    // out of the gate, with one of them close behind
    let g = sent;
    while (g.street.people.some((p) => atHome(HOME, p.x, p.y))) g = tick(g, nav);
    const lead = g.street.people[0], like = everyDead(dawn)[0], [x, y] = [lead.x + 34, lead.y - 4];
    g = { ...g, street: { ...g.street, away: [], dead: [{ ...like, id: 0, mood: "after", nest: -1, inside: false, wait: 0, x, y, heard: [lead.x, lead.y], quiet: 0, path: [], aim: null } as Dead] } };
    g = does(g, { do: "home" });
    expect(g.tags!.map((t) => t.says)).toContain("we get in");
    expect(g.best).not.toBeNull();
    g = run(does(g, { do: "choose", pace: g.best! }));
    expect(g.mode).toBe("home");
    expect(g.said!.line).toBe("no better");
    for (let k = 0; k < 400; k++) {
      g = tick(g.mode === "home" ? does(g, { do: "sun" }) : g, nav);
      for (const d of g.street.dead) expect(atHome(HOME, d.x, d.y)).toBe(false);
    }
  });
});

describe("the whole errand", () => {
  it("brings the medicine home, and Nell is better for it", () => {
    let g = careful(sent, (h) => {
      // everyone in sight can be seen from the wall or by whoever's in front
      for (const d of near(h.street)) if (d.mood !== "after") expect(seen(h.street, d)).toBe(true);
    });
    expect(g.mode).toBe("door");
    expect(Math.hypot(g.street.people[0].x - cx, g.street.people[0].y - cy)).toBeLessThan(0.1);
    const before = g.street.clock;
    g = does(g, { do: "in" });
    expect(g.street.clock).toBeCloseTo(before + R.searching, 6);
    expect(g.errand!.got).toBe(true);
    g = careful(does(g, { do: "home" }));
    expect(g.mode).toBe("home");
    expect(g.street.people).toEqual([]);
    expect(g.camp.find((c) => c.who === "nell")!.is).toBe("better");
    expect(g.said!.line).toBe("better");
    // and they go back to where they were
    g = run(g);
    for (const c of g.camp) expect([c.x, c.y, c.out], c.who).toEqual([...c.spot, false]);
  });

  it("can be called off before they're out of the gate", () => {
    const g = does(tick(tick(sent, nav), nav), { do: "home" });
    expect(g.mode).toBe("home");
    expect(g.street.people).toEqual([]);
    expect(g.said!.line).toBe("worse than before");
  });

  it("carries on when you press the sun, wherever you'd stopped them", () => {
    let g = sent;
    for (let k = 0; k < 200; k++) g = tick(g, nav);
    g = does(g, { do: "stop" });
    expect([g.mode, g.order]).toEqual(["still", null]);
    g = does(g, { do: "sun" });
    expect(g.mode).toBe("walking");
    expect(g.order!.to).toEqual([cx, cy]);
    expect(g.until).toBe(8);
  });
});
