// Ground and crater margins share the same low-contrast dust texture.
function renderMarsLandscape(scene) {
    const tileSize = 32;
    const atlasKey = 'craterAtlas';
    const formations = [
        { x: 1, y: 0, width: 6, height: 3, source: [32, 32, 64, 32] },
        { x: 8, y: 0, width: 3, height: 2, source: [0, 0, 48, 32] },
        { x: 12, y: 0, width: 3, height: 2, source: [192, 0, 48, 32] },
        { x: 1, y: 4, width: 4, height: 2, source: [160, 128, 64, 32] }
    ];
    if (!scene.textures.exists(atlasKey)) {
        const atlas = scene.textures.createCanvas(atlasKey, 512, 256);
        const context = atlas.context;
        context.imageSmoothingEnabled = false;
        const source = scene.textures.get('craterSource').getSourceImage();
        // This cell contains only dust: repeat it for ground instead of a flat fill.
        const ground = document.createElement('canvas');
        ground.width = ground.height = tileSize;
        ground.getContext('2d').drawImage(source, 0, 64, tileSize, tileSize, 0, 0, tileSize, tileSize);
        context.fillStyle = context.createPattern(ground, 'repeat');
        context.fillRect(0, 0, 512, 256);
        // Separate crater art from the four ground shades before enlarging it.
        // This keeps dust pixels the same size everywhere, without rectangular patches.
        const relief = document.createElement('canvas');
        relief.width = source.width;
        relief.height = source.height;
        const reliefContext = relief.getContext('2d');
        reliefContext.drawImage(source, 0, 0);
        const pixels = reliefContext.getImageData(0, 0, relief.width, relief.height);
        const groundColors = new Set([0xab370f, 0x9c300c, 0x8f2b0a, 0xa3340d]);
        for (let i = 0; i < pixels.data.length; i += 4) {
            const rgb = pixels.data[i] * 65536 + pixels.data[i + 1] * 256 + pixels.data[i + 2];
            if (groundColors.has(rgb)) pixels.data[i + 3] = 0;
        }
        reliefContext.putImageData(pixels, 0, 0);
        for (const shape of formations) {
            context.drawImage(relief, ...shape.source, shape.x * tileSize, shape.y * tileSize,
                shape.width * tileSize, shape.height * tileSize);
        }
        atlas.refresh();
    }
    if (scene.state.landscape?.version !== 4) {
        const seed = Math.floor(Math.random() * 4294967296);
        let randomState = seed;
        const random = () => {
            randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
            return randomState / 4294967296;
        };
        const width = scene.state.zoneWidth;
        const height = scene.state.zoneHeight;
        const data = Array.from({ length: height * 2 }, () => Array(width * 3).fill(1));
        const occupied = new Set();
        const reserve = (x, y, w, h) => {
            for (let row = y; row < y + h; row++)
                for (let column = x; column < x + w; column++) occupied.add(column + ',' + row);
        };
        // Preserve existing construction and a small clearing around the astronaut.
        for (const building of scene.state.buildings ?? []) {
            const definition = BUILDING_TYPES[building.type];
            reserve(building.column - 1, building.row - 1, definition.width + 2, definition.height + 2);
        }
        reserve(Math.floor(scene.zone.x * width + scene.state.player.x / scene.state.tileWidth) - 2,
            Math.floor(scene.zone.y * height + scene.state.player.y / scene.state.tileHeight) - 1, 5, 3);
        for (let zy = 0; zy < 2; zy++) {
            for (let zx = 0; zx < 3; zx++) {
                const count = 4 + Math.floor(random() * 3);
                let placed = 0;
                for (let attempt = 0; attempt < 120 && placed < count; attempt++) {
                    const shape = formations[placed === 0 ? 0 : Math.floor(random() * formations.length)];
                    const x = zx * width + 1 + Math.floor(random() * (width - shape.width - 1));
                    const y = zy * height + 1 + Math.floor(random() * (height - shape.height - 1));
                    let clear = true;
                    for (let row = y - 1; row <= y + shape.height; row++)
                        for (let column = x - 1; column <= x + shape.width; column++)
                            if (occupied.has(column + ',' + row)) clear = false;
                    if (!clear) continue;
                    for (let row = 0; row < shape.height; row++)
                        for (let column = 0; column < shape.width; column++)
                            data[y + row][x + column] = (shape.y + row) * 16 + shape.x + column + 1;
                    reserve(x, y, shape.width, shape.height);
                    placed++;
                }
            }
        }
        scene.state.landscape = { version: 4, seed, tiles: data };
    }
    const map = scene.make.tilemap({
        data: scene.state.landscape.tiles, tileWidth: tileSize, tileHeight: tileSize
    });
    const tileset = map.addTilesetImage(atlasKey, atlasKey, tileSize, tileSize, 0, 0, 1);
    scene.landscapeLayer = map.createLayer(0, tileset, 0, 0)
        .setScale(scene.state.tileWidth / tileSize, scene.state.tileHeight / tileSize).setDepth(-1);
}
