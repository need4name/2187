// The portraits, and the tile each sits in on the string.
import { insideCorners, type Art, type Pixels } from "../art/pixels";
import { col, darker } from "../map/palette";
import { DAY } from "./look";

const FILES = import.meta.glob("../content/people/faces/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
export const FACE = { w: 32, h: 34 };
const CROP = { x: 15, y: 4 };

/** Read every portrait into pixels, by name. */
export async function loadFaces(): Promise<Record<string, Pixels>> {
  const out: Record<string, Pixels> = {};
  await Promise.all(
    Object.entries(FILES).map(async ([path, url]) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      out[path.replace(/^.*\/|\.png$/g, "")] = { w: c.width, h: c.height, px: new Uint32Array(ctx.getImageData(0, 0, c.width, c.height).data.buffer) };
    }),
  );
  return out;
}

/** Behind their face: your camp's blue at home, bare ground when they're out. */
export const AT_HOME = col("denim:3"), OUT = col("sand:3");

/** Their face, close up, in a tile with stepped corners; `picked` = tied on the string to go, with a gold rim. */
export function faceTile(art: Art, x: number, y: number, face: Pixels | undefined, ground = OUT, picked = false) {
  art.shape(x - 1, y - 1, FACE.w + 2, FACE.h + 4, picked ? col("gold:2") : DAY.edge, [4, 2, 1, 1]);
  art.shape(x, y + 2, FACE.w, FACE.h, picked ? col("gold:0") : darker(ground));
  art.shape(x, y, FACE.w, FACE.h, ground);
  if (!face) return;
  const keep = insideCorners(FACE.w, FACE.h);
  for (let j = 0; j < FACE.h; j++)
    for (let i = 0; i < FACE.w; i++) {
      const p = face.px[(j + CROP.y) * face.w + i + CROP.x];
      if (p >>> 24 && keep(i, j)) art.dot(x + i, y + j, p);
    }
}
