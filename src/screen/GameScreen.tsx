// The game on screen: one map, and everything else hung along the bottom of it within reach of a thumb (agreed pictures:
// art/ui). On an iPad on its side people are down the left, the day runs along the bottom, and whatever wants answering
// is by your right thumb. Nothing's decided here: it shows the view it's sent, and sends back what was touched.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { GameEngine } from "../game/engine";
import { screenPixels } from "../map/camera";
import type { Look } from "../people/portrait";
import { onHomeScreen } from "../tell/start";
import type { View } from "../tell/view";
import { Big, Day, Faces, GroupTile, headAt, Note, People, Small, StageOf, Tags, type Stage } from "./parts";
import { Sheet } from "./Sheet";
import { Player } from "../sound/player";
import { piecesFor, THEMES } from "./theme";
import { Title } from "./Title";
import { sentences, Words } from "./words";
import "./screen.css";

interface Size {
  w: number;
  h: number;
  dpr: number;
}
function useSize(root: React.RefObject<HTMLDivElement>): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useLayoutEffect(() => {
    const el = root.current!, measure = () => setSize((was) => {
      const now = { w: el.clientWidth, h: el.clientHeight, dpr: window.devicePixelRatio || 1 };
      return was && was.w === now.w && was.h === now.h && was.dpr === now.dpr ? was : now;
    });
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => watch.disconnect();
  }, [root]);
  return size;
}
/** A phone's or an iPad's browser, rather than the game on its own on the home screen. */
const inBrowser = navigator.maxTouchPoints > 1 && !matchMedia("(display-mode: standalone)").matches && !(navigator as { standalone?: boolean }).standalone;
/** Put a game in a file, and hand it over. */
function give(name: string, text: string) {
  const a = document.createElement("a"), at = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.href = at;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(at), 60000);
}

export function GameScreen({ map, nav }: { map: string; nav: string }) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), engine = useRef<GameEngine | null>(null), file = useRef<HTMLInputElement>(null);
  const notch = useRef<HTMLDivElement>(null), tray = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), above = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<{ v: View; looks: Record<string, Look> } | null>(null);
  const [status, setStatus] = useState("Getting the town out…"), [mapped, setMapped] = useState(false), [credit, setCredit] = useState("");
  const size = useSize(root), sound = useRef<Player | null>(null);

  useEffect(() => {
    const p = (sound.current = new Player());
    const e = new GameEngine(canvas.current!, { map: new URL(map, document.baseURI).href, nav: new URL(nav, document.baseURI).href }, {
      ready: (by) => {
        setCredit(by);
        setMapped(true);
        if (p.quiet) e.act("sound:off");
      },
      view: (v, looks) => {
        setShown({ v, looks });
        setStatus("");
      },
      level: () => {},
      sound: (cues) => cues.forEach((c) => p.cue(c)),
      air: (a) => p.hear(a),
      file: give,
      error: setStatus,
    });
    engine.current = e;
    return () => {
      engine.current = null;
      e.close();
      p.close();
    };
  }, [map, nav]);

  const act = useCallback((a: string) => {
    if (a === "sound") return engine.current?.act(`sound:${sound.current?.flip() ? "off" : "on"}`);
    sound.current?.press(a);
    if (a === "import") file.current?.click();
    else engine.current?.act(a);
  }, []);
  const v = shown?.v, dpr = size?.dpr ?? 1, u = screenPixels(dpr) / dpr, side = !!size && size.w > size.h && size.h >= 600, theme = v?.dark ? "dark" : "day";
  const stage: Stage | null = useMemo(() => size && shown && { theme: THEMES[theme], looks: shown.looks, u, w: Math.ceil(size.w / u), h: Math.ceil(size.h / u), side, act }, [size, shown?.looks, theme, u, side, act]);

  // tell the map how much of it is covered, and by what
  const busy = v?.mode === "asked" || v?.mode === "walk" || v?.mode === "siege" || v?.mode === "inside", titled = v?.mode === "title", sheeted = !!v?.sheet, indoors = v?.mode === "inside";
  useLayoutEffect(() => {
    if (!size) return;
    const tell = () => {
      const t = tray.current?.offsetHeight ?? 0, p = panel.current?.offsetWidth ?? 0, a = above.current, step = (n: number) => Math.ceil(n / 28) * 28;
      const row = v?.mode === "siege" ? (a?.lastElementChild as HTMLElement | null) : a, high = busy && row && !sheeted ? step(row.offsetHeight) : 0; // on a bad night what's said comes and goes, and the view mustn't jump about with it
      engine.current?.cover({ left: side ? p : 0, right: 0, top: indoors ? (notch.current?.offsetHeight ?? 0) : 0, bottom: titled ? 0 : t }, side ? { above: 0, corner: { w: high ? a!.offsetWidth : 0, h: high } } : { above: high, corner: { w: 0, h: 0 } });
    };
    tell();
    const watch = new ResizeObserver(tell);
    for (const r of [tray, panel, above]) if (r.current) watch.observe(r.current);
    return () => watch.disconnect();
  }, [size, side, busy, titled, sheeted, indoors, !!shown]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!v || e.repeat) return;
      if (e.key === "Escape" && v.shut) act(v.shut);
      else if (e.key === " " && !v.sheet && !v.big.off && v.big.act) act(v.big.act);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [v, act]);

  const body = () => {
    if (!v || !stage || !size) return null;
    const out = v.mode === "walk" || v.mode === "inside" || (v.mode === "asked" && !v.tiles && !!v.note?.party), at = out ? "out" : "home", calling = v.mode === "asked", sheet = v.sheet?.id === "start" && inBrowser ? onHomeScreen(v.sheet) : v.sheet, long = v.mode === "plan" || v.mode === "stake", last = v.mode === "over";
    const small = sheet && v.shut ? { icon: "back", word: v.shut === "back" ? "Back" : "Close", act: v.shut } : v.small, wide = stage.w - (stage.side ? 60 : 0);
    const people = v.tiles ? v.tiles.map((t) => <GroupTile key={t.id} tile={t} />) : <Faces faces={v.faces} at={at} group={v.mode === "walk" || v.mode === "inside" || (v.mode === "asked" && out)} />;
    const showSmall = small && (sheet || !v.tiles) ? <Small small={small} /> : null;
    const sentence = long && (
      <div className="sentence">
        <p><Words words={v.line} act={act} /></p>
        {v.facts.map((f, i) => <p key={i} className={f.bad ? "fact bad" : "fact"}><Words words={f.says} act={act} /></p>)}
      </div>
    );
    const room = stage.side ? 232 : stage.w, tie = calling && v.note?.party && !stage.side ? headAt(v.due, v.note.party, stage.w) : null, notew = Math.min(stage.w - 12, 232), left = Math.floor((stage.w - notew) / 2);
    const idle = !calling && v.note && !v.tags.length && !stage.side && v.mode === "home" && !!v.note.who, x = tie !== null ? tie : idle ? left + 18 : null, tied = x !== null && x > left + 5 && x < left + notew - 5;
    const talk = sheet && !titled ? (
      <Sheet sheet={sheet} said={v.said} />
    ) : titled && sheet ? (
      <Sheet sheet={sheet} said="" big={sheet.id === "start"} />
    ) : (
      <>
        {tied && <div className="tie" style={{ left: `calc(${x} * var(--u))` }} />}
        {v.note && <Note note={v.note} calling={calling} at={at} />}
        {v.tags.length > 0 && <Tags items={v.tags} room={room} />}
      </>
    );
    const says = stage.side ? v.rest : v.line, line = says && (
      <div className="line">
        {sentences(says).map((s, i) => <span key={i}><Words words={s} act={act} /></span>)}
      </div>
    );
    if (titled)
      return (
        <div className="over title">
          {sheet?.id === "start" && <Title />}
          <div className="above" ref={above}>{talk}</div>
          <div className="map-credit">{credit}</div>
        </div>
      );
    const day = <Day clock={v.clock} dawn={v.dawn} dusk={v.dusk} due={v.due} days={v.days} dead={v.dead} />;
    if (stage.side)
      return (
        <>
          <div className="side-panel" ref={panel}>
            <People className="down">{people}</People>
            <div className="stores">{v.stores.map((s) => <div key={s.name}><button type="button" className="tied" data-act={s.act} onClick={() => act(s.act)}><span>{s.name}</span></button><span className={s.bad ? "bad" : ""}>{s.much}</span></div>)}</div>
          </div>
          <div className="over">
            <div className="above" ref={above}>
              {talk}
              {sentence && <div className="block card sentence-card">{sentence}</div>}
              <div className="buttons">{showSmall}<Big big={v.big} off={!!sheet && !long && !last} /></div>
            </div>
            <div className="tray strip" ref={tray}>{day}<div className="foot-line">{!long && line}<div className="map-credit">{credit}</div></div></div>
          </div>
        </>
      );
    return (
      <div className="over">
        <div className="above" ref={above} data-wide={wide}>{talk}</div>
        <div className="tray" ref={tray}>
          {day}
          {sentence || line}
          <div className="row">
            <People>{people}</People>
            {showSmall}
            <Big big={v.big} off={!!sheet && v.mode !== "siege" && !long && !last} />
          </div>
          <div className="map-credit">{credit}</div>
        </div>
      </div>
    );
  };

  const ready = v && stage && mapped && !status;
  return (
    <div className={`game ${theme} ${side ? "side" : "upright"} mode-${v?.mode ?? "none"}`} ref={root} style={size ? (piecesFor(theme, dpr) as CSSProperties) : undefined}>
      <canvas ref={canvas} className="map-canvas" />
      <div ref={notch} className="notch" />
      {ready && (
        <StageOf.Provider value={stage}>
          {(v.dim || (v.sheet && !titled)) && <div className={`veil ${v.sheet && v.shut ? "" : "through"}`} onClick={() => v.sheet && v.shut && act(v.shut)} />}
          {body()}
        </StageOf.Provider>
      )}
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void f.text().then((t) => engine.current?.bring(t));
      }} />
      {!ready && <div className="map-status">{status || "Getting the town out…"}</div>}
    </div>
  );
}
