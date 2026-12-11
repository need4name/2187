# 2187

A mobile-first zombie survival and strategy game in the 2059 universe, about 150 years on, played on real maps. `docs/DESIGN.md` is the design bible: every decision, kept in step with the game.

## Working agreements

- The owner prefers plain, everyday language in explanations.
- **Work in stages:** plan it in plain words first, then show every piece of artwork and UI as a mockup (screenshots), and only build once the owner is happy. Build big things in stages, showing each. Never build new art or screens unseen.
- **One problem at a time.** The owner wants the game meticulous, deliberate and hand-crafted, never slop. Each piece goes: talk it through in words → agree exactly what it is → one small, focused mockup of just that piece → refine together → lock it and write it into the design bible. Don't bundle extra mockups or ideas that weren't asked for. Anything made before this agreement (map style, pub interior, sight, zoom) is a rough sketch, not a decision.
- Current order: art direction foundations → town map → sight → walls and posts → zoom and going inside → interiors (one building type at a time) → heists.
- Things marked "settled by playtesting" in the design get tuned from the owner's playtests, not decided up front.

## The spoiler rule

- The design bible holds the whole truth (the virus, the machines, the true AI, the clues). The repo is public and that's accepted.
- **The game never says any of it on screen.** No narrator, no faction intros, no glossary, no tutorial hints about it, no end-of-game reveal. The world only shows in what's lying around: room text, item descriptions, terminal logs, journal fragments, what factions want.
- In code, keep neutral names (the machines' plan is a generic "world phases" system), store late-game content scrambled in data files, and keep commit messages free of spoilers.

## Story

- Set in 2187. Tied to the owner's 2059 universe notes; everything shown must agree with them. Robots in this universe are never humanoid (quadrupeds, tracked units, haulers, gantries, drone swarms).
- The player is a survivor. Tell it like Dark Souls.

## Design preferences (shared with 2059)

- Pixel art, always. This game's mood: sun-bleached, salt-stained concrete, rust, overgrowth, warm light where humans live.
- Soft, rounded UI with solid surfaces. No glass, blur or gradient blobs; no hard square boxes; no walls of ALL-CAPS letter-spaced text.
- Fonts: Sora for headings, Manrope for everything else. Never Chakra Petch or JetBrains Mono.
- Pixel icons, never emoji.
- Visual variety must carry information.
- Check every screen on a phone, an iPad in portrait and an iPad in landscape.

## Tech

- React, Vite, TypeScript; canvas for the map and the tactical board.
- Rules are pure functions (state in, state out) with tests. Content lives in data files.
- Anything that affects play uses the seeded random generator, never `Math.random()`.
- Map data comes from Overture Maps (built largely from OpenStreetMap) and an elevation source; show "© OpenStreetMap contributors, Overture Maps Foundation".
- Test locations: Marlbrook (with Bromsgrove), Worcestershire, for land; Hong Kong for the coast (see DESIGN 12.3).
