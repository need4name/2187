// Runs the game away from the screen's own thread: the walking map, the rules, the clock and the saved games live here.
// The screen says what was touched; this sends back what to show.
import { readMap, type GameMap, type RawMap } from "../map/mapData";
import { asking } from "../tell/calls";
import type { Kept } from "../tell/pages";
import { AHEAD, newSetup, setupAct, startPage, type Setup } from "../tell/start";
import { GROUNDS } from "../world/content";
import { partOf } from "../world/calendar";
import { afterwards, openingWorld } from "../opening/rules";
import { lessons, remember } from "../world/metal";
import { newWorld, type Begin } from "../world/start";
import type { World } from "../world/types";
import { makeRng } from "../lineage/rng";
import { newGame } from "./acts";
import { Crowd, offTheirGround } from "./crowd";
import type { FromGame, ToGame } from "./messages";
import { play } from "./player";
import { Running } from "./run";
import { Keeper, readSaved, saved, type Saved } from "./saves";
import type { Yards } from "./scenery";
import { Town } from "./town";

const EVERY = 50; // thousandths of a second between beats: twenty a second
const post = (m: FromGame) => (self as unknown as Worker).postMessage(m);

let town: Town | null = null;
let map: GameMap | null = null;
let game: Running | null = null;
let setup: Setup | null = newSetup();
const keeper = new Keeper();
let made = 0;
let beats = 0;
let resting = false;
let timer = 0;
let last = 0;
const sent = { view: "", floor: "", scenery: "", looks: new Map<string, string>(), routes: "", air: "", viewAt: 0, sceneryAt: 0 };
let keptAt = -1;
let quiet = false; // no sound, because somebody said so
let due = false; // something changed that hasn't been sent yet

/** The walking map file is gzipped; un-gzip it unless the server already did. */
async function readNav(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`could not load the walking map (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function begin(w: World, yards: Yards = {}) {
  remember(w, keeper.lessons);
  made++;
  beats = 0;
  town!.raise(w.home);
  const rings = [w.home.ring, ...Object.values(GROUNDS).map((g) => g.ring)];
  const crowd = new Crowd(town!.theirs, w.seed, town!.areaAt(w.home.gate[0], w.home.gate[1]), offTheirGround(rings));
  game = new Running(newGame(w), town!, crowd, map, yards);
  sent.view = sent.scenery = sent.routes = sent.floor = "";
  sent.looks.clear();
  keptAt = w.t;
}
const asked = (): Begin => ({ seed: (Date.now() ^ (Math.random() * 2 ** 31)) >>> 0, hard: setup?.hard ?? 1, chipped: setup?.chipped ?? true, leader: setup?.leader });
const fresh = (b: Partial<Begin> = {}) => newWorld({ ...asked(), ...b });

/** When something was last done that hasn't been put away yet. */
let owed = 0;
/** Put it away by itself: at every part of the day, a moment after anything's done, and whenever the page goes out of sight. */
function keep(now = false) {
  if (!game || setup) return;
  const { w } = game;
  if (w.siege || (!now && (partOf(w.t).at === partOf(keptAt).at && w.t - keptAt < 3))) return;
  keptAt = w.t;
  owed = 0;
  void keeper.put("auto", saved(w, game.yards, Date.now()));
  void keeper.learned(lessons(w));
}

// ---------------------------------------------------------------------------------------------- telling the screen
function show(force = false) {
  if (!game) return;
  const now = performance.now(), fast = game.running && !asking(game.w);
  due = true;
  // while time runs the words needn't change twenty times a second
  if (!force && fast && now - sent.viewAt < 120) return;
  due = false;
  sent.viewAt = now;
  const kept: Kept = { ...keeper.kept, quiet };
  game.kept = kept;
  const v = game.view(), looks: Record<string, unknown> = {};
  if (setup) Object.assign(v, { mode: "title", sheet: startPage(setup, kept), shut: null, note: null, tags: [], tiles: null, faces: [], dim: false, small: null });
  for (const [id, l] of Object.entries(game.looks())) {
    const s = JSON.stringify(l);
    if (sent.looks.get(id) === s) continue;
    sent.looks.set(id, s);
    looks[id] = l;
  }
  const aim = game.aim(), sign = JSON.stringify([v, aim]);
  if (sign !== sent.view || Object.keys(looks).length) {
    sent.view = sign;
    post({ type: "view", view: v, looks: looks as never, aim });
  }
  const floor = setup ? null : game.floor(), fs = JSON.stringify(floor);
  if (fs !== sent.floor) {
    sent.floor = fs;
    post({ type: "inside", floor });
  }
  const { routes, plan, stakes } = game.routes(), rs = JSON.stringify([Object.keys(routes), game.tracks.changes, plan?.length, plan?.[plan.length - 1], plan?.[plan.length - 2], stakes]);
  if (rs !== sent.routes) {
    sent.routes = rs;
    post({ type: "routes", routes, plan, stakes });
  }
  if (force || !fast || now - sent.sceneryAt > 400) {
    sent.sceneryAt = now;
    const scenery = game.scenery(), signs = game.signs(), s = JSON.stringify([scenery, signs]);
    if (s !== sent.scenery) {
      sent.scenery = s;
      post({ type: "scenery", scenery, signs });
    }
  }
  const air = JSON.stringify(game.air(!!setup));
  if (air !== sent.air) {
    sent.air = air;
    post({ type: "air", air: JSON.parse(air) });
  }
}
/** Anything there's been to hear, as soon as it's happened. */
function listen() {
  const cues = game!.heard.splice(0);
  if (cues.length && !setup) post({ type: "sound", cues: cues.slice(0, 12) });
}
const moment = () => game && post({ type: "moment", moment: game.moment(++beats, made) });

// ---------------------------------------------------------------------------------------------- the clock
function beat() {
  if (!game || resting) return;
  const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  // the first page has the town going by behind it, but no time passes
  const { moved, changed } = game.beat(dt);
  if (changed || due) show();
  listen();
  if (moved || changed) moment();
  if (changed) keep();
  if (owed && now - owed > 900) keep(true);
}
function wind() {
  if (timer) clearInterval(timer);
  timer = 0;
  if (resting) return;
  last = performance.now();
  timer = self.setInterval(beat, EVERY);
}

// ---------------------------------------------------------------------------------------------- what you do
function load(s: Saved | null) {
  if (!s) return;
  setup = null;
  begin(s.w, s.yards);
}
function act(a: string): void {
  if (!game) return;
  const [verb, x = "", y = ""] = a.split(":");
  if (verb === "begin" && setup) {
    if (x === "first" || x === "later") {
      const w = x === "first" ? openingWorld(asked()) : fresh();
      setup = null;
      begin(w);
    } else if (x === "ahead") {
      const far = AHEAD.find((q) => q.id === y);
      if (!far) return;
      const w = fresh(), rand = makeRng(w.seed ^ 77);
      play(w, far.days, "careful", () => rand.next());
      setup = null;
      begin(w);
      game!.act("open:home");
    } else setupAct(setup, a.slice(6));
    return;
  }
  if (verb === "title") {
    keep(true);
    setup = newSetup();
    return;
  }
  if (verb === "sound") return void (quiet = x === "off");
  if (verb === "save") return void keeper.put(`slot${x}`, saved(game.w, game.yards, Date.now())).then(() => show(true));
  if (verb === "load") return load(keeper.get(x === "auto" ? "auto" : `slot${x}`));
  if (verb === "export") return post({ type: "file", name: "2187.json", text: JSON.stringify(saved(game.w, game.yards, Date.now())) });
  if (!setup) game.act(a);
  // the day it happened is over: months go by, and this is where it starts
  if (game.w.opening?.over) {
    const next = newWorld(afterwards(game.w.opening));
    if (game.w.flags.hands) next.flags.hands = game.w.flags.hands; // whoever's played that needn't be shown again
    begin(next);
  }
}

self.onmessage = async (e: MessageEvent<ToGame>) => {
  const m = e.data;
  if (m.type === "load") {
    try {
      const [nav, raw] = await Promise.all([readNav(m.nav), fetch(m.map).then((r) => (r.ok ? (r.json() as Promise<RawMap>) : null)), keeper.wake()]);
      map = raw && readMap(raw);
      town = new Town(nav, Object.values(GROUNDS));
      const auto = keeper.get("auto");
      if (auto) begin(auto.w, auto.yards);
      else begin(fresh({ seed: 4 }));
      post({ type: "ready" });
    } catch (err) {
      return post({ type: "error", message: err instanceof Error ? err.message : String(err) });
    }
    wind();
  } else if (m.type === "rest") {
    resting = m.on;
    if (resting) keep(true);
    return wind();
  } else if (!game) return;
  else if (m.type === "eye") {
    game.see(m.box, m.level);
    return void moment();
  } else if (m.type === "act") {
    act(m.act);
    owed = performance.now();
  }
  else if (m.type === "touch") {
    if (!setup) game.touch(m.x, m.y, m.level, m.reach, m.ask);
  } else if (m.type === "bring") load(readSaved(m.text));
  show(true);
  listen();
  moment();
};
