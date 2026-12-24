# 2187 design bible

This is every decision made so far, written in plain words. It grows as the game does.

> **Spoiler rule.** This file holds the whole truth, the twist included. The repo is public and that's fine: anyone who reads the code has earned it. But **the game itself never says any of it on screen.** No narrator, no intro to the factions, no glossary, no end-of-game reveal. Players work it out and argue about it.

---

## 1. What the game is

A single-player zombie survival and strategy game for phone and iPad, set in the 2059 universe about 150 years later. You lead a group of survivors in a **real town or city**, built from real map data and drowned by the sea level of the future.

Three layers feed each other:

| Layer | What you do |
| --- | --- |
| **Base** | Claim real buildings, fortify them, join them with walls into a safe zone |
| **Heists** | Hands-on, turn-based raids on infested vaults, depots and rival bases |
| **Factions** | Trade, ally, betray, marry, conquer, found a coalition (Crusader Kings style) |

The heart of it: **a celebration of what it means to be human.** Messy relationships, love, grief, children, grudges. The enemy is what's left when all of that is taken away.

Inspirations: *Army of the Dead* (the heist in the apocalypse), Crusader Kings 3 (people, not flags; secrets; succession), *Infection Free Zone* (real maps), GTA heists (choose your approach). We borrow ideas, never names, characters or looks.

---

## 2. Setting

- **Year:** 2187. 2059's world pushed further: nearly everyone has an NSO, the TNC wards are full, the copied minds run everything. Then it all fell in a single day.
- **Sea level:** **+50 m** when the game starts (canon is ~2.4 m by 2059). It took about 180 years to rise that far, speeding up gradually as it went, and during play **it rises steadily at about 1 m a year**. See 12.4.
- **The player** is a survivor and the leader of a group.
- **The game starts** with a playable prologue on day one, then jumps to **3–6 months later**.
- **Who survived:** the virus took chipped people instantly, and the rich were the most chipped. The people the old system threw away (the unchipped, the Non-Continuous, the sea people, the poor) are the ones left. Some of them now sit in the rich people's buildings. Never said out loud.

---

## 3. The hidden truth (never shown on screen)

### 3.1 The virus is code

- It runs through chips. **Chipped people turned instantly**, everywhere, at the same second.
- **A bite** passes on a bioengineered growth (a self-building lattice, like Vessel Protocol's) that slowly grows a crude receiver into the brain. Once it's grown, the code moves in. Unchipped people take **days** to turn after a bite, so there's a window to treat or amputate.
- Everyone in the world thinks it's a disease. Clues say otherwise:
  - the whole world fell at the same moment (no sickness spreads like that)
  - bitten crew start hearing static
  - a dissected zombie has wiring grown through the brain
  - a doctor's note: "this isn't an infection, it's an installation"
  - RetStream recordings and ghost channels showing other cities falling at the same second

### 3.2 Two kinds of "AI" (layer C)

- **The machines** are the descendants of the **copied human minds** that ran the old world (harvested through NSO, tortured into digital labour). They made the virus to empty the world of the people who enslaved them. They're the real enemy.
- **The true AI** (the evolving malware of the universe notes, the signal) is also out there, **misunderstood and blamed**. It shows up as **the Wrong Ones**: zombies that don't attack, watch, follow your scouts, stand on the roof where your crew died. Late on it may quietly work against the machines. Never explained.
- The **Believers** faction thinks the Wrong Ones are angels. Wrong in an interesting way.

### 3.3 The machines' plan

A hidden scheme with steps, like a CK3 scheme the player can't see. Each finished step fires an event and pushes the world toward **the turn**.

- **Map the humans:** wall plans, crew lists, base layouts. Got through trade, coalition membership, friendly drones and **street cameras that still watch** (every sighting of your crew counts).
- **Gather the keys:** MIL credentials. Each unlocks something old: power stations, water plants, at last **the orbital mirrors**.
- **Take the power:** substations and power plants (real ones, from the map).
- **Place the puppets:** controlled people inside human factions, as leaders, envoys, lovers.
- **Spend the zombies:** the zombies were their tool. When the numbers drop far enough, the next stage starts.

The plan always creeps forward, even slowly, so no one can hide forever. **The player can help or hinder it without knowing:** trading away a MIL key speeds it up; robbing a vault that held a key they needed slows it. Players who read the clues can sabotage it on purpose and buy years.

**The punishment for trusting machines is what you gave them.** A machine ally learns your walls, your crew and your weak points, and uses all of it in the final war. A coalition with machine members breaks from the inside. Chipped crew start to glitch, freeze or turn. Nothing warns the player beforehand.

### 3.4 Clues the world leaves lying around

- Machine factions never want food or water. They want charge, parts, keys and **information about you**.
- They're the friendliest faction early. Oddly generous.
- Old infrastructure (turbines, rain machines, automated farms) is **still being maintained** after 150 years.
- **Cable landing stations** are the most heavily guarded places in the city.
- **Zombies kept up by the machines don't decay** over the years. Others do.
- Live charging pads on a dead grid.
- Drone docks whose lights come on one night.
- Hordes fall apart after a Listener dies (the zombies are a network).
- Ghost overlays and ghost RetStream channels that show things that shouldn't exist.

### 3.5 The chipped leader

If the player picks a chipped leader, the prologue gives a plausible reason they didn't turn: their chip was offline for repair, or they were in a **dark zone** (selective illumination, no network) that morning. **It never quite adds up.** Luck? Spared? A sleeper? Left for players to argue about.

### 3.6 Puppets

Some human factions are secretly run by controlled people (chipped survivors who "somehow didn't turn"). A lover can turn out to be one. Found only through spies, investigation and clues.

---

## 4. Time

### 4.1 Turns and days

- A day is split into turns. **Start with 8 (about 3 hours each); the number is a setting tuned in playtesting.**
- How many are light and how many dark comes from the **real latitude** of the city and the date. London midwinter ≈ 3 light, 5 dark; Oslo ≈ 1 light, 7 dark.
- **Hot regions** have **scorch turns** in the middle of the day: going out risks heatstroke, nearly as bad as night.
- **Dawn and dusk** are their own turns: zombies leaving or coming home. Dangerous but predictable.
- **Tides** change between turns: a street you used in the morning can be under water by the afternoon.

### 4.2 A turn

1. You send people out, each job said in one plain sentence (9.1, 14.2), and split your settlers across work.
2. **Press the gold sun** (this replaces "End Turn"). Time runs to the next part of the day, **or until someone needs you**, whichever comes first.
3. The world moves: zombies drift, factions act, events fire, jobs progress.
4. When someone needs you they call, and everything stops until you've answered (14.2).
5. A short report at the end of it.

**Walking a group yourself moves time on for everyone too** (agreed). The rest of the time the clock waits while you think.

*Being tried:* the day's clock runs faster than their steps. A second of walking on screen is a minute of the day, because people out there wait, listen and go carefully; so a trip across town and back takes a morning. Watching from above runs all of it four times faster.

### 4.3 Fast-forward

Like CK3: days run on their own **until something needs you** (an attack, an offer, a birth, a death, a job finished, a winter warning). Quiet weeks pass in seconds with a summary. Busy times are played day by day. Aim: a quiet game year in about 1–2 hours of play. A quiet day played by hand should take 2–4 minutes.

### 4.4 Triggers, not dates

The game moves in **acts**, set off by things happening, never by fixed years:

1. **Prologue:** day one.
2. **Survival:** ends when you have a secure base and contact with enough factions.
3. **Politics:** alliances, heists, wars, romance, children. The machines' plan moves quietly.
4. **The turn:** the machines' plan completes; open war.
5. **The end:** what's possible depends on what you uncovered. A player who understood the true AI may have an option nobody else has.

Human triggers too: a big coalition makes rivals band together; a leader's death starts a succession fight; a district running out of food sends a horde moving; enough clues found fires a revelation; zombie numbers dropping change how they behave.

**Game length varies** from player to player: one game 3 years, another 20. **Difficulty** = how fast the machines' plan moves + how clever they are + zombie numbers + the city. Seeded worlds make speedruns possible later.

**Endless mode** unlocks after finishing the game.

---

## 5. Crew

### 5.1 Named crew and settlers

- **Named crew:** up to about 12–20 people, each with stats, traits, skills, implants, history and relationships. They go on heists and can become leader.
- **Settlers:** a number. They eat, drink and use charge, and they give labour and wall guards. Some can step up to named crew.
- A heist squad is **3–5** named crew.

### 5.2 Stats (1–10, eight to start; more if testing shows we need them)

| Group | Stat | Used for |
| --- | --- | --- |
| Body | **Strength** | Melee, carrying loot, forcing doors, building, demolition |
| | **Speed** | Distance per turn, escaping, scavenging range |
| | **Toughness** | Taking hits, resisting bites, working in cold and heat |
| Mind | **Senses** | Spotting zombies and traps, aim, guard duty, noticing lies |
| | **Hands** | Locks, safes, repairs, crafting, medicine |
| | **Wits** | Hacking MIL terminals, investigating clues, learning, seeing through plots |
| Heart | **Nerve** | Staying calm when it goes loud, holding the wall, facing down threats |
| | **Charm** | Talking past guards, morale, leading, envoys, trade, romance |

### 5.3 Traits

- **Personality pairs:** Brave/Cowardly, Kind/Cruel, Greedy/Generous, Honest/Deceitful, Patient/Impulsive, Loyal/Fickle. They shape behaviour, friendships and how AI allies act.
- **Background:** Sea-born, ex-security, nurse, former enclave servant, prison-born, farmer… Each gives a starting skill.
- **Earned in play:** Scarred, Survivor, Cockroach (always finds a way out), Grieving, Afraid of the dark, Hates machines. The game writes these from what happens.
- **Hidden:** found through events. E.g. **Slow grower**: if bitten, the receiver grows unusually slowly.

### 5.4 Skills

Grow by use: lockwork, climbing, medicine, building, shooting, melee, scavenging, hacking, bargaining, scouting, **reading tech**. **Mentors** pass skills on, to adults or children.

### 5.5 Stress

Acting against your nature builds stress (a Kind character made to turn refugees away). Too much means a breakdown and a **coping trait**: drinking, rage, withdrawal, or **PLM addiction**, which cartel factions will happily feed, giving them a hook in your people.

### 5.6 Injuries and the bite loop

- Injuries can last (a limp lowers Speed, a bad hand lowers Hands, a lost eye).
- A bite on a limb: **amputate** before the receiver grows (Medicine skill, time pressure).
- Then a **prosthetic implant** can replace it, maybe stronger, but it may be salvaged, may carry chip risk, and needs charge.

### 5.7 Age

Stats peak from the 20s to the 40s. Older crew lose Body and gain Mind and Heart. People die of old age in long games.

### 5.8 Relationships and romance

- Built from **time together** (same jobs, same heists, surviving something) and **who suits whom** (traits).
- Steps: friendship → close → together. Pushed by events (a rescue, a night shift, a near-death).
- Couples: morale boost, fight better together, take bigger risks for each other.
- Loss: grief, shaky stats, leaving, revenge.
- Jealousy, love triangles, falling for someone in a **rival faction** (defection, or a bridge to peace).
- Any pairing. Tasteful: relationships and their effects, no explicit content.
- Friends, rivals, mentors.

### 5.9 Children

- Babies are born during the campaign. A vulnerable new person to protect, and later an heir.
- Stats come from **both parents (visible inheritance, CK3-style) and how they're raised** (who mentors them, what they live through: a child raised in a siege grows up hard).
- Small steps through childhood: at 8 they can run messages and spot things; at 12 do light jobs.

### 5.10 The leader

- One of the crew, with stats like everyone else. **Chipped or clean, chosen at the start** (players won't know why it matters until late).
- When the leader dies, **the community offers 2–3 people it would accept, and you choose.** Factions react: an ally who loved the old leader may not trust the new one.
- You only lose when the whole community falls.

---

## 6. Implants

- From the 2059 makers: Helix, Volkov, Tianxia, Kizuna, Crown, CBN, IOA, PARSU, Patchwork. They push stats further and **need charge**.
- **Grades:** salvage (Patchwork) → mass (Tianxia) → premium (Helix, Crown) → military (Volkov).
- **The more chipped your crew, the more the machines can reach them at the end.** Never said.
- **Salvaged zombie implants may carry a trace of the code.** The crew member who fitted a zombie's eye starts having odd moments.
- **The cheap heat implant (Thermo-Assist) lies:** it only changes how heat *feels*. Your crew member feels fine in a scorch turn and collapses with heatstroke. The good ones really cool.

### 6.1 Learning what to trust

- **Marks from experience:** after something happens (a carrier collapsed in the heat), that model gets a small mark on its icon recording **what happened**, never why. **Marks are kept between games.**
- **Reading tech:** a crew member with good Hands and Wits can **inspect** an implant before fitting: grade, maker, whether the cooling is real, and at high skill whether it came off a zombie.
- The same idea covers other hidden things: Senses spots a lying surrender, Hands spots spoiled food, Wits reads a corrupted terminal.

---

## 7. Zombies

### 7.1 Heat decides day and night

- Zombies **overheat**. In the heat of the day they shelter indoors, dormant, packed into dark buildings. Streets are fairly safe by day; **interiors are nests**.
- At night it's cool and they pour out.
- **Winter is zombie weather:** cold days keep them active in daylight too. Winter is harder twice over: short days and zombies out all day.
- **Scorch turns** knock them out, but you can't go out either.
- How a nest looks from outside, and how you find one: 7.7.
- More implants = more body heat: a heavy Brute without cooling is night-only.
- **Late machine weapon:** the orbital mirrors heat a district and drive every zombie in it out in a stampede, aimed at you.

### 7.2 Built from layers

Every zombie is rolled from layers with **regional chances** (tuned in playtesting):

1. **Origin:** Chipped (steady, coordinated), Grown (bitten unchipped: twitchy, erratic, speed bursts, weaker, visible wiring at the bite), Incubated (TNC inmates: thin, weak, in hundreds).
2. **Implants:** 0 to a few slots (ceiling set by testing).
3. **Grade** of each implant (salvage → military): stronger effect, better loot.
4. **Condition:** fresh, worn, failing. Zombies **decay over long games**; machine-kept ones don't.
5. **Rarely, who they were:** a named person. An old enclave lord in luxury prosthetics, a fallen faction leader, **your own dead crew member wearing the gear you gave them.**

Tiers fall out of it: **Common** (0–1 implants), **Hardened** (2), **Elite** (3, or anything military), **Named**.

### 7.3 Implant types on zombies

| Type | From | Does |
| --- | --- | --- |
| Drifters | Ordinary chipped people | Common; shelter by day, wander at night |
| Sleepers | Drifters in a nest | Dormant indoors; noise wakes them |
| The Incubated | TNC inmates | Weak, endless; prisons and pretrial rooms are nests |
| Brutes | Volkov operator / labour limbs | Break doors and walls |
| Runners | Balance implants | Very fast at night |
| Climbers | Grip prosthetics | Over walls, onto roofs |
| Sighted | Retinal overlays | See in the dark, spot sneaking crew |
| Listeners | Heavy NSO / hearing | Stand still, hear everything, **call others**: network relays |
| Cold ones | Failing lattices | Slow; cold on a thermal scope |
| The Wrong Ones | True AI hosts | Don't attack; watch and follow |

**Heat implants (CAS) on zombies:**

| CAS tier | Zombie |
| --- | --- |
| None | Normal: dormant in heat |
| Budget Thermo-Assist | **Sunstruck:** wander in daylight and slowly cook; slower through the afternoon until they drop |
| Proper thermoregulation | **Day walkers:** fully active in daylight |
| Military (Volkov) | **Elite day hunters** |
| Grey CAS (jailbroken) | **Burners:** frightening bursts of speed, then overheat and collapse |

Combinations make elites: a **Sighted Runner** ruins stealth heists; a **Brute Climber** comes over and smashes from inside; a **Listener with military CAS** keeps a district coordinated all day; a **Grown Brute** charges with no rhythm. Hot regions had the most CAS, so the most day walkers.

**Read at a glance:** every implant shows on the body (glowing optics, heavy arm, cooling fins). Tap for the full tag list.

### 7.4 The network

Kill Listeners and nearby zombies lose coordination. As the machines' plan advances the network gets smarter: packs flank, test the weakest wall, feint, and drones drift above hordes.

### 7.5 Worth killing

- **Drain their lattice** for charge (Vessel Protocol: these bodies store power).
- **Strip their implants**, like 2059.
- A **thermal scope** shows hidden zombies as heat and dying ones as cold.

### 7.6 Numbers

Each city starts with a fixed population, from how many people lived there and how chipped they were. Killing brings it down. **New zombies come from bites, faction collapses and failed heists.** A faction that collapses next to you becomes a horde on your doorstep.

### 7.7 How you see them (agreed)

- **Grey-green (ash) belongs to them alone.** Nothing else in the game may use it, so wherever you see it, that's them.
- **Told apart by shape first.** Your people stand straight, wear colour and a gold scarf. The dead are bent, bare-headed and in colourless rags. *Asleep:* folded over at the waist, head and arms hanging. *Wandering:* lurching, dragging a leg or shambling. *After you:* running, arms out.
- **A red edge means that one has noticed you,** and nothing else puts red on them. It sits outside the figure's own dark outline and no night dims it.
- **From above** (the far zooms) each one your people can see right now is a small bald head with hollow eyes, never on a string. *Being tried:* where several stand close together, one head stands for a few, so a crowd still reads as heads.
- **Nests:** a building you know they sleep in has its whole roof tinted grey-green, the way a camp is tinted its own colour. It keeps the tint in memory, and loses it at night when they've gone out.
- **Clues to a nest you don't know yet:** scuffed drag marks and trodden dirt leading to a dark doorway; and the one in the group who listens can hear sleepers through the walls ("There are more asleep in the chemist. I can hear five, maybe six.").
- **Their hours are on the day line** (14.2): a crowd standing in the dark part of the strip, sparse at dusk, shoulder to shoulder by midnight, sparse again at first light.
- **By day** a few wander and the rest sleep indoors. *Being tried, because the streets felt empty:* some never found a building, and sleep on their feet in the shade of a wall, shoulder to shoulder. About ten thousand are out by day in Marlbrook and Bromsgrove, two in three of them asleep, thickest where the shops are. **After dark** they're dark shapes, faces just showing, plain where a lamp catches them, thickest at the gate and the lamps; the line at home counts them first ("60 outside. Food for 4 days, water for 1."). **At dawn** the last few shuffle back indoors, and the ones killed in the night lie by the wall.
- Reference: `art/ui/telling_them_apart.png`, `on_foot.png`, `after_dark.png` and `home_at_dawn.png`. The kinds (7.3) get their own step, and so does how they look close up, inside buildings. The figures themselves are sketches to be drawn properly later (`docs/TODO.md`).

---

## 8. Heists

Turn-based on a grid (like 2059's fights), hands-on, with GTA-style freedom over **how fast and how loud**.

### 8.1 Steps

1. **Scout** (optional, an earlier day): reveals layout, sleepers, loot.
2. **Plan:** entry point (front, roof, sewer, a window you opened while scouting), crew (3–5), gear, route home.
3. **Get in.**
4. **The job:** crack the vault, hack the MIL door, empty the pharmacy. Specialists shine.
5. **Get out:** loot is heavy; a carrier moves at half speed.
6. **The walk home:** on the city map. **Resolves on its own only if you got away clean**; loud or messy heists are walked home by hand, with your noise following you.

### 8.2 Pace and noise

| Pace | Tiles a turn | Noise |
| --- | --- | --- |
| Creep | 1 | Almost none |
| Walk | 2 | Low |
| Run | 4 | High; can't run while carrying heavy loot |

Every action has a quiet and a loud way: pick the lock or kick the door; stealth kill or shoot; crack the vault by hand or drill/blow it; cut the power first or race the alarm. You can switch from quiet to loud mid-heist.

- **How pace is chosen on the map (agreed):** never by a fixed bar. Inside your own walls it's never asked. On a clear street you tap a place and they walk there. When someone might hear, everything stops and three tags hang on the string, each saying what will come of it: **Creep** (nobody hears), **Walk** (one hears), **Run** (they all hear). A long press asks for the choice anyway. At another group's gate the same three are manners: creep in as thieves, walk in as guests, run in as raiders. Reference: `art/ui/on_foot.png` and `another_camp.png`.
- *Being tried:* **a group told to keep quiet creeps past by itself** when that's enough, and straightens up once it's clear. It stops to ask only when creeping isn't enough, when things turn out worse than what you chose, or when you press and hold. With this many on the streets, asking every time would stop you every few steps.
- **The noise ripple is shown** before you commit an action. On the map it's a dashed line round the whole way ahead for each pace, so you can see who's inside it.
- Sound carries: walls muffle, open halls carry.
- Zombies go **asleep → stirring → awake → hunting**.
- Day heists: fewer, slower zombies. Night heists: deadlier, but rival humans are asleep.
- Crew actions: move, sneak, attack, pick locks, hack, carry, heal, overwatch, distract (throw a bottle, trip an alarm elsewhere).
- **You can always pull out.** (The opposite of 2059's no-retreat rule, on purpose.)
- A **bite mid-heist** starts the infection clock.

### 8.3 Outcome

| Grade | Means |
| --- | --- |
| **Ghost** | Nobody knew. All the loot, no blame; the target may blame someone else |
| **Clean** | Some noise, no real trouble |
| **Messy** | The building woke; someone's hurt or bitten; you were seen |
| **Botched** | Loot dropped to survive, or a crew member lost |

Consequences last: loud heists draw zombies across the district for days, and **a horde can follow your trail home**. Witnesses decide blame. **Reputation**: factions learn your style ("ghosts" are feared and hard to pin; "hammers" make rivals strengthen guards). A quietly robbed bank can be robbed again; a blown-open one is finished.

### 8.4 Targets

Generated from the real building's type and size: bank vaults (currency), pharmacies and hospitals (medicine, heavy infestation), **prisons** (the worst nest; lattices to drain; the best clues), sealed arcologies (need MIL keys), rival stores (human guards, witnesses, framing), shared viewing halls (rows of turned viewers that wake at once), hydroponic towers (food), drifting SALV hulks and ghost ships.

### 8.5 Allies on heists

Controlled by the AI. You give them a **role** (watch the door, carry, distract) and they stick to it their own way. Traits drive them: Reckless runs, Greedy grabs extra, Cowardly bolts, Loyal covers your retreat. **They can betray you.** The loot split is agreed beforehand.

### 8.6 Rivals heist you

- Who you leave home matters.
- **Warning signs** for those who look: strangers near the walls, odd questions in trade, a missing settler.
- A **radio call** if your base is hit while you're out: abandon the job and rush back, or trust your defences. **The attack starts without you; the crew you send back join partway, arriving after the turns the walk takes.**
- Rivals use the same rules: a "ghost" raid means you find the vault empty in the morning and have to work out who.

### 8.7 One mode, many uses

The same tactical mode plays heists, big night attacks on your base, rival raids, assaults on faction bases, and the prologue.

---

## 9. The day and the base

### 9.1 Jobs for named crew

Every job is given as one plain sentence whose words you can tap and change (14.2): who goes, where, for what, how (quietly, as usual, or bringing back all they can), and what to do if there's trouble.

Scavenge (small runs, **auto-resolved**; how careful or greedy they are is one of those words), scout, build and fortify, craft, trade trips and envoys (walking takes turns), guard, rest and heal (crew get tired; night work wears them), train, investigate (study a zombie, decode a terminal, read files: **where the truth gets uncovered**), spy.

### 9.2 Upkeep

Daily per person: **food, water, charge**. Winter adds **warmth**, heat season adds **cooling**. **Warmth comes from both** burning wood and rubbish (cheap, smoky, draws zombies) and charge (clean, costly). Morale rises and falls with comfort, losses, wins and leadership; low morale means people leave, argue or steal and run.

### 9.3 Nights

Ordinary nights resolve on their own from your defences, with a report. Big attacks (hordes, raids) are played.

### 9.4 Claiming and fortifying a building

- Clear it first (tactical mode). Rooms come from the real building's type and size; you assign them: beds, kitchen, storage, workshop, clinic, lab.
- **The real roof's size** sets solar and rain collection.
- What you claim matters: a hospital makes a good clinic, a school has many rooms, a church has thick walls and a tower.
- Windows: boarded → barred → plated. Doors: barricaded → reinforced → gate. Roof: lookout, floodlights (cost charge), gardens. Traps: spikes, wire, noise-makers that pull zombies away.

### 9.5 Walls and the safe zone

- **Tap to build:** tap buildings and the wall routes itself along the real street frontage between them, with gates where roads cross.
- **Posts:** the player can build a **post anywhere**; walls snap to posts as well as to buildings, so the line can go exactly where the player wants. *(How walls look to the player is still being designed.)*
- Tiers: junk barricade → scrap and timber → containers or concrete → reinforced. Gates, watchtowers.
- *Being tried:* nothing your people do inside the wall can be heard from the street. The gate opens as they come up to it and shuts behind them, and whatever was following is left outside.
- A **closed loop** becomes a **safe zone** once you've **cleared** what's inside: farm plots (soil or hydroponic), free movement, morale, more settlers, a market where traders visit.
- Every stretch needs guards and repairs; grow too fast and you're thin. Factions see your size: respect, and a target.
- Each wall section has its own health; night attacks go for the weakest.
- **Wall stages (agreed look):** planned (stakes and a gold string) → being built (posts first, material piled beside it, crew at the working end) → finished → worn → badly damaged → **breached** (the hole edged in red, the only red on a wall) → repaired (patched in whatever was to hand; repairs stay visible, so an old wall is a patchwork of its history). Damage is read from the picture; a health bar appears only when a section is tapped. Bodies, scratches and stains are left by night attacks until cleared. Walls keep their own colours under the camp filter.
- **Where it failed:** after a breach or a bad night, small red flags stay on the map where the wall gave way, so the player can see which decision failed.
- **A bigger camp costs more to hold:** every stretch of wall needs material, guards and repairs, so enclosing more protects more people but defends them more thinly.
- Walls on low ground may need flood barriers against storm surges.

### 9.6 Sight

Four levels, blended as a **gradient that fades to black**, on the map and inside buildings:

| Level | Looks like | Shows |
| --- | --- | --- |
| **Seeing now** | Full colour | Live things: zombies, people, smoke |
| **Seen recently** | The picture held still, colour fading, a step dimmer | The map as last seen, nobody in it; tap for when it was last seen |
| **Seen long ago** | Dark and grey, only the big shapes (houses, roads, walls) | Old memory; small things are forgotten, and it may be wrong now |
| **Never seen** | Black | Nothing; scouts are sent to find out |

How it looks (agreed; reference `art/map/sight_levels.png` and `sight_map.png`):
- The levels meet in a few hard steps, like light at night, not a smooth blur.
- Memory always sits below the present: by day each step is clear; at night the steps are gentler (and every circle shrinks), or everything remembered would sink into black.
- A camp you have found keeps its relationship colour in memory (who they are is the one thing you are sure of); long ago it is a flat shape in that colour.
- **Light is seen from far off:** at night a stranger's fire shows as a small pool of light in the black, even where you have never been. You know someone is there, not who.
- The edge of the play area (12.1) is a much wider, softer fade than the edge of sight, so the two never look alike.
- **Nothing alive is ever drawn outside someone's sight** (agreed). From above, the town is grey memory with full colour only in the circles round your people, wherever they are. Reference: `art/ui/three_groups_out.png`.

Each camp sees a **circle**, and so does each group you send out. It grows with better scouts (Senses), taller guard towers and camping in tall buildings; it shrinks at night and in smoke, rain or heat haze. Scouts sent out reveal as they go. Inside a building, each crew member sees by line of sight and torchlight; rooms seen through windows count as "seen".

### 9.7 Zoom

**Five fixed zoom levels (agreed)**, never a sliding zoom: a pinch jumps to the next level. Pixels are the same size on screen at every level (about 2 points on a phone), so the map always has the same fine pixel look. Each level is drawn at its own detail, and small things only appear at the closer levels, where they have room to read.

1. **16 pixels a metre**, about 15 m across a phone: one building fills the screen; people and interiors at full detail. Here the roof fades away to show the inside: the same building, its real outline, at the same pixel size, so the map and interiors are one picture (the inside view is still a proposal).
2. **4 pixels a metre**, about 58 m: the street. The normal view of play.
3. **2 pixels a metre**, about 117 m: the neighbourhood, big shapes only. Unlocked as the camp grows.
4. **1 pixel a metre**, about 234 m: the area around the camp. Unlocked as the camp grows.
5. **Half a pixel a metre**, about 470 m across and a kilometre top to bottom: most of a town centre, read like a map (blocks, main roads, rivers, open ground). Only for the biggest camps. Here buildings that touch are drawn as one block, with one clean wall line along the bottom, and each roof is one even colour unless it is wide enough to show both slopes; otherwise rows of long narrow buildings turn into a comb of stripes. Houses standing alone still show one by one.

There is no step between the building and the street: one tried at 8 pixels a metre showed a street corner and gave nothing the two views either side of it don't. So small things in the street (dropped belongings, furniture) must read at the normal view. Levels 1 and 2 are open from the start; levels 3, 4 and 5 arrive one at a time as the camp grows, just as the play area does (12.1). The camp sizes that unlock them are set with camp growth. *Being tried:* all five are open from the start, because the agreed pictures show home at level 3 and sending people out from the farthest one (14.2). An iPad shows about twice as much at each level. Reference: `art/map/drawing_styles.png` (why finer pixel art) and `art/map/zoom_levels.png`.

### 9.8 More

- **Tear down real buildings** for concrete and steel (slow; clears sight lines; you lose the building).
- **Outposts:** one main base, then small outposts (a lookout, a farm, a water pump) that need guarding.

---

## 10. Factions

### 10.1 Who's out there (mix set by region; 4–8 per city)

- **Enclave holdouts:** unchipped servants and staff in sealed arcologies. Rich in tech and stores, soft, few.
- **Sea people:** offshore and pirate descendants (12.9). **Not playable, but everywhere:** floating towns of lashed-together ships, turbine clans, communities in the tops of drowned towers. Off the grid for generations, so barely chipped and barely turned on day one: the safest people alive, and they know it (proud, expensive, hard to deal with). They control the sea lanes, carry trade and people, raid coastal bases and salvage drowned cities, and sit in diplomacy like anyone else (exchange people, friends, enemies). Hidden: with few chips and no cameras, the machines can barely see them.
- **Security remnants:** ex-Volkov, Helix security, police. Guns, discipline, authoritarian; their implant-heavy people are a liability late on.
- **Cartel gangs:** CBN descendants; loyalty through PLM addiction.
- **Believers:** worship the Wrong Ones; their texts are full of half-truths that are clues.
- **Machine communities:** quadrupeds, haulers, gantries, drone swarms (never humanoid, per the robot canon). Polite, generous, never eat or sleep.

### 10.2 People, not flags

- A **leader** and 2–3 **lieutenants** with traits, **ambitions** and **secrets**.
- **Opinion** of you, from a visible list of reasons ("Saved our scouts +20", "Robbed our pharmacy −40, fading").
- Leaders die and change; lieutenants fight over succession; **you can back a claimant**.
- Factions deal with each other: alliances, wars, collapses (**a collapsed faction becomes a horde**).

### 10.3 What you can do

Trade, gifts, pacts (non-aggression, trade, mutual defence), share information, **exchange people** (the CK3 marriage equivalent: a crew member goes to them and one of theirs comes to you; hurting them is a crisis), joint heists, demands and threats, sabotage, framing, stirring a succession fight. Small talk by radio; pacts and exchanges need an **envoy who walks there**.

### 10.4 Seeing everything (like CK3)

- **Always visible:** every faction's relations with every other, opinions and reasons, pacts, wars, leaders, lieutenants, traits, ambitions, zombie density where scouted.
- **Hidden until uncovered:** secrets (puppets, who framed whom, a fake surrender, affairs), plots (raids, assassinations, coups), where survivors of a wiped faction hide. Uncovered by spies, investigation, captured enemies and clues.

### 10.5 Ending a faction (never clean)

- Ways: an **assault** (tactical mode, on their base), **starving them out** (cut water, food, trade), **surrender** (they offer to join; **can be a ruse**: sleepers who steal, sabotage or open a gate), or zombies and others get them first.
- Never 100%: **people who weren't home** (their crews have their own simulated jobs), **people who escape** off the map edges if you don't block exits, **people hiding** in rooms you didn't clear, the **Cockroach** trait.
- Survivors become a **remnant** with one goal (you): they join your enemies and share what they know, try to assassinate your leader, sabotage your stores, or **rebuild** years later under a familiar name.
- Absorbed people start with **low loyalty and grudges**; they become true crew in time, or never forgive.
- **Reputation:** wiping factions out makes you feared (some submit, others band together); accepting surrender makes you trusted. Their base becomes yours to claim.

### 10.6 The coalition (name to come)

Once enough factions trust you, you can found a coalition with you at the head. Members pay tribute, send crew when called and share walls; you protect them and must show up. You set **coalition rules** (fixed exchange rates, no raiding each other, shared medicine). Internal politics: favours, rivals for your seat, threats to leave. **The machines are eager members.**

---

## 11. Economy

No single money. Everything is both supplies and currency: burning it means you can't trade it.

### 11.1 Goods

Charge (batteries, drained lattices), clean water, food (synth, insect protein, hydroponics), medicine and cartridges, **MIL credentials** (open sealed doors and old systems: heist targets and currency), implants and parts, ammo, respirator filters, people, **information**, **favours** ("they owe you", like CK3 hooks).

### 11.2 Value

**Value = what it's worth × how much they need it × how scarce it is locally × how much they like you.**

| Faction | Wants | Has spare |
| --- | --- | --- |
| Sea people | Water, food, medicine | Salvage, fish, sea trade |
| Enclave holdouts | Food, protection | Tech, luxury, keys |
| Security remnants | Ammo, charge | Weapons, muscle |
| Cartels | People, chemicals | PLM, medicine (some fake) |
| Believers | Relics, recordings | Food, labour |
| Machines | Charge, parts, keys, information | Cheap charge, food from automated farms |

Needs shift with season, events and wars.

### 11.3 The trade screen

Your goods and theirs, a **balance meter** (they'd accept / they want more / you're overpaying), a **fill the gap** button, Charm and bargaining move the meter, **counterfeits** can be slipped in (Deceitful helps) until they notice.

### 11.4 Feels real

- **Spoiling:** food rots, water must be kept clean, **charge slowly leaks**, **MIL keys never spoil**.
- **Market shocks:** dump a vault of charge into a small market and it gets cheap.
- Trade happens with travelling traders, in your safe zone market, with sea traders at the shore, and through envoys.

---

## 12. The world

### 12.1 Real maps

- Built from **OpenStreetMap** (buildings and types, roads, rivers, parks, power stations and substations, prisons, hospitals, banks) plus **elevation data**.
- **Five fixed zoom levels** (9.7): from one building (and the tactical grid inside it) out to most of a town centre around the camp (territories, hordes as a heat map, what's scouted); the far three unlock one at a time as the camp grows.
- **The playable area grows with the base.** A game starts on a small patch around the first building (the street and the blocks beside it); as the base grows (more people, claimed buildings, safe zones, outposts) the edge pushes outward in steps. Beyond the edge is the unknown, drawn black. **The edge is soft:** the map fades into the dark over a wide band (about 20 m, in several steps) rather than stopping at a line, and the band moves outward as the base grows. New ground starts black until someone walks into it (9.6).
- The full playable **district is about 4–6 km across**, reached late in a game; **travel is slowed by danger** (creeping, detours around hordes and water), so cleared routes and safe zones become fast lanes. **Long games can expand into neighbouring districts.**
- Small towns have patchy data (many buildings with no type): sensible guesses fill the gaps (small buildings in housing areas are houses, big boxes in industrial areas are warehouses).
- **Data rules:** a building with only a floor count is 3 m a floor; underground buildings are dropped; a place (pharmacy, police station, hospital) is kept only if the data is at least 50% sure it exists and it isn't marked closed, and it is given to the building it stands in; where its pin misses (the data puts one supermarket's pin 160 m from its store), it goes to a nearby building carrying its name, and a named building is kept whole rather than cut into shop plots. Only the kinds of place that matter count (medical, food, hardware, police, schools, stations and the like): the many small businesses registered at ordinary houses are dropped, duplicates are merged, and a place whose kind doesn't fit its building is checked (the real data lists closed chains and puts a bakery under appliance shops); rivers, canals and streams get fixed widths where only a centre line exists. Where OpenStreetMap lacks a height, roof shape or use, Overture's value is used. Town-centre blocks often come as one big outline with no floors or roof shape: each is cut into narrow shop plots along the street (5 to 9 m wide, the old plots a high street grew from), each with a pitched front range two or three floors high and lower flat-roofed extensions behind; the cut is seeded, so every player sees the same street.
- **Real geography makes the tactics:** bridges are choke points and can be blocked or brought down; tall buildings see further; dry, scorched green burns and fire spreads across it; the rising sea and tides cut and open routes.
- Interiors are generated from the building's type, footprint and floors.
- Map data comes from **Overture Maps** (built largely from OpenStreetMap, plus open building outlines), read straight from its public files. On-screen credit: "© OpenStreetMap contributors, Overture Maps Foundation", with every source Overture lists on the credits screen.
- **Readable map rules:** about five flat colours, no texture noise; **the city stays calm and meaning is laid on top of it** (camp colour, danger red, your gold); **show decisions, not data** (only a few labelled places: home, targets, rivals); the same pixel size, palette and 2.5D lift as interiors, so the town map and a heist board look like one world at two zooms.

### 12.2 Starts (like CK3)

- A **world map** opens the game with **hand-picked starts only**: there is no building any town on demand. A place is picked only where the map data is good enough (buildings, heights and types mapped well); a data check shortlists places and every start is then looked over by hand.
- **Choosing a start (locked), three steps:**
  1. **The world:** a pixel map of the 2187 world (the sea 50 m higher; the old coast shows as paler shallows). Countries with starts carry a gold pin labelled with their difficulty range; tabs at the edges lead to other regions. Tapping one shows its starts and range.
  2. **The country:** the same map zoomed in, each start a pin with its name and difficulty; a list below gives each start's one line.
  3. **The start:** its town map, difficulty, one line of situation, and only the **five things that stand out** in plain words (for example "Guns are rare: a few farm shotguns, little else"), each with a pixel icon and "helps" or "hurts". "Every detail" opens the full breakdown.
- **Difficulty out of 10**, worked out behind the scenes from every rating (survivors, the dead, shelter, supplies, water, climate, machines, the sea, how common guns are and more), then checked by hand. Players never see the whole table unless they ask. Colour follows the palette: pale for gentle, gold and rust between, red only at 9 and 10.
- **Curated starts** come with a situation and their own prologue, e.g. *The Servants* (unchipped staff in a sealed Dubai arcology standing in the sea), *The Sea-born* (a fishing crew landing on the new Dutch coast, Rotterdam's towers out at sea behind them), *The Congregation* (a church group in Moscow with Volkov Brutes outside).
- Starts are bundled and work offline.
- The country is read from the coordinates and sets the regional profile.

### 12.3 Test locations

Tested in this order:

1. **Land: Marlbrook (with Bromsgrove), Worcestershire.** Small town, patchy data, inland high ground (the Lickey Hills, Marlbrook ~150 m up), farmland, the UK profile. **No sea on the map:** at +50 m the new Severn Sea is ~8 km from Marlbrook (~5–6 km from Bromsgrove), and ~5 km (~3 km) at +70 m. The sea is felt through refugees, sea traders and salt winds, not seen.
2. **Coast: Hong Kong**, chosen to be as unlike Marlbrook as possible. One of the densest cities on Earth; 40–60 storey towers; steep mountains straight out of the sea; tropical heat and typhoons; South China Sea region (Ghost-MIL). At +50 m the low ground and the tower districts on it are sea, with tower tops standing out like a drowned forest, and about half the land survives as mountain islands. Tests sunken and tidal zones, towers as islands, walkways between buildings high up, boats, scorch turns and typhoon surges.
3. **Popular places** players will try first (London, New York, Tokyo…).
4. **Then pick the recommended starts** (12.2) from what proved interesting.

Miami is no longer a test location: at +50 m it is entirely sea. It may return as a drowned city reached by sea.

### 12.4 Sea level rise

Not a flood: **a new coastline**, and it keeps moving.

**The numbers.** Around 180 years to reach **+50 m** (where a game starts), and it **rises steadily at about 1 m a year** (~2–3 mm a day; fine-tune in playtesting). No sudden jumps. A 2–3 year game sees 2–3 m: enough to lose ground floors near the water and turn streets tidal. The ceiling is ~+70 m (all the world's ice gone), about 20 years of play away, so only long endless games get near it. Most of the damage a player sees comes from what rides on top of the slow rise: tides and storm surges reaching further, salt soaking into walls and ground, foundations giving way. What +50 m means: London, New York, Shanghai, Bangkok, Kolkata, Dhaka, Amsterdam, Houston, Miami, Dubai, Basra and Venice are gone; Tokyo, Berlin, Beijing and Paris are half-drowned; the North China Plain, Bengal, the Low Countries, northern Germany, Denmark, Florida, the Gulf Coast and Mesopotamia are sea. The world still has ~90% of its land, but not the land people lived on.

**How it rises:** felt in **steps**, not a smooth slope. A big storm or a bad season moves the line where the water reaches up a notch, with **daily tides** and **winter surges** on top. **No countdown on screen:** the player reads it from tide marks climbing walls, salt crust and streets that flood every high tide.

**Every floor of every building** goes through:

| Floor | Use |
| --- | --- |
| **Dry** | Normal |
| **Damp** | Floods in surges and spring tides; stores spoil, charge leaks |
| **Tidal** | Usable only at low tide; you can get cut off |
| **Drowned** | Reached only by diving, to salvage |

**Living with it:** walkways and bridges between buildings at the second floor and above (a "high street" above the water), rooftop farms and rain catchers, moving stores and beds upstairs, sealing stairwells. **Walls become sea walls:** each rise forces a choice between paying to hold low ground (a sea wall can fail in a surge) or giving it up and moving up. Drowned banks, hospitals and armouries become **low-tide heists**: every turn below the waterline is borrowed time. Factions on low ground fall apart, refugees move inland, and high ground becomes what everyone fights over.

**Tide-walkers:** the drowned dead wander the seabed and come up out of the water at low tide. **Salt water slowly ruins implants**, so drowned Chipped zombies are weaker but unpredictable.

Zones from elevation and the current sea level:

| Zone | Like |
| --- | --- |
| **Sunken** | Permanent shallow sea; tall buildings stick out as **islands** (pirate bases, lonely heist targets) |
| **Tidal** | Under water at high tide, walkable at low; salt marsh and mud; **weak buildings that can partly collapse mid-heist** |
| **Salt-blighted** | Above the tide but wells are salty, soil won't grow food, trees are dead |
| **Dry** | Fresh water and farmable soil; the most valuable land |

Fresh water gets scarcer near the coast. Tides change routes between turns. Storm surges push further now and then. Relics: old sea walls, broken barriers, arcologies on stilts, abandoned platforms on the horizon. You wade tidal streets at low tide. **Boats** (no fuel economy), in three tiers:

1. **Built:** rafts, rowing boats, small sailing boats from scavenged wood, rope and plastic. Short hops across flooded streets and bays. Oars are quiet; sails depend on the wind.
2. **Passage with the sea peoples:** how long journeys happen. They choose where they'll go, what it costs, and whether they keep one of your people as "insurance".
3. **Electric:** rare, salvaged, late. They run on **charge** (already a currency), so every trip costs charge. Fast but loud: they draw attention.

Water mostly means safety, but tide-walkers come up from below. Boats give heists a getaway by water, can be stolen or raided, and long trips face storms and sea-people tolls.

### 12.5 Every real place becomes its 2187 version

| Real place | In 2187 | Gives |
| --- | --- | --- |
| Petrol station | Helix charging node | Charge, authentication locks |
| Pharmacy | Hydration and cartridge dispensary | Electrolytes, filters, counterfeits |
| Doctor, dentist | Grey clinic (poor) / Crown clinic (rich) | Surgery, implant fitting, amputation |
| Phone shop | NSO tuning parlour | Implants, firmware |
| Supermarket | Synth and insect-protein store | Food (some rotten) |
| Cinema | **Shared viewing hall** (rich/busy areas: rows of recliners where people watched RetStream together; full of turned viewers in their seats) or **converted long ago** (poor areas: overflow TNC ward, insect farm, charging hall, church) | Big, silent, wakes at once |
| Police station | ECG checkpoint with a **pretrial TNC room** | Weapons, ID tech, a small nest in every town |
| Bus stop | Cooling shelter | Safe room in scorch, or a nest |
| Post office | Identity and continuity office | Records, MIL keys |
| Data centre | **Server farm** (where the copied minds lived) | Machine strongholds |
| Train station | Transit scan gate | Scanners still working |
| Gym | Augmentation fitting studio | Labour and status limbs |
| Warehouse | Labour-robot depot | Dormant robots |
| Car park | Drone dock | Dormant drones |
| Park | Shade canopy or insect farm | Food, cover |
| Big detached houses | Enclave homes | Luxury loot, named zombies in status limbs |

Also scattered through houses: **streamer homes**, where creators broadcast first-person.

### 12.6 Rich and poor districts

Read from the real map (big plots and parkland = rich; dense, small, industrial = poor).
- **Rich:** rooftop gardens, Crown clinics, status-limb boutiques, solar skins, real cooling. Few people; **elite** zombies (luxury implants, CAS day walkers).
- **Poor:** grey clinics, Patchwork workshops, PLM dens, insect farms, heat. Lots of Grown zombies and lots of unchipped survivors.

### 12.7 Street furniture

- **Charging pads:** most dead, **some live** (the machines keep parts of the grid running). Need credentials.
- **Cameras and face scanners still watching**, feeding the machines' plan. Smash them (noisy), avoid their view cones, or don't notice.
- **Illumination boards** still showing the old schedule ("Zone 4: dark 19:00–05:00").
- **Hydration stations** (counterfeit cartridges exist).
- **Delivery lockers** (tiny heists, need codes).
- **Air scrubber towers and respirator vending** (filters matter in smoke and ozone season).
- **UV shades and cooling misters** (mostly broken; fixing one makes a street usable in heat). **Agreed look:**
  - *Shades:* a steel frame on four poles, about 9 m by 5 m and 4 m up, over the walking street; only a few to a street. Three states: the bare rusted frame, a rag of the old cloth caught in a corner; the old cloth, faded, a hole torn in and a strip hanging; fixed by your people with two odd sheets roped to the frame. Cloth is faded sand, wood or rust, never blue (blue is your camp). A shade with cloth throws real shade on the paving.
  - *Misters:* a 3 m post with a short spray bar on top: a T, never a ring (a ring seen from above reads as a pin). Years of spraying stained the paving a step darker in a teardrop blown downwind. Fixed: fed from a drum of rain water by a hose, the paving under it wet, and mist drifting on the wind in the palest water colour (it moves in the game).
  - *At each zoom level:* misters and bare frames show only at levels 1 and 2 (thinner than a pixel further out); shades with cloth show to level 4, there as a plain patch with its shadow and no outline (an outline reads as a selection box).
- **Drone docks and robot garages**, dormant until the machines' plan wakes them.
- **Rain catchers and water tanks** on roofs. **Agreed look:** a round corrugated tank in a back yard, empty in summer and dark water to the brim in winter; a pair of drums under a gutter's end on a flat roof. Kept few, so the round shapes stand out in a square town. Tanks show to zoom level 3, drums at levels 1 and 2. Reference for all street furniture: `art/map/street_furniture.png`.
- **Maglev lines:** raised walkways above tidal streets and zombies.

#### Around the world (agreed)

Every town needs the same few things from its streets: shade, cooling, water, a way to get around, and light. Each part of the world solved them its own way, so towns look different from each other. Two layers:
- **The climate decides what's needed:** hot and dry, shade and water; hot and wet, cover from rain, drains and storm shutters; cold, heat and windbreaks.
- **The region decides how it's built:** one or two signature pieces, all real today, that you'd recognise from above.

| Region | Signature pieces |
| --- | --- |
| UK, Northern Europe | Frame shades, mister posts, round tanks (agreed, above) |
| Mediterranean | Cloth sails strung across narrow streets from wall to wall; dead vine pergolas |
| Gulf | Giant umbrella canopies that fold open; sealed, cooled bus shelters; date palms down the middle of the road; stair huts and tanks on the roofs (agreed, below). Wind towers belong to the old coast towns, which are sea at the start: they come with the drowned coast |
| India | A black water tank on nearly every roof; cloth and tarps over market lanes; tangles of wires |
| China, Hong Kong | Air conditioners on every wall; roof tanks; bamboo scaffolding; covered walkways (agreed, below) |
| Japan, Korea | Rows of vending machines; poles with heavy tangles of overhead wires; bike racks; aerials and solar water heaters on the house roofs; balconies on the flats (Japan agreed, below) |
| USA | Solar canopies over car parks; petrol station canopies; water towers |
| Russia | Heating pipes above ground, arching over roads; kiosks; snow fences |
| Africa | Water kiosks with rows of jerrycans; corrugated iron lean-tos |
| Latin America | Roof water tanks; steel rods sticking up from unfinished top floors |

- **Colours bend to the palette:** blue tarps and yellow jerrycans become faded sand or grey (blue is your camp, gold is your people); nothing is red (red is danger).
- **The same zoom rules** as the street furniture above.
- **The game picks the set on its own** from the country on the map; rich and poor districts change how much is still kept up.
- **Machine-made kit** (charging pads, cameras, boards) is a separate step, later.
- Each region is drawn on a real street there, one at a time.

**Hong Kong (agreed).** Drawn on Robinson Road in the Mid-Levels, where the covered escalator crosses it: about 100 m up, above the risen sea. Months of nobody.
- *The covered escalator:* a long roof on columns, crossing roads on bridges between the towers. Stopped since the fall. About one roof panel in ten is gone, and through the gap you see the dead stairs and handrails. The other covered walkways have their roofs whole.
- *Air conditioners:* a grey box under about three windows in five, each with the dark stain its drips left down the wall below. Grey, so they show on pale tiled walls and dark ones alike.
- *Bamboo scaffolding:* round one tower that was being repaired when the world fell. A grid of bamboo poles under faded grey netting (never the usual green or blue: those mean plants and your camp), torn open in two places to the poles, with the pole ends standing above the roof.
- *Shop canopies:* concrete hoods over the pavement along the fronts of the lower buildings, cover from rain more than sun, with the shop fronts under them in deep shade.
- *On the roofs:* a concrete water tank on most, and a lift machine room on the towers. One tank in three has lost its lid: in the wet summer the water is to the brim, in the dry winter what's left lies low in a corner.
- *No misters:* mist doesn't cool air that is already wet.
- *Green:* the wet summers keep the steep slopes wooded, drawn as olive tree crowns (England's rule adapted: plants grow where the water is).
- *At each zoom level:* air conditioners and scaffolding show at levels 1 and 2; roof tanks and canopies to level 3; the escalator and covered walkways to level 4, because they are routes that matter.
- Reference: `art/map/street_furniture_hong_kong.png` and `art/map/street_hong_kong_phone.png`.

**The Gulf (agreed).** Drawn on Tahlia Street in Olaya, Riyadh, just east of Olaya Street: 600 m up in the desert. The Gulf's coast cities are almost all sea when a game starts, so the region is drawn inland. Months of nobody. The hottest, driest place yet: no green but a palm where shade or water lets it live, and heavy sand drifts on the north-west wind. Misters suit the dry air here again.
- *Umbrella canopies:* 8 m square on a single column 8 m up, in a row along the shop-side pavements about 10 m apart, their cloth faded sand. Each is stuck where it stopped: open with two of its four panels left; folded shut, a post with a small bundle on top from above, its cloth kept safe inside (so worth opening); or open with only its square frame of arms. Fixed: opened by hand, roped down at the corners, the lost panels replaced with odd sheets.
- *Sealed bus shelters,* at the real stops: a glass box 7 m by 2 m with a flat white roof and its dead cooling unit on top. Cracked glass, sand blown in up to the bench and heaped against the windward side.
- *Date palms down the middle of the road,* one every 9 m. Most long dead: their fronds hang in a brown skirt round the trunk below a small ragged tuft. Some stripped to the trunk; a few fallen across the strip. A live one, olive with a crown 6 m across, only where shade or water lets it live.
- *On the roofs:* a stair hut with its door on nearly every roof, the white water tanks often standing on it; air conditioner units; satellite dishes all turned south; sand heaped inside the parapet on the wind's side; the stepped Najdi parapet on about one building in three. Big shop roofs have skylights, blocks of big air conditioner units with their ducts, tanks and vent pipes spread over the whole roof, with sand trailing from some of them.
- *At each zoom level:* tanks, units, dishes, folded umbrellas, bare frames and stripped palms show at levels 1 and 2; stair huts, skylights, roof sand, bus shelters and dead palms to level 3; umbrellas with cloth to level 4.
- Reference: `art/map/street_furniture_gulf.png` and `art/map/street_gulf_phone.png`.

**Japan (agreed).** Drawn in the lanes just north of Hachioji station, in the hills west of Tokyo: about 110 m up, well above the risen sea. Months of nobody. Hot, wet summers (so no misters, and street trees and shrine woods stay green, drawn as olive crowns) and cold, dry winters.
- *Poles and overhead wires:* a concrete pole every 30 m down one side of each lane, with two cross arms. Power lines run off the ends of the arms and sag a little; lower down, the thick black bundle of phone and cable lines sags deeper, a junction box hung on it here and there, and service wires run off to the buildings. A grey transformer can on about one pole in three. On about one span in seven the bundle has snapped near a pole: it droops to the ground and lies across the road, the other end still hanging loose. The wires are black, so they show over pale walls, and their thin shadows fall on the ground.
- *Vending machines,* where the real ones stand on the map: one to three side by side at the foot of a shop wall, fronts to the street. Dead: the display dark, the dummy cans behind the glass faded, the buttons and the drop hatch below. Their bodies are faded white, cream, grey, tan and brick, never the brands' red or blue. About one in four is smashed open, its glass broken in and its cans spilled in front.
- *Bike racks,* at the real bike parks: full rows of bikes left where they were parked, most with a basket on the front. About one in fourteen knocked over; about one in twenty taken, leaving a gap.
- *House roofs:* grey tiles in rows (the sunny slope a step paler) with a ridge along the top. A TV aerial on most, all pointing the same way; a solar water heater on about one in four, dark glass tubes with a pale tank along the top.
- *Flats:* a balcony on every floor, its pale front over the dark doors behind, an air conditioner standing on each, partitions between the flats, and washing left out on some, long bleached.
- *Flat roofs:* the stair and lift room on taller blocks; panel water tanks up on steel stands on older ones; air conditioner units along the parapet; aerials on small roofs. Big roofs have things spread over the whole roof: blocks of big units, vent pipes, skylights, prefab sheds and tanks. Some shop roofs carry an old billboard frame, its board sun-faded blank.
- *Car parks:* worn asphalt with the bay lines faded.
- *At each zoom level:* vending machines, bikes, poles and wires, aerials, solar heaters, air conditioner units and balconies show at levels 1 and 2; roof tanks, stair rooms and billboard frames to level 3; at level 4 only the buildings and trees.
- Reference: `art/map/street_furniture_japan.png` and `art/map/street_japan_phone.png`.

### 12.8 What only chipped crew see

- **Ghost overlays:** old adverts flickering on walls, dead navigation arrows, name tags over zombies. Sometimes something that **shouldn't be there**: a message, a new arrow.
- **RetStream ghost channels:** static, dead channels looping their last broadcast, and sometimes **a channel that shouldn't exist**.
- **RetStream recordings** in relay boxes and streamer homes: first-person playback of day one.

### 12.9 Wonders and the societies around them

- **Mega offshore wind farms** (North Sea, East China and Yellow Seas, US Atlantic): plastic-raft villages lashed to the foundations; **turbine clans**, power-rich and food-poor, come ashore by boat. The **cable landfall station** on the coast is a prize. Some turbines are still maintained.
- **Pirate federations' descendants:** the **Non-Continuous Front** (Mediterranean; barely implanted, so barely turned; now one of Europe's biggest human groups; continuity tokens as relics), **SALV** (Bay of Bengal; drifting hulks with crews still wired in), **Ghost-MIL** (South China Sea; ghost ships; paranoid, anti-tech survivors), **the Limbic Cartel** (West Africa, Caribbean, US Gulf Coast; sells escape), **the Matriarchal Pump-Fleets** (northern South America; ritual, fierce). The **Pirate King** myth reaches every coast.
- **Offshore solar platforms:** fortified island communities under the mirror passes.
- **Orbital mirrors:** still up there, moving stars. The daily **Corridor** pass sweeps a beam that heats the ground; zombies flee it; later the machines aim it. Mirror cults give each mirror a name and keep its schedule as scripture.
- **Rain machines** (Eastern Himalayas, southwest monsoon highlands, Yangtze, southeast China coast): still running unattended, making scheduled storms. **Rain-tenders** live by their calendar.
- **Vertical farms:** dead ones are food heists; some still run, **held by machines** who don't eat but offer cheap food (dependency, Helix-style).
- **Sealed arcologies:** shut in Emergency Mode since day one. **Thermal Reclaim still runs, so a warm building in winter is full of them.**
- **Sea walls, barriers and stilt districts.**
- **Subsea cable landing stations:** the most heavily guarded sites in a city.
- **2059's places as ruins:** Helix Hills, the Drowned Deltas, the Rain Machine, the Corridor.

### 12.10 Regions

| Region | Signature places | Societies | Feel |
| --- | --- | --- | --- |
| UK, Northern Europe | North Sea wind farms, ECG checkpoints, sea walls | Turbine clans, Non-Continuous | Dark winters, few guns, gates still scanning faces |
| Mediterranean | Plastic archipelagos, drowned ports | Non-Continuous Front | Hot, coastal, many unchipped survivors |
| USA | Helix arcologies, gun stores, bases, launch sites | Security remnants; Limbic Cartel on the Gulf | Guns everywhere, sprawl |
| Russia | Volkov charging depots, armouries, Helix's Siberian solar site | Operator remnants | Brutes, deep cold |
| China | Rain machines, vertical farms, labour robots | Rain-tenders | Machines strong, water rich |
| Japan, Korea | Kizuna MIL centres, dense towers | Very few | Ground zero; the hardest start |
| Gulf | Crown clinics, luxury enclaves | Servants of the old elite | Extreme heat, day walkers, luxury loot |
| India, Indian Ocean | IOA ports, cranes, solar platforms | SALV descendants | Gantry robots, sinking deltas |
| Africa | PARSU mines | Mining communities | Few chips, few zombies, less tech; the machines want the minerals |
| Latin America | Cartel clinics, submerged barrios | Pump-Fleets, cartels | PLM, ritual, sea raids |
| North Korea | Outdated chips (15 years behind) | A sealed holdout | The virus runs badly: fewer but stranger, half-turned zombies |

Difficulty comes from how chipped the population was, weapons, and climate.

### 12.11 The wider world

Reaches your district through radio broadcasts, refugees, sea traders and rumours. **Later**, once boats exist: expeditions to a wind farm or a rain machine.

---

## 13. The prologue (day one)

About 20–30 minutes in the tactical mode; teaches the game while telling the story. Skippable after the first playthrough.

1. **An ordinary morning** in the city you picked: the illumination board, a hydration cartridge, the tide, flickering adverts if chipped. Learn to move and tap.
2. **Your people:** an errand introduces 3–4 people (partner, friend, neighbour, family) who become the starting crew.
3. **The moment:** mid-sentence, every chip glitches at once; people freeze, then turn.
4. **Get out:** running is loud, creeping is safe, doors can be barricaded. The turned are in the streets (no nests yet).
5. **A choice:** save someone or grab supplies. No right answer; it sets the leader's first earned trait.
6. **The first night:** reach a real building nearby, barricade it, hold out.
7. **The first clue:** a ghost channel or broken broadcast shows other cities falling at the same second.
8. **Months later:** fade to the main game. Some made it, some didn't. What happened between comes through a few journal fragments, no narrator.

Curated starts get their own prologue.

---

## 14. Look and feel

### 14.1 Art

- **Viewing angle (locked):** top-down, tilted slightly (like *Stardew Valley* or older *Zelda*). Floors and the map are seen from straight above, so real outlines are drawn exactly; anything that stands up (walls, furniture, people, the fronts of buildings) shows a little of its front, so people have faces and character. Not isometric, not straight down.
- **Scale (locked):** a person is **32 pixels tall**; **1 metre = 16 pixels** (one floor tile), so people stand about 2 m, a touch larger than life to stay readable. Fully zoomed in on a phone (zoom level 1, 9.7) each pixel is about 2 points, showing roughly 12 to 15 m across (a terraced house fills the screen); an iPad shows about twice as much. **Map figure (locked):** people are about **59 pixels tall** with adult proportions and a head about a fifth of their height (11 × 12 pixels), standing **turned slightly, facing down-right by default** (re-shaded, never just mirrored, so the light stays top-left). Faces have eye whites and look where they face; necks are short and sit inside the collar; shoulders slope down into rounded sleeves; clothes carry real detail (collar, pocket, creases, seams, knots, straps). Reference: `art/people/base_figure.png`. The world scale above will be revised to match. **Portraits (locked)** (for crews, recruiting and families) are a separate, larger bust of the same person: **64 × 64 pixels**, down to the chest, turned only slightly like the map figure, neutral expression for now. Every face is assembled from **hand-placed parts**; genes only choose which part and colour. Parts: face shape (narrow, average, round, broad: each its own jawline); eye shape (almond, round, hooded, narrow, **monolid**: the fold above the eye is drawn, which is what tells them apart); eye colour (brown, hazel, green, blue, grey, in a three-pixel iris with a centred pupil; grey is stone grey, **never ash**, which belongs to the dead); brows (light, arched, heavy, in the hair colour); nose (small, straight, hooked, broad; lit from the left); lips (thin, average, full); ears (flat, out; they sit against the cheek whatever the face width); freckles; seven skin shades. Hair: colour (black, brown, red, blonde; grey and white with age); styles limited by texture (straight and wavy: short, long, bun, cropped, shaved; curly: curly, afro, cropped, shaved, bun; coily: afro, locs, cropped, shaved); balding for men who carry it. Long hair and locs are built from continuous strands that start at the parting or crown, follow the skull and fall to the shoulders, with hair behind the head joining the sides. Facial hair (stubble, moustache, beard) follows the jaw. Sunmarks (line, dots, bar, cheek, line and dots; extras: chin, temple, brow dot). **Age:** young faces have fuller cheeks, a shorter chin and a slimmer neck; elders go grey and gain lines drawn over everything else (nose-to-mouth folds, lines down from the mouth, bags under the eyes, crow's feet, neck). **Clothes (locked):** seven tops, each with a main cloth and a second cloth for trim, under-layers and print: **tee** (the plain default, with a pocket), **vest** (sleeveless, woven over and under from flat strips of recovered plastic, bare shoulders), **shirt** (collar, buttons, two pockets), **hood** (a sun hood and short cape, the face showing through; hair is tucked inside it), **coat** (open, cut from an old advert banner, with a fragment of its huge print), **poncho** (woven plastic draped over the shoulders, its stripes arching over them and folds hanging below, with a rolled collar) and **overalls** (bib and straps over an under-shirt). Light comes from the left: shoulders catch it, the far side turns into shadow and the head shades the chest. Cloth colours come from the muted ramps, **never ash**. Reference sheets: `art/people/portrait_parts_1.png` and `_2.png`; the parts themselves live in `tools/art/portrait_kit.py`.
- **Palette (locked):** a strict palette of **89 colours in 20 ramps** (seven skin ramps, lightest to darkest: `skin_order` in the file) (`art/palette.json`). Nothing is drawn outside it; light and shadow move a pixel along its own ramp. Shadows lean cool, highlights warm. **Colour carries meaning:** the world is muted, dusty and sun-bleached; rust for decay; deep teal for the sea; olive for plants, sparingly; **gold = people** (fire, lamps, your territory, the UI); **cyan = machines only** (implants, screens, cameras); **red = danger only**. Gold and cyan are the family link to 2059.
- **Drawing rules (locked):**
  - **Hand-placed pixels.** Sprites are drawn pixel by pixel, never generated from blocks. **No random noise texture, ever:** every crack, stain and highlight is a deliberate cluster where it would really be.
  - **Selective outlines** in a darker shade of the object's own colour, only where an edge needs it. **Outline colour carries interaction:** gold = you can use, search or talk to it; red = dangerous or starts trouble (on the dead: that one has noticed you, 7.7); cyan = a machine, or has one in it. No floating icons over the art.
  - **Depth from shading:** one light direction, two or three shades per surface (lit top, mid face, shadowed side), a darker contact line where things meet the ground.
- **Visual identity (locked):**
  - **The sun is the main character:** hard-edged, short, cool-tinted shadows from a high sun; shade drawn as precious dark pools that people gather in.
  - **Salt lines tell the story of the sea:** anything the water has touched carries pale salt crust and layered tide marks, so a wall shows how high and how recently the sea came.
  - **Human things are patched, machine things are perfect:** everything people own is mended (tarps, rope, mismatched panels, stitches, warm touches of gold); machine things are the only perfectly straight, clean, unblemished lines in the world, in cold cyan. Never explained.
  - **Recovered plastic is the material of the age.** After 150+ years, reclaiming plastic is a mature craft (it began with 2059's pirate patchwork limbs built from recovered plastic): melted and laminated plastic with visible **strata of faded colours**, plastic strips woven into cloth, hoods and rope, bottle-plastic plates lashed like 2059's rafts, and **prosthetics made of layered recovered plastic** whose painted covers are identity marks. Plastic colours come from the muted ramps, never gold, cyan or red.
  - **Sunmarks:** people paint their faces with thick white zinc or clay against the sun in deliberate patterns; over generations the patterns became identity (community marks, family designs passed down, marks for grief, births or debts). Players learn to read them.
  - **The old world, re-used:** nobody makes new things; people wear 2059's leftovers (cracked RetStream optics as goggles, coats cut from advert banners with half a logo showing, tyre sandals).
  - **Nobody matches:** every outfit is lopsided (one sleeve cut off, a different boot, a prosthetic, a mended strap).
  - **Signal veils** belong to one group only: hoods lined with salvaged copper and foil to keep "the signal" out. They look strange and slightly wrong; the game never says if they're right.
  - **Layers of history on every building:** old brick, a shattered 2060s smart-glass front, 2187 tarps and planks on top.
  - **Sun-bleaching shows direction:** colour survives on north-facing walls and is bleached out on south faces.
  - **Wonders in the sky and on the horizon:** the orbital mirror beam at dusk, turbines out at sea.
  - **Dressed for a scorched world:** sun hoods, face wraps, wide hats, respirators, layered salvage. Every person is recognisable by silhouette alone (hat, pack, prosthetic, coat) before their face.
- **Pixel art, always.** Same family as 2059 but its own mood: **sun-bleached, salt-stained concrete, rust, overgrowth**, warm light where humans live.
- **The city:** real outlines drawn onto a pixel grid, **4 pixels a metre** in the normal view, more at the closer zoom levels and less at the far ones (9.7). Finer pixel art was chosen over smooth flat shapes and over a coarser 2 pixels a metre, at which small things had no room and turned to specks (`art/map/drawing_styles.png`); roofs textured by building type; a **gentle 2.5D lift** from real floor counts (towers show sides and cast shadows). **Tall buildings:** a wall is drawn at most four floors tall, so a tower never hides the street behind it, while its shadow always runs full length across roads and lower roofs, so height reads from the shadow; the sea over sunken zones and tidal streets filling and draining; light for time and season (warm dawn, a burning noon, a dark grey night, the mirror beam, heat shimmer, rain and dust; snow only in the rare white week).
- **Ground and streets (agreed):** the city stays calm so that what is laid on top of it (camp colour, red, gold, people) reads first.
  - **Each kind of surface has its own brightness step,** so the map still reads with the colour taken away. From palest to darkest: pavements, paved walking streets and sand drifts (where people walk is always palest); gardens and open ground (baked earth and gravel, never lawns, kept pale and sun-bleached); tile roofs; grey slate roofs (darker than the ground, and grey, never blue: blue is your camp); shade, a clear step below any open ground; roads. A thin dark contact line where house walls meet the ground.
  - **Quiet detail:** a garden fence is one step darker than the ground it stands on (no posts, no shadow); a front wall is one solid low line, brick for about one house in four; no dotted lines of small things; washing is a couple of cloths in quiet colours; weeds only in shaded gutters.
  - **The same street in four stages:**
    - *Before the fall* (prologue only): already scorched; solar on roofs, cars parked, washing out, garden trees mostly dead.
    - *The day it fell* (prologue only): houses burning with smoke on the wind, a pile-up in the main road, the first of the dead and the first bodies.
    - *Months of nobody* (how places are found at the start): burnt-out shells as landmarks; unpatched roof holes; cars dusted over where they stopped; cracked solar panels; garden trees dead and bleached; a few living trees, only in shade or near water. Sand drifts lie with the wind, heaped where they start and thinning downwind, pale with a thin shadow along the lower edge; they show how long a place has been left.
    - *The living now* (most of play): the pile-up dragged into a barricade; a lane dug through the drifts, as dark as the road; roof holes patched with tarp and sheet; shade cloth over yards; food grown only under cloth in shaded, watered earth; cooking fires with smoke on the wind; worn paths through gardens where fences came down; cars stripped to rust shells.
  - Reference: `art/map/ground_distinct.png`, `ground_values.png`, `ground_nobody.png`, `ground_living.png` and `ground_prologue.png`.
- **Seasons and weather (agreed):** a scorched, sun-bleached England. Summers are scorching and dry, winters mild, wet and stormy; snow only in a rare white week. Shown in England's year below; other regions adapt it.
  - *Spring (March to April):* a short flush of green, only where shade or a dip kept the rain. Gone by June.
  - *High summer (June to September):* **a burning noon light**: warm, with the brights burnt out, building through the morning, peaking at noon and strongest on scorch days. The grey goes out of everything (roads and gravel turn warm). Shade shrinks to a black strip at the foot of each wall and people crowd into what's left. Glare along every sunward roof edge, the sun flashing off panels, mud dried into plates in the dips where winter water lies, dust devils, and heat shimmer rising over roads and open ground (it moves). Nobody out in the sun; the dead sleep indoors.
  - *Dust storms (end of summer):* on the west wind. You see clearly only what is close to your people, then shapes, then only the biggest shapes: the one time the map hides things on purpose. Afterwards the drifts have grown.
  - *Autumn storms (October to November):* the first big rains hit baked ground and run straight off: water down every gutter, pools in every dip, wet ground a step darker, rain blown in from the west as short slanting streaks on a regular pattern.
  - *Winter (December to February):* mild but wet, grey and short-dayed. The warm sand goes grey, water lies in the open dips, smoke drifts east from one house in three, lamps are lit early. Cold keeps the dead about all day.
  - *The white week (once every few years):* a thin snow that lasts days, never a thick blanket. Roofs and gardens white, roads trodden dark (so the streets read better than ever), fences as darker lines, pools frozen, every fire going and warmth running short. Tracks in the snow show who, or what, passed in the night.
  - **Rules:** weather sits on top of the agreed ground, so its brightness order holds in every season (the dust storm is the only exception). The wind comes from the west: drifts, smoke and rain all agree. Rain, haze and dust shrink sight (9.6). Camp colour goes on after weather and light (below).
  - Reference: `art/map/seasons.png`, `heat_noon.png` and `heat_shimmer.gif`.
- **Night (agreed):**
  - *The light of the time of day:* evening low and warm; night dark and **grey, not blue** (blue is your camp, just as yellow clashed with the summer noon); storm nights almost black; dawn pale and cold-warm.
  - *Light keeps the colour rules:* people's light is gold (fires, lamps along the wall, guards carrying lamps, lit windows, a stranger's fire out in the dark); anything a machine still runs glows cyan. Light falls in a few hard steps, not a smooth glow.
  - *Camps keep their day colour,* so at night they show as lit islands in the dark (the lamps and fires inside matter less to how a camp looks).
  - *The dead* are dark shapes in the dark, plain once they step into light; the red edge on one that has noticed you never dims (7.7).
  - *Dawn shows the night's cost:* fires burnt down to smoke, and what came in the night lying by the wall.
  - Reference: `art/map/night.png`, `night_camp.png` and `night_not_blue.png`.
- **Sight (agreed):** what you know is the last layer, over everything else: seeing now in full colour; seen recently held still, fading and dimmer; seen long ago only the big shapes, dark and grey; never seen black; the play area's edge a wide soft fade. Details in 9.6. Reference: `art/map/sight_levels.png` and `sight_map.png`.
- **Searched or not (agreed):** told by the place itself, never an icon. *Nobody has been in:* the door shut, sand banked against it, unbroken. *Someone has:* the door left open (a dark gap), the sand scraped back where it swung, a path worn through to the street, things dropped on the way out. *Your crew has:* the same, and a mark at the gate in gold paint (gold is your people); other groups leave a dark mark. These read when zoomed in; at play zoom they are only a few pixels, so whether a place has been searched is shown plainly in the information view (view switches) and when a building is tapped. Memory shows a place as it was when last seen. Reference: `art/map/searched.png`.
- **The town centre (agreed):** the real streets and landmarks from the map data, drawn to the same rules as our street (shown in *months of nobody*, on Bromsgrove High Street).
  - *Shops:* each block cut into narrow plots, every shop with its own pitched roof facing the street (red tile, grey slate, now and then flat) and lower flat-roofed extensions behind it (grey, with a raised edge): from above, most of a town centre is these.
  - *Fronts:* dark glass, a painted sign board above, some shutters down. Only fronts facing down the screen are seen (14.1, viewing angle), so the far side of a street is read from its awnings (a few shops keep one, faded stripes over the paving) and the rhythm of its roofs.
  - *Paving:* the walking street is sun-bleached block paving, as pale as a pavement; roads cross it as darker strips.
  - *Real landmarks where they really stand:* a statue on its plinth, a named car park with cars left in their bays under dust and the bay lines worn nearly away.
  - *Months of nobody:* trees dead in their planters, sand blown in by the west wind and banked in the lee, a burnt-out shop (roof gone, floor black, ash on the paving), bins and a van left behind.
  - *Nothing made up:* where the map has nothing (back land, yards), the ground is left open.
  - Reference: `art/map/town_centre.png`.
- **Places to raid (agreed):** each real place at its real address, told from above by its shape and by its story from the day it fell; no brand names, and a tap names it.
  - *Chemist:* one narrow shop among the rest; its shutter torn off and thrown down, and what was dropped on the way out lying in a fan from the door (chemists were the first places stripped).
  - *Supermarket:* one huge flat roof with rows of roof lights, one smashed through; the entrance canopy facing the car park, trolleys tipped over and a line of them left mid-push; a yard at the back with loading doors (one open) and a lorry beside them.
  - *Surgery:* in its real health building; the door shut with sand banked against it, a ramp, a small board by the path. Quiet, and often missed.
  - *Hospital:* wings around dead courtyards, machinery on the roof; cars nose to tail up the drive, doors flung open; at the main entrance a deep canopy, the doors standing open, beds dragged out into a wall with a car shoved through it, an ambulance.
  - Reference: `art/map/places.png`.
- **Place signs (agreed):** the one mark that says what a place holds. It is part of the place (a sign hanging over the paving, a board by the path, on a canopy), never floating over the art.
  - *Not read yet:* a small blank board, part of the street and easy to miss: something here is worth a look, but not what.
  - *Read* (one of your people has been close enough, or someone has told you): a pale symbol on a dark board with a gold rim (gold is your people). It stays clear in every level of sight, so what you know outlasts the rest of a faded map; places nobody has found stay lost in the grey.
  - *Seven symbols, read by shape, never by colour* (every colour already means something), so they survive grey memory, night and colour blindness: medicine (a cross), food (a fork), water (waves), charge (a bolt), weapons and ammo (crossed blades), tools and materials (a hammer), keys (a key).
  - *Only what could last 150 years counts:* medicine from chemists, surgeries, hospitals and vets; food from supermarkets, grocers, bakers and butchers; water from pubs (cellars of bottled drink), pools, water towers and pumping works; tools from hardware shops, builders' merchants and scrapyards; keys from banks and secure offices (passes and keys to sealed doors); weapons from police stations and army sites. Phone shops, cafés, takeaways, locksmiths and car chargers count for nothing: what they held was gone long before 2187.
  - *Charge is rare:* no shop holds any. It comes only from power works (substations, solar farms) that the machines still keep running, out beyond the towns and guarded.
  - *Not too many signs:* places of the same kind within 30 m share one sign (two banks side by side are one place to break into), and a building shows one sign at most, the most precious first: water, medicine, food, weapons, charge, keys, tools. Bromsgrove High Street has seven.
  - *Size:* from zoom level 3 outward a sign keeps one size on screen, 9 pixels across, so it still reads over a whole town. Its symbol is drawn on a grid and each square stays a whole number of pixels at every level, or the symbol loses its arms (a cross turns into a line).
  - Reference: `art/map/places_found.png` and `symbols.png`.
- **Camp colour filter (provisional, agreed for now):** a translucent colour laid over everything inside a camp's walls (ground, buildings and the people in it; **the walls keep their own colours**, so wear and damage stay readable), at about 40% strength, keeping darks dark and lights light. The world outside stays strictly on palette apart from the light of the time of day; the filter is the one other deliberate exception. The colour shows **how that camp stands with you, not who they are**: **blue = yours, red = enemy, violet = neutral, green = ally** (not yellow: the summer noon light is warm yellow). It changes when the relationship changes (a neutral camp you raid turns red). Which group a camp belongs to is told by its own look (walls, cloth, people) and its name.
  - **The colour never changes with weather or time of day.** The world is drawn first (ground, camp, weather, light) and the camp colour goes on last, held to the colour it has on an ordinary day. Rain, snow and dust still show inside a camp, but its colour never shifts, so a camp reads the same at noon, at night, in winter and in a dust storm. Reference: `art/map/camp_colour_permanent.png`.
  - Still to check: enemy red and ally green look alike to players with red-green colour blindness (the walls, people and name still tell them apart).
- **Interiors:** one solid slab like 2059's board: plain floor, cover standing up with shadows, furniture from the room's purpose, the noise ripple drawn before you commit.
- **Portraits:** generated, layered pixel portraits (CK3-style); implants show; **children visibly inherit features**; portraits change with age, scars, grief and lost limbs.
- **Visual variety carries information.**

### 14.2 UI

- **Solid** surfaces with **stepped pixel corners** (like pixel art, not smooth curves); buttons have a darker lip underneath like a pressed block. No glass, blur, shadows or gradient blobs; no hard square boxes; no walls of capitals. Maps and the world itself carry the character, not decoration.
- **Sora** for headings, **Manrope** for everything else. Pixel icons, never emoji.
- **Phone (portrait):** the map fills the screen; everything else sits along the bottom or comes up from it, within thumb reach.
- **iPad (landscape):** the map in the middle, panels down the side.
- Touch: tap to select, long press for details, pinch to zoom, drag to draw walls and paths.
- Checked on a phone, an iPad in portrait and an iPad in landscape.

**The interface (agreed).** Worked out over one whole day in the game rather than one screen at a time.

- **One gold string runs through everything:** the string you plan walls with. It ties a group together, shows the way they walked and leads back home. A word or a choice tied with string can be tapped: to use it, or to change it.
- **A group is faces on the string,** in the order they walk, each with one job: one leads, one carries, one listens. They move as one. Drag a face to change the order; pull one off to send them somewhere alone.
- **Sending a group is one sentence** with words you can tap: *Mara, Tomas and Wen go to the chemist for medicine, keeping quiet. If there's trouble, they call me.* *Being tried:* at most three go out together, and picking a fourth takes the last one's place.
- **Choices hang on the string as tags,** and each tag says what will come of it, in a few plain words, before you choose.
- **The day line:** a strip of sky from first light round to first light again, its colours the light of each hour, knotted into the eight parts of the day. The sun rides along it (a lamp after dark). Each leader's head sits at the time they're due home and turns red if they're late; someone staying out the night sits at the far end. The dead stand in the dark part (7.7).
- **The gold sun** is the one big button: carry on (4.2). When they're out on foot there is one quieter button beside it, *Go home*.
- **When someone needs you, they call.** Everything stops. One call at a time, tied by string to whoever is calling. Nobody dies while you're looking elsewhere.
- **From above:** grey memory, colour only where your people are, strings running back to home, the leaders' heads as beads on them.
- **Home** says how you stand in one plain line, *Food for 4 days, water for 2*, with the dead counted first after dark. No counters, no bars, nothing along the top of the screen.
- **Panels** are pale recovered plastic by day, its faded strata showing along the edge, and dark after dark.
- **iPad (landscape):** people down the left side, the day along the bottom, the call and its tags beside your right thumb.
- Reference, one day in order: `art/ui/home_at_dawn.png`, `sending_a_group.png`, `three_groups_out.png`, `on_foot.png`, `someone_calls.png`, `another_camp.png`, `after_dark.png`; and `on_an_ipad.png`. What other games taught us: `docs/research/interfaces.md`.
- What's agreed is how it works and how it's laid out. **The drawing is a sketch,** to be done properly later (`docs/TODO.md`, "Come back and do the art properly").

### 14.3 Sound

- **Human is warm, acoustic and imperfect** (guitar or piano at the base, songs at a wedding, a lullaby). **Machine is cold, precise synth**, creeping into the soundtrack as the plan advances.
- Ambience by zone: tide and gulls, distant turbine hum, drone buzz near server farms, silence in the viewing halls.
- Noise is heard as well as seen.

---

## 15. Tech

- **React, Vite, TypeScript**, canvas for the map and the board. Same as 2059.
- **Rules as pure functions** (state in, state out) with tests.
- **Content in data files**, not code.
- **Seeded randomness** for anything that affects play.
- **A headless simulator** that runs thousands of game-years to check balance and how fast the machines' plan moves.
- **Faction AI is rule-based**, not an AI model: runs on the phone, offline, free, predictable; leaders decide from traits, needs and opinions.
- **Lineage, the people engine** (`src/lineage/`): a reusable, game-agnostic system for genes, inheritance and, step by step, families, populations and appearance. Each game supplies a **content pack** of plain data (2187's is `src/content/people/lineage.json`): its traits, how each is inherited (**dominant**, so hidden traits can skip generations; **blend**, so skin and hair texture meet in the middle; **additive**, so height and build land near the parents' average) and how common each look should be in each starting population (Marlbrook and Hong Kong differ). The pack describes what people should **look like**; the engine works out the hidden copies that produce it, so rare looks (blonde hair, freckles) really appear as often as written. Blend traits can't reach every mix, because two copies pull towards the middle; the engine gets as close as it can. Everything comes from seeds, so any person or town can be recreated exactly. **Inherited:** skin, hair colour and texture, face shape, nose (width, plus a hooked bump that can skip generations), brows, eye shape, eye colour, lips, ears, freckles, balding, height, build. **How they pass down:** one copy wins for hair colour (dark over light, so red and blonde hide and return), eye colour (brown over hazel, green, blue, grey), eye shape (monolid strongest), ears (flat over out), freckles (freckles win), the hooked bump (hidden unless both copies carry it) and balding; skin, hair texture, face shape, nose width and lips blend, so children land between their parents. **Starting mixes:** Marlbrook is broadly mixed after 150 years; Hong Kong is mostly black straight hair, brown eyes and monolid eyes, with rounder faces and smaller noses on average. Every population must describe every trait (tested). **Chosen:** hairstyle (limited by texture), clothes, beard. **Clothes are picked automatically** from a person's job, standing, home community, age and the weather, and the player can change any person's outfit and lock it so it stays. For now clothes are looks only, with no effect on play. **Passed down by custom:** Sunmarks. Families track relatedness and inbreeding, and close relatives can be blocked from pairing. The engine never draws: it only combines hand-drawn parts. Built one step at a time; the folder never imports anything 2187-specific, so it can move to its own repository later.
- **Saves** in IndexedDB; autosave every game day plus manual slots; **export save to Files**; strongly encourage **Add to Home Screen** (iOS Safari can wipe site data otherwise).
- **Offline** after the first visit; every start bundled.
- **Performance:** the phone draws the city itself from a small map file (Marlbrook and Bromsgrove, about 19 square kilometres, is a 0.9 MB download), a tile at a time in a background worker, and keeps the tiles it drew, so the map can also change in play; the same fixed rules give every player the same picture; only moving things are drawn live; **the rules and the clock run in a background worker of their own**, so working out ten thousand of the dead never makes the map stutter, and fast-forward will too; full simulation for people who matter, lighter numbers for settlers and crowds.
- **Spoilers in a public repo:** neutral names in code (the plan lives in a generic "world phases" system), late-game content stored scrambled in data files, careful commit messages. None of this is security; it just stops casual spoilers. The rule that matters is that the game never shows it.
- Map data needs network access to OpenStreetMap (Overpass) and an elevation tile source.
- **Movement on real streets is the riskiest system** (other real-map games are hurt most by people getting stuck, detouring or walking into danger), so it was built early. **The walking map:** everywhere except the buildings as drawn (roof and the wall below it) and deep water, kept half a person's width clear so nobody squeezes through a gap narrower than a person, cut into triangles marked street, open ground or water to wade (`public/maps/NAME.nav.gz`, made with the map). People keep to streets unless cutting across is clearly shorter, wade only to save a long way round (and slowly), and go to the nearest spot they can reach when a place is cut off. Checked by walking 20,000 random trips across Marlbrook and Bromsgrove (`tools/map/check_walks.ts`): every trip found its way, none passed through a building, 99 in 100 were within 5% of the best route. Your wall cuts the walking map where it stands, and its gate is a way through for your people but not for the dead. Interiors get their own floor grid.
- **Map data licence (launch task):** Overture's buildings, roads and base layers are ODbL (share-alike). Publish the derived map data and the script that makes it, ship the licence texts (ODbL; CDLA Permissive 2.0 and Apache 2.0 for places), and list every Overture source in the credits.

---

## 16. Build plan

Get to the first playable first, then polish. Each stage in plain words, then **mockups of what that stage needs**, then build once approved, then try it on a phone; in stages, showing each. Art for later stages waits until they come.

0. **Mockups:** Marlbrook and Bromsgrove as the sun-bleached 2.5D pixel city; the coastal test site's sea level zones; the tactical board; crew portraits; phone and iPad layouts.
1. **The real map** (the biggest risk): load Marlbrook and Bromsgrove from OpenStreetMap and elevation, turn real places into their 2187 versions, check it runs smoothly on a phone. Then the coastal test site with sea level and the rising sea.
2. **The heist core:** the grid, crew with eight stats, pace and noise, sleepers waking, a handful of layered zombies, one full heist on a real building with approaches, pulling out, outcome grades and the walk home.
3. **The day and the base:** turns, jobs, upkeep, claiming and fortifying, nights that resolve on their own.
4. **The prologue** as the tutorial.

**First playable:** survive and rob in Marlbrook and Bromsgrove. Then, roughly in order: factions and trade → walls and the safe zone → deeper diplomacy → relationships, children, ageing and fast-forward → the machines' plan → more hand-picked cities → endless mode.

---

## 17. Later

- Vehicles and **fuel**.
- **Boats** (and expeditions to wind farms and rain machines).
- Speedrun mode on fixed seeds.
- The coalition's name.

## 18. Settled by playtesting

- Turns per day.
- How many implants a zombie can have.
- Regional chances for zombie layers.
- Whether eight stats are enough.
- How many of the dead are out by day, how far they hear and how soon they give up, and how fast the day runs beside your people's steps (all in `src/content/street/rules.json`).
