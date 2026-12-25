// Writes sw.js beside the finished game: the list of every file it's made of, and a name for this version that changes
// whenever any of them does.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { Plugin } from "vite";

const all = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? all(join(dir, f)) : [join(dir, f)]));
const sign = (of: (string | Uint8Array)[]) => of.reduce((h, x) => h.update(x), createHash("sha256")).digest("hex").slice(0, 10);

/** What the maps are called, so that a new one is never mixed up with one that's been kept. */
export const mapSign = () => sign(all("public/maps").sort().map((f) => readFileSync(f)));

export function offline(): Plugin {
  let out = "dist";
  return {
    name: "offline",
    apply: "build",
    configResolved: (c) => void (out = c.build.outDir),
    closeBundle() {
      const files = all(out).map((f) => relative(out, f).replaceAll("\\", "/")).filter((f) => f !== "sw.js" && !f.endsWith(".map") && !f.endsWith(".woff")).sort(), maps = mapSign();
      const version = sign(files.flatMap((f) => [f, readFileSync(join(out, f))]));
      const list = files.map((f) => (f === "index.html" ? "./" : f.startsWith("maps/") ? `./${f}?${maps}` : `./${f}`));
      writeFileSync(join(out, "sw.js"), readFileSync("tools/build/sw.js", "utf8").replace("__VERSION__", version).replace("__FILES__", JSON.stringify(list)));
    },
  };
}
