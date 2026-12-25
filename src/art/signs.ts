// The signs on places your people know: a pale symbol on a dark board with a gold rim (agreed, bible 14.2). A place
// nobody's been near is a small blank board. One that's been emptied loses its gold; one that's yours has a gold corner.
import { col } from "../map/palette";
import { Art } from "./pixels";

export const SYMBOLS: Record<string, string[]> = {
  medicine: ["..#..", "..#..", "#####", "..#..", "..#.."],
  water: [".##..", "#..##", ".....", ".##..", "#..##"],
  food: ["#.#.#", "#.#.#", "#####", "..#..", "..#.."],
  tools: ["####.", "####.", ".#...", ".#...", ".#..."],
  keys: [".###.", ".#.#.", ".###.", "..#..", "..##."],
  charge: ["..##.", ".##..", "#####", "..##.", ".##.."],
  weapons: ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
};

/** Nine pixels square; five for one nobody can read yet. */
export function signPixels(what: string, state: "" | "done" | "own" = ""): Art {
  if (!SYMBOLS[what]) {
    const a = new Art(5, 5);
    a.rect(0, 0, 5, 5, col("dust:0"));
    a.rect(1, 1, 3, 2, col("dust:2"));
    if (state === "own") a.rect(0, 0, 5, 5, col("gold:3"));
    return a;
  }
  const a = new Art(9, 9), done = state === "done";
  a.rect(0, 0, 9, 9, col(done ? "dust:1" : "gold:2"));
  a.rect(0, 0, 9, 1, col(done ? "dust:2" : "gold:3"));
  a.rect(0, 8, 9, 1, col(done ? "ink:2" : "gold:1"));
  a.rect(1, 1, 7, 7, col("dust:0"));
  a.rows(SYMBOLS[what], 2, 2, col(done ? "dust:2" : "dust:5"));
  if (state === "own") for (let i = 0; i < 4; i++) a.rect(8 - i, i, 1, 1, col("gold:4"));
  return a;
}
