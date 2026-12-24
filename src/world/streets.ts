// The names of the streets, so anybody can say where they are: "a house on Church Street", "round by Perry Lane".
import streets from "../content/world/marlbrook.streets.json";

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
  return name ? { name, off: d } : null;
}
/** Every street with a name, and roughly the middle of it. */
export const STREETS = LINES.map((s) => ({ name: s.name, at: [Math.round((s.x0 + s.x1) / 2), Math.round((s.y0 + s.y1) / 2)] as [number, number] }));
