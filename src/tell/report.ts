// What's happened: since you last looked, or over the last few days.
import { dateOf, dayOf, hourOf } from "../world/calendar";
import type { News, World } from "../world/types";
import { cap, inWords } from "../world/words";
import { words, type Block, type Sheet } from "./blocks";

const WEIGHT: Record<News["kind"], number> = { death: 9, warn: 7, story: 7, found: 5, camp: 5, life: 5, in: 4, home: 2, night: 3 };
/** What's new since some moment, the dull nights left out if there's a lot of it. */
export function since(w: World, t: number, most = 40): News[] {
  const l = w.news.filter((n) => n.at > t + 1e-6);
  if (l.length <= most) return l;
  // of the ordinary nights, only the last; of the rest, whatever mattered most
  const last = [...l].reverse().find((n) => n.kind === "night"), keep = l.filter((n) => n.kind !== "night" || n === last || /got in|lost/.test(n.says)).map((n, i) => ({ n, i, v: WEIGHT[n.kind] + i * 0.01 }));
  return keep.sort((a, b) => b.v - a.v).slice(0, most).sort((a, b) => a.i - b.i).map((x) => x.n);
}
export function reportPage(w: World, from: number, title: string): Sheet {
  // the latest day first, and each day in the order it happened
  const l = since(w, from, 26).map((n, i) => ({ n, i })).sort((a, b) => dayOf(b.n.at) - dayOf(a.n.at) || a.i - b.i).map((x) => x.n), blocks: Block[] = [];
  let day = -999;
  for (const n of l) {
    const d = dayOf(n.at);
    if (d !== day) {
      const ago = dayOf(w.t) - d;
      blocks.push({ is: "head", words: ago === 0 ? (hourOf(w.t) < 12 ? "This morning" : "Today") : ago === 1 ? "Yesterday" : dateOf(d).says });
      day = d;
    }
    blocks.push({ is: "news", who: n.who && w.people[n.who] ? n.who : null, words: n.says, bad: n.kind === "death" || n.kind === "warn" });
  }
  if (!l.length) blocks.push(words("Nothing. Nobody's sorry."));
  return { id: "report", title, blocks };
}
/** What to call however long it's been. */
export const longSays = (h: number) => (h < 30 ? "Since yesterday" : `${cap(inWords(Math.round(h / 24)))} days`);
