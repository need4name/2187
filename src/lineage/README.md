# Lineage

A reusable people engine: genes, inheritance and (later) families, populations and appearance.
It knows nothing about any particular game. Each game supplies a **content pack** (plain data):
its traits, how each is inherited, and the mix of variants in each starting population.
2187's pack is `src/content/people/lineage.json`.

Rule for this folder: no imports from outside it, no game names, no art. That keeps it ready
to move into its own repository and be shared by future games.

## Built so far

1. `rng.ts`: seeded random numbers. Same seed, same result, on every device.
2. `genes.ts`: two copies of every trait, one from each parent.
   - **dominant**: the stronger copy shows; the weaker can hide and return in grandchildren.
     Which is stronger is set on purpose with `wins` (strongest first), separate from the display order.
   - **blend**: copies meet in the middle of an ordered scale (e.g. skin tone, hair texture).
   - **additive**: many small genes add up (height, build); children land near their parents' average.
   - Rare new variants (mutation rate set by the pack).
   - Populations say how often each variant should **show**. `alleleMix` works out the hidden
     copies: exactly for dominant traits, as closely as possible for blend traits.
3. `family.ts`: people, births and a family register that is never changed in place.
   - Relatedness (siblings 0.5, cousins 0.125) and inbreeding, by the standard kinship formula.
   - `canPair` blocks close relatives (first cousins and closer, by default).

## Next steps (one at a time)

4. Populations: seed a town, run it forward.
5. Appearance: traits to hand-drawn parts and palette colours.
6. Drawing: compose parts into sprites in the browser.
