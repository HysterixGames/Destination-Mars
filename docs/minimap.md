# World minimap

`src/minimap.js` is a read-only view of the existing saved terrain and canonical
building/deposit/fleet state. Coordinates use tiles; pixels are converted only for
the astronaut. It shows the six zones, active zone, player, lander, volcanoes,
buildings, usable ice/regolith and rovers. Red outlines mark equipment below 50%
condition. Depleted nodes disappear; no second inventory/world model is saved.

The lower-left preview opens a modal atlas. Filters toggle buildings, volcanoes,
ice, regolith, rovers and the three physical network types. Click to inspect a
marker or place a temporary waypoint; the location selector provides keyboard
access. Waypoints track selected moving rovers. Lines show direction, not computed
walkable paths. There is no teleportation or movement command. Missing targets
retain their last-known waypoint and show that they disappeared.

The atlas pauses through PauseMenu and resumes only its own pause. It does not
open over other modal menus, landing, sleep or game over. Scene shutdown removes
DOM/listeners and the 5 Hz timer. Static terrain backgrounds are cached per canvas.
Only hide/show is persisted locally (`mars-outpost.minimap-hidden`); no save format
changes. Layer selection and waypoints are session UI state.

On touch layouts the preview sits above directional controls. During training its
header moves below the HUD and the preview is folded, avoiding the guide. Placement
and modal menus hide the preview. EN/FR/ES help describes the map in the first
chapter without new mandatory objectives or changed chapter IDs.
