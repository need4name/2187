// The pieces of the interface (bible 14.2): the tray with the day line, the group's faces tied on their string and the
// two buttons; a note from whoever's speaking; and the tags that hang on the string when there's a choice. Shapes and
// icons are drawn in art pixels; the words are laid over them in the game's own type.
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Art, type Pixels } from "../art/pixels";
import { col } from "../map/palette";
import { knot } from "../street/thread";
import { dayLine, DAWN } from "./dayline";
import { faceTile } from "./faces";
import { NOTE_H, tagTop, type Box, type Layout } from "./layout";
import { css, DAY, GOLDEN, icon, PLAIN, QUIET, STRING, sun, type Icon } from "./look";
import { PixelArt } from "./PixelArt";

export type Faces = Record<string, Pixels>;
const KNOT: [number, number, number] = [col("gold:0"), col("gold:3"), col("gold:4")];
const at = (l: Layout, b: { x: number; y: number; w?: number; h?: number }): CSSProperties => ({ left: b.x * l.u, top: b.y * l.u, width: b.w && b.w * l.u, height: b.h && b.h * l.u });

/** Something to press. Its picture is a pixel bigger than it all round, for the outline, and two deeper, for the lip. */
function Press({ layout, box, art, label, onPress, children, className }: { layout: Layout; box: Box; art: Pixels; label: string; onPress: () => void; children?: ReactNode; className?: string }) {
  return (
    <button type="button" className={className ? `press ${className}` : "press"} style={at(layout, box)} onClick={onPress} aria-label={label}>
      <span className="press-art" style={{ left: -layout.u, top: -layout.u }}>
        <PixelArt art={art} />
      </span>
      {children}
    </button>
  );
}

function blockArt(w: number, h: number, look: typeof PLAIN, on: (a: Art) => void): Art {
  const a = new Art(w + 2, h + 4);
  a.block(1, 1, w, h, look);
  on(a);
  return a;
}

export interface Member {
  who: string;
  name: string;
  job: string;
}

/** Along the bottom, or down the side and along the bottom: the day, the group, and what they can do. */
export function Tray({ layout: l, clock, group, faces, running, credit, onFace, onHome, onWait }: {
  layout: Layout; clock: number; group: Member[]; faces: Faces; running: boolean; credit: string; onFace: () => void; onHome: () => void; onWait: () => void;
}) {
  const side = l.kind === "side", top = l.day.y - 1;
  const minute = Math.round(((clock - DAWN) / 24) * l.day.w); // the sun moves a pixel at a time
  const day = useMemo(() => {
    const a = new Art(l.w, l.h - top);
    a.rect(0, 0, a.w, 1, DAY.edge);
    dayLine(a, 0, 1, l.day.w, l.day.h, DAWN + (minute / l.day.w) * 24);
    DAY.strata.forEach((c, k) => a.rect(0, 1 + l.day.h + k, a.w, 1, c));
    a.rect(0, 4 + l.day.h, a.w, a.h, DAY.face);
    if (!side) {
      // the string that ties them together, seen between their faces
      const y = l.faces[0].y - top + 17, last = l.faces[group.length - 1];
      a.rect(l.faces[0].x + 31, y, last.x - l.faces[0].x - 30, 1, col("gold:2"));
      a.rect(l.faces[0].x + 31, y + 1, last.x - l.faces[0].x - 30, 1, STRING.under);
      group.forEach((m, i) => faceTile(a, l.faces[i].x, l.faces[i].y - top, faces[m.who]));
    }
    return a;
  }, [l, top, minute, side, faces, group]);
  const panel = useMemo(() => {
    if (!side) return null;
    const w = l.panel, a = new Art(w, top);
    a.rect(0, 0, w - 4, top, DAY.face);
    DAY.strata.forEach((c, k) => a.rect(w - 2 - k, 0, 1, top, c));
    a.rect(w - 1, 0, 1, top, DAY.edge);
    // the string runs down past each of them
    const x = l.faces[0].x - 9, end = l.faces[group.length - 1].y + 17;
    a.rect(x, l.faces[0].y + 17, 1, end - l.faces[0].y - 17, STRING.gold);
    a.rect(x + 1, l.faces[0].y + 17, 1, end - l.faces[0].y - 17, STRING.under);
    group.forEach((m, i) => {
      const f = l.faces[i];
      a.rect(x, f.y + 17, 9, 1, STRING.gold);
      a.rect(x, f.y + 18, 9, 1, STRING.under);
      faceTile(a, f.x, f.y, faces[m.who]);
      knot((X, Y, c) => a.dot(X, Y, c), x, f.y + 17, KNOT);
    });
    return a;
  }, [l, top, side, faces, group]);
  const home = useMemo(() => blockArt(l.home.w, l.home.h, QUIET, (a) => icon(a, "church", side ? 17 : 1 + l.home.w / 2, 1 + l.home.h / 2, DAY.ink)), [l, side]);
  const big = useMemo(
    () => blockArt(l.big.w, l.big.h, GOLDEN, (a) => {
      const x = side ? 19 : 1 + l.big.w / 2, y = 1 + l.big.h / 2;
      if (running) icon(a, "stop", x, y, DAY.ink);
      else sun(a, x, y, side ? 5 : 6, DAY.ink);
    }),
    [l, side, running],
  );
  const word = running ? "Stop" : "Wait";
  return (
    <>
      <div className="panel" style={at(l, { x: 0, y: top, w: l.w, h: l.h - top })}>
        <PixelArt art={day} />
      </div>
      {panel && (
        <div className="panel" style={at(l, { x: 0, y: 0, w: panel.w, h: panel.h })}>
          <PixelArt art={panel} />
        </div>
      )}
      {group.map((m, i) => (
        <button type="button" key={m.who} className="face" style={at(l, { ...l.faces[i], h: 53 })} onClick={onFace} aria-label={`${m.name} ${m.job}. Look at them`}>
          <span className="face-words" style={{ top: 37 * l.u }}>
            <b>{m.name}</b>
            <span>{m.job}</span>
          </span>
        </button>
      ))}
      <Press layout={l} box={l.home} art={home} label="Go home" onPress={onHome} className={side ? "wide" : ""}>
        <span className="press-word" style={side ? { left: 30 * l.u } : { top: 37 * l.u }}>Go home</span>
      </Press>
      <Press layout={l} box={l.big} art={big} label={word} onPress={onWait} className={side ? "wide" : ""}>
        <span className="press-word" style={side ? { left: 35 * l.u } : { top: 37 * l.u }}>{word}</span>
      </Press>
      <div className="map-credit" style={at(l, l.credit)}>{credit}</div>
    </>
  );
}

/** Someone says something. `high` = there are tags hanging below it. */
export function Note({ layout: l, high, name, face, words }: { layout: Layout; high: boolean; name: string; face: Pixels | undefined; words: string }) {
  const text = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(NOTE_H);
  // as tall as the words need, and again if they change shape when the lettering loads
  useLayoutEffect(() => {
    const el = text.current!, fit = () => setH(Math.max(NOTE_H, Math.ceil(el.offsetHeight / l.u - 0.01))), watch = new ResizeObserver(fit);
    fit();
    watch.observe(el);
    return () => watch.disconnect();
  }, [l, words]);
  const w = l.note.w;
  const art = useMemo(
    () => blockArt(w, h, PLAIN, (a) => faceTile(a, 5, 3, face)),
    [w, h, face],
  );
  return (
    <div className="note" role="status" style={at(l, { x: l.note.x, y: (high ? l.note.foot : l.note.low) - h, w, h })}>
      <span className="press-art" style={{ left: -l.u, top: -l.u }}>
        <PixelArt art={art} />
      </span>
      <div ref={text} className="note-words" style={{ paddingLeft: 42 * l.u, paddingRight: 4 * l.u, paddingTop: 4.5 * l.u }}>
        <b>{name}</b>
        <p>{words}</p>
      </div>
    </div>
  );
}

export interface Choice {
  id: string;
  icon?: Icon;
  word: string;
  /** what will come of it */
  says?: string;
  bad?: boolean;
  /** what they'd pick themselves */
  best?: boolean;
}

/** Choices, hung on the string. */
export function Tags({ layout: l, items, onPick }: { layout: Layout; items: Choice[]; onPick: (id: string) => void }) {
  const t = l.tags, iconic = items.some((i) => i.icon), w = iconic ? t.w : 74, h = iconic ? t.h : 24;
  const all = items.length * w + (items.length - 1) * t.gap, x0 = l.kind === "side" ? t.x + Math.max(0, 230 - all) : Math.floor((l.w - all) / 2), drop = tagTop(l) - t.y, n = items.length;
  const line = useMemo(() => {
    const a = new Art(t.to - t.from, 5);
    a.rect(0, 2, a.w, 1, STRING.gold);
    a.rect(0, 3, a.w, 1, STRING.under);
    for (let i = 0; i < n; i++) knot((x, y, c) => a.dot(x, y, c), x0 - t.from + i * (w + t.gap) + w / 2, 2, KNOT);
    return a;
  }, [t, n, w, x0]);
  return (
    <div role="group" aria-label="What to do">
      <div className="panel" style={at(l, { x: t.from, y: t.y - 2 })}>
        <PixelArt art={line} />
      </div>
      {items.map((item, i) => (
        <Tag key={item.id} layout={l} box={{ x: x0 + i * (w + t.gap), y: t.y + drop, w, h }} item={item} onPick={onPick} />
      ))}
    </div>
  );
}

function Tag({ layout: l, box, item, onPick }: { layout: Layout; box: Box; item: Choice; onPick: (id: string) => void }) {
  const { w, h } = box;
  const art = useMemo(
    () => blockArt(w, h, item.best ? GOLDEN : PLAIN, (a) => {
      // the hole the string goes through
      const x = 1 + w / 2;
      for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, 1], [0, -1]]) a.dot(x + dx, 4 + dy, DAY.edge);
      if (item.icon) icon(a, item.icon, x, 14.5, DAY.ink);
    }),
    [w, h, item.icon, item.best],
  );
  return (
    <Press layout={l} box={box} art={art} label={item.says ? `${item.word}: ${item.says}` : item.word} onPress={() => onPick(item.id)} className="tag">
      <span className="tag-words" style={{ top: (item.icon ? 22 : 8) * l.u }}>
        <b>{item.word}</b>
        {item.says && <span style={{ color: css(item.bad ? col("red:1") : item.best ? col("ink:3") : DAY.soft) }}>{item.says}</span>}
      </span>
    </Press>
  );
}
