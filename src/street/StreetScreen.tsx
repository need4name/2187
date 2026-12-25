// The game on screen: your camp and the streets round it, one map (agreed pictures: art/ui/home_at_dawn.png,
// sending_a_group.png, on_foot.png and three_groups_out.png). At home you send people out with a sentence; out on the
// street you tap a place and they walk there, and when someone might hear, everything stops and the choice hangs on the
// string; from above you watch them on their string, and the gold sun carries the day on.
import { useEffect, useMemo, useRef, useState } from "react";
import scene from "../content/street/bromsgrove.json";
import "./street.css";
import { loadFaces } from "../ui/faces";
import { layoutFor, type Kind } from "../ui/layout";
import { Big, Frame, Group, Note, People, Quiet, Sentence, Stores, Tags, Tiles, type Choice, type Faces, type Member } from "../ui/panels";
import { nextPart } from "./camp";
import { StreetEngine } from "./engine";
import type { CamperShown, Shown } from "./messages";
import type { Pace } from "./rules";
import { crewOf, jobOf, listed } from "./words";

const NAMES: Record<Pace, string> = { creep: "Creep", walk: "Walk", run: "Run" };
const GO = { go: { one: "goes", more: "go" } };

/** What the panels show of a moment; they're only drawn again when this changes. */
type Panels = Pick<Shown, "mode" | "running" | "tags" | "best" | "said" | "stores" | "plan" | "errand" | "homeward" | "next"> & { clock: number; group: string[]; camp: Pick<CamperShown, "who" | "is" | "out">[] };
const panelsOf = (s: Shown): Panels => ({
  mode: s.mode, running: s.running, tags: s.tags, best: s.best, said: s.said, stores: s.stores, plan: s.plan, errand: s.errand, homeward: s.homeward, next: s.next,
  clock: Math.round(s.clock * 20) / 20,
  group: s.people.map((p) => p.who),
  camp: s.camp.map(({ who, is, out }) => ({ who, is, out })),
});
const placeOf = (id: string) => scene.places.find((p) => p.id === id)!;
/** a word that's tied in a note can be the name of a place, or of somebody */
const placeCalled = (word: string) => scene.places.find((p) => p.called.toLowerCase() === word.toLowerCase());

/** Sending them out, as one sentence. Their names are tied: touch one to leave them behind. */
function sentenceFor(plan: NonNullable<Shown["plan"]>): string {
  const place = placeOf(plan.place), names = plan.who.map((w) => `[${crewOf(w).name}]`);
  if (names.length === 0) return `Nobody yet. Who goes to ${place.called} for ${place.for}?`;
  return `${listed(names)} ${names.length === 1 ? GO.go.one : GO.go.more} to ${place.called} for ${place.for}, keeping quiet. If there’s trouble, they call me.`;
}

function useScreen(root: React.RefObject<HTMLDivElement>) {
  const [size, setSize] = useState<{ w: number; h: number; bottom: number; left: number; top: number } | null>(null);
  useEffect(() => {
    const el = root.current!, probe = el.querySelector<HTMLElement>(".safe-area")!;
    const measure = () => {
      const safe = getComputedStyle(probe);
      setSize({ w: el.clientWidth, h: el.clientHeight, bottom: parseFloat(safe.paddingBottom) || 0, left: parseFloat(safe.paddingLeft) || 0, top: parseFloat(safe.paddingTop) || 0 });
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
  const [p, setPanels] = useState<Panels | null>(null);
  const [above, setAbove] = useState(true);
  const [faces, setFaces] = useState<Faces>({});
  const [credit, setCredit] = useState("");
  const [status, setStatus] = useState("Loading the map…");
  const size = useScreen(root);
  const out = (p?.group.length ?? 0) > 0, kind: Kind = !p || !out ? (p?.mode === "planning" ? "plan" : "home") : above ? "above" : "foot";
  const layout = useMemo(() => size && layoutFor(size.w, size.h, window.devicePixelRatio || 1, size, kind), [size, kind]);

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
      above: setAbove,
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

  const items: Choice[] | null = useMemo(() => {
    if (p?.mode === "caught") return [{ id: "again", word: "Start again" }];
    if (p?.mode === "over") return [{ id: "again", word: "Start the day again" }];
    if (p?.mode === "door") return [{ id: "in", word: "Go in", best: true }, { id: "leave", word: "Not yet" }];
    return p?.tags?.map((t) => ({ id: t.pace, icon: t.pace, word: NAMES[t.pace], says: t.says, bad: t.bad, best: p.best === t.pace })) ?? null;
  }, [p]);
  const up = items ? "tags" : p?.said ? "note" : "bare";
  useEffect(() => {
    if (layout) engine.current?.cover(layout.covered, layout.standing[up]);
  }, [layout, up, map, nav]);

  const act = (a: Parameters<StreetEngine["act"]>[0]) => engine.current?.act(a);
  const pick = (id: string) => act(id === "again" || id === "in" || id === "leave" ? { do: id } : { do: "choose", pace: id as Pace });
  const touch = (word: string) => {
    const place = placeCalled(word), who = p?.camp.find((c) => crewOf(c.who).name === word);
    if (place) act({ do: "plan", place: place.id });
    else if (who) act({ do: "pick", who: who.who });
  };

  const group: Member[] = useMemo(() => (p?.group ?? []).map((who, i, all) => ({ who, name: crewOf(who).name, job: jobOf(i, all.length) })), [p?.group.join()]);
  const picked = p?.plan?.who.length ?? 0;
  // at home, in the order they live there; sending some out, the ones who are going first, then the ones who could
  const people: Member[] = useMemo(() => {
    const camp = p?.camp ?? [], going = p?.plan?.who ?? [], rank = (c: Panels["camp"][0]) => (going.includes(c.who) ? going.indexOf(c.who) - 100 : c.is === "free" ? 0 : 1);
    const order = p?.plan ? [...camp].sort((a, b) => rank(a) - rank(b)) : camp;
    return order.map((c) => ({ who: c.who, name: crewOf(c.who).name, job: going.includes(c.who) ? jobOf(going.indexOf(c.who), going.length) : c.is, bad: c.is === "fever" }));
  }, [JSON.stringify(p?.camp), p?.plan?.who.join()]);

  const panel = () => {
    if (!layout || !p) return null;
    const side = layout.shape === "side", goOn = p.next ? `To ${p.next}` : "Go on";
    const stores = <Stores layout={layout} food={p.stores.food} water={p.stores.water} />;
    if (kind === "foot")
      return (
        <>
          <Group layout={layout} group={group} faces={faces} onFace={() => engine.current?.lookAtThem()} />
          {p.mode !== "caught" && (
            <>
              <Quiet layout={layout} word="Go home" onPress={() => act({ do: "home" })} />
              <Big layout={layout} what={p.running ? "stop" : "sun"} word={p.running ? "Stop" : "Wait"} onPress={() => act({ do: p.running ? "stop" : "wait" })} />
            </>
          )}
        </>
      );
    if (kind === "above") {
      const asking = p.mode === "choosing" || p.mode === "door" || p.mode === "caught", word = asking ? "calling" : p.homeward ? "coming home" : p.errand?.for ?? "out";
      return (
        <>
          <Tiles layout={layout} athome={p.camp.filter((c) => !c.out).length} group={group} word={word} faces={faces} onHome={() => engine.current?.lookHome()} onGroup={() => engine.current?.lookAtThem()} />
          {side && stores}
          {side && <Quiet layout={layout} word="Everyone home" onPress={() => act({ do: "home" })} />}
          {asking ? <Big layout={layout} what="sun" word="Stopped" off onPress={() => {}} /> : <Big layout={layout} what={p.running ? "stop" : "sun"} word={p.running ? "Stop" : goOn} onPress={() => act({ do: p.running ? "stop" : "sun" })} />}
        </>
      );
    }
    const plan = p.plan, before = plan && nextPart(plan.due);
    return (
      <>
        <People layout={layout} people={people} picked={picked} faces={faces} alone={!plan && !(p.mode === "passing" || (p.mode === "home" && p.next))} onFace={plan ? (who) => act({ do: "pick", who }) : undefined} />
        {(!plan || side) && stores}
        {plan ? (
          <>
            <Sentence layout={layout} words={sentenceFor(plan)} back={picked === 0 ? "" : before ? `Back before ${before[1]}, if it goes well.` : "They won’t be back before dark."} late={!before} onTouch={touch} onLeave={() => act({ do: "leave" })} />
            {side && <Quiet layout={layout} word="Not now" onPress={() => act({ do: "leave" })} />}
            <Big layout={layout} what="send" word="Send" off={picked === 0} onPress={() => act({ do: "send" })} />
          </>
        ) : p.mode === "passing" ? (
          <Big layout={layout} what="stop" word="Stop" onPress={() => act({ do: "stop" })} />
        ) : (
          p.mode === "home" && p.next && <Big layout={layout} what="sun" word={goOn} onPress={() => act({ do: "sun" })} />
        )}
      </>
    );
  };

  const due = p?.plan && picked > 0 ? { who: p.plan.who[0], hour: p.plan.due } : p?.errand && out ? { who: p.group[0], hour: p.errand.due } : null;
  const said = p?.said;
  return (
    <div className="street" ref={root}>
      <canvas ref={canvas} className="map-canvas" />
      <div className="safe-area" />
      {layout && p && !status && (
        <>
          {items && <Tags layout={layout} items={items} onPick={pick} />}
          {said && (
            <Note
              layout={layout} high={items !== null} tied={!out && said.who !== null} name={said.who ? crewOf(said.who).name : "Not built yet"} face={said.who ? faces[said.who] : null}
              words={said.and ? `${said.says} ${said.and}` : said.says} onTouch={touch}
            />
          )}
          <Frame layout={layout} clock={p.clock} due={due} credit={credit} />
          {panel()}
        </>
      )}
      {status && <div className="map-status">{status}</div>}
    </div>
  );
}
