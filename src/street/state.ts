// The game as it stands at any moment: who's at home and who's out, what they've been asked to do, and the day.
import type { Tag, Fate } from "./plan";
import type { Pace } from "./rules";
import type { Going, Street } from "./street";
import type { Said } from "./words";

export type Mode =
  // everyone's at home
  | "home" // the clock waits
  | "planning" // the sentence is up: who goes?
  | "passing" // the day goes by
  | "over" // as far as the day goes, for now
  // some of them are out
  | "still" // standing; the clock waits
  | "choosing" // a way is marked out; creep, walk or run?
  | "walking"
  | "waiting" // standing while time goes by
  | "door" // at the place they were sent to: go in?
  | "caught";

export interface Order {
  /** where they're bound for */
  to: [number, number];
  /** going home: the way they came, to be followed back; otherwise they find their own way */
  back: number[] | null;
  going: Going;
  /** the ones you chose to be heard by */
  ok: { dead: number[]; nests: number[] };
  /** when chased: how the tag said it would end */
  told: Fate | null;
  /** you asked for this pace on a clear street, so they keep to it */
  insist: boolean;
  /** the step they last went quiet by themselves */
  low: number;
}

/** Someone who lives behind your wall. */
export interface Camper {
  who: string;
  is: "free" | "watch" | "fever" | "better";
  /** in the old church, out of sight */
  indoors: boolean;
  /** gone out with a group */
  out: boolean;
  x: number;
  y: number;
  left: boolean;
  walked: number;
  moving: boolean;
  /** where they spend the day, which way they face there, and the way back to it */
  spot: [number, number];
  faces: boolean;
  way: number[];
}

/** The sentence you're putting together (bible 4.2, 14.2): who goes, where to, and when they'd be back. */
export interface Plan {
  place: string;
  who: string[];
  /** from your gate to the place */
  way: number[];
  /** the hour they'd be home by, if it goes well */
  due: number;
}

/** What the group that's out was sent to do. */
export interface Errand {
  place: string;
  for: string;
  due: number;
  /** they've got it, and are on their way home with it */
  got: boolean;
}

export interface Game {
  street: Street;
  mode: Mode;
  /** everyone who lives at home, wherever they are now */
  camp: Camper[];
  /** days of each left */
  stores: { food: number; water: number };
  plan: Plan | null;
  errand: Errand | null;
  order: Order | null;
  /** they go past quietly by themselves whenever a walk would be heard, and only ask when that's not enough */
  hush: boolean;
  /** and they've said so, this time out */
  hushed: boolean;
  tags: Tag[] | null;
  best: Pace | null;
  said: Said | null;
  /** steps left before what was said is taken down again; 0 = it stays until you do something */
  sayFor: number;
  /** the way they came: the string back home */
  string: number[];
  /** how many steps have gone by */
  steps: number;
  /** the ones already close by when you started to wait */
  close: number[];
  /** the hour the gold sun runs to, when it's running */
  until: number | null;
  /** one of them has set foot outside since they were sent */
  abroad: boolean;
}

export type Act =
  | { do: "tap"; x: number; y: number }
  | { do: "ask"; x: number; y: number } // a long press: choose the pace even on a clear street
  | { do: "choose"; pace: Pace }
  | { do: "wait" }
  | { do: "stop" }
  | { do: "home" }
  | { do: "sun" } // carry on, to the next part of the day or until someone needs you
  | { do: "in" } // through the door they've come to
  | { do: "plan"; place: string } // a place you'd send someone to
  | { do: "pick"; who: string } // on the list, or off it
  | { do: "leave" } // not now
  | { do: "send" }
  | { do: "again" };

export const quiet = { said: null, sayFor: 0 };
export const PASSING = 100; // steps something said in passing stays up: five seconds on screen
export const running = (g: Game): boolean => g.mode === "walking" || g.mode === "waiting" || g.mode === "passing" || ((g.mode === "home" || g.mode === "over") && g.camp.some((c) => c.way.length > 0));
