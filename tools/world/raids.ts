// Over other camps' walls, a few hundred times, to see how it goes: npx vite-node tools/world/raids.ts [each] [careful|careless] [hour] [again]
// every one of them on a different floor; `again`: they were robbed a week ago, and haven't forgotten
import { Own, playOut, type Manner } from "../../src/inside/bot";
import { overTheWall, raided } from "../../src/inside/raid";
import { comeOut } from "../../src/inside/rules";
import { makeRng } from "../../src/lineage/rng";
import { play } from "../../src/game/player";
import { athome, canGo } from "../../src/world/people";
import { weigh } from "../../src/world/home";
import { newWorld } from "../../src/world/start";
import { send } from "../../src/world/trips";
import { sneakOdds } from "../../src/world/camps";

const each = Number(process.argv[2] ?? 20), manner = (process.argv[3] ?? "careful") as Manner, hour = Number(process.argv[4] ?? 1), again = process.argv[5] === "again";
const base = newWorld({ seed: 21, hard: 1, chipped: true }), r = makeRng(21);
play(base, 40, "careful", () => r.next());
base.calls = [];
base.siege = null;
base.table = null;
console.log("camp".padEnd(10), "n   seen  odds  weight keys  hurt  lost  guards down  turns");
for (const id of Object.keys(base.camps)) {
  const sum = { n: 0, seen: 0, weight: 0, keys: 0, hurt: 0, lost: 0, down: 0, turns: 0, odds: 0 };
  for (let k = 0; k < each; k++) {
    const w = structuredClone(base);
    w.dice = (w.dice ?? 1) * 31 + k * 7919;
    w.t = 41 * 24 + hour;
    w.seed = base.seed + k;
    if (again) w.camps[id].last.raided = w.t - 24 * 7;
    w.parties = [];
    const g = send(w, { to: { kind: "camp", id, at: [0, 0] }, people: athome(w).filter((q) => canGo(w, q)).slice(0, 4).map((q) => q.id), why: "raid", how: "quietly", trouble: "call" } as never);
    if (!g) continue;
    g.state = "there";
    sum.odds += sneakOdds(w, g);
    const i = overTheWall(w, g);
    sum.turns += playOut(w, new Own(manner, makeRng(k)));
    const spotted = i.spotted.slice(), down = i.others.filter((o) => o.down).length, { search } = comeOut(w);
    raided(w, g, search, spotted, down);
    sum.n++;
    sum.seen += spotted.length ? 1 : 0;
    sum.weight += weigh(search.got);
    sum.keys += search.keys.length;
    sum.hurt += search.fight?.hurt.length ?? 0;
    sum.lost += search.fight?.lost.length ?? 0;
    sum.down += down;
  }
  const a = (v: number, d = 2) => (v / Math.max(1, sum.n)).toFixed(d).padStart(5);
  console.log(id.padEnd(10), String(sum.n).padEnd(3), a(sum.seen), a(sum.odds), a(sum.weight, 1), a(sum.keys), a(sum.hurt), a(sum.lost), a(sum.down), "     ", a(sum.turns, 0));
}
