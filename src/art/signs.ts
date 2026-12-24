// The signs on places your people know: a pale symbol on a dark board with a gold rim (agreed, bible 14.2).
import { col } from "../map/palette";
import { Art } from "./pixels";

const SYMBOLS: Record<string, string[]> = {
  medicine: ["..#..", "..#..", "#####", "..#..", "..#.."],
};

/** Nine pixels square. */
export function signPixels(what: string): Art {
  const a = new Art(9, 9);
  a.rect(0, 0, 9, 9, col("gold:2"));
  a.rect(0, 0, 9, 1, col("gold:3"));
  a.rect(0, 8, 9, 1, col("gold:1"));
  a.rect(1, 1, 7, 7, col("dust:0"));
  a.rows(SYMBOLS[what], 2, 2, col("dust:5"));
  return a;
}
