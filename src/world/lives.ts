// Lives: fevers and bites, what strain does to people, who falls in love, who's born, who dies, and who leads next.
import { dayOf } from "./calendar";
import { put } from "./calls";
import { IMPLANTS, MARKS, N, WOUNDS } from "./content";
import said from "../content/world/said.json";
import { clamp, dice, inTurn, sum } from "./dice";
import { biteLeft, cut, cutOdds, cutting, scuffle } from "./fights";
import { mood, roomsOf } from "./home";
import { able, against, ageOf, athome, canGo, hasMark, isChild, learn, looksFor, makeChild, makePerson, mark, ours, skill, stat, strainOn } from "./people";
import { teach } from "./script";
import { bond, bondKey, closest, partnerOf, together } from "./ties";
import type { Implant, Party, Person, World } from "./types";
import { called, cap as big, inWords, likely, listed } from "./words";

export const tell = (w: World, kind: World["news"][number]["kind"], says: string, who: string | null = null) => w.news.push({ at: w.t, kind, says, who });

/** What becomes of it when somebody another camp lent you doesn't go home: put in by lent.ts. */
export const lost: { theirs: (w: World, p: Person, g?: Party) => void } = { theirs: () => {} };
/** Somebody's gone. Everyone who loved them carries it; if they led, somebody else has to. */
export function die(w: World, p: Person, how: string) {
  if (p.dead) return;
  p.dead = { at: w.t, how };
  const was = p.camp === "home", with_ = w.parties.find((g) => g.friend?.who === p.id);
  for (const g of w.parties) g.people = g.people.filter((x) => x !== p.id);
  if (with_ || (!was && w.siege?.guards[p.id] !== undefined)) lost.theirs(w, p, with_);
  if (!was) return;
  w.home.tally.buried++;
  // whatever was fitted to them comes home if they did
  if (!p.out) w.home.implants.push(...p.implants.splice(0));
  else w.flags[`walks:${p.id}`] = w.t;
  for (const { id, bond: b } of closest(w, p, 18)) {
    const q = w.people[id];
    if (q.camp !== "home") continue;
    strainOn(q, b.like * (b.tie === "together" ? 0.75 : b.tie === "kin" ? 0.6 : 0.34));
    if (b.like > 55 || b.tie === "together" || b.tie === "kin") mark(w, q, "grieving");
    if (b.tie === "together") b.tie = "over";
  }
  mood(w, `Losing ${p.name}`, isChild(w, p) ? -20 : p.id === w.leader ? -17 : -11, 0.55);
  tell(w, "death", DIED[how] ? DIED[how].replace("{a}", p.name) : `${p.name} is dead. ${big(how)}.`, p.id);
  if (p.id === w.leader) succession(w);
}
const DIED: Record<string, string> = {
  fever: "{a} died in the night. The fever.",
  age: "{a} died in their sleep. Nobody does that any more. We should all be so lucky.",
  outside: "{a} isn't coming back.",
  wall: "{a} died at the wall.",
  bite: "{a} is dead. We did it before it could finish.",
  walked: "We walked {a} out to where you can see the road, and stayed.",
  sat: "{a} went in the night, with all of us there.",
  shut: "{a} died behind a shut door. Everybody heard.",
  turned: "{a} turned.",
  table: "{a} died on the table.",
  hunger: "{a} is dead. There wasn't enough to eat.",
  thirst: "{a} is dead. There wasn't enough water.",
  people: "{a} was killed. By people.",
};

// ------------------------------------------------------------------------------------------ who leads next
export function succession(w: World) {
  const r = dice(w), can = ours(w).filter((p) => ageOf(w, p) >= 15).sort((a, b) => worth(w, b) - worth(w, a) || (a.id < b.id ? -1 : 1));
  if (!can.length) {
    if (w.home.settlers > 0) {
      // nobody anyone knew is left: one of the others stands up
      const p = makePerson(w, { good: 1 });
      w.home.settlers--;
      p.last.stood = w.t;
      lead(w, p);
      tell(w, "life", `${p.name} rang the bell this morning, and people came. So it's ${p.name} now.`, p.id);
    } else w.over = { at: w.t, how: "Nobody's left." };
    return;
  }
  if (can.length === 1) {
    lead(w, can[0]);
    tell(w, "life", `It's ${can[0].name} now. There's nobody else.`, can[0].id);
    return;
  }
  const l = can.slice(0, 3), from = r.pick(can.filter((p) => !l.includes(p)).concat(l[0]));
  put(w, "succession", { who: { a: from.id }, camp: null, tags: l.map((p, i) => ({ icon: "person", word: p.name, says: known(w, p), do: `lead ${p.id}`, ...(i === 0 ? { best: true } : {}) })) });
  w.leader = l[0].id; // somebody has to be, until it's settled
}
const worth = (w: World, p: Person) => stat(w, p, "charm") * 1.2 + stat(w, p, "nerve") + stat(w, p, "wits") * 0.7 + p.nature.loyal + (p.sick > 40 ? -5 : 0) + sum(ours(w).map((q) => (q.id === p.id ? 0 : bond(w, p, q).like))) / 60;
export function lead(w: World, p: Person) {
  w.leader = p.id;
  w.chipped = p.chip;
  w.last.leader = w.t;
  p.job = "talk";
  // what the others thought of the old one was partly about the old one
  for (const c of Object.values(w.camps)) {
    for (const x of c.reasons) x.worth *= 0.62;
    if (!c.gone && c.met === 2) c.reasons.push({ why: `Nobody knows ${p.name} yet`, worth: -5, fades: 0.4 });
  }
}
/** What people would say somebody's good for, in three words. */
export function known(w: World, p: Person): string {
  const n = p.nature, say: [number, string][] = [
    [stat(w, p, "charm") - 5, "people listen"], [stat(w, p, "nerve") - 5, "doesn't scare"], [stat(w, p, "wits") - 5, "thinks first"], [n.kind * 1.6, "kind"], [-n.kind * 1.6, "hard"], [n.patient * 1.4, "patient"], [-n.patient * 1.4, "quick to it"],
    [n.brave * 1.5, "brave"], [-n.brave * 1.4, "careful"], [n.honest * 1.3, "straight"], [-n.honest * 1.5, "slippery"], [n.generous * 1.2, "gives it away"], [-n.generous * 1.3, "counts it twice"], [skill(w, p, "building") - 3, "builds"], [skill(w, p, "medicine") - 2, "a healer"], [skill(w, p, "fighting") - 3, "a fighter"],
  ];
  return listed(say.sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]), "and");
}

// ------------------------------------------------------------------------------------------ a day in everyone's life
const YEARLY = (age: number) => (age < 68 ? 0 : ((age - 64) / 10) ** 2.1 * 0.05);

/** Whoever's best at it, of the ones on their feet. */
const nurse = (w: World): Person | undefined => athome(w).filter((p) => p.sick < 40 && ageOf(w, p) > 14).sort((a, b) => able(w, b, "hands", "medicine") - able(w, a, "hands", "medicine"))[0];
function dose(w: World, p: Person, doctor: Person | undefined) {
  w.home.stores.medicine--;
  p.last.dose = w.t;
  p.sick = clamp(p.sick - N.sickDose * (1 + roomsOf(w, "clinic") * 0.2));
  if (p.sick < 12) p.sick = 0;
  if (doctor && doctor.id !== p.id) {
    learn(doctor, "medicine", 0.12);
    bond(w, doctor, p).like = clamp(bond(w, doctor, p).like + 3, -100, 100);
  }
}
/** Medicine's come in through the gate, and there's been none: the worst of them don't lie there till morning for it. */
export function firstOfIt(w: World): string {
  const doctor = nurse(w), ill = athome(w).filter((p) => p.sick > 38 && w.t - (p.last.dose ?? -99) > 20).sort((a, b) => b.sick - a.sick).slice(0, Math.floor(w.home.stores.medicine));
  for (const p of ill) {
    p.last.ill = w.t;
    dose(w, p, doctor);
  }
  const by = doctor && !ill.includes(doctor) ? doctor : null, key = by ? "first_dose" : "first_dose_alone";
  return ill.length ? inTurn(w, key, said[key]).replaceAll("{p}", called(ill)).replaceAll("{has}", ill.length > 1 ? "have" : "has").replaceAll("{d}", by?.name ?? "") : "";
}

export function daysLives(w: World) {
  const r = dice(w), doctor = nurse(w), clinic = roomsOf(w, "clinic");
  // fevers: the worst first, if there's anything to give them
  for (const p of ours(w).sort((a, b) => b.sick - a.sick)) {
    if (p.sick > 38) p.last.ill = w.t;
    if (p.sick > 18 && !p.out && w.home.stores.medicine >= 1 && !(p.sick < 35 && w.home.stores.medicine < 3)) {
      if (w.t - (p.last.dose ?? -99) > 5) dose(w, p, doctor);
    } else if (p.sick > 38) p.sick = clamp(p.sick + (doctor && doctor.id !== p.id ? 3.4 - able(w, doctor, "hands", "medicine") * 0.16 : 5) * (1.4 - stat(w, p, "toughness") * 0.06) + r.next() * 3 - 1);
    else p.sick = clamp(p.sick - N.sickDay);
    if (p.sick >= 100) {
      die(w, p, "fever");
      continue;
    }
    // it's broken, and everybody in the building knows by breakfast
    if (p.sick < 1 && p.last.ill != null) {
      if (w.t - p.last.ill < 24 * 21 && !p.out && !p.away) {
        const key = ageOf(w, p) < 5 ? "fever_broke_small" : "fever_broke";
        tell(w, "life", inTurn(w, key, said[key]).replaceAll("{p}", p.name), p.id);
        mood(w, `${p.name} pulling through`, 3);
      }
      delete p.last.ill;
    }
    // where new ones come from: open wounds, bad air, too many to a room, being worn out
    const open = p.wounds.filter((x) => WOUNDS[x.what].days && w.t - x.since < 24 * 6).length;
    if (p.sick < 1 && r.chance(N.fever + open * 0.02 * (w.home.stores.medicine >= 1 ? 0.3 : 1) + (p.tired > 70 ? 0.008 : 0) + (w.home.spirits < 30 ? 0.004 : 0) + (ageOf(w, p) > 65 ? 0.004 : 0))) {
      p.sick = 26 + r.int(0, 22);
      p.last.ill = w.t;
      if (!p.out && !p.away) tell(w, "life", `${p.name} is running a fever.`, p.id);
    }
  }
  for (const p of ours(w)) {
    if (p.hurt >= 100) {
      die(w, p, w.flags.thirsty > 16 ? "thirst" : w.flags.hungry > 30 ? "hunger" : "they never got over it");
      continue;
    }
    bites(w, p, doctor, clinic);
    if (p.dead) continue;
    if (hasMark(p, "grieving") && w.t - (p.last["mark:grieving"] ?? 0) > 24 * (MARKS.grieving.days ?? 60)) p.marks = p.marks.filter((m) => m !== "grieving");
    const age = ageOf(w, p);
    if (r.chance(YEARLY(age) / 365)) {
      die(w, p, "age");
      continue;
    }
    birthday(w, p, age);
    if (p.dead) continue;
    p.loyal = clamp(p.loyal + (w.home.spirits - 48) * 0.012 + (p.nature.loyal * 0.06) + (p.tired > 80 ? -0.4 : 0));
    if (p.baby && w.t >= p.baby.due) birth(w, p);
  }
  strains(w);
  hearts(w);
  stepUp(w);
}

function bites(w: World, p: Person, doctor: Person | undefined, clinic: number) {
  if (!p.bite || p.bite.gone) return;
  const r = dice(w), left = biteLeft(w, p);
  if (left <= 0) return turns(w, p);
  if (p.out) return;
  if (!p.bite.known) {
    const near = partnerOf(w, p), sees = 0.16 + (doctor && doctor.id !== p.id ? 0.14 + clinic * 0.12 : 0) + (near ? 0.2 : 0) + (left < 1.5 ? 0.35 : 0);
    if (r.chance(sees)) {
      p.bite.known = true;
      put(w, "bite_hidden", { who: { b: p.id, ...chances(w, p) } });
    }
  } else if (!w.calls.some((c) => c.who.b === p.id)) {
    // it's asked about when it's found, once more if the knife missed some, and on the last evening
    const tries = p.bite.tries ?? 0, n = Math.max(1, Math.round(left)), who = { b: p.id, days: n === 1 ? "A day" : `${big(inWords(n))} days`, ...chances(w, p) };
    if (tries && left < 0.9) {
      if (p.last.goodbye == null) {
        p.last.goodbye = w.t;
        put(w, "bitten_last", { who });
      }
    } else if (tries < 2 && (p.last.bitecall == null || w.t - p.last.bitecall > 22)) {
      p.last.bitecall = w.t;
      put(w, tries ? "bitten_again" : "bitten", { who });
    }
  }
}
/** What the person holding the knife would tell you about it. */
function chances(w: World, p: Person): Record<string, string> {
  const base = cutOdds(w, p, doctorFor(w, p), roomsOf(w, "clinic")), off = p.bite!.where !== "shoulder";
  return { cut: likely(cutting(base, false)), limb: off ? likely(cutting(base, true)) : "it's the shoulder. There's nothing to take" };
}
/** Nobody did anything in time. */
export function turns(w: World, p: Person) {
  const r = dice(w), out = !!p.out, near = (out ? (w.parties.find((g) => g.id === p.out)?.people ?? []).map((id) => w.people[id]) : athome(w)).filter((q) => q && q.id !== p.id && !q.dead);
  die(w, p, "turned");
  if (!near.length) return;
  const f = scuffle(w, near.sort(() => r.next() - 0.5).slice(0, 2), 1, { held: 0.15 });
  for (const id of f.lost) die(w, w.people[id], "outside");
  near.forEach((q) => strainOn(q, 9));
  if (f.hurt.length || f.bitten.length) tell(w, "life", `${called([...new Set([...f.hurt.map((h) => h.who), ...f.bitten])].map((id) => w.people[id]))} got hurt stopping it.`);
}

function birthday(w: World, p: Person, age: number) {
  const was = (dayOf(w.t) - 1 - p.born) / 365;
  for (const y of [8, 12, 14, 18]) if (was < y && age >= y && p.past === "homeborn") put(w, y === 18 && !p.parents ? "turns_18_came" : `turns_${y}`, { who: { c: p.id } });
  if (was < 13 && age >= 13 && !p.looks.mark.length) {
    // they start doing their own hair
    const l = looksFor(dice(w), p.sex, p.genome, 15);
    p.looks = { ...l, face: null, mark: p.looks.mark };
  }
}

/** Too much for too long, and something gives. */
function strains(w: World) {
  const r = dice(w), on = ours(w).filter((p) => p.strain >= N.strainBreak && !p.cope && !isChild(w, p) && !p.out && (p.last.broke == null || w.t - p.last.broke > 24 * 12));
  for (const p of on) {
    if (!r.chance(0.45) || w.calls.some((c) => c.who.b === p.id)) continue;
    p.last.broke = w.t;
    const n = p.nature, how = r.weighted(["drink", "rage", "alone", "plm", "leaves"], [2, 1.2 - n.patient * 0.6 + n.brave * 0.4, 1.6 + n.patient * 0.4 - n.brave * 0.4, w.home.stores.plm >= 1 || w.camps.baths?.met === 2 ? 1.8 : 0.3, p.loyal < 35 ? 2.5 : 0.1]);
    put(w, `break_${how}`, { who: { b: p.id } });
  }
  for (const p of ours(w)) if (p.cope) {
    if (p.cope === "plm") {
      if (w.home.stores.plm >= 0.15) w.home.stores.plm -= 0.15;
      else p.strain = clamp(p.strain + 4);
      p.strain = clamp(p.strain - 2.4);
      p.hurt = clamp(p.hurt + 0.25);
    } else if (p.cope === "drink") p.strain = clamp(p.strain - 1.2);
    else if (p.cope === "rage" && r.chance(0.05)) {
      const o = athome(w).filter((q) => q.id !== p.id && !isChild(w, q));
      if (o.length) {
        const q = r.pick(o);
        bond(w, p, q).like = clamp(bond(w, p, q).like - 14, -100, 100);
        q.hurt = clamp(q.hurt + 5);
        tell(w, "life", `${p.name} hit ${q.name}. Over nothing. Over a cup.`, p.id);
      }
    }
    if (p.strain < 22 && r.chance(0.03)) {
      tell(w, "life", p.cope === "drink" ? `${p.name} poured it out this morning. All of it.` : p.cope === "plm" ? `${p.name} hasn't touched it for a week. Looks terrible. Looks like ${p.name}.` : `${p.name} ate with the rest of us last night.`, p.id);
      p.cope = null;
    }
  }
}

// ------------------------------------------------------------------------------------------ love, and what comes of it
function hearts(w: World) {
  const r = dice(w), l = ours(w).filter((p) => ageOf(w, p) >= 17);
  // people who live and work together get to know each other
  const jobs = new Map<string, Person[]>();
  for (const p of athome(w)) if (!isChild(w, p)) jobs.set(p.job, [...(jobs.get(p.job) ?? []), p]);
  for (const g of jobs.values()) if (g.length > 1) together(w, g.slice(0, 5), 5, 0.6);
  for (const p of athome(w)) {
    const q = r.pick(athome(w));
    if (q.id !== p.id) together(w, [p, q], 2.5, 0.8);
  }
  for (let i = 0; i < l.length; i++)
    for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j], x = w.bonds[bondKey(a.id, b.id)];
      if (!x || x.tie === "kin") continue;
      const since = (w.t - x.since) / 24, gap = Math.abs(ageOf(w, a) - ageOf(w, b)), free = !partnerOf(w, a) && !partnerOf(w, b), could = x.spark > 0.3 && gap < 16;
      if (x.tie === "" && x.like > 38) Object.assign(x, { tie: "friends", since: w.t });
      else if (x.tie === "" && x.like < -46) Object.assign(x, { tie: "enemies", since: w.t });
      else if (x.tie === "enemies" && x.like > -20) Object.assign(x, { tie: "", since: w.t });
      else if (x.tie === "friends" && x.like < 18) Object.assign(x, { tie: "", since: w.t });
      else if (x.tie === "friends" && could && x.like > 48 && since > 6 && r.chance(0.085 * x.spark)) {
        Object.assign(x, { tie: "close", since: w.t });
        if (!free) {
          const one = partnerOf(w, a) ? a : b, other = one === a ? b : a;
          put(w, "jealous", { who: { a: partnerOf(w, one)!.id, b: one.id, c: other.id } });
        } else put(w, a.id === w.leader || b.id === w.leader ? "close_leader" : "close", { who: { a: a.id === w.leader ? b.id : a.id, b: a.id === w.leader ? a.id : b.id } });
      } else if (x.tie === "close" && free && x.like > 58 && since > 12 && r.chance(0.12)) {
        Object.assign(x, { tie: "together", since: w.t });
        mood(w, `${a.name} and ${b.name}`, 6, 0.35);
        for (const p of [a, b]) p.strain = clamp(p.strain - 18);
        put(w, "together", { who: { a: a.id, b: b.id } });
      } else if (x.tie === "close" && x.like < 30) Object.assign(x, { tie: "friends", since: w.t });
      else if (x.tie === "together" && x.like < 8 && r.chance(0.08)) {
        Object.assign(x, { tie: "over", since: w.t });
        x.like -= 20;
        for (const p of [a, b]) strainOn(p, 16);
        tell(w, "life", `${a.name} and ${b.name} aren't any more. ${a.name}'s sleeping in the kitchen.`, a.id);
      } else if (x.tie === "together" && a.sex !== b.sex && since > 28) {
        const m = a.sex === "F" ? a : b, o = m === a ? b : a, age = ageOf(w, m);
        if (!m.baby && age > 18 && age < 43 && w.home.spirits > 38 && (m.last.born == null || w.t - m.last.born > 24 * 420) && r.chance(0.014 * (age > 36 ? 0.5 : 1))) {
          m.baby = { with: o.id, due: w.t + 24 * (235 + r.int(0, 25)) };
          put(w, "expecting", { who: { a: m.id, b: o.id } });
        }
      }
      if (x.tie === "together") for (const p of [a, b]) p.strain = clamp(p.strain - 0.5);
    }
}
function birth(w: World, m: Person) {
  const r = dice(w), o = w.people[m.baby!.with], c = makeChild(w, m, o ?? m), doctor = athome(w).filter((p) => p.id !== m.id).sort((a, b) => able(w, b, "hands", "medicine") - able(w, a, "hands", "medicine"))[0];
  m.baby = null;
  m.last.born = w.t;
  m.tired = 80;
  w.home.tally.born++;
  for (const p of [m, o]) if (p && !p.dead) Object.assign(bond(w, p, c), { like: 80, tie: "kin", since: w.t });
  mood(w, `${c.name}`, 14, 0.4);
  if (!doctor || !r.chance(0.86 + able(w, doctor, "hands", "medicine") * 0.012 + roomsOf(w, "clinic") * 0.05)) {
    if (r.chance(0.3)) {
      die(w, m, `having ${c.name}`);
      return;
    }
    m.hurt = 70;
  }
  put(w, "born", { who: { a: m.id, c: c.id, d: doctor?.id ?? m.id } });
}
/** One of those nobody had really noticed turns out to be somebody. */
function stepUp(w: World) {
  const n = ours(w).filter((p) => !isChild(w, p)).length;
  if (w.home.settlers < 4 || n >= 18 || w.t - (w.last.stepup ?? -9999) < 24 * (n < 8 ? 9 : 24)) return;
  if (!dice(w).chance(n < 8 ? 0.16 : 0.05)) return;
  w.last.stepup = w.t;
  const p = makePerson(w, { camp: "", good: 0.6 });
  if (put(w, "stepup", { who: { a: p.id } })) return;
  delete w.people[p.id];
}

// ------------------------------------------------------------------------------------------ metal
export const canFit = (w: World, p: Person, i: Implant): string | null =>
  p.implants.length >= 4 ? "there's no more room in them" : p.implants.some((x) => x.kind === i.kind) ? "they've one already" : hasMark(p, "machinehater") ? "they'd rather die" : p.hurt > 45 || p.sick > 30 ? "they're not well enough" : isChild(w, p) ? "they're a child" : null;
export const fitOdds = (w: World, p: Person, i: Implant, doctor: Person | null) => clamp(0.42 + (doctor ? able(w, doctor, "hands", "medicine") * 0.04 + skill(w, doctor, "machines") * 0.02 : 0) + roomsOf(w, "clinic") * 0.11 - i.grade * 0.05 - p.implants.length * 0.06, 0.05, 0.97);
export function fit(w: World, p: Person, i: Implant, doctor: Person | null): "well" | "badly" | "died" {
  const r = dice(w), good = r.chance(fitOdds(w, p, i, doctor));
  w.home.implants.splice(w.home.implants.indexOf(i), 1);
  w.home.stores.medicine = Math.max(0, w.home.stores.medicine - 1);
  p.hurt = clamp(p.hurt + (good ? 26 : 52));
  if (doctor) learn(doctor, "medicine", 0.5);
  if (!good && r.chance(0.16)) {
    die(w, p, "table");
    return "died";
  }
  p.implants.push(i);
  if (IMPLANTS[i.kind].stat.charm) against(p, { kind: -0.5 }, 2);
  p.last.fitted = w.t;
  return good ? "well" : "badly";
}
export const doctorFor = (w: World, p: Person) => athome(w).filter((q) => q.id !== p.id && ageOf(w, q) > 14 && q.sick < 40).sort((a, b) => able(w, b, "hands", "medicine") - able(w, a, "hands", "medicine"))[0] ?? null;

teach({
  lead: (w, _, [id]) => {
    const p = w.people[id];
    if (!p || p.dead) return;
    lead(w, p);
    for (const q of ours(w)) if (q.id !== id) bond(w, q, p).like = clamp(bond(w, q, p).like + 3, -100, 100);
    tell(w, "life", `It's ${p.name} now.`, id);
  },
  die: (w, c, [who, how]) => {
    const p = w.people[c.who[who] ?? who];
    if (p) die(w, p, how ?? "outside");
  },
  treat: (w, c, [who, limb]) => {
    const p = w.people[c.who[who] ?? who];
    if (!p?.bite || p.dead) return;
    const d = doctorFor(w, p), x = cut(w, p, d, roomsOf(w, "clinic"), limb === "limb");
    if (x.died) return die(w, p, "table");
    if (x.worked) {
      tell(w, "life", limb === "limb" && p.bite.where !== "shoulder" ? `${d ? d.name : "They"} took the ${p.bite.where === "leg" ? "leg" : "arm"}. ${p.name}'s alive, and going to stay that way.` : `${d ? `${d.name} got` : "They got"} all of it. ${p.name} will keep the scar.`, p.id);
      strainOn(p, limb === "limb" ? 26 : 8);
    } else tell(w, "life", `It's still in there. You can see it moving under ${p.name}'s skin.`, p.id);
  },
  /** One of yours who died outside, brought in or let down: what was fitted to them comes home. */
  laid: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (!p?.dead) return;
    delete w.flags[`walks:${p.id}`];
    w.home.implants.push(...p.implants.splice(0));
  },
  mercy: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (!p || p.dead) return;
    for (const q of ours(w)) if (q.id !== p.id) against(q, { kind: -1 }, 2);
    die(w, p, "bite");
  },
  /** No more knives. */
  letbe: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (!p?.bite) return;
    p.bite.tries = 9;
    p.loyal = clamp(p.loyal + 8);
    strainOn(p, -20);
  },
  goodbye: (w, c, [who, how]) => {
    const p = w.people[c.who[who] ?? who];
    if (p && !p.dead) die(w, p, how);
  },
  turned: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (p && !p.dead) turns(w, p);
  },
  tested: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (p) p.bite = null;
  },
  adopt: (w, c, [who]) => {
    const p = w.people[c.who[who] ?? who];
    if (!p) return;
    p.camp = "home";
    p.past = "homeborn";
    w.home.tally.came++;
  },
  upbringing: (w, c, [who, how]) => {
    const p = w.people[c.who[who] ?? who];
    if (p) mark(w, p, how === "hard" ? "hardened" : "gentle");
  },
  learns: (w, c, [who, what, much]) => {
    const p = w.people[c.who[who] ?? who];
    if (p) learn(p, what as "medicine", Number(much));
  },
});
export { canGo };
