// The map on screen: drag to move around, pinch to jump between the building view and the street view (9.7: fixed
// zoom levels, never a sliding zoom). Each art pixel is the same size at every level and lands on whole screen
// pixels, so the pixel art stays crisp. Tiles are drawn by a worker and kept, the nearest first.
import { useEffect, useRef, useState } from "react";
import { LEVELS, TILE } from "./render";
import { tileKey, type FromWorker, type ToWorker } from "./tiles";

// Each art pixel is about 2 points on screen (9.7): 5/3 of a point, so a phone 390 points wide shows the street
// view's agreed 58 m across, rounded to whole screen pixels so the pixel art stays crisp.
const POINTS_PER_PIXEL = 5 / 3;
const KEEP = 160; // tiles kept in memory (about 40 MB)
const GROUND = "#cbbb98"; // open ground (sand:3), shown where a tile is still being drawn
const PINCH = 1.4; // how far fingers spread (or close) before the view jumps a level

type LevelN = 1 | 2;

export function MapView({ url }: { url: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<string>("Loading the map…");
  const [credit, setCredit] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d", { alpha: false })!;
    const worker = new Worker(new URL("./tileWorker.ts", import.meta.url), { type: "module" });
    const send = (m: ToWorker) => worker.postMessage(m);
    const cache = new Map<string, ImageBitmap | HTMLCanvasElement>();
    const params = new URLSearchParams(location.search);

    let ready = false;
    let mapW = 0, mapH = 0;
    let level: LevelN = params.get("level") === "1" ? 1 : 2;
    let camX = 0, camY = 0; // the screen's centre, in map units
    let dpr = 1;
    let frame = 0;
    let lastWant = "";

    const scale = () => Math.max(1, Math.round(POINTS_PER_PIXEL * dpr)); // screen pixels per art pixel
    const clamp = () => {
      camX = Math.min(mapW, Math.max(0, camX));
      camY = Math.min(mapH, Math.max(0, camY));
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

    function draw() {
      frame = 0;
      const W = canvas.width, H = canvas.height, s = scale();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = GROUND;
      ctx.fillRect(0, 0, W, H);
      if (!ready) return;
      const lv = LEVELS[level];
      const left = camX * lv.apu - W / (2 * s), top = camY * lv.apu - H / (2 * s); // in art pixels
      const offX = Math.round(left * s), offY = Math.round(top * s);
      const maxTx = Math.ceil((mapW * lv.apu) / TILE) - 1, maxTy = Math.ceil((mapH * lv.apu) / TILE) - 1;
      const tx0 = Math.floor(left / TILE), ty0 = Math.floor(top / TILE);
      const tx1 = Math.floor((left + W / s) / TILE), ty1 = Math.floor((top + H / s) / TILE);
      const want: [number, string][] = [];
      const mx = (tx0 + tx1) / 2, my = (ty0 + ty1) / 2;
      for (let ty = ty0 - 1; ty <= ty1 + 1; ty++)
        for (let tx = tx0 - 1; tx <= tx1 + 1; tx++) {
          if (tx < 0 || ty < 0 || tx > maxTx || ty > maxTy) continue;
          const key = tileKey(level, tx, ty);
          const img = cache.get(key);
          const onScreen = tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1;
          if (img) {
            cache.delete(key);
            cache.set(key, img); // most recently used last
            if (onScreen) {
              const x = Math.round(tx * TILE * s) - offX, y = Math.round(ty * TILE * s) - offY;
              const x2 = Math.round((tx + 1) * TILE * s) - offX, y2 = Math.round((ty + 1) * TILE * s) - offY;
              ctx.drawImage(img, x, y, x2 - x, y2 - y);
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
        redraw();
      } else if (m.type === "tile") {
        const data = new ImageData(new Uint8ClampedArray(m.pixels), TILE, TILE);
        let img: ImageBitmap | HTMLCanvasElement;
        if (typeof createImageBitmap === "function") img = await createImageBitmap(data);
        else {
          img = document.createElement("canvas");
          img.width = img.height = TILE;
          img.getContext("2d")!.putImageData(data, 0, 0);
        }
        cache.set(m.key, img);
        while (cache.size > KEEP) {
          const oldest = cache.keys().next().value as string;
          const old = cache.get(oldest);
          if (old && "close" in old) old.close();
          cache.delete(oldest);
        }
        lastWant = "";
        redraw();
      } else if (m.type === "error") {
        setStatus(`The map didn't load: ${m.message}`);
      }
    };
    send({ type: "load", url: new URL(url, document.baseURI).href });

    // ---- moving around
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchFrom = 0;
    let vel = { x: 0, y: 0, t: 0 }; // units per millisecond, for the glide after a flick
    let glide = 0;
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
      if (pointers.size === 2) pinchFrom = spread().d;
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      if (pointers.size === 1) {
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
      for (const img of cache.values()) if ("close" in img) img.close();
    };
  }, [url]);

  return (
    <div className="map-view">
      <canvas ref={canvasRef} className="map-canvas" />
      {status && <div className="map-status">{status}</div>}
      {credit && <div className="map-credit">{credit}</div>}
    </div>
  );
}
