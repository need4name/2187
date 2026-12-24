// Joins the game together on screen: the touches, the camera, the tiles, the game's own worker and the painter.
// The rules live in the worker; this only shows what it says and passes on what you do.
import scene from "../content/street/bromsgrove.json";
import { Camera, settle, type Edges, type LevelN, type Standing } from "../map/camera";
import { listen } from "../map/gestures";
import { TileStore } from "../map/tileStore";
import type { Act } from "./game";
import { HOME } from "./home";
import { upTo } from "./lines";
import type { FromStreet, Shown, ToStreet } from "./messages";
import { Painter } from "./paint";
import { Playback, type Between } from "./playback";
import { R } from "./rules";

const NEAR_SIGN = 16; // points from the middle of a place's sign that still count as touching it
const NEAR_POINTER = 32;
const NEAR_HEAD = 24; // points from a leader's head on the map
const GLIDE = 0.6; // seconds the view takes to settle
const AHEAD = 13; // map units of the way ahead it looks to
const STILL = 0.55; // standing, they can be anywhere in this much of the free part before the view moves
/** The zoom levels (bible 9.7): out on the street with them, home, and from here on you're looking on from above. */
const STREET: LevelN = 2, YARD: LevelN = 3;
const SPARE = 16; // points to spare round everything a wide view has to fit in
const inside = (ring: number[], x: number, y: number) => {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if (ring[i + 1] > y !== ring[j + 1] > y && x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) c = !c;
  return c;
};
/** The box round the wall, and the place in the middle of it. */
const CAMP = { x0: Math.min(...HOME.ring.map((p) => p[0])), y0: Math.min(...HOME.ring.map((p) => p[1])), x1: Math.max(...HOME.ring.map((p) => p[0])), y1: Math.max(...HOME.ring.map((p) => p[1])) };
const middle = (b: typeof CAMP): [number, number] => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];

export interface Told {
  ready(credit: string): void;
  shown(s: Shown): void;
  /** looking on from above, or down among them */
  above(on: boolean): void;
  error(message: string): void;
}

/** What the view holds on to until you drag it somewhere else: home, a plan (home and the place you'd send them), or them. */
type Holding = "home" | "plan" | "them" | null;

export class StreetEngine {
  private cam = new Camera();
  private play = new Playback();
  private tiles: TileStore;
  private street = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  private painter: Painter;
  private pointer: [number, number] | null = null;
  private holding: Holding = "home";
  private going = { x: 0, y: 0 }; // how fast the view is moving, in map units a second
  private ready = false;
  private frame = 0;
  private last = 0;
  private stops: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, urls: { map: string; nav: string }, private tell: Told) {
    const asked = new URLSearchParams(location.search), { cam } = this;
    cam.level = YARD;
    this.tiles = new TileStore(urls.map, {
      ready: (m) => {
        cam.mapW = m.w;
        cam.mapH = m.h;
        // a link can ask for one place at one level
        const n = Number(asked.get("level"));
        if (n >= 1 && n <= 5) cam.level = n as LevelN;
        if (asked.has("x") && asked.has("y")) {
          this.holding = null;
          cam.look(Number(asked.get("x")), Number(asked.get("y")));
        } else this.hold(this.holding);
        this.ready = true;
        tell.ready(m.credit);
        this.level(cam.level);
        this.wake();
      },
      tile: () => this.wake(),
      error: (message) => tell.error(`The map didn't load: ${message}`),
    });
    this.painter = new Painter(canvas.getContext("2d", { alpha: false })!, this.tiles);
    this.street.onmessage = (e: MessageEvent<FromStreet>) => this.hear(e.data);
    this.send({ type: "load", url: urls.nav });

    const size = new ResizeObserver(() => this.resize());
    size.observe(canvas);
    const away = () => this.send({ type: "rest", on: document.hidden });
    document.addEventListener("visibilitychange", away);
    this.stops = [
      () => size.disconnect(),
      () => document.removeEventListener("visibilitychange", away),
      listen(canvas, {
        drag: (dx, dy) => {
          this.holding = null;
          this.going = { x: 0, y: 0 };
          cam.look(cam.x - dx * cam.unitsPerPoint, cam.y - dy * cam.unitsPerPoint);
          this.wake();
        },
        dragged: () => this.wake(),
        zoom: (closer, x, y) => {
          const to = cam.level + (closer ? -1 : 1);
          if (to < 1 || to > 5) return;
          cam.jump(to as LevelN, x, y);
          if (this.holding !== "them") this.holding = null;
          this.going = { x: 0, y: 0 };
          this.level(cam.level);
          this.wake();
        },
        tap: (x, y) => this.go(x, y, "tap"),
        hold: (x, y) => this.go(x, y, "ask"),
      }),
    ];
    this.resize();
  }

  private send(m: ToStreet) {
    this.street.postMessage(m);
  }
  /** You pressed something on the interface. */
  act(act: Act) {
    if (this.out && act.do !== "wait" && act.do !== "stop") this.holding = "them";
    this.send({ type: "act", act });
  }
  /** The interface covers this much along each side, and what it says stands on the rest for now. What the view is
   *  looking at stays in the middle of what's left. */
  cover(edges: Edges, standing: Standing) {
    this.cam.covered = edges;
    this.cam.standing = standing;
    // a plan has to fit in what's left; anything else it's holding on to glides back to the middle
    if (this.holding === "plan") this.hold("plan");
    this.wake();
  }
  /** Down to your people, wherever they are. */
  lookAtThem() {
    this.hold("them", Math.min(this.cam.level, STREET) as LevelN);
  }
  lookHome() {
    this.hold("home", YARD);
  }

  private get out() {
    return (this.play.latest?.people.length ?? 0) > 0;
  }
  /** Tell the rest which level you're at: time runs faster while you look on from above. */
  private level(n: LevelN) {
    const on = n >= YARD;
    this.send({ type: "above", on });
    this.tell.above(on);
  }
  /** Go straight to a view and hold on to it. */
  private hold(what: Holding, level: LevelN = this.cam.level) {
    const { cam } = this, was = cam.level;
    this.holding = what;
    this.going = { x: 0, y: 0 };
    cam.level = level;
    if (what === "plan") {
      const b = this.planned();
      if (b) cam.level = cam.levelFor(b.x1 - b.x0, b.y1 - b.y0, SPARE, YARD);
    }
    const latest = this.play.latest, lead = latest?.people[0];
    // jumping to people who are standing: put them in the very middle, not just in sight
    const found = what === "them" && lead && latest.mode !== "walking" && (cam.level !== was || !cam.shows(lead.x, lead.y));
    const to = found ? cam.centre(lead.x, lead.y) : latest || what === "home" ? this.aim(latest ? { a: latest, b: latest, u: 1 } : null) : null;
    if (to) cam.look(...to);
    if (cam.level !== was) this.level(cam.level);
    this.wake();
  }
  /** The box round home and the place you'd send them. */
  private planned(id = this.play.latest?.plan?.place): typeof CAMP | null {
    const at = scene.places.find((p) => p.id === id)?.signAt;
    return at ? { x0: Math.min(CAMP.x0, at[0]), y0: Math.min(CAMP.y0, at[1]), x1: Math.max(CAMP.x1, at[0]), y1: Math.max(CAMP.y1, at[1]) } : null;
  }

  private hear(m: FromStreet) {
    if (m.type === "error") return this.tell.error(`The walking map didn't load: ${m.message}`);
    const s = m.shown, was = this.play.latest;
    this.play.add(s);
    this.tiles.learn(s.known);
    this.tell.shown(s);
    const out = s.people.length > 0, wasOut = (was?.people.length ?? 0) > 0;
    if (!was || was.game !== s.game) {
      if (was || this.holding) this.hold(out ? "them" : "home", was ? (out ? STREET : YARD) : this.cam.level);
    } else if (out && !wasOut) this.hold("them", STREET);
    else if (!out && wasOut) this.hold("home", YARD);
    else if (s.mode === "planning" && was.mode !== "planning") this.hold("plan");
    else if (s.mode !== "planning" && was.mode === "planning") this.hold("home", YARD);
    // whenever they stop because of something, make sure you can see them
    else if (out && was.running && !s.running && s.said) {
      if (this.cam.level >= YARD) this.lookAtThem();
      else this.holding = "them";
    }
    this.lookOut(s);
    this.wake();
  }
  /** Have the tiles ready for wherever you're likely to look next. */
  private lookOut(s: Shown) {
    if (s.people.length > 0 || !this.ready) return;
    const plan = this.planned(scene.places[0].id)!, [x, y] = middle(plan);
    this.tiles.soon(this.cam, [
      { level: this.cam.levelFor(plan.x1 - plan.x0, plan.y1 - plan.y0, SPARE, YARD), x, y },
      { level: STREET, x: HOME.gate[0], y: HOME.gate[1] },
    ]);
  }

  /** A touch on the map: the pointer back to your people, a place with a sign, or just somewhere to go. */
  private go(px: number, py: number, how: "tap" | "ask") {
    const s = this.play.latest, { cam } = this;
    if (!s) return;
    const lead = s.people[0], near = (at: [number, number] | null, d: number) => at !== null && Math.hypot(px * cam.dpr - at[0], py * cam.dpr - at[1]) < d * cam.dpr;
    if (near(this.pointer, NEAR_POINTER)) return lead ? this.hold("them") : this.lookHome();
    let [x, y] = cam.toMap(px, py);
    const place = scene.places.find((p) => inside(p.outline, x, y) || Math.hypot(p.signAt[0] - x, p.signAt[1] - y) < NEAR_SIGN * cam.unitsPerPoint);
    if (!lead) {
      if (place) this.send({ type: "act", act: { do: "plan", place: place.id } });
      return;
    }
    if (cam.level > YARD && near(cam.toScreen(lead.x, lead.y), NEAR_HEAD)) return this.lookAtThem();
    if (place) [x, y] = place.stand;
    this.holding = cam.shows(lead.x, lead.y) ? "them" : null;
    this.send({ type: "act", act: { do: how, x, y } });
  }

  private resize() {
    const { canvas, cam } = this;
    cam.dpr = window.devicePixelRatio || 1;
    cam.W = canvas.width = Math.max(1, Math.round(canvas.clientWidth * cam.dpr));
    cam.H = canvas.height = Math.max(1, Math.round(canvas.clientHeight * cam.dpr));
    if (this.holding) this.hold(this.holding);
    this.wake();
  }
  private wake() {
    if (this.frame || !this.ready || !this.play.latest) return; // nothing to see until both the map and the street are there
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  }
  private draw = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)), { cam } = this;
    this.last = now;
    this.frame = 0;
    const p = this.play.now(dt);
    let more = p?.more ?? false;
    if (p && this.holding && this.keepUp(p.show, dt)) more = true;
    this.pointer = this.painter.draw(cam, p?.show ?? null).pointer;
    if (more) this.frame = requestAnimationFrame(this.draw);
  };

  /** Where the view should be looking for what it's holding on to: a little ahead of them while they walk; standing, only
   *  if they're not in the middle part. */
  private aim(show: Between | null): [number, number] | null {
    const { cam, holding } = this;
    if (holding === "home") return cam.centre(...middle(CAMP));
    if (holding === "plan") {
      const b = this.planned();
      return b && cam.centre(...middle(b));
    }
    if (holding !== "them" || !show || show.b.people.length === 0) return null;
    const { a, b, u } = show, q = b.people[0], p = a.people[0] ?? q, x = p.x + (q.x - p.x) * u, y = p.y + (q.y - p.y) * u;
    if (b.mode !== "walking" || !b.pace || b.way.length <= 2 || cam.level > YARD) return cam.within(x, y, STILL);
    // the view lags by as far as they get in the time it takes to settle, so look that much further on
    const end = upTo(b.way, AHEAD + R.speed[b.pace] * R.screenSpeed * GLIDE), f = cam.free, k = cam.apu * cam.s;
    const most = (d: number, size: number) => Math.max(-0.2 * size, Math.min(0.2 * size, d * k)) / k;
    return [x + most(end[end.length - 2] - q.x, f.w), y + most(end[end.length - 1] - q.y, f.h)];
  }
  /** Bring the view along with whatever it's holding on to. */
  private keepUp(show: Between, dt: number): boolean {
    const { cam, going } = this, to = this.aim(show);
    if (!to) return false;
    const [nx, vx] = settle(cam.x, going.x, to[0], GLIDE, dt), [ny, vy] = settle(cam.y, going.y, to[1], GLIDE, dt);
    cam.look(nx, ny);
    this.going = { x: vx, y: vy };
    return Math.hypot(to[0] - nx, to[1] - ny) > 0.05 || Math.hypot(vx, vy) > 0.05;
  }

  close() {
    for (const stop of this.stops) stop();
    if (this.frame) cancelAnimationFrame(this.frame);
    this.ready = false;
    this.tiles.close();
    this.street.terminate();
  }
}
