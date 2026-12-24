// What the screen and the street's own worker say to each other. Places are in map units.
import type { Act, Mode } from "./game";
import type { Camper, Errand, Plan } from "./state";
import type { Tag } from "./plan";
import type { Pace } from "./rules";
import type { Said } from "./words";

export type ToStreet =
  | { type: "load"; url: string }
  | { type: "act"; act: Act }
  /** looking on from high up: time runs faster until someone needs you */
  | { type: "above"; on: boolean }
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
/** Someone who lives behind your wall, wherever they are now. */
export type CamperShown = Pick<Camper, "who" | "is" | "indoors" | "out" | "x" | "y" | "walked" | "left" | "moving">;
export interface DeadShown {
  id: number;
  x: number;
  y: number;
  walked: number;
  left: boolean;
  after: boolean;
  asleep: boolean;
  walks: number;
  rags: number;
  hair: number;
}

/** One moment on the street: everything the screen needs to show it, and nothing your people couldn't know. */
export interface Shown {
  /** which moment this is, twenty a second while time passes; it starts again from nought when you start again */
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
  camp: CamperShown[];
  stores: { food: number; water: number };
  /** the sentence you're putting together, and what the ones who are out were sent to do */
  plan: Plan | null;
  errand: Errand | null;
  /** they're on their way back, with it or without */
  homeward: boolean;
  /** the part of the day that comes next, if the day goes that far */
  next: string | null;
  tags: Tag[] | null;
  best: Pace | null;
  said: Said | null;
}

export type FromStreet = { type: "shown"; shown: Shown } | { type: "error"; message: string };
