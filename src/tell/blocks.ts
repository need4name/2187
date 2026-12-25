// What a page is made of. Every word on screen is made from the state of the world by the functions in this folder; the
// interface only draws what it's given and sends back the `act` of whatever was touched. So a new page is a function, and
// a test can follow every link there is.
import type { Good } from "../world/types";

/** Words, with some of them tied: "[Food|open:stores] for 4 days". Touching a tied word does what's after the bar. */
export type Words = string;
/** Somebody's face, and what's said under it. `who` is a person's id, or "home" for the church. */
export interface Face {
  who: string;
  name: string;
  says: string;
  act?: string;
  bad?: boolean;
  /** picked: rimmed in gold */
  on?: boolean;
  /** the others on their string, for a group that's out */
  with?: string[];
  off?: boolean;
}
export interface Choice {
  icon?: string;
  word: string;
  says?: string;
  act: string;
  bad?: boolean;
  /** what most people would do: in gold */
  best?: boolean;
  off?: boolean;
}
export interface Goods {
  good: string; // the icon
  name: string;
  much: string;
  says?: string;
  act?: string;
  bad?: boolean;
}
export type Block =
  | { is: "words"; words: Words; soft?: boolean; bad?: boolean; big?: boolean }
  | { is: "head"; words: Words }
  /** something that happened, with the small head of whoever it happened to */
  | { is: "news"; who: string | null; words: Words; bad?: boolean }
  | { is: "faces"; faces: Face[] }
  /** a portrait with words beside it */
  | { is: "portrait"; who: string; words: Words; soft?: Words }
  /** a row of knots on a string for each: how strong, how quick */
  | { is: "knots"; rows: { word: string; n: number; of: number; says?: string }[] }
  | { is: "goods"; rows: Goods[] }
  | { is: "choices"; items: Choice[] }
  /** why somebody thinks what they think: gold knots for, red against */
  | { is: "reasons"; rows: { why: string; worth: number }[] }
  | { is: "string" }
  /** the table between you and another camp: what's on each side, and which way it tips (-1 theirs to 1 yours) */
  | { is: "balance"; theirs: Pile[]; ours: Pile[]; tilt: number }
  /** what's on offer from one side: touch to put some on the table */
  | { is: "piles"; from: "ours" | "theirs"; piles: Pile[] }
  /** something found, laid on the table */
  | { is: "cards"; cards: { id: string; name: string; says: string; act: string; on?: boolean }[] };
export interface Pile {
  good: Good | "key" | "talk";
  name: string;
  n: number;
  act: string;
  off?: boolean;
}

export interface Sheet {
  id: string;
  title: string;
  /** a line under the title */
  under?: Words;
  blocks: Block[];
}
export interface Note {
  /** whose face is on it; null when it's nobody's */
  who: string | null;
  /** "Mara, at the grocer's" */
  where: string;
  words: Words;
  bad?: boolean;
  /** they're seeing it, not looking at it: where they are is written the way a screen would */
  screen?: boolean;
  /** which day hour it's tied to, if it's tied to somebody out there */
  party?: string;
}

export const words = (w: Words, o: { soft?: boolean; bad?: boolean; big?: boolean } = {}): Block => ({ is: "words", words: w, ...o });
export const head = (w: Words): Block => ({ is: "head", words: w });
export const tie = (word: string, act: string) => `[${word}|${act}]`;
/** Every act anybody could set off from some words. */
export const actsIn = (w: Words): string[] => [...w.matchAll(/\[[^\]|]*\|([^\]]*)\]/g)].map((m) => m[1]);
/** The same words with the ties taken off. */
export const plainWords = (w: Words) => w.replace(/\[([^\]|]*)(\|[^\]]*)?\]/g, "$1");
/** Every act on a page. */
export function actsOn(s: Sheet): string[] {
  const out: string[] = s.under ? actsIn(s.under) : [];
  for (const b of s.blocks) {
    if (b.is === "words" || b.is === "head" || b.is === "news") out.push(...actsIn(b.words));
    else if (b.is === "portrait") out.push(...actsIn(b.words), ...actsIn(b.soft ?? ""));
    else if (b.is === "faces") out.push(...b.faces.filter((f) => f.act && !f.off).map((f) => f.act!));
    else if (b.is === "choices") out.push(...b.items.filter((c) => !c.off).map((c) => c.act));
    else if (b.is === "goods") out.push(...b.rows.filter((r) => r.act).map((r) => r.act!));
    else if (b.is === "balance") out.push(...[...b.theirs, ...b.ours].filter((p) => !p.off).map((p) => p.act));
    else if (b.is === "piles") out.push(...b.piles.filter((p) => !p.off).map((p) => p.act));
    else if (b.is === "cards") out.push(...b.cards.map((c) => c.act));
  }
  return out;
}

/** A gold string goes between two things: never two together, and never first or last on the page. */
export const strung = (s: Sheet): Sheet => {
  const l = s.blocks.filter((b, i, all) => b.is !== "string" || (i > 0 && all[i - 1].is !== "string"));
  while (l.length && l[l.length - 1].is === "string") l.pop();
  return l.length === s.blocks.length ? s : { ...s, blocks: l };
};
/** What has to wait while somebody's waiting for an answer: anything that sends people off, or lets time go by. Who does
 *  what at home, what's being built and what's on the table can all be seen to meanwhile. */
const WAITS = new Set(["go", "held", "plan", "party", "walk", "talk", "table", "stake", "fit", "sun", "siege"]);
export const waits = (act: string) => WAITS.has(act.split(":")[0]);
/** A page read while somebody's waiting: what has to wait is there to be seen, and can't be pressed; and it says why. */
export function meanwhile(s: Sheet, who: string): Sheet {
  let some = false;
  const loose = (w: Words) => w.replace(/\[([^\]|]*)\|([^\]]*)\]/g, (all, word: string, act: string) => (waits(act) ? word : all));
  const blocks = s.blocks.map((b): Block => {
    if (b.is === "words" || b.is === "head" || b.is === "news") return { ...b, words: loose(b.words) };
    if (b.is === "choices" && b.items.some((c) => !c.off && waits(c.act))) {
      some = true;
      return { ...b, items: b.items.map((c) => (waits(c.act) ? { ...c, off: true } : c)) };
    }
    if (b.is === "goods" && b.rows.some((r) => r.act && waits(r.act))) {
      some = true;
      return { ...b, rows: b.rows.map((r) => (r.act && waits(r.act) ? { ...r, act: undefined } : r)) };
    }
    return b;
  });
  return some ? { ...s, blocks: [words(`${who} waiting for an answer first.`, { soft: true }), ...blocks] } : { ...s, blocks };
}
