// How the stores, the people and the walls go over a year of letting the days go by.
//   npx vite-node tools/game/stock.ts [seed] [every so many days] [days]
import { act, newGame, pass } from "../../src/game/acts";
import { PLACES, KINDS } from "../../src/world/content";
import { dayOf, seasonOf } from "../../src/world/calendar";
import { makes, needs, worst } from "../../src/world/home";
import { newWorld } from "../../src/world/start";
import { heads, ours } from "../../src/world/people";
import { GOODS } from "../../src/world/types";

const [seed = 1, every = 20, days = 365] = process.argv.slice(2).map(Number), g = newGame(newWorld({ seed, hard: 1, chipped: false }));
let next = 0;
for (let i = 0; i < 2000 && dayOf(g.w.t) < days && !g.w.over; i++) {
  for (let k = 0; k < 9 && g.w.calls.length; k++) {
    const c = g.w.calls[0], can = c.tags.map((t, j) => ({ t, j })).filter(({ t }) => t.do !== "board" && t.do !== "takewall");
    act(g, `answer:${c.id}:${(can.find(({ t }) => t.best) ?? can[0]).j}`);
  }
  if (g.w.table) act(g, "table:leave");
  act(g, "shut");
  act(g, "sun:days");
  for (let k = 0; k < 40000 && g.ui.run; k++) {
    pass(g, 0.5);
    const w = g.w, d = dayOf(w.t), y = w.home.yard;
    if (d >= next) {
      next = d + every;
      const left = (x: "food" | "parts" | "timber" | "medicine") => Math.round(PLACES.filter((p) => KINDS[p.kind].gives.includes(x)).reduce((a, p) => a + (w.places[p.id].left[x] ?? 0), 0));
      console.log(`d${d} ${seasonOf(d)} heads ${ours(w).length}+${w.home.settlers} need ${needs(w).food.toFixed(0)} make ${makes(w).food.toFixed(0)} | ${GOODS.map((x) => `${x.slice(0, 4)} ${Math.round(w.home.stores[x])}`).join(" ")} | beds ${y.beds} glass ${y.glass} tanks ${y.tanks} well ${y.well} panels ${y.panels} traps ${y.traps} towers ${y.towers} | wall ${worst(w).health.toFixed(0)} tiers ${Object.values(w.home.wall).map((x) => x.tier).join("")} | posts ${w.home.taken.filter((t) => t.post).map((t) => t.id + t.crew).join()} | left in town: food ${left("food")} parts ${left("parts")} timber ${left("timber")} med ${left("medicine")} | works ${w.home.works.map((x) => x.what).join()} | spirits ${w.home.spirits.toFixed(0)}`);
    }
  }
}
