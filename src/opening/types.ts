// The day it happened, while it's being played: how far through it you are, and what you've done in it so far. It goes in
// the world with everything else, so it can be put down half way and picked up again.
import type { Begin } from "../world/start";
import type { Stores } from "../world/types";

export type Scene = "home" | "shop" | "street" | "church" | "after";
export interface Line {
  who: string | null; // somebody, by id
  where: string; // or where it came from
  words: string;
  bad?: boolean;
  /** what could be said back: nothing else happens until one of them is */
  replies?: { id: string; words: string }[];
  /** something that happens as it's said */
  does?: "stop" | "after";
}
export interface Opening {
  scene: Scene;
  step: string; // what's going on in it
  since: number; // the turn that began
  clock: number; // the hour, for the day line
  bar: string; // which line's along the bottom
  lines: Line[]; // what's being said, the first of them now
  auto: number; // turns still to go by, whatever anybody touches
  said: string[]; // what's been said or done already
  parts: Record<string, string>; // who's who
  begin: Begin;
  meds: boolean; // they've got what they went out for
  sol: "" | "shut" | "with" | "gone" | "left";
  trail: number; // how many followed them home
  bags: Partial<Stores>;
  broke: number; // doors that didn't hold
  over: boolean;
}
