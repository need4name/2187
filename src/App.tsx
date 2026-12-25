import { GameScreen } from "./screen/GameScreen";

// Marlbrook and Bromsgrove, for now: the first real place there is to play.
const maps = `${import.meta.env.BASE_URL}maps/`;
export const App = () => <GameScreen map={`${maps}marlbrook.json?${__MAPS__}`} nav={`${maps}marlbrook.nav.gz?${__MAPS__}`} />;
