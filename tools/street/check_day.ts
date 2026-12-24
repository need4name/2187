/**
 * Plays the same errand many times over: wait a while or not, choose who goes, send them to the chemist, answer when
 * they ask, and bring the medicine home. Can it be done, by whom, how often does the game stop to ask, and how long is it?
 *
 * usage: npx vite-node tools/street/check_day.ts [days] [careful | bold | simple] [tell]
 */
import { makeRng } from "../../src/lineage/rng";
import { running, type Game } from "../../src/street/game";
import { first, hunted, Player, type Kind } from "./players";

const days = Number(process.argv[2] ?? 60), kind = (process.argv[3] ?? "careful") as Kind, tell = process.argv.includes("tell"), rng = makeRng(2059);
const hour = (h: number) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
const ends: Record<string, number> = {}, asks: number[] = [], steps: number[] = [], home: number[] = [];
let late = 0, chases = 0;
const me = new Player(kind);
for (let n = 0; n < days; n++) {
  let g: Game = first;
  // some let the morning come first; everybody dithers for a while
  for (let k = rng.int(0, 2); k > 0; k--) g = me.run(me.do(g, { do: "sun" }));
  for (let k = rng.int(0, 60); k > 0; k--) if (g.mode !== "over") g = me.tick(g.mode === "home" ? me.do(g, { do: "sun" }) : g);
  if (g.mode === "passing") g = me.do(g, { do: "stop" });
  g = me.do(g, { do: "plan", place: "chemist" });
  const team = rng.pick([["mara", "tomas", "wen"], ["mara", "tomas", "wen"], ["mara"], ["jo", "kit"], ["idris", "jo", "mara"]]);
  for (const w of g.plan!.who) g = me.do(g, { do: "pick", who: w });
  for (const w of team) g = me.do(g, { do: "pick", who: w });
  const due = g.plan!.due, began = me.ticks, asked = me.asked;
  g = me.do(g, { do: "send" });
  let was = false, got = false, tries = 0, end = "gave up";
  for (let k = 0; k < 400; k++) {
    if (tell) console.log(`${n} ${hour(g.street.clock)} ${g.mode.padEnd(9)} ${g.said?.says ?? ""} ${g.said?.and ?? ""} ${g.tags?.map((t) => `${t.pace}: ${t.says}`).join(" / ") ?? ""}`);
    if (hunted(g) && !was) chases++;
    was = hunted(g);
    if (g.mode === "caught") {
      end = got ? "caught on the way back" : "caught on the way there";
      break;
    }
    if (g.mode === "choosing") g = me.answer(g);
    else if (g.mode === "door") {
      g = me.do(g, { do: "in" });
      got = true;
    } else if (g.mode === "still") g = me.do(g, { do: "sun" });
    if (g.mode === "home" || g.mode === "over") {
      if (got) end = "brought it home";
      else if (tries++ < 3 && g.mode === "home") {
        // back empty-handed: try again
        g = me.do(me.do(g, { do: "plan", place: "chemist" }), { do: "send" });
        continue;
      }
      break;
    }
    if (running(g)) g = me.run(g);
    if (me.ticks - began > 60000) break;
  }
  if (end === "brought it home" && g.street.clock > due) late++;
  ends[end] = (ends[end] ?? 0) + 1;
  asks.push(me.asked - asked);
  steps.push(me.ticks - began);
  if (end === "brought it home") home.push(g.street.clock);
}
const mid = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0, most = (l: number[]) => Math.max(...l);
console.log(`${days} days, ${kind}: ${Object.entries(ends).map(([k, v]) => `${k} ${v}`).join(", ")}${late ? ` (${late} of them late)` : ""}; chased ${chases} times`);
console.log(`asked ${mid(asks)} times a trip (most ${most(asks)}); ${Math.round(mid(steps) / 20)} s on screen on foot, ${Math.round(mid(steps) / 80)} s from above (most ${Math.round(most(steps) / 20)} s); home at ${hour(mid(home))}`);
console.log(`no quiet way ${me.blocked}: waiting cleared it ${me.waited}, another way ${me.turned}; no good way while chased ${me.cornered}, a way out ${me.escapes}`);
console.log(`${me.ticks} steps, ${(me.spent / me.ticks).toFixed(3)} ms each, longest ${me.longest.toFixed(1)} ms, over 12 ms: ${me.slow}; longest wait for the tags ${me.tagsSlow.toFixed(0)} ms`);
