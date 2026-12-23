// One person following a route: where they are after so much time. Pure, so it can be tested.

/** How fast people walk on screen: four times a real walking pace (1.4 m a second), tuned on the phone. */
export const PACE = 1.4 * 4;
const UNITS_PER_METRE = 2;

export interface Walk {
  pts: number[];
  /** distance along the route to each point */
  cum: number[];
  /** wading stretches: from, to, … (distance along the route) */
  slow: number[];
  /** how far along they are */
  at: number;
  total: number;
}

export function startWalk(pts: number[], slow: number[]): Walk {
  const cum = [0];
  for (let i = 0; i + 3 < pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]));
  return { pts, cum, slow, at: 0, total: cum[cum.length - 1] };
}

/** The point so far along the route. */
export function pointAlong(w: Walk, d: number): [number, number] {
  if (d <= 0) return [w.pts[0], w.pts[1]];
  if (d >= w.total) return [w.pts[w.pts.length - 2], w.pts[w.pts.length - 1]];
  let lo = 0, hi = w.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (w.cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const u = (d - w.cum[lo]) / (w.cum[hi] - w.cum[lo] || 1);
  return [w.pts[lo * 2] + (w.pts[hi * 2] - w.pts[lo * 2]) * u, w.pts[lo * 2 + 1] + (w.pts[hi * 2 + 1] - w.pts[lo * 2 + 1]) * u];
}

/** Whether they are wading at this point of the route. */
export function wadingAt(w: Walk, d: number): boolean {
  for (let i = 0; i < w.slow.length; i += 2) if (d >= w.slow[i] && d < w.slow[i + 1]) return true;
  return false;
}

/** Move on by so many seconds; returns true while there is further to go. */
export function advance(w: Walk, seconds: number, wadePace = 0.4): boolean {
  let left = seconds;
  // wading is slower, so step through in small pieces where the pace may change
  while (left > 1e-9 && w.at < w.total) {
    const pace = PACE * UNITS_PER_METRE * (wadingAt(w, w.at) ? wadePace : 1);
    let next = w.total;
    for (let i = 0; i < w.slow.length; i++) if (w.slow[i] > w.at + 1e-9) next = Math.min(next, w.slow[i]);
    const step = Math.min(next - w.at, pace * left);
    w.at += step;
    left -= step / pace;
  }
  return w.at < w.total;
}
