// Where every group is on the map. The rules only know how much of the way they've done; here that's turned into a place
// along a real route through the streets, which stays the same from the moment they set out until they're home.
import { lengthOf } from "../street/lines";
import type { P, Party, World } from "../world/types";
import type { Town } from "./town";

export interface Track {
  /** the whole way from the gate */
  line: number[];
  long: number;
  /** how far along it they were when they set out for where they're going now */
  from: number;
  /** and when they turned for home */
  turned: number;
  to: string;
}
/** A place so far along a line. */
export function placeAt(line: readonly number[], d: number): P {
  for (let i = 0; i + 3 < line.length; i += 2) {
    const long = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]);
    if (d <= long) return long ? [line[i] + ((line[i + 2] - line[i]) * d) / long, line[i + 1] + ((line[i + 3] - line[i + 1]) * d) / long] : [line[i], line[i + 1]];
    d -= long;
  }
  return [line[line.length - 2], line[line.length - 1]];
}
/** A line up to so far along it. */
export function cutAt(line: readonly number[], d: number): number[] {
  const out = [line[0], line[1]];
  for (let i = 0; i + 3 < line.length; i += 2) {
    const long = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]);
    if (d <= long) {
      out.push(...placeAt(line.slice(i, i + 4), d));
      return out;
    }
    d -= long;
    out.push(line[i + 2], line[i + 3]);
  }
  return out;
}
const part = (w: World, g: Party, ahead: number) => Math.max(0, Math.min(1, (w.t + ahead - g.since) / Math.max(0.05, g.far)));

export class Tracks {
  all = new Map<string, Track>();
  /** goes up whenever a route changes */
  changes = 0;

  /** Every group that's out gets a route, and a new leg when it's told to go somewhere else. */
  follow(w: World, town: Town) {
    for (const id of this.all.keys()) if (!w.parties.some((g) => g.id === id)) {
      this.all.delete(id);
      this.changes++;
    }
    for (const g of w.parties) {
      const to = `${g.to.kind}:${g.to.id}:${g.to.at}`, had = this.all.get(g.id);
      if (had?.to === to) continue;
      const line = had ? [...cutAt(had.line, had.turned), ...town.way(placeAt(had.line, had.turned), g.to.at).slice(2)] : town.way(w.home.gate, g.to.at), long = lengthOf(line);
      this.all.set(g.id, { line, long, from: had ? had.turned : 0, turned: long, to });
      this.changes++;
    }
  }
  /** They've been walked somewhere by hand: from now on this is the way they came. */
  set(w: World, g: Party, line: number[], at: number) {
    const long = lengthOf(line);
    this.all.set(g.id, { line, long, from: at, turned: g.state === "out" ? long : at, to: `${g.to.kind}:${g.to.id}:${g.to.at}` });
    this.changes++;
    void w;
  }
  /** How far along its route a group is, in map units. */
  at(w: World, g: Party, ahead: number): number {
    const t = this.all.get(g.id);
    if (!t) return 0;
    const u = part(w, g, ahead);
    if (g.state === "there") return (t.turned = t.long);
    if (g.state === "out") return (t.turned = t.from + (t.long - t.from) * u);
    return t.turned * (1 - u);
  }
}
