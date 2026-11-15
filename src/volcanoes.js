// Two persistent natural collection sites, far from the initial top-middle screen.
function ensureVolcanoes(scene) {
    const state = scene.state;
    if (state.volcanoesInitialized) return;
    for (const zoneX of [0, 2]) {
        if (state.buildings.some(b => b.type === 'volcano' && Math.floor(b.column / state.zoneWidth) === zoneX)) continue;
        const bounds = scene.screenBounds({ x: zoneX, y: 1 });
        const candidates = [];
        for (let row = state.zoneHeight + 2; row < state.zoneHeight * 2 - 3; row++) {
            for (let column = zoneX * state.zoneWidth + 2; column < (zoneX + 1) * state.zoneWidth - 3; column++) {
                if (column * state.tileWidth < bounds.left + state.tileWidth || (column + 2) * state.tileWidth > bounds.right - state.tileWidth ||
                    row * state.tileHeight < bounds.top + state.tileHeight || (row + 2) * state.tileHeight > bounds.bottom - state.tileHeight) continue;
                if (Math.hypot(column * state.tileWidth - scene.player.x, row * state.tileHeight - scene.player.y) < state.tileWidth * 6) continue;
                const overlaps = (x, y, w, h) => column < x + w + 1 && column + 3 > x && row < y + h + 1 && row + 3 > y;
                if (state.buildings.some(b => overlaps(b.column, b.row, BUILDING_TYPES[b.type].width, BUILDING_TYPES[b.type].height)) ||
                    state.connections.some(l => overlaps(l.column, l.row, 1, 1)) ||
                    [...(state.collection?.nodes??[]),...(state.ice?.nodes??[])].some(n=>depositIsActive(n)&&overlaps(n.column,n.row,depositSize(n),depositSize(n)))) continue;
                candidates.push({ column, row });
            }
        }
        if (!candidates.length) continue; // Preserve crowded legacy worlds rather than overwrite structures.
        const point = candidates[Math.floor(Math.random() * candidates.length)];
        const volcano = { id: `b${state.nextBuildingId++}`, type: 'volcano', ...point };
        state.buildings.push(volcano);
        scene.simulation.setWorld(state.buildings, state.connections);
        scene.simulation.state.entities[volcano.id].items.sulfur = scene.simulation.config.initialSulfurPerVolcano;
        scene.construction.renderBuilding(volcano);
    }
    state.volcanoesInitialized = state.buildings.filter(b => b.type === 'volcano').length === 2;
}
