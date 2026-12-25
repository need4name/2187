// Joins the game to the screen: the touches, the camera, the tiles, the game's own worker and the painter. Nothing is
// decided here; it shows what the worker says and passes on what's touched.
import { Camera, settle, type Edges, type LevelN, type Standing } from "../map/camera";
import { listen } from "../map/gestures";
import type { Look } from "../people/portrait";
import { R } from "../street/rules";
import type { Air, Cue } from "../tell/heard";
import type { View } from "../tell/view";
import { Board } from "./board";
import type { Aim, FromGame, ToGame } from "./messages";
import { Painter } from "./paint";
import { Playback, type Between } from "./playback";
import { TileStore } from "./tileStore";

const REACH = 20; // points round something small that still count as touching it
const NEAR_POINTER = 32, GLIDE = 0.6, STILL = 0.55, SPARE = 16;

export interface Told {
  ready(credit: string): void;
  view(v: View, looks: Record<string, Look>): void;
  level(n: LevelN): void;
  sound(cues: Cue[]): void;
  air(air: Air): void;
  file(name: string, text: string): void;
  error(message: string): void;
}

export class GameEngine {
  private cam = new Camera();
  private play = new Playback();
  private tiles: TileStore;
  private worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  private painter: Painter;
  private board = new Board();
  private ink: CanvasRenderingContext2D;
  private looks: Record<string, Look> = {};
  private pointer: [number, number] | null = null;
  private aim: Aim | null = null;
  /** keeping the view where it was asked to be, until it's dragged somewhere else */
  private holding = true;
  private speed = { x: 0, y: 0 };
  private mapped = false;
  private frame = 0;
  private last = 0;
  private eyed = "";
  private stops: (() => void)[] = [];
  private mode: View["mode"] = "title";

  constructor(private canvas: HTMLCanvasElement, urls: { map: string; nav: string }, private tell: Told) {
    const { cam } = this;
    cam.level = 3;
    this.tiles = new TileStore(urls.map, {
      ready: (m) => {
        cam.mapW = m.w;
        cam.mapH = m.h;
        this.mapped = true;
        tell.ready(m.credit);
        if (this.aim) this.look(this.aim, false);
        this.wake();
      },
      tile: () => this.wake(),
      error: (message) => tell.error(`The map didn't load: ${message}`),
    });
    this.ink = canvas.getContext("2d", { alpha: false })!;
    this.painter = new Painter(this.ink, this.tiles);
    this.worker.onmessage = (e: MessageEvent<FromGame>) => this.hear(e.data);
    this.send({ type: "load", nav: new URL(urls.nav, location.href).href, map: new URL(urls.map, location.href).href });

    const size = new ResizeObserver(() => this.resize());
    size.observe(canvas);
    const away = () => {
      this.send({ type: "rest", on: document.hidden });
      if (!document.hidden) this.wake();
    };
    document.addEventListener("visibilitychange", away);
    this.stops = [
      () => size.disconnect(),
      () => document.removeEventListener("visibilitychange", away),
      listen(canvas, {
        drag: (dx, dy) => {
          if (this.board.on) {
            this.board.drag(dx, dy, cam);
            return this.wake();
          }
          this.holding = false;
          this.speed = { x: 0, y: 0 };
          cam.look(cam.x - dx * cam.unitsPerPoint, cam.y - dy * cam.unitsPerPoint);
          this.wake();
        },
        dragged: () => this.wake(),
        zoom: (closer, x, y) => {
          if (this.board.on) return;
          const to = cam.level + (closer ? -1 : 1);
          if (to < 1 || to > 5) return;
          cam.jump(to as LevelN, x, y);
          if (!this.aim?.follow) this.holding = false;
          this.speed = { x: 0, y: 0 };
          tell.level(cam.level);
          this.wake();
        },
        tap: (x, y) => this.touch(x, y, false),
        hold: (x, y) => this.touch(x, y, true),
      }),
    ];
    this.resize();
  }

  private send(m: ToGame) {
    this.worker.postMessage(m);
  }
  /** Something on the interface was pressed. */
  act(act: string) {
    if (act) this.send({ type: "act", act });
  }
  bring(text: string) {
    this.send({ type: "bring", text });
  }
  /** The interface covers this much along each side, and what it says stands on the rest for now. */
  cover(edges: Edges, standing: Standing) {
    const { cam } = this, was = JSON.stringify([cam.covered, cam.standing]);
    if (was === JSON.stringify([edges, standing])) return;
    cam.covered = edges;
    cam.standing = standing;
    if (this.aim && this.holding) this.look(this.aim, true);
    this.wake();
  }
  closer() {
    const { cam } = this;
    if (cam.level > 1) cam.jump((cam.level - 1) as LevelN, canvasMiddle(this.canvas)[0], canvasMiddle(this.canvas)[1]);
    this.wake();
  }

  private hear(m: FromGame) {
    const { painter } = this, { scene } = painter;
    switch (m.type) {
      case "error":
        return this.tell.error(`The game didn't load: ${m.message}`);
      case "ready":
        return;
      case "sound":
        return this.tell.sound(m.cues);
      case "air":
        return this.tell.air(m.air);
      case "file":
        return this.tell.file(m.name, m.text);
      case "inside":
        this.board.show(m.floor);
        break;
      case "scenery":
        scene.scenery = m.scenery;
        scene.signs = m.signs;
        this.tiles.dress(m.scenery);
        break;
      case "routes":
        scene.routes = m.routes;
        scene.plan = m.plan;
        scene.stakes = m.stakes;
        break;
      case "moment":
        this.play.add(m.moment);
        break;
      case "view": {
        const v = m.view;
        this.looks = scene.looks = this.board.looks = { ...this.looks, ...m.looks };
        this.mode = v.mode;
        scene.night = v.dark;
        scene.dawn = v.dawn;
        scene.dusk = v.dusk;
        scene.still = v.days !== null;
        scene.follow = m.aim.follow;
        this.tell.view(v, this.looks);
        if (m.aim.n !== this.aim?.n) {
          this.holding = true;
          this.look(m.aim, false);
        }
      }
    }
    this.wake();
  }
  /** Bring the view to where it's been asked to look: straight there, or gliding if it's nearly there already. */
  private look(aim: Aim, glide: boolean) {
    const { cam } = this, [x0, y0, x1, y1] = aim.box, was = cam.level;
    this.aim = aim;
    this.speed = { x: 0, y: 0 };
    if (!this.mapped) return;
    // somebody speaking up doesn't send the view higher: it only moves over to leave them room
    const wide = x1 - x0 > 4 || y1 - y0 > 4, level = !wide ? aim.nearest : glide && this.mode === "asked" ? was : cam.levelFor(x1 - x0, y1 - y0, SPARE, aim.nearest);
    if (!glide || wide) cam.level = level;
    if (!glide || cam.level !== was) cam.look(...cam.centre((x0 + x1) / 2, (y0 + y1) / 2));
    if (cam.level !== was) this.tell.level(cam.level);
    this.wake();
  }

  private touch(px: number, py: number, ask: boolean) {
    const { cam } = this, d = cam.dpr;
    if (this.board.on) {
      const on = this.board.hit(px, py, cam);
      if (on) this.act(`in:tap:${on.tile}${on.door === null ? "" : `:${on.door}`}`);
      return;
    }
    if (this.pointer && Math.hypot(px * d - this.pointer[0], py * d - this.pointer[1]) < NEAR_POINTER * d) {
      this.holding = true;
      if (this.aim) this.look(this.aim, false);
      return;
    }
    const [x, y] = cam.toMap(px, py);
    // walking somewhere they can be seen going to keeps the view with them
    if (this.aim?.follow) this.holding = true;
    this.send({ type: "touch", x, y, level: cam.level, reach: REACH * cam.unitsPerPoint, ask });
  }

  private resize() {
    const { canvas, cam } = this;
    cam.dpr = window.devicePixelRatio || 1;
    cam.W = canvas.width = Math.max(1, Math.round(canvas.clientWidth * cam.dpr));
    cam.H = canvas.height = Math.max(1, Math.round(canvas.clientHeight * cam.dpr));
    if (this.aim && this.holding) this.look(this.aim, false);
    this.wake();
  }
  private wake() {
    if (this.frame || !this.mapped || !this.play.latest) return; // nothing to see until both the map and the game are there
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  }
  private draw = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)), { cam } = this;
    this.last = now;
    this.frame = 0;
    if (this.board.on) {
      this.play.now(dt);
      if (this.board.draw(this.ink, cam, dt)) this.frame = requestAnimationFrame(this.draw);
      this.canvas.dataset.board = this.board.where; // so an automatic player knows where to touch
      return;
    }
    const p = this.play.now(dt);
    let more = p?.more ?? false;
    if (p && this.holding && this.keepUp(p.show, dt)) more = true;
    this.pointer = this.painter.draw(cam, p?.show ?? null, p && !this.holding && this.mode !== "title" ? this.lookedAt(p.show) : null).pointer;
    this.seen();
    if (more) this.frame = requestAnimationFrame(this.draw);
    // rain goes on falling on a town where nothing else is happening, but it doesn't need every frame there is
    else if (this.painter.weather && !document.hidden) this.drip ||= window.setTimeout(() => {
      this.drip = 0;
      this.wake();
    }, 60);
  };
  private drip = 0;
  /** Tell the worker what's on screen, so it needn't work out what isn't. */
  private seen() {
    const { cam } = this, [x0, y0] = cam.toMap(0, 0), [x1, y1] = cam.toMap(cam.W / cam.dpr, cam.H / cam.dpr), box = [x0, y0, x1, y1].map((v) => Math.round(v / 20) * 20) as [number, number, number, number], sign = `${box}|${cam.level}`;
    if (sign === this.eyed) return;
    this.eyed = sign;
    this.send({ type: "eye", box, level: cam.level });
  }
  private lead({ a, b, u }: Between): { x: number; y: number } | null {
    const id = this.aim?.follow, g = id ? b.out.find((q) => q.id === id) : null;
    if (!g) return null;
    const was = a.out.find((q) => q.id === id) ?? g;
    return { x: was.x + (g.x - was.x) * u, y: was.y + (g.y - was.y) * u };
  }
  /** What the pointer at the edge points back to. */
  private lookedAt(show: Between): { x: number; y: number } | null {
    const lead = this.lead(show);
    if (lead) return lead;
    const home = this.painter.scene.scenery.camps.find((c) => c.id === "home");
    return home ? { x: home.middle[0], y: home.middle[1] } : null;
  }
  /** Bring the view along: a little ahead of a group on foot, or just keeping one in sight from above. */
  private keepUp(show: Between, dt: number): boolean {
    const { cam, speed, aim } = this;
    if (!aim) return false;
    const [x0, y0, x1, y1] = aim.box, lead = this.lead(show), foot = show.b.foot;
    let to: [number, number];
    if (lead && foot && foot.id === aim.follow && cam.level <= 3) {
      if (!foot.pace || foot.way.length < 4) to = cam.within(lead.x, lead.y, STILL);
      else {
        // look a little further along the way they're going
        let x = lead.x, y = lead.y, left = 13 + R.speed[foot.pace] * R.screenSpeed * GLIDE;
        for (let i = 2; i + 1 < foot.way.length && left > 0; i += 2) {
          const dx = foot.way[i] - x, dy = foot.way[i + 1] - y, long = Math.hypot(dx, dy), go = Math.min(1, left / Math.max(0.01, long));
          x += dx * go;
          y += dy * go;
          left -= long;
        }
        const f = cam.free, k = cam.apu * cam.s, most = (d: number, size: number) => Math.max(-0.2 * size, Math.min(0.2 * size, d * k)) / k, c = cam.centre(lead.x, lead.y);
        to = [c[0] + most(x - lead.x, f.w), c[1] + most(y - lead.y, f.h)];
      }
    } else if (lead) to = cam.level <= 3 ? cam.centre(lead.x, lead.y) : cam.within(lead.x, lead.y, 0.8);
    else to = cam.centre((x0 + x1) / 2, (y0 + y1) / 2);
    const [nx, vx] = settle(cam.x, speed.x, to[0], GLIDE, dt), [ny, vy] = settle(cam.y, speed.y, to[1], GLIDE, dt);
    cam.look(nx, ny);
    this.speed = { x: vx, y: vy };
    return Math.hypot(to[0] - nx, to[1] - ny) > 0.05 || Math.hypot(vx, vy) > 0.05;
  }

  close() {
    for (const stop of this.stops) stop();
    if (this.frame) cancelAnimationFrame(this.frame);
    clearTimeout(this.drip);
    this.mapped = false;
    this.tiles.close();
    this.worker.terminate();
  }
}
const canvasMiddle = (c: HTMLCanvasElement): [number, number] => [c.clientWidth / 2, c.clientHeight / 2];
