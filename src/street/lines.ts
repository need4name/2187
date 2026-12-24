// Small sums about lines on the ground. A line is x, y, x, y… in map units.

/** How far a point is from a line, and where along it the nearest place is. */
export function nearestOn(line: readonly number[], x: number, y: number): { d: number; x: number; y: number; at: number } {
  let best = { d: Infinity, x: line[0], y: line[1], at: 0 }, along = 0;
  if (line.length === 2) return { d: Math.hypot(line[0] - x, line[1] - y), x: line[0], y: line[1], at: 0 };
  for (let i = 0; i + 3 < line.length; i += 2) {
    const ax = line[i], ay = line[i + 1], ex = line[i + 2] - ax, ey = line[i + 3] - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / len2)) : 0;
    const px = ax + ex * u, py = ay + ey * u, d = Math.hypot(px - x, py - y), len = Math.sqrt(len2);
    if (d < best.d) best = { d, x: px, y: py, at: along + len * u };
    along += len;
  }
  return best;
}

export function lengthOf(line: readonly number[]): number {
  let d = 0;
  for (let i = 0; i + 3 < line.length; i += 2) d += Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]);
  return d;
}

/** The first part of a line, up to so far along it. */
export function upTo(line: readonly number[], far: number): number[] {
  let out = [line[0], line[1]], along = 0;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const len = Math.hypot(line[i + 2] - line[i], line[i + 3] - line[i + 1]);
    if (along + len >= far) {
      const u = len > 0 ? Math.max(0, far - along) / len : 0;
      return [...out, line[i] + (line[i + 2] - line[i]) * u, line[i + 1] + (line[i + 3] - line[i + 1]) * u];
    }
    out.push(line[i + 2], line[i + 3]);
    along += len;
  }
  return out;
}

/** Add a point to the end of a line; a point that only carries straight on moves the end instead of adding a bend. */
export function extend(line: readonly number[], x: number, y: number): number[] {
  const n = line.length;
  const bx = line[n - 2], by = line[n - 1];
  if (Math.hypot(x - bx, y - by) < 1e-6) return line.slice();
  if (n >= 4) {
    const ax = line[n - 4], ay = line[n - 3];
    const ex = bx - ax, ey = by - ay, fx = x - bx, fy = y - by;
    const off = Math.abs(ex * fy - ey * fx) / (Math.hypot(ex, ey) || 1);
    if (off < 0.02 && ex * fx + ey * fy > 0) return [...line.slice(0, n - 2), x, y];
  }
  return [...line, x, y];
}

/**
 * The string back home, after its loose end has moved to (x, y): it pays out behind them, and winds in again when
 * they come back along it or cross it, so there is never a loop in it.
 */
export function payOut(string: readonly number[], x: number, y: number): number[] {
  const total = lengthOf(string);
  let along = 0;
  for (let i = 0; i + 3 < string.length; i += 2) {
    const piece = [string[i], string[i + 1], string[i + 2], string[i + 3]];
    const n = nearestOn(piece, x, y), saved = total - along - n.at;
    // near an earlier part of the string, with more string beyond it than the step across: take up the slack
    if (n.d < 1.2 && saved > 2 * n.d + 1e-6) return extend(extend(string.slice(0, i + 2), n.x, n.y), x, y);
    along += lengthOf(piece);
  }
  return extend(string, x, y);
}

/** Go so far along a list of points, starting from (x, y): where that ends, and the points still ahead. */
export function goAlong(x: number, y: number, way: readonly number[], go: number): { x: number; y: number; way: number[] } {
  let i = 0;
  while (i + 1 < way.length) {
    const d = Math.hypot(way[i] - x, way[i + 1] - y);
    if (d > go) return { x: x + ((way[i] - x) * go) / d, y: y + ((way[i + 1] - y) * go) / d, way: way.slice(i) };
    go -= d;
    x = way[i];
    y = way[i + 1];
    i += 2;
  }
  return { x, y, way: [] };
}
