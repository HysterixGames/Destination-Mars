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

Electricity displays begin with connected grid charge (quantity, capacity,
percentage and a battery icon/bar), followed by generation, consumption and net
balance. Local batteries use the same icon and show their individual charge.
While draining, estimated autonomy is stored energy divided by the current net
load; the UI explicitly labels this an estimate at the current draw. It is not
a prediction across daylight changes, future loads or production interruptions.

Default visual priority is gauge first, then icon/label, then smaller numeric
values. Use genuine capacities or measurable progress; do not invent a maximum
for generation rates. This applies to the HUD, stock cards, grid charge, backpack
load, crop growth and robot cargo/battery. Input fields in developer controls
remain numeric editing tools. Preserve labels and accessible progress names.

Suit oxygen at 20 active seconds remaining triggers a prominent, pointer-transparent
red overlay with remaining autonomy and refill instructions. It pulses slowly;
reduced-motion users get a static warning. Pausing or replenishing oxygen hides it.
Zero oxygen hides the overlay so it does not compete with mission failure.
`oxygen-emergency` window events carry `{active, seconds}` on state transitions
only, as a future audio integration hook; no sound is currently played. The
threshold is `SIMULATION_CONFIG.oxygenEmergencySeconds`. The countdown is not a
repeated live-region announcement; the heading provides the accessible alert.
