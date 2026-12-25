// Places along a camp's wall: where somebody on it would stand, and where the dead would press.
import { postAt } from "../world/land";
import type { P, Post } from "../world/types";

export interface Walls {
  ring: readonly P[];
  gate: P;
  middle: P;
}
interface Spot {
  at: P;
  /** straight out from the wall */
  n: P;
  post: Post;
}
export class Rim {
  private all: Spot[] = [];
  private by: Record<Post, Spot[]> = { gate: [], north: [], east: [], south: [], west: [] };
  constructor(readonly walls: Walls) {
    const { ring, middle } = walls;
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length], long = Math.hypot(bx - ax, by - ay);
      for (let d = 1.5; d < long; d += 3) {
        const x = ax + ((bx - ax) * d) / long, y = ay + ((by - ay) * d) / long;
        let nx = (by - ay) / long, ny = -(bx - ax) / long;
        if (nx * (x - middle[0]) + ny * (y - middle[1]) < 0) [nx, ny] = [-nx, -ny];
        const s: Spot = { at: [x, y], n: [nx, ny], post: postAt(walls, x, y) };
        this.all.push(s);
        this.by[s.post].push(s);
      }
    });
  }
  /** `out` map units outside the wall there, or inside it if that's below nought. The wall's face hangs down the map. */
  private off = ({ at, n }: Spot, out: number): P => [at[0] + n[0] * out, at[1] + n[1] * out + (n[1] * out > 0 ? 7 : 0)];
  private of = (post: Post | null) => (post && this.by[post].length ? this.by[post] : this.all);
  /** Somewhere along a stretch, the same place every time for the same number. */
  spot(post: Post | null, k: number, out: number): P {
    const l = this.of(post);
    return this.off(l[Math.floor(((Math.abs(k) * 0.618034) % 1) * l.length)], out);
  }
  /** The i-th of n, evenly along a stretch, or all the way round. */
  along(post: Post | null, i: number, n: number, out: number): P {
    const l = this.of(post);
    return this.off(l[Math.min(l.length - 1, Math.floor(((i + 0.5) / n) * l.length))], out);
  }
}
