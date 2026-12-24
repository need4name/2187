import { StreetScreen } from "./street/StreetScreen";

// The first playable, step by step: Marlbrook and Bromsgrove, and three of your people out on the High Street.
export function App() {
  const maps = `${import.meta.env.BASE_URL}maps/`;
  return <StreetScreen map={`${maps}marlbrook.json`} nav={`${maps}marlbrook.nav.gz`} />;
}
