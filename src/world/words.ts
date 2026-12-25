// The few words rules need to say something: numbers, lists, and what's in a bag.
import { GOODS, type Good, type Person, type Stores, type World } from "./types";

const NUM = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** A number somebody has counted. */
export const inWords = (n: number) => NUM[Math.round(n)] ?? String(Math.round(n));
/** A number somebody has guessed at in the dark. */
export function roughly(n: number): string {
  if (n < 0.5) return "none";
  if (n < 2.5) return inWords(n);
  if (n < 4.5) return "three or four";
  if (n < 7.5) return "half a dozen";
  if (n < 11.5) return "ten or so";
  if (n < 16) return "a dozen or more";
  if (n < 25) return "twenty or so";
  if (n < 36) return "thirty or so";
  if (n < 55) return "fifty or so";
  if (n < 85) return "seventy or eighty";
  if (n < 150) return "a hundred or more";
  return "hundreds";
}
export const listed = (l: readonly string[], and = "and") => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} ${and} ${l[l.length - 1]}`);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Whatever a sentence starts with starts with a capital, once the names and the numbers are in it. */
export const capitals = (s: string) => s.replace(/(^['"]?|[.!?] )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
export const plural = (n: number, one: string, many = `${one}s`) => (Math.round(n) === 1 ? one : many);

/** "is" or "are", for whatever it's called: the allotments are, the car works is. */
export const isAre = (called: string) => (/\b(allotments|offices)$/.test(called) ? "are" : "is");
/** "It" or "They", for the same. */
export const itThey = (called: string) => (isAre(called) === "are" ? "They" : "It");

export const CALLED: Record<Good, string> = { food: "food", water: "water", medicine: "medicine", timber: "timber", charge: "charge", rounds: "rounds", parts: "parts", filters: "filters", plm: "PLM", papers: "papers" };
/** "22 food, 3 medicine and 4 parts" */
export const amounts = (s: Partial<Stores>, most = 9) => listed(GOODS.filter((g) => Math.round(s[g] ?? 0) >= 1).slice(0, most).map((g) => `${Math.round(s[g]!)} ${Math.round(s[g]!) === 1 ? CALLED[g].replace(/^(part|round|filter)s$/, "$1") : CALLED[g]}`));
export const names = (w: World, ids: readonly string[]) => listed(ids.map((id) => w.people[id]?.name ?? "somebody"));
export const called = (l: readonly Person[]) => listed(l.map((p) => p.name));

/** How likely something is, the way somebody would put it. */
export const likely = (p: number) => (p < 0.12 ? "hardly a chance" : p < 0.3 ? "not likely" : p < 0.45 ? "could go either way, badly" : p < 0.6 ? "could go either way" : p < 0.78 ? "likely enough" : p < 0.92 ? "very likely" : "near enough certain");
/** So many hours, roughly. */
export function hours(h: number): string {
  if (h < 0.75) return "half an hour";
  if (h < 1.4) return "an hour";
  if (h < 11.5) return `${inWords(Math.round(h))} hours`;
  if (h < 20) return "most of a day";
  return `${inWords(Math.round(h / 24))} ${plural(h / 24, "day")}`;
}
/** "half past three" */
export function clock(h: number): string {
  const q = Math.round((((h % 24) + 24) % 24) * 4) / 4, at = Math.floor(q), m = q - at, name = (x: number) => (x % 24 === 0 ? "midnight" : x === 12 ? "midday" : inWords(((x + 11) % 12) + 1));
  return m === 0 ? name(at) : m === 0.25 ? `quarter past ${name(at).replace("midnight", "twelve").replace("midday", "twelve")}` : m === 0.5 ? `half past ${name(at).replace("midnight", "twelve").replace("midday", "twelve")}` : `quarter to ${name(at + 1).replace("midnight", "twelve").replace("midday", "twelve")}`;
}
