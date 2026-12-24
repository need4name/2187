/**
 * Plays many walks round the town centre by the street's own rules, with nobody watching: do the dead behave, does
 * everything stay on the walking map, how often is the player asked to choose, and is any of it too slow for a phone?
 *
 * usage: npx vite-node tools/street/check_street.ts [walks] [careful | bold] [tell]
 *   careful: takes the quiet way, waits or goes round.  bold: walks on whoever hears, and gets away if it can.
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { makeRng } from "../../src/lineage/rng";
import scene from "../../src/street/testing/on_foot.json";
import { decodeNav, locate, nearest, routeLength } from "../../src/walk/nav";
import { act, tick, type Game } from "../../src/street/game";
import { outOnFoot } from "../../src/street/opening";
import { R } from "../../src/street/rules";

const walks = Number(process.argv[2] ?? 300), bold = process.argv[3] === "bold", tell = process.argv.includes("tell");
const log = (g: Game, what: string) => {
  if (tell) console.log(`${String(g.steps).padStart(7)} ${what.padEnd(10)} ${g.mode.padEnd(8)} ${(g.said?.says ?? "").padEnd(34)} ${g.tags?.map((q) => `${q.pace}: ${q.says}`).join(" | ") ?? ""}`);
};
const nav = decodeNav(new Uint8Array(gunzipSync(readFileSync("public/maps/marlbrook.nav.gz"))));
const first = outOnFoot(nav, scene);
const fresh = () => first;
const rng = makeRng(20590813);

let caught = 0, chases = 0, slipped = 0, off = 0, furthestOff = 0, far = 0, clear = 0, longest = 0, ticks = 0, spent = 0, slowTicks = 0, stuck = 0, woken = 0;
let blocked = 0, waited = 0, turned = 0, cornered = 0, escapes = 0, heardWaiting = 0, tellSlow = 0;
const asks: number[] = [];
const hunting = (g: Game) => g.street.dead.some((q) => q.mood === "after");
const offMap = (x: number, y: number) => {
  if (locate(nav, x, y) >= 0) return;
  const p = nearest(nav, x, y)!, d = Math.hypot(p.x - x, p.y - y);
  furthestOff = Math.max(furthestOff, d);
  if (d > 0.05) off++;
};

function watched(g: Game): Game {
  const t0 = performance.now();
  const after = tick(g, nav);
  const ms = performance.now() - t0;
  ticks++;
  spent += ms;
  longest = Math.max(longest, ms);
  if (ms > 12) slowTicks++;
  return after;
}

/** Someone sensible at the controls: the pace the tags favour; if none is any good, wait a little, or go another way. */
function sensible(g: Game): Game {
  if (bold && !hunting(g)) return act(g, nav, { do: "choose", pace: "walk" }, fresh);
  if (g.best) return act(g, nav, { do: "choose", pace: g.best }, fresh);
  const lead = g.street.people[0];
  if (!hunting(g)) {
    blocked++;
    let w = act(g, nav, { do: "wait" }, fresh);
    for (let k = 0; k < 600 && w.mode === "waiting" && !w.best; k++) w = watched(w);
    if (hunting(w)) heardWaiting++;
    if (w.best && !hunting(w)) {
      waited++;
      return act(w, nav, { do: "choose", pace: w.best }, fresh);
    }
    g = w;
    if (g.mode === "caught") return g;
  }
  if (hunting(g)) cornered++;
  // which other way out is any good?
  for (const d of [60, 110, 160])
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 2 * Math.PI, t0 = performance.now();
      const o = act(g, nav, { do: "ask", x: lead.x + Math.cos(a) * d, y: lead.y + Math.sin(a) * d }, fresh);
      tellSlow = Math.max(tellSlow, performance.now() - t0);
      if (o.mode === "choosing" && o.best) {
        if (hunting(g)) escapes++;
        else turned++;
        return act(o, nav, { do: "choose", pace: o.best }, fresh);
      }
    }
  return g.mode === "choosing" ? act(g, nav, { do: "choose", pace: g.tags!.find((q) => q.says === "still after us")?.pace ?? (hunting(g) ? "run" : "creep") }, fresh) : g;
}

let g: Game = first;
for (let n = 0; n < walks; n++) {
  if (g.mode === "caught") g = first;
  const lead = g.street.people[0], a = rng.next() * 2 * Math.PI, d = 40 + rng.next() * 260;
  let x = lead.x + Math.cos(a) * d, y = lead.y + Math.sin(a) * d;
  if (Math.hypot(x - 2640, y - 9060) > 500) [x, y] = [2640 + (rng.next() - 0.5) * 300, 9060 + (rng.next() - 0.5) * 300];
  g = act(g, nav, { do: "tap", x, y }, fresh);
  if (g.order) far += routeLength(g.order.going.walk.pts) / 2;
  let times = 0, hunted = hunting(g);
  if (g.mode === "walking") clear++;
  for (let k = 0; k < 20000; k++) {
    if (g.mode === "choosing") {
      times++;
      const was = hunting(g);
      if (was) log(g, "hunted");
      g = sensible(g);
      if (was) log(g, `-> ${g.order?.going.pace}`);
    }
    if (g.mode !== "walking") break;
    const before = g.street.nests.filter((q) => q.asleep > 0).length;
    g = watched(g);
    if (g.street.nests.filter((q) => q.asleep > 0).length < before) woken++;
    const now = hunting(g);
    if (now && !hunted) chases++;
    if (!now && hunted && g.mode !== "caught") slipped++;
    hunted = now;
    for (const p of g.street.people) offMap(p.x, p.y);
    if (k % 10 === 0) for (const q of g.street.dead) if (Math.hypot(q.x - g.street.people[0].x, q.y - g.street.people[0].y) < R.awake) offMap(q.x, q.y);
    if (k === 19999) stuck++;
  }
  if (g.mode === "caught") {
    caught++;
    log(g, "caught");
  }
  asks.push(times);
}
asks.sort((p, q) => p - q);
const asked = asks.reduce((p, q) => p + q, 0);
console.log(`${walks} walks, ${(far / walks).toFixed(0)} m each on average; ${clear} set off without being asked`);
console.log(`asked to choose ${(asked / walks).toFixed(2)} times a walk (half the walks ${asks[walks >> 1]} or fewer, one in ten ${asks[Math.floor(walks * 0.9)]} or more, most ${asks[walks - 1]})`);
console.log(`no good way on ${blocked} times: waiting cleared it ${waited}, going another way ${turned}`);
console.log(`heard ${chases + heardWaiting} times (${heardWaiting} standing still): no good way on ${cornered}, another way out ${escapes}; slipped away ${slipped}, caught ${caught}; nests woken ${woken}`);
console.log(`more than 2 cm off the walking map: ${off} (furthest ${(furthestOff / 2).toFixed(3)} m); never got there: ${stuck}`);
console.log(`${ticks} steps, ${(spent / ticks).toFixed(3)} ms each, longest ${longest.toFixed(1)} ms, over 12 ms: ${slowTicks}; longest wait for the tags ${tellSlow.toFixed(0)} ms`);
