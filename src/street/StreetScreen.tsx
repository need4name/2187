// Out on the street with your people (first playable, step 3a; agreed picture: art/ui/on_foot.png). Tap a place and
// they walk there; when someone might hear, everything stops and the choice hangs on the string.
import { useEffect, useMemo, useRef, useState } from "react";
import { layoutFor } from "../ui/layout";
import { Note, Tags, Tray, type Choice, type Faces, type Member } from "../ui/panels";
import { loadFaces } from "../ui/faces";
import { StreetEngine } from "./engine";
import type { Shown } from "./messages";
import type { Pace } from "./rules";
import { crewOf } from "./words";

const NAMES: Record<Pace, string> = { creep: "Creep", walk: "Walk", run: "Run" };

/** What the panels show of a moment; they're only drawn again when this changes. */
type Panels = Pick<Shown, "mode" | "running" | "tags" | "best" | "said"> & { clock: number; group: Member[] };
const panelsOf = (s: Shown): Panels => ({
  mode: s.mode, running: s.running, tags: s.tags, best: s.best, said: s.said,
  clock: Math.round(s.clock * 60) / 60,
  group: s.people.map((p) => ({ who: p.who, ...crewOf(p.who) })).map(({ who, name, job }) => ({ who, name, job })),
});

function useScreen(root: React.RefObject<HTMLDivElement>) {
  const [size, setSize] = useState<{ w: number; h: number; bottom: number; left: number } | null>(null);
  useEffect(() => {
    const el = root.current!, probe = el.querySelector<HTMLElement>(".safe-area")!;
    const measure = () => {
      const safe = getComputedStyle(probe);
      setSize({ w: el.clientWidth, h: el.clientHeight, bottom: parseFloat(safe.paddingBottom) || 0, left: parseFloat(safe.paddingLeft) || 0 });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    measure();
    return () => watch.disconnect();
  }, [root]);
  return size;
}

export function StreetScreen({ map, nav }: { map: string; nav: string }) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), engine = useRef<StreetEngine | null>(null);
  const [panels, setPanels] = useState<Panels | null>(null);
  const [faces, setFaces] = useState<Faces>({});
  const [credit, setCredit] = useState("");
  const [status, setStatus] = useState("Loading the map…");
  const size = useScreen(root);
  const layout = useMemo(() => size && layoutFor(size.w, size.h, window.devicePixelRatio || 1, size), [size]);

  useEffect(() => {
    let was = "";
    const e = new StreetEngine(canvas.current!, { map: new URL(map, document.baseURI).href, nav: new URL(nav, document.baseURI).href }, {
      ready: (by) => {
        setCredit(by);
        setStatus("");
      },
      shown: (s) => {
        const next = panelsOf(s), sign = JSON.stringify(next);
        if (sign === was) return;
        was = sign;
        setPanels(next);
      },
      error: setStatus,
    });
    engine.current = e;
    let gone = false;
    void loadFaces().then((f) => !gone && setFaces(f));
    return () => {
      gone = true;
      engine.current = null;
      e.close();
    };
  }, [map, nav]);
  const up = panels?.tags || panels?.mode === "caught" ? "tags" : panels?.said ? "note" : "bare";
  useEffect(() => {
    if (layout) engine.current?.cover(layout.covered, layout.standing[up]);
  }, [layout, up, map, nav]);

  const act = (a: Parameters<StreetEngine["act"]>[0]) => engine.current?.act(a);
  const items: Choice[] | null = useMemo(() => {
    if (panels?.mode === "caught") return [{ id: "again", word: "Start again" }];
    return panels?.tags?.map((t) => ({ id: t.pace, icon: t.pace, word: NAMES[t.pace], says: t.says, bad: t.bad, best: panels.best === t.pace })) ?? null;
  }, [panels]);

  return (
    <div className="street" ref={root}>
      <canvas ref={canvas} className="map-canvas" />
      <div className="safe-area" />
      {layout && panels && !status && (
        <>
          {items && <Tags layout={layout} items={items} onPick={(id) => act(id === "again" ? { do: "again" } : { do: "choose", pace: id as Pace })} />}
          {panels.said && <Note layout={layout} high={items !== null} name={crewOf(panels.said.who).name} face={faces[panels.said.who]} words={panels.said.and ? `${panels.said.says} ${panels.said.and}` : panels.said.says} />}
          <Tray
            layout={layout} clock={panels.clock} group={panels.group} faces={faces} running={panels.running} credit={credit}
            onFace={() => engine.current?.lookBack()} onHome={() => act({ do: "home" })} onWait={() => act({ do: panels.running ? "stop" : "wait" })}
          />
        </>
      )}
      {status && <div className="map-status">{status}</div>}
    </div>
  );
}
