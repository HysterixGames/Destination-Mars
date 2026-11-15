# Demolition

Open + → Demolition and choose power cable, oxygen pipe, water pipe, building or
excavator. Move the red tile cursor using WASD/arrows; Enter confirms and Esc
cancels. Selecting the network explicitly avoids deleting overlapping services.
Compatible buildings touching directly remain connected without cable tiles.

`Simulation.demolitionQuote` checks range, reserves, ownership dependencies and
backpack capacity; `demolish` repeats validation and atomically updates canonical
arrays, reserves and the physical network. Refunds use `salvageFraction` (2/3),
rounded down per material; range uses `demolitionRange` (3 tiles). Connections
return nothing. Buildings and robots return construction regolith/sulfur only.
Stored electricity, oxygen, water and robot battery are discarded, as explicitly
announced before Enter. No refund can be collected twice.

Empty item inventories/cargo first. A storage with assigned robots cannot be
removed until those robots are dismantled; recall them to unload first. The lander,
volcanoes and recovery structures are protected. Refunds must fit the backpack;
no overflow is silently dropped. Removing a building also removes its collider,
entity reserves and visual; removing a robot destroys its sprite. Stable ID
counters are never reused and existing saves require no migration.

The grouped networks tutorial explains demolition without requiring it as an
objective. Text and accessibility labels are maintained in EN/FR/ES.

Focused verification: `node --test tests/demolition.test.cjs`.
