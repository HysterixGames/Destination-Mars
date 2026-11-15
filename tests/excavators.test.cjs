const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Simulation, SIMULATION_CONFIG } = require('../src/simulation.js');
const config = { ...SIMULATION_CONFIG, oxygenUsePerStep: 0, foodUseSteps: 100000, solSteps: 100000, startOffsetSteps: 25000 };
const setup = (connected = true, nodes = [{ column: 8, row: 3, depleted: false }, { column: 10, row: 3, depleted: false }]) => {
    const world = [{ id: 'b1', type: 'storage', column: 3, row: 3 }, { id: 'b2', type: 'solar', column: connected ? 2 : 12, row: 3 }];
    const sim = new Simulation(undefined, world, config);
    sim.attachEnvironment({ width: 20, height: 12, nodes });
    assert.equal(sim.fleet.create('b1', { x: 3, y: 2 }), true);
    return { sim, nodes, world };
};

test('autonomous robots charge from storage power, harvest without duplication and return cargo', () => {
    const { sim, nodes } = setup();
    assert.equal(sim.fleet.create('b1', { x: 3, y: 2 }), true);
    assert.equal(sim.state.items.regolith, undefined);
    sim.advance(1000);
    assert.equal(sim.getNetworkPower('b1').consumption, 3); // Two chargers share one panel.
    sim.advance(150000);
    const totalCargo = sim.state.robots.reduce((sum, r) => sum + (r.cargo.regolith ?? 0), 0);
    assert.equal(nodes.filter(n => n.depleted).length, 2);
    assert.equal((sim.state.entities.b1.items.regolith ?? 0) + totalCargo, 20);
    assert.equal(totalCargo, 0);
});

test('unpowered storage cannot charge; real cable connection enables charging', () => {
    const { sim } = setup(false);
    sim.advance(30000);
    assert.equal(sim.state.robots[0].energyMilli, 0);
    assert.equal(sim.state.robots[0].status, 'noPower');
    sim.setWorld(sim.buildings, Array.from({ length: 7 }, (_, i) => ({ type: 'cable', column: 5 + i, row: 3 })));
    sim.advance(1000);
    assert.equal(sim.state.robots[0].energyMilli, 2000);
    assert.equal(sim.getNetworkPower('b1').consumption, 2);
});

test('full storage preserves cargo and partial unloading never destroys resources', () => {
    const { sim } = setup();
    sim.state.entities.b1.items.regolith = 600;
    sim.advance(130000);
    const robot = sim.state.robots[0];
    assert.equal(robot.status, 'full'); assert.equal(robot.cargo.regolith, 20);
    sim.state.entities.b1.items.regolith -= 10;
    sim.advance(1000);
    assert.equal(sim.state.entities.b1.items.regolith, 600); assert.equal(robot.cargo.regolith, 10);
});

test('mid-harvest pause and reload preserve progress and yield', () => {
    const { sim, nodes, world } = setup();
    for (let i = 0; i < 80 && !(sim.state.robots[0].status === 'harvest' && sim.state.robots[0].work === 3); i++) sim.advance(1000);
    assert.equal(sim.state.robots[0].work, 3);
    const saved = sim.serialize(), field = JSON.parse(JSON.stringify(nodes));
    sim.setPaused(true); sim.advance(60000); assert.deepEqual(sim.serialize(), saved);
    const restored = new Simulation(saved, world, config);
    restored.attachEnvironment({ width: 20, height: 12, nodes: field });
    sim.setPaused(false); sim.advance(80000); restored.advance(80000);
    assert.deepEqual(restored.serialize(), sim.serialize()); assert.deepEqual(field, nodes);
});

test('sulfur program uses real volcano inventory and deposits it at storage', () => {
    const { sim } = setup(true, []);
    sim.buildings.push({ id: 'b3', type: 'volcano', column: 10, row: 5 }); sim.setWorld(sim.buildings);
    assert.equal(sim.fleet.program('r1', 'sulfur', true, { x: 3, y: 2 }), true);
    sim.advance(180000);
    assert.ok(sim.state.entities.b1.items.sulfur > 0);
    const total = (sim.state.entities.b1.items.sulfur ?? 0) + (sim.state.entities.b3.items.sulfur ?? 0) + (sim.state.robots[0].cargo.sulfur ?? 0);
    assert.ok(total <= 30);
    assert.equal(sim.fleet.program('r1', 'regolith', true, { x: 100, y: 100 }), false);
});

test('blocked resources are not harvested through buildings', () => {
    const { sim, nodes } = setup();
    for (let row = 0; row < 12; row++) sim.buildings.push({ id: `b${row + 3}`, type: 'battery', column: 6, row });
    sim.setWorld(sim.buildings); sim.advance(120000);
    assert.equal(sim.state.robots[0].status, 'noSource'); assert.ok(nodes.every(n => !n.depleted));
});

test('batched simulation interleaves deposit regrowth with autonomous work', () => {
    const build = () => {
        const { sim, nodes } = setup(true, [{ zoneX: 0, zoneY: 0, column: 8, row: 3, depleted: false }]);
        const field = { nodes, lastRespawnTick: 0 };
        sim.attachEnvironment({ width: 20, height: 12, zoneWidth: 20, zoneHeight: 12, nodes, collection: field,
            collectionConfig: { respawnSteps: 30, maxActiveDeposits: 1 }, bounds: [{ left: 8.5, right: 8.5, top: 3.5, bottom: 3.5 }] });
        return { sim, field };
    };
    const a = build(), b = build();
    b.sim.state.hazards.forecastSeed=a.sim.state.hazards.forecastSeed;
    a.sim.advance(120000); for (let i = 0; i < 120; i++) b.sim.advance(1000);
    assert.deepEqual(a.sim.serialize(), b.sim.serialize()); assert.deepEqual(a.field, b.field);
    assert.equal(a.field.lastRespawnTick, 120);
});

test('large deposits retain unharvested material and robot cycles never duplicate yield',()=>{
 const {sim,nodes}=setup(true,[{column:8,row:3,size:3,remaining:90,depleted:false}]);
 sim.advance(150000);
 const stored=sim.state.entities.b1.items.regolith??0;
 const cargo=sim.state.robots.reduce((n,r)=>n+(r.cargo.regolith??0),0);
 assert.equal(nodes[0].remaining+stored+cargo,90);
 assert.equal(nodes[0].depleted,nodes[0].remaining===0);
});
