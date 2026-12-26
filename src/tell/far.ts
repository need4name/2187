// What's been heard on the radio from further off: everybody who's been on, the last thing they said, and how long ago.
import { dateOf, dayOf } from "../world/calendar";
import { HARU, VOICE } from "../world/far";
import type { World } from "../world/types";
import { cap, inWords, plural } from "../world/words";
import { head, words, type Block, type Sheet } from "./blocks";

const ago = (days: number) => (days < 1 ? "Last night." : days < 2 ? "The night before last." : `${cap(inWords(Math.floor(days) + 1))} nights ago.`);
export function farPage(w: World): Sheet {
  const l = Object.entries(w.far ?? {}).sort((a, b) => Number(!!a[1].stopped) - Number(!!b[1].stopped) || b[1].t - a[1].t), blocks: Block[] = [];
  for (const [id, f] of l) {
    const v = VOICE[id], name = v ? cap(v.called) : HARU;
    blocks.push(head(name), words(f.says));
    blocks.push(words(f.stopped ? `Nothing since, and that was ${dateOf(dayOf(f.stopped)).says}.` : ago((w.t - f.t) / 24), { soft: true }));
  }
  if (!l.length) blocks.push(words("There's a lot of hiss. Now and then it sounds as if somebody's about to say something."));
  const on = l.filter(([id, f]) => !f.stopped && !(id === "haru" && w.flags.haru === 5) && w.t - f.t < 24 * 60).length;
  return { id: "far", title: "On the radio", under: !w.radio ? "It isn't working." : !l.length ? "Clear nights are best." : on ? `${cap(inWords(on))} ${plural(on, "voice")}, on a clear night.` : "It's all gone quiet.", blocks };
}
