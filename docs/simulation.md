# Local resources and fixed-step simulation

Run with Live Server or `python3 -m http.server 8765`. Phaser 4.2.1 and plain
scripts are retained; no build or additional dependency is required.

## Ownership and units

`src/simulation.js` owns the canonical player reserves and `entities[buildingId]`.
Each entity contains integer `energyMilli`, `oxygenMilli`, `waterMilli`, integer item counts
and integer greenhouse `growth`. One fixed step is one active game second.
UE/UO/UW are fictional game units, not Wh, litres or validated physical efficiencies.
The 240-second sol, food timings and accelerated crops are gameplay abstractions.

`src/networks.js` centralizes container capacities in `LOGISTICS`; production, costs,
consumption and timings are centralized in `SIMULATION_CONFIG`.

| Container | UE | UO | Materials | Food portions |
| --- | ---: | ---: | ---: | ---: |
| Player | 0 | 60 | 50 | 6 |
| Base (round module) | 100 | 200 | 20 | 6 |
| Lander | 200 | 250 | 200 | 64 |
| Storage (hangar) | 0 | 0 | 600 | 120 |
| Battery | 200 | 0 | 0 | 0 |
| Oxygen tank | 0 | 200 | 0 | 0 |
| Oxygen generator | 0 | 20 | 0 | 0 |
| Greenhouse | 0 | 0 | 0 | 12 |

Solar panels contain no reserves. All newly constructed buildings start empty.
New worlds start with a nearby empty base and the landed craft. The lander holds
100 regolith, 10 sulfur, 30 portions, 160 UE, 180 UO and 24 UW. The astronaut starts with 60 UO in the
suit and 6 carried portions, but no materials. Supplies are not duplicated.
Construction costs: base 15, storage 20, solar 10, generator 15, greenhouse 20,
battery 10, oxygen/water tank 10, water pump 15, cable/pipe 1 per tile. Only carried regolith pays construction.

Greenhouses additionally require 5 carried sulfur, debited atomically with the
20 regolith. Two persistent 2x2 volcano collection sites use `assets/terrain/volcano.png`
in the bottom-left and bottom-right zones, away from the player and occupied cells.
Each starts with 5 sulfur, generates 5 every 30 active steps and holds at most 20.
E opens its local collection inventory; it accepts no deposits. Sulfur shares the
material bag and normal storage/transfer rules. Per-site production progress is
saved; pause/offline time freezes it and sleeping advances it. Existing crowded
worlds retain their structures; sites are added only where space is available.
These timed volcanic supplies are an explicit gameplay abstraction.

## Physical networks

`buildNetworks(buildings, connections)` computes independent power, oxygen and water
components. Orthogonal cells connect; diagonals do not. Compatible building
footprints act as ports/buses, including when disabled. Touching compatible
buildings connect directly. A cable and a pipe can share a tile and run below
buildings without collisions. Storage does not bridge either network.

Connections span world coordinates across all six screens. Edge ports continue
through camera-cropped margins to the logical zone boundary; every new segment
is charged and the complete price appears before confirmation. No hidden/free
connection is created. Cancelling further placement never refunds placed segments.
Topology is rebuilt on construction/load, not every frame. Offscreen machinery
continues operating. Demolition discards cables/pipes and refunds floor(two thirds) of building costs;
occupied item containers must be emptied first. See [demolition](demolition.md).

Each step uses solar output first, then individual connected batteries. Excess
solar charges available batteries or is curtailed. At night solar produces zero.
The global oxygen/food priority applies independently inside each power network.
Within a priority, stable building IDs determine allocation. Partial power works.
Oxygen output fills larger connected tanks before machine buffers; full gas
storage stops generation. Greenhouse growth costs 1 UE/step; 60 powered steps
produce six portions in that greenhouse. It waits when fewer than six slots are
free, preserving growth. Turning a machine off preserves its stocks and progress.

## Astronaut, recharge and sleep

Only suit oxygen supports an exploring astronaut (0.25 UO/step). Nearby tanks never
refill it automatically. E at a base, lander or oxygen generator offers a transfer of up to 4 UO/step from
connected tanks; breathing continues, so net gain is at most 3.75 UO/step.
Closing controls, movement input, losing range, pause, inventory, depletion or a
full suit stops recharge. Returning/reloading never resumes a transfer silently.

Food comes only from the player's pocket: one portion every 60 active steps.
At zero food, 60 steps of grace precede mission failure. A successful transfer
that supplies food resets grace. These are deliberately uncalibrated game timings.

At night a nearby base can skip to dawn with a black fade. Its connected reserves
supply 0.25 UO and 0.2 UE per step. The suit remains unchanged while cabin support
works, but carried food is still consumed. A support shortage interrupts sleep at
that step without debiting suit oxygen. Normal suit breathing resumes awake;
food/thirst failure can still end the mission during sleep.
Pause, hidden tabs and offline time do not advance simulation; sleep does.

## Interfaces and save format

- `setWorld(buildings, connections)`: update topology; retain entity stocks.
- `startRefill(baseId, position)` / `cancelRefill()`: explicit recharge command.
- `transferItems(sourceId, destinationId, resource, amount, position)`: one side
  must be `player`; returns `{amount, reason}`. Validates proximity (1.5 tiles),
  quantities, source stock and destination capacity. Successful transfer is atomic.
- `getPlayerSnapshot()` / `getBuildingSnapshot(id)`: detached display data.
- `advance(ms)`, `setPaused(bool)`, `skipNight(baseId, position)`, `isDead()`.
- `serialize()` / `Simulation.validateState()`: validated version-2 JSON.

World buildings retain stable IDs; layout and connections remain world data.
Simulation owns all stock contents. The inventory UI holds the canonical player's
items by reference; it does not persist a second competing inventory.

The existing localStorage key `mars-outpost.save.v1` is retained. World/schema
versions become 2. `src/logistics-save.js` migrates v1 without changing the original
object: assigns IDs, fixes old internal base/storage name inversion, preserves
clock, world, enabled flags, resource totals and crop progress. Player capacity
is filled first, then buildings. Excess receives a visible recovery module with
fixed capacity exactly sufficient for the excess. It can connect to power/oxygen
networks and supports normal item transfers. Migration creates no free connections.

Before saving the upgraded world, the loader keeps the original JSON under
`mars-outpost.save.v1.backup-v1`. Invalid data uses the existing recovery flow and
is not silently replaced. A dismissible equipment message explains the upgrade.
Exhausted saves stay exhausted. No mid-transfer operation is persisted.

## Verification

`node --test tests/simulation.test.cjs tests/food.test.cjs tests/equipment.test.cjs`
checks topology, local production, priorities, caps, transfers, recharge, pause,
sleep, restore and conservative migration. Browser verification covers placement,
cables/pipes, recharge, food transfers, pause/inventory, migration backup/recovery,
sleep fade and English/French/Spanish switching.

Volcano visuals are enlarged to 6x6 tiles above their existing 2x2 footprint;
old saved positions, interactions and foot colliders are retained. A full 60-UO
suit now provides 240 active seconds (four minutes) at 0.25 UO/step.

The persistent lander uses assets/buildings/lander.png on a 2x2 footprint, with foot
collision, manual item transfers, suit recharge and cable/pipe ports. It cannot
be constructed and does not offer sleep. Existing missions receive a craft near the original landing area if missing.
A saved `starterPackVersion: 1` grants the arrival supplement once: 60 regolith,
10 sulfur, 12 portions, 80 UE, 120 UO and 24 UW, limited by available capacity.
Existing contents are preserved and reloads never grant another supplement.

Autonomous excavators are described in docs/excavators.md. Storage charging
is included in network consumption/demand after life-support and crop allocation.

## Water extraction and storage

`src/ice.js` generates two finite ice deposits per screen (12 total), using three variants and three size rows from the active pixel-art atlas. Positions, variants and remaining integer ice units
are saved; older worlds generate them once. Each initially contains 200 × size² UW.
Water units and extraction ratios are gameplay abstractions, not physical claims.

Build a pump orthogonally adjacent to ice and connect electricity. It consumes
up to 1 UE/s to extract 1 UW/s before oxygen/crop allocation and robot
charging. Output is limited by power, remaining ice and connected water capacity;
full tanks and exhausted deposits use no energy. Blue `waterPipe` topology is
independent of red oxygen pipes and yellow cables, including direct adjacency.

Water capacities (UW): pump 20, water tank 200, base 100, lander 100, storage 200,
player flask 20. New containers start empty. E opens a compatible local building
and fills the flask at 2 UW/s from that connected water network, while in range.
The HUD displays the personal flask; equipment displays local and network stocks.
Pause freezes extraction/refilling; saves preserve all containers and depleted ice.
Thirst consumes 0.05 UW per active second from the personal flask, including sleep.
A full flask lasts 400 seconds. At empty, a 120-second dehydration grace period
starts before mission failure; replenishing water clears it. Pausing freezes both.
New astronauts have a full flask; existing saves retain their water and start with
the full grace period. Dehydration progress is saved. Immortality prevents death.
These are accelerated gameplay values, not human physiological measurements.
Crops do not consume water in the current model; electrolysis does.

Targeted checks: `node --test tests/water.test.cjs tests/equipment.test.cjs
 tests/food.test.cjs tests/tutorial.test.cjs`.

The material backpack holds 50 items (food retains its separate six-portion pocket).
Older saves with 51–80 carried materials move excess into storage or the lander,
or a recovery container if necessary. The original save is backed up before loading.

## Oxygen from water electrolysis

Oxygen generators now accept blue water connections and have a 20-UW local input
buffer. They consume connected water and power only for actual oxygen output;
empty water reserves stop production, partial supplies limit it, and full oxygen
storage consumes neither input. Shared generators cannot debit the same water
more than once. Existing reserves default to zero water without resetting saves.
The flask is not used as a machine supply. Pump output becomes available to the
generator during the same fixed step.

`generatorWaterPerOxygenMilli` configures the game ratio (default 1000: 1 UW/UO).
These fictional units are not kilograms or litres and the ratio is not a physical
mass yield. Electrolysis is 2 H₂O → 2 H₂ + O₂; hydrogen handling and purification
are omitted. NASA's ISS life-support reference explains the real process:
https://www.nasa.gov/reference/environmental-control-and-life-support-systems-eclss/
MOXIE used a different process, extracting oxygen from atmospheric CO₂:
https://www.nasa.gov/space-technology-mission-directorate/tdm/mars-oxygen-in-situ-resource-utilization-experiment-moxie/

The existing network chapter/checklist now requires a connected water supply
before starting the oxygen exercise. Focused checks:
`node --test tests/electrolysis.test.cjs`.

Water pumps now run before oxygen/food consumers in the fixed step, reserving
upstream extraction power and feeding electrolysis in that same step. Oxygen/food
priority still governs those downstream consumers. A pump produces at most 1 UW/s,
while a generator can consume 2 UW/s: a single pump limits sustained oxygen output
to 1 UO/s without stored water. A zero connected water quantity can be normal when
machines immediately consume all extracted water. Pump status distinguishes off,
no adjacent ice, exhausted ice, full reserves, no power, ready, paused and working.
The displayed source prefers an active adjacent deposit over an exhausted neighbour.

## Safe persistence in 1.3

Validation and storage failures return false without replacing the existing save.
If a required migration backup cannot be written, valid data remains playable,
but saving is blocked with a translated warning to protect the original. Fix
browser storage and reload to retry the backup. V1 clock migration schedules
future hazards relative to the restored clock, respecting the protected sols.

## Maintenance and industrial logistics

See [industry](industry.md) for the current sulfur-per-crop requirement, greenhouse
material/waste buffer (40 items), structural wear, panel dust and manual oxygen
cleaning, local volcanic drilling, Transport rover routes and contamination.
These supersede the earlier greenhouse and excavator balance descriptions above.

## Explicit inter-screen connections

A normal cable/pipe placement now adds exactly one tile. At the visible edge,
choose the neighbouring-screen link in the placement controls to build a continuous
physical run to the first fully visible tile of the adjacent screen. This includes
both camera-cropped margins, charges all new segments, avoids active deposits and
rebuilds actual topology. Preview outlines indicate the path. No link is inferred
merely from proximity to a screen edge. Previously saved segments are retained;
existing paid construction is not silently removed.
