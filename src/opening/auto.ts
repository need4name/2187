// Somebody playing the day it happened by themselves, pressing only what's on the screen: for the tests, and for getting
// a game to any point in it to look at. "kind" goes back for him, "careful" takes the bags, "careless" just runs.
import { indoorsAct, indoorsBeat } from "../game/indoors";
import type { Game } from "../game/types";
import { straight } from "../inside/floor";
import { standing } from "../inside/rules";
import type { Rng } from "../lineage/rng";
import { tile } from "./boards";
import type { Scene } from "./types";

export type Manner = "kind" | "careful" | "careless" | "monkey";
/** Plays until it's over, or until `till` says so. Returns how many presses it took, or -1 if it never got there. */
export function playOpening(g: Game, manner: Manner, till: (g: Game) => boolean = () => false, rand: Rng | null = null, each?: (g: Game) => void): number {
  const { w } = g, act = (a: string) => (indoorsAct(g, a), presses++), at = (x: number, y: number) => tile(w.inside!, x, y), pace = manner === "careless" ? "run" : "creep";
  let presses = 0, stuck = 0;
  const tap = (x: number, y: number, how = pace): boolean => {
    // touching somebody means them, so if one of theirs is stood just there it's the next bit of floor along
    const i = w.inside!, on = (t: number) => i.mates.some((m) => m.at === t), l0 = [0, 1, -1, 2, -2, 3, -3, 4].map((d) => x + d).filter((X) => X >= 0 && X < i.w && i.room[at(X, y)] === i.room[at(x, y)]).find((X) => !on(at(X, y)));
    act(`in:tap:${at(on(at(x, y)) ? (l0 ?? x) : x, y)}`);
    const l = g.ui.indoors!.offers, k = Math.max(0, l.findIndex((o) => o.id === how));
    if (!l.length) return false;
    act(`in:do:${k}`);
    return true;
  }, only = (id: string) => {
    if (g.ui.indoors?.who !== id && w.inside!.mates.length > 1) act(`in:who:${id}`);
  }, all = () => {
    if (g.ui.indoors?.who) act(`in:who:${g.ui.indoors.who}`);
  };
  for (let k = 0; k < 6000; k++) {
    const o = w.opening!;
    each?.(g);
    if (o.over || till(g)) return presses;
    if (!w.inside) {
      act("in:later");
      continue;
    }
    if (o.auto || (g.ui.indoors?.run && !o.lines.length)) {
      indoorsBeat(g, 0.35);
      continue;
    }
    if (manner === "monkey") {
      // anything at all that's on the screen
      const l = g.ui.indoors?.offers ?? [], i = w.inside, q = rand!.next();
      if (o.lines[0]?.replies) act(`in:say:${rand!.int(0, 1)}`);
      else if (l.length && q < 0.6) act(`in:do:${rand!.int(0, l.length - 1)}`);
      else if (q < 0.7) act("in:on");
      else if (q < 0.76) act(`in:who:${rand!.pick(i.mates).who}`);
      else if (q < 0.78) act("in:skip");
      else act(`in:tap:${rand!.int(0, i.w * i.h - 1)}`);
      continue;
    }
    if (o.lines[0]?.replies) act("in:say:0");
    else if (o.lines.length) act("in:next");
    else {
      const i = w.inside, before = presses, turn = i.turn, close = manner === "careless" ? undefined : standing(i).find((q) => q.is === 3 && i.mates.some((m) => straight(i.w, m.at, q.at) < 1.5));
      // one of them's got hold of somebody: see to that first
      if (close && o.scene !== "church") {
        all();
        act(`in:tap:${close.at}`);
        if (g.ui.indoors!.offers.length) act("in:do:0");
        else act("in:on");
        continue;
      }
      ({
        home() {
          if (i.piles[0].much > 0 && manner !== "careless") tap(7, 2);
          else if (!o.said.includes("ask")) tap(5, 4, "walk");
          else tap(4, 5, "walk");
        },
        shop() {
          if (!o.step) return void tap(5, 5);
          all();
          const meds = i.piles.findIndex((p) => p.of === "medicine" && p.much > 0);
          if (meds >= 0 && i.seen[i.piles[meds].at] && manner !== "careless") tap(0, 1);
          else tap(2, 0);
        },
        street() {
          all();
          const after = standing(i).filter((q) => q.is === 3).length;
          if (manner === "kind" && o.sol === "shut") tap(1, 6);
          else if (manner === "careful" && i.piles.some((p) => p.much > 0) && !after && i.turn < 60) tap(...(i.piles[0].much > 0 ? [9, 5] : [10, 5]) as [number, number]);
          else tap(6, 0, manner === "careless" ? "run" : "walk");
        },
        church() {
          if (o.step === "dawn") return void (all(), tap(1, 4));
          const free = (id: string) => i.mates.some((m) => m.who === id && !m.job && !m.way.length), u = (id: string) => i.uses!.find((q) => q.id === id)!;
          if (manner !== "careless" && i.turn < 12) {
            for (const [id, who, x, y] of [["front", "tomas", 2, 10], ["side", "idris", 7, 6], ["vestry", "bea", 2, 1], ["candle", "wen", 5, 1]] as const) if (u(id).on && free(who)) {
              only(who);
              tap(x, y);
              act("in:stop"); // and tell the others before any more time goes by
              return;
            }
          }
          // somebody's back against every door there's something at
          if (manner !== "careless") for (const [k, d] of i.doors.entries()) {
            if (k === 3 || d.gone || d.open || i.mates.some((m) => m.job?.do === "brace" && m.job.on === k)) continue;
            const out = i.room[k === 2 ? d.a : d.b], who = ["tomas", "jo", "idris", "sol", "bea", "mara", "wen"].find(free);
            if (!who || !standing(i).some((q) => i.room[q.at] === out)) continue;
            only(who);
            act(`in:tap:${k === 2 ? d.b : d.a}:${k}`);
            const b = g.ui.indoors!.offers.findIndex((q) => q.id === "brace");
            if (b < 0) continue;
            act(`in:do:${b}`);
            act("in:stop");
            return;
          }
          act("in:on");
        },
        after() {},
      })[o.scene as Scene]();
      if (presses === before || (i === w.inside && turn === i.turn && !g.ui.indoors?.run)) {
        if (++stuck > 40) return -1;
        act("in:on");
      } else stuck = 0;
    }
  }
  return -1;
}
