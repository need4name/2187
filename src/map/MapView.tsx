// The map on screen: drag to move around, pinch to jump between the building view and the street view (9.7: fixed
// zoom levels, never a sliding zoom). Each art pixel is the same size at every level and lands on whole screen
// pixels, so the pixel art stays crisp. Tiles are drawn by a worker and kept, the nearest first.
// One of your people stands on the map: tap anywhere and they walk there by the real streets (step 2 of the first
// playable). The route shows as gold dots on the ground; if they walk off screen a gold pointer at the edge shows
// which way they went, and tapping it brings the view back to them.
import { useEffect, useRef, useState } from "react";
import { LEVELS, TILE } from "./render";
import { col } from "./palette";
import { tileKey, type FromWorker, type ToWorker } from "./tiles";
import type { FromNav, ToNav } from "../walk/messages";
import { advance, pointAlong, startWalk, type Walk } from "../walk/walker";
import { counterPixels, DOT, pointerPixels, type Pixels } from "../walk/counter";

// Each art pixel is about 2 points on screen (9.7): 5/3 of a point, so a phone 390 points wide shows the street
// view's agreed 58 m across, rounded to whole screen pixels so the pixel art stays crisp.
const POINTS_PER_PIXEL = 5 / 3;
const KEEP = 120; // tiles kept in memory
const GROUND = col("sand:3"); // open ground, shown where a tile is still being drawn
const PINCH = 1.4; // how far fingers spread (or close) before the view jumps a level
const SLOP = 8; // how far (in points) a finger can move and still count as a tap
const DOT_GAP: Record<LevelN, number> = { 1: 2, 2: 4 }; // map units between the route's dots: 1 m, 2 m
const DOT_SIZE: Record<LevelN, number> = { 1: 3, 2: 2 }; // art pixels

type LevelN = 1 | 2;
interface Tile {
  img: ImageBitmap | HTMLCanvasElement;
  px: Uint32Array;
}

const css = (px: number) => `rgb(${px & 255},${(px >>> 8) & 255},${(px >>> 16) & 255})`;

export function MapView({ url, navUrl }: { url: string; navUrl: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<string>("Loading the map…");
  const [credit, setCredit] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { alpha: false })!;
    const worker = new Worker(new URL("./tileWorker.ts", import.meta.url), { type: "module" });
    const navWorker = new Worker(new URL("../walk/navWorker.ts", import.meta.url), { type: "module" });
    const send = (m: ToWorker) => worker.postMessage(m);
    const sendNav = (m: ToNav) => navWorker.postMessage(m);
    const cache = new Map<string, Tile>();
    const params = new URLSearchParams(location.search);
    const sprite = document.createElement("canvas");
    const spriteCtx = sprite.getContext("2d")!;

    let ready = false;
    let mapW = 0, mapH = 0;
    let level: LevelN = params.get("level") === "1" ? 1 : 2;
    let camX = 0, camY = 0; // the screen's centre, in map units
    let dpr = 1;
    let frame = 0;
    let lastWant = "";
    // the person
    let person: [number, number] | null = null;
    let walk: Walk | null = null;
    let lastTick = 0;
    let routeId = 0;
    let pointerAt: [number, number] | null = null; // where the edge pointer is drawn, in screen pixels

    const scale = () => Math.max(1, Math.round(POINTS_PER_PIXEL * dpr)); // screen pixels per art pixel
    const clamp = () => {
      camX = Math.min(mapW, Math.max(0, camX));
      camY = Math.min(mapH, Math.max(0, camY));
    };
    /** where the view's art pixels sit on the screen */
    const view = () => {
      const W = canvas.width, H = canvas.height, s = scale(), apu = LEVELS[level].apu;
      const left = camX * apu - W / (2 * s), top = camY * apu - H / (2 * s); // in art pixels
      return { W, H, s, apu, left, top, offX: Math.round(left * s), offY: Math.round(top * s) };
    };
    /** a point on the screen (in points from the page's corner) as a place on the map */
    const toMap = (cx: number, cy: number): [number, number] => {
      const r = canvas.getBoundingClientRect(), v = view();
      return [((cx - r.left) * dpr + v.offX) / v.s / v.apu, ((cy - r.top) * dpr + v.offY) / v.s / v.apu];
    };

    function resize() {
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      redraw();
    }

    function redraw() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    /** the map's own pixel at an art pixel of the current level (open ground if its tile isn't drawn yet) */
    function groundAt(x: number, y: number): number {
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      const t = cache.get(tileKey(level, tx, ty));
      return t ? t.px[(y - ty * TILE) * TILE + (x - tx * TILE)] : GROUND;
    }

    function blit(p: Pixels, X: number, Y: number, s: number) {
      if (sprite.width !== p.w || sprite.height !== p.h) {
        sprite.width = p.w;
        sprite.height = p.h;
      }
      spriteCtx.putImageData(new ImageData(new Uint8ClampedArray(p.px.buffer as ArrayBuffer, p.px.byteOffset, p.px.byteLength), p.w, p.h), 0, 0);
      ctx.drawImage(sprite, 0, 0, p.w, p.h, X, Y, p.w * s, p.h * s);
    }

    function draw(now: number) {
      frame = 0;
      const { W, H, s, apu, left, top, offX, offY } = view();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = css(GROUND);
      ctx.fillRect(0, 0, W, H);
      if (!ready) return;
      const maxTx = Math.ceil((mapW * apu) / TILE) - 1, maxTy = Math.ceil((mapH * apu) / TILE) - 1;
      const tx0 = Math.floor(left / TILE), ty0 = Math.floor(top / TILE);
      const tx1 = Math.floor((left + W / s) / TILE), ty1 = Math.floor((top + H / s) / TILE);
      const want: [number, string][] = [];
      const mx = (tx0 + tx1) / 2, my = (ty0 + ty1) / 2;
      for (let ty = ty0 - 1; ty <= ty1 + 1; ty++)
        for (let tx = tx0 - 1; tx <= tx1 + 1; tx++) {
          if (tx < 0 || ty < 0 || tx > maxTx || ty > maxTy) continue;
          const key = tileKey(level, tx, ty);
          const tile = cache.get(key);
          const onScreen = tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1;
          if (tile) {
            cache.delete(key);
            cache.set(key, tile); // most recently used last
            if (onScreen) {
              const x = Math.round(tx * TILE * s) - offX, y = Math.round(ty * TILE * s) - offY;
              const x2 = Math.round((tx + 1) * TILE * s) - offX, y2 = Math.round((ty + 1) * TILE * s) - offY;
              ctx.drawImage(tile.img, x, y, x2 - x, y2 - y);
            }
          } else {
            // tiles on screen first, nearest the middle first; then the ring just off screen
            want.push([(onScreen ? 0 : 1000) + Math.hypot(tx - mx, ty - my), key]);
          }
        }
      want.sort((a, b) => a[0] - b[0]);
      const list = want.map((w) => w[1]);
      const sig = list.join(",");
      if (sig !== lastWant) {
        lastWant = sig;
        send({ type: "want", tiles: list });
      }

      // the person walks on
      if (walk) {
        const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
        lastTick = now;
        const going = advance(walk, dt);
        person = pointAlong(walk, walk.at);
        if (!going) walk = null;
      }
      pointerAt = null;
      if (!person) return;

      // the route still ahead, as dots on the ground
      if (walk) {
        const gap = DOT_GAP[level], d = DOT_SIZE[level];
        ctx.fillStyle = css(DOT);
        for (let k = Math.floor(walk.at / gap) + 1; k * gap <= walk.total + 1e-6; k++) {
          const [x, y] = pointAlong(walk, k * gap);
          const ax = Math.round(x * apu - d / 2), ay = Math.round(y * apu - d / 2);
          ctx.fillRect(ax * s - offX, ay * s - offY, d * s, d * s);
        }
      }

      // the counter, or the pointer at the edge if it's off screen
      const ax = Math.round(person[0] * apu), ay = Math.round(person[1] * apu);
      const X = ax * s - offX, Y = ay * s - offY;
      if (X >= 0 && X < W && Y >= 0 && Y < H) {
        const p = counterPixels(level, ax, ay, groundAt);
        blit(p, p.x0 * s - offX, p.y0 * s - offY, s);
      } else {
        const angle = Math.atan2(Y - H / 2, X - W / 2);
        const inset = 26 * dpr, insetBottom = 52 * dpr; // clear of the corners and the credit line
        const hw = W / 2 - inset, hTop = H / 2 - inset, hBot = H / 2 - insetBottom;
        const cx = Math.cos(angle), cy = Math.sin(angle);
        const k = Math.min(Math.abs(cx) > 1e-9 ? hw / Math.abs(cx) : Infinity, Math.abs(cy) > 1e-9 ? (cy > 0 ? hBot : hTop) / Math.abs(cy) : Infinity);
        const px = W / 2 + cx * k, py = H / 2 + cy * k;
        const p = pointerPixels(angle);
        const bx = Math.round(px / s) * s, by = Math.round(py / s) * s;
        blit(p, bx + p.x0 * s, by + p.y0 * s, s);
        pointerAt = [bx, by];
      }
      if (walk) redraw();
    }

    worker.onmessage = async (e: MessageEvent<FromWorker>) => {
      const m = e.data;
      if (m.type === "ready") {
        mapW = m.w;
        mapH = m.h;
        const x = Number(params.get("x")), y = Number(params.get("y"));
        camX = params.has("x") ? x : m.start[0];
        camY = params.has("y") ? y : m.start[1];
        clamp();
        setCredit(m.credit);
        setStatus("");
        ready = true;
        sendNav({ type: "load", url: new URL(navUrl, document.baseURI).href, start: m.start });
        redraw();
      } else if (m.type === "tile") {
        const px = new Uint32Array(m.pixels);
        const data = new ImageData(new Uint8ClampedArray(m.pixels), TILE, TILE);
        let img: ImageBitmap | HTMLCanvasElement;
        if (typeof createImageBitmap === "function") img = await createImageBitmap(data);
        else {
          img = document.createElement("canvas");
          img.width = img.height = TILE;
          img.getContext("2d")!.putImageData(data, 0, 0);
        }
        cache.set(m.key, { img, px });
        while (cache.size > KEEP) {
          const oldest = cache.keys().next().value as string;
          const old = cache.get(oldest);
          if (old && "close" in old.img) old.img.close();
          cache.delete(oldest);
        }
        lastWant = "";
        redraw();
      } else if (m.type === "error") {
        setStatus(`The map didn't load: ${m.message}`);
      }
    };
    send({ type: "load", url: new URL(url, document.baseURI).href });

    navWorker.onmessage = (e: MessageEvent<FromNav>) => {
      const m = e.data;
      if (m.type === "ready") {
        person = m.at;
        redraw();
      } else if (m.type === "route") {
        if (m.id !== routeId) return; // an older tap
        walk = startWalk(m.pts, m.slow);
        person = [m.pts[0], m.pts[1]];
        lastTick = performance.now();
        redraw();
      } else if (m.type === "error") {
        setStatus(`The walking map didn't load: ${m.message}`);
      }
    };

    function tap(cx: number, cy: number) {
      if (!person) return;
      if (pointerAt) {
        // the pointer at the edge: back to them
        const r = canvas.getBoundingClientRect();
        if (Math.hypot((cx - r.left) * dpr - pointerAt[0], (cy - r.top) * dpr - pointerAt[1]) < 32 * dpr) {
          camX = person[0];
          camY = person[1];
          clamp();
          lastWant = "";
          redraw();
          return;
        }
      }
      const from = walk ? pointAlong(walk, walk.at) : person;
      sendNav({ type: "route", id: ++routeId, from, to: toMap(cx, cy) });
    }

    // ---- moving around
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchFrom = 0;
    let vel = { x: 0, y: 0, t: 0 }; // units per millisecond, for the glide after a flick
    let glide = 0;
    let press: { x: number; y: number; t: number; dragging: boolean; many: boolean } | null = null;
    const unitsPerCssPx = () => dpr / (scale() * LEVELS[level].apu);

    function jump(to: LevelN, fx: number, fy: number) {
      if (to === level) return;
      // keep the map point under the fingers where it is
      const rect = canvas.getBoundingClientRect();
      const ox = fx - rect.left - rect.width / 2, oy = fy - rect.top - rect.height / 2;
      const ux = camX + ox * unitsPerCssPx(), uy = camY + oy * unitsPerCssPx();
      level = to;
      camX = ux - ox * unitsPerCssPx();
      camY = uy - oy * unitsPerCssPx();
      clamp();
      lastWant = "";
      redraw();
    }

    function spread() {
      const [a, b] = [...pointers.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }

    function stopGlide() {
      if (glide) cancelAnimationFrame(glide);
      glide = 0;
    }

    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      stopGlide();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      vel = { x: 0, y: 0, t: performance.now() };
      if (pointers.size === 1) press = { x: e.clientX, y: e.clientY, t: performance.now(), dragging: false, many: false };
      else if (press) press.many = true;
      if (pointers.size === 2) pinchFrom = spread().d;
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      if (pointers.size === 1) {
        if (press && !press.dragging) {
          // a tap until the finger has moved far enough; then the map catches up with it
          if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < SLOP) return;
          press.dragging = true;
        }
        const k = unitsPerCssPx();
        const dx = (e.clientX - prev.x) * k, dy = (e.clientY - prev.y) * k;
        camX -= dx;
        camY -= dy;
        clamp();
        const now = performance.now(), dt = Math.max(1, now - vel.t);
        vel = { x: 0.7 * (-dx / dt) + 0.3 * vel.x, y: 0.7 * (-dy / dt) + 0.3 * vel.y, t: now };
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        redraw();
        return;
      }
      const before = spread();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const after = spread();
      const k = unitsPerCssPx();
      camX -= (after.mx - before.mx) * k;
      camY -= (after.my - before.my) * k;
      clamp();
      if (after.d > pinchFrom * PINCH && level === 2) {
        jump(1, after.mx, after.my);
        pinchFrom = after.d;
      } else if (after.d < pinchFrom / PINCH && level === 1) {
        jump(2, after.mx, after.my);
        pinchFrom = after.d;
      }
      redraw();
    };
    const onUp = (e: PointerEvent) => {
      const was = pointers.size;
      pointers.delete(e.pointerId);
      if (pointers.size === 2) pinchFrom = spread().d;
      if (was === 1 && pointers.size === 0 && press) {
        const p = press;
        press = null;
        if (!p.dragging && !p.many && e.type === "pointerup" && performance.now() - p.t < 600) {
          tap(e.clientX, e.clientY);
          return;
        }
      }
      if (was === 1 && pointers.size === 0 && performance.now() - vel.t < 80 && Math.hypot(vel.x, vel.y) > 0.002) {
        // a flick: glide on and slow down
        let last = performance.now();
        const step = (now: number) => {
          const dt = now - last;
          last = now;
          camX += vel.x * dt;
          camY += vel.y * dt;
          clamp();
          const f = Math.exp(-dt / 220);
          vel.x *= f;
          vel.y *= f;
          redraw();
          glide = Math.hypot(vel.x, vel.y) > 0.0005 ? requestAnimationFrame(step) : 0;
        };
        glide = requestAnimationFrame(step);
      }
    };
    let wheelAt = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - wheelAt < 300 || Math.abs(e.deltaY) < 4) return;
      wheelAt = now;
      jump(e.deltaY < 0 ? 1 : 2, e.clientX, e.clientY);
    };
    const onKey = (e: KeyboardEvent) => {
      const r = canvas.getBoundingClientRect();
      if (e.key === "+" || e.key === "=") jump(1, r.left + r.width / 2, r.top + r.height / 2);
      if (e.key === "-") jump(2, r.left + r.width / 2, r.top + r.height / 2);
    };
    const noGesture = (e: Event) => e.preventDefault(); // stop Safari zooming the page itself

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    document.addEventListener("gesturestart", noGesture);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    return () => {
      stopGlide();
      if (frame) cancelAnimationFrame(frame);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("gesturestart", noGesture);
      worker.terminate();
      navWorker.terminate();
      for (const t of cache.values()) if ("close" in t.img) t.img.close();
    };
  }, [url, navUrl]);

  return (
    <div className="map-view">
      <canvas ref={canvasRef} className="map-canvas" />
      {status && <div className="map-status">{status}</div>}
      {credit && <div className="map-credit">{credit}</div>}
    </div>
  );
}
