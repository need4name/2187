import { MapView } from "./map/MapView";

// Step 1 of the first playable: the Marlbrook and Bromsgrove map, nothing else yet.
export function App() {
  return <MapView url={`${import.meta.env.BASE_URL}maps/marlbrook.json`} />;
}
