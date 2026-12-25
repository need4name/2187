// Games put away by an earlier version of the rules. Whatever's been added since is filled in the way it would stand in
// a new game, so nobody ever loses a home to an update. When something's added to a World: put VERSION up by one.
import { begin } from "./night";
import { newWorld, VERSION } from "./start";
import { send } from "./trips";
import type { World } from "./types";

type Any = Record<string, unknown>;
const plain = (x: unknown): x is Any => !!x && typeof x === "object" && !Array.isArray(x);
/** Anything that's missing from `x` and there in `like`, all the way down. */
function fill(x: Any, like: Any, not: readonly string[] = []) {
  for (const [k, v] of Object.entries(like)) {
    if (not.includes(k)) continue;
    if (x[k] === undefined) x[k] = structuredClone(v);
    else if (plain(x[k]) && plain(v)) fill(x[k] as Any, v);
  }
}
const each = (all: Record<string, unknown> | unknown[], like: unknown) => {
  for (const x of Object.values(all)) if (plain(x) && plain(like)) fill(x, like);
};

/** `v`: the version of the rules it was put away under. */
export function upToDate(w: World, v: number): World {
  // keys used to be written down with the dates
  for (const c of Object.values(w.camps)) for (const k of Object.keys(c.last)) if (k.startsWith("key:")) {
    c.keys = [...(c.keys ?? []), { id: k.slice(4), opens: (["power", "water", "sky"] as const)[k.length % 3], from: c.id }];
    delete c.last[k];
  }
  if (v >= VERSION) return w;
  const fresh = newWorld({ seed: w.seed, hard: w.hard, chipped: w.chipped }), one = fresh.people.jo;
  // what's kept by name, and mustn't be topped up with somebody else's
  fill(w as unknown as Any, fresh as unknown as Any, ["people", "bonds", "camps", "places", "flags", "last", "calls", "parties", "siege", "table", "inside", "opening"]);
  each(w.people, { ...one, implants: [], wounds: [], marks: [], last: {} });
  for (const [id, c] of Object.entries(fresh.camps)) {
    if (!w.camps[id]) continue;
    fill(w.camps[id] as unknown as Any, c as unknown as Any);
  }
  for (const [id, p] of Object.entries(fresh.places)) {
    if (w.places[id]) fill(w.places[id] as unknown as Any, p as unknown as Any);
    else w.places[id] = p;
  }
  if (w.siege) fill(w.siege as unknown as Any, { ...begin(fresh, 1), who: "dead", ear: null, bigCome: 0, guards: {} });
  const group = send(fresh, { to: { kind: "spot", id: "", at: fresh.home.gate }, people: ["jo"], why: "look", how: "quietly", trouble: "call" });
  each(w.parties, group);
  w.v = VERSION;
  return w;
}
