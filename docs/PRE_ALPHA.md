# The pre-alpha

The whole idea in base form: every part of the design bible (`DESIGN.md`) working together in one playable game, so it can be judged as a game and not one street at a time. Working pieces first, polish later. Everything drawn only to stand in is listed in `TODO.md` under "Come back and do the art properly".

This page is the working plan, and at the bottom the running list of problems nobody saw coming and what was done about each.

## What a day is like

1. **First light.** A short report: what the night did, who came in, what's running out. Somebody says what's most on their mind, with the words that matter tied, so touching them does something about it.
2. **Send people out** with a sentence: who, where, for what, how, and what to do about trouble. Up to three groups. Everyone else has something to do at home.
3. **The gold sun** runs the day until somebody needs you. Watch from above, or go down among them.
4. **At a door** you go in with them (turn by turn, on the building's own floor), or leave it to them.
5. **Evening.** They come in, or they're late. Who keeps watch, and are the lamps lit?
6. **The night at the wall** passes with a report, or it's bad enough to be played.
7. When nothing needs you, **let the days go by**: weeks in seconds, until something does.

Over that sit the slower things: walls and rooms, other camps and what they think of you, people falling in love, getting hurt, growing old, and whatever else is going on out there.

## How it's put together

- **`src/world/`**: everything that lasts, as one plain object (`World`), and pure rules over it: seed and state in, state out. Runs whole campaigns with no screen (`tools/world/`).
- **`src/street/`**: the ground your people walk on right now: several groups, the dead near them, noise, choices.
- **`src/inside/`**: the turn-based floor of a building.
- **`src/night/`**: the wall after dark.
- **`src/game/`**: joins those up and holds the clock. Lives in a worker. What you do goes in as a short string (`open:person:mara`), what to show comes out as plain data.
- **`src/tell/`**: every word on screen, made from the state: the line at home, the sheets, the notes, the report. A sheet is a list of blocks (words with `[tied|act]` parts, faces, knots, lines, a balance), so a new page is a function, and a test can follow every link there is.
- **`src/ui/`**: draws those blocks. It decides nothing.
- **`src/content/world/`**: the numbers, names, places, camps, events and lines.

Leaving it to them, or letting the days go by, uses the same rules as playing it, with a careful player's choices filled in, so the two never disagree by much.

## The state that lasts

`World`: seed, day, hour, weather · people (stats, skills, nature, body, bite, implants, look, genes, parents) · bonds between them · your camp (ring, gate, wall by eight sides and the gate, claimed buildings and rooms, beds and tanks, stores, settlers, spirits, jobs) · places (what's left, who sleeps there, what you know) · other camps (people, leaders, stores, opinions with reasons, dealings with each other, plans) · groups out and what they were asked · calls waiting for an answer · the slow story's counters · what's been found · the record of what happened.

## Order of building

- [ ] Real places on the real map
- [ ] The world's rules, with campaigns simulated
- [ ] Portraits, heads and figures for anyone, made in the game
- [ ] Interface: home, sheets, sentences, calls, report, saves, start screen
- [ ] Several groups on the streets, by day and by night
- [ ] Inside buildings
- [ ] The night at the wall
- [ ] Walls and rooms that grow on the map; other camps on the map
- [ ] Trade, pacts, raids, politics
- [ ] Lives: love, children, age, injuries, bites, implants, stress
- [ ] The slow story and its endings
- [ ] Prologue, sound, letting time go by, jumping ahead
- [ ] Testing, documents, publishing, report

## Problems nobody saw coming, and what was done

### The world and its days

| # | Problem | What was done |
| --- | --- | --- |
| 1 | Everybody dying of thirst on the same morning, and dry spells that lasted six weeks. | Running short is put to you as a choice before anybody's hurt by it; there's a pump to mend; and one day in every eight is always wet. |
| 2 | Food sat at nothing for months every winter. | Glass over the beds, and farms you can put people on for the season. |
| 3 | Letting the days go by was interrupted every day or two, mostly by hunger, bad nights and the same questions again. | A question you've answered before is answered the same way; people run their own errands; a night they can clearly hold doesn't stop the clock. It's now about once every four days, and falling as a camp gets steadier. |
| 4 | Letting the days go by would have been no use, because nothing got done. | People get on with things while you're not looking, on the same rules the test players use, and small matters are settled and told to you in the report. |
| 5 | The days could start themselves again in the middle of a night you were playing, and never move. | Days can't run while a night's being played. |
| 6 | Nearly every other camp died out within a year. | Stronger walls, kinder winters, and room to recover. Five or six of the six now see out a year. |
| 7 | A player pressing buttons at random survived everything. | More danger at the wall, on the road and indoors, and worse when a wall gives way. |
| 8 | Every written line with an apostrophe in it was silently cut in half. | A different way of marking where a line ends, and a test that reads every line in the game. |
| 9 | Games ended on day four because lines meant for the end of the story were being drawn like any other. | The end's kept apart, and scrambled in the files so nobody trips over it. |
| 10 | When a leader died, nobody asked who should be next. | It's put to you, with the three likeliest people and a reason for each. |

### The real map

| # | Problem | What was done |
| --- | --- | --- |
| 11 | The map's pins for shops and clinics miss their buildings, and some are there twice. | Seventy-nine places near home were matched to real buildings by hand. |
| 12 | Ground meant for one of the camps turned out to be a street of houses, because businesses are registered at people's homes. | Each camp's ground was checked by eye and moved. |
| 13 | Buildings had no names, and any house that wasn't one of the seventy-nine meant nothing. | Real street names, 229 more buildings near home, and you can go through the houses on a street. |
| 14 | Moving a wall means cutting the walking map again: 120,000 corners of it. | Only the part that's changed is cut. About a third of a second. |
| 15 | The tool that cuts walls in works on one box round everything it's given, so six camps at once meant the whole town. | Each camp's wall is cut in turn and the ways through are found afterwards. |
| 16 | The dead stood about inside other camps' walls, slept leaning on yours, and walked straight across your yard on their way round it. | Kept off every camp's ground and clear of every wall, and they go round the outside. |
| 17 | After dark there was almost nothing outside, because the rules only counted the ones pressing on the wall. | Every night has a crowd that drifts in at dusk and off at dawn, and what's said on the line is what you can count. |
| 18 | Thirty people with nothing to do all stood in one heap by the fire. | They spread out round the yard. |

### Out with a group

| # | Problem | What was done |
| --- | --- | --- |
| 19 | Walking a group had been tied to one shop placed by hand, and one camp. | Rebuilt so any group can be walked anywhere on the map. Being caught is a question with answers, settled by the same rules as any other fight. |
| 20 | Taking hold of a group in the middle of a street could put them right on top of the dead. | The nearest are a bit further off at the moment you take over. |
| 21 | A group could go through a door with the dead right behind, and find them still standing there an hour later. | They have to be shaken off first, and they've wandered off by the time anybody comes out. |
| 22 | A group told to come home half way there would have jumped to where it was going first. | The game remembers how far they'd got. |
| 23 | You could hand over food and swear to a pact over the radio. | The radio's only for words. Anything else needs somebody to go, and there's an answer that starts that. |

### Inside buildings

| # | Problem | What was done |
| --- | --- | --- |
| 24 | The first step in showed almost nothing but dark. | By day people can see in through the front windows. |
| 25 | Furniture cut off corners of rooms in one floor out of every seven. | Each piece is only kept if everywhere can still be walked to from the front door. |
| 26 | Creeping everywhere was always the right thing to do. | Sleepers feel somebody warm close by, and the button says so: "close past two of them". |
| 27 | Playing a building brought home less than leaving them to it. | More of what's there is out on the floor to be taken. Playing it well now finds nearly twice as many special things and gets people hurt half as often. |
| 28 | Nobody could work at a lock because a friend was standing in the only spot. | Anybody with nothing to do shuffles aside. |
| 29 | The dead locked in the police cells hunted for a way through the bars for ever. | They press against them instead. |
| 30 | One of the dead got stuck behind others asleep, so a visit never ended. | It shoves past, and wakes them. |
| 31 | Robbing another camp, a careful thief was seen nearly every time: guards turned at random, nothing showed where they'd look, and people beside you blocked your way out. | Guards walk the same round every time, their next steps are dotted, the ground they can see is outlined, you can look over the wall before you go in, furniture hides you, and a glimpse only makes them wary at first. |
| 32 | A guard in a green hood looked like one of the dead. | Living people never wear green. That colour's theirs. |
| 33 | Touching something far off slid your own people under the card. | The view keeps both in sight. |
| 34 | Touching the floor just past an open door offered to shut it. | Walking through comes first. |
| 35 | People at a door said the same two lines every turn. | They speak when it starts, when it's giving and when it's going, and never use the same words twice running. |

### The night at the wall

| # | Problem | What was done |
| --- | --- | --- |
| 36 | If nobody had been told to keep watch, nobody was on the wall on the worst night of the year. | The two who are best at it are always up there. |
| 37 | Six orders covered half a phone and pushed the view so far out you couldn't see your own people. | Two short rows of three, and the view stays where it was. |

### Words and faces

| # | Problem | What was done |
| --- | --- | --- |
| 38 | What's written on a button runs from one word to a sentence, and the panels had been measured by hand. | Every panel is a frame that stretches round its words. Answers hang side by side when they're short, and one under another when they're long. |
| 39 | Words tied with string couldn't be broken across two lines, and their knots went astray. | The knots go with the first and the last word. |
| 40 | On a small phone, the line that says how you stand has to stay one line. | Whole sentences drop off the end when they don't fit, so the first one's always short. |
| 41 | Every time somebody called, the map jumped out to a wider view. | It keeps its height, and only moves over. |
| 42 | The faces you agreed to were drawn by a separate tool, so anybody born, joining or leading another camp had no face. | The whole kit was built again inside the game, and checked against the old one on 120 people. |
| 43 | The strip along the bottom that shows the day had been drawn for one date in spring. | It follows the real light of the date. |

### The day it happened

| # | Problem | What was done |
| --- | --- | --- |
| 44 | The clues already written fix the exact minute and place of the first day. | The opening was built round them, and not the other way about. |
| 45 | Telling one person to do something made everybody else forget what they were doing. | Orders run side by side. |
| 46 | When the people beside you turn within arm's reach, there's no quiet way out. | A car horn sticks on, out in the road, and draws them off for a while. |
| 47 | The way on was on a side wall, and next to invisible. | The building was turned to face you, and ways on are picked out in gold. |
| 48 | One man stood in front of a clock that matters. | He moved. |
| 49 | The floor slid up and down every time a card came or went. | It only moves if it has to. |
| 50 | Killing everything got you both of the things you're meant to choose between. | The road fills up the longer you stay in it. |
| 51 | The strip of the day showed the dead gathering before there were any. | There are none before 10:41, and any number after it. |

### Sound

| # | Problem | What was done |
| --- | --- | --- |
| 52 | Recordings would be a big download, and somebody else's. | Every sound's worked out by the game itself from nothing. All of them together take a quarter of a second to make and add nothing to the download. |
| 53 | The browser refused the echo because it was made at a different rate from everything else, and that would have silenced the music. | It's made at whatever rate the phone is running at. |
| 54 | Recorded and measured, the wind and rain buried the guitar. | The air of a place now sits at about a quarter of what it was. |
