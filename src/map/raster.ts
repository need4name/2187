// Filling shapes into pixels with hard edges: a pixel is in a shape when its centre is, so there is never a
// half-tone edge to snap to the palette, and the same shape gives the same pixels in every tile it crosses.

/**
 * Fill polygon rings (even-odd, so holes stay open) into a window of a pixel grid.
 * `scale` is pixels per unit; (ox, oy) is the window's top-left pixel in the whole grid; w × h its size.
 * `dx, dy` move the shape (in units) before it is drawn.
 * Calls span(row, x0, x1) for each run of covered pixels, window-relative, x1 exclusive.
 */
export function fillRings(
  rings: readonly Float64Array[],
  scale: number,
  ox: number,
  oy: number,
  w: number,
  h: number,
  span: (row: number, x0: number, x1: number) => void,
  dx = 0,
  dy = 0,
): void {
  // edges in window pixels, bucketed by the first row whose centre they cross
  const starts: number[][] = [];
  const ex0: number[] = [], ey0: number[] = [], slope: number[] = [], last: number[] = [];
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x0 = (r[2 * i] + dx) * scale - ox, y0 = (r[2 * i + 1] + dy) * scale - oy;
      const x1 = (r[2 * j] + dx) * scale - ox, y1 = (r[2 * j + 1] + dy) * scale - oy;
      if (y0 === y1) continue;
      const top = Math.min(y0, y1), bot = Math.max(y0, y1);
      let first = Math.ceil(top - 0.5), end = Math.ceil(bot - 0.5) - 1; // rows whose centre lies in [top, bot)
      if (end < 0 || first >= h) continue;
      if (first < 0) first = 0;
      if (end > h - 1) end = h - 1;
      if (first > end) continue;
      const k = ex0.length;
      const ax = y0 < y1 ? x0 : x1, ay = y0 < y1 ? y0 : y1;
      ex0.push(ax);
      ey0.push(ay);
      slope.push((x1 - x0) / (y1 - y0));
      last.push(end);
      (starts[first] ??= []).push(k);
    }
  }
  if (ex0.length === 0) return;
  let active: number[] = [];
  const xs: number[] = [];
  for (let row = 0; row < h; row++) {
    const add = starts[row];
    if (add) active = active.concat(add);
    if (active.length === 0) continue;
    active = active.filter((k) => last[k] >= row);
    const yc = row + 0.5;
    xs.length = 0;
    for (const k of active) xs.push(ex0[k] + (yc - ey0[k]) * slope[k]);
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      let a = Math.ceil(xs[i] - 0.5), b = Math.ceil(xs[i + 1] - 0.5);
      if (a < 0) a = 0;
      if (b > w) b = w;
      if (b > a) span(row, a, b);
    }
  }
}

/** Fill rings into a byte mask (w × h, row by row), setting covered pixels to `value`. */
export function fillMask(
  rings: readonly Float64Array[],
  scale: number,
  ox: number,
  oy: number,
  w: number,
  h: number,
  mask: Uint8Array,
  value = 1,
  dx = 0,
  dy = 0,
): void {
  fillRings(rings, scale, ox, oy, w, h, (row, a, b) => mask.fill(value, row * w + a, row * w + b), dx, dy);
}
