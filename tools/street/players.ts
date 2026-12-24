/**
 * Simulated players, for trying the game with nobody watching. Each looks only at what the screen shows: the tags, what
 * they'd pick themselves, and who is after them.
 *   careful: takes the quiet way; if there isn't one it waits a little, or goes round.
 *   bold: walks on whoever hears, and gets away if it can.
 *   simple: presses whatever is gold, and if nothing is, waits a few seconds and then goes home.
 */
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { readGround, type Nav } from "../../src/walk/nav";
import { act, running, tick, type Act, type Game } from "../../src/street/game";
import { withHome } from "../../src/street/home";
import { openingScene } from "../../src/street/opening";

export type Kind = "careful" | "bold" | "simple";
export const nav: Nav = withHome(readGround(new Uint8Array(gunzipSync(readFileSync("public/maps/marlbrook.nav.gz")))));
export const first = openingScene(nav);
export const fresh = () => first;
export const hunted = (g: Game) => g.street.people.length > 0 && g.street.dead.some((q) => q.mood === "after");

export class Player {
  asked = 0;
  blocked = 0;
  waited = 0;
  turned = 0;
  cornered = 0;
  escapes = 0;
  ticks = 0;
  spent = 0;
  longest = 0;
  slow = 0;
  tagsSlow = 0;
  constructor(public kind: Kind, private look?: (g: Game) => void) {}

  do(g: Game, a: Act): Game {
    const t0 = performance.now(), after = act(g, nav, a, fresh);
    this.tagsSlow = Math.max(this.tagsSlow, performance.now() - t0);
    return after;
  }
  tick(g: Game): Game {
    const t0 = performance.now(), after = tick(g, nav), ms = performance.now() - t0;
    this.ticks++;
    this.spent += ms;
    this.longest = Math.max(this.longest, ms);
    if (ms > 12) this.slow++;
    this.look?.(after);
    return after;
  }
  private wait(g: Game, most: number): Game {
    let w = this.do(g, { do: "wait" });
    for (let k = 0; k < most && w.mode === "waiting" && !w.best; k++) w = this.tick(w);
    return w;
  }
  /** Answer when they stop to ask. */
  answer(g: Game): Game {
    this.asked++;
    if (this.kind === "bold" && !hunted(g)) return this.do(g, { do: "choose", pace: "walk" });
    if (g.best) return this.do(g, { do: "choose", pace: g.best });
    if (hunted(g)) this.cornered++;
    else {
      this.blocked++;
      const w = this.wait(g, this.kind === "simple" ? 100 : 400);
      if (w.best && !hunted(w)) {
        this.waited++;
        return this.do(w, { do: "choose", pace: w.best });
      }
      g = w;
      if (g.mode === "caught") return g;
    }
    // the way they came, if that's any good
    const back = this.do(g, { do: "home" });
    if (back.mode !== "choosing" && (this.kind === "simple" || hunted(g))) return back;
    if (back.best) {
      if (hunted(g)) this.escapes++;
      return this.do(back, { do: "choose", pace: back.best });
    }
    if (this.kind === "simple") return this.do(back, { do: "choose", pace: hunted(g) ? "run" : "creep" });
    // which other way out is?
    const lead = g.street.people[0];
    for (const d of [60, 110, 160])
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * 2 * Math.PI, o = this.do(g, { do: "ask", x: lead.x + Math.cos(a) * d, y: lead.y + Math.sin(a) * d });
        if (o.mode === "choosing" && o.best) {
          if (hunted(g)) this.escapes++;
          else this.turned++;
          return this.do(o, { do: "choose", pace: o.best });
        }
      }
    const s = g.mode === "waiting" ? this.do(g, { do: "stop" }) : g;
    return s.mode === "choosing" ? this.do(s, { do: "choose", pace: s.tags!.find((q) => q.says === "still after us")?.pace ?? (hunted(s) ? "run" : "creep") }) : s;
  }
  /** Let time run until something needs an answer. */
  run(g: Game, most = 20000): Game {
    for (let k = 0; k < most && running(g); k++) g = this.tick(g);
    return g;
  }
}
