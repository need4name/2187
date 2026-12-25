// What's on the table: the things people have carried home that don't add up. Pick one up, tie it to another. Nobody
// says what it means; if two of them belong together, whoever's best at that sort of thing says what they think.
import { FOUND, PAIRS, thinker } from "../world/story";
import type { World } from "../world/types";
import { inWords, plural } from "../world/words";
import { head, words, type Block, type Sheet } from "./blocks";

export function foundPage(w: World, tying: string | null): Sheet {
  const who = thinker(w), blocks: Block[] = [];
  if (!w.found.length) return { id: "found", title: "On the table", under: "Nothing, yet.", blocks: [words("There's a clean table in the vestry. Sooner or later somebody's going to bring something home that they can't explain.")] };
  blocks.push(words(tying ? `**${FOUND[tying].called}** What does it go with?` : "Touch one, and then another, to tie them together."));
  blocks.push({ is: "cards", cards: w.found.map((id) => ({ id, name: FOUND[id].called, says: FOUND[id].says, act: `tie:${id}`, on: id === tying })) });
  const made = PAIRS.filter((p) => w.tied.includes(`${p.a}|${p.b}`));
  if (made.length) blocks.push(head("Tied up"), ...made.slice().reverse().map((p) => words(p.says)));
  return { id: "found", title: "On the table", under: `${inWords(w.found.length).replace(/^./, (c) => c.toUpperCase())} ${plural(w.found.length, "thing")}.${who ? ` ${who.name} keeps moving them about.` : ""}`, blocks };
}
