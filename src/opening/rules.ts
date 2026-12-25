// The day it happened, played: the walk to the chemist's, and what came after. It's the same floors and the same turns as
// going through any other building; this only lays them out, and says what people do about it. Four floors, one after
// another: a kitchen, a shop, a road, a church. Then the months in between, in other people's writing.
import words from "../content/world/opening.json";
import { steps, straight } from "../inside/floor";
import { about, look, newBag, noise, standing } from "../inside/rules";
import type { Beat, Inside, Mate, Other, Use } from "../inside/types";
import { FELL } from "../world/calendar";
import { dice, sum } from "../world/dice";
import { firstPerson } from "../world/people";
import { newWorld, type Begin } from "../world/start";
import { GOODS, type World } from "../world/types";
import { lay, tile } from "./boards";
import type { Line, Opening, Scene } from "./types";

type LineId = keyof typeof words.lines;
const LINES = words.lines as unknown as Record<LineId, [string, string]>, REPLIES = words.replies as unknown as Record<string, [string, string][]>, WHERE = words.where as Record<string, string>;
const CLOCK: Record<Scene, number> = { home: 10.2, shop: 10.62, street: 10.85, church: 16.65, after: 30 };
/** Turns that go by on their own once everything's stopped. */
const STOPPED = 13, NIGHT = 46;

// ------------------------------------------------------------------------------------------ who's who
/** Whoever leads can't also be somebody they meet, so the parts are handed round everybody else. */
export function partsFor(leader: string): Record<string, string> {
  const but = (l: string[], n: number) => l.filter((id) => id !== leader).slice(0, n), shop = but(["bea", "tomas", "kit", "jo"], 3).filter((id) => id !== "kit"), rest = but(["wen", "jo", "idris", "mara"].filter((id) => !shop.includes(id)), 2);
  return { leader, asker: leader === "nell" ? "idris" : "nell", one: shop[0], two: shop[1], three: rest[0], sums: leader === "nell" ? rest[1] : "nell" };
}
const inShop = (o: Opening) => [o.parts.one, o.parts.two, "kit"];

/** A world with only that day in it. The one that's played afterwards is made when this one's over. */
export function openingWorld(b: Begin): World {
  const w = newWorld(b);
  firstPerson(w, "sol").camp = "";
  w.t = FELL * 24 + CLOCK.home;
  w.home.stores.rounds = 0; // nobody's got a gun yet
  w.opening = { scene: "home", step: "", since: 0, clock: CLOCK.home, bar: "home", lines: [], auto: 0, said: [], parts: partsFor(w.leader), begin: b, meds: false, sol: "", trail: 0, bags: {}, broke: 0, over: false };
  raise(w, "home");
  return w;
}
/** And how the real thing begins, going by what was done. */
export function afterwards(o: Opening): Begin {
  const much = sum(GOODS.map((g) => o.bags[g] ?? 0));
  return { ...o.begin, first: o.sol === "with" ? "saved" : much >= 5 ? "practical" : undefined, sol: o.sol === "with", meds: o.meds, bags: o.bags };
}

// ------------------------------------------------------------------------------------------ what's said
/** Whose line it is, and how it's shown. */
function line(o: Opening, id: LineId, more: Partial<Line> = {}): Line {
  const [who, says] = LINES[id], person = o.parts[who] ?? (WHERE[who] ? null : who), replies = REPLIES[id]?.map(([k, r]) => ({ id: `${id}:${k}`, words: r }));
  return { who: person, where: WHERE[who] ?? "", words: says, ...(replies ? { replies } : {}), ...more };
}
const say = (o: Opening, ...l: (LineId | Line)[]) => void o.lines.push(...l.map((q) => (typeof q === "string" ? line(o, q) : q)));
/** Said only the once, however often it might come up. */
function once(o: Opening, id: string): boolean {
  if (o.said.includes(id)) return false;
  o.said.push(id);
  return true;
}
const forNell = (o: Opening, id: LineId): LineId => (o.parts.leader === "nell" ? (`${id}_nell` as LineId) : id);

/** On to whatever's said next. */
export function nextLine(w: World): void {
  const o = w.opening!;
  if (o.lines[0]?.replies) return;
  o.lines.shift();
  arrive(w);
}
export function reply(w: World, k: number): void {
  const o = w.opening!, r = o.lines[0]?.replies?.[k];
  if (!r) return;
  o.said.push(r.id);
  o.lines.shift();
  if (r.id === "chip:dark") o.lines.unshift(line(o, "chip_2"));
  arrive(w);
}
/** Whatever happens as a line's said, or when there's nothing left to say. */
function arrive(w: World) {
  const o = w.opening!, i = w.inside, [l] = o.lines;
  if (l?.does === "stop" && i) return stop(w, i);
  if (l?.does === "after") return void raise(w, "after");
  if (!l && o.step === "over") raise(w, ({ home: "shop", shop: "street", street: "church", church: "after", after: "after" } as const)[o.scene]);
}

// ------------------------------------------------------------------------------------------ setting a floor out
const mate = (who: string, at: number, left = false): Mate => ({ who, at, was: at, trail: [], left, way: [], pace: "walk", job: null, bag: newBag(), out: false, away: 0, loud: false });
const other = (id: number, at: number, o: Partial<Other> = {}): Other => ({ id, at, was: at, trail: [], is: 2, kind: "folk", hp: 2, calm: 1 + (id % 4), goal: null, prey: null, round: [], leg: 0, face: 2, left: id % 2 === 0, rags: id, hair: id * 3, seen: false, down: false, ...o });
const use = (id: string, tiles: number[], o: Partial<Use> = {}): Use => ({ id, tiles, turns: 1, r: 1, hands: 1, on: true, ...o });

function raise(w: World, scene: Scene): void {
  const o = w.opening!, was = w.inside;
  o.scene = scene;
  o.step = "";
  o.since = 0;
  o.clock = CLOCK[scene];
  o.auto = 0;
  w.t = FELL * 24 + CLOCK[scene];
  if (scene === "after") {
    if (was) for (const m of was.mates) for (const g of GOODS) if (m.bag.goods[g]) o.bags[g] = (o.bags[g] ?? 0) + m.bag.goods[g]!;
    w.inside = null;
    return;
  }
  const l = lay(scene), i: Inside = {
    party: "opening", place: `opening:${scene}`, camp: null, called: "", kind: scene, want: "", clear: false, dark: scene === "church", ...l, piles: [], mates: [], others: [], more: 0, stairs: null, coming: 0, round: null, turn: 0,
    seen: Array(l.w * l.h).fill(0), throws: scene === "street" ? 3 : 0, noise: 0, woke: 0, killed: 0, hurt: [], bitten: [], lost: [], rounds: 0, spotted: [], dropped: false, calm: scene === "home" || scene === "shop", going: false, ringing: null, beats: [], over: false, uses: [], gentle: true, blind: 0,
  };
  const at = (x: number, y: number) => tile(i, x, y);
  SET[scene](w, i, at);
  // what they were carrying they're still carrying
  for (const m of i.mates) {
    const had = was?.mates.find((q) => q.who === m.who);
    if (had) m.bag = had.bag;
  }
  if (scene === "church") for (const m of i.mates) {
    for (const g of GOODS) if (m.bag.goods[g]) o.bags[g] = (o.bags[g] ?? 0) + m.bag.goods[g]!;
    m.bag = newBag();
  }
  w.inside = i;
  look(i, true);
  if (scene !== "street") i.seen.fill(1); // they've been here before
}
type At = (x: number, y: number) => number;
const SET: Record<Exclude<Scene, "after">, (w: World, i: Inside, at: At) => void> = {
  home(w, i, at) {
    const o = w.opening!;
    o.bar = "home";
    i.mates = [mate(o.parts.leader, at(3, 2))];
    i.others = [other(1, at(7, 4), { name: o.parts.asker, left: true })];
    i.uses = [use("notice", [at(5, 0)]), use("sink", [at(6, 0)])];
    i.piles = [{ on: i.things.findIndex((t) => t.what === "table"), at: at(7, 2), of: "water", much: 2, was: 2 }];
    say(o, "radio");
    if (w.chipped) say(o, "eye_home");
  },
  shop(w, i, at) {
    const o = w.opening!, stands: Record<string, [number, number, boolean]> = { bea: [4, 6, false], tomas: [10, 7, true], kit: [2, 7, true], jo: [6, 8, true] };
    o.bar = "shop";
    i.mates = [mate(o.parts.leader, at(5, 11))];
    i.others = [
      other(1, at(5, 4), { rags: 3 }), other(2, at(6, 6), { left: true }), other(3, at(9, 6), { left: true }), other(4, at(2, 9)),
      other(5, at(0, 11), { round: [at(9, 11), at(0, 11)] }), other(6, at(10, 10), { round: [at(1, 10), at(10, 10)] }), other(7, at(8, 11), { round: [at(3, 11), at(10, 11)] }),
      ...inShop(o).map((name, k) => other(10 + k, at(stands[name][0], stands[name][1]), { name, left: stands[name][2] })),
    ];
    i.uses = [use("chemist", [at(5, 5)], { who: 1 }), use("caller", [], { who: 2 }), use("watcher", [], { who: 3 }), use("queue", [], { who: 4 }), ...inShop(o).map((name, k) => use(name, [], { who: 10 + k }))];
    if (w.chipped) say(o, "eye_shop");
  },
  street(w, i, at) {
    const o = w.opening!, people = [o.parts.leader, ...inShop(o)];
    o.bar = "street";
    i.mates = people.map((id, k) => mate(id, at(2 - (k % 3), 16 - Math.floor(k / 3))));
    i.others = [[4, 7], [8, 5], [3, 9], [9, 8], [4, 5], [7, 3], [9, 14]].map(([x, y], k) => other(1 + k, at(x, y), { kind: "", calm: 99 }));
    i.others.push(other(20, at(1, 4), { name: "sol" }));
    o.sol = "shut";
    i.uses = [use("shutter", [at(1, 5), at(1, 6)], { turns: 3, r: 7, hands: 2 })];
    i.marks = [at(5, 0)];
    const on = (x: number) => i.things.findIndex((t) => t.what === "crate" && t.x === x);
    i.piles = [{ on: on(9), at: at(9, 5), of: "food", much: 12, was: 12 }, { on: on(10), at: at(10, 5), of: "medicine", much: 4, was: 4 }];
    i.throws = 3;
    say(o, "road", "van");
  },
  church(w, i, at) {
    const o = w.opening!, sol = o.sol === "with", everybody = [o.parts.leader, ...["mara", "tomas", "wen", "nell", "idris", "jo", "kit", "bea"].filter((id) => id !== o.parts.leader), ...(sol ? ["sol"] : [])];
    o.bar = "church";
    const stand: [number, number][] = [[5, 9], [4, 7], [5, 5], [4, 11], [7, 4], [4, 4], [6, 11], [3, 5], [8, 9], [5, 11]];
    i.mates = everybody.map((id, k) => mate(id, at(...stand[k]), k % 2 === 0));
    i.uses = [use("front", [at(1, 10), at(2, 10), at(3, 10)], { turns: 4, r: 4, hands: 2 }), use("side", [at(6, 6), at(7, 6), at(8, 6)], { turns: 4, r: 4, hands: 2 }), use("vestry", [at(2, 1)], { turns: 4, r: 4, hands: 2 }), use("candle", [at(5, 1), at(8, 1)])];
    say(o, "church", "pews");
    if (sol) say(o, "sol_name");
    say(o, o.meds ? forNell(o, "pills_got") : forNell(o, "pills_not"));
    if (w.chipped) say(o, "chip");
  },
};

// ------------------------------------------------------------------------------------------ 10:41
/** Half way through a sentence. */
function stop(w: World, i: Inside) {
  const o = w.opening!;
  if (o.step === "stopped") return;
  o.step = "stopped";
  o.since = i.turn;
  o.clock = 10 + 41 / 60;
  o.bar = "stopped";
  o.auto = STOPPED;
  i.calm = false;
  for (const q of i.others) if (!q.name) {
    q.stopped = true;
    q.round = [];
  }
  i.uses = [];
}
const TURNING = 9, HORN = 18;

/** After every turn: what anybody does or says about it. */
export function scene(w: World, beats: readonly Beat[]): void {
  const o = w.opening!, i = w.inside;
  if (!i) return;
  const at: At = (x, y) => tile(i, x, y), used = beats.filter((b) => b.is === "used").map((b) => b.of!), lead = i.mates[0], room = (t: number) => i.rooms[i.room[t]].name, n = i.turn - o.since;
  // on the first day none of them have learned to stand still yet
  for (const q of i.others) if (q.kind === "" && q.is < 2) {
    q.is = 2;
    q.calm = 99;
  }
  if (o.auto) o.auto--;
  // the first one anybody ever puts down is somebody they were stood next to
  if (beats.some((b) => b.is === "down") && once(o, "first")) say(o, o.scene === "shop" ? "first" : "first_road");
  // the clock creeps on, and through the night it runs
  const by = { home: Math.min(10.55, CLOCK.home + i.turn * 0.006), shop: o.step ? (o.auto ? o.clock : Math.min(10.82, 10.69 + n * 0.004)) : Math.min(10.67, CLOCK.shop + i.turn * 0.004), street: CLOCK.street + Math.min(0.3, i.turn * 0.005), church: o.step ? o.clock : CLOCK.church + Math.min(1, n / NIGHT) * 14.6 };
  o.clock = by[o.scene as "home"];
  SCENE[o.scene as "home"](w, o, i, at, { used, lead, room, n, beats });
}
interface Now {
  used: string[];
  lead: Mate;
  room: (t: number) => string;
  n: number;
  beats: readonly Beat[];
}
const over = (w: World, o: Opening) => {
  o.step = "over";
  if (!o.lines.length) arrive(w);
};
const SCENE: Record<Exclude<Scene, "after">, (w: World, o: Opening, i: Inside, at: At, now: Now) => void> = {
  home(w, o, i, _at, { used, lead, room }) {
    if (o.bar === "home" && lead.at !== tile(i, 3, 2)) o.bar = "home_2";
    for (const u of used) say(o, u as LineId);
    if (room(lead.at) === "the hall" && once(o, "ask")) {
      lead.way = [];
      say(o, forNell(o, "ask"), forNell(o, "ask_2"), "ask_3");
      o.bar = "home_3";
      i.marks = [i.doors[2].a, i.doors[2].b];
    }
    if (room(lead.at) === "the street") over(w, o);
  },
  shop(w, o, i, at, { used, lead, room, n }) {
    const dead = i.others.filter((q) => !q.name);
    if (!o.step) {
      for (const u of used) if (u !== "chemist") say(o, u as LineId);
      if (used.includes("chemist")) {
        say(o, forNell(o, "chemist"));
        o.lines.push(line(o, forNell(o, "chemist_2"), { does: "stop" }));
      }
      return;
    }
    if (o.step === "stopped") {
      if (n === 2) o.lines = w.chipped ? [line(o, "eye_stop")] : [];
      else if (n === 4) o.lines = [line(o, "stop_1")];
      else if (n === 6) o.lines = [line(o, "stop_2")];
      else if (n === 8) o.lines = [line(o, "stop_3")];
      else if (n === TURNING) {
        for (const q of dead) {
          q.stopped = false;
          q.kind = "";
          q.is = 2;
          q.calm = 99;
          q.goal = null;
          i.beats.push({ is: "turned", at: q.at, id: q.id });
        }
        o.bar = "turned";
        i.blind = i.turn + 13;
      } else if (n === TURNING + 1) o.lines = [];
      // somebody's driven into the back of somebody else, out on the road, and the horn's stuck on
      if (n > TURNING) noise(i, at(5, 11), 15, true);
      if (n >= STOPPED) {
        o.auto = 0;
        o.step = "out";
        o.since = i.turn;
        o.bar = "out";
        o.lines = [line(o, "stop_4"), line(o, "horn")];
        for (const q of i.others.filter((z) => z.name)) {
          const m = mate(q.name!, q.at, q.left);
          i.mates.push(m);
        }
        i.others = i.others.filter((z) => !z.name);
        i.piles = [{ on: i.things.findIndex((t) => t.what === "cabinet" && t.x === 0), at: at(0, 1), of: "medicine", much: 2, was: 2 }];
        i.want = "medicine";
        i.marks = [i.doors[2].a, i.doors[2].b];
      }
      return;
    }
    // getting out of there
    if (o.step !== "out") return;
    if (n < HORN && n % 2 === 0) noise(i, at(5, 11), 15, true);
    if (n === HORN && about(i).some((m) => room(m.at) === "the shop")) say(o, "horn_off");
    if (about(i).some((m) => straight(i.w, m.at, at(8, 4)) < 2.3) && !i.doors[0].open && !i.doors[0].gone && once(o, "locked")) say(o, "locked");
    if (i.seen[at(0, 1)] && about(i).some((m) => room(m.at) === "the stores") && once(o, "pills")) say(o, forNell(o, "pills"));
    if (about(i).every((m) => room(m.at) === "the alley")) {
      o.meds = i.mates.some((m) => (m.bag.goods.medicine ?? 0) > 0);
      say(o, "alley");
      over(w, o);
    }
  },
  street(w, o, i, at, { used, n }) {
    const sol = i.others.find((q) => q.name === "sol"), door = i.doors[0];
    if (n === 1 && once(o, "sol")) {
      noise(i, at(1, 4), 13, true);
      say(o, "sol", "both");
    } else if (o.sol === "shut" && n % 5 === 0) {
      noise(i, at(1, 4), 11, true);
      if (n === 15) say(o, "sol_again");
    }
    if (used.includes("shutter") && sol) {
      door.open = true;
      door.lock = 0;
      i.others.splice(i.others.indexOf(sol), 1);
      i.mates.push({ ...mate("sol", sol.at), pace: "walk" });
      o.sol = "with";
      o.bar = "street_2";
      say(o, "sol_out");
    } else if (sol && o.sol === "shut" && door.gone) {
      // they got to it first
      sol.down = true;
      sol.stopped = true;
      o.sol = "gone";
      o.bar = "street_2";
      for (const u of i.uses!) u.on = false;
      say(o, "sol_gone");
    }
    // it's a busy road, and it isn't getting any quieter: the longer they stand about in it, the more there are
    if (n > 14 && (n - 14) % (n > 34 ? 3 : 6) === 0 && standing(i).length < 13) {
      const from = [5, 7, 9, 6, 8].map((x) => at(x, 16)).find((t) => !standing(i).some((q) => q.at === t) && !about(i).some((m) => m.at === t));
      if (from !== undefined) i.others.push(other(30 + n, from, { kind: "", calm: 99, goal: at(6, 9) }));
    }
    if (about(i).every((m) => Math.floor(m.at / i.w) <= 1)) {
      o.trail = standing(i).filter((q) => q.is === 3).length;
      if (o.sol === "shut") {
        o.sol = "left";
        say(o, "sol_left");
      }
      over(w, o);
    }
  },
  church(w, o, i, at, { used, n, beats }) {
    const r = dice(w), swap = (what: string, x: number, y: number, to: [number, number, number, number]) => {
      const t = i.things.find((q) => q.what === what && q.x === x && q.y === y)!;
      [t.x, t.y, t.w, t.h] = to;
      t.solid = t.tall = false; // up against the door, and nobody's walking through it anyway
      i.room = i.room.slice(); // so the floor's worked out again
    };
    for (const u of used) {
      if (u === "front") swap("pew", 1, 10, [3, 13, 3, 1]);
      if (u === "side") swap("pew", 6, 6, [9, 7, 1, 3]);
      if (u === "vestry") swap("cabinet", 2, 1, [1, 1, 1, 1]);
      for (const k of { front: [0, 4], side: [1], vestry: [2] }[u] ?? []) i.doors[k].hold += 10;
      if (u === "candle") for (const t of i.things) if (t.what === "candles") t.look = 0;
      if (u === "telly") {
        o.step = "over";
        say(o, "telly_1", "telly_2", "telly_3", "same", "same_2", "same_3");
      }
    }
    if (o.step === "dawn" || o.step === "over") return;
    // who comes to which door, and when: more of them if there's a light to see by, or if they were followed
    const lit = i.things.some((t) => t.what === "candles" && t.look), more = (lit ? 1 : 0) + Math.min(2, Math.ceil(o.trail / 2)), come = (k: number, n0: number, id: "front" | "side" | "vestry") => {
      const d = i.doors[k], outside = k === 1 ? d.b : k === 0 ? d.b : d.a, inner = k === 0 || k === 1 ? d.a : d.b, w2 = i.w, free = [0, -1, 1, -2, 2, -3, 3].map((x) => (k === 1 ? outside + x * w2 : outside + x)).filter((t) => i.room[t] === i.room[outside] && !standing(i).some((q) => q.at === t));
      for (const t of free.slice(0, Math.min(5, n0 + more))) i.others.push(other(100 + i.others.length, t, { kind: "", calm: 99, goal: inner, rags: r.int(0, 4), hair: r.int(0, 4), hp: 2 }));
      o.bar = id;
      say(o, id);
    };
    if (n === 12) o.bar = "night";
    if (n === 11) come(0, 2, "front");
    if (n === 20) come(1, 1, "side");
    if (n === 29) come(2, 1, "vestry");
    if (n === 37) come(0, 1, "front");
    if (n === 24) say(o, "push");
    // whatever was said to her, a chest like that isn't quiet for long
    const nell = i.mates.find((m) => m.who === "nell");
    if (!o.meds && nell && n > 10 && n % 9 === 0) {
      noise(i, nell.at, 7);
      if (once(o, "cough")) say(o, "cough");
      const k = [0, 1, 2].sort((a, b) => steps(i.w, i.doors[a].a, nell.at) - steps(i.w, i.doors[b].a, nell.at))[0], d = i.doors[k], t = k === 2 ? d.a : d.b;
      if (!standing(i).some((q) => q.at === t)) i.others.push(other(100 + i.others.length, t, { kind: "", calm: 99, goal: k === 2 ? d.b : d.a }));
    }
    for (const b of beats) if (b.is === "broke") {
      o.broke++;
      o.bar = "in";
      // whatever was against it goes over with it
      for (const t of i.things) if ((t.what === "pew" || t.what === "cabinet") && !t.solid && [b.at, b.to].some((q) => q! % i.w >= t.x && q! % i.w < t.x + t.w && Math.floor(q! / i.w) >= t.y && Math.floor(q! / i.w) < t.y + t.h)) t.what = "litter";
    }
    // the ones outside keep at it: they can smell a church full of people
    const [near] = about(i);
    for (const q of standing(i)) if (q.is === 2 && q.goal === null && near) q.goal = about(i).slice().sort((a, b) => straight(i.w, a.at, q.at) - straight(i.w, b.at, q.at))[0].at;
    if (o.bar === "in" && !standing(i).some((q) => i.rooms[i.room[q.at]].name === "the church" || i.rooms[i.room[q.at]].name === "the vestry")) o.bar = "night";
    if (n >= NIGHT && (n >= NIGHT + 25 || !standing(i).some((q) => i.rooms[i.room[q.at]].name === "the church"))) {
      o.step = "dawn";
      o.clock = 31.9;
      o.bar = "dawn";
      i.others = i.others.filter((q) => q.down);
      i.dark = false;
      for (const m of i.mates) if (m.job?.do === "brace") m.job = null;
      const t = i.things.find((q) => q.what === "telly")!;
      t.look = 1;
      i.uses!.forEach((u) => (u.on = false));
      i.uses!.push(use("telly", [at(1, 4)]));
      say(o, "dawn", w.chipped ? "telly_chip" : "telly");
    }
  },
};
