// Fingers on the map: drag to move about, flick to glide, pinch to jump a level, tap to go somewhere, press and hold
// to be asked how. Mouse, wheel and the + and - keys do the same on a computer.

const PINCH = 1.4; // how far fingers spread (or close) before the view jumps a level
const SLOP = 8; // how far (in points) a finger can move and still count as a tap
const HOLD = 450; // how long a press is held, in thousandths of a second

export interface Touches {
  /** the map was dragged by so many points */
  drag(dx: number, dy: number): void;
  /** the finger lifted */
  dragged(): void;
  /** fingers spread (in = closer) or closed about a point */
  zoom(closer: boolean, x: number, y: number): void;
  tap(x: number, y: number): void;
  hold(x: number, y: number): void;
}

/** Listen for touches on an element. Points are measured from its corner. Gives back how to stop. */
export function listen(el: HTMLElement, on: Touches): () => void {
  const fingers = new Map<number, { x: number; y: number }>();
  let pinchFrom = 0, glide = 0, holding = 0, wheelAt = 0;
  let speed = { x: 0, y: 0, t: 0 }; // points per millisecond, for the glide after a flick
  interface Press { x: number; y: number; dragging: boolean; many: boolean; held: boolean }
  let press: Press | null = null;
  const place = (e: { clientX: number; clientY: number }) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const stopGlide = () => {
    if (glide) cancelAnimationFrame(glide);
    glide = 0;
  };
  const stopHold = () => {
    clearTimeout(holding);
    holding = 0;
  };

  const down = (e: PointerEvent) => {
    if (e.button > 0) return;
    el.setPointerCapture(e.pointerId);
    stopGlide();
    const p = place(e);
    fingers.set(e.pointerId, p);
    speed = { x: 0, y: 0, t: performance.now() };
    stopHold();
    if (fingers.size === 1) {
      const mine: Press = { ...p, dragging: false, many: false, held: false };
      press = mine;
      holding = window.setTimeout(() => {
        if (press !== mine || mine.dragging || mine.many) return;
        mine.held = true;
        on.hold(mine.x, mine.y);
      }, HOLD);
    } else if (press) press.many = true;
    if (fingers.size === 2) pinchFrom = spread().d;
  };
  const move = (e: PointerEvent) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const p = place(e);
    if (fingers.size === 1) {
      if (press && !press.dragging) {
        // a tap until the finger has moved far enough; then the map catches up with it
        if (press.held || Math.hypot(p.x - press.x, p.y - press.y) < SLOP) return;
        press.dragging = true;
        stopHold();
      }
      const dx = p.x - was.x, dy = p.y - was.y, now = performance.now(), dt = Math.max(1, now - speed.t);
      speed = { x: 0.7 * (dx / dt) + 0.3 * speed.x, y: 0.7 * (dy / dt) + 0.3 * speed.y, t: now };
      fingers.set(e.pointerId, p);
      on.drag(dx, dy);
      return;
    }
    const before = spread();
    fingers.set(e.pointerId, p);
    const after = spread();
    on.drag(after.x - before.x, after.y - before.y);
    if (after.d > pinchFrom * PINCH) {
      on.zoom(true, after.x, after.y);
      pinchFrom = after.d;
    } else if (after.d < pinchFrom / PINCH) {
      on.zoom(false, after.x, after.y);
      pinchFrom = after.d;
    }
  };
  const up = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    stopHold();
    if (fingers.size === 2) pinchFrom = spread().d;
    if (fingers.size > 0) return;
    const p = press;
    press = null;
    if (p && !p.dragging && !p.many) {
      if (!p.held && e.type === "pointerup") on.tap(p.x, p.y);
      return;
    }
    if (performance.now() - speed.t < 80 && Math.hypot(speed.x, speed.y) > 0.02) {
      // a flick: glide on and slow down
      let last = performance.now();
      const step = (now: number) => {
        const dt = now - last, f = Math.exp(-dt / 220);
        last = now;
        on.drag(speed.x * dt, speed.y * dt);
        speed.x *= f;
        speed.y *= f;
        glide = Math.hypot(speed.x, speed.y) > 0.005 ? requestAnimationFrame(step) : 0;
        if (!glide) on.dragged();
      };
      glide = requestAnimationFrame(step);
    } else on.dragged();
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const now = performance.now();
    if (now - wheelAt < 300 || Math.abs(e.deltaY) < 4) return;
    wheelAt = now;
    const p = place(e);
    on.zoom(e.deltaY < 0, p.x, p.y);
  };
  const key = (e: KeyboardEvent) => {
    const x = el.clientWidth / 2, y = el.clientHeight / 2;
    if (e.key === "+" || e.key === "=") on.zoom(true, x, y);
    if (e.key === "-") on.zoom(false, x, y);
  };
  const never = (e: Event) => e.preventDefault(); // stop Safari zooming the page itself, and long presses opening a menu

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", wheel, { passive: false });
  el.addEventListener("contextmenu", never);
  window.addEventListener("keydown", key);
  document.addEventListener("gesturestart", never);
  return () => {
    stopGlide();
    stopHold();
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    el.removeEventListener("wheel", wheel);
    el.removeEventListener("contextmenu", never);
    window.removeEventListener("keydown", key);
    document.removeEventListener("gesturestart", never);
  };
}
