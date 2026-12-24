// The tests read the real map files straight from the disk. The game itself never does, so only the two pieces the
// tests use are described here, rather than letting everything in Node loose on the game's code.
declare module "node:fs" {
  export function readFileSync(path: string): Uint8Array;
}
declare module "node:zlib" {
  export function gunzipSync(bytes: Uint8Array): Uint8Array;
}
