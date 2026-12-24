// The game: a day that starts at home. What you do goes in, and so does each step of the clock; the game after it comes
// out. Pure, so whole days can be played through in a test.
import scene from "../content/street/bromsgrove.json";
import type { Nav } from "../walk/nav";
import { actHome, send, tickHome } from "./camp";
import { actOut, setOut, tickOut } from "./out";
import { inSight } from "./plan";
import { running, type Act, type Game } from "./state";
import { sortOut } from "./street";

export type { Act, Game, Mode } from "./state";
export { running } from "./state";
export { hearNests } from "./out";

/** You did something. `fresh` = how to start again. */
export function act(g: Game, nav: Nav, a: Act, fresh: () => Game): Game {
  if (a.do === "again") return fresh();
  if (g.mode === "caught" || g.mode === "over") return g;
  if (g.street.people.length > 0) return actOut(g, nav, a);
  if (a.do !== "send") return actHome(g, nav, a);
  const place = scene.places.find((p) => p.id === g.plan?.place), sent = send(g, nav);
  return place && sent !== g ? setOut(sent, nav, place.stand as [number, number], null) : g;
}

/** One step of the clock. Nothing moves unless you've let time run. */
export function tick(g: Game, nav: Nav): Game {
  if (!running(g)) return g;
  const next = g.street.people.length > 0 ? tickOut(g, nav) : tickHome(g, nav), street = sortOut(next.street);
  return street === next.street ? next : { ...next, street };
}

/** Can your people see it? The screen draws nothing alive that they can't. */
export const seen = inSight;
