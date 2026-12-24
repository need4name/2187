// Somebody to play the long game when nobody's there: a sensible player, a careless one, and one who presses whatever
// is under their finger. They use nothing but what a person could do from the screen.
import { hourOf, isDark, seasonOf, dayOf } from "../../src/world/calendar";
import { answer } from "../../src/world/calls";
import { bestDeal, likeOf, strike } from "../../src/world/camps";
import { KINDS, PLACE, PLACES, YARD } from "../../src/world/content";
import { bedsOf, costOf, lasts, start, worst } from "../../src/world/home";
import { ageOf, athome, canGo, heads, isChild, ours } from "../../src/world/people";
import { emptied } from "../../src/world/places";
import { pass, toNextPart } from "../../src/world/advance";
import { reckon, send, type Going } from "../../src/world/trips";
import type { For, Good, World } from "../../src/world/types";

export type Style = "careful" | "careless" | "monkey";
export interface Told {
  calls: number;
  stops: Record<string, number>;
}

export function settle(w: World, style: Style, told: Told, rand: () => number) {
  for (let i = 0; i < 60 && (w.calls.length || w.table); i++) {
    if (w.table) {
      const t = w.table, g = t.party ? w.parties.find((p) => p.id === t.party) : null, mine = g ? (g.with ?? {}) : { food: Math.max(0, w.home.stores.food - heads(w) * 4), timber: Math.max(0, w.home.stores.timber - 12), parts: Math.max(0, w.home.stores.parts - 10), charge: Math.max(0, w.home.stores.charge - 10), papers: 0 };
      const want: Good = lasts(w, "water") < 4 ? "water" : lasts(w, "food") < 4 ? "food" : w.home.stores.medicine < 6 ? "medicine" : "parts";
      const d = bestDeal(w, t.camp, t.party, mine, want, t.room);
      if (d.take[want] || Object.values(d.take).some((n) => n! > 0)) strike(w, d);
      w.table = null;
      continue;
    }
    const c = w.calls[0], ok = c.tags.map((t, k) => ({ t, k })).filter(({ t }) => t.do !== "board" && t.do !== "takewall");
    told.calls++;
    told.stops[c.what] = (told.stops[c.what] ?? 0) + 1;
    const best = ok.find(({ t }) => t.best), pick = style === "monkey" ? ok[Math.floor(rand() * ok.length)] : style === "careless" && rand() < 0.45 ? ok[Math.floor(rand() * ok.length)] : best ?? ok[0];
    if (!pick) throw new Error(`nothing to say to ${c.what}`);
    answer(w, c.id, pick.k);
  }
  if (w.calls.length) throw new Error(`they never stop asking: ${w.calls[0].what}`);
}

const giving = (g: Good) => PLACES.filter((p) => KINDS[p.kind].gives.includes(g));
function target(w: World, g: Good | "keys", style: Style): string | null {
  const l = PLACES.filter((p) => (g === "keys" ? KINDS[p.kind].keys : giving(g as Good).includes(p)) && w.places[p.id].known > 0 && w.places[p.id].known < 3 && !emptied(w.places[p.id]) && !(w.places[p.id].known === 2 && (w.places[p.id].left[g as Good] ?? 0) < 4) && !w.parties.some((q) => q.to.id === p.id));
  const cost = (id: string) => PLACE[id].far + (w.places[id].heard ?? KINDS[PLACE[id].kind].asleep[0] * 2) * (style === "careful" ? 28 : 10) + w.places[id].loud * 6;
  return l.sort((a, b) => cost(a.id) - cost(b.id))[0]?.id ?? null;
}

/** What they'd do with the morning. */
export function morning(w: World, style: Style, rand: () => number) {
  const s = w.home.stores, n = heads(w), day = dayOf(w.t);
  if (w.home.rations === "short" && lasts(w, "food") > 4 && lasts(w, "water") > 3) w.home.rations = "full";
  // --- groups
  const fit = () => athome(w).filter((p) => canGo(w, p) && p.tired < (style === "careful" ? 48 : 70) && p.hurt < 32 && p.id !== w.leader && !(p.job === "doctor" && athome(w).some((q) => q.sick > 40))).sort((a, b) => a.tired - b.tired);
  const wants: { g: Good | "keys"; how: number }[] = [
    { g: "water", how: 5 - lasts(w, "water") }, { g: "food", how: 6 - lasts(w, "food") }, { g: "medicine", how: (ours(w).some((p) => p.sick > 30 || p.hurt > 40) ? 7 : 2) - s.medicine }, { g: "timber", how: s.timber < 8 ? 2.2 : 0 }, { g: "parts", how: s.parts < 8 ? 1.9 : 0 }, { g: "keys", how: day > 25 && rand() < 0.06 ? 3 : 0 }, { g: "rounds", how: s.rounds < 10 && day > 8 ? 1.2 : 0 },
  ];
  wants.sort((a, b) => b.how - a.how);
  for (const x of wants) {
    if (x.how <= 0.5 || w.parties.length >= (style === "careful" ? 2 : 3)) continue;
    const can = fit(), leave = athome(w).filter((p) => !isChild(w, p)).length;
    if (can.length < 2 || leave - Math.min(3, can.length) < 3) break;
    const id = target(w, x.g, style);
    if (!id) {
      if (rand() < 0.5) {
        const a = rand() * 6.28, d = 500 + rand() * 900;
        send(w, { people: can.slice(0, 2).map((p) => p.id), to: { kind: "spot", id: "", at: [w.home.gate[0] + Math.cos(a) * d, w.home.gate[1] + Math.sin(a) * d] }, why: "look", how: "quietly", trouble: "call" });
      }
      continue;
    }
    const size = Math.min(can.length, leave - 3, (w.places[id].heard ?? 5) > 15 ? 2 : 3), g: Going = { people: can.slice(0, Math.max(2, size)).map((p) => p.id), to: { kind: "place", id, at: PLACE[id].stand }, why: (x.g === "keys" ? "keys" : x.g) as For, how: style === "careful" ? "as usual" : rand() < 0.4 ? "for everything" : "as usual", trouble: "call" };
    const r = reckon(w, g);
    if (r.stop || (style === "careful" && r.dark && x.how < 4)) continue;
    send(w, g);
  }
  // --- go and see the neighbours
  if (day > 5 && rand() < 0.16 && w.parties.length < 2) {
    const c = Object.values(w.camps).filter((q) => q.met && !q.gone && q.war == null && w.t - (q.last.talk ?? -999) > 24 * 9).sort((a, b) => likeOf(w, b.id) - likeOf(w, a.id))[0], can = fit();
    if (c && can.length >= 4) send(w, { people: can.slice(0, 2).map((p) => p.id), to: { kind: "camp", id: c.id, at: [0, 0] }, why: "talk", how: "as usual", trouble: "call" });
  }
  // --- building
  if (w.home.works.length < 2) {
    const y = w.home.yard, by: string[] = [];
    if (y.tanks < 3) by.push("tank");
    if (["autumn", "winter"].includes(seasonOf(day)) && y.glass * 4 < y.beds) by.push("glass");
    if (y.beds * 1.1 < n * 0.75 && seasonOf(day) !== "winter") by.push("bed");
    if (!y.well && day > 12) by.push("well");
    if (!w.radio && day > 6) by.push("radio");
    if (bedsOf(w) < n + 2) by.push("room:beds@church", "take@longhouse", "room:beds@longhouse");
    if (worst(w).health > 60 && w.home.wall.gate.tier < 1) by.push("wall:gate");
    if (y.beds < n) by.push("bed");
    by.push("traps", "tower", "tank", "panel", "stove", "wall:west", "wall:north", "wall:south", "wall:east", "wall:gate", "take@longhouse", "room:clinic@longhouse", "room:store@longhouse", "room:workshop@longhouse", "room:study@longhouse");
    for (const x of by) {
      if ((YARD as readonly string[]).includes(x) || !x.startsWith("room") || w.home.taken.some((t) => x.endsWith(t.id))) if (!costOf(w, x).stop) {
        start(w, x);
        break;
      }
    }
  }
  // --- an outpost or two, once there's people to put in one
  for (const t of w.home.taken) if (t.post && !t.crew && w.home.settlers > 8) {
    t.crew = 3;
    w.home.settlers -= 3;
  }
  if (day > 20 && w.home.settlers > 6 && w.parties.length < 1 && w.home.taken.filter((t) => t.post).length < (style === "monkey" ? 1 : 3)) {
    const can = fit(), id = ["farm", "plots", "water"].flatMap((k) => PLACES.filter((p) => p.kind === k && w.places[p.id].known > 0 && !w.places[p.id].mine).sort((a, b) => a.far - b.far)).slice(0, 1)[0]?.id;
    if (id && can.length >= 3) send(w, { people: can.slice(0, 4).map((p) => p.id), to: { kind: "place", id, at: PLACE[id].stand }, why: "take", how: "as usual", trouble: "call" });
  }
  for (const p of athome(w)) if (ageOf(w, p) > 90) p.set = false;
}

/** Play for so many days, or until it's over. */
export function play(w: World, days: number, style: Style, rand: () => number, each?: (w: World) => void): Told {
  const told: Told = { calls: 0, stops: {} }, till = w.t + days * 24;
  let sent = -1, again = -1;
  for (let i = 0; i < days * 60 && w.t < till && !w.over; i++) {
    settle(w, style, told, rand);
    if (w.over) break;
    if (dayOf(w.t) !== sent && hourOf(w.t) >= 5 && hourOf(w.t) < 12 && !isDark(w.t)) {
      sent = dayOf(w.t);
      morning(w, style, rand);
    } else if (again !== dayOf(w.t) && hourOf(w.t) >= 11 && hourOf(w.t) < 15 && w.parties.length < 1 && (lasts(w, "food") < 3 || lasts(w, "water") < 2)) {
      // there's still light, and still nothing in the cupboard
      again = dayOf(w.t);
      morning(w, style, rand);
    }
    const was = w.t;
    toNextPart(w);
    each?.(w);
    if (w.t === was && !w.calls.length && !w.table && !w.over) throw new Error("time's stopped, and nobody knows why");
  }
  void pass;
  return told;
}
