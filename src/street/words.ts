// What the tags and the people say, in plain words.
import lines from "../content/street/lines.json";
import crew from "../content/people/crew.json";
import type { Person } from "./street";

const NUMBERS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
export const inWords = (n: number) => NUMBERS[n] ?? String(n);

/** What the one listening makes of so many asleep behind a wall: never quite sure. */
export const roughly = (n: number) => (n <= 1 ? inWords(n) : `${inWords(n - 1)}, maybe ${inWords(n)}`);

/** How many will hear, out of all those they can see. */
export function hearing(n: number, all: number): string {
  if (n === 0) return "nobody hears";
  if (n === 1) return "one hears";
  if (n === all) return n === 2 ? "both hear" : "they all hear";
  return `${inWords(n)} hear`;
}

export type Line = Exclude<keyof typeof lines, "about">;
export interface Said {
  line: Line;
  /** who's speaking */
  who: string;
  says: string;
  /** what they make of it: added when none of the three ways of going on is any good */
  and?: string;
}
interface Crew { name: string; job: string }
export const crewOf = (who: string) => (crew as unknown as Record<string, Crew>)[who];

/** One of them says something. `n` picks between the words for one and for more; `not` can't be the one speaking. */
export function say(people: Person[], line: Line, with_: { in?: string; count?: string; who?: string; n?: number; not?: string } = {}): Said {
  const l = lines[line] as { by: string; says?: string; one?: string; more?: string };
  const able = people.filter((p) => p.who !== with_.not);
  const speaker = able.find((p) => crewOf(p.who).job === l.by) ?? able[0] ?? people[0];
  const words = l.says ?? (with_.n === 1 ? l.one! : l.more!);
  return { line, who: speaker.who, says: words.replace("{in}", with_.in ?? "").replace("{count}", with_.count ?? "").replace("{who}", with_.who ?? "") };
}
