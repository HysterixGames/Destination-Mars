# Procedural crater terrain

The active terrain uses `assets/terrain/mars-tileset.png`. `src/terrain.js` creates a shared-color
atlas of ground and multi-tile craters, then generates a random layout once per save.
Each screen receives 4–6 crater formations where space permits. The tile grid and
seed are persisted as `landscape.version = 4`; reloads reuse the exact same terrain.
New games generate a different layout. Older saves receive this terrain once while
preserving buildings, resource reserves and the astronaut position.

The source ground now contains pixel dust in four colors: #AB370F, #9C300C,
#8F2B0A and #A3340D. The built-in imagegen tool generated the dust; nearest-neighbor
sampling and palette reduction keep it crisp. Original non-background crater pixels
are preserved exactly. Runtime separates crater art from these ground colors before
scaling, so dust stays the same pixel size and no rectangular patches are overlaid.
Terrain is traversable; building collisions remain independent.
Runtime images are categorized under assets/; unused studies and exports remain available in Git tags up to v1.2.1.

## Dust generation prompt

Use case: stylized-concept. Asset type: seamless LOW RESOLUTION PIXEL ART Mars dust ground texture for a 32px tile game. Make a 256x192 logical-pixel texture, enlarged with nearest-neighbor if necessary. The reference defines the red ground palette only. This must look clearly pixelated and visibly textured, NOT photographic. Flat rusty red base #AB370F, with clearly visible dark red and brown-red pixel grains in #9C300C, #8F2B0A, and #A3340D. About 25–30 percent coverage of irregular small square pixel grains and little 2–4 pixel clusters, distributed evenly with natural local clustering. Fine material dust rather than pebbles: no circles, no round dots, no rocks, no cracks, no craters, no objects. CRISP HARD SQUARE PIXEL EDGES, limited 4-color palette, no anti-aliasing, no gradients, no smooth patches, no glow, no lighting, no blur, no empty margins, no text. One opaque rectangular seamless ground swatch, edge to edge. Make the contrast clearly visible at game scale while remaining in the reference's red-orange palette.
