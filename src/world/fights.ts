// Being hurt. The same few rules settle every scuffle that isn't played out step by step: on the street, in a dark
// building, at a hole in the wall, or between people. Numbers matter most, then who's there, then luck.
import { dayOf } from "./calendar";
import { IMPLANTS, N, WOUNDS } from "./content";
import { clamp, dice, sum } from "./dice";
import { able, hasMark, isMachine, learn, mark, skill, stat, strainOn } from "./people";
import type { Person, World } from "./types";

export interface Fight {
  killed: number;
  left: number; // of them, when it ended
  hurt: { who: string; what: string }[];
  bitten: string[];
  lost: string[];
  rounds: number;
  away: boolean; // they got clear (or put them all down)
  noise: number; // 0 to 100
}

/** Somebody's hurt: how badly depends on how tough they are. Dead at a hundred. */
export function wound(w: World, p: Person, what: string, much = 1): boolean {
  const k = WOUNDS[what];
  p.hurt = clamp(p.hurt + k.hurt * much * (1.35 - stat(w, p, "toughness") * 0.06));
  if (!p.wounds.some((x) => x.what === what)) p.wounds.push({ what, since: w.t });
  strainOn(p, 8);
  if (!k.days && k.hurt > 20 && dice(w).chance(0.4)) mark(w, p, "scarred");
  return p.hurt >= 100;
}
/** Bitten. It takes days, unless it's cut out or cut off first. */
export function bite(w: World, p: Person) {
  if (p.bite && !p.bite.gone) return;
  const r = dice(w), where = r.weighted(["arm", "hand", "leg", "shoulder"], [4, 3, 3, 2]);
  let days = N.biteDays[0] + r.next() * (N.biteDays[1] - N.biteDays[0]);
  if (hasMark(p, "slow")) days *= N.biteSlow;
  p.bite = { at: w.t, where, days, known: r.chance(p.nature.honest >= 1 ? 0.97 : p.nature.honest <= -1 ? 0.45 : 0.8), gone: false };
  p.hurt = clamp(p.hurt + 6);
  strainOn(p, 14);
}
const LIGHT: [string, number][] = [["cut", 5], ["ankle", 3], ["ribs", 2.5], ["head", 1.6]];
const HEAVY: [string, number][] = [["ribs", 3], ["head", 2], ["limp", 1.6], ["hand", 1.3], ["eye", 0.8]];

/** People against the dead, a few seconds at a time, until one side's gone or they've got away. `run`: they'd rather
 *  not. `held`: how well the place helps them (a doorway, a wall), 0 to 1. */
export function scuffle(w: World, people: Person[], n: number, how: { run?: boolean; held?: number; guns?: boolean; most?: number } = {}): Fight {
  const r = dice(w), out: Fight = { killed: 0, left: n, hurt: [], bitten: [], lost: [], rounds: 0, away: false, noise: 10 }, held = how.held ?? 0;
  const up = people.filter((p) => !p.dead && !isMachine(p)); // they never go near one of those, and it never lifts a hand
  for (let i = 0; i < (how.most ?? 14) && out.left > 0 && up.length; i++) {
    if (how.run && i > 0 && r.chance(0.28 + (Math.min(...up.map((p) => stat(w, p, "speed"))) - 3) * 0.07 + (hasMark(up[0], "cockroach") ? 0.2 : 0))) {
      out.away = true;
      break;
    }
    for (const p of up) {
      if (out.left <= 0) break;
      const guns = how.guns !== false && w.home.stores.rounds >= 2 && p.camp === "home" && skill(w, p, "shooting") >= 2 && (out.left > up.length * 1.6 || skill(w, p, "shooting") > skill(w, p, "fighting") + 2);
      const hit = guns ? 0.42 + able(w, p, "senses", "shooting") * 0.045 : 0.2 + able(w, p, "strength", "fighting") * 0.047 + held * 0.1;
      if (guns) {
        w.home.stores.rounds -= 2;
        out.rounds += 2;
        out.noise = 70;
      }
      if (r.chance(how.run ? hit * 0.55 : hit)) {
        out.killed++;
        out.left--;
      }
      learn(p, guns ? "shooting" : "fighting", 0.035);
    }
    const press = Math.min(out.left, up.length * 2.4 * (1 - held * 0.6));
    for (let k = 0; k < press && up.length; k++) {
      const p = r.pick(up), gets = 0.115 - stat(w, p, "speed") * 0.0045 - stat(w, p, "toughness") * 0.0035 - skill(w, p, "fighting") * 0.003;
      if (!r.chance(gets * (1 - held * 0.55) * [0.8, 1, 1.25][w.hard])) continue;
      if (r.chance(0.24)) {
        const metal = p.implants.some((x) => x.kind === "arm" || x.kind === "legs") && r.chance(0.4);
        if (!metal && !(p.bite && !p.bite.gone)) {
          bite(w, p);
          out.bitten.push(p.id);
        }
      } else {
        const l = p.hurt > 40 && r.chance(0.4) ? HEAVY : LIGHT, what = r.weighted(l.map((x) => x[0]), l.map((x) => x[1]));
        out.hurt.push({ who: p.id, what });
        if (wound(w, p, what)) {
          if (hasMark(p, "cockroach") && r.chance(0.6)) p.hurt = 82;
          else {
            out.lost.push(p.id);
            up.splice(up.indexOf(p), 1);
          }
        }
      }
    }
  }
  if (out.left <= 0) out.away = true;
  for (const p of people) if (!out.lost.includes(p.id)) strainOn(p, 3 + out.lost.length * 14 + (out.hurt.some((h) => h.who === p.id) ? 4 : 0));
  return out;
}

/** People against people. Both sides stop when it's costing too much: `nerve` is how long the others stick at it. */
export function battle(w: World, people: Person[], theirs: { n: number; good: number; nerve: number }, how: { held?: number; settlers?: number } = {}): Fight & { won: boolean; settlers: number } {
  const r = dice(w), held = how.held ?? 0, out: Fight & { won: boolean; settlers: number } = { killed: 0, left: theirs.n, hurt: [], bitten: [], lost: [], rounds: 0, away: false, noise: 60, won: false, settlers: 0 };
  const up = people.filter((p) => !p.dead && !isMachine(p));
  let mates = how.settlers ?? 0;
  for (let i = 0; i < 12 && out.left > 0 && up.length + mates > 0; i++) {
    const power = sum(up.map((p) => 0.16 + Math.max(able(w, p, "strength", "fighting"), w.home.stores.rounds > 0 ? able(w, p, "senses", "shooting") * 1.25 : 0) * 0.038)) + mates * 0.17;
    if (w.home.stores.rounds > 0) {
      const used = Math.min(w.home.stores.rounds, up.length * 1.5);
      w.home.stores.rounds -= used;
      out.rounds += used;
    }
    const down = Math.min(out.left, Math.floor(power * (1 + held * 0.7) * (0.6 + r.next() * 0.8) + r.next()));
    out.killed += down;
    out.left -= down;
    const back = out.left * (0.1 + theirs.good * 0.03) * (1 - held * 0.55) * (0.5 + r.next());
    for (let k = 0; k < Math.floor(back + r.next()); k++) {
      if (mates > 0 && r.chance(mates / (mates + up.length * 0.8))) {
        mates--;
        out.settlers++;
        continue;
      }
      if (!up.length) break;
      const p = r.pick(up);
      if (r.chance(0.35 + stat(w, p, "speed") * 0.02)) continue;
      const l = r.chance(0.4) ? HEAVY : LIGHT, what = r.weighted(l.map((x) => x[0]), l.map((x) => x[1]));
      out.hurt.push({ who: p.id, what });
      if (wound(w, p, what, 1.15)) {
        out.lost.push(p.id);
        up.splice(up.indexOf(p), 1);
      }
    }
    if (out.left < theirs.n * (1 - theirs.nerve)) break;
    if (out.lost.length + out.settlers > (people.length + (how.settlers ?? 0)) * 0.45) break;
  }
  out.won = out.left < theirs.n * (1 - theirs.nerve) || out.left <= 0;
  out.away = out.won;
  for (const p of people) if (!p.dead && !out.lost.includes(p.id)) {
    strainOn(p, 6 + out.lost.length * 12);
    if (out.killed && r.chance(0.5 / Math.max(1, up.length)) && !hasMark(p, "killer")) mark(w, p, "killer");
  }
  return out;
}

/** Cutting it out, or taking the limb off, before it's grown. Better hands, a cleaner table and less time gone. */
export const cutOdds = (w: World, p: Person, doctor: Person | null, clinic: number) => {
  if (!p.bite) return 0;
  const gone = (w.t - p.bite.at) / 24 / p.bite.days;
  return clamp(0.2 + (doctor ? able(w, doctor, "hands", "medicine") * 0.05 : 0) + clinic * 0.12 - gone * 0.6 + (w.home.stores.medicine >= 2 ? 0.08 : -0.15) - (p.bite.tries ?? 0) * 0.2, 0.04, 0.97);
};
/** The same, for cutting it out, and for taking the limb off. */
export const cutting = (base: number, limb: boolean) => clamp(base * (limb ? 1.22 : 0.78), 0.03, 0.98);
/** Whether a limb would have to go to be sure of it: always, except early on with good hands. */
export function cut(w: World, p: Person, doctor: Person | null, clinic: number, limb: boolean): { worked: boolean; died: boolean } {
  const r = dice(w), base = cutOdds(w, p, doctor, clinic), can = p.bite!.where !== "shoulder", worked = r.chance(cutting(base, limb && can));
  w.home.stores.medicine = Math.max(0, w.home.stores.medicine - 2);
  if (doctor) learn(doctor, "medicine", 0.5);
  if (limb && can) {
    const what = p.bite!.where === "leg" ? "leg" : "arm";
    const died = wound(w, p, what, doctor ? 1 - Math.min(0.45, able(w, doctor, "hands", "medicine") * 0.035) : 1.1);
    if (died && r.chance(0.7)) p.hurt = 94;
    if (p.hurt >= 100) return { worked, died: true };
  } else wound(w, p, "cut", 1.3);
  if (!worked) p.bite!.tries = (p.bite!.tries ?? 0) + 1; // it's gone deeper, and there's less left to cut
  if (worked) {
    p.bite!.gone = true;
    mark(w, p, "survivor");
  }
  return { worked, died: false };
}
export const biteLeft = (w: World, p: Person) => (p.bite && !p.bite.gone ? Math.max(0, p.bite.days - (w.t - p.bite.at) / 24) : Infinity);
export const wears = (p: Person, kind: string) => p.implants.some((i) => i.kind === kind);
export const cools = (p: Person) => p.implants.some((i) => IMPLANTS[i.kind].cools);
export const today = (w: World) => dayOf(w.t);
