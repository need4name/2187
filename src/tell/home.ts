// Everything the game says about home: the one line that says how we stand, and the pages behind it.
import { dateOf, dayOf, isDark, light, lying, partOf, seasonOf, weatherOf } from "../world/calendar";
import { KINDS, N, NEAR, PLACE, ROOMS, ROOM_KINDS, SHUT, TIERS, WORKS, YARD } from "../world/content";
import { sum } from "../world/dice";
import { POST_GIVES, bedsOf, buildingOf, capacity, costOf, lasts, makes, needs, roomsOf, running, settlersWatching, spiritsOf, watchersWanted, worst, yardOf } from "../world/home";
import { toStart } from "../world/keys";
import { around, inside } from "../world/land";
import { outsideNow } from "../world/night";
import { abed, athome, heads, isChild, ours } from "../world/people";
import { emptied, promises, whereIs } from "../world/places";
import { GOODS, POSTS, type Good, type Post, type RoomKind, type World } from "../world/types";
import { CALLED, amounts, cap, inWords, listed, plural, roughly } from "../world/words";
import { head, tie, words, type Block, type Choice, type Goods, type Sheet, type Words } from "./blocks";
import { face } from "./people";

/** How long something will last, the way you'd say it: "for 4 days", "for one". */
export function forDays(n: number): string {
  return n >= 60 ? "for as long as we like" : n < 0.35 ? "for today, if that" : n < 1.5 ? "for a day" : `for ${inWords(Math.round(n))} days`;
}
/** "for 1" when it follows something else that's said "days" already. */
const briefly = (n: number) => (n >= 60 ? "plenty" : n < 0.35 ? "nearly gone" : n < 1.5 ? "for one" : `for ${inWords(Math.round(n))}`);

/** The one line over the faces, in its parts: the dead are counted first after dark, then what's left to eat and drink,
 *  then whatever else you ought to know. */
export function lineParts(w: World): { outside: Words; stores: { name: string; act: string; much: string; bad: boolean }[]; food: Words; rest: Words } {
  const food = lasts(w, "food"), water = lasts(w, "water"), bad = (n: number, t: string) => (n < 1.5 ? `*${t}*` : t);
  const days = (n: number, after = false) => (n >= 60 ? "plenty" : n < 0.35 ? "nearly gone" : after ? `for ${Math.max(1, Math.round(n))}` : `for ${n < 1.5 ? "a day" : `${Math.round(n)} days`}`);
  let outside = "";
  if (isDark(w.t)) {
    const out = outsideNow(w), yard = w.siege?.inside ?? 0;
    outside = yard > 0 ? `*${cap(roughly(yard))} in the yard.*` : out < 1 ? "Nothing outside." : `${cap(roughly(out))} outside.`;
  }
  const out = w.parties.length, job = w.home.works[0], poorly = athome(w).filter(abed), low = worst(w);
  let rest = "";
  if (poorly.length) rest = `${tie(poorly.length > 1 ? `${cap(inWords(poorly.length))} of us` : poorly[0].name, poorly.length > 1 ? "open:people" : `open:person:${poorly[0].id}`)} ${poorly.length > 1 ? "are" : "is"} in bed.`;
  else if (low.health < 40) rest = `${tie(low.post === "gate" ? "The gate" : `The ${low.post} wall`, `open:wall:${low.post}`)}'s going.`;
  else if (job) rest = `Building ${tie(costOf(w, job.what).name, "open:works")}.`;
  else if (!out && !isDark(w.t)) rest = "Nobody's out.";
  return {
    outside, rest,
    stores: [{ name: "Food", act: "open:stores", much: days(food).replace("for ", ""), bad: food < 1.5 }, { name: "Water", act: "open:stores", much: days(water).replace("for ", ""), bad: water < 1.5 }],
    food: food >= 60 && water >= 60 ? `Plenty of ${tie("food", "open:stores")} and ${tie("water", "open:stores")}.` : `${tie("Food", "open:stores")} ${bad(food, days(food))}, ${tie("water", "open:stores")} ${bad(water, days(water, food >= 0.35))}.`,
  };
}
export function line(w: World): Words {
  const l = lineParts(w);
  return [l.outside, l.food, l.rest].filter(Boolean).join(" ");
}

const SKY: Record<string, string> = { clear: "Clear", cloud: "Grey", rain: "Rain", storm: "A storm", scorch: "Too hot to stand in", frost: "Frost", snow: "Snow", dust: "Dust, on the west wind" };
/** "3 May 2187. Morning. Clear, and warm." */
export function today(w: World): string {
  const day = dayOf(w.t), at = dateOf(day), sky = weatherOf(w, day), feels = ["scorch", "frost", "snow", "dust"].includes(sky.sky) ? "" : sky.heat > 26 ? ", and hot" : sky.heat > 17 ? ", and warm" : sky.heat < 5 ? ", and cold" : "";
  return `${at.says} ${at.year}. ${cap(partOf(w.t).says)}. ${lying(w, day) && sky.sky !== "snow" ? "Snow on the ground, and hard" : SKY[sky.sky]}${feels}.`;
}
export const spirits = (n: number) => (n > 78 ? "People are singing" : n > 62 ? "People are happy enough" : n > 48 ? "People are all right" : n > 34 ? "People are low" : n > 20 ? "People have stopped talking" : "People are packing bags");

/** What the home button opens: everything there is to see to, and how each of them stands. */
export function homePage(w: World): Sheet {
  const h = w.home, food = lasts(w, "food"), water = lasts(w, "water"), low = worst(w), job = h.works[0], n = heads(w), ill = ours(w).filter(abed).length;
  const met = Object.values(w.camps).filter((c) => c.met && !c.gone), angry = met.filter((c) => c.war != null).length, items: Choice[] = [
    { icon: "person", word: "Everyone", says: `${inWords(n)} of us${ill ? `, ${inWords(ill)} in bed` : ""}`, act: "open:people", bad: ill > 1 },
    { icon: "food", word: "Stores", says: `food ${briefly(food)}, water ${briefly(water)}`, act: "open:stores", bad: food < 1.5 || water < 1.5 },
    { icon: "tools", word: "Build", says: job ? `${costOf(w, job.what).name}, ${far(job.done / job.need)}` : "nothing started", act: "open:works" },
    { icon: "wall", word: "The wall", says: low.health < 40 ? `${low.post === "gate" ? "the gate" : low.post}'s going` : low.health < 70 ? "wants mending" : "holding", act: "open:wall", bad: low.health < 40 },
    { icon: "talk", word: "Neighbours", says: angry ? `${inWords(angry)} at war with us` : met.length ? `${inWords(met.length)} we know of` : "none, that we know of", act: "open:camps", bad: angry > 0 },
    { icon: "papers", word: "On the table", says: w.found.length ? `${inWords(w.found.length)} ${plural(w.found.length, "thing")}${w.tied.length ? `, ${inWords(w.tied.length)} tied up` : ""}` : "nothing yet", act: "open:found" },
    { icon: "bell", word: "What happened", says: "the last few days", act: "open:report" },
    { icon: "sun", word: "Let the days go by", says: "till somebody needs you", act: "sun:days" },
  ];
  return {
    id: "home", title: "Home", under: today(w),
    blocks: [{ is: "choices", items }, { is: "string" }, words(`${spirits(h.spirits)}. ${tie("Why?", "open:spirits")}`), words(`${w.record.days ? `${cap(inWords(w.record.days))} ${plural(w.record.days, "night")} behind this wall.` : "The first day anybody's kept count."} ${tie("Save, or start again", "open:saves")}`, { soft: true })],
  };
}
export const far = (u: number) => (u < 0.12 ? "just started" : u < 0.4 ? "begun" : u < 0.6 ? "half done" : u < 0.88 ? "nearly there" : "all but done");

export function spiritsPage(w: World): Sheet {
  const { to, why } = spiritsOf(w), h = w.home;
  return {
    id: "spirits", title: `${spirits(h.spirits)}.`, under: to > h.spirits + 6 ? "Better than yesterday." : to < h.spirits - 6 ? "Worse than yesterday." : "Much the same as yesterday.",
    blocks: [{ is: "reasons", rows: why.sort((a, b) => Math.abs(b.worth) - Math.abs(a.worth)).slice(0, 12) }, ...(h.spirits < 34 && h.settlers ? [words("Some of them won't stay for much more of this.", { bad: true })] : [])],
  };
}

const USED: Partial<Record<Good, string>> = { medicine: "fevers, wounds and bites", timber: "building, mending, the fire", rounds: "somebody has to make them", parts: "building, and making rounds", filters: "for bad water, and worse air", plm: "somebody'll want it", papers: "somebody ought to read them", charge: "lamps, and whatever's fitted" };
export function storesPage(w: World): Sheet {
  const h = w.home, use = needs(w), gives = makes(w), room = capacity(w), rows: Goods[] = [];
  for (const g of GOODS) {
    const n = h.stores[g];
    if (n < 0.5 && (g === "plm" || g === "papers" || g === "filters")) continue;
    const last = g === "food" || g === "water" || (g === "charge" && use.charge > 0.05) ? lasts(w, g) : null;
    const comes = g === "food" || g === "water" || g === "charge" ? gives[g] : 0;
    rows.push({
      good: g, name: cap(CALLED[g]), much: String(Math.floor(n)),
      says: last != null ? `${last >= 60 ? "as long as we like" : forDays(last)}${comes >= 0.7 ? `, and ${inWords(Math.round(comes))} more a day` : ""}` : USED[g] ?? "",
      bad: last != null ? last < 1.5 : g === "medicine" && n < 2,
      ...(mightHave(w, g).length ? { act: `open:town:${g}` } : {}),
    });
  }
  const blocks: Block[] = [{ is: "goods", rows }];
  const full = h.stores.food > room.food * 0.95 ? "food" : h.stores.water > room.water * 0.95 ? "water" : null;
  if (full) blocks.push(words(`There's nowhere to put any more ${full}. ${tie("Make room", "open:works")}`));
  const start = toStart(w);
  if (h.keys.length) blocks.push(words(`${h.keys.length > 1 ? `${cap(inWords(h.keys.length))} keys` : "A key"} on the hook, to ${listed([...new Set(h.keys.map((k) => ({ power: "something with cables going in", water: "something with pipes going in", sky: "nothing anybody here has ever seen" })[k.opens]))])}.${start ? ` ${tie(`There's ${whereIs(start.id)}`, `go:place:${start.id}:look`)}.` : ""}`));
  for (const x of ["power", "water"] as const) if (running(w, x)) blocks.push(words(x === "power" ? `The power yard's running: ${inWords(N.yardGives)} charge a day, and you can hear it from the gate.` : `There's water in the taps: ${inWords(N.pumpGives)} a day, and it knocks in the pipes all night.`));
  if (h.implants.length) blocks.push(words(`${cap(inWords(h.implants.length))} ${plural(h.implants.length, "bit")} of metal in a biscuit tin. ${tie("Who'd have it?", "open:metal")}`));
  if (w.flags.needle) blocks.push(words(`${BY_THE_WALL[w.flags.needle]} ${tie("Do it another way", "open:needle")}`));
  const cold = weatherOf(w, dayOf(w.t)).heat < 11;
  const items: Choice[] = [
    h.rations === "full" ? { icon: "food", word: "Short rations", says: "it lasts longer; nobody thanks you", act: "rations:short" } : { icon: "food", word: "Eat properly", says: "it won't last as long", act: "rations:full", best: lasts(w, "food") > 6 },
    h.lit ? { icon: "lamp", word: "Lamps out at night", says: "fewer come. You won't see them", act: "lit:off" } : { icon: "lamp", word: "Light the lamps", says: "you see them, they see you", act: "lit:on" },
  ];
  if (cold || h.warm !== "wood") {
    if (h.warm !== "wood") items.push({ icon: "fire", word: "Burn wood", says: "smoke, and less timber", act: "warm:wood" });
    if (h.warm !== "charge") items.push({ icon: "charge", word: "Heat with charge", says: "no smoke. It eats charge", act: "warm:charge" });
    if (h.warm !== "none") items.push({ icon: "wait", word: "No fires", says: "people will get ill", act: "warm:none", bad: true });
  }
  blocks.push({ is: "string" }, { is: "choices", items });
  return { id: "stores", title: "Stores", under: `${cap(inWords(heads(w)))} to feed${w.home.rations === "short" ? ", on short rations" : ""}.`, blocks };
}

// ------------------------------------------------------------------------------------------ building
/** "a day's work", "four days' work" */
export const daysWork = (n: number) => (Math.round(n) <= 1 ? "a day's work" : `${inWords(Math.round(n))} days' work`);
const price = (c: { timber: number; parts: number; days: number }) => {
  const l = [c.timber ? `${c.timber} timber` : "", c.parts ? `${c.parts} ${plural(c.parts, "part")}` : ""].filter(Boolean);
  return `${l.length ? listed(l) : "nothing"}, ${daysWork(c.days)}`;
};
const toBuild = (w: World, what: string, icon: string, best = false): Choice => {
  const c = costOf(w, what);
  return { icon, word: cap(c.name), says: c.stop ?? price(c), act: `start:${what}`, off: !!c.stop, best: best && !c.stop };
};
export function worksPage(w: World): Sheet {
  const h = w.home, blocks: Block[] = [], hands = athome(w).filter((p) => p.job === "build");
  if (h.works.length) {
    blocks.push({ is: "goods", rows: h.works.map((x, i) => ({ good: i ? "wait" : "tools", name: cap(costOf(w, x.what).name), much: far(x.done / x.need), says: i ? "waiting its turn" : hands.length ? listed(hands.map((p) => p.name)) : "nobody's on it", act: `open:work:${x.id}`, bad: !i && !hands.length && h.settlers < 1 })) });
    if (!hands.length) blocks.push(words(`Nobody's building. ${tie("Put somebody on it", "open:people")}`, { soft: true }));
  }
  const y = h.yard, items = YARD.map((k) => toBuild(w, k, WORKS[k].icon, (k === "tank" && y.tanks < 3) || (k === "bed" && y.beds < 3)));
  blocks.push(head("In the yard"), { is: "choices", items: items.slice().sort((a, b) => Number(!!a.off) - Number(!!b.off)) });
  blocks.push(head("Under a roof"));
  const t = h.taken.filter((x) => !x.post), spare = sum(t.map((x) => x.most - x.rooms.length));
  blocks.push(words(t.length ? `${listed(t.map((x) => tie(buildingOf(x.id).called, `open:building:${x.id}`)))}. ${spare ? `${cap(inWords(spare))} ${plural(spare, "room")} with nothing in ${spare === 1 ? "it" : "them"}.` : "Every room's got something in it."}`.replace(/^\[(\w)/, (m) => m.toUpperCase()) : "Nothing with a roof on it is ours."));
  blocks.push(words(`Any building inside the wall can be taken in, or pulled down for what's in it. Touch it. ${tie("A longer wall", "stake:begin")} would take in more of them.`, { soft: true }));
  return { id: "works", title: "Build", under: `${Math.floor(h.stores.timber)} timber and ${Math.floor(h.stores.parts)} ${plural(Math.floor(h.stores.parts), "part")}. ${roomLeft(w)}`, blocks };
}
const roomLeft = (w: World) => {
  const n = Math.floor((yardOf(w.home) - w.home.yard.beds * 90 - w.home.yard.tanks * 12) / 260);
  return n > 12 ? "Plenty of open ground." : n > 3 ? "Some open ground left." : "No open ground left.";
};
export function workPage(w: World, id: string): Sheet | null {
  const x = w.home.works.find((k) => k.id === id);
  if (!x) return null;
  const c = costOf(w, x.what), i = w.home.works.indexOf(x);
  return {
    id: `work:${id}`, title: cap(c.name), under: cap(far(x.done / x.need)) + ".",
    blocks: [words(c.says), { is: "choices", items: [...(i ? [{ icon: "tools", word: "Do this first", says: "the rest can wait", act: `first:${id}` }] : []), { icon: "wait", word: "Leave it", says: "most of what's gone into it comes back", act: `stopwork:${id}`, bad: true }] }],
  };
}

const ROOM_ICON: Record<string, string> = { beds: "home", kitchen: "food", store: "door", workshop: "tools", clinic: "medicine", study: "papers", school: "talk", market: "trade", chapel: "bell" };
export function buildingPage(w: World, id: string): Sheet | null {
  const b = buildingOf(id), t = w.home.taken.find((x) => x.id === id), blocks: Block[] = [], h = w.home;
  if (!b) return null;
  const size = b.area * b.floors, big = size < 60 ? "One room, and a door." : size < 160 ? "Two rooms up, two down." : size < 420 ? "Big enough to get lost in, in the dark." : "You could sleep a village in there.";
  if (w.flags[`down:${id}`]) return { id: `building:${id}`, title: cap(b.called), under: "It was here. It's a wall now, and a heap.", blocks: [] };
  const coming = h.works.filter((x) => x.what.endsWith(`@${id}`));
  if (t?.post) return postPage(w, id);
  if (t) {
    // two of a thing are two of them, not one and then another
    const of = (k: RoomKind) => t.rooms.filter((r) => r.kind === k).length, many = (k: RoomKind, n: number) => (n === 1 ? ROOMS[k].name : k === "beds" ? `${inWords(n)} rooms of beds` : `${inWords(n)} ${ROOMS[k].name.replace(/^a /, "")}s`);
    const rooms = [...new Set(t.rooms.map((r) => r.kind))].map((k) => cap(many(k, of(k))));
    blocks.push(words(rooms.length ? `${listed(rooms.map((r, i) => (i ? r.charAt(0).toLowerCase() + r.slice(1) : r)))}. ${t.most - t.rooms.length > 0 ? `${cap(inWords(t.most - t.rooms.length))} ${plural(t.most - t.rooms.length, "room")} with nothing in ${t.most - t.rooms.length > 1 ? "them" : "it"}.` : "Every room's used."}` : `${cap(inWords(t.most))} ${plural(t.most, "room")}, with nothing in ${t.most > 1 ? "them" : "it"}.`));
    blocks.push(words(`${cap(SHUT.names[t.shut])}. ${t.shut ? "Somewhere to go, if the wall doesn't hold." : "Windows and all."}`));
    if (coming.length) blocks.push(words(`Being done: ${listed(coming.map((x) => costOf(w, x.what).name))}.`));
    if (t.most > t.rooms.length + coming.filter((x) => x.what.startsWith("room:")).length) blocks.push(head("What goes in it?"), { is: "choices", items: ROOM_KINDS.map((k) => ({ ...toBuild(w, `room:${k}@${id}`, ROOM_ICON[k]), word: cap(ROOMS[k].name) })) });
    const more: Choice[] = [];
    if (t.shut < SHUT.names.length - 1) more.push({ ...toBuild(w, `shut@${id}`, "door"), word: cap(["Board it up", "Bar it", "Plate it"][t.shut]) });
    if (id !== "church") more.push({ ...toBuild(w, `down@${id}`, "blade"), word: "Pull it down", bad: true });
    if (more.length) blocks.push(head("Or"), { is: "choices", items: more });
    return { id: `building:${id}`, title: cap(b.called), under: "Ours.", blocks };
  }
  const inIt = inside(h.ring, b.middle[0], b.middle[1]);
  blocks.push(words(big), words(coming.length ? `Being done: ${listed(coming.map((x) => costOf(w, x.what).name))}.` : "Empty. We looked.", { soft: true }));
  if (inIt) blocks.push({ is: "choices", items: [{ ...toBuild(w, `take@${id}`, "home", true), word: "Take it in" }, { ...toBuild(w, `down@${id}`, "blade"), word: "Pull it down", bad: true }] });
  else blocks.push({ is: "choices", items: [{ icon: "wall", word: "Bring the wall round it", says: "stake it out, and see", act: `stake:${id}`, best: true }, { icon: "food", word: "Go through the houses", says: "along this street", act: `go:spot:${Math.round(b.stand[0])}:${Math.round(b.stand[1])}` }] });
  return { id: `building:${id}`, title: cap(b.called), under: inIt ? "Behind the wall. Nobody's in it." : "Outside the wall.", blocks };
}
function postPage(w: World, id: string): Sheet {
  const t = w.home.taken.find((x) => x.id === id)!, k = PLACE[id] ? KINDS[PLACE[id].kind] : null, gives = POST_GIVES[PLACE[id]?.kind ?? ""] ?? {}, l = amounts(gives);
  return {
    id: `building:${id}`, title: cap(buildingOf(id).called), under: PLACE[id] ? `${cap(PLACE[id].where)}. Ours, a long way from the rest of it.` : "Ours, outside the wall.",
    blocks: [
      words(t.crew ? `${cap(inWords(t.crew))} of us ${t.crew > 1 ? "live" : "lives"} there now.${l ? ` ${l} a day, near enough.` : ""}` : `Nobody lives there.${l ? ` With people in it, ${l} a day.` : ""}`),
      { is: "choices", items: [
        { icon: "person", word: "Send somebody to live there", says: w.home.settlers ? `${inWords(w.home.settlers)} could go` : "there's nobody to spare", act: `crew:${id}:1`, off: w.home.settlers < 1 || t.crew >= 6, best: !t.crew && w.home.settlers > 0 },
        { icon: "home", word: "Bring one home", says: `${inWords(Math.max(0, t.crew - 1))} left there`, act: `crew:${id}:-1`, off: t.crew < 1 },
        { icon: "walk", word: "Go and see them", says: k?.sign ? "and bring something back" : "", act: `go:place:${id}` },
      ] },
    ],
  };
}

// ------------------------------------------------------------------------------------------ the wall
export function wallPage(w: World, post: Post | null): Sheet {
  const h = w.home, watch = athome(w).filter((p) => p.job === "watch"), menders = athome(w).filter((p) => p.job === "mend"), want = watchersWanted(w), more = settlersWatching(w);
  const say = (p: Post) => {
    const s = h.wall[p];
    return s.health <= 0 ? "down" : s.health < 22 ? "nearly through" : s.health < 45 ? "badly knocked about" : s.health < 72 ? "worn" : s.health < 92 ? "sound enough" : "as good as it gets";
  };
  const gave = (p: Post) => (h.wall[p].gaveWay != null ? Math.floor((w.t - h.wall[p].gaveWay!) / 24) : null), ago = (n: number) => (n < 1 ? "last night" : n === 1 ? "the night before last" : `${inWords(n)} nights ago`);
  if (post) {
    const s = h.wall[post], c = costOf(w, `wall:${post}`), last = gave(post);
    return {
      id: `wall:${post}`, title: post === "gate" ? "The gate" : `The ${post} wall`, under: `${cap(TIERS[s.tier].name)}: ${TIERS[s.tier].says}.`,
      blocks: [
        { is: "knots", rows: [{ word: "Standing", n: Math.round(s.health / 10), of: 10 }] },
        words(`${cap(say(post))}.${last != null && last < 40 ? ` It gave way ${ago(last)}.` : ""}`, { bad: s.health < 45 }),
        { is: "choices", items: [
          { icon: "wall", word: menders.length ? "Another pair of hands" : "Put somebody on it", says: menders.length ? `${listed(menders.map((p) => p.name))} on it already` : "they'll start with the worst of it", act: "mend", best: s.health < 60 },
          { icon: "wall", word: s.tier < 3 ? `Rebuild it in ${TIERS[s.tier + 1].name}` : "It's as strong as it gets", says: c.stop ?? price(c), act: `start:wall:${post}`, off: !!c.stop },
        ] },
      ],
    };
  }
  const long = Math.round(around(h.ring)), rows: Goods[] = POSTS.map((p) => ({ good: p === "gate" ? "door" : "wall", name: p === "gate" ? "The gate" : cap(p), much: TIERS[h.wall[p].tier].name, says: gave(p) != null && gave(p)! < 14 ? `${say(p)}. It gave way ${ago(gave(p)!)}` : say(p), act: `open:wall:${p}`, bad: h.wall[p].health < 40 }));
  const y = h.yard, extra = [y.lamps ? `${inWords(y.lamps)} ${plural(y.lamps, "lamp")}` : "", y.towers ? `${inWords(y.towers)} ${plural(y.towers, "watchtower")}` : "", y.traps ? `spikes and wire on ${inWords(y.traps)} ${plural(y.traps, "stretch", "stretches")}` : ""].filter(Boolean);
  return {
    id: "wall", title: "The wall", under: `${long} metres of it${extra.length ? `, with ${listed(extra)}` : ""}.`,
    blocks: [
      { is: "goods", rows },
      words(`Nights: ${watch.length ? listed(watch.map((p) => tie(p.name, `open:person:${p.id}`))) : "nobody"}${more ? `, and ${inWords(more)} of the others` : ""}. ${watch.length + more < want ? `It wants ${inWords(want)}.` : "That's enough to go round it."}`, { bad: watch.length + more < want }),
      { is: "choices", items: [{ icon: "wall", word: "Stake out a longer one", says: "touch what it should go round", act: "stake:begin" }, toBuild(w, "lamp", "lamp"), toBuild(w, "traps", "spikes"), toBuild(w, "tower", "tower")] },
    ],
  };
}

const BY_THE_WALL = ["", "Whatever's still in the ones by the wall comes out of them, every morning.", "The metal comes off the ones by the wall, every morning. Nothing else does.", "The ones by the wall get buried, most mornings.", "The ones by the wall lie where they fell."];
/** What's done with the ones that were put down in the night. */
export function needlePage(w: World): Sheet {
  const now = w.flags.needle ?? 0, way = (n: number, icon: string, word: string, says: string): Choice => ({ icon, word, says: now === n ? "that's what we do" : says, act: `needle:${n}`, off: now === n });
  return {
    id: "needle", title: "The ones by the wall", under: `${cap(inWords(w.home.tally.killed))} of them, since we came.`,
    blocks: [words(BY_THE_WALL[now] || "Nobody's said what to do with them."), { is: "choices", items: [
      way(1, "charge", "Everything we can use", "a bit of charge, and people don't like it"), way(2, "implant", "Only what's bolted on", "the metal, and nothing under it"),
      way(3, "plant", "Bury them", "two people and a spade, most mornings"), way(4, "back", "Leave them be", "they can lie where they fell"),
    ] }],
  };
}

/** Metal that isn't in anybody yet. */
export function metalPage(w: World, says: (i: World["home"]["implants"][number]) => string): Sheet {
  const l = w.home.implants, can = athome(w).filter((p) => p.implants.length < 4 && !isChild(w, p));
  return {
    id: "metal", title: "In the biscuit tin", under: l.length ? "Off the dead, most of it. Boiled twice." : "Nothing.",
    blocks: l.length ? [...l.map((i, k) => words(`${says(i)}${i.looked ? "" : ` ${tie("Have a proper look at it", `lookat:${k}`)}.`}`)), { is: "string" }, words("Who'd have it?"), { is: "faces", faces: can.map((p) => face(w, p.id, { act: `open:fit:${p.id}` })) }] : [],
  };
}

const mightHave = (w: World, want: Good | null) => Object.values(PLACE).filter((p) => w.places[p.id].known > 0 && !w.places[p.id].mine && (!want || promises(p.id).includes(want)) && !(w.places[p.id].known === 3 && emptied(w.places[p.id])));
/** Everywhere we know of that might have something in it, nearest first. */
export function townPage(w: World, want: Good | null): Sheet {
  const l = mightHave(w, want).sort((a, b) => a.far - b.far).slice(0, 14);
  return {
    id: `town${want ? `:${want}` : ""}`, title: want ? `Where there might be ${CALLED[want]}` : "Out there", under: `${light(dayOf(w.t)).dusk - (w.t % 24) > 0 ? `Dark by ${clock(light(dayOf(w.t)).dusk)}.` : "It's dark."}`,
    blocks: [{ is: "goods", rows: l.map((p) => ({ good: KINDS[p.kind].sign ?? "door", name: cap(p.called), much: `${Math.round(p.far / 10) * 5} m`, says: `${p.where}${w.places[p.id].heard ? `, ${roughly(w.places[p.id].heard!)} in it` : ""}`, act: `go:place:${p.id}${want ? `:${want}` : ""}` })) }, words(want ? `Or ${tie("anywhere we know of", "open:town")}, or ${tie("somewhere nobody's been", "go:look")}.` : tie("Go somewhere nobody's been", "go:look"))],
  };
}
/** "half past three" */
export function clock(h: number): string {
  const q = Math.round((((h % 24) + 24) % 24) * 4) / 4, at = Math.floor(q), m = q - at, name = (x: number) => (x % 24 === 0 ? "midnight" : x === 12 ? "midday" : inWords(((x + 11) % 12) + 1));
  return m === 0 ? name(at) : m === 0.25 ? `quarter past ${name(at).replace("midnight", "twelve").replace("midday", "twelve")}` : m === 0.5 ? `half past ${name(at).replace("midnight", "twelve").replace("midday", "twelve")}` : `quarter to ${name(at + 1).replace("midnight", "twelve").replace("midday", "twelve")}`;
}
export { NEAR, bedsOf, roomsOf, seasonOf, whereIs };
