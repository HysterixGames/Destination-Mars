const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { Simulation, SIMULATION_CONFIG } = require('../src/simulation.js');
const geometry = require('../src/networks.js');

function environment(storage = {}) {
    const context = vm.createContext({ Simulation, SIMULATION_CONFIG, ...geometry, localStorage: storage });
    for (const file of ['inventory', 'collection', 'construction', 'ice', 'logistics-save', 'save-game']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', `${file}.js`), 'utf8'), context);
    }
    return context;
}
function world(context) {
    return context.initializeLogistics({ version: 1, zoneWidth: 20, zoneHeight: 15,
        tileWidth: 32, tileHeight: 32, zone: { x: 1, y: 0 },
        player: { x: 320, y: 240, facing: 'down' },
        terrain: Array.from({ length: 30 }, () => Array(60).fill(3)), buildings: [] }, true);
}
const node = (column, row, size, depleted) => ({ zoneX: 0, zoneY: 0, column, row, size,
    remaining: depleted ? 0 : 10 * size * size, depleted });

test('natural regrowth can reuse inactive deposit space and still round-trip through save validation', () => {
    const context = environment(), state = world(context);
    const nodes = [node(3, 3, 1, true), node(5, 5, 3, true)];
    const sim = new Simulation(undefined, []);
    sim.state.ticks = 29;
    const field = { version: 1, nodes, lastRespawnTick: 0 };
    sim.attachEnvironment({ width: 60, height: 30, zoneWidth: 20, zoneHeight: 15,
        nodes, collection: field, collectionConfig: { respawnSteps: 30, maxActiveDeposits: 1 },
        bounds: [{ left: 6.5, right: 6.5, top: 6.5, bottom: 6.5 }] });
    const random = Math.random;
    try { Math.random = () => 0; sim.advance(1000); } finally { Math.random = random; }
    assert.equal(nodes[0].depleted, false);
    assert.equal(nodes[0].column, 6);
    assert.equal(nodes[1].depleted, true);
    state.collection = field; state.simulation.ticks = 30;
    assert.doesNotThrow(() => context.validateGame(state));
    const invalid = structuredClone(field); invalid.nodes[1].depleted = false; invalid.nodes[1].remaining = 90;
    assert.throws(() => context.validateCollection(invalid, state), /Overlapping/);
    invalid.nodes[1].remaining = 0;
    assert.throws(() => context.validateCollection(invalid, state), /Invalid deposit/);
});

test('candidate footprints avoid complete deposits, enlarged building walls and cables', () => {
    const { depositCellAvailable } = geometry;
    assert.equal(depositCellAvailable(7, 7, { nodes: [node(5, 5, 3, false)] }), false);
    assert.equal(depositCellAvailable(7, 7, { nodes: [node(5, 5, 3, true)] }), true);
    const base = { id: 'b1', type: 'base', column: 10, row: 10 };
    assert.equal(depositCellAvailable(10, 12, { buildings: [base] }), false);
    assert.equal(depositCellAvailable(7, 7, { connections: [{ column: 7, row: 7, type: 'waterPipe' }] }), false);
    assert.equal(depositCellAvailable(7, 7, { iceNodes: [{ column: 5, row: 5, size: 3, remainingMilli: 1 }] }), false);
});

test('deposit body replacement invalidates cached robot obstacles', () => {
    const context = environment(), sim = new Simulation(undefined, []), deposit = node(3, 3, 1, false);
    sim.attachEnvironment({ width: 20, height: 15, nodes: [deposit] });
    assert.equal(sim.fleet.free(3, 3), false);
    deposit.column = 8;
    const sprite = { body: { position: { x: 0, y: 0 }, updateFromGameObject() {}, setSize() {}, setOffset() {} }, once() {} };
    const scene = { state: { tileWidth: 32, tileHeight: 32 }, physics: { add: { existing() {} } }, buildingBodies: { add() {} }, simulation: sim };
    context.attachDepositBody(scene, sprite, deposit);
    assert.equal(sim.fleet.free(3, 3), true);
    assert.equal(sim.fleet.free(8, 3), false);
});

test('migration backup failure preserves a playable save without overwriting the original', () => {
    let raw;
    const context = environment({ getItem: () => raw, setItem: () => { throw new Error('quota'); } });
    const state = world(context); state.simulation.items = { regolith: 70, sulfur: 10, food: 6 };
    raw = JSON.stringify(state);
    const result = context.loadGame();
    assert.equal(result.status, 'loaded'); assert.equal(result.writeBlocked, true);
    assert.equal(geometry.materialCount(result.state.simulation.items), 50);
    assert.equal(raw, JSON.stringify(state));
    assert.equal(context.saveGame(result.state), false);
});

test('failed validation and unavailable storage return false instead of throwing or replacing saves', () => {
    let writes = 0;
    const context = environment({ setItem: () => { writes++; } });
    assert.equal(context.saveGame({ version: 2 }), false); assert.equal(writes, 0);
    assert.equal(context.saveGame(world(context)), true); assert.equal(writes, 1);
    const unavailable = environment({ getItem: () => { throw new Error('blocked'); } });
    assert.equal(unavailable.loadGame().status, 'unavailable');
});

test('early wake cannot declare a forecast false alarm while the night is still ahead', () => {
    const config = { ...SIMULATION_CONFIG, hazards: { ...SIMULATION_CONFIG.hazards, protectedSols: 0, forecastMiss: 0 } };
    const sim = new Simulation(undefined, [{ id: 'b1', type: 'base', column: 0, row: 0 }], config);
    sim.state.ticks = 120; sim.state.hazards.nextStart = 180;
    assert.equal(sim.hazards.forecast().risk, true);
    const result = sim.skipNight('b1', { x: 1, y: 1 });
    assert.equal(result.interrupted, true); assert.equal(result.morning.incomplete, true);
    assert.equal(result.morning.falseAlarm, false); assert.equal(result.elapsedSteps, 1);
});

test('wrecked solar panels are not power sources and topology changes clear effective rate caches', () => {
    const sim = new Simulation(undefined, [{ id: 'b1', type: 'solar', column: 0, row: 0 }]);
    sim.state.entities.b1.health = 0;
    assert.equal(sim.getBuildingSnapshot('b1').powered, false);
    assert.equal(sim.getNetworkPower('b1').production, 0);
    sim.lastRates = { b1: { power: 999 } }; sim.setWorld(sim.buildings);
    assert.deepEqual(sim.lastRates, {});
});

test('v1 clock migration schedules hazards after the restored clock', () => {
    const context = environment(), state = world(context);
    state.version = 1; state.buildings = []; delete state.connections;
    state.inventory = {}; state.simulation = { version: 1, energyMilli: 0, oxygenMilli: 0,
        ticks: 2000, accumulatorMs: 0, food: 0 };
    const migrated = context.validateGame(state);
    assert.equal(migrated.simulation.ticks, 2000);
    assert(migrated.simulation.hazards.nextStart >= 2180);
});

test('developer restoration skips inactive slots occupied by newer deposits', () => {
    const sim = new Simulation(undefined, []), nodes = [node(5, 5, 3, true), node(6, 6, 1, false)];
    sim.attachEnvironment({ width: 20, height: 15, nodes });
    assert.equal(require('../src/dev-tools.js').restoreDeposits(sim), true);
    assert.equal(nodes[0].depleted, true);
    assert.equal(nodes[1].remaining, 10);
    const context = environment();
    assert.doesNotThrow(() => context.validateCollection({ version: 1, nodes }, { zoneWidth: 20, zoneHeight: 15 }));
});
