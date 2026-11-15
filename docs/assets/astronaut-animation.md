# Astronaut animation assets

`assets/characters/astronaut-walk-sheet.png` is the runtime sheet combining the original cardinal
poses and generated diagonal poses. Unused intermediate images were removed.

All frames are 190 × 255 pixels, with two walking frames per row.
Rows: down, left, right, up, down-left, down-right, up-left, up-right.
Generated frames were normalized with nearest-neighbor resizing and aligned
at the feet to match the original frame size. Transparency is retained.

Generated using the built-in imagegen tool with the original sheet as reference.
Prompt:

> Use case: identity-preserve. Asset type: pixel-art walking spritesheet for a Phaser game. Reference image: existing astronaut spritesheet, 2 columns and 4 rows. Generate ONLY the missing DIAGONAL directions of this exact same astronaut as a new transparent spritesheet. Exactly 2 columns x 4 equal rows, eight full-body sprites, aligned and centered in their equal cells. Target canvas aspect ratio 380:1020, cell aspect 190:255. Row 1: facing down-left (southwest, front three-quarter view); Row 2: down-right (southeast, front three-quarter view); Row 3: up-left (northwest, back three-quarter view, backpack visible); Row 4: up-right (northeast, back three-quarter view, backpack visible). Left and right columns are two distinct alternating walking poses, opposite feet forward and opposing arm swings. Keep head/body dimensions, stance height and foot baseline identical across all eight sprites and closely matching reference. Same chunky crisp low resolution pixel art, white and gray astronaut suit, dark navy blue visor, orange trim, dark boots, matching outline and palette. These must be true three-quarter body rotations, NOT flat cardinal side views and NOT tilted sprites. No text, no labels, no grid lines, no floor shadows, no extra props, no background. Transparent background. Leave modest transparent clearance inside each cell, all sprites entirely within their cells.
