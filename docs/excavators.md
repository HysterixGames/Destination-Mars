# Autonomous excavators

Build Storage, connect it to power with yellow cable, then press E nearby.
The station manufactures a rover for 20 carried regolith (maximum eight).
Choose Regolith/Sulfur, stop/start it, or request Return and unload.

## Cycle and balance

- New rover: empty 0/60 UE battery; cargo capacity 20 materials.
- Recharge: up to 2 UE per active step from the storage's connected grid, after
  oxygen/crop demand. Storage has no battery; insufficient power delays charging.
- Departure requires a full battery and a reachable source within round-trip
  range. Movement costs 0.2 UE/tile; six collection steps cost 0.5 UE each.
- Orthogonal BFS navigation avoids building ground solids and active deposits over all six screens.
  Robots operate offscreen, do not block each other and do not move the camera.
- Regolith harvesting depletes the real node and adds ten units. Sulfur takes up
  to five units from a volcano's actual inventory. No duplicate player/robot yields.
- Full cargo, insufficient work range or no usable source causes a return.
  Unloading respects the home storage's capacity. Full storage retains cargo;
  partial unloading never discards resources. Then the rover recharges.
- Resource changes recall the current trip. Existing cargo retains its type.
  Stop freezes movement; Return works even when stopped. Docked stopped rovers
  may recharge. Permanently blocked/depleted rovers wait rather than teleport.

## Implementation

`src/excavators.js` is Phaser/DOM-independent fixed-step logic. Balance lives in
`EXCAVATOR_CONFIG`, exposed via `SIMULATION_CONFIG.excavator`.
`src/excavator-view.js` interpolates tile movement and presents station controls.
A single generated 4x4 directional sheet is used for all poses: rows South, West,
East, North; columns idle, driving A, driving B, extended scoop. Driving alternates
columns 1/2 at 8 fps; collecting alternates 0/3 at 4 fps. All frames share the same
32x32 cell and ground anchor. No particle emitter or dust is used. Original frames remain available in Git tags up to v1.2.1.

Optional version-2 save fields `robots` and `nextRobotId` preserve home, program,
position, battery, cargo, target, status, facing and partial harvesting. Legacy
saves without facing default to East. Paths rebuild on
load. Pause, inventory, hidden tabs and training clock stops freeze the fleet;
sleep advances it. Regolith regeneration interleaves each simulated step, so
batched sleep and normal progression match. No offline catch-up is introduced.

Base capacity is now 20 materials / 6 portions; Storage has 600 / 120 and acts as
an electrical charging terminal. Legacy v2 overflow is validated against previous
base limits, then transferred into storage or a recovery module without loss.
The original is backed up as `mars-outpost.save.v1.backup-storage-capacity`.

## Focused verification

`node --test tests/excavator-view.test.cjs tests/excavators.test.cjs`

Checks real charging, simultaneous harvesting, sulfur, full/partial unloading,
blocked paths, pause/reload, batch regeneration and capacity migration. Browser
checks cover manufacturing, program controls, collection frames, power status,
translations and saved robots.

Rendering interpolates the previous/current positions of an executed fixed step,
never a diagonal shortcut towards a future target. Batched sleep snaps to the
latest tile. Docking and departure cannot both move the robot in the same step.

## Current programs

Sulfur collection by harvesters is removed: legacy programs recall and migrate to
Regolith without losing cargo. Choose Regolith or Transport at the station. Sulfur
is automated by a powered volcano drill feeding nearby storage; Transport routes
carry it home and carry greenhouse waste to player-built disposal zones. See
[industry](industry.md) for route, charging, capacity and contamination rules.
