// The small language events are written in, so they can live in a data file: when something can happen ("day>3 &
// food<2 & !met:pool"), and what comes of an answer ("settlers 2; mood 4 'We let them in'; chance 0.2 { hurt a 20 }").
// Every word it knows is in one of the two tables below, and the tests run every line of every event through it.
import { dayOf, hourOf, partOf, seasonOf, weatherOf } from "./calendar";
import { clamp, dice, inTurn, whole } from "./dice";
import { bedsOf, lasts, mood, roomsOf, worst } from "./home";
import { against, ageOf, heads, mark, ours, strainOn } from "./people";
import { bond } from "./ties";
import { GOODS, NATURES, type Call, type Camp, type Good, type Nature, type Person, type Post, type Tie, type World } from "./types";
import { capitals, inWords } from "./words";

// ------------------------------------------------------------------------------------------------ when
type Asks = (w: World, of: string) => number;
const yes = (b: unknown) => (b ? 1 : 0);
export const ASKS: Record<string, Asks> = {
  day: (w) => dayOf(w.t),
  hour: (w) => hourOf(w.t),
  weekday: (w) => (((dayOf(w.t) + 3) % 7) + 7) % 7, // 0 is Sunday
  part: (w, of) => yes(partOf(w.t).says.replace(/ /g, "") === of || String(partOf(w.t).at) === of),
  season: (w, of) => yes(seasonOf(dayOf(w.t)) === of),
  heat: (w) => weatherOf(w, dayOf(w.t)).heat,
  sky: (w, of) => yes(weatherOf(w, dayOf(w.t)).sky === of),
  food: (w) => lasts(w, "food"),
  water: (w) => lasts(w, "water"),
  have: (w, of) => w.home.stores[of as Good] ?? 0,
  settlers: (w) => w.home.settlers,
  named: (w) => ours(w).length,
  heads: (w) => heads(w),
  beds: (w) => bedsOf(w),
  room: (w, of) => roomsOf(w, of as never),
  free: (w) => bedsOf(w) - heads(w),
  spirits: (w) => w.home.spirits,
  wall: (w) => worst(w).health,
  yard: (w, of) => (w.home.yard as unknown as Record<string, number>)[of] ?? 0,
  friends: (w) => Object.values(w.camps).filter((c) => !c.gone && c.pacts.some((p) => p.kind === "defence" || p.kind === "together")).length,
  lit: (w) => yes(w.home.lit && w.home.yard.lamps > 0),
  radio: (w) => yes(w.radio),
  met: (w, of) => yes(w.camps[of] && !w.camps[of].gone && w.camps[of].met === 2),
  smoke: (w, of) => yes(w.camps[of] && !w.camps[of].gone && w.camps[of].met === 1),
  known: (w) => Object.values(w.camps).filter((c) => c.met === 2 && !c.gone).length,
  gone: (w, of) => yes(w.camps[of]?.gone),
  war: (w, of) => yes(of ? w.camps[of]?.war != null : Object.values(w.camps).some((c) => c.war != null)),
  like: (w, of) => (w.camps[of] ? w.camps[of].reasons.reduce((a, r) => a + r.worth, 0) : 0),
  quiet: (w) => w.name.quiet,
  kind: (w) => w.name.kind,
  hard: (w) => w.name.hard,
  kindest: (w) => Math.max(-100, ...Object.values(w.camps).filter((c) => c.met === 2 && !c.gone && c.war == null).map((c) => c.reasons.reduce((n, x) => n + x.worth, 0))),
  phase: (w) => w.below.phase,
  phasedays: (w) => dayOf(w.t) - w.below.began,
  friend: (w) => w.below.friend,
  found: (w) => w.found.length,
  tied: (w) => w.tied.length,
  flag: (w, of) => w.flags[of] ?? 0,
  /** Something only the call knows, filled in before it's asked: "is:{stands}". */
  is: (_w, of) => Number(of),
  since: (w, of) => (w.last[of] == null ? 999 : (w.t - w.last[of]) / 24),
  implants: (w) => ours(w).reduce((n, p) => n + p.implants.length, 0),
  taken: (w) => ours(w).reduce((n, p) => n + p.implants.filter((i) => i.from === "taken").length, 0),
  /** How many there are too small to be told to be quiet. */
  babies: (w) => ours(w).filter((p) => dayOf(w.t) - p.born < 330).length,
  toddlers: (w) => ours(w).filter((p) => dayOf(w.t) - p.born >= 300 && dayOf(w.t) - p.born < 620).length,
  children: (w) => ours(w).filter((p) => (dayOf(w.t) - p.born) / 365 < 13).length,
  out: (w) => w.parties.length,
  buried: (w) => w.home.tally.buried,
  coalition: (w) => yes(w.coalition),
  /** "pact:pool-peace": whether there's that promise between you. "pact:pool" is any at all. */
  pact: (w, of) => {
    const [id, kind] = of.split("-");
    return yes(w.camps[id]?.pacts.some((p) => !kind || p.kind === kind));
  },
  size: (w, of) => w.camps[of]?.people ?? 0,
  owes: (w, of) => w.camps[of]?.owes ?? 0,
  temper: (w, of) => {
    const [id, kind] = of.split("-");
    return yes(w.camps[id]?.temper === kind);
  },
  knows: (w, of) => {
    const [id, what] = of.split("-");
    return yes(what === "any" ? w.camps[id]?.uncovered.some((x) => x.startsWith("secret")) : w.camps[id]?.uncovered.includes(what));
  },
  feud: (w, of) => {
    const [a, b] = of.split("-");
    return yes(b ? w.camps[a]?.feud[b] != null : Object.keys(w.camps[a]?.feud ?? {}).length);
  },
  keys: (w) => w.home.keys.length,
  guest: (w, of) => ours(w).filter((p) => p.away?.camp === of && p.away.why !== "held").length,
  held: (w, of) => ours(w).filter((p) => p.away?.why === "held" && (!of || p.away.camp === of)).length,
  chipped: (w) => yes(w.chipped),
  post: (w, of) => w.home.taken.filter((t) => t.post && (!of || t.id === of)).length,
};
const ATOM = /^(!?)([a-z]+)(?::([\w-]+))?(?:\s*(<=|>=|<|>|=)\s*(-?[\d.]+))?$/;
export function holds(w: World, when: string): boolean {
  return when.split("&").every((part) => {
    const s = part.trim();
    if (!s) return true;
    const m = ATOM.exec(s);
    if (!m || !ASKS[m[2]]) throw new Error(`what does "${s}" mean?`);
    const v = ASKS[m[2]](w, m[3] ?? ""), n = Number(m[5]);
    const is = !m[4] ? v > 0 : m[4] === "<" ? v < n : m[4] === ">" ? v > n : m[4] === "<=" ? v <= n : m[4] === ">=" ? v >= n : v === n;
    return m[1] ? !is : is;
  });
}

// ------------------------------------------------------------------------------------------------ then
export type Step = { verb: string; args: string[]; blocks: Step[][] };
/** Words in quotes may have apostrophes in them, so a quote only ends one when the step ends there, or one plain word later.
 *  A {name} in the middle of what somebody says isn't the start of anything. */
const PARTS = /'(?:[^']|'(?!\s*(?:$|[;}]|\{(?!\w+\})|[\w:-]+\s*(?:$|[;}]|\{(?!\w+\})))))*'|[{};]|[^\s'{};]+/g;
export function read(script: string): Step[] {
  const parts = script.match(PARTS) ?? [];
  let i = 0;
  const block = (): Step[] => {
    const out: Step[] = [];
    let now: Step | null = null;
    const end = () => {
      if (now) out.push(now);
      now = null;
    };
    while (i < parts.length) {
      const p = parts[i++];
      if (p === "}") {
        end();
        return out;
      }
      if (p === ";") end();
      else if (p === "{") now?.blocks.push(block());
      else if (!now) now = { verb: p, args: [], blocks: [] };
      else now.args.push(p[0] === "'" ? p.slice(1, -1) : p);
    }
    end();
    return out;
  };
  return block();
}

type Does = (w: World, c: Call, a: string[], blocks: Step[][]) => void;
/** Everything an answer can do. Other parts of the world add their own words (`teach`). */
/** Whichever of your own people is in it, to tell it afterwards: never whoever came to your gate. */
export const ourOwn = (w: World, c: Call): string | null => c.who.a ?? (c.from && w.people[c.from]?.camp === "home" ? c.from : null);
export const DOES: Record<string, Does> = {
  settlers: (w, _, [n]) => {
    const d = Number(n);
    w.home.settlers = Math.max(0, w.home.settlers + d);
    if (d > 0) w.home.tally.came += d;
    else w.home.tally.left -= d;
  },
  mood: (w, c, [n, why]) => mood(w, fillIn(w, c, why), Number(n)),
  like: (w, c, [camp, n, why]) => {
    const k = w.camps[camp === "them" ? (c.camp ?? "") : camp];
    if (k) thinks(k, fillIn(w, c, why ?? "Something you did"), Number(n));
  },
  between: (w, _, [a, b, n]) => {
    if (w.camps[a] && w.camps[b]) for (const [x, y] of [[a, b], [b, a]]) w.camps[x].towards[y] = clamp((w.camps[x].towards[y] ?? 0) + Number(n), -100, 100);
  },
  strain: (w, c, [who, n]) => each(w, c, who).forEach((p) => strainOn(p, Number(n))),
  hurt: (w, c, [who, n]) => each(w, c, who).forEach((p) => (p.hurt = clamp(p.hurt + Number(n), 0, 96))),
  sick: (w, c, [who, n]) => each(w, c, who).forEach((p) => (p.sick = clamp(p.sick + Number(n), 0, 96))),
  tired: (w, c, [who, n]) => each(w, c, who).forEach((p) => (p.tired = clamp(p.tired + Number(n)))),
  loyal: (w, c, [who, n]) => each(w, c, who).forEach((p) => (p.loyal = clamp(p.loyal + Number(n)))),
  nature: (w, c, [who, what, n]) => each(w, c, who).forEach((p) => (NATURES as readonly string[]).includes(what) && against(p, { [what as Nature]: Number(n) })),
  mark: (w, c, [who, m]) => each(w, c, who).forEach((p) => mark(w, p, m)),
  cope: (w, c, [who, what]) => each(w, c, who).forEach((p) => ((p.cope = what), (p.strain = 40))),
  bond: (w, c, [a, b, n]) => {
    const p = whoIs(w, c, a), q = whoIs(w, c, b);
    if (p && q && p.id !== q.id) bond(w, p, q).like = clamp(bond(w, p, q).like + Number(n), -100, 100);
  },
  bondall: (w, _, [n]) => {
    const l = ours(w).filter((p) => !p.out && !p.away);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) bond(w, l[i], l[j]).like = clamp(bond(w, l[i], l[j]).like + Number(n), -100, 100);
  },
  tie: (w, c, [a, b, tie]) => {
    const p = whoIs(w, c, a), q = whoIs(w, c, b);
    if (p && q && p.id !== q.id) Object.assign(bond(w, p, q), { tie: tie as Tie, since: w.t });
  },
  fame: (w, _, [what, n]) => {
    const k = what as keyof World["name"];
    w.name[k] = clamp(w.name[k] + Number(n), -50, 100);
  },
  flag: (w, _, [k, n]) => (w.flags[k] = Number(n ?? 1)),
  dead: (w, _, [n]) => (w.dead.follow = Math.max(0, w.dead.follow + Number(n))),
  yard: (w, _, [what, n]) => {
    const y = w.home.yard as unknown as Record<string, number>;
    y[what] = Math.max(0, y[what] + Number(n));
  },
  tierup: (w, _, [post, tier]) => {
    const s = w.home.wall[post as Post];
    s.tier = Math.max(s.tier, Number(tier));
    s.health = 100;
  },
  rations: (w, _, [how]) => (w.home.rations = how as "full" | "short"),
  /** You go in with them: the board takes it from here (inside.ts). */
  board: () => undefined,
  /** Somebody's to go and say it in person: who, and when, is for you to say next. */
  envoy: () => undefined,
  /** So many of the hundred nobody really knows go and look for somewhere better. */
  thin: (w, _, [n]) => {
    const go = Math.min(w.home.settlers, Math.max(1, Math.round((w.home.settlers * Number(n)) / 100)));
    w.home.settlers -= go;
    w.home.tally.left += go;
  },
  loud: (w, _, [n]) => Object.values(w.places).forEach((p) => (p.loud = p.known ? clamp(p.loud + Number(n)) : p.loud)),
  friend: (w, _, [n]) => (w.below.friend += Number(n)),
  below: (w, _, [what, n]) => {
    const k = what as "seen" | "keys" | "power" | "hands" | "slowed" | "helped";
    w.below[k] = k === "slowed" || k === "helped" ? w.below[k] + Number(n) : clamp(w.below[k] + Number(n));
  },
  join: (w, c, [who]) => each(w, c, who).forEach((p) => ((p.camp = "home"), (p.away = null), w.home.tally.came++)),
  leave: (w, c, [who]) =>
    each(w, c, who).forEach((p) => {
      p.camp = "";
      w.home.tally.left++;
      if (p.id === w.leader) w.flags.noleader = 1;
    }),
  /** What's said back to you, once you've answered. `who` is anybody's part in it, "them" for whoever leads the camp it's about,
   *  or "nobody". Something that's asked often has several ways of being said, with a | between, and they're gone round in turn. */
  say: (w, c, [text, who]) => {
    const was = w.passing && w.passing.at >= w.t - 0.01 ? w.passing : null, ways = text.split("|");
    if (was?.bad === "lost") return; // there's one less of them: nobody's got anything else to say
    const says = fillIn(w, c, ways.length > 1 ? inTurn(w, `back:${c.what}:${text.length}`, ways) : text), them = who === "them" && !!c.camp;
    const by = who === "nobody" || them ? null : (each(w, c, who ?? "a")[0]?.id ?? alive(w, c) ?? c.from);
    w.passing = { who: by, camp: them ? c.camp : null, says: was?.bad === "hurt" && was.who === by ? `${says} ${was.says}` : says, at: w.t };
  },
  news: (w, c, [text, kind]) => w.news.push({ at: w.t, kind: (kind as never) ?? "home", says: fillIn(w, c, text), who: ourOwn(w, c) }),
  chance: (w, c, [p], blocks) => {
    if (dice(w).chance(Number(p))) run(w, c, blocks[0] ?? []);
    else run(w, c, blocks[1] ?? []);
  },
  if: (w, c, a, blocks) => run(w, c, holds(w, a.join(" ")) ? (blocks[0] ?? []) : (blocks[1] ?? [])),
  /** What comes of it some other day: "later 3 { … }" is in three days' time. Say what it was with `news`, since nobody's asking. */
  later: (w, c, [days], blocks) => void (w.due ??= []).push({ at: w.t + 24 * Number(days), c: { ...c, tags: [] }, steps: blocks[0] ?? [] }),
};
/** Something you said a while ago comes back. Never on top of a question, and never from somebody who's out, or gone. */
export function comesBack(w: World) {
  if (!w.due?.length || w.calls.length || w.siege) return;
  const is = (d: NonNullable<World["due"]>[number]) => w.people[d.c.who.a ?? d.c.from ?? ""], gone = (p?: Person) => !p || !!p.dead || p.camp !== "home";
  w.due = w.due.filter((d) => !gone(is(d)));
  const k = w.due.findIndex((d) => w.t >= d.at && !is(d).out && !is(d).away);
  if (k >= 0) {
    const [d] = w.due.splice(k, 1);
    run(w, d.c, d.steps as Step[]);
  }
}
for (const g of GOODS) DOES[g] = (w, _, [n]) => (w.home.stores[g] = Math.max(0, w.home.stores[g] + whole(dice(w), Math.abs(Number(n))) * Math.sign(Number(n))));
/** More words, from the parts of the world that know how to do them. */
export const teach = (more: Record<string, Does>) => {
  for (const k of Object.keys(more)) if (k in DOES) throw new Error(`Two words called "${k}"`); // one of them would quietly do the other's job
  Object.assign(DOES, more);
};

/** Somebody by their part in it, by name for the leader, or by id. */
export const whoIs = (w: World, c: Pick<Call, "who">, who: string): Person | null => {
  const p = w.people[c.who[who] ?? (who === "leader" ? w.leader : who)];
  return p && !p.dead ? p : null;
};
/** Somebody who's still on their feet out there, when whoever would have said it isn't. */
const alive = (w: World, c: Call) => w.parties.find((g) => g.id === c.who.party)?.people.find((id) => w.people[id] && !w.people[id].dead) ?? null;
const each = (w: World, c: Call, who: string): Person[] => {
  const home = ours(w).filter((p) => !p.out && !p.away);
  if (who === "all") return ours(w);
  if (who === "able") return home.filter((p) => ageOf(w, p) >= 14 && p.hurt < 70);
  if (who === "watch" || who === "doctor") return home.filter((p) => p.job === who);
  const p = whoIs(w, c, who);
  return p ? [p] : [];
};
export function thinks(k: Camp, why: string, worth: number) {
  const had = k.reasons.find((x) => x.why === why);
  if (had) had.worth = clamp(had.worth + worth * 0.7, -60, 60);
  else k.reasons.push({ why, worth, fades: Math.max(0.12, Math.abs(worth) / 60) });
}
export function run(w: World, c: Call, steps: Step[]) {
  for (const s of steps) {
    const f = DOES[s.verb];
    if (!f) throw new Error(`nobody knows how to "${s.verb}"`);
    f(w, c, s.args, s.blocks);
  }
}

/** Put names into what somebody says: {a} is a person by their part in it, {camp} a camp, {n} a number kept with it. */
export function fillIn(w: World, c: Pick<Call, "who" | "camp">, text: string): string {
  // it's Magnus's wall, and the Baths' water
  const said = text.replace(/\{(\w+)\}'s\b/g, (all, k: string) => (w.camps[(k === "camp" ? c.camp : c.who[k]) ?? ""]?.name.endsWith("s") ? `{${k}}'` : all)).replace(/\{(\w+)\}/g, (all, k: string) => {
    if (k === "camp") return w.camps[c.camp ?? ""]?.name ?? "them";
    if (k === "leader") return w.people[w.leader]?.name ?? "";
    const v = c.who[k];
    return v == null ? all : (w.people[v]?.name ?? w.camps[v]?.name ?? (/^\d+$/.test(v) ? inWords(Number(v)) : v));
  });
  return capitals(said);
}
