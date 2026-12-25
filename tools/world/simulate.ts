// Play whole campaigns without a screen, and say how they went.
//   npx vite-node tools/world/simulate.ts [games] [days] [careful|careless|monkey] [hard 0-2] [quiet]
import { makeRng } from "../../src/lineage/rng";
import { dateOf, dayOf } from "../../src/world/calendar";
import { likeOf } from "../../src/world/camps";
import { heads, ours } from "../../src/world/people";
import { newWorld } from "../../src/world/start";
import { POSTS } from "../../src/world/types";
import { play, type Style } from "../../src/game/player";

const [games = "10", days = "120", style = "careful", hard = "1", brief = ""] = process.argv.slice(2);
const rows: string[] = [], stops: Record<string, number> = {}, deaths: Record<string, number> = {}, count = { trips: 0, wounds: 0, atHome: 0, bites: 0, breached: 0, fell: 0, nights: 0, big: 0, stores: 0, left: 0, breaks: 0, love: 0 };
const ends: Record<string, number> = {}, camps: number[] = [];
let calls = 0, played = 0, ended = 0, alive = 0;
const spirits: number[] = [], sizes: Record<number, number[]> = {}, t0 = Date.now();
for (let g = 0; g < Number(games); g++) {
  const w = newWorld({ seed: 100 + g * 7919, hard: Number(hard) as 1, chipped: g % 2 === 0 }), rand = makeRng(g + 1).next, line: string[] = [], hurt = new Map<string, number>(), seen = new Set<string>();
  let next = 0, news = 0, raids = 0, held = new Set<number>();
  try {
    const t = play(w, Number(days), style as Style, rand, (x) => {
      const d = dayOf(x.t);
      if (d >= next) {
        next += Math.max(10, Math.round(Number(days) / 8));
        line.push(`${ours(x).length}+${x.home.settlers}`);
        (sizes[d] ??= []).push(heads(x));
      }
      for (const p of Object.values(x.people)) {
        if (p.camp !== "home" && !hurt.has(p.id)) continue;
        const was = hurt.get(p.id) ?? 0;
        if (p.hurt > was + 7 && !p.dead) p.out ? count.wounds++ : count.atHome++;
        hurt.set(p.id, p.hurt);
        if (p.bite && !seen.has(`b${p.id}${p.bite.at}`)) {
          seen.add(`b${p.id}${p.bite.at}`);
          count.bites++;
        }
        if (p.dead && !seen.has(`d${p.id}`)) {
          seen.add(`d${p.id}`);
          deaths[p.dead.how] = (deaths[p.dead.how] ?? 0) + 1;
        }
        if (p.cope && !seen.has(`c${p.id}${p.cope}`)) {
          seen.add(`c${p.id}${p.cope}`);
          count.breaks++;
        }
      }
      for (const [k, b] of Object.entries(x.bonds)) if (b.tie === "together" && !seen.has(k)) {
        seen.add(k);
        count.love++;
      }
      for (const p of POSTS) if (x.home.wall[p].gaveWay && !held.has(x.home.wall[p].gaveWay!)) {
        held.add(x.home.wall[p].gaveWay!);
        count.breached++;
      }
      spirits.push(x.home.spirits);
      news = x.news.length;
      raids = x.record.raids;
    });
    calls += t.calls;
    for (const [k, n] of Object.entries(t.stops)) stops[k] = (stops[k] ?? 0) + n;
  } catch (e) {
    console.log(`game ${g}, ${dateOf(dayOf(w.t)).says}:`, e);
  }
  void news;
  count.trips += raids;
  count.nights += w.record.nights;
  count.big += w.record.held;
  played += dayOf(w.t);
  if (w.over) {
    ended++;
    ends[w.over.how] = (ends[w.over.how] ?? 0) + 1;
  } else alive++;
  camps.push(Object.values(w.camps).filter((c) => !c.gone).length);
  const s = w.home.stores, met = Object.values(w.camps).filter((c) => c.met === 2);
  if (!brief) rows.push(
    `${String(g).padStart(2)} ${w.over ? `OVER day ${dayOf(w.t)} (${w.over.how.slice(0, 60)})` : "      "} people ${line.join(" ")} | buried ${w.home.tally.buried} born ${w.home.tally.born} came ${w.home.tally.came} killed ${w.home.tally.killed} town ${Math.round(w.dead.town)} | food ${Math.round(s.food)} water ${Math.round(s.water)} med ${Math.round(s.medicine)} timber ${Math.round(s.timber)} parts ${Math.round(s.parts)} rnds ${Math.round(s.rounds)} | spirits ${Math.round(w.home.spirits)} | big nights held ${w.record.held} | phase ${w.below.phase} found ${w.found.length} tied ${w.tied.length} | ${met.map((c) => `${c.id}${c.gone ? "✝" : ""} ${likeOf(w, c.id)}${c.war != null ? "!" : ""}${c.pacts.map((p) => p.kind[0]).join("")}`).join(", ")}${Object.keys(w.flags).filter((k) => k.startsWith("ending:")).map((k) => ` ${k}`)}`,
  );
}
if (rows.length) console.log(rows.join("\n"));
const per = (n: number) => ((n / played) * 100).toFixed(1);
console.log(`\n${style}, hard ${hard}: ${alive} of ${games} still going, ${ended} ended. ${(calls / Math.max(1, played)).toFixed(2)} calls a day. ${((Date.now() - t0) / 1000).toFixed(1)} s for ${played} days.`);
console.log("sizes", Object.entries(sizes).map(([d, l]) => `d${d}: ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(0)} (${l.length})`).join("  "));
console.log("every 100 days:", Object.entries(count).filter(([, n]) => n).map(([k, n]) => `${k} ${per(n)}`).join(", "), "| spirits", (spirits.reduce((a, b) => a + b, 0) / spirits.length).toFixed(0), "low", spirits.reduce((a, b) => Math.min(a, b), 100).toFixed(0));
console.log("deaths every 100 days:", Object.entries(deaths).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${per(n)}`).join(", ") || "none");
console.log("camps left at the end:", camps.join(" "), "of 6");
if (ended) console.log("ends:", ends);
if (brief !== "short") console.log("calls every 100 days:", Object.entries(stops).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${per(n)}`).join(", "));
