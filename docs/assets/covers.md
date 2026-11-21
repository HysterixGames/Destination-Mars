# Promotional covers

Generated with the built-in ImageGen tool, using the existing astronaut animation
sheet, shared building sheet and title background as design references. They are
promotional files at the project root, not runtime assets in either game build.
No game code or saved state is changed.

| Output | Dimensions |
| --- | --- |
| cover-landscape-1920x1080.png | 1920×1080, 16:9 |
| cover-portrait-800x1200.png | 800×1200, 2:3 |
| cover-square-800x800.png | 800×800, 1:1 |

## Prompt set

Shared brief: one finished Destination Mars promotional cover. References are
style/design references only, not sprite sheets to reproduce. Recognizable white
chibi astronaut with navy-blue visor, orange neck ring/boot accents and backpack;
beige round habitat, ribbed hangar and blue-glass greenhouse from the actual game.
Strict coarse pixel art with broad hard-edged square clusters; warm rust-orange
and beige contrasted with navy and teal. Friendly exploration for ages 7–12.
Include blue solar panels, green plants, a small utility rover, red rocks and a
low distant volcano, with warm pixelated rim lighting. Full-bleed opaque artwork.
No text, title, UI, platform logos, watermark, NASA insignia, photorealism or smooth
painting. Keep subjects inside an 8% safety margin.

- Landscape: astronaut in left foreground stepping toward camera; habitat and
  greenhouse grouped on the right; a broad valley connects them, with distant
  ridges and a thin navy sky. Strong triangular composition readable as a thumbnail.
- Portrait: prominent astronaut lower-middle, full boots visible on a winding path;
  rover beside it, colony and solar panels stacked into upper-middle stepped
  terrain. Low volcano and small band of sky at the top; upward visual progression.
- Square: large astronaut on the left beside a rover, round habitat and greenhouse
  filling the right middle ground; red terrain and low volcano frame the colony.
  Compact, balanced composition with a small horizon and readable silhouettes.

Final PNG exports use nearest-neighbor sizing to the requested dimensions, keeping
pixel edges sharp. The generated originals remain in Codex's generated-images
folder; source artwork in the project is unchanged.

## Branding revision

The current root exports include the English game title and both project logos.
Each cover was edited separately using built-in ImageGen with that format's own
cover as the edit target, plus `assets/ui/game-logo.png` and
`assets/ui/hysterix-games-transparent.png` as the supplied emblem references.

Edit prompt: preserve the existing artwork and composition; add only branding.
Spell DESTINATION MARS exactly, using bold chunky pixel lettering, warm ivory
DESTINATION and amber/orange MARS with a dark navy pixel outline and hard shadow.
Use the supplied Mars/habitat emblem and Hysterix Games rocket/astronaut mark,
keeping their designs, proportions and lettering. No subtitle or additional logos.
Keep the astronaut, buildings, panels and rover unobscured. Place title in the upper
sky, the game badge next to it, and a small studio mark at bottom-right over terrain.
Respect 4% edge padding. Keep original aspect ratios and final export dimensions.

The landscape places the title centrally in the upper sky and game badge upper-left;
portrait and square use a compact two-line title with the game badge alongside.
