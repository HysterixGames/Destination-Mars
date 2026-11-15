# Resource interfaces

`src/resource-ui.js` provides shared crisp-edged resource icons, construction
cost badges and reusable resource cards. Electricity, oxygen, water, regolith,
sulfur, food and the material bag have distinct pixel silhouettes and colors.
Keep a translated resource label alongside each icon; icons are decorative for
assistive technology. Numbers use `I18n.number` and meters have accessible names.

Equipment shows primary actions first, followed by reserves with capacity bars.
Each resource card distinguishes this building's stock from its connected network.
Generators without their own storage display connected reserves explicitly.
Power detail and longer explanations are expandable. Transfers group Take and
Store separately, with short quantity buttons and full translated accessible
labels/tooltips. Resource ticks reuse cards instead of replacing focused controls.

The inventory, construction costs and excavator panel use the same icon vocabulary.
Visible reserves no longer require players to decode UE, UO or UW abbreviations;
the underlying integer game units, capacities and simulation are unchanged.

When adding a resource, extend `ResourceUI.paths`, its translated name and all
three language catalogs. Do not put translation bindings on containers holding
interactive children; update their individual labels on language changes.

## Astronaut idle motion

`src/player-idle.js` renders a four-frame breathing loop for each of the eight
existing directions, using the first walk frame as its standing pose. It creates
one runtime atlas without changing source artwork. The lower legs, frame size and
Arcade body stay fixed; only the upper suit compresses slightly. Idle playback
runs at 3 fps and resets the walking/running time scale on stopping. Walking,
construction, harvesting and screen transitions explicitly select their own pose.

Adjacent compatible buildings render one short coupling per building pair and
service, regardless of shared footprint length. Service terminals are separated
and drawn as compact 8-pixel pixel-art sockets. Existing cable/pipe tiles and
saved network topology are preserved. Equipment no longer offers paid decorative
cables between buildings already joined by the physical network. The grouped
network tutorial explains direct adjacency and all three service colors.
