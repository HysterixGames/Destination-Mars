# Accelerated hazards and repair

Pure fixed-step logic lives in `src/hazards.js`; effects and controls live in
`src/hazard-view.js`. Balance is centralized in `HAZARD_CONFIG`, exposed through
`SIMULATION_CONFIG.hazards`. Saved simulation state includes the forecast clock,
event phase and sequence; entities and robots have optional integer health 0–100.
Older saves default to healthy equipment and schedule their first event 180 active
seconds after loading. Pause and offline time freeze events. Sleeping advances
them with the ordinary simulation, including damage. Reloading never rerolls hits.

Events rotate meteor shower, solar storm, eruption, with 30 seconds warning,
18 seconds duration and 240 seconds between event end and the next start.

- Meteors damage roughly half the deployed solar panels by 35 health. Folded
  panels (`enabled: false`) are protected but generate no electricity. Output
  scales with health; a wrecked panel generates zero. Global forecast controls
  fold/deploy panels; E also controls individual panels.
- Solar storms inflict 5 damage every 6 seconds on exposed excavators. Orange
  particles and an orange tint are screen effects. A brief lift/rotation is
  cosmetic; grid position, collision and cargo do not teleport.
- Eruptions alternate volcanoes and inflict 60 damage per pulse within six tiles
  of the selected volcano. Any robot at its home storage perimeter is protected.
- Recall stops autonomous departure and returns working robots to their home
  storage. Restart them manually after the danger. Remote recall does not refill
  batteries: existing pathfinding and real network charging are retained.

Press R within 1.5 tiles of damaged panels or robots, or repair a solar panel in
its E menu. Repairs use carried regolith: ceil(missing health / 10), with 20 extra
for a destroyed robot. They restore health, not batteries, cargo or production
inputs. Wrecked robots remain visible and occupy a fleet slot until repaired;
they stop working and lose battery and cargo once. Repair never recreates yields.

The existing excavator tutorial chapter explains these optional choices without
adding mandatory timed steps. All player-facing guidance is translated EN/FR/ES.
Run `node --test tests/hazards.test.cjs tests/excavators.test.cjs` for focused checks.

## Science boundary

These schedules, damage values, predictable meteor showers and frequent volcanic
explosions are fictional gameplay abstractions, not NASA forecasts. Solar storms
involve energetic particles and radiation, not winds capable of lifting vehicles.
The lifting effect is explicitly identified as fictional in the game itself.
NASA describes solar activity at Mars here:
https://www.nasa.gov/solar-system/planets/mars/nasa-scientists-gear-up-for-solar-storms-at-mars/
NASA also explains the limited mechanical force of Martian wind:
https://www.nasa.gov/solar-system/the-fact-and-fiction-of-martian-dust-storms/
