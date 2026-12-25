// What the screen and the game's own worker say to each other. The worker holds the world, the clock and everyone in it;
// the screen draws what it's told and passes on what's touched. Places are in map units, two to the metre.
import type { Scenery, Tint } from "../camp/look";
import type { Look } from "../people/portrait";
import type { Pace } from "../street/rules";
import type { View } from "../tell/view";

export type ToGame =
  | { type: "load"; nav: string; map: string }
  | { type: "act"; act: string }
  /** a touch on the map, and how close in the view is; `ask`: held down */
  | { type: "touch"; x: number; y: number; level: number; reach: number; ask: boolean }
  /** what part of the map is on screen, so nothing's worked out that nobody can see */
  | { type: "eye"; box: [number, number, number, number]; level: number }
  /** the page is out of sight, or back */
  | { type: "rest"; on: boolean }
  /** a saved game, from a file */
  | { type: "bring"; text: string };

/** Somebody on their feet on the map. */
export interface Body {
  /** a person's id, or "any:<number>" for one of the many nobody's introduced */
  who: string;
  x: number;
  y: number;
  walked: number;
  left: boolean;
  moving: boolean;
  low?: boolean;
  /** whose colours they stand in */
  tint?: Tint;
  yours: boolean;
}
export interface Zed {
  id: number;
  x: number;
  y: number;
  walked: number;
  left: boolean;
  walks: number;
  rags: number;
  hair: number;
  asleep: boolean;
  after: boolean;
}
/** A group that's out, seen from above: its leader's head on the string. */
export interface Out {
  id: string;
  who: string;
  x: number;
  y: number;
  /** how far along its route it is, in map units, and whether it's on its way home */
  d: number;
  back: boolean;
  /** indoors, or behind somebody's gate */
  inside: boolean;
  late: boolean;
}
/** The group you're walking with. */
export interface OnFoot {
  id: string;
  pace: Pace | null;
  /** the string back home, the way ahead, and the whole line they'd walk: what the dashed lines go round while you choose */
  string: number[];
  way: number[];
  line: number[];
  /** how far each pace carries, for them */
  heard: Record<Pace, number>;
}
export interface Moment {
  /** which moment this is, and which game: they start again when the game does */
  n: number;
  made: number;
  running: boolean;
  /** the hour of the day */
  hour: number;
  bodies: Body[];
  dead: Zed[];
  lying: { x: number; y: number; how: string; rags: number; left: boolean }[];
  out: Out[];
  foot: OnFoot | null;
  /** where your people can see */
  eyes: { x: number; y: number; r: number }[];
  /** lights: their size in map units, whether they're a machine's, and whether it's the fire in your own yard */
  lights: { x: number; y: number; r: number; cold?: boolean; hearth?: boolean }[];
  /** a stretch of your wall with some of them at it, or badly worn, while it matters */
  trouble: { x: number; y: number; n: number }[];
}
export interface Sign {
  id: string;
  x: number;
  y: number;
  /** what's in there, or "" when nobody's been near enough to say */
  what: string;
  /** all gone; or yours now */
  done?: boolean;
  own?: boolean;
}
/** Where the map should look. A new number means: go there now. */
export interface Aim {
  n: number;
  /** everything here should be in sight, from so far in outwards */
  box: [number, number, number, number];
  nearest: 1 | 2 | 3 | 4 | 5;
  /** keep up with this group */
  follow: string | null;
}
export type FromGame =
  | { type: "ready" }
  | { type: "error"; message: string }
  | { type: "view"; view: View; looks: Record<string, Look>; aim: Aim }
  | { type: "scenery"; scenery: Scenery; signs: Sign[] }
  /** each group's way there, from the gate */
  | { type: "routes"; routes: Record<string, number[]>; plan: number[] | null }
  | { type: "moment"; moment: Moment }
  /** a game to keep in a file */
  | { type: "file"; name: string; text: string }
  | { type: "sound"; what: string };
