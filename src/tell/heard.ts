// What there is to hear: the air of wherever you're looking, and the things that happen in it. Plain data, like
// everything else the screen's told; src/sound makes it into something.
import { weatherOf, dayOf, hourOf, isDark, light, seasonOf } from "../world/calendar";
import { GROUNDS, PLACES } from "../world/content";
import { clamp, sum } from "../world/dice";
import { prowling } from "../world/night";
import { POSTS, type World } from "../world/types";
import { hashSeed } from "../lineage/rng";
import type { Doing, Inside } from "../inside/types";

/** One thing heard: how loud against how loud it's meant to be, left or right, how far off, and how long to wait for it. */
export interface Cue {
  what: string;
  loud?: number;
  pan?: number; // -1 to 1
  far?: number; // 0 right here, 1 a long way away
  wait?: number;
}
/** What's going on all the time. Everything runs from 0 to 1. */
export interface Air {
  at: "start" | "home" | "road" | "indoors";
  wind: number;
  rain: number;
  fire: number;
  birds: number;
  rooks: number;
  gulls: number;
  sea: number;
  crickets: number;
  owls: number;
  /** how many of them are near enough to hear */
  dead: number;
  hum: number;
  /** somebody up a ladder with a hammer */
  work: number;
  /** how much of the other music has got in */
  other: number;
  tune: "home" | "road" | "night" | "loss" | "joy" | null;
  /** the days are going by */
  fast: boolean;
}
const near = (x: number, y: number, [a, b]: readonly number[], within: number) => clamp(1 - Math.hypot(a - x, b - y) / within, 0, 1);
const round = (v: number) => Math.round(clamp(v, 0, 1) * 20) / 20;
/** How far each part of it all lets the other music in. */
const OTHER = [0, 0.12, 0.28, 0.5, 0.35, 0.8];
const POWER = PLACES.filter((p) => p.kind === "power");

export function airOf(w: World, ahead: number, ear: { x: number; y: number; level: number }, how: { start: boolean; foot: boolean; days: boolean; dead: number }): Air {
  const t = w.t + ahead, day = dayOf(t), hour = hourOf(t), lit = light(day), dark = isDark(t), sky = weatherOf(w, day), season = seasonOf(day), i = w.inside, silent = w.below.phase === 4;
  const high = [1, 1, 1, 0.75, 0.5, 0.3][ear.level] ?? 1, h = w.home, home = near(ear.x, ear.y, h.middle, 340), blowing = sky.sky === "storm" ? 1 : 0.18 + ((hashSeed(w.seed, `wind${day}`) % 1000) / 1000) * 0.5;
  const morning = hour > lit.dawn - 0.8 && hour < lit.dawn + 2.5, evening = hour > lit.dusk - 1.6 && hour < lit.dusk + 0.4, warm = season === "spring" || season === "summer", at: Air["at"] = how.start ? "start" : i ? "indoors" : how.foot ? "road" : "home";
  const last = Math.max(-99, ...w.news.filter((n) => n.kind === "death").map((n) => n.at)), glad = Math.max(w.last.born ?? -99, w.last.together ?? -99), siege = w.siege && !w.siege.done ? w.siege : null;
  const pressing = siege ? sum(POSTS.map((p) => siege.on[p])) : 0, ofHome = dark && !siege?.done ? clamp((prowling(w) * 0.35 + pressing * 1.6) / 46, 0, 1) * home : 0;
  const air: Air = {
    at,
    wind: blowing * (1 + (1 - high) * 0.5),
    rain: Math.min(1, sky.rain / 1.5),
    fire: i ? 0 : home * high * (h.warm === "wood" || dark || hour < lit.dawn + 1 ? 1 : 0.35),
    birds: silent || dark || sky.rain > 0 || i ? 0 : (warm ? 1 : 0.4) * (morning ? 1 : 0.35) * high,
    rooks: silent || dark || i ? 0 : (evening ? 1 : season === "winter" ? 0.4 : 0.1) * high,
    gulls: dark || silent || i ? 0 : near(ear.x, ear.y, GROUNDS.pool.middle, 1300) * high,
    sea: i ? 0 : near(ear.x, ear.y, GROUNDS.pool.middle, 900) * high,
    crickets: dark && season === "summer" && sky.rain === 0 && !i && !silent ? high : 0,
    owls: dark && sky.rain === 0 && !silent && !i ? high * (1 - ofHome) : 0,
    dead: silent ? 0 : i ? 0 : Math.max(ofHome, clamp(how.dead / 30, 0, 1)) * high,
    hum: i ? (i.kind === "plant" || i.camp === "glass" ? 1 : 0) : Math.max(near(ear.x, ear.y, GROUNDS.glass.middle, 700), ...POWER.map((p) => near(ear.x, ear.y, p.middle, 420) * 0.7)) * high,
    work: i || dark || hour < 7 ? 0 : home * high * (h.works.length ? 1 : 0),
    other: OTHER[w.below.phase] ?? 0,
    tune: how.days || (siege && (siege.played || pressing + siege.coming > 9)) || i ? null : how.start ? "home" : t - last < 30 ? "loss" : t - glad < 14 ? "joy" : how.foot || (at === "home" && w.parties.length > 0 && !dark) ? "road" : dark && hour > lit.dusk && ofHome > 0.45 ? "night" : "home",
    fast: how.days,
  };
  for (const k of Object.keys(air) as (keyof Air)[]) if (typeof air[k] === "number") (air as unknown as Record<string, number>)[k] = round(air[k] as number);
  return air;
}
/** An ordinary morning, and the day after it: nobody's idea of music. */
export function openingAir(w: World): Air {
  const o = w.opening!, before = !o.step && (o.scene === "home" || o.scene === "shop");
  return {
    at: "indoors", wind: o.scene === "street" ? 0.35 : 0.1, rain: 0, fire: 0, birds: before ? 0.5 : 0, rooks: 0, gulls: 0, sea: 0, crickets: 0, owls: 0,
    dead: before || o.scene === "home" ? 0 : o.scene === "after" ? 0 : o.scene === "church" ? 0.5 : 0.35, hum: before ? 0.12 : 0, work: 0, other: 0, tune: null, fast: false,
  };
}

/** What it sounds like while they're at it. */
const DOES: Partial<Record<Doing, readonly [string, number]>> = { fill: ["bag", 1], grab: ["bag", 1.7], pick: ["pick", 1], kick: ["kick", 1], drill: ["drill", 1], shut: ["shut", 1], brace: ["creak", 1], drop: ["bag", 0.8], round: ["step", 0.5], use: ["tap", 1.5] };
/** What a turn indoors sounded like, from wherever your own people are standing. */
export function turnHeard(w: World, i: Inside): Cue[] {
  const ears = i.mates.map((m) => m.at), out: Cue[] = [], W = i.w, open = w.opening;
  const add = (what: string, at: number | undefined, loud = 1, wait = 0) => {
    const d = at === undefined || !ears.length ? 0 : Math.min(...ears.map((e) => Math.hypot((e % W) - (at % W), Math.floor(e / W) - Math.floor(at / W))));
    out.push({ what, loud, wait, far: clamp((d - 2) / 11, 0, 1), pan: at === undefined ? 0 : clamp(((at % W) / (W - 1)) * 1.5 - 0.75, -0.8, 0.8) });
  };
  let steps = 0;
  for (const m of i.mates) {
    // walking's heard as often as there are feet to hear, up to a point
    const moved = m.trail.length;
    if (moved && steps++ < 2) for (let k = 0; k < Math.min(3, moved); k++) add("step", m.at, { creep: 0.22, walk: 0.6, run: 1 }[m.pace] ?? 0.6, k * 0.1 + steps * 0.04);
    const does = m.job && !moved ? DOES[m.job.do] : undefined;
    if (does) add(does[0], m.at, does[1], 0.05);
  }
  let groans = 0;
  for (const b of i.beats)
    switch (b.is) {
      case "blow": add("blow", b.at); break;
      case "missed": add("miss", b.at); break;
      case "shot": add("shot", b.at); break;
      case "hurt": add("hurt", b.at, 1, 0.08); break;
      case "bitten": add("bitten", b.at, 1, 0.06); break;
      case "lost": add("down", b.at, 1, 0.1); break;
      case "down": add("down", b.at, 0.9, 0.1); break;
      case "stirs": add("stirs", b.at); break;
      case "woke": add("woke", b.at); break;
      case "after": if (groans++ < 2) add(b.id !== undefined && i.others.find((o) => o.id === b.id)?.kind === "guard" ? "whistle" : "after", b.at, 1, groans * 0.09); break;
      case "arrive": add("groan", b.at, 1.1); break;
      case "bang": add("bang", b.at); break;
      case "broke": add("broke", b.at); break;
      case "opened": if (b.of !== "kick") add("door", b.at); break;
      case "locked": add("shut", b.at, 0.7); break;
      case "through": add("door", b.at, 0.6); break;
      case "shuts": add("shut", b.at, b.who ? 0.5 : 1); break;
      case "got": add("bag", b.at); break;
      case "thrown": add("tin", b.to, 1.2, 0.12); break;
      case "wary": add("call", b.at, 0.35); break;
      case "spotted": add("whistle", b.at); break;
      case "turned": if (!out.some((c) => c.what === "stop")) add("stop", undefined); break;
      case "used": add(b.of === "tap" ? "drip" : "tap", b.at, 2); break;
      case "noise":
        // the things that make a noise with nobody of yours doing anything to them
        if (i.ringing && b.at === i.ringing.at) add("bell", b.at);
        else if (open?.step && b.r === 15) add("horn", b.at);
        else if (open && (b.r === 13 || b.r === 11) && open.scene === "street") add("bang", b.at);
        else if (open?.scene === "church" && b.r === 7) add("cough", b.at);
        else if (b.at !== undefined && i.glass.includes(b.at) && i.mates.some((m) => m.at === b.at)) add("glass", b.at, 0.4);
        break;
    }
  // and the ones nobody's looking at, breathing
  const awake = i.others.filter((o) => o.is >= 1 && !o.down && !o.stopped && o.kind !== "folk" && o.kind !== "guard");
  if (awake.length && !groans && (i.turn + awake[0].id) % 4 === 0) add("groan", awake[i.turn % awake.length].at, 0.75, 0.1);
  return out.slice(0, 9);
}
