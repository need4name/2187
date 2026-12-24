// The game's palette (art/palette.json), as 32-bit pixels ready to write straight into ImageData.
// A colour is named "ramp:index", e.g. "sand:3". Darker means one step down the same ramp, which is how every
// shadow on the map is made: never a see-through black, always the next colour down.
import palette from "../../art/palette.json";

type Ramps = Record<string, { colours: string[] }>;
const RAMPS = (palette as { ramps: Ramps }).ramps;

/** RGBA packed for a little-endian Uint32Array view of ImageData (every phone and computer we target). */
export function pack(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

const BY_NAME = new Map<string, number>();
const DARKER = new Map<number, number>();
for (const [ramp, { colours }] of Object.entries(RAMPS)) {
  colours.forEach((hex, i) => {
    const px = pack(hex);
    BY_NAME.set(`${ramp}:${i}`, px);
    if (!DARKER.has(px)) DARKER.set(px, pack(colours[Math.max(0, i - 1)]));
  });
}

/** A palette colour by name. Throws on a name that isn't in the palette, so typos show at once. */
export function col(name: string): number {
  const px = BY_NAME.get(name);
  if (px === undefined) throw new Error(`no palette colour ${name}`);
  return px;
}

/** One step darker on the same ramp (the darkest step stays as it is). */
export function darker(px: number): number {
  return DARKER.get(px) ?? px;
}

/** "brick:2" → { ramp: "brick", index: 2 } */
export function rampOf(name: string): [string, number] {
  const [ramp, i] = name.split(":");
  return [ramp, Number(i)];
}

/** The colour `steps` along the same ramp from a named one, clamped to the ramp's ends. */
export function shift(name: string, steps: number): number {
  const [ramp, i] = rampOf(name);
  const n = RAMPS[ramp].colours.length;
  return col(`${ramp}:${Math.min(n - 1, Math.max(0, i + steps))}`);
}

/** Every colour there is. */
export const everyColour = (): number[] => [...new Set(BY_NAME.values())];
