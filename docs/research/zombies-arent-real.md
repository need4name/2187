# Research: Zombies Aren't Real (Jogamedev, 2026)

Notes on how another real-map zombie game solves problems we also have. It's a reference only;
we don't copy its look or design. Read 19 December 2026 from the Steam page, the developer's map
data page and its `geobake.py`, the Overture Maps API blog write-up, the Crit Pick review and the
Crit Pick interview with the developer (links at the end).

## What it is

- Horde defence in real cities. Top-down, 3D extruded blocks, a distant "commander" view. You get
  a budget and time to plan, then the outbreak spreads and the score is the share of civilians alive.
- Early Access since 13 November 2026, $9.99, Windows and Apple Silicon Macs. About 95% positive
  (roughly 2,900 recent reviews on Steam). 1.0 planned for 2027.
- 13-city campaign (Boston, Miami ... an 11-stage New York); Free Play builds any town in the US or
  Europe from a typed postcode; level editor; Steam Workshop passed 6,000 maps in about two weeks.
- Online co-op (the review says 2 players, the store now says up to 4).

## Real maps: how they do it

**Data**
- Custom maps: almost entirely **Overture Maps** (the same source we use). The showpiece maps
  (New York, Venice) come from OpenStreetMap through Overpass. Where OpenStreetMap lacks a
  building's height, roof shape or use, they take it from the Overture building whose centre falls
  inside it.
- Layers they keep:
  - **Buildings:** footprint, height, floor count, roof shape and subtype. Underground buildings
    are dropped. A building with only a floor count gets **3 m per floor**. Kinds: residential,
    commercial, industrial, education, medical, religious, civic, transportation, entertainment,
    agricultural, military, service, outbuilding.
  - **Roads:** about 17 classes, each mapped to a width in the game, plus bridge and tunnel flags,
    names and segment ids.
  - **Water:** areas (ocean, lake, river, reservoir, pond, canal, dock, bay, strait), plus
    centrelines with fixed widths: river 14 m, canal 8 m, stream 4 m.
  - **Green:** parks, cemeteries, gardens, allotments, orchards, pitches, golf, meadow, forest,
    grass and shrub, reduced to two kinds (grass or forest). **Fire spreads over green.**
  - **Places:** the use of each building (pharmacy, police, hospital and so on). Overture places
    are kept only if at least 50% likely to exist and not permanently closed. Each place goes to
    the building it stands in.

**Processing**
- `geobake.py` uses DuckDB, numpy, shapely and pyarrow, much like our scratch tools.
- It pre-bakes the US and Europe into **zoom-13 web-map tiles (about 2–4 km across)** in their own
  compact binary format.
- Coordinates are stored in units of 1e-6 degree (about 11 cm), delta-encoded and then compressed.
- Big water or park shapes are clipped per tile, with about 40 m of overlap so pieces meet without
  gaps. Small ones are stored whole in every tile they touch.
- The game downloads only the tiles for the chosen place, and keeps 800 m loaded beyond the play
  area.
- **Choosing a map centre:** a density grid of 16×16 cells per tile (about 150–250 m each) counts
  buildings. For each postcode they pick the **busiest spot**, the cell with the most buildings
  nearby (a box sum over a summed-area table), so a map lands on the town's dense part and not the
  middle of its area.
- Their biggest stage is a circle of about 191 km² (radius 7.8 km) in New York.

**Licensing (how they handle it, so we can plan ours)**
- Overture buildings, transportation and base are **ODbL (share-alike)**. They publish the derived
  data and the program that makes it (the "method of making" the ODbL asks for), with a licence
  file explaining every source.
- Places are CDLA Permissive 2.0, Foursquare's part Apache 2.0, AllThePlaces CC0. The licence texts
  ship beside the data.
- A long credits line (OpenStreetMap, Overture, TomTom, Microsoft, Esri, Google Open Buildings,
  IGN BTN, GeoNames) appears on the store page and the credits screen.
- **For us:** if we ship derived Overture data we need the same, published derived data plus our
  conversion script, before launch.

## How it looks and reads

From two official screenshots: Lower Manhattan, and Amsterdam with the mortar panel open.

- **The city stays neutral, and play is drawn as colour on top of it.** Buildings are flat tan
  blocks with no texture, streets dark grey, water blue, parks green.
- **Infection is a purple wash** flooding streets and blocks (we have red = danger and a camp
  colour filter; same idea of a colour state laid over neutral ground). The spreading front is
  bright green lines.
- **Civilians are thousands of white dots,** readable as a crowd, not as people.
- **Special buildings are coloured by use** (magenta, teal, purple). The Overture blog version uses
  red for hospitals and pharmacies, blue for police and fire, orange for food and hardware, purple
  for schools, cyan for stations.
- **The UI is plain, flat and monospace.** A bottom bar groups actions: Deploy (unit plus price),
  Civilians (Corridor $/ten, Hold), Build (Safe zone $/cell, Wall, Fortify, Gate) and View (Classes,
  Height). A unit card shows stats as bars, plus value, refund and level up. "CIVILIANS SAFE: 2% –
  NEED 10%" sits at the top centre.
- **View toggles:** "Classes" colours buildings by kind and "Height" shows heights. One map, several
  information views; useful for our sight and zoom layers.
- **Critics:** the view is "impersonal"; the readable crowd means individuals don't matter.

## Design lessons from the developer (interview)

- **Show the player where the plan failed:** after a loss, the next planning phase puts **little red
  flags where the safe-zone wall was breached**. That fits our walls work (breaches in red, and
  repairs left visible as history).
- **A larger safe zone costs more,** priced per cell, so you can protect more people but defend them
  less. A real trade-off from the map. It matches our "grow too fast and you're thin".
- **Real geography makes the puzzle.** Bridges are choke points and can be destroyed (about 100
  viewers asked for it). Snipers get more range from tall buildings (real heights). Fire spreads
  over real green space. Emergent combinations followed, like a playtester's minefield on a bridge
  that kills the funnelled horde and also brings the bridge down.
- **Small numbers change the genre:** making abilities renewable turned it from a thoughtful
  strategy game into a hectic boss fight. Our pace and noise rules need the same care.
- **Stalled battles:** if a destroyed bridge cuts zombies off from every safe zone, a 60-second timer
  ends the battle in victory (patch 0.43.1). We need rules like this for nights the dead can't
  reach.
- The developer uses AI for technical work and says design, balance and feel are the hard part:
  "tons and tons of QA and playtesting".

## What players complain about

- **Civilian pathfinding:** they stand still, take long detours, walk into infected streets, get
  stuck on buildings. The first update was mainly about this (they now flee threats and head for
  safe-zone gates sooner).
- **Performance on large maps,** uneven unit balance, wanting more modes.

## Spreading along real streets (Overture blog method)

- Overture `transportation/segment` features list their **connectors** (junctions) and how far along
  each one sits. Linking them gives a street graph, and a shortest-path search from the outbreak
  gives the walking distance to every junction. Divide by speed to get arrival times.
- **A gate is just removing a street's edges.** Footpaths and service roads are in the graph, so
  filter by class if the dead should keep to main roads.

## What this means for 2187

1. **Our data pipeline is on the right track** (Overture, with OpenStreetMap filling gaps). Adopt
   their small rules:
   - 3 m per floor when only floors are known
   - places at 50% confidence or more and not closed, matched to the building they stand in
   - fixed water widths
   - a busiest-spot rule for centring a start
2. **Build movement on the Overture connector graph from the start** and test walking early on
   Marlbrook and Bromsgrove. Pathfinding is where they got hurt. Our people move by streets *and*
   through gaps, yards and buildings, so we need a walk grid as well, not just the street graph.
3. **Licensing is a launch task:** publish the derived data and our conversion script, and list
   every Overture source in the credits.
4. **Keep the city neutral and put meaning on top** (they use a purple tide and colour by use; we
   use the camp filter, red for danger, gold for yours). The ground must stay calm for that to
   work.
5. **Mark failures on the map** (breach flags) and let real geography make the tactics (bridges,
   tall roofs, green that burns, which for us is dry and scorched). Our sea-level flooding and
   heat are our equivalents.
6. **Where we stay different:** they are distant, impersonal and about one outbreak. We are close,
   personal (named crew, families, portraits), hand-drawn pixel art, and about living for years.
   Their "any postcode" is attractive, but hand-picked starts stay our quality bar. A postcode
   mode could come later.

## Sources

- Steam store page: https://store.steampowered.com/app/5185890/Zombies_Arent_Real
- Map data page and zip (geobake.py, LICENSE.txt): https://www.jogamedev.com/zar-map-data.html
- Overture Maps API blog: https://www.overturemapsapi.com/blog/2026/12/05/zombies-arent-real-built-on-overture-maps
- Crit Pick review: https://critpick.me/blog/zombies-arent-real-review/
- Crit Pick interview: https://critpick.me/blog/zombies-arent-real-interview/
