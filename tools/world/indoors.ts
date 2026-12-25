// A few thousand buildings gone through by the automatic player, next to what happens when they're just sent in: how much
// they bring out, what it costs them, and how long it takes. `npx vite-node tools/world/indoors.ts [visits] [careful|careless|monkey]`
import { makeRng } from "../../src/lineage/rng";
import { Own, playOut, type Manner } from "../../src/inside/bot";
import { comeOut, goInside } from "../../src/inside/rules";
import { KINDS, N, PLACE, PLACES } from "../../src/world/content";
import { sum } from "../../src/world/dice";
import { ours } from "../../src/world/people";
import { searchPlace } from "../../src/world/places";
import { newWorld } from "../../src/world/start";
import { send } from "../../src/world/trips";
import { GOODS, type Good, type World } from "../../src/world/types";

const visits = Number(process.argv[2] ?? 300), only = process.argv[3] as Manner | undefined, floor = process.argv[4];
const row = () => ({ n: 0, weight: 0, singles: 0, hurt: 0, bitten: 0, lost: 0, killed: 0, turns: 0, woke: 0, noise: 0, hours: 0, ghost: 0, clean: 0, messy: 0, botched: 0, stuck: 0, wiped: 0 });
type Row = ReturnType<typeof row>;
const show = (name: string, r: Row) => {
  const a = (v: number, d = 2) => (v / Math.max(1, r.n)).toFixed(d).padStart(6);
  console.log(name.padEnd(22), String(r.n).padStart(5), a(r.weight, 1), a(r.singles), a(r.hurt), a(r.bitten, 3), a(r.lost, 3), a(r.killed), a(r.woke), a(r.turns, 0), a(r.hours, 1), `${a(r.ghost)}${a(r.clean)}${a(r.messy)}${a(r.botched)}`, a(r.stuck, 3), a(r.wiped, 3));
};
console.log("".padEnd(22), "    n weight single   hurt bitten   lost killed   woke  turns  hours  ghost clean messy botch  stuck  wiped");
const heavy = (s: Partial<Record<Good, number>>) => sum(GOODS.map((g) => (s[g] ?? 0) * N.heavy[g]));
const places = PLACES.filter((p) => !floor || KINDS[p.kind].floor === floor);
function set(k: number): { w: World; id: string } {
  const w = newWorld({ seed: 1000 + k, hard: 1, chipped: false }), r = makeRng(k * 77 + 5), id = places[k % places.length].id;
  w.t = 24 * r.int(3, 60) + (k % 3 === 2 ? 23 : r.pick([9, 12, 15]));
  const who = ours(w).filter((p) => p.id !== "nell" && p.id !== "bea").sort((a, b) => b.skills.fighting + b.skills.scouting - a.skills.fighting - a.skills.scouting).slice(0, r.int(2, 4)).map((p) => p.id), k2 = KINDS[PLACE[id].kind];
  send(w, { to: { kind: "place", id, at: PLACE[id].stand }, people: who, why: r.pick(k2.gives), how: "quietly", trouble: "call", load: {}, table: null } as never);
  return { w, id };
}
for (const manner of ["sent", ...(only ? [only] : (["careful", "careless", "monkey"] as const))] as const) {
  const all = row(), day = row(), night = row(), by = new Map<string, Row>();
  const t0 = performance.now();
  for (let k = 0; k < visits; k++) {
    const { w, id } = set(k), g = w.parties[0];
    if (!g) continue;
    const dark = k % 3 === 2, f = KINDS[PLACE[id].kind].floor, rows = [all, dark ? night : day, by.get(f) ?? by.set(f, row()).get(f)!];
    if (manner === "sent") {
      const s = searchPlace(w, id, g.people.map((p) => w.people[p]), g.why, "quietly");
      for (const r of rows) {
        r.n++;
        r.weight += heavy(s.got);
        r.singles += s.keys.length + s.implants.length + s.papers.length;
        r.hurt += s.fight?.hurt.length ?? 0;
        r.bitten += s.fight?.bitten.length ?? 0;
        r.lost += s.fight?.lost.length ?? 0;
        r.killed += s.fight?.killed ?? 0;
        r.woke += s.woke;
        r.hours += s.hours;
        r.stuck += Number(s.shut);
      }
      continue;
    }
    goInside(w, g);
    const i = w.inside!, turns = playOut(w, new Own(manner, makeRng(k))), stuck = !i.over, people = g.people.length, out = comeOut(w), s = out.search;
    for (const r of rows) {
      r.n++;
      r.weight += heavy(s.got);
      r.singles += s.keys.length + s.implants.length + s.papers.length;
      r.hurt += i.hurt.length;
      r.bitten += i.bitten.length;
      r.lost += i.lost.length;
      r.killed += i.killed;
      r.woke += i.woke;
      r.turns += turns;
      r.hours += s.hours;
      r[out.grade]++;
      r.stuck += Number(stuck);
      r.wiped += Number(i.lost.length === people);
    }
  }
  show(`${manner}`, all);
  show("  by day", day);
  show("  by night", night);
  for (const [f, r] of [...by].sort()) show(`    ${f}`, r);
  console.log(`  ${((performance.now() - t0) / visits).toFixed(1)} ms a visit`);
}
