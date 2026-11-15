// Upgrade world saves once. The loader backs up the original before committing v2.
function logisticsFreeCell(state, width, height, preferredX, preferredY) {
    const left = state.zone.x * state.zoneWidth, top = state.zone.y * state.zoneHeight;
    const candidates = [];
    for (let row = top + 1; row < top + state.zoneHeight - height; row++) for (let column = left + 1; column < left + state.zoneWidth - width; column++) {
        const candidate={x:column,y:row,width,height};
        if(state.buildings.some(b=>{const size=resourceCapacity(b);return rectsOverlap(candidate,{x:b.column,y:b.row,width:size.width,height:size.height})||rectsOverlap(candidate,buildingGroundBounds(b,1,1));}))continue;
        if([...(state.collection?.nodes??[]),...(state.ice?.nodes??[])].some(n=>depositIsActive(n)&&rectsOverlap(candidate,depositBounds(n))))continue;
        if(state.connections?.some(n=>rectsOverlap(candidate,{x:n.column,y:n.row,width:1,height:1})))continue;
        if (preferredX >= column - 0.5 && preferredX <= column + width + 0.5 && preferredY >= row - 0.5 && preferredY <= row + height + 0.5) continue;
        candidates.push({ column, row });
    }
    candidates.sort((a, b) => Math.hypot(a.column - preferredX, a.row - preferredY) - Math.hypot(b.column - preferredX, b.row - preferredY));
    if (!candidates.length) throw new Error('No room for logistics supplies');
    return candidates[0];
}

function initializeLogistics(state, fresh = false) {
    state.buildings ??= [];
    const old = state.simulation;
    if (!fresh && Object.hasOwn(state, 'simulation') && !old) throw new Error('Invalid legacy simulation');
    if (!fresh && old) {
        const integer = (value, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= 0 && value <= max;
        const bases = state.buildings.filter(b => b.type === 'base').length, stores = state.buildings.filter(b => b.type === 'storage').length;
        if (old.version !== 1 || !integer(old.energyMilli, 200000 + bases * 100000 + stores * 200000) ||
            !integer(old.oxygenMilli, 200000 + (bases + stores) * 100000) || !integer(old.ticks, Number.MAX_SAFE_INTEGER - 60) ||
            !Number.isFinite(old.accumulatorMs) || old.accumulatorMs < 0 || old.accumulatorMs >= 1000 ||
            old.food !== undefined && !integer(old.food, 40 + (bases + stores) * 10) ||
            old.foodUseProgress !== undefined && !integer(old.foodUseProgress, 19) ||
            old.starvationSteps !== undefined && !integer(old.starvationSteps, 60) ||
            old.powerPriority !== undefined && !['oxygen', 'food'].includes(old.powerPriority) ||
            old.greenhouseProgress !== undefined && (!Array.isArray(old.greenhouseProgress) ||
                old.greenhouseProgress.length !== state.buildings.filter(b => b.type === 'greenhouse').length ||
                old.greenhouseProgress.some(value => !integer(value, 59999)))) throw new Error('Invalid legacy simulation');
    }
    state.buildings ??= [];
    if (!fresh) for (const b of state.buildings) {
        if (b.type === 'base') b.type = 'storage'; else if (b.type === 'storage') b.type = 'base';
    }
    const px = state.zone.x * state.zoneWidth + state.player.x / state.tileWidth;
    const py = state.zone.y * state.zoneHeight + state.player.y / state.tileHeight;
    if (fresh) state.buildings.push({ type: 'base', ...logisticsFreeCell(state, 2, 2, px, py) });
    if (fresh) state.buildings.push({ type: 'lander', ...logisticsFreeCell(state, 2, 2, px, py) });
    let next = 1;
    for (const b of state.buildings) b.id = `b${next++}`;
    state.connections = [];
    const sim = new Simulation(undefined, state.buildings);
    sim.state.ticks = old?.ticks ?? 0;
    sim.state.hazards.nextStart=Math.max(sim.state.ticks+sim.hazards.config.firstDelay,sim.hazards.protectionEnds()+sim.hazards.config.warning);
    sim.state.accumulatorMs = old?.accumulatorMs ?? 0;
    sim.state.foodUseProgress = old?.foodUseProgress ?? 0;
    sim.state.starvationSteps = old?.starvationSteps ?? 0;
    sim.state.powerPriority = old?.powerPriority ?? 'oxygen';
    const totalOxygen = old?.oxygenMilli ?? SIMULATION_CONFIG.initialOxygenMilli;
    sim.state.oxygenMilli = Math.min(LOGISTICS.player.oxygenMilli, totalOxygen);
    const items = validateInventory(state.inventory);
    if (!state.starterRegolithGranted) items.regolith = (items.regolith ?? 0) + SIMULATION_CONFIG.initialRegolith;
    items.food = (items.food ?? 0) + (old?.food ?? SIMULATION_CONFIG.initialFood);
    sim.state.items = {};
    const remaining = emptyContainer();
    remaining.energyMilli = old?.energyMilli ?? SIMULATION_CONFIG.initialEnergyMilli;
    remaining.oxygenMilli = totalOxygen - sim.state.oxygenMilli;
    const containers = [...state.buildings].sort((a, b) => Number(b.type === 'lander') - Number(a.type === 'lander')).map(b => ({ value: sim.state.entities[b.id], cap: resourceCapacity(b) }));
    for (const resource of ['energyMilli', 'oxygenMilli']) for (const { value, cap } of containers) {
        const part = Math.min(remaining[resource], cap[resource]); value[resource] += part; remaining[resource] -= part;
    }
    for (const [id, quantity] of Object.entries(items)) {
        let amount = quantity;
        for (const { value, cap } of [{ value: { items: sim.state.items }, cap: LOGISTICS.player }, ...containers]) {
            const free = id === 'food' ? cap.food - (value.items.food ?? 0) : cap.materials - materialCount(value.items);
            const part = Math.min(amount, free);
            if (part) value.items[id] = (value.items[id] ?? 0) + part;
            amount -= part;
        }
        if (amount) remaining.items[id] = amount;
    }
    let greenhouse = 0;
    if (fresh) {
        const lander = state.buildings.find(b => b.type === 'lander');
        const pack = SIMULATION_CONFIG.starterSupplies;
        Object.assign(sim.state.entities[lander.id], { energyMilli: pack.energyMilli, oxygenMilli: pack.oxygenMilli, waterMilli: pack.waterMilli,
            items: { regolith: pack.regolith, sulfur: pack.sulfur, food: pack.food } });
        state.starterPackVersion = 1;
        delete sim.state.items.regolith;
    }
    for (const b of state.buildings) if (b.type === 'greenhouse') sim.state.entities[b.id].growth = old?.greenhouseProgress?.[greenhouse++] ?? 0;
    if (remaining.energyMilli || remaining.oxygenMilli || Object.keys(remaining.items).length) {
        const recovery = { id: `b${next++}`, type: 'recovery', ...logisticsFreeCell(state, 1, 1, px, py),
            recoveryCapacity: { energyMilli: remaining.energyMilli, oxygenMilli: remaining.oxygenMilli,
                materials: materialCount(remaining.items), food: remaining.items.food ?? 0 } };
        state.buildings.push(recovery); sim.state.entities[recovery.id] = remaining;
    }
    state.nextBuildingId = next;
    state.version = 2;
    state.simulation = sim.serialize();
    state.starterRegolithGranted = true;
    if (!fresh) state.logisticsNotice = true;
    delete state.inventory;
    return state;
}

function ensureLander(state) {
    const existing = state.buildings.find(b => b.type === 'lander');
    if (existing) { upgradeArrivalSupplies(state, existing); return; }
    // Existing missions receive the craft empty: never duplicate previously spent supplies.
    const startZone = { ...state, zone: { x: 1, y: 0 } };
    let position;
    try { position = logisticsFreeCell(startZone, 2, 2, state.zoneWidth * 1.5, state.zoneHeight / 2); }
    catch { return; }
    const lander = { id: `b${state.nextBuildingId++}`, type: 'lander', ...position };
    state.buildings.push(lander);
    state.simulation.entities[lander.id] = emptyContainer();
    upgradeArrivalSupplies(state, lander);
}

function upgradeArrivalSupplies(state, lander) {
    if (state.starterPackVersion === 1) return;
    const stock = state.simulation.entities[lander.id], pack = SIMULATION_CONFIG.supplyUpgrade, cap = resourceCapacity(lander);
    for (const key of ['regolith', 'sulfur', 'food']) {
        const free = key === 'food' ? cap.food - (stock.items.food ?? 0) : cap.materials - materialCount(stock.items);
        const amount = Math.min(pack[key], free);
        stock.items[key] = (stock.items[key] ?? 0) + amount;
    }
    for (const key of ['energyMilli', 'oxygenMilli', 'waterMilli']) stock[key] = Math.min(cap[key], (stock[key] ?? 0) + pack[key]);
    state.starterPackVersion = 1;
}

function upgradeBaseCapacity(state) {
    const overCapacity = state.buildings.some(b => {
        const items = state.simulation?.entities?.[b.id]?.items;
        return b.type === 'base' && items && (materialCount(items) > LOGISTICS.base.materials || (items.food ?? 0) > LOGISTICS.base.food);
    });
    const backpackOverflow = materialCount(state.simulation?.items ?? {}) > LOGISTICS.player.materials;
    if (!overCapacity && !backpackOverflow) return state;
    Simulation.validateState(state.simulation, state.buildings, SIMULATION_CONFIG, true);
    const upgraded = JSON.parse(JSON.stringify(state)), excess = {};
    let bagSpace = LOGISTICS.player.materials;
    for (const [resource, quantity] of Object.entries(upgraded.simulation.items)) {
        if (resource === 'food') continue;
        const keep = Math.min(quantity, bagSpace); bagSpace -= keep;
        if (quantity > keep) excess[resource] = quantity - keep;
        if (keep) upgraded.simulation.items[resource] = keep;
        else delete upgraded.simulation.items[resource];
    }

    for (const b of upgraded.buildings) {
        if (b.type !== 'base') continue;
        const items = upgraded.simulation.entities[b.id].items;
        let remaining = LOGISTICS.base.materials;
        for (const [resource, quantity] of Object.entries(items)) {
            const keep = resource === 'food' ? Math.min(quantity, LOGISTICS.base.food) : Math.min(quantity, remaining);
            if (resource !== 'food') remaining -= keep;
            if (quantity > keep) excess[resource] = (excess[resource] ?? 0) + quantity - keep;
            if (keep) items[resource] = keep; else delete items[resource];
        }
    }
    for (const b of upgraded.buildings.filter(b => ['storage', 'lander'].includes(b.type))) {
        const items = upgraded.simulation.entities[b.id].items, cap = resourceCapacity(b);
        for (const resource of Object.keys(excess)) {
            const free = resource === 'food' ? cap.food - (items.food ?? 0) : cap.materials - materialCount(items);
            const amount = Math.min(excess[resource], free);
            if (amount) { items[resource] = (items[resource] ?? 0) + amount; excess[resource] -= amount; }
            if (!excess[resource]) delete excess[resource];
        }
    }
    if (Object.keys(excess).length) {
        let position;
        const zones = [upgraded.zone, ...[0, 1].flatMap(y => [0, 1, 2].map(x => ({ x, y })))];
        for (const zone of zones) {
            try { position = logisticsFreeCell({ ...upgraded, zone }, 1, 1,
                (zone.x + 0.5) * upgraded.zoneWidth, (zone.y + 0.5) * upgraded.zoneHeight); break; }
            catch { /* Try the next zone without overwriting structures. */ }
        }
        if (!position) throw new Error('No room to preserve base overflow');
        const recovery = { id: `b${upgraded.nextBuildingId++}`, type: 'recovery', ...position,
            recoveryCapacity: { energyMilli: 0, oxygenMilli: 0, materials: materialCount(excess), food: excess.food ?? 0 } };
        upgraded.buildings.push(recovery);
        upgraded.simulation.entities[recovery.id] = { ...emptyContainer(), items: excess };
        upgraded.logisticsNotice = true;
    }
    upgraded.capacityMigration = 1;
    return upgraded;
}
