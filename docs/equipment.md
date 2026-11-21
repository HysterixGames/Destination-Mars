# Equipment and local logistics

E within 1.5 tiles of a building's ground walls opens its controls. The closest
target wins against resource deposits; equipment wins ties. Movement, Escape,
closing controls or losing range cancels a refill. Production and survival continue
while operating controls. Tab and Escape menus pause the simulation.

Gauges show local reserves and physically connected networks. Items move manually;
there is no global inventory. Yellow power cables, red oxygen pipes and blue water
pipes have independent topology. Compatible buildings sharing a foundation edge
connect automatically, without a separate cable command or construction cost.
Code-drawn sockets follow adjacent network cells; no connector atlas is loaded.

Solar panels, oxygen generators, pumps and greenhouses can be disabled without
losing their stocks. Solar output scales with health and stops at night or when
folded/destroyed. Oxygen/food priority is applied within each electrical network.
Power telemetry shows effective generation, consumption, requested demand and net
balance; curtailed solar output is excluded. Topology changes clear cached rates.

Bases, the lander and oxygen generators offer suit refilling from connected gas
reserves at up to 4 UO/s; breathing still consumes 0.25 UO/s. Drinking water is
available only at bases, the lander and storage, at up to 2 UW/s. Machine buffers
are not drinking taps. Empty/full reserves, pause or movement stop transfers.

At night a base offers a forecast and sleep until dawn. Connected cabin oxygen
and power supply life support; suit oxygen is preserved, including the interrupted
wake-up step. Food and flask water are still consumed. Resource shortages wake the
player early. A modal report shows actual overnight damage; an unfinished night
cannot be declared a false alarm. The black fade covers the time skip.

Storage manufactures and programs autonomous excavators; it must connect to real
power to recharge them. See [excavators](excavators.md), [simulation](simulation.md)
and [hazards](hazards.md). All controls and reports support EN/FR/ES.

Hold the pointer over a resource for about 650 ms, focus its label with the keyboard,
or long-press it on touch devices to show a short glossary entry. It separates
game rules from real NASA science and includes a source link. This works on HUD
cards, inventory items, construction prices and equipment resource labels, including
inside modal dialogs. Language changes refresh an open entry immediately.
