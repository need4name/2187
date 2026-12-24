// The street moves in steps, twenty a second; the screen draws sixty times a second or more. This holds the last few
// steps and slides smoothly between them, a step behind, so nobody jerks along. Pure, so it can be tested.
import type { Shown } from "./messages";
import { R } from "./rules";

const RATE = R.screenSpeed / R.tick; // steps a second

/** What to draw: somewhere between two moments. */
export interface Between {
  a: Shown;
  b: Shown;
  /** 0 = a, 1 = b */
  u: number;
}

export class Playback {
  private kept: Shown[] = [];
  private at = 0;

  get latest(): Shown | null {
    return this.kept[this.kept.length - 1] ?? null;
  }
  add(s: Shown) {
    const last = this.latest;
    if (!last || last.game !== s.game || s.step < last.step) {
      this.kept = [s];
      this.at = s.step;
      return;
    }
    // something you did changes a moment without any time passing
    if (s.step === last.step) this.kept[this.kept.length - 1] = s;
    else {
      if (this.at >= last.step && !last.running) this.at = last.step;
      this.kept.push(s);
    }
    while (this.kept.length > 2 && this.kept[1].step <= this.at) this.kept.shift();
  }
  /** Move on by so many seconds. `more` = there is still something to slide to. */
  now(seconds: number): { show: Between; more: boolean } | null {
    const last = this.latest;
    if (!last) return null;
    // keep about a step and a half behind while it runs: faster if it has fallen back, slower if it's about to run out
    const behind = last.step - this.at, want = last.running ? 1.5 : 0;
    this.at = Math.min(last.step, this.at + seconds * RATE * Math.max(0.5, Math.min(3, 1 + (behind - want) * 0.25)));
    while (this.kept.length > 2 && this.kept[1].step <= this.at) this.kept.shift();
    const a = this.kept[0], b = this.kept[1] ?? a, u = b.step > a.step ? Math.max(0, Math.min(1, (this.at - a.step) / (b.step - a.step))) : 1;
    return { show: { a, b, u }, more: last.running || this.at < last.step };
  }
}
