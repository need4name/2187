// Any written situation, set up the way the rules would have set it up, so tests can answer every one of them.
import { DECKS, EVENTS, put } from "../../src/world/calls";
import { athome, ours } from "../../src/world/people";
import { PAIRS } from "../../src/world/story";
import type { Call, World } from "../../src/world/types";

/** Something in it that's about a camp. Anything else is put to you without one, just as it would be. */
const CAMPS_BIT = /\{camp\}|[a-z]+:them/;
/** ...and these never say whose doing it was, but the rules know. */
const PUT_WITH = ["raiders", "raid_look", "taken_camp", "listen", "got_one", "scarf", "fallen_leader", "gate_open", "stores_fire", "kettle"];

/** A copy of the world with this put to you, or nobody to put it. */
export function situation(w0: World, id: string): { w: World; c: Call | null } {
  const e = EVENTS[id];
  const w = structuredClone(w0), camp = e.camp ? (Object.values(w.camps).find((c) => !c.gone && (c.id === e.camp || c.temper === e.camp)) ?? Object.values(w.camps).find((c) => !c.gone && e.camp !== "boats"))?.id : id.match(/_(close|pool|station|baths|chapel|glass)$/)?.[1] ?? (CAMPS_BIT.test(JSON.stringify(e)) || PUT_WITH.includes(id) ? "pool" : undefined);
  const k = camp ? w.camps[camp] : null, q = e.when ?? "", people = athome(w).filter((x) => x.id !== w.leader && x.born < 0);
  for (const x of Object.values(w.camps)) Object.assign(x, { gone: null, met: 2 });
  for (const f of q.match(/!flag:\w+/g) ?? []) w.flags[f.slice(6)] = 0;
  if (k) {
    k.war = /(^|[^!])war:them/.test(q) ? w.t - 50 : null;
    k.reasons = [{ why: "For the test", worth: Number(/like:them>(-?\d+)/.exec(q)?.[1] ?? /like:them<(-?\d+)/.exec(q)?.[1] ?? 20) + (/like:them</.test(q) ? -6 : 6), fades: 0.1 }];
    if (/pact:them-defence/.test(q) && !/!pact:them-defence/.test(q)) k.pacts.push({ kind: "defence", since: w.t });
    if (/!pact:them/.test(q)) k.pacts = [];
    if (/owes:them</.test(q)) k.owes = -3;
    const knows = /knows:them-(\w+)/.exec(q);
    if (knows) k.uncovered.push(knows[1]);
  }
  const toCamp = !!camp && (/creepin|stormin|"knock"|"spy /.test(JSON.stringify(e.tags ?? [])) || /^(talk|meet_|listen|scarf)/.test(id));
  // too many of us for it to come up: some of them never came
  const few = Number(/named<(\d+)/.exec(q)?.[1] ?? 0);
  while (few && ours(w).length >= few && people.length > 6) people.pop()!.camp = "";
  for (const g of w.parties) for (const p of g.people) if (w.people[p]) w.people[p].out = null;
  const out = people.slice(0, 3);
  w.parties = [{ id: "g1", people: out.map((x) => x.id), to: { kind: toCamp ? "camp" : "place", id: toCamp ? camp! : "chemist", at: [0, 0] }, why: "medicine", how: "as usual", trouble: "call", left: w.t - 1, due: w.t + 3, state: "out", since: w.t - 1, far: 1.5, got: { ...w.home.stores }, keys: [], implants: [], papers: [], with: null, stay: 1, street: false, orders: null, behind: 0, late: false }];
  for (const x of out) x.out = "g1";
  // what a rule would have filled in before putting it to you
  const forced = !e.odds || e.odds === 0 ? Object.keys(DECKS.forced).includes(id) || e.odds === 0 : false;
  const given: Record<string, string> = !forced ? {} : {
    n: "4", party: "g1", side: "on the north side", about: "a dozen", days: "Three days", place: "the chemist's", ears: "likely", rounds: "likely", blame: "might", water: "unlikely", price: "twenty food", pays: "food 20", hides: "likely", runs: "likely", fights: "somebody would get hurt", stands: "0", em: "them", sleeps: "something might wake", clears: "they'd manage that", creeps: "likely", by: "nine", later: "half past ten", cut: "could go either way", limb: "likely enough", what: "4 food", trace: "", them: "station", other: "station", how: "by force", was: "Celia", one: "the tape", two: "the wire", p: `${PAIRS[0].a}|${PAIRS[0].b}`,
    ...Object.fromEntries([...new Set(JSON.stringify([e.says, e.where, e.tags]).match(/\{\w\}|\b[a-d]\b/g) ?? [])].map((x) => x.replace(/[{}]/g, "")).filter((x) => /^[a-dl]$/.test(x) && !e.who?.[x]).map((x, i) => [x, (id.startsWith("turns_") || (id === "born" && x === "c") ? people[3] : (people.slice(3)[i] ?? people[0])).id])),
  };
  if (id.startsWith("morning_")) Object.assign(given, { morning: "till", at: "chemist", clock: "10:36. 212 people watching", line: "It's a shop. It's very bright." });
  if (id.startsWith("lent_") && k) {
    // it's one of theirs it's about
    const p = w.people[k.seconds[0]];
    Object.assign(given, { b: p.id, odds: "likely enough" });
    if (id === "lent_bitten") p.bite = { at: w.t - 2, where: "arm", days: 4, known: true, gone: false };
  }
  const party = id in DECKS.street ? "g1" : undefined;
  // if nobody here fits the part, somebody else plays it
  const c = put(w, id, { who: given, camp, party }) ?? put(w, id, { who: { ...given, ...Object.fromEntries(Object.keys(e.who ?? {}).map((x, i) => [x, (people.slice(3)[i] ?? people[0]).id])) }, camp, party });
  return { w, c };
}
