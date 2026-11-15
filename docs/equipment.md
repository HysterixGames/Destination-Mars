# Equipment and local logistics

E within 1.5 tiles of a building opens its controls. The closest target wins
against collection nodes; equipment wins exact ties. E/Escape closes controls.
Movement stops while operating controls; production, breathing and food continue.
Tab closes controls then pauses for inventory. Construction closes controls too.

The panel displays the selected building's own reserves, connected power/gas
networks, current effective machine power/output and crop progression. A nearby
hint shows network power availability. These totals describe only physical
connections; there is no global reserve. Solar, oxygen generators and greenhouses
can be disabled, preserving their contents, connections and growth. Off sprites
are dimmed. Battery/tank/storage capacities remain passive.

Oxygen/food priority is saved and applied separately to each electrical network.
Food and materials move manually via transfer buttons. The player's material bag
and food pocket have independent capacities. All commands save atomically.

At a base, Refilling transfers up to 4 UO per active second while the astronaut
continues consuming 0.25 UO. Move, Escape, close, pause or full/empty reserves cancels.
At night Sleep uses connected base oxygen and electrical energy until dawn, or
wakes early if either is insufficient. The existing fade covers the skip. Food is
still consumed from carried portions; starvation can end the mission during sleep.

The HUD shows personal oxygen, carried food and materials. The building panel
stays below the full-width HUD. Inventory and pause freeze simulation normally.
English, French and Spanish strings remain centralized in i18n.js.

Connected buildings display generated pixel-art mounting sockets from
`assets/effects/network-ports-sheet.png` (four electrical directions, four oxygen directions).
Rendering follows actual adjacent compatible network cells, including touching
buildings. Short elbows reach mounting bounds on the visible machinery rather
than stopping at transparent tile borders. These overlays are visual only;
stocks, topology, construction costs and saved layouts are unchanged.

E controls offer “Cable touching buildings” when a compatible neighbour shares
an edge and has unwired contact tiles. It lays real cable on both foundation
edges, charges the displayed per-tile regolith cost once and refreshes sockets.
No empty gap between buildings is required. Suit oxygen remains unchanged during
sleep, including the interrupted wake-up step; normal breathing resumes afterward.

Power status reports the connected network’s effective generation, actual
consumption, requested demand and net balance in UE/s. Surplus means batteries
are charging; negative balance means batteries are discharging; unmet demand
means consumers lack power. Curtailed solar output is excluded from effective
generation. The panel and nearby-network HUD use the same telemetry. Before
the first step or after topology changes, a non-mutating projection is shown.

Storage includes an autonomous excavator station: manufacture, program
regolith/sulfur, stop/start and recall. A power connection is required to recharge.
See docs/excavators.md for costs, battery rules and saved-state behavior.

Cable/pipe rendering uses whole-network outline, core and highlight passes.
Adjacent tiles no longer paint dark caps over one another; straight runs,
corners and branches are continuous. Gold cable and blue-grey oxygen pipe keep
separate offsets and matching socket stems. This is a visual-only change.
