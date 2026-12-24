// A way to walk, and how far along it someone is after so much time. Pure, so it can be tested.

export interface Walk {
  /** x, y, x, y… from where it starts to where it ends */
  pts: number[];
  /** distance along the way to each point */
  cum: number[];
  /** wading stretches: from, to, … (distance along the way) */
  slow: number[];
  total: number;
}

export function makeWalk(pts: number[], slow: number[]): Walk {
  const cum = [0];
  for (let i = 0; i + 3 < pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]));
  return { pts, cum, slow, total: cum[cum.length - 1] };
}

/** Which stretch of the way a distance falls in: the index of the point it comes after. */
function stretch(w: Walk, d: number): number {
  let lo = 0, hi = w.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (w.cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** The point so far along the way. */
export function pointAlong(w: Walk, d: number): [number, number] {
  if (d <= 0) return [w.pts[0], w.pts[1]];
  if (d >= w.total) return [w.pts[w.pts.length - 2], w.pts[w.pts.length - 1]];
  const i = stretch(w, d);
  const u = (d - w.cum[i]) / (w.cum[i + 1] - w.cum[i] || 1);
  return [w.pts[i * 2] + (w.pts[i * 2 + 2] - w.pts[i * 2]) * u, w.pts[i * 2 + 1] + (w.pts[i * 2 + 3] - w.pts[i * 2 + 1]) * u];
}

/** What's left of the way from so far along it, starting with that point. */
export function restOf(w: Walk, d: number): number[] {
  const [x, y] = pointAlong(w, d);
  if (d >= w.total) return [x, y];
  return [x, y, ...w.pts.slice(stretch(w, Math.max(0, d)) * 2 + 2)];
}

/** Whether they are wading at this point of the way. */
export function wadingAt(w: Walk, d: number): boolean {
  for (let i = 0; i < w.slow.length; i += 2) if (d >= w.slow[i] && d < w.slow[i + 1]) return true;
  return false;
}

/** How far along they are after so many seconds more, at a speed (map units a second), slower where they wade. */
export function onward(w: Walk, at: number, seconds: number, speed: number, wading: number): number {
  let left = seconds;
  // step through in pieces where the pace may change
  while (left > 1e-9 && at < w.total) {
    const pace = speed * (wadingAt(w, at) ? wading : 1);
    let next = w.total;
    for (const s of w.slow) if (s > at + 1e-9) next = Math.min(next, s);
    const step = Math.min(next - at, pace * left);
    at += step;
    left -= step / pace;
  }
  return Math.min(at, w.total);
}
