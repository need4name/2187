// Home: what everyone eats, drinks and burns, who does what all day, what gets built, and how they all feel about it.
// Nothing here asks to be managed. Everybody finds themselves something useful to do (`foreman`), and stays at
// whatever you've put them on yourself.
import { dayOf, hourOf, isDark, light, seasonOf, weatherOf } from "./calendar";
import { DOWN, N, NEARBY, PLACE, PLACES, ROOMS, SHUT, TAKE, TIERS, WORKS, WOUNDS, YARD } from "./content";
import { clamp, dice, newId, sum, whole } from "./dice";
import { hashSeed } from "../lineage/rng";
import { area, inside, onRing, stretches } from "./land";
import { able, ageOf, athome, heads, isChild, isMachine, learn, mouths, ours, skill, stat } from "./people";
import { GOODS, POSTS, type Good, type Home, type Job, type Person, type Post, type Room, type RoomKind, type Stores, type Taken, type Work, type World } from "./types";
import { cap, isAre } from "./words";

export const noStores = (): Stores => Object.fromEntries(GOODS.map((g) => [g, 0])) as Stores;
export const addStores = (to: Stores, from: Partial<Stores>, times = 1) => {
  for (const g of GOODS) if (from[g]) to[g] = Math.max(0, to[g] + from[g]! * times);
};
export const weigh = (s: Partial<Stores>) => sum(GOODS.map((g) => (s[g] ?? 0) * N.heavy[g]));

/** A building you've taken in: what people call it and how big it is, whether it's by the wall or across town. */
export const buildingOf = (id: string) => NEARBY[id] ?? PLACE[id];
/** A building's four corners, from how long and wide it is and which way it's turned. */
export const cornersOf = (id: string): [number, number][] => {
  const b = buildingOf(id), t = (b.turn * Math.PI) / 180, l = b.long, q = b.wide, c = Math.cos(t), s = Math.sin(t);
  return ([[-l, -q], [l, -q], [l, q], [-l, q]] as [number, number][]).map(([u, v]) => [b.middle[0] + u * c - v * s, b.middle[1] + u * s + v * c]);
};
export const roofOf = (w: World) => sum(w.home.taken.filter((t) => !t.post).map((t) => buildingOf(t.id).area));
export const yardOf = (h: Home) => Math.max(0, area(h.ring) - sum(h.taken.filter((t) => !t.post).map((t) => buildingOf(t.id).area)));
export const roomsOf = (w: World, kind: RoomKind) => {
  let n = 0;
  for (const t of w.home.taken) if (!t.post) for (const r of t.rooms) if (r.kind === kind) n += suits(t.id, kind) ? 1.5 : 1;
  return n;
};
export const suits = (id: string, kind: RoomKind) => ROOMS[kind].suits.some((s) => s === id || PLACE[id]?.kind === s || (id.startsWith("toolshop") && s === "tools"));
/** How many rooms a building is worth: small houses one or two, the church and the big halls six. */
export const roomsIn = (id: string) => clamp(Math.round((buildingOf(id).area * Math.min(3, buildingOf(id).floors)) / 190), 1, 7);

export const capacity = (w: World) => ({ food: N.store.food + N.room * roomsOf(w, "store"), water: N.store.water + N.tank * w.home.yard.tanks + N.room * 0.4 * roomsOf(w, "store") });
export const bedsOf = (w: World) => Math.round(N.bedsAtFirst + N.bedsRoom * roomsOf(w, "beds"));

/** What a day costs, at this time of year, for `n` people: the ones at home, unless you say. */
export function needs(w: World, n = mouths(w)): { food: number; water: number; charge: number; timber: number } {
  const sky = weatherOf(w, dayOf(w.t)), h = w.home, cold = clamp((11 - sky.heat) / 11, 0, 1.4), dark = 24 - (light(dayOf(w.t)).dusk - light(dayOf(w.t)).dawn);
  const saves = 1 - Math.min(0.24, 0.12 * roomsOf(w, "kitchen")), short = h.rations === "short" ? N.short : 1;
  const thirst = sky.heat >= 33 ? N.scorchDrinks : sky.heat > 27 ? N.hotDrinks : N.drinks;
  const lamps = h.lit ? h.yard.lamps * N.lampCharge * (dark / 12) : 0, metal = sum(athome(w).map((p) => p.implants.length)) * N.implantCharge;
  return {
    food: n * N.eats * saves * short,
    water: n * thirst * short,
    charge: lamps + metal + (w.radio ? N.radioCharge : 0) + (h.warm === "charge" ? n * N.warmCharge * cold : 0),
    timber: h.warm === "wood" ? n * N.warmWood * cold * (1 - Math.min(0.6, 0.3 * h.yard.stove)) : 0,
  };
}
/** What a key starts up, by the kind of place it's in. */
export const STARTS: Record<string, "power" | "water"> = { power: "power", water: "water" };
const STARTERS = PLACES.filter((p) => STARTS[p.kind]);
export const running = (w: World, what: "power" | "water") => STARTERS.some((p) => STARTS[p.kind] === what && w.places[p.id]?.on != null);
/** What a day brings in by itself. */
export function makes(w: World, day = dayOf(w.t)): { food: number; water: number; charge: number } {
  const y = w.home.yard, sky = weatherOf(w, day), s = seasonOf(day), sun = (light(day).dusk - light(day).dawn) / 12;
  const under = Math.min(y.beds, y.glass * 4), grows = (under * N.glassGrows[s] + (y.beds - under) * N.grows[s]) / Math.max(1, y.beds), minded = Math.min(1, (0.35 + growers(w) * 6) / Math.max(1, y.beds));
  const out = { food: y.beds * N.bedGives * grows * minded * (w.flags.bees ? 1.1 : 1) + (w.flags.bees && s !== "winter" ? 0.6 : 0), water: (0.35 + y.tanks) * N.tankCatches * sky.rain * 0.55 + y.well * N.wellGives, charge: y.panels * N.panelGives * 0.62 * sun * (sky.sky === "clear" || sky.sky === "scorch" ? 1.15 : 0.6) };
  for (const t of w.home.taken) if (t.post && t.crew > 0) {
    const g = POST_GIVES[PLACE[t.id]?.kind ?? ""] ?? {};
    // a farm's still a farm in January, but only just
    out.food += (g.food ?? 0) * (0.45 + N.grows[s] * 0.5) * Math.min(1, 0.4 + t.crew * 0.2);
    out.water += g.water ?? 0;
    out.charge += g.charge ?? 0;
  }
  if (running(w, "power")) out.charge += N.yardGives;
  if (running(w, "water")) out.water += N.pumpGives;
  return out;
}
/** What an outpost sends home in a day, by the kind of place it is. */
export const POST_GIVES: Record<string, Partial<Stores>> = {
  farm: { food: 6 }, plots: { food: 4 }, pub: { water: 2.5 }, water: { water: 14 }, power: { charge: 5 }, works: { parts: 1, timber: 1.5 }, tools: { timber: 2 }, hospital: { medicine: 0.6 },
  surgery: { medicine: 0.25 }, mast: { charge: 1 }, depot: { parts: 1.2 }, studio: { parts: 0.8 }, market: { food: 1 },
};
const growers = (w: World) => athome(w).filter((p) => p.job === "grow" && !isChild(w, p)).length + Math.min(w.home.settlers * 0.4, w.home.yard.beds / 5);

/** How many days something will last, counting what comes in, and the ones who are out: they'll want feeding tonight. */
export function lasts(w: World, g: "food" | "water" | "charge"): number {
  const use = needs(w, Math.max(mouths(w), heads(w)))[g] - (g === "water" ? w.home.yard.tanks * N.tankCatches * 0.12 + w.home.yard.well * N.wellGives + (running(w, "water") ? N.pumpGives : 0) : makes(w)[g]);
  return use <= 0.02 ? 99 : w.home.stores[g] / use;
}

/** Something that lifts them, or gets them down, for a while. */
export function mood(w: World, why: string, worth: number, fades = Math.max(0.4, Math.abs(worth) / 9)) {
  const had = w.home.moods.find((m) => m.why === why);
  if (worth >= 7) w.last.good = w.t;
  // the tenth good night in a row isn't ten times as good
  const most = Math.max(Math.abs(worth) * 1.3, 2);
  if (had) Object.assign(had, { worth: clamp(had.worth + worth * 0.6, -most, most), fades });
  else w.home.moods.push({ why, worth, fades });
}
/** What their spirits are heading for, and every reason. */
export function spiritsOf(w: World): { to: number; why: { why: string; worth: number }[] } {
  const why = w.home.moods.map((m) => ({ why: m.why, worth: Math.round(m.worth) }));
  const say = (t: string, worth: number) => worth && why.push({ why: t, worth: Math.round(worth) });
  const food = w.home.stores.food / Math.max(0.1, needs(w).food), water = w.home.stores.water / Math.max(0.1, needs(w).water), beds = bedsOf(w), n = heads(w);
  say(food < 0.3 ? "Nothing to eat" : "Not enough to eat", food < 0.3 ? -18 : food < 1.5 ? -6 : 0);
  say("Plenty in the stores", food > 8 ? 5 : 0);
  say(water < 0.3 ? "Nothing to drink" : "Not enough to drink", water < 0.3 ? -20 : water < 1 ? -6 : 0);
  if (w.home.rations === "short") say("Short rations", -7);
  say("Too many to a room", n > beds ? -Math.min(16, (n - beds) * 1.5) : 0);
  say("A bed each", n <= beds && n > 6 ? 4 : 0);
  if (w.home.warm === "none" && weatherOf(w, dayOf(w.t)).heat < 6) say("Cold", -14);
  say("Somewhere quiet to sit", roomsOf(w, "chapel") ? 4 : 0);
  say("Things growing", Math.min(5, w.home.yard.beds * 0.3));
  const shut = (w.t - (w.last.good ?? 0)) / 24; // nobody says it out loud, but it's a long time to look at one wall
  say("The same wall every day", shut > 6 ? -Math.min(9, (shut - 6) * 0.6) : 0);
  const lead = w.people[w.leader];
  if (lead && !lead.dead) say(`${lead.name}`, Math.round((stat(w, lead, "charm") - 5) * 1.6));
  else say("Nobody to follow", -12);
  return { to: clamp(N.spiritsHome + sum(why.map((x) => x.worth))), why: why.filter((x) => x.worth) };
}

// ------------------------------------------------------------------------------------------ an hour at home
/** Where somebody is once it's dark: on the wall if they're wanted there, or round the fire till about ten if it's dry and nothing's
 *  got in, and then asleep. Null by day, and for the ones who don't sleep. */
export function afterDark(w: World, p: Person | null): "wall" | "fire" | "in" | "bed" | null {
  if (!isDark(w.t) || (p && isMachine(p))) return null;
  const h = hourOf(w.t), s = w.siege && !w.siege.done ? w.siege : null, sky = weatherOf(w, dayOf(w.t));
  if (p && s?.guards[p.id]) return "wall";
  if (s && (s.played || s.all || s.inside)) return "in";
  if (h >= 22 || h < 5) return "bed";
  return sky.heat < 6 || ["rain", "storm", "snow", "dust"].includes(sky.sky) ? "in" : "fire";
}
/** Everyone eats, drinks, gets warmer or colder, mends, tires and sleeps, for part of a day. */
export function hourAtHome(w: World, hours: number) {
  const h = w.home, d = hours / 24, use = needs(w), day = dayOf(w.t), hour = hourOf(w.t), gives = makes(w, day), { dawn, dusk } = light(day), cap = capacity(w);
  const lit = Math.max(0, Math.min(hour + hours, dusk) - Math.max(hour, dawn)) / Math.max(1, dusk - dawn);
  h.stores.food = Math.max(0, h.stores.food - use.food * d);
  h.stores.water = Math.max(0, h.stores.water - use.water * d);
  h.stores.charge = Math.max(0, h.stores.charge - use.charge * d);
  h.stores.timber = Math.max(0, h.stores.timber - use.timber * d);
  // what's grown is brought in while it's light, as far as there's room for it; rain falls all day
  h.stores.food += Math.max(0, Math.min(gives.food * lit, cap.food - h.stores.food));
  h.stores.water += Math.max(0, Math.min(gives.water * d, cap.water - h.stores.water));
  h.stores.charge += gives.charge * lit;
  h.stores.food -= Math.max(0, h.stores.food - 14) * (roomsOf(w, "store") ? N.rotStore : N.rot) * d;
  h.stores.charge -= Math.max(0, h.stores.charge - 6) * N.leak * d;
  if (h.warm === "wood" && use.timber > 0 && h.stores.timber <= 0) h.warm = h.stores.charge > 6 ? "charge" : "none";
  const starving = h.stores.food <= 0.01, dry = h.stores.water <= 0.01, cold = h.warm === "none" && weatherOf(w, day).heat < 4;
  w.flags.hungry = starving ? (w.flags.hungry ?? 0) + hours : 0;
  w.flags.thirsty = dry ? (w.flags.thirsty ?? 0) + hours : 0;
  const clinic = roomsOf(w, "clinic"), doctors = athome(w).filter((p) => p.job === "doctor" && p.sick < 40), best = Math.max(0, ...doctors.map((p) => able(w, p, "hands", "medicine")));
  const night = isDark(w.t), work = !night && hour >= dawn + 0.5 && hour < Math.max(dawn + 8, Math.min(dusk, 19));
  for (const p of athome(w)) {
    // nobody goes at the same pace: the small and the old go first
    const soft = (starving || dry) && 1.5 - stat(w, p, "toughness") * 0.09 + ((hashSeed(w.seed, p.id) % 100) / 100 - 0.5) * 0.7;
    if (starving && w.flags.hungry > 36) p.hurt = clamp(p.hurt + 8 * d * Number(soft));
    if (dry && w.flags.thirsty > 24) p.hurt = clamp(p.hurt + 20 * d * Number(soft));
    if (cold) p.sick = clamp(p.sick + 9 * d);
    const resting = p.job === "rest" || p.sick > 30 || p.hurt > 45 || (night && p.job !== "watch") || (!night && p.job === "watch");
    p.tired = clamp(p.tired - (resting ? N.tiredRest * (night ? 1.7 : 1) : 0) * d + (work && !resting ? N.tiredWork * 2 : night && p.job === "watch" ? N.tiredWatch * 2 : 0) * d);
    if (!starving && !dry) p.hurt = clamp(p.hurt - (N.healDay * (resting ? 1.3 : 0.8) + (best ? N.healDoctor * (0.3 + best / 14) * (1 + clinic * 0.35) : 0)) * d);
    p.strain = clamp(p.strain + (N.strainDay * (1 + roomsOf(w, "chapel") * 0.4 + (h.spirits - 50) / 60) + (starving || dry ? 9 : 0)) * d);
    if (work && !resting) labour(w, p, hours / 11);
  }
  if (work) settlersWork(w, hours / 11);
}

/** What one person gets done in a day at whatever they're doing, `share` being how much of a day it was. */
function labour(w: World, p: Person, share: number) {
  const young = isChild(w, p) ? 0.35 : 1, h = w.home;
  if (p.job === "build" || p.job === "mend") {
    const go = (0.55 + skill(w, p, "building") * 0.1 + stat(w, p, "strength") * 0.045) * share * young;
    learn(p, "building", 0.05 * share);
    if (p.job === "mend") mendWall(w, go);
    else buildOn(w, go);
  } else if (p.job === "make") craft(w, p, share * young);
  else if (p.job === "train") {
    learn(p, w.last.drill && (dayOf(w.t) + p.name.length) % 2 ? "shooting" : "fighting", 0.09 * share * (1 + roomsOf(w, "school") * 0.4));
    w.last.drill = w.t;
  } else if (p.job === "study") w.flags.study = (w.flags.study ?? 0) + (0.4 + able(w, p, "wits", "machines") * 0.09) * share * (1 + roomsOf(w, "study") * 0.5);
  else if (p.job === "doctor") learn(p, "medicine", 0.03 * share);
  else if (p.job === "grow") learn(p, "scavenging", 0.01 * share);
  else if (p.job === "teach") {
    const best = (Object.keys(p.skills) as (keyof typeof p.skills)[]).sort((a, b) => p.skills[b] - p.skills[a])[0];
    for (const c of athome(w)) if (c.id !== p.id && ageOf(w, c) < 18 && ageOf(w, c) > 5) learn(c, best, 0.05 * share * (1 + roomsOf(w, "school") * 0.6));
  } else if (p.job === "talk") h.spirits = clamp(h.spirits + stat(w, p, "charm") * 0.05 * share);
}
function settlersWork(w: World, share: number) {
  const n = w.home.settlers * N.settlerWork * 0.6;
  if (n <= 0) return;
  if (worst(w).health < 70) mendWall(w, n * share * 0.6);
  buildOn(w, n * share * (worst(w).health < 70 ? 0.4 : 1));
}

export const worst = (w: World) => POSTS.map((post) => ({ post, ...w.home.wall[post] })).sort((a, b) => a.health - b.health)[0];
function mendWall(w: World, go: number) {
  const at = worst(w), torn = w.flags.torn ?? 0;
  // spikes and wire that came down in the night go back up, once the wall itself is sound
  if (torn > 0 && at.health > 80 && w.home.stores.timber >= 3) {
    const did = Math.min(1.5, (w.flags.putback ?? 0) + go / 0.8), back = Math.min(torn, Math.floor(did), Math.floor(w.home.stores.timber / 3));
    w.flags.putback = did - back;
    w.flags.torn = torn - back;
    w.home.yard.traps += back;
    w.home.stores.timber -= back * 3;
    return;
  }
  if (at.health >= 99.5) return buildOn(w, go);
  const need = Math.min(go * N.mendDay * (at.tier > 1 ? 0.7 : 1), 100 - at.health), cost = (need / N.mendDay) * N.mendTimber, have = w.home.stores.timber;
  const does = cost > have ? need * (0.35 + 0.65 * (have / Math.max(0.01, cost))) : need; // with nothing to mend it with, they make do
  w.home.stores.timber = Math.max(0, have - cost);
  w.home.wall[at.post].health = clamp(at.health + does);
}
export function buildOn(w: World, go: number) {
  while (go > 0 && w.home.works.length) {
    const job = w.home.works[0], does = Math.min(go, job.need - job.done);
    job.done += does;
    go -= does + 1e-9;
    if (job.done >= job.need - 1e-6) {
      w.home.works.shift();
      finished(w, job.what);
    } else return;
  }
}
/** The workshop: rounds first, then filters. Without one it's slow going on a table in the yard. */
function craft(w: World, p: Person, share: number) {
  const s = w.home.stores, fast = 0.5 + roomsOf(w, "workshop") * 0.9, go = share * (0.4 + able(w, p, "hands", "building") * 0.08) * fast;
  learn(p, "machines", 0.03 * share);
  if (s.parts < 1) return;
  const rounds = s.rounds < 20 + ours(w).length * 5, much = Math.min(s.parts, go * (rounds ? 0.8 : 0.5));
  s.parts -= much;
  if (rounds) s.rounds += much * 7;
  else s.filters += much * 2;
}

// ------------------------------------------------------------------------------------------ building
/** What something would cost, how long it would take, and why it can't be done (if it can't). */
export function costOf(w: World, what: string): { name: string; says: string; timber: number; parts: number; days: number; stop: string | null } {
  const h = w.home, r = (n: number) => Math.max(0, Math.round(n));
  const enough = (c: { name: string; says: string; timber: number; parts: number; days: number }, stop: string | null = null) => ({
    ...c,
    stop: stop ?? (h.works.some((x) => x.what === what) ? "already started" : h.stores.timber + 0.5 < c.timber ? `needs ${c.timber} timber` : h.stores.parts + 0.5 < c.parts ? `needs ${c.parts} parts` : null),
  });
  const [verb, rest = ""] = what.split(/:(.*)/), [a, at = ""] = what.split("@");
  if ((YARD as readonly string[]).includes(what)) {
    const k = WORKS[what], have = what === "radio" ? (w.radio ? 1 : 0) : (h.yard as unknown as Record<string, number>)[YARD_AS[what]] + h.works.filter((x) => x.what === what).length + (what === "traps" ? (w.flags.torn ?? 0) : 0);
    const most = what === "glass" ? Math.floor(h.yard.beds / 4) : k.most ?? Math.floor(k.roof ? roofOf(w) / k.roof : yardOf(h) / k.yard!);
    return enough({ name: k.name, says: k.says, timber: k.timber, parts: k.parts, days: k.days }, have >= most ? (what === "glass" ? (most ? "every bed's under glass" : "needs four beds first") : k.roof ? "no roof left for one" : k.yard ? "no ground left for one" : "that's all it needs") : null);
  }
  if (verb === "wall") {
    const post = rest as Post, long = stretches(h)[post], tier = h.wall[post].tier + 1, k = TIERS[tier];
    if (!k) return { name: "", says: "", timber: 0, parts: 0, days: 0, stop: "it's as strong as it gets" };
    return enough({ name: `${post === "gate" ? "the gate" : `the ${post} wall`} in ${k.name}`, says: k.says, timber: r(long * k.timber), parts: r(long * k.parts), days: Math.max(1, long * k.days) });
  }
  if (what === "long") {
    const long = h.plan?.long ?? 0;
    return enough({ name: "the longer wall", says: `${Math.round(long)} metres of it`, timber: r(long * TIERS[0].timber), parts: 0, days: Math.max(1, long * TIERS[0].days) }, h.plan ? null : "nothing staked out");
  }
  if (a.startsWith("room:")) {
    const k = ROOMS[a.slice(5) as RoomKind], t = h.taken.find((x) => x.id === at);
    const used = (t?.rooms.length ?? 0) + h.works.filter((x) => x.what.startsWith("room:") && x.what.endsWith(`@${at}`)).length;
    return enough({ name: `${k.name} in ${buildingOf(at).called}`, says: k.says, timber: k.timber, parts: k.parts, days: k.days }, !t ? "it isn't yours" : used >= t.most ? "no rooms left in there" : null);
  }
  if (a === "shut") {
    const t = h.taken.find((x) => x.id === at), next = (t?.shut ?? 0) + 1;
    if (next >= SHUT.names.length) return { name: "", says: "", timber: 0, parts: 0, days: 0, stop: "nothing's getting in there" };
    return enough({ name: `${buildingOf(at).called}, ${SHUT.names[next]}`, says: "Somewhere to go if the wall doesn't hold.", timber: SHUT.timber[next], parts: SHUT.parts[next], days: SHUT.days[next] });
  }
  if (a === "take") return enough({ name: buildingOf(at).called, says: `Room for ${roomsIn(at)} more ${roomsIn(at) === 1 ? "thing" : "things"}.`, timber: TAKE.timber, parts: 0, days: TAKE.days }, h.taken.some((t) => t.id === at) ? "it's yours" : null);
  const b = buildingOf(at); // down@
  return enough({ name: `${b.called}, pulled down`, says: `${Math.round(b.area * DOWN.timber)} timber and ${Math.round(b.area * DOWN.parts)} parts out of it, and nothing left to stand in.`, timber: 0, parts: 0, days: Math.max(2, b.area * DOWN.days) });
}
export const YARD_AS: Record<string, keyof Home["yard"]> = { tank: "tanks", bed: "beds", glass: "glass", panel: "panels", lamp: "lamps", tower: "towers", traps: "traps", stove: "stove", well: "well" };

export function start(w: World, what: string): boolean {
  const c = costOf(w, what);
  if (c.stop) return false;
  w.home.stores.timber = Math.max(0, w.home.stores.timber - c.timber);
  w.home.stores.parts = Math.max(0, w.home.stores.parts - c.parts);
  w.home.works.push({ id: newId(w, "w"), what, need: c.days, done: 0 });
  return true;
}
/** Stop building something: what's been put into it so far is lost, the rest comes back. */
export function stopWork(w: World, id: string) {
  const i = w.home.works.findIndex((x) => x.id === id), job = w.home.works[i];
  if (!job) return;
  w.home.works.splice(i, 1);
  const c = costOf(w, job.what), left = 1 - job.done / job.need;
  w.home.stores.timber += Math.floor(c.timber * left);
  w.home.stores.parts += Math.floor(c.parts * left);
}

function finished(w: World, what: string) {
  const h = w.home, [a, at = ""] = what.split("@");
  let says = "";
  if (YARD_AS[what]) {
    const again = h.yard[YARD_AS[what]]++ > 0, name = WORKS[what].name;
    says = !again ? `There's ${name} now.` : what === "traps" ? "There's more wire out there now." : `There's ${name.startsWith("a ") ? name.replace(/^a /, "another ") : name.replace("over", "over another")} now.`;
  } else if (what === "radio") {
    w.radio = true;
    says = "The radio's working. Nothing on it yet but weather.";
  } else if (what.startsWith("wall:")) {
    const post = what.slice(5) as Post;
    h.wall[post] = { ...h.wall[post], tier: Math.min(3, h.wall[post].tier + 1), health: 100 };
    says = `${post === "gate" ? "The gate" : `The ${post} wall`} is ${TIERS[h.wall[post].tier].name} now.`;
  } else if (what === "long" && h.plan) {
    longer(w);
    says = "The longer wall's up. It's all ours in there now.";
  } else if (a.startsWith("room:")) {
    h.taken.find((t) => t.id === at)?.rooms.push({ kind: a.slice(5) as RoomKind } as Room);
    says = `There's ${ROOMS[a.slice(5) as RoomKind].name} in ${buildingOf(at).called}.`;
  } else if (a === "shut") {
    const t = h.taken.find((x) => x.id === at);
    if (t) t.shut++;
    says = `${cap(buildingOf(at).called)} ${isAre(buildingOf(at).called)} ${SHUT.names[t?.shut ?? 1]}.`;
  } else if (a === "take") {
    if (!h.taken.some((t) => t.id === at)) h.taken.push(taking(w, at));
    says = `${cap(buildingOf(at).called)} ${isAre(buildingOf(at).called)} ours.`;
  } else if (a === "down") {
    const b = buildingOf(at);
    h.stores.timber += Math.round(b.area * DOWN.timber);
    h.stores.parts += Math.round(b.area * DOWN.parts);
    h.taken = h.taken.filter((t) => t.id !== at);
    w.flags[`down:${at}`] = w.t;
    says = `${cap(b.called)} ${isAre(b.called)} gone. You can see further.`;
  }
  w.news.push({ at: w.t, kind: "home", says, who: null });
  mood(w, "Something built", 3, 0.5);
}
export const taking = (w: World, id: string): Taken => ({ id, since: w.t, rooms: [], most: roomsIn(id), shut: 0, post: !inside(w.home.ring, buildingOf(id).middle[0], buildingOf(id).middle[1]), crew: 0 });

/** The staked-out wall is up: that's home now. The stretches keep what shape they were in, thinned by how much is new. */
function longer(w: World) {
  const h = w.home, was = stretches(h), plan = h.plan!, gate = onRing(plan.ring, h.gate[0], h.gate[1]);
  h.ring = plan.ring;
  h.gate = gate;
  h.plan = null;
  const now = stretches(h);
  for (const p of POSTS) {
    const kept = clamp(was[p] / Math.max(1, now[p]), 0, 1), s = h.wall[p];
    if (kept < 0.75) h.wall[p] = { ...s, tier: Math.max(0, s.tier - (kept < 0.45 ? 2 : 1)), health: clamp(s.health * kept + 85 * (1 - kept)) };
  }
  for (const t of h.taken) t.post = !inside(h.ring, buildingOf(t.id).middle[0], buildingOf(t.id).middle[1]);
}

// ------------------------------------------------------------------------------------------ who does what
/** How many pairs of eyes the wall wants after dark. */
export const watchersWanted = (w: World) => Math.max(1, Math.round(sum(POSTS.map((p) => stretches(w.home)[p])) / 170 - w.home.yard.towers * 0.5));
export const settlersWatching = (w: World) => Math.floor(w.home.settlers * 0.22);

/** Everybody finds something to do, unless you've already said. */
export function foreman(w: World) {
  const home = athome(w).filter((p) => !isChild(w, p)), h = w.home, left: Person[] = [];
  for (const p of athome(w)) if (isChild(w, p)) p.job = "rest";
  for (const p of home) {
    if (p.sick > 30 || p.hurt > 42 || p.tired > 82 || p.strain > 82) {
      if (!p.set || p.sick > 45 || p.hurt > 60) p.job = "rest";
    } else if (!p.set) left.push(p);
  }
  const on = (j: Job) => home.filter((p) => p.job === j && !left.includes(p)).length;
  const take = (j: Job, n: number, by: (p: Person) => number) => {
    for (let i = on(j); i < n && left.length; i++) {
      left.sort((a, b) => by(b) - by(a) || (a.id < b.id ? -1 : 1));
      left.shift()!.job = j;
    }
  };
  // nobody just out of bed, or past seventy, picks up a hammer or a night on the wall while there's anybody else
  const up = (p: Person) => -(p.sick > 8 ? 12 : 0) - (p.hurt > 22 ? 12 : 0) - (p.baby ? 14 : 0) - Math.max(0, ageOf(w, p) - 60) * 0.5;
  const poorly = athome(w).filter((p) => p.sick > 12 || p.hurt > 15 || p.bite).length;
  if (poorly) take("doctor", poorly > 5 ? 2 : 1, (p) => able(w, p, "hands", "medicine") + p.nature.kind);
  take("watch", Math.max(1, watchersWanted(w) - settlersWatching(w)), (p) => stat(w, p, "senses") + stat(w, p, "nerve") * 0.7 - p.tired * 0.06 - (ageOf(w, p) < 17 ? 4 : 0) - skill(w, p, "building") * 0.5 + up(p));
  if (h.yard.beds && w.home.settlers * 0.4 < h.yard.beds / 5) take("grow", Math.ceil(h.yard.beds / 7), (p) => (p.past === "grower" ? 6 : 0) + p.nature.patient);
  if (worst(w).health < 78 || (w.flags.torn ?? 0) > 0) take("mend", worst(w).health < 45 ? 3 : 1, (p) => able(w, p, "strength", "building") + up(p));
  if (h.works.length) take("build", Math.min(3, 1 + h.works.length), (p) => able(w, p, "strength", "building") + up(p));
  if (w.found.length > 1 || h.implants.some((i) => !i.looked) || h.stores.papers >= 1) take("study", 1, (p) => able(w, p, "wits", "machines") + (ageOf(w, p) > 60 ? 3 : 0));
  if (home.some((p) => ageOf(w, p) < 18) && roomsOf(w, "school")) take("teach", 1, (p) => ageOf(w, p) * 0.1 + p.nature.patient);
  if (h.stores.parts > 4 && (h.stores.rounds < 25 || h.stores.filters < 6)) take("make", 1, (p) => able(w, p, "hands", "machines"));
  for (const p of left) p.job = p.tired > 45 || p.strain > 45 || p.sick > 8 || p.hurt > 22 ? "rest" : p.id === w.leader ? "talk" : p.stats.nerve + p.stats.strength > 11 ? "train" : "rest";
}

/** Once a day, first thing: how everyone's bearing up. */
export function morningAtHome(w: World) {
  const h = w.home, r = dice(w), { to } = spiritsOf(w);
  h.spirits = clamp(h.spirits + (to - h.spirits) * 0.22);
  for (const m of h.moods) m.worth -= Math.sign(m.worth) * Math.min(Math.abs(m.worth), m.fades);
  h.moods = h.moods.filter((m) => Math.abs(m.worth) > 0.4);
  for (const t of h.taken) if (t.post && t.crew > 0) {
    const g = POST_GIVES[PLACE[t.id]?.kind ?? ""] ?? {};
    for (const k of ["parts", "timber", "medicine"] as Good[]) if (g[k]) h.stores[k] += g[k]!;
  }
  for (const p of ours(w)) {
    for (const x of p.wounds.slice()) if (WOUNDS[x.what].days && w.t - x.since > WOUNDS[x.what].days! * 24) p.wounds.splice(p.wounds.indexOf(x), 1);
    if (p.set && p.job !== "rest" && (p.sick > 45 || p.hurt > 60)) p.set = false;
  }
  const parched = (w.flags.thirsty ?? 0) > 30, starved = (w.flags.hungry ?? 0) > 44;
  if (h.settlers > 0 && (parched || starved)) {
    const n = Math.min(h.settlers, Math.max(1, whole(r, h.settlers * (parched ? 0.2 : 0.12)))), died = r.chance(parched ? 0.5 : 0.25) ? 1 : 0;
    h.settlers -= n;
    h.tally.left += n - died;
    h.tally.buried += died;
    w.news.push({ at: w.t, kind: died ? "death" : "home", says: `${n - died ? `${n - died === 1 ? "One" : n - died} of them packed up and went to look for ${parched ? "water" : "something to eat"}.` : ""}${died ? `${n - died ? " And one" : "One"} of the old ones died${parched ? ". Of thirst, in England" : ""}.` : ""}`, who: null });
    mood(w, parched ? "Nothing to drink, and people going" : "Nothing to eat, and people going", -5);
  }
  if (h.spirits < 24 && h.settlers > 0 && r.chance((24 - h.spirits) * 0.012)) {
    const n = Math.min(h.settlers, whole(r, 1 + h.settlers * 0.06));
    h.settlers -= n;
    h.tally.left += n;
    h.stores.food = Math.max(0, h.stores.food - n * 2);
    w.news.push({ at: w.t, kind: "home", says: n === 1 ? "Somebody went in the night. They took some food." : `${n} of them went in the night, and some of the food went with them.`, who: null });
  }
  foreman(w);
}
export type { Work };
