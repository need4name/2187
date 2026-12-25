# To discuss

What still needs talking through, agreeing, mocking up and locking, in order. ✓ = agreed for now.
"Research" marks points from `docs/research/zombies-arent-real.md`.

## Build the first playable (now)

Survive and rob in Marlbrook and Bromsgrove, built one step at a time. Each step: talk it through,
agree it, build it, try it on your phone at the game's link (https://need4name.github.io/2187/),
then lock it. Anything not yet designed is a plain stand-in until its turn. The design points
further down are settled when a step needs them, not before.

**Don't forget:** when this is playable we come back and do the art properly. What's waiting is listed
under "Come back and do the art properly", just below, and every new stand-in gets added there.

1. ✓ **The map.** Marlbrook and Bromsgrove drawn in the game at the building and street zooms, moved
   around with a finger, smooth on a phone (points 37–39 below). Built: about 3.4 by 5.5 km from
   Marlbrook to Bromsgrove town centre, opening on the High Street; drag to move (a flick glides),
   pinch to jump between the two views. The phone draws it from a map file of about 0.9 MB.
2. ✓ **Walking.** One of your people walks the real streets to where you tap, and never gets stuck
   (point 37). Built: tap anywhere and they walk there, keeping to streets unless cutting across is
   clearly shorter, wading brooks only to save a long way round, stopping beside a tapped building,
   going to the nearest spot they can reach when a place is cut off; the route as gold dots; a gold
   counter as a stand-in for the person; a gold pointer at the screen's edge when they're off screen.
   Checked with 20,000 random trips: every one found its way, none through a building, 99 in 100
   within 5% of the best route.
3. **Out on a raid, from a home** (points 12, 16 and 21–25), in smaller steps. On 24 December 2026 the
   home moved ahead of the inside of the chemist, so walking, zombies and home can be judged together:
   - **3a. The zombies on the streets (tried):** Mara, Tomas and Wen on the
     High Street, the wanderers, the sleepers behind the dark doorway, and creep, walk and run.
     Picture: `art/ui/on_foot.png`. Built: time only passes while they walk or you wait. Tap
     somewhere and they go, keeping wide of any zombie they can see; when somebody would hear them
     walk, or one turns up in the way, everything stops and you choose how to go on, each tag saying
     what will come of it. Press and hold to choose even on a clear street. Being heard means being
     chased; creeping or running can shake them off. Noise by a doorway stirs the ones asleep inside,
     and more of it wakes them. All the numbers are in `src/content/street/rules.json`. Checked with
     two made-up players walking hundreds of routes (`tools/street/check_street.ts`): nobody ever got
     stuck; the careful one was hardly ever heard, and the reckless one got away about nine times in
     ten. **What you found:** walking about works, but there were far too few zombies (five wandering
     in the whole town), and it has to be seen with the base built in. Both are in 3b.
   - **3b. Home by day, and far more zombies (built, waiting for you to try it):** the game opens at
     home at first light (picture: `art/ui/home_at_dawn.png`). Tap *The chemist* in Bea's note, choose
     who goes and send them, then walk them there yourself or pinch out and watch from above. They
     bring the medicine home, and the gold sun passes the rest of the day. There are about ten
     thousand zombies out in the two towns now, instead of five: about twenty in sight of the wall at
     first light and about twenty round the chemist. The ones round home and along the way were placed
     by hand (`src/content/street/bromsgrove.json`); fixed rules place the rest.
     *Being tried, to lock or change once you've played it* (marked the same way in the bible):
     - a group told to keep quiet creeps past by itself when that's enough, and stops to ask only when
       it isn't (8.2);
     - a second of walking is a minute of the day, and all of it goes four times faster while you
       watch from above (4.2);
     - some of the dead sleep on their feet outdoors by day, in the shade of a wall (7.7);
     - from far above, one small head stands for a few of them close together (7.7);
     - at most three go out together, and picking a fourth takes the last one's place (14.2);
     - all five zoom levels are open from the start (9.7).

     *Stand-ins:* going into the chemist takes an hour and they come out with the medicine (3d); the
     day stops at five in the evening (3c); in the sentence only who goes can be changed, there's one
     place to send them, and food and water don't open or run down (step 4); being caught is one line
     and "Start again".
     Checked with three kinds of made-up player (`tools/street/check_day.ts`): the careful ones and
     the ones who just take the best tag came home every time (100 trips), the reckless ones about
     three times in four. A trip takes about two minutes on foot, or half a minute from above.
   - **3c. The night at the wall (next, if you're happy with 3b):** dusk, the crowd at the gate, the
     lamps, what the wall can take, and first light again (points 12, 16, 17 and 26). Picture:
     `art/ui/after_dark.png`.
   - **3d. Inside the chemist:** the roof lifts away, the rooms, the ones asleep in there, and how the
     zombies look close up.
   - **3e. Searching and getting home:** finding things, carrying them, the walk back, how it went.
4. **The rest of the day.** Other jobs and other places, several groups out at once, every word of the
   sentence, the report, food and water running low (points 25–27).
5. **A home of your own.** Claiming a building and fortifying it (points 14–16).
6. **The opening.** The prologue and the jump to "months later" (point 35).

## Come back and do the art properly

Agreed with the pictures of the interface (24 December 2026): how it works and how it's laid out is
settled, but **the drawing is a sketch and we're coming back to do it properly.** One piece at a time,
each shown before it goes in, the same way as the map. Every stand-in we build on the way joins this
list, so nothing sketched is mistaken for finished.

- [ ] **Your people on the map:** standing, creeping, walking, running, carrying, hurt; seen from every
      side, moving properly (points 9 and 10). In the game now: two pictures each, standing and
      mid-step, and the same again crouched for creeping. At home they only stand about: nobody works,
      sits or keeps watch on the wall yet.
- [ ] **The zombies on the map:** asleep, wandering, after you, clawing at a wall, lying dead; moving
      properly; then each kind (points 12 and 51). In the game now: three ways of wandering and one for
      coming after you, two pictures each; one picture for asleep on their feet; two for lying dead.
- [ ] **Both of them close up,** at the building zoom (step 3d). In the game now: the street figures,
      signs, scuffed dirt and everything at home simply blown up.
- [ ] **Nests from outside:** the dark doorway, the scuffed dirt, the grey-green roof.
- [ ] **The streets themselves:** sand drifts, dusted-over cars, dead trees, awnings, street furniture.
      Agreed in pictures (in the bible, 12.7 and 14.1), not in the game yet.
- [ ] **The interface:** the panels, the tags, the gold buttons, the string and its knots.
- [ ] **The icons:** creep, walk, run, the sun, the lamp, home (point 34).
- [ ] **The day line:** the sky, the sun, the small heads, the crowd standing in the dark.
- [ ] **Faces:** each person's expression and clothes, and how the portrait is cut to fit its tile.
- [ ] **Home:** the walls, the yard, the fire, the shade cloth, the water tanks (points 13–16). In the
      game now: all of them, and the gate swinging open and shut, after the agreed picture; but nothing
      in the yard moves, the fire doesn't flicker, and the church is only its roof.
- [ ] **The town from above:** the three far zooms. In the game now: a first version after
      `art/map/zoom_levels.png`, with the same small round head for every zombie.
- [ ] **The edge of sight:** how colour fades to grey memory in the game itself.
- [ ] **The gold pointer** at the screen's edge when they're off screen.
- [ ] **Being caught:** in the game now it's one line and "Start again". What really happens is still to
      be designed (with point 23), and then drawn.
- [ ] **The loading screen:** in the game now it's a plain dark label.

Added while the pre-alpha was built. All of these are in the game as plain drawings that do the job:

- [ ] **Children:** a young child has a grown-up's face made small, and there are no child figures.
- [ ] **The machines' people:** three portraits, a head and a figure. The most important faces in the game
      after your own eight, and they're only a first idea.
- [ ] **Small heads for everybody who isn't one of the first eight:** by hairstyle and colour only.
- [ ] **Home as it grows:** tents, graves, the stove, the pump, drying racks, crates, building sites, glass
      over the beds, wall lamps, spikes, towers, the mast, roof panels; every wall material, new, knocked
      about, patched and broken through.
- [ ] **Other camps' walls and yards:** the same kit as yours in other colours. Each should be somewhere
      you'd know with the colour turned off.
- [ ] **The fire by day:** from above it looks like an eye.
- [ ] **The town as it was, and as it fell:** the first page and the last page of the opening show May.
- [ ] **Insides of buildings, all of it:** floors, walls, doors, about thirty kinds of furniture, the goods,
      your people and the dead at that size, and guards. Two pictures each, no turning round.
- [ ] **The opening's four floors:** the light board, the old screen, the clock, the steps, the candles, the
      signpost, the road; people going about their morning; and the moment they stop and turn, which
      deserves to be the best-drawn thing in the game.
- [ ] **The rest of the icons:** goods, jobs, works, throw, kick, bag, sweep, lean on a door.
- [ ] **The title:** four digits on a string.
- [ ] **On an iPad on its side,** the gold string from the head on the map to the card of whoever's calling.
- [ ] **Sound and music:** every sound is worked out by the game from nothing, and the five tunes are played
      by a made-up guitar. Real recordings, and a real person playing, would be another thing altogether.

## Test version: design points (first playable: survive and rob in Marlbrook and Bromsgrove)

### The map
1. ✓ Ground and street stages: the four stages and a brightness step for each kind of surface
   (in the bible, 14.1). Still open: whether loose bones and belongings from the day are shown.
2. ✓ Seasons and weather: spring flush, a burning summer noon, dust storms, autumn storms, a wet
   grey winter, the rare white week (in the bible, 14.1).
3. ✓ Night: a dark grey night (not blue), gold light for people, cyan for machines, camps as lit
   islands (in the bible, 14.1).
4. ✓ Sight: the four levels (seeing now; seen recently held still and fading; seen long ago only the
   big shapes; never seen black), far-off fires seen in the dark, a wide soft edge to the play area
   (in the bible, 9.6 and 12.1).
5. The town centre and places to raid, in three steps:
   - ✓ Searched or not: told by the door, the sand and a gold mark at the gate; the information view
     answers "where haven't we searched?" (in the bible, 14.1).
   - ✓ The town centre: narrow shop plots cut from the map's blocks, pitched fronts and flat extensions
     behind, pale paving, real landmarks, awnings for the far side (in the bible, 14.1).
   - ✓ Places to raid: chemist, supermarket, surgery and hospital told from above by shape and story;
     place signs (a blank board until read, then a bold symbol with a gold rim); seven symbols; only
     kinds of place that could last 150 years; charge rare (in the bible, 14.1).
   Still open: whether the centuries also show on the buildings themselves (old brick, a smashed
   2060s smart-glass front, 2187 tarps and planks).
   **Research:** use places at 50% confidence or more and not closed, matched to the building they
   stand in; only the kinds that matter (medical, food, hardware, police, schools, stations), dropping
   home businesses at houses and duplicates (in the bible's data rules).
6. Street furniture: UV shades, misters, rain catchers.
   - ✓ First tried at 2 pixels a metre: too coarse, small things turned to specks. That led to the
     **drawing style and zoom** decision: finer pixel art at 4 pixels a metre, five fixed zoom levels
     with the same pixel size on screen (in the bible, 9.7 and 14.1).
   - ✓ Levels revised: the step at 8 pixels a metre dropped (it gave nothing in play) and a farther
     level added at half a pixel a metre, most of a town centre on one screen. The building and street
     views are open from the start; the far three unlock as the camp grows.
   - ✓ Street furniture at the new detail, at each zoom level where it shows (in the bible, 12.7).
   - ✓ Around the world: the climate decides what's needed, the region how it's built, with one or
     two real signature pieces per region (in the bible, 12.7).
   - ✓ Hong Kong, on Robinson Road by the covered escalator. Tall buildings' walls drawn at most four
     floors tall, shadows full length (in the bible, 14.1).
   - ✓ The Gulf, on Tahlia Street in Riyadh (drawn inland: the coast cities are sea at the start).
     Roofs made busy with stair huts, sand and plant, so big flat roofs don't read as empty.
   - ✓ Japan, in the lanes north of Hachioji station in west Tokyo (well above the risen sea). Roofs
     busy from the start: aerials, solar water heaters, tanks on stands; balconies on the flats.
   - Paused until the first playable is done: the other regions, one at a time (the USA next, on
     East Colfax Avenue in Denver).
   - Still open: how hills and slopes show (in Hong Kong only the stair streets tell you).
   - Then: redraw the agreed map cards (ground, seasons, night, sight, searched, town centre, places,
     signs) at the new detail. What was agreed in them stands; only the drawing changes.
7. **New: view switches.** One map, a few information views (what buildings are, heights or sight
   lines, danger). Research: their "Classes" and "Height" toggles work well.
8. **New: real geography as tactics.** How bridges (block or bring down), tall buildings (see
   further), dry green (burns) and the tide (cuts routes) show on the map.

### People on the map
9. Your crew at play size: walking, working, carrying, guarding, hurt. Agreed so far: they stand
   straight, wear their own colours and a gold scarf (in the bible, 7.7). Sketched only.
10. ✓ Telling people apart: yours by their colours and gold scarf, the dead by shape and grey-green.
    The outline rule stays, and a red edge on one of the dead means it has noticed you (in the bible,
    7.7 and 14.1).
11. Strangers and other groups' people.
12. The dead. ✓ Asleep, wandering and after you; heads from above; nests and the clues to them; their
    hours on the day line (in the bible, 7.7). Being tried: some asleep on their feet outdoors by day.
    Still open: the kinds, how they crowd at walls and doors, bodies on the ground.
    **Research:** a crowd must still read when it's huge; decide how big crowds are drawn.

### Your base
13. ✓ Camp colour filter: blue yours, red enemy, violet neutral (yellow clashed with the summer
    light), green ally; the colour never changes with weather or time of day (provisional). Still to
    check: red and green for colour-blind players.
14. Claiming a building: before and after; rooms showing from outside.
15. Fortifying: windows, doors, roof lookouts and gardens.
16. ✓ Walls, scrap and timber tier: planned → built → worn → badly damaged → breached → repaired;
    health bar only on tap. Still to do: the other tiers (junk, containers, reinforced).
17. **New: red breach flags,** left on the map where a wall gave way, so you see what failed
    (research).
18. **New: the cost of a bigger camp:** how the player sees that a longer wall is thinner
    (material, guards, repairs per stretch) before committing (research). Also whether camp size
    unlocks anything about the zoom, now that home and sending people out need the far levels from the
    start.
19. Gates and watchtowers. **Research:** a gate is a cut in the movement network; decide how gates
    open and close for your people but not the dead. In the game now: it opens as your people come up
    to it and shuts behind them, and the dead can't use it.
20. Things being worked on: how repair or building in progress shows.

### Heists (inside buildings)
21. The inside view: roof fading away, floors, walls, furniture, cover.
22. Noise. ✓ On the streets: a dashed line round the way ahead for each pace, and three tags that say
    who'll hear (in the bible, 8.2). Still to do: inside buildings, and sleepers waking.
23. The heist steps: approach, searching, pulling out, walking home.
24. The results screen.

### The day
25. A turn. ✓ Sending people with one sentence, the day line, the gold sun in place of "End Turn", and
    calls that stop everything (in the bible, 4.2 and 14.2). In the game now for one group and one
    place, by day. Still to do: the end-of-day report.
26. The night report. **Research:** show where the defence failed (breach flags) and what it
    cost.
27. Upkeep: food, water, charge, and running low. ✓ Said as one plain line at home, no counters.
28. **New: nights the dead can't reach** (a bridge down, a sealed camp): how a stalled fight ends
    (research).

### Screens
29. ✓ The main map screen on a phone and an iPad: one gold string through everything (in the bible,
    14.2). iPad portrait was never drawn as a picture: in the game it's the phone's layout with more
    of the map, waiting for you to see it.
30. A person's details screen.
31. The base and building screen.
32. The heist screen: on foot is agreed (`art/ui/on_foot.png`); inside a building comes with 3d.
33. Start selection: the first two menus need more character. **Research:** centre each start on
    the busiest spot, the densest cluster of buildings.
34. Icons: the pixel icon set (sketched for now).

### The prologue
35. ✓ How the tutorial opens, and the jump to "months later". In the pre-alpha: a kitchen, the chemist's, two
    minutes of road, a night in the church, and a page of what got written down after.

### Sound
36. ✓ Base sounds, the dead, noise cues, a few music sketches. In the pre-alpha: about forty sounds, the air of a
    place, and five short tunes, all worked out by the game itself.

### Tech groundwork (research: the biggest risks)
37. ✓ **New: movement on real streets.** This is where the other game struggled most (people
    stuck, detours, walking into danger). Decided with step 2: a walking map of everywhere except
    the buildings as drawn and deep water, kept half a person's width clear, cut into triangles
    (street, open ground, water to wade); routes found across them and pulled tight. Since then:
    steering round the dead (3a), and your wall and its gate cutting routes (3b). Still to come: walls
    built and broken while you play (point 19), interiors (point 21).
38. ✓ **New: performance on a big map.** Decided with step 1: the phone draws the map itself from a
    small map file, a tile at a time in the background, and keeps what it drew. Marlbrook and
    Bromsgrove (about 19 square kilometres) is a 0.9 MB download; a tile takes about 15 thousandths
    of a second to draw. The measurements that led there:
    - Measured on the Hachioji mock-up: about 10 MB a square kilometre at the closest zoom, about
      1 MB at the normal zoom, far less further out. A start of a square kilometre or two is about
      10–25 MB, downloaded when it's picked, too heavy. Drawing on the phone instead still gives
      every player the same pictures, because the pieces are placed by fixed rules from the map.
    - Playing your own area: see item 65.
39. **New: map data rules.** 3 m per floor when only floors are known; drop underground buildings;
    fixed river, canal and stream widths; OpenStreetMap first, Overture filling gaps.
40. **New: licensing.** Publish the derived map data and our conversion script (ODbL), ship the
    licence texts, list every Overture source in the credits.

## Final version (later)

### The world
41. Factions: each group's camp, people and look.
42. Diplomacy screens.
43. Trade and the market.
44. Rivals heisting you: what an attack on your base looks like.
45. Ending a faction: remnants and rebuilds.
46. The coalition and its name.

### The machines
47. Machine things: drones, machine communities, the perfect cyan look.
48. What only chipped crew see.
49. Clues the world leaves lying around.
50. The machines' plan advancing: the world and the music changing.

### Zombies, full set
51. Every kind, the implants, the sun tiers, the network, hordes.

### People and lives
52. Relationships and romance.
53. Children, ageing, the leader passing on.
54. Implants on your own crew.
55. Stress, injuries, the bite, grief.

### The world map
56. **Sea level, for places half under water.** Many players will want to start in their own area,
    and for lots of them that's a town half under the sea. The bible has the rules (12.4) but nothing
    is drawn yet. Talk it through in steps:
    - See it on real places: the 50 m higher coastline drawn over a few real towns and cities (a
      coastal town, a big city such as London, the Gulf coast, Hong Kong's drowned tower districts),
      so we know what players will meet.
    - What it looks like: drowned streets, tower tops standing out as islands, tidal streets,
      salt-blighted ground, tide marks on walls, at each zoom level.
    - How it plays: tides cutting routes between turns, floors going damp, tidal and drowned, boats,
      heists below the waterline at low tide, the dead coming up out of the water, sea walls against
      surges.
    - What it means for starts: which coastal starts play well, and what a start that's mostly sea
      offers.
    - Wind towers come back here, on the drowned Gulf coast (12.7).
57. Rich and poor districts.
58. Wonders: mirrors, the beam, cults.
59. Other regions and cities.
60. The wider world: radio, refugees, sea traders.

### Systems
61. Outposts; tearing buildings down.
62. Fast-forward.
63. Endless mode, saves, difficulty. **Research:** small number changes (cooldowns, costs) can
    change the whole feel; balance with many playtests and a simulator.
64. Later: vehicles and fuel, boats and expeditions, speedrun mode.
65. **New, maybe:** a "type any town" mode beyond the hand-picked starts. Their most loved
    feature, but hand-picked starts stay our quality bar. Players will want their own street, and
    hand-picked starts only cover places we've built. Letting anyone play anywhere would need a
    server building each town on request: minutes per town, a running cost, and no check by hand.
    Decide before launch.
66. **New, maybe:** co-op. Players loved it in the other game; not in our plans so far.

### Polish
67. iPad layout, final music and sound, accessibility (colour-blind safety, text size).

## Waiting on the user
- Which games' look they love.
