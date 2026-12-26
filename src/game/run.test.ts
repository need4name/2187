import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { asking } from "../tell/calls";
import { view as told } from "../tell/view";
import { GROUNDS, PLACE } from "../world/content";
import { athome, canGo } from "../world/people";
import { newWorld } from "../world/start";
import { send } from "../world/trips";
import { newGame } from "./acts";
import { Crowd, offTheirGround } from "./crowd";
import { Running } from "./run";
import { Town } from "./town";

// the whole running game, with nobody looking at it: being walked with, when it all goes off at home
const town = new Town(new Uint8Array(gunzipSync(readFileSync("public/maps/marlbrook.nav.gz"))), Object.values(GROUNDS));
const view = (run: Running) => told(run.g, undefined, run.foot);
/** Ten minutes before nightfall on a bad night, walking with three of them on their way to the chemist's. */
function out(seed: number) {
  const w = newWorld({ seed, hard: 1, chipped: false, first: "saved" });
  w.t = 26 * 24 + 20.28;
  w.calls = [];
  w.radio = false;
  Object.assign(w.flags, { nextBig: 60, tonight: 44, from: 1, today: 0, today2: 0 });
  const g = send(w, { people: athome(w).filter((p) => canGo(w, p) && p.id !== w.leader).slice(0, 3).map((p) => p.id), to: { kind: "place", id: "chemist", at: [0, 0] }, why: "medicine", how: "as usual", trouble: "call" })!;
  g.since = g.left = w.t - 0.3;
  town.raise(w.home);
  const crowd = new Crowd(town.theirs, seed, town.areaAt(w.home.gate[0], w.home.gate[1]), offTheirGround([w.home.ring, ...Object.values(GROUNDS).map((x) => x.ring)]));
  const run = new Running(newGame(w), town, crowd, null);
  run.act(`walk:${g.id}`);
  return { run, g: run.w.parties[0] };
}
/** Go on, whatever they ask, till somebody's asked `what`. */
function until(run: Running, what: RegExp, most = 2400): string | null {
  for (let i = 0; i < most; i++) {
    const c = asking(run.w);
    if (c && what.test(c.what)) return c.id;
    if (c) run.act(`answer:${c.id}:${Math.max(0, c.tags.findIndex((t) => t.best))}`);
    const v = view(run), pace = v.tags.find((t) => /^foot:(creep|walk|run)$/.test(t.act) && t.best) ?? v.tags.find((t) => t.act === "foot:creep");
    if (pace) run.act(pace.act);
    else if (v.big.act && !v.big.off && v.big.act !== "foot:stop") run.act(v.big.act);
    run.beat(0.05);
  }
  return null;
}
const pick = (run: Running, icon: string) => {
  const c = asking(run.w)!;
  run.act(`answer:${c.id}:${c.tags.findIndex((t) => t.icon === icon)}`);
};

describe("walking with somebody when one of them's got hold of them", () => {
  it("says how it went, whatever you told them to do about it", () => {
    for (const [seed, icon] of [[3, "blade"], [4, "run"], [5, "person"], [6, "blade"]] as const) {
      const { run, g } = out(seed);
      run.foot!.caught();
      expect(asking(run.w)!.what).toBe("caught");
      pick(run, icon);
      if (!run.w.parties.includes(g) || asking(run.w)) continue; // it went as badly as it can, or there's a bite to see to
      expect(view(run).note?.who).toBeTruthy();
      expect(view(run).note!.words.length).toBeGreaterThan(8);
    }
  });
});
describe("walking with somebody when it goes off at home", () => {
  it("take the wall, and they run for it by themselves, and end up on it with you", () => {
    const { run, g } = out(3), people = g.people.slice();
    expect(run.foot?.party).toBe(g);
    expect(until(run, /^bad_night$/)).not.toBe(null);
    pick(run, "wall");
    expect(asking(run.w)!.what).toBe("bell");
    expect(g.walked).toBeGreaterThan(60); // it knows how far they've really come
    pick(run, "run");
    expect(run.foot).toBe(null); // nobody can be in two places
    expect(run.g.ui.look.at).toBe("home");
    let on = false;
    for (let i = 0; i < 2400 && !on && run.w.siege; i++) {
      const c = asking(run.w);
      if (c) run.act(`answer:${c.id}:${Math.max(0, c.tags.findIndex((t) => t.best))}`);
      if (!run.g.ui.run) run.act("siege:go");
      run.beat(0.05);
      on = people.some((id) => run.w.siege?.guards[id]);
    }
    expect(on).toBe(true);
  });
  it("told to find a door that shuts, there's nobody left to walk with till it's light", () => {
    const { run, g } = out(3);
    until(run, /^bad_night$/);
    pick(run, "person");
    pick(run, "door");
    expect(run.foot).toBe(null);
    expect(view(run).tiles!.find((t) => t.id === g.id)!.says).toBe("lying low");
    // and if you go and fetch them out of it, they come
    run.act(`walk:${g.id}`);
    expect(g.holds).toBeUndefined();
    expect(run.foot?.party).toBe(g);
  });
  it("with somebody else on the wall, you walk them home yourself", () => {
    const { run, g } = out(3);
    until(run, /^bad_night$/);
    pick(run, "person");
    pick(run, "run");
    expect(run.foot?.party).toBe(g);
    expect(g.state).toBe("back");
  });
});

describe("where they are, all the way there and back", () => {
  it("is where the map shows them: at the door when somebody asks at the door, and never a jump to anywhere else", () => {
    let asked = 0;
    for (const seed of [2, 5]) {
      const w = newWorld({ seed, hard: 1, chipped: false, first: "saved" });
      w.t = 24 + 9;
      w.calls = [];
      const g = send(w, { people: athome(w).filter((p) => canGo(w, p) && p.id !== w.leader).slice(0, 3).map((p) => p.id), to: { kind: "place", id: "chemist", at: [0, 0] }, why: "medicine", how: "quietly", trouble: "call" })!, id = g.id, door = PLACE.chemist.stand;
      town.raise(w.home);
      const run = new Running(newGame(w), town, new Crowd(town.theirs, seed, town.areaAt(w.home.gate[0], w.home.gate[1]), offTheirGround([w.home.ring, ...Object.values(GROUNDS).map((x) => x.ring)])), null), at = () => run.moment(0, 0).out.find((o) => o.id === id);
      run.act(`walk:${id}`);
      let was = at()!, far = 0;
      for (let i = 0; i < 3000 && run.w.parties.some((p) => p.id === id); i++) {
        const c = asking(run.w), v = view(run), p = run.w.parties.find((q) => q.id === id)!;
        if (c && Object.values(c.who).includes(id) && p.state === "there" && p.to.id === "chemist") {
          asked++;
          expect(Math.hypot(at()!.x - door[0], at()!.y - door[1])).toBeLessThan(12);
        }
        if (c) run.act(`answer:${c.id}:${Math.max(0, c.tags.findIndex((t) => t.best))}`);
        const pace = v.tags.find((t) => /^foot:/.test(t.act) && t.best) ?? v.tags.find((t) => t.act === "foot:creep");
        if (pace) run.act(pace.act);
        else if (v.big.act && !v.big.off && v.big.act !== "foot:stop") run.act(v.big.act);
        run.beat(0.05);
        const now = at();
        if (!now) break;
        // running from something is the only thing that moves them more than a step or two at a time
        if (!c && !asking(run.w)) far = Math.max(far, Math.hypot(now.x - was.x, now.y - was.y));
        was = now;
      }
      expect(far).toBeLessThan(40);
      // and what they've brought is said as they come in, not when you next let time go by
      if (!run.w.calls.length && run.w.news.some((n) => n.kind === "in")) expect(view(run).note?.words).toMatch(/ (is|are) back/);
    }
    expect(asked).toBeGreaterThan(1);
  });
});
