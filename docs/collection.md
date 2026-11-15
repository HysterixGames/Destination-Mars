# Regolith collection — roadmap step 1

`src/collection.js` owns deposit generation, rendering, interaction and save validation.
`COLLECTION_CONFIG` centralizes two deposits per zone, six seconds per harvest,
ten regolith per deposit and a 1.5-tile interaction radius.
Harvesting requires room for all ten units in the player's 80-unit material bag.
It never deposits remotely into a building. Regeneration avoids cable/pipe cells
as well as building footprints.

New and existing games without `collection` receive deposits once, preserving
their existing state. Marked deposits are placed in visible free cells, away from
buildings, screen borders, the initial astronaut position and each other. A completely
built-up old zone may receive fewer than two if no free cells remain. Deposits do
not block movement. Construction is rejected on an unharvested deposit.

E starts harvesting the nearest available deposit in the current zone. Holding E
is not required. Movement or Escape cancels without yield. Construction also
cancels; inventory/pause and a hidden tab suspend progress. Oxygen continues to
decrease during active harvesting. Switching zones or dying cancels collection.
Progress is not saved: reload during a harvest restarts it without consuming the node.

Completed collection marks the node depleted before `inventory.add('regolith', 10)`
saves both changes together. If the inventory cannot accept the reward, depletion
is rolled back. Depleted node slots are reused by periodic respawning. A display resize
may relocate remaining offscreen nodes to accessible cells without replenishing them.

The `collection` save block has version 1 and a node list containing zone indices,
tile coordinates and depletion flags. Invalid saved data uses the existing recovery
flow instead of regenerating resources. Collection text exists in all three languages.

`respawnSteps: 30` restores one depleted deposit per 30 active simulation steps,
up to `maxActiveDeposits: 12` globally (120 collectible regolith at yield 10).
Each return chooses a new free position in its original zone, avoiding buildings,
the player and active deposits. If no position fits, that return is skipped.
The optional saved `lastRespawnTick` defaults to the current tick for older saves.
Pause, hidden tabs and offline time do not advance it; sleeping does. Full-map
intervals are discarded, so harvesting never releases accumulated instant respawns.
This renewable supply is a gameplay abstraction, not regolith physically growing.

Stage 2 now gives each game 40 starting regolith once and charges construction
costs through the inventory. Collection remains ten regolith per deposit.
No new image assets or external dependencies were introduced.
