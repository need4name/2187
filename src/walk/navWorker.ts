// Finds routes away from the screen's own thread, so the map never stutters while a long way is worked out.
import { decodeNav, findRoute, nearest, type Nav } from "./nav";
import type { FromNav, ToNav } from "./messages";

let nav: Nav | null = null;
const post = (m: FromNav) => (self as unknown as Worker).postMessage(m);

/** The walking map file is gzipped; un-gzip it unless the server already did. */
async function readNav(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`could not load the walking map (${res.status})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

self.onmessage = async (e: MessageEvent<ToNav>) => {
  const m = e.data;
  if (m.type === "load") {
    try {
      nav = decodeNav(await readNav(m.url));
      const at = nearest(nav, m.start[0], m.start[1]);
      post({ type: "ready", at: at ? [at.x, at.y] : m.start });
    } catch (err) {
      post({ type: "error", message: err instanceof Error ? err.message : String(err) });
    }
  } else if (m.type === "route" && nav) {
    const r = findRoute(nav, m.from[0], m.from[1], m.to[0], m.to[1]);
    if (r) post({ type: "route", id: m.id, pts: r.pts, slow: r.slow, exact: r.exact });
  }
};
