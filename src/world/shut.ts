// Parts of the story are kept scrambled, so that nobody working on the game has it spoiled by a search result. It isn't
// a lock: `npx vite-node tools/world/scramble.ts open <file>` prints any of them in plain words.
export function unshut<T>(s: string): T {
  const raw = atob(s), out = new Uint8Array(raw.length);
  let k = 71;
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i) ^ k;
    k = (k * 73 + 41) & 255;
  }
  return JSON.parse(new TextDecoder().decode(out)) as T;
}
export function shut(v: unknown): string {
  const raw = new TextEncoder().encode(JSON.stringify(v));
  let s = "", k = 71;
  for (let i = 0; i < raw.length; i++) {
    s += String.fromCharCode(raw[i] ^ k);
    k = (k * 73 + 41) & 255;
  }
  return btoa(s);
}
