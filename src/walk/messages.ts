// What the screen and the route-finding worker say to each other. Places are in map units.

export type ToNav =
  | { type: "load"; url: string; start: [number, number] }
  | { type: "route"; id: number; from: [number, number]; to: [number, number] };

export type FromNav =
  /** the walking map is ready; `at` is the start moved onto it if it wasn't */
  | { type: "ready"; at: [number, number] }
  | { type: "route"; id: number; pts: number[]; slow: number[]; exact: boolean }
  | { type: "error"; message: string };
