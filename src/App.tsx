import { MapView } from "./map/MapView";

// The first playable, step by step: the Marlbrook and Bromsgrove map, and one of your people walking it.
export function App() {
  const maps = `${import.meta.env.BASE_URL}maps/`;
  return <MapView url={`${maps}marlbrook.json`} navUrl={`${maps}marlbrook.nav.gz`} />;
}
