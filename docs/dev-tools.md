# Developer panel

Konami (Up Up Down Down Left Right Left Right B A) unlocks and opens the panel.
Use F2 or the DEV badge afterward. First unlocking also enables immortality;
subsequent openings preserve the checkbox choice. The badge explicitly shows
IMMORTAL or MORTAL. Input fields ignore Konami capture. Escape/F2
close the panel; ordinary pause handlers do not interfere. The panel also opens
over the death screen. Restoring personal reserves or explicitly enabling
immortality allows resuming a failed mission.

`src/dev-tools.js` implements explicit operations on canonical state, independently
of Phaser. `src/dev-mode.js` supplies the translated dialog and session preferences.

Available controls:

- Explicit immortality checkbox, simulation freeze and 0.25/1/2/5/10 speed.
- Sol/hour/minute editing and 1/10/60/one-sol manual simulation advances.
- Player, building or robot selection, resource/health edits, fill/empty selected,
  fill all containers and repair all equipment without cost.
- Meteor showers, solar storms and selected-volcano eruptions, with or without
  warning; stop current hazard.
- Recall/restart robots, create a free robot at a selected storage, fold/deploy
  panels, restore regolith and ice, teleport to any screen.

Resource edits enforce real container capacities and integer milli-unit reserves.
Regolith is allocated before sulfur when entered totals exceed material capacity.
Player food retains its separate pocket. Creating a robot respects fleet limits,
valid home storage and free docking cells; it preserves original inventory.
Destroyed robots obey ordinary wreck semantics: no movement, energy or cargo.
Restoring health does not recreate lost yields.

Changing the clock shifts hazard deadlines and robot retry times to retain their
remaining delays, resets collection respawn baseline and invalidates paths/power
telemetry. It does not simulate resource changes. Manual advance does simulate
all ordinary production, consumption, damage and robotic work, stopping normally
at death unless immortality is explicitly enabled. Time is quantized to fixed
simulation steps; sol 1 before the initial 06:00 is unavailable.

The dialog preserves the preexisting pause/death context and resets the real-time
baseline before returning to gameplay. Session preferences survive new missions
in the same page but are never serialized. Explicit world edits are autosaved;
there is no undo or separate debug inventory. Teleportation restores a collision-
free player position. All UI text is maintained in EN/FR/ES.

Checks: `node --test tests/dev-tools.test.cjs`. Browser checks exercise Konami,
checkboxes, paused commands, time edits, forced hazards, language refresh, Esc/F2.
The existing gameplay tutorial remains unchanged: these are optional test tools,
not player objectives.

Show collision boxes draws the actual enabled Arcade body rectangles: green for
the astronaut, red for buildings. It uses world-space graphics so camera zoom and
screen transitions apply naturally, including enlarged building art with smaller
foundations. Toggling works while the developer dialog pauses the scene. This is
visual only, has no effect on physics and is not saved in missions.

Deposit restoration preserves active footprints. A depleted record whose old
location is now occupied by another deposit, a building or a connection is skipped
rather than creating an overlapping, invalid save.
