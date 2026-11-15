# Construction spritesheet

`assets/buildings/buildings-sheet.png`: 384 x 128 RGBA, three 128 x 128 frames in one row.
Runtime frames: 0 = storage (closed hangar), 1 = greenhouse, 2 = round base.
All footprints are 2 x 2 map cells; collision boxes cover the lower building walls.
Feet baselines are aligned near y = 120 within each frame. Preserve transparency
and nearest-neighbor sampling. The shared sheet is loaded once in `src/game.js`.

Created with the built-in imagegen tool using the supplied `base.png` as reference,
removing its brown background and repeated lettering, then normalizing the output
to the runtime grid. The old source and old base texture were moved outside the
project; only the spritesheet referenced by runtime code is retained here.

Current capacities, local inventories and greenhouse production are documented in docs/simulation.md.
Labels and descriptions exist in English, French and Spanish. The historical generation
prompt below predates the runtime base/storage naming correction.

## Generation prompt

Use case: precise-object-edit. Asset type: production-ready pixel-art construction spritesheet for Mars Outpost. Input: base.png is the edit target and visual design reference. Remove ALL repeated MARU lettering/watermarks and the brown background, then reorganize/redraw into exactly THREE buildings, in THREE equal square cells in ONE horizontal row, canvas aspect ratio 3:1. Cell 1 LEFT: main Mars BASE, the beige arched hangar with its garage door CLOSED, roof ribs and small front panel, matching the reference design. Cell 2 MIDDLE: GREENHOUSE, the rectangular beige utility wing attached to blue glass growing rooms with visible green plants, matching the top-right reference. Cell 3 RIGHT: STORAGE, the beige round modular silo with a sealed central door and roof hatch, matching the lower-middle reference. All sprites have the SAME front-facing top-down RPG 3/4 perspective as the reference (see roof and front wall; not isometric). Preserve chunky crisp pixel art, muted beige-gray metal, dark outlines, blue greenhouse glass, consistent upper-left lighting, simple readable details. Each building centered horizontally within its cell, maximum width about 112 of 128 logical pixels, height at most110pixels, all feet baselines aligned 120/128 down the cell. Transparent padding on all four sides; no sprite crosses its cell boundary. True transparent background. No ground, no floor tiles, no opaque rectangle, no shadows extending beyond the buildings, no text, no labels, no letters, no logos, no watermark, no grid lines, no extra objects. The result must be a clean regular 3-column by 1-row game spritesheet, not a presentation board.


Storage, greenhouse and base artwork now renders at 2× its previous width and
height, anchored at the existing foundation's bottom center. Placement ghosts use
the same visual scale. Foundation size, interaction points, network topology and
saved coordinates remain 2×2 for compatibility with existing crowded outposts.
The visible overlay retains the correct atlas frame, follows enabled/disabled
opacity and is destroyed together with its collider on demolition.

## Ground collisions after visual enlargement

`BUILDING_GROUND` and `buildingGroundBounds` in `src/networks.js` are now the
single source for ground solids. Profiles account for artwork enlargement,
bottom-center anchoring and transparent margins; they intentionally exclude roofs.
Player StaticBody offsets, placement checks, interaction reach and excavator
navigation use the same geometry. Docking protection follows the actual storage
perimeter. Foundations and saved network coordinates remain unchanged. Existing
player overlap is handled by the existing safe-position restore; blocked old robot
positions move to a free home perimeter cell without altering cargo or batteries.
Existing structures are not relocated even if a legacy layout is now crowded.
Browser checks verified actual StaticBody coordinates, blocked wall interiors and
free space above walls for all three enlarged buildings and five small machines.
