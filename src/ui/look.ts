// The look of the interface by day (bible 14.2): pale recovered plastic, its faded strata showing along the edge, with
// gold for the one big button and for whatever they'd pick themselves. Icons are pixels, never emoji.
import type { Art } from "../art/pixels";
import { col } from "../map/palette";

export const DAY = {
  face: col("sand:4"),
  lit: col("dust:5"),
  edge: col("dust:0"),
  lip: [col("sand:2"), col("brick:3")],
  ink: col("ink:2"),
  soft: col("dust:0"),
  strata: [col("brick:3"), col("sand:2"), col("denim:3")],
};
/** something to press: plain, quieter, and gold */
export const PLAIN = { face: DAY.face, lit: DAY.lit, lip: DAY.lip, edge: DAY.edge };
export const QUIET = { face: col("sand:3"), lit: col("sand:4"), lip: [col("sand:2"), col("sand:0")], edge: DAY.edge };
export const GOLDEN = { face: col("gold:3"), lit: col("gold:4"), lip: [col("gold:2"), col("gold:0")], edge: DAY.edge };
/** something that can't be pressed just now */
export const OFF = { face: col("sand:3"), lit: col("sand:3"), lip: [col("sand:1")], edge: DAY.edge, ink: col("dust:2") };
export const STRING = { gold: col("gold:3"), under: col("gold:0") };

export const css = (px: number) => `rgb(${px & 255},${(px >>> 8) & 255},${(px >>> 16) & 255})`;

export const ICONS = {
  creep: ["...........", "...........", "...........", "...........", ".......##..", ".......##..", "...........", "....####...", "...####.##.", "...##......", "..#..#.....", "..#...#....", ".##...##..."],
  walk: [".....##...", ".....##...", "..........", "....###...", "...####...", "..#.##.#..", ".#..##..#.", "....##....", "....###...", "...#..#...", "...#...#..", "..#....#..", ".##.....##"],
  run: ["........##..", "........##..", "............", ".....####...", "..###.##.#..", ".#...##...#.", "....###.....", "...#...#....", "..#.....#...", ".#......#...", "#........#..", "..........#.", "..........##"],
  /** going quietly, for the big button */
  quietly: ["..............####..", ".............######.", ".............######.", ".............######.", "..............####..", "......#####.........", "....##########......", "...############.###.", "..#####.#########.#.", "..####...#####......", ".#####....####......", ".####......###......", ".#####.....##.......", "..#######...........", "...########.........", ".....#######........", "...###...####.......", "..####....####......", ".####......####.....", "####........#####..."],
  church: ["......#......", ".....###.....", "......#......", "......#......", ".....###.....", "....#####....", "...#######...", "...##.#.##...", "...#######...", ".###########.", "#############", "##.###.###.##", "##.###.###.##", "######.######", "#####...#####", "#####...#####"],
  stop: ["####...####", "####...####", "####...####", "####...####", "####...####", "####...####", "####...####", "####...####", "####...####", "####...####", "####...####", "####...####", "####...####"],
};
export type Icon = keyof typeof ICONS;

/** The sun: a disc and eight rays, each a whole pixel wide. */
export function sun(art: Art, cx: number, cy: number, r: number, c: number) {
  art.disc(cx, cy, r, c);
  for (const [dx, dy] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) for (let k = 0; k < 3; k++) art.dot(cx + dx * (r + 3 + k), cy + dy * (r + 3 + k), c);
  for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let k = 0; k < 2; k++) art.dot(cx + dx * (r + 1 + k), cy + dy * (r + 1 + k), c);
}
/** An icon with its middle at a place. */
export function icon(art: Art, name: Icon, cx: number, cy: number, c: number) {
  const rows = ICONS[name], w = Math.max(...rows.map((r) => r.length));
  art.rows(rows, Math.floor(cx - w / 2), Math.floor(cy - rows.length / 2), c);
}
