// What the tags and the people say, in plain words.
import lines from "../content/street/lines.json";
import crew from "../content/people/crew.json";
import type { Person } from "./street";

const NUMBERS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
export const inWords = (n: number) => NUMBERS[n] ?? String(n);

/** What the one listening makes of so many asleep behind a wall: never quite sure. */
export const roughly = (n: number) => (n <= 1 ? inWords(n) : `${inWords(n - 1)}, maybe ${inWords(n)}`);

/** How many will hear, out of all those in sight; `asleep` = how many of those that hear are asleep now. */
export function hearing(n: number, all: number, asleep = 0): string {
  if (n === 0) return "nobody hears";
  if (n === asleep) return n === 1 ? "one wakes" : `${inWords(n)} wake`;
  if (n === 1) return "one hears";
  if (n === all) return n === 2 ? "both hear" : "they all hear";
  return `${inWords(n)} hear`;
}

export type Line = Exclude<keyof typeof lines, "about">;
export interface Said {
  line: Line;
  /** who's speaking; nobody when it's the game itself, about something that isn't built yet */
  who: string | null;
  /** [words in brackets] are tied with string and can be touched */
  says: string;
  /** what they make of it: added when none of the three ways of going on is any good */
  and?: string;
}
interface Crew { name: string }
export const crewOf = (who: string) => (crew as unknown as Record<string, Crew>)[who];

/** What each one does in a group, by their place on the string (bible 14.2): the first leads, the last listens. */
export type Job = "leads" | "carries" | "listens" | "goes alone";
export const jobOf = (place: number, of: number): Job => (of === 1 ? "goes alone" : place === 0 ? "leads" : place === of - 1 ? "listens" : "carries");

const wordsOf = (line: Line) => lines[line] as { by: string; says?: string; one?: string; more?: string };

/** One of them says something. `n` picks between the words for one and for more; `not` can't be the one speaking. */
export function say(people: Person[], line: Line, with_: { in?: string; count?: string; who?: string; n?: number; not?: string } = {}): Said {
  const l = wordsOf(line);
  const able = people.filter((p) => p.who !== with_.not);
  const speaker = able.find((p) => jobOf(people.indexOf(p), people.length) === l.by) ?? able[0] ?? people[0];
  const words = l.says ?? (with_.n === 1 ? l.one! : l.more!);
  return { line, who: speaker.who, says: words.replace("{in}", with_.in ?? "").replace("{count}", with_.count ?? "").replace("{who}", with_.who ?? "") };
}

/** Somebody at home says something, or the game itself does. */
export const sayAtHome = (line: Line): Said => ({ line, who: wordsOf(line).by || null, says: wordsOf(line).says! });

/** A list the way it's said: "Mara, Tomas and Wen". */
export const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
