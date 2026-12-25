// A bad night, while you're running it: who's where, what's at each stretch, and what can be done about it.
import type { Game } from "../game/types";
import { sum } from "../world/dice";
import { farShot, hands, SIDE } from "../world/night";
import { stat } from "../world/people";
import { POSTS, type Post, type World } from "../world/types";
import { cap, inWords, roughly } from "../world/words";
import { tie, type Choice, type Face, type Note, type Words } from "./blocks";
import { clock } from "./home";

const NAME: Record<Post, string> = { gate: "the gate", north: "north", east: "east", south: "south", west: "west" };
const holding = (h: number) => (h <= 0 ? "it's down" : h < 22 ? "going" : h < 45 ? "bad" : h < 75 ? "worn" : "holding");

export function siegeLine(w: World, moving: string | null): Words {
  const s = w.siege!, at = POSTS.filter((p) => s.on[p] >= 1).sort((a, b) => s.on[b] - s.on[a]), out = s.coming;
  // the first time anybody's run a night, and never again: how to move people about
  if (!s.done && !w.flags.posts) return moving ? "And then **where they ought to be**." : "**Touch a face** to move them along the wall.";
  if (s.done) return s.done === "fell" ? "*It's over. They've got the yard.*" : s.done === "clear" ? "There's none left. That's all of them." : "It's getting light. They're going.";
  const big = s.bigs[0];
  const says = [s.inside > 0 ? `*${cap(roughly(s.inside))} in the yard.*` : "", big ? `*${s.bigs.length > 1 ? `${cap(inWords(s.bigs.length))} big ones` : "A big one"} ${s.bigs.every((b) => b.at === big.at) ? SIDE[big.at] : "at the wall"}.*` : "", ...(at.length ? at.slice(0, 2).map((p) => `${cap(roughly(s.on[p]))} ${SIDE[p]}.`) : ["None at the wall."]), out >= 1 ? `${cap(roughly(out))} still out there.` : ""];
  return says.filter(Boolean).join(" ");
}
export function siegeFaces(g: Game): Face[] {
  const { w, ui } = g, s = w.siege!;
  return hands(w).sort((a, b) => Number(!!s.guards[b.id]) - Number(!!s.guards[a.id]) || stat(w, b, "nerve") - stat(w, a, "nerve")).map((p) => ({ who: p.id, name: p.name, says: p.hurt > 42 ? "hurt" : s.guards[p.id] ? NAME[s.guards[p.id]] : "not up", bad: p.hurt > 42, on: ui.moving === p.id, act: `siege:pick:${p.id}` }));
}
export function siegeNote(w: World): Note | null {
  const s = w.siege!, side = (t: string) => POSTS.find((p) => t.includes(SIDE[p])), lately = s.says.filter((x) => w.t - x.t < 1.1), who = Object.keys(s.guards).map((id) => w.people[id]).filter((p) => p && !p.dead).sort((a, b) => stat(w, b, "nerve") - stat(w, a, "nerve"))[0];
  // the newest about each side, and no more than two of them
  const l = lately.filter((x, i) => !side(x.says) || !lately.slice(i + 1).some((y) => side(y.says) === side(x.says))).slice(-2);
  return l.length ? { who: who?.id ?? null, where: who ? `${who.name}, ${clock(w.t % 24)}` : cap(clock(w.t % 24)), words: l.map((x) => x.says).join(" "), bad: l.some((x) => x.bad) } : null;
}
export function siegeTags(g: Game): Choice[] {
  const { w, ui } = g, s = w.siege!, h = w.home, r = Math.floor(h.stores.rounds);
  if (s.done) return [{ icon: "sun", word: "Go and see what's left", says: s.lost.length ? "and who" : "of the wall", act: "siege:over", best: true }];
  if (ui.moving) {
    const p = w.people[ui.moving];
    return [...POSTS.map((q) => ({ icon: q === "gate" ? "door" : "wall", word: cap(NAME[q]), says: `${s.bigs.some((b) => b.at === q) ? "a big one" : s.on[q] >= 1 ? roughly(s.on[q]) : "nobody"} there, ${holding(h.wall[q].health)}`, act: `siege:post:${q}`, best: s.guards[ui.moving!] === q, bad: h.wall[q].health < 22 || s.bigs.some((b) => b.at === q) })), { icon: "home", word: `Send ${p?.name ?? "them"} in`, says: "off the wall", act: "siege:down" }];
  }
  const shot = s.ear && s.heard ? farShot(w) : null, just = w.t - s.tried < 0.45, early = w.t - s.t < 1.6;
  const loud = POSTS.reduce((a, b) => (h.wall[b].health > h.wall[a].health ? b : a));
  const l: (Choice | null)[] = [
    s.guns ? { icon: "blade", word: "Stop shooting", says: "it brings more", act: "siege:guns" } : { icon: "gun", word: "Shoot", says: r < 2 ? "with what?" : `${inWords(r)} rounds. They'll hear`, act: "siege:guns", off: r < 2, best: s.bigs.length > 0 && r >= 2 },
    shot ? { icon: "eye", word: "The quiet one", says: r < 3 ? "takes three rounds" : just ? `${shot.who.name}'s getting settled again` : `${shot.who.name}, ${shot.odds < 0.3 ? "a long shot" : shot.odds < 0.52 ? "about evens" : shot.odds < 0.72 ? "a fair chance" : "a good chance"}`, act: "siege:back", off: r < 3 || just } : null,
    s.all ? null : { icon: "bell", word: "Everybody up", says: "every pair of hands", act: "siege:all", best: s.coming + sum(POSTS.map((p) => s.on[p])) > 20 },
    h.yard.lamps ? { icon: "lamp", word: h.lit ? "Lamps out" : "Light the lamps", says: h.lit ? "but we won't see" : "so we can see", act: "siege:lamps" } : null,
    { icon: "door", word: s.hidden ? "Let them out" : "Shut the rest in", says: s.hidden ? "we need the hands" : "whoever can't fight", act: "siege:hide" },
    s.lure ? { icon: "run", word: "Stop the noise", says: `${s.lure === "gate" ? "the gate" : s.lure}'s had enough`, act: "siege:lure:none" } : { icon: "run", word: "Make a noise", says: `draw them ${loud === "gate" ? "to the gate" : loud}`, act: `siege:lure:${loud}` },
    early || !shot ? { icon: "home", word: "Leave it to them", says: "and hope", act: "siege:leave" } : null,
  ];
  return l.filter((x): x is Choice => !!x);
}
export { tie };
