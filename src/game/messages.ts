// What the screen and the game's own worker say to each other. The worker holds the world, the clock and everyone in it;
// the screen draws what it's told and passes on what's touched. Places are in map units, two to the metre.
import type { Ghost } from "./ghosts";
import type { Scenery, Tint } from "../camp/look";
import type { Look } from "../people/portrait";
import type { Pace } from "../street/rules";
import type { Beat, Doing, Inside, Pile } from "../inside/types";
import type { Air, Cue } from "../tell/heard";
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
  /** somebody else's, out with yours: the colour of their scarf */
  scarf?: Tint;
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
  /** big: twice the size (knocks: it's at your wall, hammering). still: only stands there, listening. quick: can't keep
   *  still. slow, walks, burns, hunts: out in the sun, and what it's doing to them */
  kind?: "big" | "still" | "quick" | "slow" | "walks" | "burns" | "hunts";
  knocks?: boolean;
  /** the heat's had it: lying where it dropped */
  down?: boolean;
  /** it's smoking */
  steam?: boolean;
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
  /** what somebody with a chip in can see: a name over the nearest of the dead, and arrows on the road (x, y, and which way) */
  ghost: Ghost | null;
  arrows: number[];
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
/** The floor of a building you're taking them through, as far as they've seen it. */
export interface Floor extends Pick<Inside, "w" | "h" | "room" | "rooms" | "doors" | "things" | "glass" | "dark" | "kind"> {
  /** which visit this is, and how far into it: a turn more means there's something to be walked through */
  id: string;
  turn: number;
  /** how long a turn takes on screen just now, and whether another's on its way */
  secs: number;
  running: boolean;
  piles: Pile[];
  /** each of them where they were, then every tile they came through this turn */
  mates: { who: string; trail: number[]; left: boolean; low: boolean; does: Doing | null; pack: boolean; on: boolean; theirs?: Tint; machine?: boolean }[];
  lost: { who: string; at: number; left: boolean }[];
  others: { id: number; trail: number[]; is: 0 | 1 | 2 | 3 | "down"; kind: string; cold: boolean; left: boolean; rags: number; hair: number; clear: boolean; next: number[]; name?: string; stopped?: boolean; talks?: boolean; glow?: "warm" | "cold" }[];
  /** somebody of yours, sat in somebody else's store */
  held: { who: string; at: number } | null;
  /** the tiles of anything that's there to be used */
  uses: number[];
  /** for each tile: 2 in sight, 1 seen before, 0 never */
  seen: number[];
  beats: Beat[];
  /** what you've touched, the way they'd go, and who'd hear each way of doing it */
  mark: { at: number | null; door: number | null; ways: number[][]; heard: { tiles: number[]; bad: boolean }[] };
  /** in somebody else's yard: wherever the ones on guard would see you */
  watched: number[];
  /** whose colours the ones on guard stand in */
  tint?: Tint;
  /** the tiles to keep in sight: whoever's in front, and what you've touched */
  middle: number[];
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
/** A longer wall while it's only an idea: string round the new ground, and a knot on each thing it's to go round. */
export interface Staked {
  lines: number[][];
  ties: number[];
}
export type FromGame =
  | { type: "ready" }
  | { type: "error"; message: string }
  | { type: "view"; view: View; looks: Record<string, Look>; aim: Aim }
  | { type: "scenery"; scenery: Scenery; signs: Sign[] }
  /** each group's way there, from the gate */
  | { type: "routes"; routes: Record<string, number[]>; plan: number[] | null; stakes: Staked | null }
  | { type: "moment"; moment: Moment }
  /** indoors, or out again */
  | { type: "inside"; floor: Floor | null }
  /** a game to keep in a file */
  | { type: "file"; name: string; text: string }
  | { type: "sound"; cues: Cue[] }
  /** the air of wherever you're looking */
  | { type: "air"; air: Air };
