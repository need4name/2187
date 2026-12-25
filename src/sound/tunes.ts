// The music, written out by hand. One guitar with its bottom string let down to D, played by somebody who's got all
// evening. Each line's a bar and each sign's a half beat: a note to pluck, or "." to let it ring. The thumb has the low
// line and the fingers have the high one.
//
// There's one tune at the bottom of it all. It's what gets played by the fire; slower, and with a note changed, it's
// what gets played when somebody's died; and whatever else has learnt it plays it exactly right.
export interface Note {
  at: number; // seconds from the start
  n: number; // steps above the bottom string
  low: boolean;
}
export interface Tune {
  notes: Note[];
  long: number;
  /** seconds to a half beat, and how many there are to a bar */
  half: number;
  bar: number;
  loud: number;
}
const STEP: Record<string, number> = { c: -2, "c#": -1, d: 0, eb: 1, e: 2, f: 3, "f#": 4, g: 5, "g#": 6, a: 7, bb: 8, b: 9 };
export const stepOf = (name: string): number => {
  const m = /^([a-g](?:#|b)?)(\d)$/.exec(name);
  if (!m || !(m[1] in STEP)) throw new Error(`no such note: ${name}`);
  return STEP[m[1]] + (Number(m[2]) - 2) * 12;
};
function tune(half: number, loud: number, bars: [high: string, low: string][]): Tune {
  const notes: Note[] = [], bar = bars[0][0].trim().split(/\s+/).length;
  bars.forEach((lines, b) =>
    lines.forEach((line, k) => {
      const l = line.trim().split(/\s+/);
      if (l.length !== bar) throw new Error(`bar ${b + 1} has ${l.length} in it, not ${bar}: ${line}`);
      l.forEach((s, i) => {
        if (s !== ".") notes.push({ at: (b * bar + i) * half, n: stepOf(s), low: k === 1 });
      });
    }),
  );
  return { notes: notes.sort((a, b) => a.at - b.at), long: bars.length * bar * half, half, bar, loud };
}
const rest = (bar: number) => Array(bar).fill(".").join(" ");

export const TUNES: Record<string, Tune> = {
  // by the fire
  home: tune(0.37, 0.5, [
    ["f#4 .   .   .   e4  .", "d2  .   a2  .   d3  ."],
    ["d4  .   .   .   a3  .", "d2  .   a2  .   f#3 ."],
    ["b3  .   .   .   d4  .", "g2  .   b2  .   d3  ."],
    ["a3  .   .   .   .   .", "d2  .   a2  .   f#3 ."],
    ["f#4 .   .   .   g4  .", "d2  .   a2  .   d3  ."],
    ["a4  .   .   .   f#4 .", "f#2 .   a2  .   d3  ."],
    ["e4  .   .   .   .   .", "a2  .   e3  .   g3  ."],
    [rest(6), "a2  .   c#3 .   e3  ."],
    ["f#4 .   .   .   e4  .", "d2  .   a2  .   d3  ."],
    ["d4  .   .   .   a3  .", "b2  .   d3  .   f#3 ."],
    ["b3  .   d4  .   e4  .", "g2  .   b2  .   d3  ."],
    ["f#4 .   .   .   .   .", "d2  .   a2  .   d3  ."],
    ["g4  .   f#4 .   e4  .", "e2  .   b2  .   g3  ."],
    ["d4  .   .   .   b3  .", "g2  .   d3  .   g3  ."],
    ["a3  .   .   .   c#4 .", "a2  .   e3  .   g3  ."],
    ["d4  .   .   .   .   .", "d2  .   a2  .   d3  ."],
  ]),
  // out on the road, with the thumb keeping step
  road: tune(0.31, 0.42, [
    [".   .   a3  .   .   d4  .   .", "d2  .   d3  .   a2  .   d3  ."],
    ["e4  .   .   d4  .   .   a3  .", "d2  .   d3  .   a2  .   d3  ."],
    [".   .   g3  .   .   c4  .   .", "c3  .   e3  .   g2  .   e3  ."],
    ["d4  .   .   b3  .   .   g3  .", "g2  .   d3  .   b2  .   d3  ."],
    [".   .   a3  .   .   d4  .   .", "d2  .   d3  .   a2  .   d3  ."],
    ["f#4 .   .   e4  .   .   d4  .", "d2  .   d3  .   a2  .   d3  ."],
    ["e4  .   .   c4  .   .   g3  .", "c3  .   e3  .   g2  .   e3  ."],
    ["a3  .   .   .   .   .   .   .", "d2  .   a2  .   d3  .   .   ."],
    [".   .   a3  .   .   d4  .   e4", "d2  .   d3  .   a2  .   d3  ."],
    ["f#4 .   .   e4  .   .   d4  .", "d2  .   d3  .   a2  .   d3  ."],
    ["g4  .   .   f#4 .   .   d4  .", "g2  .   d3  .   b2  .   d3  ."],
    ["e4  .   .   .   .   .   .   .", "a2  .   e3  .   a2  .   e3  ."],
    ["e4  .   .   d4  .   .   c4  .", "c3  .   e3  .   g2  .   e3  ."],
    ["b3  .   .   d4  .   .   g3  .", "g2  .   d3  .   b2  .   d3  ."],
    ["a3  .   .   .   .   d4  .   .", "d2  .   a2  .   d3  .   .   ."],
    ["a3  .   .   .   .   .   .   .", "d2  .   .   .   .   .   .   ."],
  ]),
  // not so much a tune as somebody keeping themselves awake
  night: tune(0.58, 0.34, [
    [".   .   .   .   a4  .   .   .", "d2  .   .   .   .   .   .   ."],
    [".   .   .   bb4 .   a4  .   .", rest(8)],
    [rest(8), "d2  .   .   .   .   .   a2  ."],
    [".   .   f4  .   e4  .   .   .", rest(8)],
    [".   .   .   .   d4  .   .   .", "bb2 .   .   .   .   .   .   ."],
    [rest(8), rest(8)],
    [".   .   .   e4  .   f4  .   .", "a2  .   .   .   .   .   .   ."],
    [".   .   .   .   a3  .   .   .", "d2  .   .   .   .   .   .   ."],
  ]),
  // the same one, the day after somebody's gone
  loss: tune(0.56, 0.46, [
    ["f4  .   .   .   e4  .", "d2  .   .   .   a2  ."],
    ["d4  .   .   .   a3  .", rest(6)],
    ["bb3 .   .   .   d4  .", "g2  .   .   .   d3  ."],
    ["a3  .   .   .   .   .", "d2  .   .   .   .   ."],
    ["f4  .   .   .   g4  .", "d2  .   .   .   a2  ."],
    ["a4  .   .   .   f4  .", rest(6)],
    ["e4  .   .   .   .   .", "a2  .   .   .   e3  ."],
    [rest(6), rest(6)],
    ["f4  .   .   .   e4  .", "d2  .   .   .   a2  ."],
    ["d4  .   .   .   .   .", "bb2 .   .   .   .   ."],
    [rest(6), "a2  .   .   .   .   ."],
    ["d4  .   .   .   .   .", "d2  .   .   .   .   ."],
  ]),
  // somebody's got married, or somebody's been born, or it's just stopped raining
  joy: tune(0.2, 0.5, [
    ["d4  .   f#4 a4  .   f#4", "d2  .   .   a2  .   ."],
    ["g4  .   f#4 e4  .   d4 ", "g2  .   .   d3  .   ."],
    ["f#4 .   a4  b4  .   a4 ", "d2  .   .   a2  .   ."],
    ["f#4 .   e4  e4  .   .  ", "a2  .   .   e3  .   ."],
    ["d4  .   f#4 a4  .   f#4", "d2  .   .   a2  .   ."],
    ["g4  .   b4  a4  .   g4 ", "g2  .   .   d3  .   ."],
    ["f#4 .   d4  e4  .   c#4", "a2  .   .   e3  .   ."],
    ["d4  .   .   d4  .   .  ", "d2  .   .   d3  .   ."],
    ["b4  .   a4  f#4 .   a4 ", "g2  .   .   d3  .   ."],
    ["b4  .   a4  f#4 .   d4 ", "d2  .   .   a2  .   ."],
    ["e4  .   f#4 g4  .   e4 ", "e2  .   .   b2  .   ."],
    ["f#4 .   e4  e4  .   .  ", "a2  .   .   e3  .   ."],
    ["d4  .   f#4 a4  .   f#4", "d2  .   .   a2  .   ."],
    ["g4  .   b4  a4  .   g4 ", "g2  .   .   d3  .   ."],
    ["f#4 .   d4  e4  .   c#4", "a2  .   .   e3  .   ."],
    ["d4  .   .   d2  .   .  ", "d3  .   .   .   .   ."],
  ]),
};
