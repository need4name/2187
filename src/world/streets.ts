// The names of the streets, so anybody can say where they are: "a house on Church Street", "round by Perry Lane".
import streets from "../content/world/marlbrook.streets.json";
import { hashSeed } from "../lineage/rng";

const LINES = Object.entries(streets as unknown as Record<string, number[][]>).map(([name, lines]) => {
  const xs = lines.flatMap((l) => l.filter((_, i) => !(i % 2))), ys = lines.flatMap((l) => l.filter((_, i) => i % 2));
  return { name, lines, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
});
/** The nearest street with a name, and how far off it is. */
export function streetAt(x: number, y: number, most = 260): { name: string; off: number } | null {
  let name = "", d = most;
  for (const s of LINES) {
    if (x < s.x0 - d || x > s.x1 + d || y < s.y0 - d || y > s.y1 + d) continue;
    for (const c of s.lines)
      for (let i = 0; i + 3 < c.length; i += 2) {
        const ax = c[i], ay = c[i + 1], bx = c[i + 2], by = c[i + 3], l = (bx - ax) ** 2 + (by - ay) ** 2, u = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0;
        const off = Math.hypot(ax + (bx - ax) * u - x, ay + (by - ay) * u - y);
        if (off < d) [d, name] = [off, s.name];
      }
  }
  return name ? { name: said(name), off: d } : null;
}
/** The way anybody says it: "round by the High Street", "over on the Strand", "down Church Street". */
export const said = (name: string) => (name === "High Street" ? "the High Street" : name.replace(/^The /, "the "));
/** Where the lamps stand in the streets round about, every so often. Half of them have been dead for months. */
export function lampsNear(x: number, y: number, within = 430, every = 44): [number, number][] {
  const out: [number, number][] = [];
  for (const s of LINES) {
    if (x < s.x0 - within || x > s.x1 + within || y < s.y0 - within || y > s.y1 + within) continue;
    for (const c of s.lines) {
      let on = every / 2;
      for (let i = 0; i + 3 < c.length; i += 2) {
        const dx = c[i + 2] - c[i], dy = c[i + 3] - c[i + 1], l = Math.hypot(dx, dy);
        for (; on < l; on += every) {
          const px = Math.round(c[i] + (dx * on) / l), py = Math.round(c[i + 1] + (dy * on) / l);
          if (Math.hypot(px - x, py - y) < within && hashSeed(px * 7919 + py, "lamp") % 100 < 58 && !out.some(([a, b]) => Math.hypot(a - px, b - py) < every * 0.6)) out.push([px, py]);
        }
        on -= l;
      }
    }
  }
  return out;
}
/** A point every so often along every street, and which way the street runs there. */
export function alongStreets(every: number): { x: number; y: number; dx: number; dy: number }[] {
  const out: { x: number; y: number; dx: number; dy: number }[] = [];
  for (const s of LINES)
    for (const c of s.lines) {
      let on = every / 2;
      for (let i = 0; i + 3 < c.length; i += 2) {
        const dx = c[i + 2] - c[i], dy = c[i + 3] - c[i + 1], l = Math.hypot(dx, dy);
        for (; on < l; on += every) out.push({ x: c[i] + (dx * on) / l, y: c[i + 1] + (dy * on) / l, dx: dx / l, dy: dy / l });
        on -= l;
      }
    }
  return out;
}
/** Every street with a name, and roughly the middle of it. */
export const STREETS = LINES.map((s) => ({ name: s.name, at: [Math.round((s.x0 + s.x1) / 2), Math.round((s.y0 + s.y1) / 2)] as [number, number] }));
