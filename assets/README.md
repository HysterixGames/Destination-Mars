# Runtime asset catalog

Names use lowercase English kebab-case. Runtime URLs resolve from `index.html`;
CSS URLs resolve from `styles/game.css`. Texture keys and saved type IDs remain
stable independently of filenames. `favicon.ico` stays at the repository root.

| Directory | Active assets |
| --- | --- |
| buildings | battery, buildings-sheet, lander, oxygen-generator, oxygen-tank, solar-panel, water-pump |
| characters | astronaut-walk-sheet |
| effects | hazard-vfx-sheet, thruster-flame |
| maps | mars-map.json (map/tileset metadata) |
| terrain | ice-deposits-sheet, mars-tileset, meteorite-01/02/03, regolith-deposit, volcano-v2 |
| ui | build-button, favicon, game-logo, hysterix-games, hysterix-games-transparent, title-background |
| vehicles | excavator-sheet |

Procedural water tank, recovery module, network textures, terminals and idle
astronaut frames are generated in code. There is no separate network-port atlas.
All listed assets are used by runtime code or HTML/CSS.

## Frame conventions

- `buildings-sheet.png`: three 128×128 frames: storage, greenhouse, round base.
  Foundations remain 2×2; artwork renders at double scale with shared ground
  profiles from `src/networks.js`. See [building geometry](../docs/assets/buildings-sheet.md).
- `astronaut-walk-sheet.png`: 2 columns × 8 directions, 190×255 cells. Idle poses
  derive from the same sheet. See [character animation](../docs/assets/astronaut-animation.md).
- `excavator-sheet.png`: 4×4 cells of 32×32, rows South/West/East/North and columns
  idle/drive A/drive B/collecting, shared ground anchor.
- `ice-deposits-sheet.png`: variants across 3 columns, sizes across 3 rows; frames
  are trimmed around artwork at load, preserving aspect ratio and pixel sampling.
- `hazard-vfx-sheet.png`: 4 columns × 2 rows; solar gusts above, eruption below.
- `mars-tileset.png`: source ground/craters for the saved procedural landscape.

## Historical rename map

| Original import | Runtime path |
| --- | --- |
| O2-tank.png | buildings/oxygen-tank.png |
| atterisseur.png | buildings/lander.png |
| o2gen.png | buildings/oxygen-generator.png |
| solar_panel.png | buildings/solar-panel.png |
| construction-buildings.png | buildings/buildings-sheet.png |
| spritesheet-8directions.png | characters/astronaut-walk-sheet.png |
| chipico_tileset_4.png | terrain/mars-tileset.png |
| btn-plus.png | ui/build-button.png |
| mars-logo.png | ui/game-logo.png |
| landing-flame.png | effects/thruster-flame.png |
| mars-map.json | maps/mars-map.json |

Version 1.3 removes unused source studies, retired GIFs/maps, replaced ice/volcano
sprites and old QA images, as requested. They remain accessible in Git tags up to
v1.2.1. New QA captures are attached separately to the v1.3 GitHub release.

`buildings/sulfur-drill.png` is the current simple, transparent ImageGen sprite
for a 2×2-tile drilling station. Prompt: squat beige platform, short A-frame,
one thick auger and a small yellow sulfur bin; coarse 48×48-style pixel clusters,
limited palette, top-down RPG view, no cables, tall tower, background or text.
Generated with the built-in tool; the earlier generated study remains in Codex's
image output folder. Placement, power topology and shared ground collision use
the same 2×2 foundation.

`buildings/waste-depot.png` replaces the code-drawn disposal marker. Generated
with the built-in ImageGen tool: one squat beige-grey open metal waste skip,
reinforced rim and low containment tray, olive waste bundles, tiny yellow corner
stripe; coarse 32×32-style pixel art, RPG three-quarter view, limited palette,
transparent background, no ground/text/radiation symbol. Runtime keeps texture
key `waste-site`, saved type `wasteSite` and its existing 1×1 footprint.
