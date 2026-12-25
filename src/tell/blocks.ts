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
  good: Good | "key";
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
