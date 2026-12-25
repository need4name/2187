import { lazy, Suspense } from "react";

// Marlbrook and Bromsgrove. The new game is shown with ?new until it's whole; until then, the first small step.
const New = lazy(() => import("./screen/GameScreen").then((m) => ({ default: m.GameScreen })));
const Old = lazy(() => import("./street/StreetScreen").then((m) => ({ default: m.StreetScreen })));

export function App() {
  const maps = `${import.meta.env.BASE_URL}maps/`, Screen = new URLSearchParams(location.search).has("new") ? New : Old;
  return (
    <Suspense fallback={null}>
      <Screen map={`${maps}marlbrook.json?${__MAPS__}`} nav={`${maps}marlbrook.nav.gz?${__MAPS__}`} />
    </Suspense>
  );
}
