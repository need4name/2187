// What the screen and the street's own worker say to each other. Places are in map units.
import type { Act, Mode } from "./game";
import type { Tag } from "./plan";
import type { Pace } from "./rules";
import type { Said } from "./words";

export type ToStreet =
  | { type: "load"; url: string }
  | { type: "act"; act: Act }
  /** the page is out of sight (or back): nothing goes on without you */
  | { type: "rest"; on: boolean };

export interface PersonShown {
  who: string;
  x: number;
  y: number;
  walked: number;
  left: boolean;
  moving: boolean;
}
export interface DeadShown {
  id: number;
  x: number;
  y: number;
  walked: number;
  left: boolean;
  after: boolean;
  walks: number;
  rags: number;
  hair: number;
}

/** One moment on the street: everything the screen needs to show it, and nothing your people couldn't know. */
export interface Shown {
  /** which step of the clock this is; it starts again from nought when you start again */
  step: number;
  game: number;
  mode: Mode;
  /** is time passing? */
  running: boolean;
  clock: number;
  pace: Pace | null;
  /** creeping, or stopped while they were: they stay low */
  low: boolean;
  people: PersonShown[];
  /** the ones in sight */
  dead: DeadShown[];
  /** the nests your people know about */
  known: string[];
  /** the way ahead, from the one in front; empty when they aren't going anywhere */
  way: number[];
  /** the whole line they'd walk, from the last of them: what the dashed lines go round while you choose */
  line: number[];
  /** the string back home */
  string: number[];
  tags: Tag[] | null;
  best: Pace | null;
  said: Said | null;
}

export type FromStreet = { type: "shown"; shown: Shown } | { type: "error"; message: string };
