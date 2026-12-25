// The game somebody's playing: the world, and what they're in the middle of doing to it. Only the world is saved.
import type { Indoors } from "./indoors";
import type { For, How, Lent, P, Post, Stores, Trouble, World } from "../world/types";

/** The sentence that sends people out, while it's being put together. */
export interface Plan {
  to: { kind: "place" | "camp" | "spot"; id: string; at: P };
  people: string[];
  why: For;
  how: How;
  trouble: Trouble;
  with: Stores;
  friend?: Lent | null; // somebody from another camp, to come with them
}
/** A longer wall, while it's being staked out: the buildings and spots it's to go round. */
export interface Stakes {
  more: { id: string | null; at: P }[];
  ring: P[];
  long: number; // metres of new wall
}
export interface Ui {
  /** the pages that are open, the one you're looking at last */
  pages: string[];
  plan: Plan | null;
  stakes: Stakes | null;
  /** the thing you've picked up off the table, to tie to another */
  tying: string | null;
  /** who you're about to move along the wall */
  moving: string | null;
  /** the sun's running: "part" to the next part of the day, "days" until something needs you */
  run: { kind: "part" | "days"; till: number; from: number } | null;
  /** up to when you've been told the news */
  told: number;
  /** something said on the page you're looking at, about the last thing you touched on it */
  answered: string;
  /** what "what happened" covers */
  report: { from: number; title: string };
  /** what the note says, when nobody's asking anything */
  saying: { who: string | null; where: string; words: string; at: number; party?: string } | null;
  /** where the map should look, and a number that goes up each time it's asked to */
  look: { n: number; at: "home" | "wall" | "round" | "party" | "spot"; id?: string; x?: number; y?: number; near?: boolean };
  /** the group you're walking with */
  walking: string | null;
  /** and what you're in the middle of, while they're indoors */
  indoors: Indoors | null;
}
export interface Game {
  w: World;
  ui: Ui;
  /** how much of the next half hour has gone by, 0 to 0.5: the world moves on half an hour at a time */
  ahead: number;
}
export type { Post };
