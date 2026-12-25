// One campaign, told day by day, to see where it goes wrong.
//   npx vite-node tools/world/diary.ts [seed] [days] [careful|careless|monkey] [every n days] [news]
import { makeRng } from "../../src/lineage/rng";
import { dateOf, dayOf, partOf } from "../../src/world/calendar";
import { heads, ours } from "../../src/world/people";
import { POSTS } from "../../src/world/types";
import { newWorld } from "../../src/world/start";
import { needs, makes, bedsOf } from "../../src/world/home";
import { play, type Style } from "../../src/game/player";

const [seed = "1", days = "60", style = "careful", every = "3", news = ""] = process.argv.slice(2);
const w = newWorld({ seed: Number(seed), hard: 1, chipped: false }), rand = makeRng(Number(seed)).next, seen = new Set<unknown>();
let last = -1;
play(w, Number(days), style as Style, rand, (x) => {
  const d = dayOf(x.t);
  if (news) for (const n of x.news) if (!seen.has(n)) {
    seen.add(n);
    console.log(`      ${dateOf(dayOf(n.at)).says} ${partOf(n.at)}: [${n.kind}] ${n.says}`);
  }
  if (d !== last && d % Number(every) === 0) {
    last = d;
    const s = x.home.stores, u = needs(x), m = makes(x), h = x.home;
    console.log(
      `day ${String(d).padStart(3)} ${ours(x).length}+${h.settlers}/${bedsOf(x)}b  food ${s.food.toFixed(0)} (-${u.food.toFixed(0)}+${m.food.toFixed(1)}) water ${s.water.toFixed(0)} (-${u.water.toFixed(0)}+${m.water.toFixed(1)}) med ${s.medicine.toFixed(0)} tim ${s.timber.toFixed(0)} parts ${s.parts.toFixed(0)} chg ${s.charge.toFixed(0)} rnds ${s.rounds.toFixed(0)} | spirits ${h.spirits.toFixed(0)} | wall ${POSTS.map((p) => `${p[0]}${h.wall[p].health.toFixed(0)}/${h.wall[p].tier}`).join(" ")} | yard t${h.yard.tanks} b${h.yard.beds} p${h.yard.panels} l${h.yard.lamps} w${h.yard.towers} x${h.yard.traps} | out ${x.parties.length} | ${ours(x).map((p) => `${p.name.slice(0, 3)}${p.out ? "*" : ""}${p.hurt > 20 ? "h" + p.hurt.toFixed(0) : ""}${p.sick > 20 ? "s" + p.sick.toFixed(0) : ""}${p.tired > 60 ? "t" + p.tired.toFixed(0) : ""}${p.strain > 60 ? "!" : ""}${p.bite && !p.bite.gone ? "B" : ""}`).join(" ")} | crowd ${x.dead.near.toFixed(0)}/${Math.round(x.dead.town)} | buried ${h.tally.buried} heads ${heads(x)}`,
    );
  }
});
