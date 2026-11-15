# Local deposits and manual collection

`src/collection.js` handles manual collection/rendering/validation;
`src/excavators.js` owns fixed-step regolith respawn. Balance is centralized in
`COLLECTION_CONFIG` and `SIMULATION_CONFIG`. There is no renderer-driven respawn.

Each screen initially receives up to two regolith deposits and two ice deposits.
Saved square sizes are 1–3 tiles. Regolith holds 10 × size² materials (10/40/90);
ice holds 200 × size² fictional water units (200/800/1800). Legacy sizes upgrade
once where space permits, retaining depleted status and remaining ice fraction.

E collects the nearest regolith deposit over 6 × size seconds per batch, yielding
up to 10 × size materials, limited by remaining stock and free backpack space.
The material backpack holds 50. Movement/Escape cancels; pause/inventory/hidden
tabs suspend work. Progress is not saved. Player and robots subtract from the same
stock, so harvesting cannot duplicate yields. Sulfur is collected at volcanoes,
which produce five units every 30 active seconds, capped by their local capacity.

Every 30 simulation steps one depleted regolith slot may respawn in its original
zone, up to 12 active deposits globally. Missed full-map intervals are discarded.
Sleeping advances this clock; pause and offline time do not. Ice does not respawn.
These renewable regolith and sulfur supplies are gameplay abstractions.

Shared geometry checks reserve full active deposit footprints, enlarged building
ground solids and cable/pipe cells. Inactive deposit records occupy no space and
may overlap later active deposits without invalidating a save. Active overlaps and
inconsistent remaining/depleted fields are rejected. Resize relocation preserves
remaining stock and invalidates excavator obstacle/path caches.

Active deposits have ground collision bodies; depletion removes collision and
regrowth restores it. Construction avoids their occupied area. Tutorial markers
outline the complete saved deposit size rather than a single cell.
