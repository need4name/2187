// Let the days go by for a year, answering sensibly, and count what stops them.
//   npx vite-node tools/game/days.ts [games] [days] [first seed]
import { act, newGame, pass } from "../../src/game/acts";
import { newWorld } from "../../src/world/start";
import { dayOf } from "../../src/world/calendar";
import { heads, ours } from "../../src/world/people";

const [games = 4, days = 365, first = 1] = process.argv.slice(2).map(Number), stops: Record<string, number> = {};
let total = 0, n = 0, alive = 0;
for (let seed = first; seed < first + games; seed++) {
  const g = newGame(newWorld({ seed, hard: 1, chipped: seed % 2 === 0 }));
  const by: string[] = [];
  for (let i = 0; i < 900 && dayOf(g.w.t) < days && !g.w.over; i++) {
    for (let k = 0; k < 9 && g.w.calls.length; k++) {
      const c = g.w.calls[0], can = c.tags.map((t, j) => ({ t, j })).filter(({ t }) => t.do !== "board" && t.do !== "takewall"), j = (can.find(({ t }) => t.best) ?? can[0]).j;
      stops[c.what] = (stops[c.what] ?? 0) + 1;
      n++;
      act(g, `answer:${c.id}:${j}`);
    }
    if (g.w.table) act(g, "table:leave");
    act(g, "shut");
    const from = g.w.t;
    act(g, "sun:days");
    for (let k = 0; k < 40000 && g.ui.run; k++) pass(g, 0.5);
    total += (g.w.t - from) / 24;
    if (dayOf(g.w.t) >= 30 * (by.length + 1)) by.push(`${heads(g.w)}`);
  }
  if (!g.w.over) alive++;
  console.log(`game ${seed}: day ${dayOf(g.w.t)}, ${ours(g.w).length} named, ${heads(g.w)} in all${g.w.over ? ` (${g.w.over.how})` : ""}; each month: ${by.join(" ")}; buried ${g.w.home.tally.buried}; spirits ${Math.round(g.w.home.spirits)}; ending ${Object.keys(g.w.flags).filter((k) => k.startsWith("ending:"))}`);
}
console.log(`${alive}/${games} alive. A stop every ${(total / Math.max(1, n)).toFixed(1)} days.`);
console.log(Object.entries(stops).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", "));
