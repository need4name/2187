// A camp's own colour over everything inside its wall (agreed: art/ui/telling_them_apart.png). Light and dark stay as they
// are; the colour leans. Shadows still fall one palette step at a time.
import type { Pixels } from "../art/pixels";
import { col, darker, everyColour } from "../map/palette";
import type { Tint } from "./look";

type C = [number, number, number];
const LEAN: Record<Tint, [C, C, C]> = {
  blue: [[0.03, 0.09, 0.22], [0.1, 0.34, 0.62], [0.62, 0.8, 0.95]],
  red: [[0.2, 0.03, 0.04], [0.66, 0.12, 0.12], [0.96, 0.66, 0.62]],
  violet: [[0.12, 0.04, 0.2], [0.44, 0.2, 0.62], [0.84, 0.74, 0.96]],
  green: [[0.02, 0.16, 0.06], [0.14, 0.58, 0.24], [0.7, 0.95, 0.7]],
};
const SPLIT = 0.55, STRENGTH = 0.4;
const done: Record<Tint, Map<number, number>> = { blue: new Map(), red: new Map(), violet: new Map(), green: new Map() };

export function tinted(t: Tint, px: number): number {
  let out = done[t].get(px);
  if (out === undefined) {
    const [dark, mid, light] = LEAN[t], c = [(px & 255) / 255, ((px >>> 8) & 255) / 255, ((px >>> 16) & 255) / 255], L = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
    const [r, g, b] = c.map((v, k) => {
      const to = L < SPLIT ? dark[k] + (mid[k] - dark[k]) * (L / SPLIT) : mid[k] + (light[k] - mid[k]) * ((L - SPLIT) / (1 - SPLIT));
      return Math.round((v * (1 - STRENGTH) + to * STRENGTH) * 255);
    });
    done[t].set(px, (out = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0));
  }
  return out;
}
/** A scarf in a camp's colour, light and dark: for one of theirs who's out with you. Yours are gold. */
export const scarfOf = (t: Tint): [number, number] => [tinted(t, tinted(t, tinted(t, col("dust:4")))), tinted(t, tinted(t, tinted(t, col("dust:2"))))];
const plain = new Map<number, [Tint, number]>();
for (const t of Object.keys(LEAN) as Tint[]) for (const c of everyColour()) plain.set(tinted(t, c), [t, c]);
/** One step darker, whichever camp it's in. */
export function shaded(px: number): number {
  const was = plain.get(px);
  return was ? tinted(was[0], darker(was[1])) : darker(px);
}
export const inTint = (t: Tint | null, p: Pixels): Pixels => (t ? { ...p, px: p.px.map((c) => (c >>> 24 ? tinted(t, c) : c)) } : p);
