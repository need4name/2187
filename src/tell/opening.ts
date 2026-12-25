// The day it happened, on screen: the same board and the same few buttons as any other building, with what's said along
// the top of them. And the last page of it, which is other people's writing.
import words from "../content/world/opening.json";
import { newIndoors } from "../game/indoors";
import type { Game } from "../game/types";
import { up } from "../inside/rules";
import type { Opening } from "../opening/types";
import type { Block, Choice } from "./blocks";
import { doing, insideView, offerTag } from "./inside";
import type { View } from "./view";

const BARS = words.bars as Record<string, string>, USES = words.uses as Record<string, string>, NOTES = words.notes as Record<string, string>;
/** What a thing's for, and what's the use of it. */
const used = (id: string) => ({ word: USES[id] ?? USES.talk, note: id in NOTES ? NOTES[id] : null });

/** The months in between, a scrap at a time. */
function pages(o: Opening): string[] {
  const much = Object.values(o.bags).reduce((n, x) => n + (x ?? 0), 0);
  return ["bury", "wall", o.sol === "with" ? "saved" : much >= 5 ? "practical" : "ran", "sun", "smoke"];
}
function after(g: Game, v: View): View {
  const o = g.w.opening!, all = words.after.pages as unknown as Record<string, [string, string, string]>, blocks: Block[] = pages(o).map((k) => {
    const [who, when, says] = all[k];
    return { is: "news", who, words: `**${g.w.people[who].name}, ${when}.** ${says}` };
  });
  return { ...v, mode: "over", dark: true, clock: 6, line: "", rest: "", faces: [], tiles: null, note: null, tags: [], due: [], stores: [], sheet: { id: "after", title: words.after.title, under: words.after.under, blocks }, shut: null, dim: true, big: { what: "sun", word: words.after.go, act: "in:later" }, small: null, days: null };
}
export function openingView(g: Game, v: View): View {
  const { w } = g, o = w.opening!, i = w.inside;
  if (!i) return after(g, v);
  const ui = (g.ui.indoors ??= newIndoors(w)), [said] = o.lines, bar = ui.note ?? BARS[o.bar], n = Math.floor(o.clock);
  const tags: Choice[] = said?.replies
    ? said.replies.map((r, k) => ({ icon: "talk", word: r.words, act: `in:say:${k}` }))
    : ui.out
      ? [{ icon: "sun", word: words.skip[0], says: words.skip[1], act: "in:later" }, { icon: "back", word: words.stay[0], says: words.stay[1], act: "in:skip", best: true }]
      : ui.run || said || o.auto ? [] : ui.offers.map((q, k) => {
        const t = offerTag(q, k), id = q.id.startsWith("use:") ? used(q.id.slice(4)) : null;
        return id ? { ...t, icon: q.id === "use:candle" ? "fire" : q.id === "use:notice" || q.id === "use:telly" ? "eye" : q.id === "use:sink" ? "water" : i.kind === "church" || q.id === "use:shutter" ? "kick" : "talk", word: id.word, says: id.note ?? t.says } : t;
      });
  const quiet = !said && !!ui.said, note = said ? { who: said.who, where: said.who ? w.people[said.who].name : said.where, words: said.words, ...(said.bad ? { bad: true } : {}) } : quiet ? { who: ui.said!.who, where: ui.said!.who ? w.people[ui.said!.who!].name : "", words: ui.said!.words, ...(ui.said!.bad ? { bad: true } : {}) } : null;
  return {
    ...insideView(g, v), stores: [], clock: o.clock - Math.floor(n / 24) * 24, dead: o.scene === "home" || (o.scene === "shop" && !o.step) ? "none" : n >= 24 ? undefined : 10.75, line: bar, rest: bar, note, tags,
    faces: i.mates.filter((m) => up(i, m)).map((m) => {
      const d = doing(w, i, m);
      return { who: m.who, name: w.people[m.who].name, says: d.says, bad: d.bad, act: o.auto ? "" : `in:who:${m.who}`, on: ui.who === m.who };
    }),
    big: o.auto ? { what: "step", word: "…", act: "", off: true } : said ? { what: "step", word: "Go on", act: "in:next", off: !!said.replies } : ui.run ? { what: "stop", word: "Hold on", act: "in:stop" } : { what: "step", word: "Wait", act: "in:on" },
    small: ui.run || o.auto || ui.out ? null : { icon: "back", word: "Skip", act: "in:skip" },
  };
}
