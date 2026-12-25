// Keeping the game between visits (bible 15): in the browser's own store, by itself at every part of the day, and in
// three places of your own; and as a file you can carry somewhere else.
import type { Kept } from "../tell/pages";
import { cap, inWords } from "../world/words";
import { dateOf, dayOf } from "../world/calendar";
import { heads } from "../world/people";
import { upToDate } from "../world/older";
import { VERSION } from "../world/start";
import type { World } from "../world/types";
import type { Yards } from "./scenery";

export interface Saved {
  is: "2187";
  v: number;
  /** when it was put away, by the clock on the wall */
  at: number;
  w: World;
  yards: Yards;
}
export const SLOTS = 3;
const NAME = "2187", STORE = "games";

export const saved = (w: World, yards: Yards, at: number): Saved => ({ is: "2187", v: VERSION, at, w, yards });
/** A game that was kept, brought up to date if it's an old one. Nothing, if it isn't a game, or it's from a version that's newer than this. */
function opened(s: Saved | null | undefined): Saved | null {
  try {
    if (s?.is !== "2187" || !(s.v <= VERSION) || !s.w?.people || !s.w.home?.ring) return null;
    return { ...s, v: VERSION, w: upToDate(s.w, s.v) };
  } catch {
    return null;
  }
}
/** A game from a file, if that's what it is. */
export function readSaved(text: string): Saved | null {
  try {
    return opened(JSON.parse(text) as Saved);
  } catch {
    return null;
  }
}
const label = (s: Saved | null) => {
  if (!s) return null;
  const day = dayOf(s.w.t), on = new Date(s.at), two = (n: number) => String(n).padStart(2, "0");
  return { says: s.w.over ? `Day ${day + 1}. The end of it.` : `Day ${day + 1}, ${dateOf(day).says}. ${cap(inWords(heads(s.w)))} of us.`, at: `put away ${on.getDate()}/${on.getMonth() + 1} at ${two(on.getHours())}:${two(on.getMinutes())}` };
};

const open = () =>
  new Promise<IDBDatabase>((done, no) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => done(r.result);
    r.onerror = () => no(r.error);
  });
const ask = <T,>(mode: IDBTransactionMode, what: (s: IDBObjectStore) => IDBRequest<T>) =>
  open().then((db) => new Promise<T>((done, no) => {
    const r = what(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => done(r.result);
    r.onerror = () => no(r.error);
  }).finally(() => db.close()));

/** The games that are kept. Where a browser won't keep anything (a private window), the game still plays. */
export class Keeper {
  private had: Record<string, Saved | null> = {};
  /** What was learned the hard way about each sort of metal: that outlives any one game. */
  lessons: Record<string, number> = {};
  works = true;

  async wake(): Promise<void> {
    for (const k of ["auto", ...Array.from({ length: SLOTS }, (_, i) => `slot${i}`)])
      try {
        this.had[k] = opened(await ask<Saved | undefined>("readonly", (o) => o.get(k)));
      } catch {
        this.works = false;
        this.had[k] = null;
      }
    try {
      this.lessons = (await ask<Record<string, number> | undefined>("readonly", (o) => o.get("lessons"))) ?? {};
    } catch {
      this.lessons = {};
    }
  }
  /** Something went wrong with one of these, in some game or other. */
  async learned(more: Record<string, number>): Promise<void> {
    if (Object.keys(more).every((k) => this.lessons[k])) return;
    this.lessons = { ...more, ...this.lessons };
    try {
      await ask("readwrite", (o) => o.put(this.lessons, "lessons"));
    } catch {
      this.works = false;
    }
  }
  async put(k: string, s: Saved): Promise<void> {
    // the world goes on changing, so what's kept is a copy
    const copy = structuredClone(s);
    this.had[k] = copy;
    try {
      await ask("readwrite", (o) => o.put(copy, k));
    } catch {
      this.works = false;
    }
  }
  get(k: string): Saved | null {
    const s = this.had[k];
    return s ? structuredClone(s) : null;
  }
  get kept(): Kept {
    return { auto: label(this.had.auto ?? null), slots: Array.from({ length: SLOTS }, (_, i) => label(this.had[`slot${i}`] ?? null)) };
  }
}
