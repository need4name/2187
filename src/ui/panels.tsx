// The pieces of the interface (bible 14.2): the strip of the day; everyone at home, or the group that's out; the
// sentence that sends them; the buttons; a note from whoever's speaking; and the tags that hang on the string when
// there's a choice. Shapes and icons are drawn in art pixels; the words are laid over them in the game's own type.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { headPixels } from "../art/heads";
import { Art, type Pixels } from "../art/pixels";
import { col, darker } from "../map/palette";
import { knot } from "../street/thread";
import { dayLine, DAWN, type Due } from "./dayline";
import { AT_HOME, FACE, faceTile, OUT } from "./faces";
import { BESIDE, NOTE_H, tagTop, WORDS_AT, type Box, type Layout } from "./layout";
import { css, DAY, GOLDEN, icon, OFF, PLAIN, QUIET, STRING, sun, type Icon } from "./look";
import { PixelArt } from "./PixelArt";

export type Faces = Record<string, Pixels>;
const KNOT: [number, number, number] = [col("gold:0"), col("gold:3"), col("gold:4")];
const RED = css(col("red:1"));
const at = (l: Layout, b: { x: number; y: number; w?: number; h?: number }): CSSProperties => ({ left: b.x * l.u, top: b.y * l.u, width: b.w && b.w * l.u, height: b.h && b.h * l.u });

/** Something to press. Its picture is a pixel bigger than it all round, for the outline, and two deeper, for the lip. */
function Press({ layout, box, art, label, onPress, children, className, off }: { layout: Layout; box: Box; art: Pixels; label: string; onPress: () => void; children?: ReactNode; className?: string; off?: boolean }) {
  return (
    <button type="button" className={className ? `press ${className}` : "press"} style={at(layout, box)} onClick={onPress} aria-label={label} disabled={off}>
      <span className="press-art" style={{ left: -layout.u, top: -layout.u }}>
        <PixelArt art={art} />
      </span>
      {children}
    </button>
  );
}

function blockArt(w: number, h: number, look: Omit<typeof PLAIN, "strata">, on: (a: Art) => void): Art {
  const a = new Art(w + 2, h + 4);
  a.block(1, 1, w, h, look);
  on(a);
  return a;
}

/** How tall something has to be, in art pixels, for the words in it; and again if they change shape when the lettering loads. */
function useTall<T extends HTMLElement>(l: Layout, words: string, least: number) {
  const text = useRef<T>(null);
  const [h, setH] = useState(least);
  useLayoutEffect(() => {
    const el = text.current!, fit = () => setH(Math.max(least, Math.ceil(el.offsetHeight / l.u - 0.01))), watch = new ResizeObserver(fit);
    fit();
    watch.observe(el);
    return () => watch.disconnect();
  }, [l, words, least]);
  return [text, h] as const;
}

/** Words with some of them [in brackets]: those are tied with string, and can be touched. */
export function Tied({ words, onTouch }: { words: string; onTouch: (word: string) => void }) {
  return (
    <>
      {words.split(/\[([^\]]+)\]/).map((part, i) =>
        i % 2 === 0 ? part : (
          <button type="button" key={i} className="tied" onClick={() => onTouch(part)}>
            <span>{part}</span>
          </button>
        ))}
    </>
  );
}

/** The day along the bottom, with whoever is due home tied on it, and the ground the rest of the interface stands on. */
export function Frame({ layout: l, clock, due, credit }: { layout: Layout; clock: number; due: Due | null; credit: string }) {
  const side = l.shape === "side", top = l.day.y - 1;
  const minute = Math.round(((clock - DAWN) / 24) * l.day.w); // the sun moves a pixel at a time
  const who = due?.who, hour = due?.hour ?? 0;
  const day = useMemo(() => {
    const a = new Art(l.w, l.h - top);
    a.rect(0, 0, a.w, 1, DAY.edge);
    dayLine(a, 0, 1, l.day.w, l.day.h, DAWN + (minute / l.day.w) * 24, who ? [{ who, hour }] : []);
    DAY.strata.forEach((c, k) => a.rect(0, 1 + l.day.h + k, a.w, 1, c));
    a.rect(0, 4 + l.day.h, a.w, a.h, DAY.face);
    return a;
  }, [l, top, minute, who, hour]);
  const panel = useMemo(() => {
    if (!side) return null;
    const w = l.panel, a = new Art(w, top);
    a.rect(0, 0, w - 4, top, DAY.face);
    DAY.strata.forEach((c, k) => a.rect(w - 2 - k, 0, 1, top, c));
    a.rect(w - 1, 0, 1, top, DAY.edge);
    return a;
  }, [l, top, side]);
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
      <div className="map-credit" style={at(l, l.credit)}>{credit}</div>
    </>
  );
}

export interface Member {
  who: string;
  name: string;
  /** what they're doing, or how they are */
  job: string;
  bad?: boolean;
}
const Named = ({ m, l }: { m: { name: string; job: string; bad?: boolean }; l: Layout }) => (
  <span className="face-words" style={{ top: WORDS_AT * l.u }}>
    <b>{m.name}</b>
    <span style={m.bad ? { color: RED } : undefined}>{m.job}</span>
  </span>
);

/** The group that's out on foot, tied together in walking order. */
export function Group({ layout: l, group, faces, onFace }: { layout: Layout; group: Member[]; faces: Faces; onFace: () => void }) {
  const side = l.shape === "side", first = l.faces[0], last = l.faces[group.length - 1], x0 = side ? first.x - 12 : first.x - 2, y0 = first.y - 2;
  const art = useMemo(() => {
    const a = new Art(last.x + FACE.w + 2 - x0, last.y + FACE.h + 4 - y0);
    if (side) {
      // the string runs down past each of them
      const x = first.x - 9 - x0, top = first.y + 17 - y0, end = last.y + 17 - y0;
      a.rect(x, top, 1, end - top, STRING.gold);
      a.rect(x + 1, top, 1, end - top, STRING.under);
    } else {
      // seen between their faces
      a.rect(first.x + 31 - x0, 19, last.x - first.x - 30, 1, col("gold:2"));
      a.rect(first.x + 31 - x0, 20, last.x - first.x - 30, 1, STRING.under);
    }
    group.forEach((m, i) => {
      const x = l.faces[i].x - x0, y = l.faces[i].y - y0;
      if (side) {
        a.rect(x - 9, y + 17, 9, 1, STRING.gold);
        a.rect(x - 9, y + 18, 9, 1, STRING.under);
      }
      faceTile(a, x, y, faces[m.who]);
      if (side) knot((X, Y, c) => a.dot(X, Y, c), x - 9, y + 17, KNOT);
    });
    return a;
  }, [l, side, group, faces, first, last, x0, y0]);
  return (
    <>
      <div className="panel" style={at(l, { x: x0, y: y0, w: art.w, h: art.h })}>
        <PixelArt art={art} />
      </div>
      {group.map((m, i) => (
        <button type="button" key={m.who} className="face" style={at(l, { ...l.faces[i], h: l.named })} onClick={onFace} aria-label={`${m.name} ${m.job}. Look at them`}>
          <Named m={m} l={l} />
        </button>
      ))}
    </>
  );
}

/** Everyone at home, along a line that slides under your finger. The first `picked` of them are tied together, to go.
 *  `alone` = there's no big button beside them. */
export function People({ layout: l, people, picked, faces, alone, onFace }: { layout: Layout; people: Member[]; picked: number; faces: Faces; alone: boolean; onFace?: (who: string) => void }) {
  const { from, every, down, ...room } = l.people, n = people.length, box = alone && !down ? { ...room, w: l.w } : room;
  const place = (i: number) => (down ? { x: from.x, y: from.y + i * every } : { x: from.x + i * every, y: from.y });
  const w = down ? box.w : from.x + n * every, h = down ? from.y + n * every - 6 : box.h;
  const art = useMemo(() => {
    const a = new Art(w, h);
    const p = (i: number) => (down ? { x: from.x, y: from.y + i * every } : { x: from.x + i * every, y: from.y });
    for (let i = 0; i + 1 < picked; i++) {
      const q = p(i);
      if (!down) {
        a.rect(q.x + 32, q.y + 17, every - 32, 1, col("gold:2"));
        a.rect(q.x + 32, q.y + 18, every - 32, 1, STRING.under);
      }
    }
    if (down && picked > 1) {
      const x = from.x - 7, top = p(0).y + 17, end = p(picked - 1).y + 17;
      a.rect(x, top, 1, end - top, STRING.gold);
      a.rect(x + 1, top, 1, end - top, STRING.under);
      for (let i = 0; i < picked; i++) {
        a.rect(x, p(i).y + 17, 7, 1, STRING.gold);
        a.rect(x, p(i).y + 18, 7, 1, STRING.under);
      }
    }
    people.forEach((m, i) => faceTile(a, p(i).x, p(i).y, faces[m.who], AT_HOME, i < picked));
    return a;
  }, [w, h, people, picked, faces, down, every, from.x, from.y]);
  const slide = useRef<HTMLDivElement>(null), sending = onFace !== undefined, going = people.slice(0, picked).map((m) => m.who).join();
  // back to the start of the line whenever someone joins the string or leaves it, so you see who's on it
  const toStart = (behavior: ScrollBehavior) => void slide.current!.scrollTo({ left: 0, top: 0, behavior }); // void: some browsers hand back a promise, which React would trip over
  useLayoutEffect(() => toStart("instant"), [sending]);
  useEffect(() => toStart("smooth"), [going]);
  // no name under a face that's half out of sight
  useLayoutEffect(() => {
    const el = slide.current!, watch = new IntersectionObserver((seen) => seen.forEach((s) => s.target.classList.toggle("whole", s.intersectionRatio > 0.95)), { root: el, threshold: [0.5, 0.95, 1] });
    el.querySelectorAll(".face").forEach((f) => watch.observe(f));
    return () => watch.disconnect();
  }, [people]);
  return (
    <div className={down ? "people down" : "people"} style={at(l, box)} ref={slide}>
      <div style={{ position: "relative", width: w * l.u, height: h * l.u }}>
        <PixelArt art={art} />
        {people.map((m, i) => (
          <button type="button" key={m.who} className="face" style={at(l, { ...place(i), w: FACE.w, h: l.named })} onClick={() => onFace?.(m.who)} aria-label={`${m.name}, ${m.job}`} aria-pressed={onFace ? i < picked : undefined}>
            <Named m={m} l={l} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** How you stand, in one plain line. */
export function Stores({ layout: l, food, water }: { layout: Layout; food: number; water: number }) {
  const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
  return l.shape === "side" ? (
    <div className="stores" style={at(l, l.stores)}>
      <div>Food <span>{days(food)}</span></div>
      <div>Water <span>{days(water)}</span></div>
    </div>
  ) : (
    <div className="stores" style={at(l, l.stores)}>Food for {days(food)}, water for {water}.</div>
  );
}

/** Sending them out is one sentence: whatever's tied with string can be changed by touching it. */
export function Sentence({ layout: l, words, back, late, onTouch, onLeave }: { layout: Layout; words: string; back: string; late: boolean; onTouch: (word: string) => void; onLeave: () => void }) {
  const side = l.shape === "side", { x, y, w } = l.words, [text, tall] = useTall<HTMLDivElement>(l, words, 1), h = side ? tall : l.words.h;
  const art = useMemo(() => (side ? blockArt(w, h, PLAIN, () => {}) : null), [side, w, h]);
  return (
    <div className={side ? "sentence card" : "sentence"} style={at(l, side ? { x, y: y + l.words.h - h, w } : { x, y, w, h: h - 3 })} ref={text}>
      {art && (
        <span className="press-art" style={{ left: -l.u, top: -l.u }}>
          <PixelArt art={art} />
        </span>
      )}
      <p>
        <Tied words={words} onTouch={onTouch} />
      </p>
      <div className="back">
        <span style={late ? { color: RED } : undefined}>{back}</span>
        {!side && <Tied words="[Not now]" onTouch={onLeave} />}
      </div>
    </div>
  );
}

/** From above: home, and the group that's out as its leader's face with the others on a string beside it. */
export function Tiles({ layout: l, athome, group, word, faces, onHome, onGroup }: { layout: Layout; athome: number; group: Member[]; word: string; faces: Faces; onHome: () => void; onGroup: () => void }) {
  const { home, group: tile } = l.tiles, n = group.length - 1;
  const church = useMemo(() => {
    const a = new Art(home.w + 2, home.h + 4), y = 1 + home.h / 2;
    a.shape(0, 0, home.w + 2, home.h + 4, DAY.edge, [4, 2, 1, 1]);
    a.shape(1, 3, home.w, home.h, darker(AT_HOME));
    a.shape(1, 1, home.w, home.h, AT_HOME);
    icon(a, "church", 2 + home.w / 2, y + 1, col("denim:0"));
    icon(a, "church", 1 + home.w / 2, y, col("dust:5"));
    return a;
  }, [home]);
  const them = useMemo(() => {
    const a = new Art(tile.w + 3, tile.h + 8), X = 41, end = 7 + n * 15;
    if (n > 0) {
      a.rect(34, 2, X - 33, 1, STRING.gold);
      a.rect(34, 3, X - 33, 1, STRING.under);
      a.rect(X, 2, 1, end - 2, STRING.gold);
      a.rect(X + 1, 2, 1, end - 2, STRING.under);
      knot((x, y, c) => a.dot(x, y, c), X, end, KNOT);
    }
    if (group[0]) faceTile(a, 1, 1, faces[group[0].who], OUT);
    group.slice(1).forEach((m, k) => a.paste(headPixels(m.who, DAY.edge), X - 6, 5 + k * 15));
    return a;
  }, [tile, group, n, faces]);
  return (
    <>
      <button type="button" className="face" style={at(l, { x: home.x - BESIDE, y: home.y, w: home.w + 2 * BESIDE, h: l.named })} onClick={onHome} aria-label={`Home, ${athome} people. Look at it`}>
        <span className="press-art" style={{ left: (BESIDE - 1) * l.u, top: -l.u }}>
          <PixelArt art={church} />
        </span>
        <Named m={{ name: "Home", job: `${athome} people` }} l={l} />
      </button>
      {group[0] && (
        <button type="button" className="face" style={at(l, { ...tile, h: l.named })} onClick={onGroup} aria-label={`${group[0].name}, ${word}. Look at them`}>
          <span className="press-art" style={{ left: -l.u, top: -l.u }}>
            <PixelArt art={them} />
          </span>
          <Named m={{ name: group[0].name, job: word }} l={l} />
        </button>
      )}
    </>
  );
}

/** The quieter of the two buttons. */
export function Quiet({ layout: l, word, onPress }: { layout: Layout; word: string; onPress: () => void }) {
  const side = l.shape === "side", church = word !== "Not now";
  const art = useMemo(() => blockArt(l.home.w, l.home.h, QUIET, (a) => church && icon(a, "church", side ? 17 : 1 + l.home.w / 2, 1 + l.home.h / 2, DAY.ink)), [l, side, church]);
  return (
    <Press layout={l} box={l.home} art={art} label={word} onPress={onPress} className={side ? "wide" : ""}>
      <span className={church || !side ? "press-word" : "press-word alone"} style={side ? (church ? { left: 30 * l.u } : undefined) : { top: WORDS_AT * l.u }}>{word}</span>
    </Press>
  );
}

/** The one big button: carry on, stop, or send them. */
export function Big({ layout: l, what, word, off = false, onPress }: { layout: Layout; what: "sun" | "stop" | "send"; word: string; off?: boolean; onPress: () => void }) {
  const side = l.shape === "side";
  const art = useMemo(
    () => blockArt(l.big.w, l.big.h, off ? OFF : GOLDEN, (a) => {
      const x = side ? 19 : 1 + l.big.w / 2, y = 1 + l.big.h / 2, ink = off ? OFF.ink : DAY.ink;
      if (what === "stop") icon(a, "stop", x, y, ink);
      else if (what === "send") icon(a, "quietly", x, y, ink);
      else sun(a, x, y, side ? 5 : 6, ink);
    }),
    [l, side, what, off],
  );
  return (
    <Press layout={l} box={l.big} art={art} label={word} onPress={onPress} className={side ? "wide" : ""} off={off}>
      <span className="press-word" style={{ ...(side ? { left: 35 * l.u } : { top: WORDS_AT * l.u }), ...(off ? { color: css(col("dust:1")) } : {}) }}>{word}</span>
    </Press>
  );
}

/** Someone says something, or the game itself does (then there's no face). `high` = there are tags hanging below it.
 *  `tied` = it's tied to the day, at home. */
export function Note({ layout: l, high, tied, name, face, words, onTouch }: { layout: Layout; high: boolean; tied: boolean; name: string; face: Pixels | null | undefined; words: string; onTouch: (word: string) => void }) {
  const [text, h] = useTall<HTMLDivElement>(l, words, NOTE_H);
  const w = l.note.w;
  const art = useMemo(() => blockArt(w, h, PLAIN, (a) => face !== null && faceTile(a, 5, 3, face, tied ? AT_HOME : OUT)), [w, h, face, tied]);
  const foot = high ? l.note.foot : l.note.low;
  const string = useMemo(() => {
    const a = new Art(5, l.day.y + 1 - foot + 3);
    a.rect(2, 2, 1, a.h - 2, STRING.gold);
    a.rect(3, 2, 1, a.h - 2, STRING.under);
    knot((x, y, c) => a.dot(x, y, c), 2, 2, KNOT);
    return a;
  }, [l, foot]);
  return (
    <div className="note" role="status" style={at(l, { x: l.note.x, y: foot - h, w, h })}>
      <span className="press-art" style={{ left: -l.u, top: -l.u }}>
        <PixelArt art={art} />
      </span>
      {tied && l.shape === "tray" && (
        <span className="press-art" style={{ left: 18 * l.u, top: h * l.u }}>
          <PixelArt art={string} />
        </span>
      )}
      <div ref={text} className="note-words" style={{ paddingLeft: (face === null ? 8 : 42) * l.u, paddingRight: (face === null ? 8 : 4) * l.u, paddingTop: 4.5 * l.u, paddingBottom: 3 * l.u }}>
        <b>{name}</b>
        <p>
          <Tied words={words} onTouch={onTouch} />
        </p>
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
  const t = l.tags, iconic = items.some((i) => i.icon), longest = Math.max(...items.map((i) => i.word.length));
  const w = iconic ? t.w : Math.max(74, 2 * Math.ceil(longest * 2.3 + 8)), h = iconic ? t.h : 27;
  const all = items.length * w + (items.length - 1) * t.gap, x0 = l.shape === "side" ? t.x + Math.max(0, 230 - all) : Math.floor((l.w - all) / 2), drop = tagTop(l) - t.y, n = items.length;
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
      <span className="tag-words" style={{ top: (item.icon ? 22 : 10) * l.u }}>
        <b>{item.word}</b>
        {item.says && <span style={{ color: css(item.bad ? col("red:1") : item.best ? col("ink:3") : DAY.soft) }}>{item.says}</span>}
      </span>
    </Press>
  );
}
