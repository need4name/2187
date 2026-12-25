// The pieces of the interface (bible 14.2): faces in their tiles, things to press, the note from whoever's speaking, the
// tags that hang on the string, and the tray they all stand on. They show what they're given and send back what was
// touched. Shapes and icons are art pixels; the words are laid over them in the game's own type.
import { createContext, useContext, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { Art, blank, insideCorners, type Pixels } from "../art/pixels";
import { col, darker } from "../map/palette";
import { headOf } from "../people/head";
import { machinePortrait } from "../people/machines";
import { portrait, type Look } from "../people/portrait";
import { knot } from "../street/thread";
import type { Choice, Face, Note as NoteSays } from "../tell/blocks";
import type { Big as BigIs, Due, Tile, View } from "../tell/view";
import { PixelArt } from "../ui/PixelArt";
import { sun } from "../ui/look";
import { dayLine, FROM, spotsFor } from "./day";
import { icon, ICONS, SAME } from "./icons";
import { GROUND, KNOT, STRING, THEMES, type Theme } from "./theme";
import { Words } from "./words";

export interface Stage {
  theme: Theme;
  looks: Record<string, Look>;
  /** points to an art pixel, and the screen in art pixels */
  u: number;
  w: number;
  h: number;
  side: boolean;
  act: (a: string) => void;
}
export const StageOf = createContext<Stage>(null as unknown as Stage);
export const useStage = () => useContext(StageOf);
const n = (k: number) => `calc(${k} * var(--u))`;

// ---------------------------------------------------------------------------------------------- pictures
const drawn = new Map<string, Pixels>();
/** Anybody's portrait, drawn once for how they look now. */
export function faceOf(look: Look | undefined): Pixels {
  if (!look) return blank(64, 64);
  const key = JSON.stringify(look);
  let p = drawn.get(key);
  if (!p) {
    p = look.face ? machinePortrait(look.face) : portrait(look);
    if (drawn.size > 300) drawn.clear();
    drawn.set(key, p);
  }
  return p;
}
export const TILE = { w: 32, h: 34 };
const CROP = { x: 15, y: 4 };
const groundFor = (look: Look | undefined, where: keyof typeof GROUND) => GROUND[look?.face ? "machine" : where];
/** Their face, close up, in a tile with stepped corners; `rim` = a gold edge, for whoever's tied on to go. */
function tileArt(a: Art, x: number, y: number, look: Look | undefined, ground: number, edge: number, rim: boolean) {
  const { w, h } = TILE, face = faceOf(look), keep = insideCorners(w, h);
  a.shape(x - 1, y - 1, w + 2, h + 4, rim ? col("gold:2") : edge, [4, 2, 1, 1]);
  a.shape(x, y + 2, w, h, rim ? col("gold:0") : darker(ground));
  a.shape(x, y, w, h, ground);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const p = face.px[(j + CROP.y) * face.w + i + CROP.x];
      if (p >>> 24 && keep(i, j)) a.dot(x + i, y + j, p);
    }
}
export function FaceTile({ who, at = "home", rim = false }: { who: string; at?: keyof typeof GROUND; rim?: boolean }) {
  const { looks, theme } = useStage(), look = looks[who];
  const art = useMemo(() => {
    const a = new Art(TILE.w + 2, TILE.h + 4);
    tileArt(a, 1, 1, look, groundFor(look, at), theme.card.edge, rim);
    return a;
  }, [look, at, rim, theme]);
  return <PixelArt art={art} />;
}
/** From the chest up, with a line round them where they stand out from the note. */
export function Bust({ who }: { who: string }) {
  const { looks, theme } = useStage(), look = looks[who];
  const art = useMemo(() => {
    const p = faceOf(look), a = new Art(66, 65), on = (x: number, y: number) => x >= 0 && y >= 0 && x < 64 && y < 64 && p.px[y * 64 + x] >>> 24 !== 0;
    for (let y = -1; y < 64; y++) for (let x = -1; x <= 64; x++) if (on(x, y)) a.dot(x + 1, y + 1, p.px[y * 64 + x]);
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y + 1)) a.dot(x + 1, y + 1, theme.card.edge);
    return a;
  }, [look, theme]);
  return <PixelArt art={art} />;
}
export function Head({ who }: { who: string }) {
  const { looks, theme } = useStage(), look = looks[who], art = useMemo(() => (look ? headOf(look, theme.card.edge) : blank(13, 14)), [look, theme]);
  return <PixelArt art={art} />;
}
export function Icon({ name, ink }: { name: string; ink?: number }) {
  const { theme } = useStage(), c = ink ?? theme.ink;
  const art = useMemo(() => {
    if (name === "sun") {
      const a = new Art(17, 17);
      sun(a, 8, 8, 3, c);
      return a;
    }
    const rows = ICONS[SAME[name] ?? name] ?? ICONS.wait, a = new Art(Math.max(...rows.map((r) => r.length)), rows.length);
    a.rows(rows, 0, 0, c);
    return a;
  }, [name, c]);
  return <PixelArt art={art} />;
}

// ---------------------------------------------------------------------------------------------- things to press
type Look_ = "card" | "plain" | "quiet" | "off" | "gold";
export function Press({ look, act, label, className = "", style, off, children }: { look: Look_; act: string; label: string; className?: string; style?: CSSProperties; off?: boolean; children: ReactNode }) {
  const { act: send } = useStage();
  return (
    <button type="button" className={`press block ${look} ${className}`} style={style} aria-label={label} disabled={off} data-act={act} onClick={() => send(act)}>
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- the day
const DAY = { h: 20, strata: 3 };
export function Day({ clock, dawn, dusk, due, days }: { clock: number; dawn: number; dusk: number; due: Due[]; days: number | null }) {
  const { theme, looks, w } = useStage(), minute = Math.round(((clock < FROM ? clock + 24 : clock) - FROM) * (w / 24)); // the sun moves a pixel at a time
  const tied = due.map((d) => ({ ...d, look: looks[d.who] })), key = JSON.stringify([tied.map((t) => [t.who, t.hour, t.late, t.tomorrow]), dawn.toFixed(1), dusk.toFixed(1)]);
  const art = useMemo(() => {
    const a = new Art(w, 1 + DAY.h + DAY.strata);
    a.rect(0, 0, w, 1, theme.card.edge);
    dayLine(a, 1, w, DAY.h, FROM + minute / (w / 24), { dawn, dusk }, tied.filter((t) => t.look).map((t) => ({ head: headOf(t.look, col(t.late ? "red:3" : "gold:2")), hour: t.hour, tomorrow: t.tomorrow })), days);
    theme.strata.forEach((c, k) => a.rect(0, 1 + DAY.h + k, w, 1, c));
    return a;
  }, [w, theme, minute, key, days]);
  return <div className="day"><PixelArt art={art} /></div>;
}
/** Where a group's head is along the day, in art pixels, for tying a note to it. */
export const headAt = (due: readonly Due[], party: string | undefined, w: number): number | null => {
  const i = due.findIndex((d) => d.party === party);
  return i < 0 ? null : spotsFor(due, w)[i];
};

// ---------------------------------------------------------------------------------------------- people along the string
/** Somebody in the row, with their name and how they are. */
function Cell({ face, at, group }: { face: Face; at: keyof typeof GROUND; group: boolean }) {
  const { act } = useStage();
  return (
    <button type="button" className={`cell ${face.on ? "on" : ""} ${group ? "tied-on" : ""}`} disabled={!face.act || face.off} data-act={face.act} onClick={() => face.act && act(face.act)} aria-label={`${face.name}, ${face.says}`} aria-pressed={face.on}>
      <FaceTile who={face.who} at={at} rim={face.on} />
      <b>{face.name}</b>
      <span className={face.bad ? "bad" : ""}>{face.says}</span>
    </button>
  );
}
/** Everybody in a row that slides under your finger; no name under a face that's half out of sight. */
export function People({ className = "", children }: { className?: string; children: ReactNode }) {
  const slide = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = slide.current!, seen = new IntersectionObserver((l) => l.forEach((s) => s.target.classList.toggle("half", s.intersectionRatio < 0.93)), { root: el, threshold: [0.5, 0.93, 1] });
    const watch = () => {
      seen.disconnect();
      el.querySelectorAll(".cell").forEach((c) => seen.observe(c));
    };
    const change = new MutationObserver(watch);
    change.observe(el, { childList: true });
    watch();
    return () => (seen.disconnect(), change.disconnect());
  }, []);
  return <div className={`people ${className}`} ref={slide}>{children}</div>;
}
export const Faces = ({ faces, at, group = false }: { faces: Face[]; at: keyof typeof GROUND; group?: boolean }) => <>{faces.map((f) => <Cell key={f.who} face={f} at={at} group={group} />)}</>;

/** Home, and everybody who's out, each group as its leader's face with the others hanging on a string beside it. */
export function GroupTile({ tile }: { tile: Tile }) {
  const { looks, theme, act } = useStage(), home = tile.who === "home", heads = tile.with.slice(0, 3).map((id) => looks[id]), key = heads.map((h) => JSON.stringify(h)).join(), lead = looks[tile.who];
  const art = useMemo(() => {
    const edge = theme.card.edge;
    if (home) {
      const a = new Art(28, TILE.h + 6), blue = GROUND.home;
      a.shape(0, 1, 28, TILE.h + 4, tile.on ? col("gold:2") : edge, [4, 2, 1, 1]);
      a.shape(1, 4, 26, TILE.h, darker(blue));
      a.shape(1, 2, 26, TILE.h, blue);
      icon(a, "church", 15, 20, col("denim:0"));
      icon(a, "church", 14, 19, col("dust:5"));
      return a;
    }
    const a = new Art(50, TILE.h + 6), X = 41, many = heads.length, end = 7 + many * 13;
    if (many) {
      a.rect(34, 2, X - 33, 1, STRING.gold);
      a.rect(34, 3, X - 33, 1, STRING.under);
      a.rect(X, 2, 1, Math.min(end, TILE.h) - 2, STRING.gold);
      a.rect(X + 1, 2, 1, Math.min(end, TILE.h) - 2, STRING.under);
      if (many < 3) knot((x, y, c) => a.dot(x, y, c), X, end - 1, KNOT);
    }
    tileArt(a, 1, 1, lead, groundFor(lead, "out"), tile.late ? col("red:2") : edge, tile.on && !tile.late);
    heads.forEach((l, k) => l && a.paste(headOf(l, edge), X - 6, (many > 2 ? 1 : 4) + k * (many > 2 ? 12 : 13)));
    return a;
  }, [home, lead, key, theme, tile.late, tile.on]);
  return (
    <button type="button" className={`cell ${home ? "church" : "group"}`} data-act={tile.act} onClick={() => act(tile.act)} aria-label={`${tile.name}, ${tile.says}`}>
      <PixelArt art={art} />
      <b>{tile.name}</b>
      <span className={tile.late || tile.bad ? "bad" : ""}>{tile.says}</span>
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- the two buttons
const BIG: Record<BigIs["what"], string> = { sun: "sun", lamp: "lantern", stop: "stop", send: "send", build: "build" };
export function Big({ big, off }: { big: BigIs; off: boolean }) {
  const { theme, act, side } = useStage(), dead = off || !!big.off, ink = dead ? theme.offInk : col("ink:2"), what = big.word === "Stopped" ? "sun" : big.what;
  const art = useMemo(() => {
    const a = new Art(25, 21);
    if (what === "sun") sun(a, 12, 10, side ? 5 : 6, ink);
    else icon(a, BIG[what], 12.5, 10, ink);
    return a;
  }, [what, ink, side]);
  return (
    <button type="button" className={`cell key big ${dead ? "is-off" : ""}`} disabled={dead} data-act={big.act} onClick={() => act(big.act)} aria-label={big.word}>
      <span className={`block ${dead ? "off" : "gold"}`}><PixelArt art={art} /></span>
      <b>{big.word}</b>
    </button>
  );
}
export function Small({ small }: { small: NonNullable<View["small"]> }) {
  const { act } = useStage();
  return (
    <button type="button" className="cell key small" data-act={small.act} onClick={() => act(small.act)} aria-label={small.word}>
      <span className="block quiet"><Icon name={small.icon} /></span>
      <b>{small.word}</b>
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- somebody speaks
/** `calling`: they need you: they lean out of the note, and it's tied to their head on the day line. */
export function Note({ note, calling, at }: { note: NoteSays; calling: boolean; at: keyof typeof GROUND }) {
  const { act } = useStage(), [name, ...rest] = note.where.split(", "), where = rest.join(", ");
  return (
    <div className={`note block card ${calling && note.who ? "calling" : ""} ${note.who ? "" : "nobody"}`} role="status">
      {note.who && (calling ? <div className="bust"><Bust who={note.who} /></div> : <div className="note-face"><FaceTile who={note.who} at={at} /></div>)}
      <div className="note-words">
        {name && <><b>{name}</b> {where && <span className="soft">{where}</span>}</>}
        <p className={note.bad ? "bad" : ""}><Words words={note.words} act={act} /></p>
      </div>
    </div>
  );
}

/** Choices, hung on the string: side by side when the words are short, in rows of three when there are a lot of them, and
 *  one under another when they've more to say. */
export function Tags({ items, room }: { items: Choice[]; room: number }) {
  const { act, u } = useStage(), many = items.length, fits = (wide: number, lines: number) => {
    const letters = (size: number) => Math.floor(((wide - 6) * u) / size);
    return items.every((i) => i.word.split(" ").every((w) => w.length <= letters(7.7)) && i.word.length <= letters(7.7) * (i.word.includes(" ") ? 1.75 : 1) && (i.says?.length ?? 0) <= letters(5.9) * lines);
  };
  const widest = room > 260 ? 104 : 74, wide = Math.min(widest, Math.floor((room - 12 - (many - 1) * 3) / many)), third = Math.min(widest, Math.floor((room - 12 - 6) / 3));
  const how = many <= 4 && fits(wide, 2.3) ? "beside" : many > 3 && fits(third, 1.9) ? "rows" : "below", iconic = how !== "rows" && items.some((i) => i.icon);
  const tag = (t: Choice, i: number) => (
    <button type="button" key={`${t.act}/${i}`} className={`press tag block ${t.off ? "off" : t.best ? "gold" : "card"}`} style={how === "below" ? undefined : { width: n(how === "rows" ? third : wide) }} disabled={t.off} data-act={t.act} onClick={() => act(t.act)}>
      <i className="hole" />
      {iconic && <span className="tag-icon">{t.icon && <Icon name={t.icon} ink={t.best ? col("ink:2") : undefined} />}</span>}
      <span className="tag-words">
        <b><Words words={t.word} /></b>
        {t.says && <span className={t.bad ? "says bad" : "says"}><Words words={t.says} /></span>}
      </span>
    </button>
  );
  if (how !== "rows") return <div className={`tags ${how}`} role="group" aria-label="What to do">{items.map(tag)}</div>;
  return (
    <div className="rows" role="group" aria-label="What to do">
      {[0, 3, 6, 9].filter((k) => k < many).map((k) => <div key={k} className="tags beside">{items.slice(k, k + 3).map((t, i) => tag(t, k + i))}</div>)}
    </div>
  );
}
export { THEMES };
