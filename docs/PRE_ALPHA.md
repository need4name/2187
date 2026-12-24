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

| # | Problem | What was done |
| --- | --- | --- |
