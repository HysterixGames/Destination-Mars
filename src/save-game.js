const SAVE_KEY = 'mars-outpost.save.v1';
function progressStorage(){
    if(typeof Platform==='undefined')return localStorage;
    if(!Platform.storage)throw new Error('Progress storage not initialized');
    return Platform.storage;
}

function validateGame(state) {
    const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
    if (!state || ![1, 2].includes(state.version) ||
        !integer(state.zoneWidth, 20, 512) || !integer(state.zoneHeight, 15, 512) ||
        !integer(state.tileWidth, 1, 256) || !integer(state.tileHeight, 1, 256) ||
        !Array.isArray(state.terrain) || state.terrain.length !== state.zoneHeight * 2 ||
        !state.terrain.every(row => Array.isArray(row) && row.length === state.zoneWidth * 3 &&
            row.every(tile => tile === 2 || tile === 3)) ||
        !state.zone || !integer(state.zone.x, 0, 2) || !integer(state.zone.y, 0, 1) ||
        !state.player || !Number.isFinite(state.player.x) || !Number.isFinite(state.player.y) ||
        state.player.x < 0 || state.player.x > state.zoneWidth * state.tileWidth ||
        state.player.y < 0 || state.player.y > state.zoneHeight * state.tileHeight ||
        !['down', 'left', 'right', 'up', 'downLeft', 'downRight', 'upLeft', 'upRight'].includes(state.player.facing)) {
        throw new Error('Invalid or incompatible save');
    }
    // Older v1 saves have no buildings; keep them compatible without a reset.
    const buildings = state.buildings ?? [];
    if (!Array.isArray(buildings) || buildings.length > state.zoneWidth * state.zoneHeight * 6) {
        throw new Error('Invalid buildings');
    }
    const occupied = new Set();
    for (const building of buildings) {
        if (building && Object.hasOwn(building, 'enabled') && typeof building.enabled !== 'boolean') {
            throw new Error('Invalid equipment state');
        }
        const definition = building && BUILDING_TYPES[building.type];
        if (!definition || !integer(building.column, 0, state.zoneWidth * 3 - definition.width) ||
            !integer(building.row, 0, state.zoneHeight * 2 - definition.height) ||
            building.column % state.zoneWidth + definition.width > state.zoneWidth ||
            building.row % state.zoneHeight + definition.height > state.zoneHeight) {
            throw new Error('Invalid building placement');
        }
        for (let y = 0; y < definition.height; y++) {
            for (let x = 0; x < definition.width; x++) {
                const cell = `${building.column + x},${building.row + y}`;
                if (occupied.has(cell)) throw new Error('Overlapping buildings');
                occupied.add(cell);
            }
        }
    }
    if (state.landscape?.version === 4) {
        const landscape = state.landscape;
        if (!integer(landscape.seed, 0, 4294967295) || !Array.isArray(landscape.tiles) ||
            landscape.tiles.length !== state.zoneHeight * 2 ||
            !landscape.tiles.every(row => Array.isArray(row) && row.length === state.zoneWidth * 3 &&
                row.every(tile => integer(tile, 1, 128)))) throw new Error('Invalid landscape');
    }
    if (state.version === 1) {
        if (state.starterRegolithGranted !== undefined && typeof state.starterRegolithGranted !== 'boolean') throw new Error('Invalid starter grant');
        validateInventory(state.inventory);
        validateCollection(state.collection, state);
        return validateGame(initializeLogistics(JSON.parse(JSON.stringify(state))));
    }
    const ids = new Set();
    for (const b of buildings) {
        if (!/^b[1-9][0-9]*$/.test(b.id) || ids.has(b.id)) throw new Error('Invalid building ID');
        ids.add(b.id);
        if (b.type === 'recovery' && (!b.recoveryCapacity ||
            !['energyMilli', 'oxygenMilli', 'materials', 'food'].every(key => Number.isSafeInteger(b.recoveryCapacity[key]) && b.recoveryCapacity[key] >= 0))) throw new Error('Invalid recovery container');
    }
    if (!Number.isSafeInteger(state.nextBuildingId) || state.nextBuildingId < 1 || buildings.some(b => Number(b.id.slice(1)) >= state.nextBuildingId)) throw new Error('Invalid ID counter');
    if (!Array.isArray(state.connections) || state.connections.length > state.zoneWidth * state.zoneHeight * 18) throw new Error('Invalid connections');
    const links = new Set();
    for (const link of state.connections) {
        const key = `${link.type}:${link.column},${link.row}`;
        if (!['cable', 'pipe', 'waterPipe'].includes(link.type) || !integer(link.column, 0, state.zoneWidth * 3 - 1) ||
            !integer(link.row, 0, state.zoneHeight * 2 - 1) || links.has(key)) throw new Error('Invalid connection');
        links.add(key);
    }
    const upgraded = upgradeBaseCapacity(state);
    if (upgraded !== state) return validateGame(upgraded);
    const simulation = Simulation.validateState(state.simulation, buildings);
    for (const robot of simulation.robots) {
        if (robot.x >= state.zoneWidth * 3 || robot.y >= state.zoneHeight * 2 ||
            robot.target?.kind === 'regolith' && robot.target.index >= (state.collection?.nodes.length ?? 0)) throw new Error('Invalid excavator position or target');
    }
    if (Object.hasOwn(state, 'starterRegolithGranted') && typeof state.starterRegolithGranted !== 'boolean') {
        throw new Error('Invalid starter grant');
    }
    const collection = validateCollection(state.collection, state);
    if (typeof validateIce === 'function') validateIce(state.ice, state);
    if (state.volcanoesInitialized !== undefined && typeof state.volcanoesInitialized !== 'boolean') throw new Error('Invalid volcano state');
    if (state.starterPackVersion !== undefined && state.starterPackVersion !== 1) throw new Error('Invalid starter supply version');
    const tutorial = typeof validateTutorial === 'function' ? validateTutorial(state.tutorial) : state.tutorial;
    return { ...state, buildings, simulation, collection, ...(tutorial === undefined ? {} : { tutorial }) };
}

function loadGame() {
    let raw;
    try {
        raw = progressStorage().getItem(SAVE_KEY);
    } catch {
        return { status: 'unavailable' };
    }
    if (raw === null) return { status: 'empty' };
    try {
        const original = JSON.parse(raw);
        const state = validateGame(original);
        try {
            if (original.version === 2 && materialCount(original.simulation?.items ?? {}) > LOGISTICS.player.materials) progressStorage().setItem(`${SAVE_KEY}.backup-backpack-capacity`, raw);
            if (original.version === 1) progressStorage().setItem(`${SAVE_KEY}.backup-v1`, raw);
            if (state.capacityMigration === 1 && original.capacityMigration !== 1) progressStorage().setItem(`${SAVE_KEY}.backup-storage-capacity`, raw);
        } catch {
            // Valid data remains playable, but never overwrite the unbacked-up original.
            return { status: 'loaded', state, writeBlocked: true };
        }
        return { status: 'loaded', state };
    } catch {
        return { status: 'invalid' };
    }
}

function saveGame(state) {
    try {
        const validated = validateGame(state);
        progressStorage().setItem(SAVE_KEY, JSON.stringify(validated));
        return true;
    } catch {
        return false;
    }
}

function clearGame() {
    try {
        progressStorage().removeItem(SAVE_KEY);
        return true;
    } catch {
        return false;
    }
}
