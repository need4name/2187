// Somebody to play the long game when nobody's there: a sensible player, a careless one, and one who presses whatever
// is under their finger. They use nothing but what a person could do from the screen.
import { hourOf, isDark, dayOf } from "../../src/world/calendar";
import { answer } from "../../src/world/calls";
import { dealFor, errands } from "../../src/world/errands";
import { lasts } from "../../src/world/home";
import { pass, toNextPart } from "../../src/world/advance";
import type { World } from "../../src/world/types";

export type Style = "careful" | "careless" | "monkey";
export interface Told {
  calls: number;
  stops: Record<string, number>;
}

export function settle(w: World, style: Style, told: Told, rand: () => number) {
  for (let i = 0; i < 60 && (w.calls.length || w.table); i++) {
    if (w.table) {
      dealFor(w);
      continue;
    }
    const c = w.calls[0], ok = c.tags.map((t, k) => ({ t, k })).filter(({ t }) => t.do !== "board" && t.do !== "takewall");
    told.calls++;
    told.stops[c.what] = (told.stops[c.what] ?? 0) + 1;
    const best = ok.find(({ t }) => t.best), pick = style === "monkey" ? ok[Math.floor(rand() * ok.length)] : style === "careless" && rand() < 0.45 ? ok[Math.floor(rand() * ok.length)] : best ?? ok[0];
    if (!pick) throw new Error(`nothing to say to ${c.what}`);
    answer(w, c.id, pick.k);
  }
  if (w.calls.length) throw new Error(`they never stop asking: ${w.calls[0].what}`);
}

/** What they'd do with the morning. */
export const morning = (w: World, style: Style, rand: () => number) => errands(w, { care: style, trouble: "call", rand });

/** Play for so many days, or until it's over. */
export function play(w: World, days: number, style: Style, rand: () => number, each?: (w: World) => void): Told {
  const told: Told = { calls: 0, stops: {} }, till = w.t + days * 24;
  let sent = -1, again = -1;
  for (let i = 0; i < days * 60 && w.t < till && !w.over; i++) {
    settle(w, style, told, rand);
    if (w.over) break;
    if (dayOf(w.t) !== sent && hourOf(w.t) >= 5 && hourOf(w.t) < 12 && !isDark(w.t)) {
      sent = dayOf(w.t);
      morning(w, style, rand);
    } else if (again !== dayOf(w.t) && hourOf(w.t) >= 11 && hourOf(w.t) < 15 && w.parties.length < 1 && (lasts(w, "food") < 3 || lasts(w, "water") < 2)) {
      // there's still light, and still nothing in the cupboard
      again = dayOf(w.t);
      morning(w, style, rand);
    }
    const was = w.t;
    toNextPart(w);
    each?.(w);
    if (w.t === was && !w.calls.length && !w.table && !w.over) throw new Error("time's stopped, and nobody knows why");
  }
  void pass;
  return told;
}
