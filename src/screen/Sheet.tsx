// A page: everything there is to see to, one page at a time, standing over the map on a phone and beside it on an iPad
// on its side. What's on it is a list of blocks (src/tell/blocks.ts); this draws each kind there is.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Art } from "../art/pixels";
import { col } from "../map/palette";
import { knot } from "../street/thread";
import type { Block, Choice, Pile, Sheet as SheetIs } from "../tell/blocks";
import { PixelArt } from "../ui/PixelArt";
import { Bust, Faces, FaceTile, Head, Icon, Press, useStage } from "./parts";
import { KNOT, STRING } from "./theme";
import { Words } from "./words";

const DEAD: [number, number, number] = [col("ink:1"), col("dust:1"), col("dust:2")];
/** So many knots along a string, the ones that count in gold. */
function Knots({ n, of, bad = false }: { n: number; of: number; bad?: boolean }) {
  const { theme } = useStage(), gap = of > 8 ? 8 : 10, art = useMemo(() => {
    const a = new Art(of * gap + 2, 7), red: [number, number, number] = [col("red:0"), col("red:2"), col("red:3")];
    a.rect(0, 3, a.w, 1, theme.line);
    a.rect(0, 3, Math.max(0, Math.min(a.w, (n - 0.5) * gap + 1)), 1, bad ? col("red:1") : STRING.gold);
    for (let i = 0; i < of; i++) knot((x, y, c) => a.dot(x, y, c), 4 + i * gap, 3, i < Math.round(n) ? (bad ? red : KNOT) : theme.name === "day" ? [col("sand:1"), col("sand:2"), col("sand:3")] : DEAD);
    return a;
  }, [n, of, bad, theme, gap]);
  return <PixelArt art={art} />;
}
function Choices({ items }: { items: Choice[] }) {
  const { theme } = useStage();
  const long = items.some((c) => c.word.length + (c.says?.length ?? 0) > 62 || c.word.length > 30);
  return (
    <div className={`choices ${long || items.length === 1 ? "one" : ""}`}>
      {items.map((c, i) => (
        <Press key={`${c.act}/${i}`} look={c.off ? "off" : c.best ? "gold" : "plain"} act={c.act} off={c.off} label={c.says ? `${c.word}: ${c.says}` : c.word} className="choice">
          <span className="choice-icon">{c.icon && <Icon name={c.icon} ink={c.off ? theme.offInk : c.best ? col("ink:2") : undefined} />}</span>
          <span className="choice-words">
            <b><Words words={c.word} /></b>
            {c.says && <span className={c.bad ? "says bad" : "says"}><Words words={c.says} /></span>}
          </span>
        </Press>
      ))}
    </div>
  );
}
const Token = ({ pile, onTable = false }: { pile: Pile; onTable?: boolean }) => (
  <Press look={pile.off ? "off" : onTable ? "gold" : "plain"} act={pile.act} off={pile.off} label={`${pile.n} ${pile.name}`} className="token">
    <Icon name={pile.good} ink={onTable ? col("ink:2") : undefined} />
    <b>{pile.good === "key" || pile.good === "talk" ? "" : pile.n}</b>
    <span className="says">{pile.name}</span>
  </Press>
);
/** The table between two camps, hung on a string that dips towards whoever's getting the better of it. */
function Balance({ theirs, ours, tilt }: { theirs: Pile[]; ours: Pile[]; tilt: number }) {
  const { theme } = useStage(), dip = Math.round(Math.max(-1, Math.min(1, tilt)) * 7);
  const beam = useMemo(() => {
    const w = 204, a = new Art(w, 22), mid = w >> 1;
    for (let x = 8; x < w - 8; x++) {
      const y = 11 + Math.round(((x - mid) / (mid - 8)) * dip);
      a.dot(x, y, STRING.gold);
      a.dot(x, y + 1, STRING.under);
    }
    for (const x of [8, mid, w - 9]) knot((X, Y, c) => a.dot(X, Y, c), x, 11 + Math.round(((x - mid) / (mid - 8)) * dip), KNOT);
    a.rect(mid, 0, 1, 9, theme.edgeLine);
    return a;
  }, [dip, theme]);
  const side = (piles: Pile[], who: string) => (
    <div className="pan">
      <span className="soft">{who}</span>
      {piles.length ? <div className="tokens">{piles.map((p, i) => <Token key={i} pile={p} onTable />)}</div> : <p className="soft">Nothing yet.</p>}
    </div>
  );
  return (
    <div className="balance">
      <PixelArt art={beam} />
      <div className="pans">{side(theirs, "Theirs")}{side(ours, "Ours")}</div>
    </div>
  );
}

function BlockOf({ b }: { b: Block }) {
  const { act } = useStage();
  switch (b.is) {
    case "words":
      return <p className={`${b.soft ? "soft" : ""} ${b.bad ? "bad" : ""} ${b.big ? "large" : ""}`}><Words words={b.words} act={act} /></p>;
    case "head":
      return <h3><Words words={b.words} act={act} /></h3>;
    case "news":
      return <div className="news">{b.who ? <Head who={b.who} /> : <i className="bullet" />}<p className={b.bad ? "bad" : ""}><Words words={b.words} act={act} /></p></div>;
    case "faces":
      return <div className="faces"><Faces faces={b.faces} at="home" /></div>;
    case "portrait":
      return <div className="portrait"><div className="portrait-face"><Bust who={b.who} /></div><div><p><Words words={b.words} act={act} /></p>{b.soft && <p className="soft"><Words words={b.soft} act={act} /></p>}</div></div>;
    case "knots":
      return <div className="knots">{b.rows.map((r, i) => <div key={i}><span className="knot-word">{r.word}</span><Knots n={r.n} of={r.of} bad={r.n / r.of < 0.25} />{r.says && <span className="soft says">{r.says}</span>}</div>)}</div>;
    case "goods":
      return (
        <div className="goods">
          {b.rows.map((r, i) => {
            const inside = (
              <>
                <span className="good-icon"><Icon name={r.good} /></span>
                <span className="good-words"><b><Words words={r.name} /></b>{r.says && <span className={r.bad ? "says bad" : "says"}><Words words={r.says} /></span>}</span>
                <span className="much">{r.much}</span>
              </>
            );
            return r.act ? <button type="button" key={i} className="good" data-act={r.act} onClick={() => act(r.act!)}>{inside}</button> : <div key={i} className="good">{inside}</div>;
          })}
        </div>
      );
    case "choices":
      return <Choices items={b.items} />;
    case "reasons":
      return <div className="reasons">{b.rows.map((r, i) => <div key={i}><Knots n={Math.max(1, Math.min(3, Math.ceil(Math.abs(r.worth) / 8)))} of={3} bad={r.worth < 0} /><p><Words words={r.why} act={act} /></p></div>)}</div>;
    case "string":
      return <div className="string-across" />;
    case "balance":
      return <Balance {...b} />;
    case "piles":
      return <div className="tokens">{b.piles.map((p, i) => <Token key={i} pile={p} />)}</div>;
    case "cards":
      return (
        <div className="cards">
          {b.cards.map((c) => (
            <Press key={c.id} look={c.on ? "gold" : "plain"} act={c.act} label={c.name} className="found">
              <b><Words words={c.name} /></b>
              <span className="says"><Words words={c.says} /></span>
            </Press>
          ))}
        </div>
      );
  }
}

export function Sheet({ sheet, said, big = false }: { sheet: SheetIs; said: string; big?: boolean }) {
  const { act } = useStage(), body = useRef<HTMLDivElement>(null), [more, setMore] = useState(false);
  const look = () => {
    const el = body.current;
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 14);
  };
  // a new page starts at its top; the same page keeps its place while it changes
  useLayoutEffect(() => void (body.current && (body.current.scrollTop = 0)), [sheet.id]);
  useEffect(() => {
    look();
    const watch = new ResizeObserver(look);
    if (body.current) for (const el of [body.current, ...body.current.children]) watch.observe(el);
    return () => watch.disconnect();
  }, [sheet]);
  return (
    <section className={`sheet block card ${big ? "big-title" : ""}`} aria-label={sheet.title} data-sheet={sheet.id}>
      <div className="sheet-body" ref={body} onScroll={look}>
        <header>
          <h2><Words words={sheet.title} /></h2>
          {sheet.under && <p className="soft"><Words words={sheet.under} act={act} /></p>}
        </header>
        {said && <p className="said"><Words words={said} act={act} /></p>}
        {sheet.blocks.map((b, i) => <BlockOf key={i} b={b} />)}
      </div>
      {more && <div className="more" aria-hidden="true" />}
    </section>
  );
}
export { FaceTile };
