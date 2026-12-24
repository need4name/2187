// Keeps the street going away from the screen's own thread: the walking map, the rules and the clock live here. The
// screen says what you did; this sends back each moment as it comes.
import { decodeNav, type Nav } from "../walk/nav";
import { act, seen, tick, type Game } from "./game";
import type { FromStreet, Shown, ToStreet } from "./messages";
import { openingScene } from "./opening";
import { lineAhead } from "./plan";
import { R } from "./rules";
import { restOf } from "../walk/walker";

const EVERY = (R.tick / R.screenSpeed) * 1000; // thousandths of a second between steps
const post = (m: FromStreet) => (self as unknown as Worker).postMessage(m);

let nav: Nav | null = null;
let game: Game | null = null;
let games = 0;
let timer = 0;
let due = 0;
let resting = false;

/** The walking map file is gzipped; un-gzip it unless the server already did. */
async function readNav(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`could not load the walking map (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const running = (g: Game) => g.mode === "walking" || g.mode === "waiting";

function show(g: Game): Shown {
  const s = g.street, going = g.order?.going ?? null;
  return {
    step: g.steps,
    game: games,
    mode: g.mode,
    running: running(g),
    clock: s.clock,
    pace: g.mode === "walking" && going ? going.pace : null,
    low: going?.pace === "creep",
    people: s.people.map((p) => ({ who: p.who, x: p.x, y: p.y, walked: p.walked, left: p.left, moving: p.moving && g.mode === "walking" })),
    dead: s.dead.filter((d) => seen(s, d)).map((d) => ({ id: d.id, x: d.x, y: d.y, walked: d.walked, left: d.left, after: d.mood === "after", walks: d.walks, rags: d.rags, hair: d.hair })),
    known: s.nests.filter((n) => n.known && n.asleep > 0).map((n) => n.id),
    way: going ? restOf(going.walk, going.at) : [],
    line: g.tags && going ? lineAhead(s, going) : [],
    string: g.string,
    tags: g.tags,
    best: g.best,
    said: g.said,
  };
}

function fresh(): Game {
  games++;
  return openingScene(nav!);
}

/** Start or stop the clock to suit what's going on. */
function keepTime() {
  const on = game !== null && running(game) && !resting;
  if (on && !timer) {
    due = performance.now() + EVERY;
    timer = self.setInterval(beat, EVERY);
  } else if (!on && timer) {
    clearInterval(timer);
    timer = 0;
  }
}

function beat() {
  const now = performance.now();
  // catch up if a step ran late, but never by more than a few: better slow than a jump
  if (now - due > EVERY * 4) due = now - EVERY * 4;
  while (due <= now && game && nav && running(game)) {
    game = tick(game, nav);
    due += EVERY;
    post({ type: "shown", shown: show(game) });
  }
  keepTime();
}

self.onmessage = async (e: MessageEvent<ToStreet>) => {
  const m = e.data;
  if (m.type === "load") {
    try {
      nav = decodeNav(await readNav(m.url));
      game = fresh();
      post({ type: "shown", shown: show(game) });
    } catch (err) {
      post({ type: "error", message: err instanceof Error ? err.message : String(err) });
    }
  } else if (m.type === "rest") {
    resting = m.on;
    keepTime();
  } else if (nav && game) {
    game = act(game, nav, m.act, fresh);
    post({ type: "shown", shown: show(game) });
    keepTime();
  }
};
