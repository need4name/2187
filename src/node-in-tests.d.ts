// The few things the tests and the build use from Node, so the game itself doesn't need Node's types and can't start
// leaning on them by mistake.
declare module "node:fs" {
  export function readFileSync(path: string): Uint8Array;
  export function readFileSync(path: string, as: "utf8"): string;
  export function writeFileSync(path: string, what: string): void;
  export function readdirSync(path: string): string[];
  export function statSync(path: string): { isDirectory(): boolean };
}
declare module "node:zlib" {
  export function gunzipSync(data: Uint8Array): Uint8Array;
}
declare module "node:path" {
  export function join(...parts: string[]): string;
  export function relative(from: string, to: string): string;
}
declare module "node:crypto" {
  interface Hash {
    update(what: string | Uint8Array): Hash;
    digest(as: "hex"): string;
  }
  export function createHash(kind: string): Hash;
}
