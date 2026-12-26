// The floor of a building on screen, in place of the map: one solid slab on a dark ground, at the interface's own pixel
// (or bigger, where there's room). What they can see from where they are is in full colour, what they've seen is the way
// they remember it, and the rest is dark. Before you say yes, the way they'd go is dotted in gold and a dashed line goes
// round everybody who'd hear. Put together small, in art pixels, then blown up whole, like the map.
import type { Art } from "../art/pixels";
import type { Tint } from "../camp/look";
import { scarfOf, tinted } from "../camp/tint";
import type { Camera } from "../map/camera";
import { col, darker } from "../map/palette";
import { gridOf, sound, straight } from "../inside/floor";
import { deadAt, machineAt, personAt, warmth, type Pose } from "../inside/figures";
import { corner, EDGE, gilded, paintFloor, paintPile, paintThing, sizeOf, T, TOP, type Sprite } from "../inside/paint";
import type { Beat } from "../inside/types";
import { dressOf, type Dress, type Figure } from "../people/figure";
import type { Look } from "../people/portrait";
import { remembered } from "../street/marks";
import { N } from "../world/content";
import type { Floor } from "./messages";
import { anyDress } from "./paint";

const NEVER = col("ink:2"), GROUND = "rgb(28,23,20)", GOLD = col("gold:3"), GOLD_LIT = col("gold:4"), GOLD_DARK = col("gold:0"), PALE = col("dust:5"), RED = col("red:3"), INK = col("ink:0"), CYAN = col("cyan:3");
const NEAR = 3.4; // tiles round somebody that their eyes, or their lamp, make plain
const GUARDS = ["wood:2", "dust:3", "brick:2", "rust:1"]; // never green, that's for the dead, and never blue: that's yours
/** Somebody of theirs, leaning to the colour of their camp. The red line round one that's after you stays red. */
const inCamp = (f: Figure, t?: Tint): Figure => (t ? { ...f, px: f.px.map((c) => (c >>> 24 && c !== RED ? tinted(t, c) : c)) } : f);
const RIPPLE = 0.5, FLASH = 0.2; // seconds
const DOOR_REACH = 10; // art pixels

const cache = (f: (c: number) => number) => {
  const m = new Map<number, number>();
  return (c: number) => {
    let o = m.get(c);
    if (o === undefined) m.set(c, (o = c >>> 24 ? f(c) : 0));
    return o;
  };
};
/** How a colour looks by how well it can be seen: not at all, remembered, in poor light, plainly. */
const SHADE = [() => NEVER, cache((c) => darker(remembered(c))), cache(darker), (c: number) => c];
type Level = 0 | 1 | 2 | 3;

interface Drawn extends Sprite {
  level: Level;
}
/** how much of a phone somebody talking and a row of tags take up, along the bottom, in points */
const CARDS = 210;
export class Board {
  floor: Floor | null = null;
  private ground: Art | null = null;
  private drawn = "";
  private shaded = new Uint32Array(0);
  private still: Drawn[] = [];
  /** seconds since this turn began, and since the last noise */
  private at = 9;
  private rings: { far: Float32Array; r: number; at: number; bad: boolean }[] = [];
  private image: ImageData | null = null;
  private small: CanvasRenderingContext2D | null = null;
  /** where the slab's top left corner is on screen, in screen pixels, and how big each art pixel is */
  private x = 0;
  private y = 0;
  private k = 3;
  private placed = false;
  /** how long it's been open, and what it was last fitted to: turned round, or before the screen's settled, it's put down afresh */
  private open = 0;
  private fitted = "";
  private held = true;
  looks: Record<string, Look> = {};

  get on() {
    return !!this.floor;
  }
  show(f: Floor | null) {
    const was = this.floor, same = !!was && !!f && was.id === f.id;
    this.floor = f;
    if (!f) {
      this.placed = false;
      this.open = 0;
      this.ground = null;
      this.drawn = "";
      this.rings = [];
      return;
    }
    if (!same) {
      this.placed = false;
      this.open = 0;
      this.rings = [];
      this.at = 9;
    } else if (f.turn !== was.turn) {
      this.at = 0;
      this.held = true;
      const g = gridOf(f as never), woke = f.others.some((o) => o.is === 2 || o.is === 3);
      this.rings = f.beats.filter((b) => b.is === "noise" && (b.r ?? 0) > 1.5).sort((a, b) => b.r! - a.r!).slice(0, 3).map((b) => ({ far: sound(g, b.at!, b.r! + 0.01), r: b.r!, at: 0, bad: woke }));
    } else if (f.mark.at !== was.mark.at || String(f.middle) !== String(was.middle)) this.held = true;
    // a door somebody's gone through and shut after them this turn stands open while they do it
    const swings = same && f.turn !== was.turn ? f.beats.filter((b) => b.is === "through" || b.is === "shuts") : [];
    this.closing = swings.length ? f : null;
    this.lay(swings.length ? { ...f, doors: f.doors.map((d) => (!d.gone && swings.some((b) => b.at === d.a && b.to === d.b) ? { ...d, open: true } : d)) } : f);
    this.see(f);
  }
  private closing: Floor | null = null;
  private lay(f: Floor) {
    const sign = JSON.stringify([f.id, f.doors.map((d) => [d.open, d.gone, d.lock]), f.glass.length, f.things.map((t) => [t.what, t.x, t.y, t.look])]);
    if (sign === this.drawn) return;
    this.ground = paintFloor(f);
    this.drawn = sign;
  }
  /** Light and sight: worked out once a turn, since nobody sees anything between one step and the next. */
  private see(f: Floor) {
    const eyes = f.mates.map((m) => m.trail[m.trail.length - 1]), n = f.w * f.h, level = new Uint8Array(n);
    for (let t = 0; t < n; t++) {
      const plain = !f.dark && f.rooms[f.room[t]]?.lit;
      level[t] = f.seen[t] === 0 ? 0 : f.seen[t] === 1 ? 1 : plain || eyes.some((e) => straight(f.w, e, t) <= NEAR) ? 3 : 2;
    }
    const g = this.ground!, out = (this.shaded = new Uint32Array(g.px.length)), W = g.w;
    out.set(g.px);
    // the line of a wall belongs to whichever side of it can be seen
    const own = (x: number, y: number) => level[y * f.w + x];
    for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
      const t = ty * f.w + tx, q = f.room[t], below = ty < f.h - 1 && f.room[t + f.w] !== q ? own(tx, ty + 1) : 0, right = tx < f.w - 1 && f.room[t + 1] !== q ? own(tx + 1, ty) : 0, left = tx > 0 && f.room[t - 1] !== q ? own(tx - 1, ty) : 0;
      const x0 = tx ? EDGE + tx * T : 3, x1 = tx === f.w - 1 ? W - 3 : EDGE + (tx + 1) * T;
      for (let y = TOP + ty * T - (ty ? 0 : 6); y < TOP + (ty + 1) * T; y++) for (let x = x0; x < x1; x++) {
        const i = x - EDGE - tx * T, j = y - TOP - ty * T, l = Math.max(own(tx, ty), j >= T - 3 ? below : 0, i >= T - 2 ? right : 0, i < 2 ? left : 0);
        if (l < 3) out[y * W + x] = SHADE[l](g.px[y * W + x]);
      }
    }
    const of = (x: number, y: number, w: number, h: number): Level => {
      let l = 0;
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) l = Math.max(l, own(i, j));
      return l as Level;
    };
    this.still = [];
    for (const t of f.things) {
      const l = of(t.x, t.y, t.w, t.h), s = paintThing(t), used = f.uses.some((q) => q % f.w >= t.x && q % f.w < t.x + t.w && ((q / f.w) | 0) >= t.y && ((q / f.w) | 0) < t.y + t.h);
      if (l) this.still.push({ ...(used ? gilded(s) : s), level: used && l === 2 ? 3 : l });
    }
    for (const p of f.piles) {
      const on = p.on >= 0 ? f.things[p.on] : null, l = Math.max(level[p.at], 1) as Level;
      this.still.push({ ...paintPile(p, on, f.w, N.heavy[p.of as "food"] ?? 1), level: l === 2 ? 3 : l }); // what's worth having always catches the eye
    }
  }

  // ------------------------------------------------------------------------------------------ where it is on screen
  /** As big as there's room for: never smaller than the interface's own pixel, never more than twice it. */
  private size(cam: Camera): number {
    const f = this.floor!, { w, h } = sizeOf(f), side = cam.covered.left > 0, room = side ? { w: cam.free.w - 372 * cam.dpr, h: cam.free.h - 12 * cam.dpr } : { w: cam.free.w, h: cam.free.h - CARDS * cam.dpr };
    let k = cam.s;
    while (k + 1 <= cam.s * 2 && (k + 1) * w <= room.w && (k + 1) * h <= room.h) k++;
    return k;
  }
  private place(cam: Camera, dt: number): boolean {
    const f = this.floor!, { w, h } = sizeOf(f), side = cam.covered.left > 0, k = (this.k = this.size(cam)), W = w * k, H = h * k, free = cam.free, up = side ? 0 : cam.standing.above * cam.dpr, m = 4 * cam.dpr, room = { x0: free.x - free.w / 2, x1: free.x + free.w / 2 - (side ? 360 * cam.dpr : 0), y0: free.y - free.h / 2, y1: free.y + free.h / 2 - up };
    const at = (f.middle.length ? f.middle : [0]).map((t) => corner(f.w, t)), mid = (l: number[], most: number) => (Math.max(...l) - Math.min(...l) + T * 3) * k > most ? l[0] + T / 2 : (Math.max(...l) + Math.min(...l) + T) / 2; // both of them if they'll fit, or else what you touched
    const fitted = `${k} ${cam.W} ${cam.H} ${side}`;
    this.open += dt;
    if (fitted !== this.fitted || (this.held && this.open < 0.4)) this.placed = false;
    this.fitted = fitted;
    // it only moves if it has to: a card coming and going below shouldn't have the floor sliding about
    const fit = (long: number, a: number, b: number, focus: number, now: number, soon = 0) => {
      if (long + m * 2 <= b - a) return this.placed ? Math.max(a + m, Math.min(b - m - long, now)) : Math.max(a + m, (a + b - soon - long) / 2);
      const at = now + focus * k, slack = (b - a) * 0.22, to = this.placed ? now + Math.max(0, a + slack - at) - Math.max(0, at - b + slack) : (a + b) / 2 - focus * k;
      return Math.max(b - m - long, Math.min(a + m, to));
    };
    const x = fit(W, room.x0, room.x1, mid(at.map((p) => p[0]), room.x1 - room.x0), this.x), y = fit(H, room.y0, room.y1, mid(at.map((p) => p[1]), room.y1 - room.y0), this.y, side ? 0 : Math.max(0, CARDS * cam.dpr - up)); // it starts clear of where they'll be
    if (!this.placed) {
      this.x = x;
      this.y = y;
      this.placed = this.held = true;
      return false;
    }
    if (!this.held) return false;
    const go = 1 - Math.exp(-dt * 9);
    this.x += (x - this.x) * go;
    this.y += (y - this.y) * go;
    if (Math.hypot(x - this.x, y - this.y) < 0.6) {
      this.x = x;
      this.y = y;
      return false;
    }
    return true;
  }
  /** where it is on screen: its corner, how big its pixels are, and how many tiles across, all in screen pixels */
  get where() {
    return `${Math.round(this.x)},${Math.round(this.y)},${this.k},${this.floor!.w}`;
  }
  drag(dx: number, dy: number, cam: Camera) {
    const { w, h } = sizeOf(this.floor!), f = cam.free, edge = 90 * cam.dpr;
    this.held = false;
    this.x = Math.max(f.x - f.w / 2 + edge - w * this.k, Math.min(f.x + f.w / 2 - edge, this.x + dx * cam.dpr));
    this.y = Math.max(f.y - f.h / 2 + edge - h * this.k, Math.min(f.y + f.h / 2 - edge, this.y + dy * cam.dpr));
  }
  /** What's under a finger: a tile, and the door if it's nearer to that. */
  hit(px: number, py: number, cam: Camera): { tile: number; door: number | null } | null {
    const f = this.floor!, x = (px * cam.dpr - Math.round(this.x)) / this.k, y = (py * cam.dpr - Math.round(this.y)) / this.k, tx = Math.floor((x - EDGE) / T), ty = Math.floor((y - TOP) / T), { w, h } = sizeOf(f);
    if (x < -8 || y < -8 || x > w + 8 || y > h + 8) return null;
    const tile = Math.max(0, Math.min(f.h - 1, ty)) * f.w + Math.max(0, Math.min(f.w - 1, tx));
    let door: number | null = null, best = DOOR_REACH;
    f.doors.forEach((d, i) => {
      if (d.kind === "gap" || (!f.seen[d.a] && !f.seen[d.b])) return;
      const [ax, ay] = corner(f.w, d.a), over = d.b === d.a + f.w, far = over ? Math.hypot((x - ax - T / 2) * 0.8, y - ay - T - 4) : Math.hypot(x - ax - T, (y - ay - T / 2) * 0.8);
      if (far < best) {
        best = far;
        door = i;
      }
    });
    return { tile, door };
  }

  // ------------------------------------------------------------------------------------------ drawing it
  /** Draws it, and says whether anything's still moving. */
  draw(g: CanvasRenderingContext2D, cam: Camera, dt: number): boolean {
    const f = this.floor!;
    this.at += dt;
    if (this.closing && this.at > f.secs * 0.8) {
      this.lay(this.closing);
      this.see(this.closing);
      this.closing = null;
    }
    const ground = this.ground!, W = ground.w, H = ground.h;
    for (const r of this.rings) r.at += dt;
    this.rings = this.rings.filter((r) => r.at < RIPPLE);
    const gliding = this.place(cam, dt), u = Math.min(1, this.at / Math.max(0.01, f.secs));
    if (!this.image || this.image.width !== W || this.image.height !== H) {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      this.small = c.getContext("2d")!;
      this.image = this.small.createImageData(W, H);
    }
    const px = new Uint32Array(this.image.data.buffer);
    px.set(this.shaded);
    this.under(px, W, H);
    const all: Drawn[] = [...this.still, ...this.figures(u)].sort((a, b) => a.foot - b.foot);
    for (const s of all) stamp(px, W, H, s.art, s.x, s.y, SHADE[s.level]);
    this.over(px, W, H, u);
    this.small!.putImageData(this.image, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = false;
    g.fillStyle = GROUND;
    g.fillRect(0, 0, cam.W, cam.H);
    // one shadow, straight down
    g.fillStyle = "rgb(18,14,12)";
    g.fillRect(Math.round(this.x) + 4 * this.k, Math.round(this.y) + 6 * this.k, (W - 4) * this.k, H * this.k);
    g.drawImage(this.small!.canvas, Math.round(this.x), Math.round(this.y), W * this.k, H * this.k);
    return gliding || u < 1 || this.rings.length > 0 || this.at < FLASH + f.secs * 0.6;
  }
  /** On the floor, under everybody's feet: who'd hear, the way they'd go, and what you've touched. */
  private under(px: Uint32Array, W: number, H: number) {
    const f = this.floor!, dot = (x: number, y: number, c: number) => x >= 3 && y >= 3 && x < W - 3 && y < H - 3 && (px[y * W + x] = c);
    f.mark.heard.forEach((h, k) => outline(f, (t) => h.tiles.includes(t), (x, y, n) => n % 6 < 4 && dot(x, y, h.bad ? RED : PALE), 1 + k * 2));
    if (f.watched.length) {
      const seen = new Set(f.watched);
      outline(f, (t) => seen.has(t), (x, y, n) => n % 4 < 2 && dot(x, y, RED), 2);
    }
    // the round somebody's on: where their feet go next
    if (this.at >= f.secs || !f.running) for (const o of f.others) for (let i = 1; i < o.next.length; i++) {
      const [ax, ay] = corner(f.w, o.next[i - 1]), [bx, by] = corner(f.w, o.next[i]);
      for (const k of i === 1 ? [0.75] : [0.25, 0.75]) for (const z of [0, 1]) dot(Math.round(ax + (bx - ax) * k + T / 2) + z, Math.round(ay + (by - ay) * k + T / 2 + 3), RED);
    }
    for (const r of this.rings) {
      const step = Math.ceil((r.at / RIPPLE) * 4) / 4;
      outline(f, (t) => r.far[t] <= r.r * step, (x, y, n) => n % 6 < 4 && dot(x, y, r.bad ? RED : PALE), 1);
    }
    for (const way of f.mark.ways) {
      const at = way.map((t) => corner(f.w, t)).map(([x, y]) => [x + T / 2, y + T / 2 + 3]);
      let n = 0;
      for (let i = 1; i < at.length; i++) for (let k = 0; k < T; k++, n++) {
        if (n % 5 > 1 || (i === 1 && k < 8)) continue;
        const x = Math.round(at[i - 1][0] + ((at[i][0] - at[i - 1][0]) * k) / T), y = Math.round(at[i - 1][1] + ((at[i][1] - at[i - 1][1]) * k) / T);
        dot(x, y, GOLD);
        dot(x, y + 1, GOLD_DARK);
      }
      const [x, y] = at[at.length - 1];
      for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 0]]) dot(x + a, y + b, a || b ? GOLD : GOLD_LIT);
      dot(x, y + 2, GOLD_DARK);
    }
  }
  /** Over everything: the corners round what you've touched, and the marks a blow makes. */
  private over(px: Uint32Array, W: number, H: number, u: number) {
    const f = this.floor!, dot = (x: number, y: number, c: number) => x >= 0 && y >= 0 && x < W && y < H && (px[y * W + x] = c), corners = (x: number, y: number, w: number, h: number) => {
      for (const [a, b, dx, dy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) for (let i = 0; i < 5; i++) for (const [p, q] of [[a + dx * i, b], [a, b + dy * i]]) {
        dot(p, q, GOLD_LIT);
        if (dy < 0 || q !== b) dot(p, q + 1, INK);
      }
    };
    // a door that's there to be gone through
    for (const d of f.doors) if (!d.gone && !d.open && f.uses.includes(d.a) && f.uses.includes(d.b)) {
      const [x, y] = corner(f.w, d.a), [X, Y, W2, H2] = d.b === d.a + f.w ? [x + 2, y + T - 4, T - 4, 15] : [x + T - 5, y + 1, 10, T - 2];
      for (let k = 0; k < W2; k++) for (const q of [Y, Y + H2 - 1]) dot(X + k, q, GOLD);
      for (let k = 0; k < H2; k++) for (const q of [X, X + W2 - 1]) dot(q, Y + k, GOLD);
    }
    if (f.mark.door !== null) {
      const d = f.doors[f.mark.door], [x, y] = corner(f.w, d.a);
      if (d.b === d.a + f.w) corners(x + 1, y + T - 5, T - 2, 17);
      else corners(x + T - 6, y, 12, T);
    } else if (f.mark.at !== null) {
      const [x, y] = corner(f.w, f.mark.at);
      corners(x + 1, y + 1, T - 2, T - 2);
    }
    for (const m of f.mates) if (m.on) {
      const [x, y] = this.stands(m.trail, u);
      for (let i = -7; i <= 7; i++) if (Math.abs(i) > 3) {
        dot(Math.round(x) + i, Math.round(y) + 2, GOLD_LIT);
        dot(Math.round(x) + i, Math.round(y) + 3, INK);
      }
    }
    const hit = this.at - f.secs * 0.45;
    if (hit > 0 && hit < FLASH) for (const b of f.beats) {
      if (b.at === undefined || !["hurt", "bitten", "lost", "down", "bang", "broke"].includes(b.is)) continue;
      const [x, y] = corner(f.w, b.at), c = b.is === "hurt" || b.is === "bitten" || b.is === "lost" ? RED : PALE, r = hit < FLASH / 2 ? 3 : 6;
      for (const [a, z] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) for (let i = r; i < r + 3; i++) dot(Math.round(x + T / 2 + a * i), Math.round(y + 3 + z * i), c);
    }
    for (const b of f.beats) if (b.is === "turned" && this.at < FLASH * 1.5) {
      const [x, y] = corner(f.w, b.at!);
      for (const [a, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1; i < (this.at < FLASH * 0.7 ? 7 : 4); i++) dot(x + T / 2 + a * i, y - 4 + z * i, CYAN);
    }
    for (const b of f.beats) if (b.is === "thrown" && u < 1) {
      const [x0, y0] = corner(f.w, b.at!), [x1, y1] = corner(f.w, b.to!), x = Math.round(x0 + (x1 - x0) * u + T / 2), y = Math.round(y0 + (y1 - y0) * u + 6 - Math.sin(u * Math.PI) * 16);
      for (const [a, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) dot(x + a, y + z, PALE);
      dot(x + 1, y + 2, INK);
    }
  }
  /** Where somebody is part way through a turn: along every tile they came through. */
  private stands(trail: readonly number[], u: number): [number, number, number] {
    const f = this.floor!, n = trail.length - 1, d = Math.max(0, Math.min(n, u * n)), i = Math.min(Math.max(0, n - 1), Math.floor(d)), [ax, ay] = corner(f.w, trail[i]), [bx, by] = corner(f.w, trail[Math.min(n, i + 1)]), k = d - i;
    return [ax + (bx - ax) * k + T / 2, ay + (by - ay) * k + 15, d * T];
  }
  private figures(u: number): Drawn[] {
    const f = this.floor!, out: Drawn[] = [], put = (fig: Figure, x: number, y: number, level: Level = 3, over = 0) => {
      const X = Math.round(x), Y = Math.round(y);
      out.push({ art: fig, x: X - fig.fx, y: Y - fig.fy, foot: Y + over, level });
    };
    const turned = (trail: readonly number[], d: number, left: boolean) => {
      const n = trail.length - 1, i = Math.min(n - 1, Math.floor(d / T));
      for (let k = Math.max(0, i); k >= 0 && k < n; k--) if (trail[k + 1] % f.w !== trail[k] % f.w) return trail[k + 1] % f.w < trail[k] % f.w;
      return left;
    };
    const of = (b: Beat["is"], who?: string, id?: number) => f.beats.find((q) => q.is === b && (who === undefined || q.who === who) && (id === undefined || (q.id === id && !q.who)));
    f.mates.forEach((m, k) => {
      const [x, y, d] = this.stands(m.trail, u), going = u < 1 && m.trail.length > 1, blow = of("blow", m.who), shot = of("shot", m.who), look = this.looks[m.who], left = blow || shot ? (blow ?? shot)!.to! % f.w < m.trail[m.trail.length - 1] % f.w || ((blow ?? shot)!.to! % f.w === m.trail[m.trail.length - 1] % f.w && m.left) : turned(m.trail, d, m.left);
      const pose: Pose = blow && this.at < f.secs * 1.4 ? (u < 0.45 ? "raise" : "swing") : shot && this.at < f.secs * 1.6 ? "aim" : going ? (m.low ? (Math.floor(d / 8) % 2 ? "lowstep" : "low") : Math.floor(d / 9) % 2 ? "step" : "step2") : m.does === "kick" ? (Math.floor(this.at / 0.15) % 2 && f.running ? "step" : "swing") : m.does && m.does !== "strike" ? "reach" : m.low ? "low" : "stand";
      if (m.machine) return put(this.one(`mg${left}`, () => machineAt(left, false)), x, y);
      put(this.one(`m${m.who}/${JSON.stringify(look)}/${pose}/${left}/${m.pack}/${f.dark && k === 0}/${m.theirs}`, () => personAt(look ? dressOf(look) : anyDress("any:1"), pose, left, { yours: m.theirs ? scarfOf(m.theirs) : true, pack: m.pack, lamp: f.dark && k === 0 })), x, y);
    });
    for (const l of f.lost) {
      const [x, y] = corner(f.w, l.at), look = this.looks[l.who];
      if (f.seen[l.at]) put(this.one(`l${l.who}/${l.left}`, () => personAt(look ? dressOf(look) : anyDress("any:1"), "laid", l.left, { yours: true })), x + T / 2, y + 14, f.seen[l.at] === 2 ? 3 : 1);
    }
    if (f.held) {
      const look = this.looks[f.held.who], [x, y] = this.stands([f.held.at], 1);
      put(this.one(`w${f.held.who}/${JSON.stringify(look)}`, () => personAt(look ? dressOf(look) : anyDress("any:1"), "low", true, { rim: "gold" })), x, y, f.seen[f.held.at] === 2 ? 3 : 1);
    }
    for (const o of f.others) {
      const [x0, y0, d] = this.stands(o.trail, u), going = u < 1 && o.trail.length > 1, left = turned(o.trail, d, o.left), at = o.trail[o.trail.length - 1], blow = f.beats.find((b) => b.is === "blow" && b.id === o.id && !b.who), lunge = blow && u < 1 ? Math.sin(u * Math.PI) * 6 : 0;
      const [tx, ty] = blow ? corner(f.w, blow.to!) : [0, 0], [hx, hy] = corner(f.w, at), x = x0 + Math.sign(tx - hx) * (blow ? lunge : 0), y = y0 + Math.sign(ty - hy) * (blow ? lunge : 0);
      // one that fell this turn is still up for the first half of it
      const felled = o.is === "down" && u < 0.5 && !!f.beats.find((b) => b.is === "down" && b.id === o.id), is = felled ? 2 : o.is, level: Level = o.clear ? 3 : 1;
      if (o.glow && is !== "down") {
        // seen by its warmth, through whatever's in the way
        const step = going && Math.floor(d / 8) % 2 === 1, man = o.kind === "guard";
        put(this.one(`q${is}/${o.kind}/${step}/${going}/${left}/${o.glow}`, () => warmth(man ? personAt(anyDress("any:1"), is === 0 ? "laid" : going ? (step ? "step" : "step2") : "stand", left) : deadAt(is, o.kind, step, 0, 0, left), o.glow === "cold")), x, y, 3, 9999);
      } else if (o.kind === "guard") {
        if (o.cold) put(is === "down" ? this.one("mdown", () => machineAt(false, false)) : this.one(`g${left}/${is === 3}`, () => machineAt(left, is === 3)), x, y, is === "down" ? 1 : level);
        else {
          const dress: Dress = { ...anyDress(`any:${o.id * 7 + o.rags}`), shape: o.rags % 2 ? "hood" : "plain", cloth: GUARDS[(o.id + o.rags) % GUARDS.length] }, pose: Pose = is === "down" ? "laid" : is === 0 ? "laid" : blow ? (u < 0.45 ? "raise" : "swing") : going ? (Math.floor(d / 9) % 2 ? "step" : "step2") : "stand";
          // in the same colours as their camp has on the map: violet, red if they're no friends of yours, green if they are
          put(this.one(`h${o.id}/${pose}/${left}/${is === 3}/${f.dark}/${f.tint}`, () => inCamp(personAt(dress, pose, left, { lamp: f.dark && is !== 0, rim: is === 3 }), f.tint)), x, y, level);
        }
      } else if (o.kind === "folk") {
        const look = o.name ? this.looks[o.name] : undefined, dress = look ? dressOf(look) : anyDress(o.name ?? "any:1"), pose: Pose = is === "down" ? "laid" : going ? (Math.floor(d / 9) % 2 ? "step" : "step2") : "stand";
        put(this.one(`f${o.name}/${JSON.stringify(look)}/${pose}/${left}/${o.stopped}/${o.talks}`, () => personAt(dress, pose, left, { chip: o.stopped, rim: o.talks ? "gold" : false })), x, y, level);
      } else put(this.one(`z${is}/${o.kind}/${going && Math.floor(d / 7) % 2 === 1}/${o.rags}/${o.hair}/${left}/${o.name}`, () => deadAt(is, o.kind, going && Math.floor(d / 7) % 2 === 1, o.rags, o.hair, left, o.name ? anyDress(o.name) : undefined)), x, y, is === "down" && !o.clear ? 1 : level);
    }
    return out;
  }
  private kept = new Map<string, Figure>();
  private one(key: string, make: () => Figure): Figure {
    let f = this.kept.get(key);
    if (!f) {
      if (this.kept.size > 600) this.kept.clear();
      this.kept.set(key, (f = make()));
    }
    return f;
  }
}

function stamp(px: Uint32Array, W: number, H: number, art: { w: number; h: number; px: ArrayLike<number> }, x: number, y: number, shade: (c: number) => number) {
  for (let j = 0; j < art.h; j++) {
    const Y = y + j;
    if (Y < 0 || Y >= H) continue;
    for (let i = 0; i < art.w; i++) {
      const c = art.px[j * art.w + i], X = x + i;
      if (c >>> 24 && X >= 0 && X < W) px[Y * W + X] = shade(c);
    }
  }
}
/** Round the outside of a patch of tiles, `inset` pixels in from its edge; `put` is told how far along each side it is. */
function outline(f: Pick<Floor, "w" | "h">, has: (t: number) => boolean, put: (x: number, y: number, n: number) => void, inset: number) {
  for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
    const t = ty * f.w + tx;
    if (!has(t)) continue;
    const x = EDGE + tx * T, y = TOP + ty * T, up = ty === 0 || !has(t - f.w), down = ty === f.h - 1 || !has(t + f.w), left = tx === 0 || !has(t - 1), right = tx === f.w - 1 || !has(t + 1);
    for (let i = 0; i < T; i++) {
      if (up && (!left || i >= inset) && (!right || i < T - inset)) put(x + i, y + inset, x + i);
      if (down && (!left || i >= inset) && (!right || i < T - inset)) put(x + i, y + T - 1 - inset, x + i);
      if (left && (!up || i >= inset) && (!down || i < T - inset)) put(x + inset, y + i, y + i);
      if (right && (!up || i >= inset) && (!down || i < T - inset)) put(x + T - 1 - inset, y + i, y + i);
    }
  }
}
