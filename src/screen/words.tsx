// Words, with some of them tied: "[Food|open:stores] for 4 days". A tied word is underlined with string, knotted at
// both ends, and can be touched. *Stars* mean trouble, **two** mean bold.
import { Fragment, type ReactNode } from "react";

/** Straight marks are easier to write; curly ones are what's printed. */
export const curly = (s: string) => s.replace(/(^|[\s([“])'(?=\w)/g, "$1‘").replace(/'/g, "’").replace(/(^|[\s([])"/g, "$1“").replace(/"/g, "”");

type Part = { is: "plain"; text: string } | { is: "tie"; text: string; act: string } | { is: "bad" | "bold"; parts: Part[] };
export function partsOf(words: string): Part[] {
  const out: Part[] = [];
  let rest = words;
  while (rest) {
    const m = /\[([^\]|]*)\|([^\]]*)\]|\*\*([^*]+)\*\*|\*([^*]+)\*/.exec(rest);
    if (!m) {
      out.push({ is: "plain", text: rest });
      break;
    }
    if (m.index) out.push({ is: "plain", text: rest.slice(0, m.index) });
    if (m[1] !== undefined) out.push({ is: "tie", text: m[1], act: m[2] });
    else if (m[3] !== undefined) out.push({ is: "bold", parts: partsOf(m[3]) });
    else out.push({ is: "bad", parts: partsOf(m[4]) });
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}
const draw = (parts: Part[], act?: (a: string) => void): ReactNode =>
  parts.map((p, i) =>
    p.is === "plain" ? <Fragment key={i}>{p.text}</Fragment>
    : p.is === "tie" ? (act && p.act ? <span role="button" tabIndex={0} key={i} className={parts[i - 1]?.is === "tie" || (parts[i - 2]?.is === "tie" && !(parts[i - 1] as { text: string }).text.trim()) ? "tied next" : "tied"} data-act={p.act} onClick={(e) => (e.stopPropagation(), act(p.act))} onKeyDown={(e) => e.key === "Enter" && act(p.act)}><span>{p.text}</span></span> : <b key={i}>{p.text}</b>)
    : p.is === "bad" ? <em key={i}>{draw(p.parts, act)}</em>
    : <b key={i}>{draw(p.parts, act)}</b>);
export const Words = ({ words, act }: { words: string; act?: (a: string) => void }) => <>{draw(partsOf(curly(words)), act)}</>;
/** The same words without anything to touch, sentence by sentence: whole ones drop off the end when they don't fit. */
export function sentences(words: string): string[] {
  const out: string[] = [];
  let at = 0, deep = 0;
  for (let i = 0; i < words.length; i++) {
    if (words[i] === "[") deep++;
    else if (words[i] === "]") deep--;
    else if (!deep && (words[i] === "." || words[i] === "?") && (words[i + 1] === undefined || words[i + 1] === " " || (words[i + 1] === "*" && (words[i + 2] === " " || words[i + 2] === undefined)))) {
      const end = words[i + 1] === "*" ? i + 2 : i + 1;
      out.push(words.slice(at, end).trim());
      at = end;
    }
  }
  if (words.slice(at).trim()) out.push(words.slice(at).trim());
  return out;
}
