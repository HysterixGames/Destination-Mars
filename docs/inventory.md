# Player and building inventories

Tab opens the player's inventory and pauses the world. Escape/Tab closes it.
Materials share an 80-unit bag; food has a separate six-portion pocket. Counts
are integer plain JSON. The inventory controller references simulation-owned items;
it does not own or save a separate copy. Unknown valid item IDs remain supported.

E near a building opens its local stocks without pausing time. Transfer buttons
move 1, up to 10, or the maximum fitting quantity between that building and the
player. Labels show the actual amount. Both source and destination update before
one save; empty/remote/full transactions cannot create or destroy resources.
Construction uses only carried regolith. Harvesting requires room for its entire
10-unit yield before starting and checks again before rewarding.

Electrical energy and gaseous oxygen are fixed-container reserves, not item stacks.
They flow through cables/pipes. The suit refills only through an explicit nearby
base interaction. Food never travels automatically from a remote store.

Capacities live in `LOGISTICS` in networks.js. Simulation owns transfer validation;
Phaser and DOM code only present commands and update the display. Migration puts
excess old items in a visible recovery module instead of discarding them.
