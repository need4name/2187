// The first page: carry on, or begin. Beginning is one sentence, like everything else: who leads, what they've got in
// their head, how bad it is, and when it starts.
import town from "../content/world/marlbrook.start.json";
import { CREW, FIRST, FIRST_EIGHT } from "../world/content";
import { cap, inWords } from "../world/words";
import { tie, words, type Block, type Sheet } from "./blocks";
import { soundSays, type Kept } from "./pages";

export interface Setup {
  leader: string;
  chipped: boolean;
  hard: 0 | 1 | 2;
  page: "title" | "new" | "where" | "ahead" | "saves";
}
export const newSetup = (): Setup => ({ leader: "mara", chipped: true, hard: 1, page: "title" });
/** Old enough to have it land on them. */
export const LEADERS = FIRST_EIGHT.filter((id) => FIRST[id].age >= 18);
const HARD = ["bad", "as bad as you'd think", "worse than that"];
/** Places to come in part way through, for anybody who'd rather see what it turns into. */
export const AHEAD: { id: string; days: number; name: string; says: string }[] = [
  { id: "month", days: 32, name: "A month in", says: "A few more mouths, and the first of the others at the gate." },
  { id: "winter", days: 235, name: "The first winter", says: "Short days, glass over the beds, and the cold keeping them moving." },
  { id: "year", days: 400, name: "A year and a bit", says: "Old arrangements, old arguments, and a wall somebody else might want." },
  { id: "late", days: 640, name: "Late on", says: "Further than anybody thought. Something's changed, and nobody can say what." },
];

/** What the first page says to anybody playing in a phone's browser, which throws a game away if it's left a week. */
export const onHomeScreen = (s: Sheet): Sheet => ({ ...s, blocks: [...s.blocks, words("Your browser may forget your games if you're gone a week. Share, then Add to Home Screen, and it won't. It'll play with no signal, too.", { soft: true })] });

export function setupAct(s: Setup, a: string): boolean {
  const [what, x] = a.split(":");
  if (what === "lead" && LEADERS.includes(x)) s.leader = x;
  else if (what === "lead") s.leader = LEADERS[(LEADERS.indexOf(s.leader) + 1) % LEADERS.length];
  else if (what === "head") s.chipped = !s.chipped;
  else if (what === "hard") s.hard = ((s.hard + 1) % 3) as 0 | 1 | 2;
  else if (what === "page") s.page = x as Setup["page"];
  else return false;
  return true;
}

export function startPage(s: Setup, kept: Kept): Sheet {
  const who = CREW[s.leader], back = { icon: "back", word: "Back", act: "begin:page:title" };
  if (s.page === "new") {
    const blocks: Block[] = [
      { is: "portrait", who: s.leader, words: `The town's ${tie(town.name, "begin:page:where")}. ${tie(who.name, "begin:lead")} leads, ${s.chipped ? `${tie("with a chip", "begin:head")} like nearly everybody had` : `and ${tie("never had a chip", "begin:head")}`}. Out there it's ${tie(HARD[s.hard], "begin:hard")}.`, soft: s.chipped ? "Quicker with their hands, and better with other people's wiring." : "Slower with machines. Nothing in their head but them." },
      { is: "faces", faces: LEADERS.map((id) => ({ who: id, name: CREW[id].name, says: `${FIRST[id].age}`, act: `begin:lead:${id}`, on: id === s.leader })) },
      { is: "choices", items: [{ icon: "sun", word: "The day it happened", says: "a short walk home, first", act: "begin:first", best: !kept.auto }, { icon: "home", word: "Months later", says: "a wall, a church, and eight of you", act: "begin:later", best: !!kept.auto }, back] },
    ];
    return { id: "start:new", title: "Begin", blocks };
  }
  if (s.page === "where")
    return {
      id: "start:where", title: town.name, under: `${town.where}.`,
      blocks: [
        words(`${town.says} It's **${inWords(town.hard)} out of ten**, as places go.`),
        { is: "goods", rows: town.stands_out.map((x) => ({ good: x.icon, name: x.name, says: x.says, much: x.helps ? "helps" : "hurts" })) },
        words("There'll be other towns. This was the first.", { soft: true }),
        { is: "choices", items: [{ ...back, act: "begin:page:new" }] },
      ],
    };
  if (s.page === "ahead")
    return {
      id: "start:ahead", title: "Further on", under: `Somebody sensible plays it up to then, and hands it to you. ${CREW[s.leader].name} may not have lasted.`,
      blocks: [{ is: "cards", cards: AHEAD.map((a) => ({ id: a.id, name: a.name, says: a.says, act: `begin:ahead:${a.id}` })) }, { is: "choices", items: [back] }],
    };
  if (s.page === "saves")
    return {
      id: "start:saves", title: "Kept", under: "Three of your own, and any file you've put away.",
      blocks: [{ is: "goods", rows: kept.slots.map((k, i) => ({ good: k ? "papers" : "wait", name: k ? k.says : "Nothing here", much: "", says: k?.at ?? "", ...(k ? { act: `load:${i}` } : {}) })) }, { is: "choices", items: [{ icon: "door", word: "From a file", says: "one you put away", act: "import" }, back] }],
    };
  const some = kept.slots.filter(Boolean).length;
  return {
    id: "start", title: "2187",
    blocks: [
      words(kept.auto ? kept.auto.says : "Everybody knows where they were.", { soft: true }),
      {
        is: "choices", items: [
          ...(kept.auto ? [{ icon: "home", word: "Carry on", says: kept.auto.at, act: "load:auto", best: true }] : []),
          { icon: "sun", word: "Begin", says: kept.auto ? "from the start" : "", act: "begin:page:new", best: !kept.auto },
          { icon: "step", word: "Further on", says: "a month, a winter, a year", act: "begin:page:ahead" },
          { icon: "papers", word: "Kept games", says: some ? `${cap(inWords(some))} of your own` : "or from a file", act: "begin:page:saves" },
        ],
      },
      soundSays(kept),
    ],
  };
}
