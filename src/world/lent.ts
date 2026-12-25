// Somebody from another camp, come along for a share of what's found (bible 8.5). They walk with a group and fight
// beside it, but they're not yours: indoors they do what they've been asked in their own way (src/inside/friend.ts), at
// the gate they take what was agreed and go home, and if they don't go home there's somebody over there who'd like to
// know why. What's said about it is in events/forced.json and said.json.
import said from "../content/world/said.json";
import { put } from "./calls";
import { because, gossip, likeOf } from "./camps";
import { clamp, dice, inTurn } from "./dice";
import { WOUNDS } from "./content";
import { cut, cutOdds, cutting } from "./fights";
import { noStores, roomsOf } from "./home";
import { giveKey } from "./keys";
import { die, lost, tell } from "./lives";
import { able, athome, ageOf, isMachine } from "./people";
import { teach } from "./script";
import { together } from "./ties";
import { nameTo, partWays } from "./trips";
import { GOODS, type Camp, type For, type Implant, type Key, type Lent, type Party, type Person, type Stores, type World } from "./types";
import { amounts, called, cap, capitals, inWords, isAre, likely, listed } from "./words";

const DAY = 24, REST = 6 * DAY;
/** What they'd want for it: the better they think of you, the less. The machines never want any of it. */
export function shareFor(w: World, c: Camp): number {
  if (c.temper === "machines") return 0;
  if (c.pacts.some((p) => p.kind === "together")) return 0.2;
  const like = likeOf(w, c.id);
  return like >= 50 ? 0.2 : like >= 27 ? 1 / 3 : 0.5;
}
export const shareSays = (n: number) => (n <= 0 ? "none of it" : n < 0.25 ? "a fifth of it" : n < 0.4 ? "a third of it" : "half of it");
/** Who'd come along, to there, for that. Nobody wants company for a quiet word, and nobody'll rob their own friends. */
export function couldCome(w: World, to: Party["to"], why: For): Lent[] {
  if (["talk", "trade", "listen"].includes(why)) return [];
  return Object.values(w.camps).flatMap((c) => {
    if (c.gone || c.met < 2 || c.war != null || c.id === to.id || (likeOf(w, c.id) < 12 && !c.pacts.length)) return [];
    if (to.kind === "camp" && c.feud[to.id] == null && (c.towards[to.id] ?? 0) > -25) return [];
    const l = c.seconds.map((id) => w.people[id]).filter((p) => p && !p.dead && !p.out && !p.away && p.hurt < 30 && ageOf(w, p) > 15 && w.t - (p.last.lent ?? -1e9) > REST);
    if (!l.length) return [];
    // whoever hasn't been for longest: they take it in turns
    const p = l.sort((a, b) => (a.last.lent ?? -1e9) - (b.last.lent ?? -1e9))[0];
    return [{ who: p.id, camp: c.id, share: shareFor(w, c) }];
  });
}
const line = (w: World, of: keyof typeof said, put_: Record<string, string>) => capitals(inTurn(w, of, said[of] as string[]).replace(/\{(\w+)\}/g, (_, k: string) => put_[k] ?? ""));

/** At the gate: what was agreed, and off home with it. */
partWays.go = (w, g) => {
  const f = g.friend!, p = w.people[f.who], c = w.camps[f.camp], r = dice(w);
  delete g.friend;
  if (!p || p.dead || !g.people.includes(p.id)) return;
  const others = g.people.filter((x) => x !== p.id).map((x) => w.people[x]).filter((q) => q && !q.dead), lead = others[0], took = noStores();
  g.people = g.people.filter((x) => x !== p.id);
  p.out = null;
  p.last.lent = w.t;
  if (!c || c.gone) return;
  for (const k of GOODS) {
    took[k] = Math.floor(g.got[k] * f.share + 0.25);
    g.got[k] -= took[k];
    c.stores[k] += took[k];
  }
  together(w, [...others, p], w.t - g.left, 1.6);
  because(w, c.id, `${p.name} went out with us`, p.hurt > 30 ? 2 : 6);
  if (w.siege && !w.siege.done && w.siege.guards[p.id] !== undefined) because(w, c.id, `${p.name} stood on your wall with you`, 5);
  if (isMachine(p)) w.below.helped += 2;
  const got = amounts(took), says = { b: p.name, camp: c.name, share: shareSays(f.share), got };
  if (p.bite && !p.bite.gone && lead && bitten(w, c, p, lead)) return;
  tell(w, "camp", isMachine(p) ? line(w, "lent_it", says) : got ? line(w, "lent_share", says) : f.share ? line(w, "lent_none", says) : `${p.name}'s gone home.`, p.id);
  if (lead && !isMachine(p) && r.chance(0.3)) gossip(w, c.id, lead.id);
};
const medic = (w: World) => athome(w).filter((q) => q.hurt < 60 && ageOf(w, q) > 15).sort((a, b) => able(w, b, "hands", "medicine") - able(w, a, "hands", "medicine"))[0] ?? null;

const bitten = (w: World, c: Camp, p: Person, by: Person) => put(w, "lent_bitten", { camp: c.id, who: { a: by.id, b: p.id, odds: likely(cutting(cutOdds(w, p, medic(w), roomsOf(w, "clinic")), p.bite!.where !== "shoulder")) } });
/** None of yours are left out there, and they've come back to say so. */
partWays.alone = (w, g) => {
  const f = g.friend!, p = w.people[f.who], c = w.camps[f.camp], l = (g.all ?? []).filter((x) => x !== f.who).map((x) => w.people[x]).filter((q) => q?.dead);
  w.parties.splice(w.parties.indexOf(g), 1);
  if (!p || p.dead) return;
  p.out = null;
  p.last.lent = w.t;
  // half of whatever there was, in one pair of arms
  for (const k of GOODS) w.home.stores[k] += Math.floor(g.got[k] * (1 - f.share) * 0.5);
  tell(w, "death", line(w, "lent_alone", { b: p.name, them: l.length ? called(l) : "They", didnt: "didn't", there: nameTo(w, g.to) }), p.id);
  if (c && !c.gone) because(w, c.id, `${p.name} came home on their own`, -6);
};
/** They've gone home by themselves, before anybody else: with whatever they'd got, if they'd got anything. */
export function wentOff(w: World, g: Party, had: { goods: Partial<Stores>; keys: Key[]; implants: Implant[] }) {
  const f = g.friend, p = f && w.people[f.who], c = f && w.camps[f.camp];
  if (!f || !p) return;
  delete g.friend;
  g.people = g.people.filter((x) => x !== p.id);
  p.out = null;
  p.last.lent = w.t;
  if (c && !c.gone) {
    for (const k of GOODS) c.stores[k] += had.goods[k] ?? 0;
    for (const k of had.keys) giveKey(w, c, k);
    p.implants.push(...had.implants.slice(0, 1));
  }
  const what = [had.keys.length ? (had.keys.length > 1 ? `${inWords(had.keys.length)} key cards` : "the key card") : "", had.implants.length ? "the implant" : "", amounts(had.goods)].filter(Boolean);
  tell(w, "camp", line(w, had.keys.length || had.implants.length ? "lent_slipped" : "lent_bolted", { b: p.name, camp: c?.name ?? "home", what: what.length ? listed(what) : "nothing" }), g.people[0] ?? null);
}

// ------------------------------------------------------------------------------------------ and if they don't go home
lost.theirs = (w, p, g) => {
  const c = w.camps[p.camp];
  if (g) delete g.friend;
  if (!c || c.gone) return;
  c.people = Math.max(0, c.people - 1);
  if (!isMachine(p)) because(w, c.id, `${p.name} ${g ? "went out with you" : "stood on your wall"} and didn't come home`, g ? -24 : -9, 0.16);
  tell(w, "death", `${p.name} won't be going home to ${c.name}.`, p.id);
  w.flags[`lost:${c.id}:${p.id}`] = w.t;
};
/** Nobody hears about it from you till the morning, and then they hear about nothing else. */
export function daysLent(w: World) {
  for (const c of Object.values(w.camps)) for (const id of [c.leader, ...c.seconds]) {
    const p = w.people[id];
    if (!p || p.dead || p.camp !== c.id) continue;
    // they've got people of their own to see to them
    p.hurt = Math.max(0, p.hurt - 4);
    p.tired = p.strain = 0;
    p.wounds = p.wounds.filter((x) => !WOUNDS[x.what].days || w.t - x.since < WOUNDS[x.what].days! * DAY);
    // bitten on your wall in the night, and still here in the morning
    if (p.bite && !p.bite.gone && !p.out && w.t - (p.last.lent ?? -1e9) < 2 * DAY && !c.gone && !w.calls.length && !w.siege) bitten(w, c, p, w.people[w.leader]);
  }
  for (const k of Object.keys(w.flags)) if (k.startsWith("lost:")) {
    const [, camp, who] = k.split(":"), c = w.camps[camp], p = w.people[who];
    if (!c || c.gone || !p || w.t - w.flags[k] > 20 * DAY) delete w.flags[k];
    else if (!w.calls.length && !w.siege && w.t - w.flags[k] > 8) {
      delete w.flags[k];
      put(w, isMachine(p) ? "lent_stopped" : "lent_lost", { camp, who: { b: who } });
      return;
    }
  }
}
teach({
  /** Somebody else's, bitten, stood at your gate: "lent cut", "lent told", "lent quiet". */
  lent: (w, c, [how]) => {
    const p = w.people[c.who.b], k = w.camps[c.camp!], r = dice(w);
    if (!p || p.dead || !k) return;
    if (how === "cut") {
      const doctor = medic(w), was = cut(w, p, doctor, roomsOf(w, "clinic"), p.bite?.where !== "shoulder");
      if (was.worked && !was.died) {
        because(w, k.id, `You saved ${p.name}`, 22, 0.2);
        tell(w, "life", `${p.name}'s going to keep. ${doctor ? `${doctor.name} hasn't stopped shaking yet.` : "Nobody's quite sure how."}`, doctor?.id ?? null);
      } else {
        because(w, k.id, `${p.name} died on your table`, -13, 0.25);
        k.people = Math.max(0, k.people - 1);
        die(w, p, "bite");
        tell(w, "death", `We couldn't save ${p.name}. ${cap(k.name)} ${isAre(k.name)} sending somebody over with a door to carry them on.`);
      }
      return;
    }
    k.people = Math.max(0, k.people - 1);
    die(w, p, "bite");
    if (how === "told") {
      because(w, k.id, `You told us about ${p.name} in time`, 5);
      tell(w, "camp", `${cap(k.name)} met ${p.name} at the gate. They were kind about it, we heard.`);
    } else if (r.chance(0.65)) {
      because(w, k.id, `You sent ${p.name} home bitten, and you knew`, -38, 0.12);
      k.people = Math.max(0, k.people - r.int(1, 3));
      tell(w, "camp", `${p.name} went to bed at ${k.name} and got up at four. They know we knew.`);
    } else tell(w, "camp", `${p.name} went to bed at ${k.name} and got up at four. Nobody's asked us anything.`);
  },
});
