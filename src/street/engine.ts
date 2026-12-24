// Joins the street together on screen: the touches, the camera, the tiles, the street's own worker and the painter.
// The rules live in the worker; this only shows what it says and passes on what you do.
import scene from "../content/street/bromsgrove.json";
import { Camera, settle, type Edges, type Standing } from "../map/camera";
import { listen } from "../map/gestures";
import { TileStore } from "../map/tileStore";
import type { Act } from "./game";
import { upTo } from "./lines";
import type { FromStreet, Shown, ToStreet } from "./messages";
import { Painter } from "./paint";
import { Playback, type Between } from "./playback";
import { R } from "./rules";

const NEAR_SIGN = 16; // points from the middle of a place's sign that still count as touching it
const NEAR_POINTER = 32;
const GLIDE = 0.6; // seconds the view takes to settle
const AHEAD = 13; // map units of the way ahead it looks to
const STILL = 0.55; // standing, they can be anywhere in this much of the free part before the view moves
const inside = (ring: number[], x: number, y: number) => {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if (ring[i + 1] > y !== ring[j + 1] > y && x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) c = !c;
  return c;
};

export interface Told {
  ready(credit: string): void;
  shown(s: Shown): void;
  error(message: string): void;
}

export class StreetEngine {
  private cam = new Camera();
  private play = new Playback();
  private tiles: TileStore;
  private street = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  private painter: Painter;
  private pointer: [number, number] | null = null;
  /** the view keeps up with them, once they've set off, until you drag it away */
  private following = false;
  private going = { x: 0, y: 0 }; // how fast the view is moving, in map units a second
  private ready = false;
  private frame = 0;
  private last = 0;
  private stops: (() => void)[] = [];

  constructor(private canvas: HTMLCanvasElement, urls: { map: string; nav: string }, private tell: Told) {
    const asked = new URLSearchParams(location.search), { cam } = this;
    if (asked.get("level") === "1") cam.level = 1;
    this.tiles = new TileStore(urls.map, {
      ready: (m) => {
        cam.mapW = m.w;
        cam.mapH = m.h;
        cam.look(Number(asked.get("x") ?? scene.lookAt[0]), Number(asked.get("y") ?? scene.lookAt[1]));
        this.ready = true;
        tell.ready(m.credit);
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
          this.following = false;
          this.going = { x: 0, y: 0 };
          cam.look(cam.x - dx * cam.unitsPerPoint, cam.y - dy * cam.unitsPerPoint);
          this.wake();
        },
        dragged: () => this.wake(),
        zoom: (closer, x, y) => {
          if (cam.level === (closer ? 1 : 2)) return;
          cam.jump(closer ? 1 : 2, x, y);
          this.going = { x: 0, y: 0 };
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
    if (act.do !== "wait" && act.do !== "stop") this.following = true;
    this.send({ type: "act", act });
  }
  /** The interface covers this much along each side, and what it says stands on the rest for now. What the view is
   *  looking at stays in the middle of what the sides leave. */
  cover(edges: Edges, standing: Standing) {
    this.cam.covered = edges;
    this.cam.standing = standing;
    this.wake();
  }
  /** Look back to your people. */
  lookBack() {
    this.following = true;
    this.wake();
  }

  private hear(m: FromStreet) {
    if (m.type === "error") return this.tell.error(`The walking map didn't load: ${m.message}`);
    const s = m.shown, was = this.play.latest;
    this.play.add(s);
    this.tiles.learn(s.known);
    // whenever they stop because of something, make sure you can see them
    if ((was && was.game !== s.game) || (was?.running && !s.running && s.said)) this.following = true;
    this.tell.shown(s);
    this.wake();
  }

  /** A touch on the map: the pointer back to your people, a place with a sign, or just somewhere to go. */
  private go(px: number, py: number, how: "tap" | "ask") {
    const s = this.play.latest, { cam } = this;
    if (!s) return;
    if (this.pointer && Math.hypot(px * cam.dpr - this.pointer[0], py * cam.dpr - this.pointer[1]) < NEAR_POINTER * cam.dpr) return this.lookBack();
    let [x, y] = cam.toMap(px, py);
    const near = NEAR_SIGN * cam.unitsPerPoint;
    const place = scene.places.find((p) => inside(p.outline, x, y) || Math.hypot(p.signAt[0] - x, p.signAt[1] - y) < near);
    if (place) [x, y] = place.stand;
    this.following = cam.shows(s.people[0].x, s.people[0].y);
    this.send({ type: "act", act: { do: how, x, y } });
  }

  private resize() {
    const { canvas, cam } = this;
    cam.dpr = window.devicePixelRatio || 1;
    cam.W = canvas.width = Math.max(1, Math.round(canvas.clientWidth * cam.dpr));
    cam.H = canvas.height = Math.max(1, Math.round(canvas.clientHeight * cam.dpr));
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
    if (p && this.following && this.keepUp(p.show, dt)) more = true;
    this.pointer = this.painter.draw(cam, p?.show ?? null).pointer;
    if (more) this.frame = requestAnimationFrame(this.draw);
  };

  /** Bring the view along with them: a little ahead while they walk; standing, only if they're not in the middle part. */
  private keepUp({ a, b, u }: Between, dt: number): boolean {
    const { cam, going } = this, p = a.people[0], q = b.people[0], x = p.x + (q.x - p.x) * u, y = p.y + (q.y - p.y) * u;
    let to: [number, number];
    if (b.mode === "walking" && b.pace && b.way.length > 2) {
      // the view lags by as far as they get in the time it takes to settle, so look that much further on
      const end = upTo(b.way, AHEAD + R.speed[b.pace] * R.screenSpeed * GLIDE), f = cam.free, k = cam.apu * cam.s;
      const most = (d: number, size: number) => Math.max(-0.2 * size, Math.min(0.2 * size, d * k)) / k;
      to = [x + most(end[end.length - 2] - q.x, f.w), y + most(end[end.length - 1] - q.y, f.h)];
    } else to = cam.within(x, y, STILL);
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
