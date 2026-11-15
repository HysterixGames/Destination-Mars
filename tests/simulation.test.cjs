const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Simulation } = require('../src/simulation.js');
const { buildNetworks } = require('../src/networks.js');
const b = (id, type, column, row = 0) => ({ id, type, column, row });
const cable = column => ({ type: 'cable', column, row: 0 });

test('network power status distinguishes surplus, battery use and unmet demand', () => {
    const world = [b('b1', 'base', 0), b('b2', 'solar', -1), b('b3', 'oxygenGenerator', 2)];
    const sim = new Simulation(undefined, world);
    sim.state.entities.b1.energyMilli = 5000;
    sim.state.entities.b3.waterMilli = 10000;
    sim.advance(1000);
    assert.equal(sim.getNetworkPower('b1').net, 1);
    assert.equal(sim.getNetworkPower('b1').status, 'powerSurplus');
    sim.state.ticks = 120; sim.advance(1000);
    assert.equal(sim.getNetworkPower('b1').net, -2);
    assert.equal(sim.getNetworkPower('b1').status, 'powerOnBattery');
    sim.state.entities.b1.energyMilli = 0; sim.advance(1000);
    assert.equal(sim.getNetworkPower('b1').unmet, 2);
    assert.equal(sim.getNetworkPower('b1').status, 'powerShortage');
});

test('networks isolate diagonal cells and keep gas separate from power', () => {
    const world = [b('b1', 'base', 0), b('b2', 'oxygenGenerator', 3), b('b3', 'battery', 5, 1)];
    const net = buildNetworks(world, [cable(2), cable(4), {type:'pipe',column:2,row:0}]);
    assert.deepEqual(net.cable.byBuilding.get('b1'), ['b1','b2']);
    assert.deepEqual(net.cable.byBuilding.get('b3'), ['b3']);
    assert.deepEqual(net.pipe.byBuilding.get('b2'), ['b1','b2']);
    const noGas = buildNetworks(world,[cable(2)]);
    assert.deepEqual(noGas.pipe.byBuilding.get('b2'),['b2']);
});

test('direct solar works without battery, stored energy remains local and generators stop when full', () => {
    const world=[b('b1','solar',0), b('b2','oxygenGenerator',1), b('b3','battery',10)];
    const sim=new Simulation(undefined,world);
    sim.state.entities.b2.waterMilli=10000;
    sim.advance(1000);
    assert.equal(sim.state.entities.b2.oxygenMilli,2000);
    assert.equal(sim.state.entities.b3.energyMilli,0);
    assert.equal(sim.state.oxygenMilli,59750);
    sim.state.entities.b2.oxygenMilli=20000;
    sim.advance(1000);
    assert.equal(sim.state.entities.b2.oxygenMilli,20000);
    assert.equal(sim.getBuildingSnapshot('b2').rates.power,0);
});

test('recharge consumes tank contents, keeps astronaut consumption and stops on pause or range failure', () => {
    const world=[b('b1','base',0)]; const sim=new Simulation(undefined,world);
    sim.state.oxygenMilli=10000;sim.state.entities.b1.oxygenMilli=10000;
    assert.equal(sim.startRefill('b1',{x:20,y:0}),false);
    assert.equal(sim.startRefill('b1',{x:2.5,y:1}),true);
    sim.advance(1000);
    assert.equal(sim.state.oxygenMilli,13750);assert.equal(sim.state.entities.b1.oxygenMilli,6000);
    sim.cancelRefill();sim.setPaused(true);const saved=sim.serialize();sim.advance(10000);assert.deepEqual(sim.serialize(),saved);
});

test('transfers clamp to capacity, preserve quantities, reject distance and pay construction once', () => {
    const sim=new Simulation(undefined,[b('b1','storage',0)]);
    sim.state.entities.b1.items.food=20;
    assert.equal(sim.transferItems('b1','player','food',10,{x:1,y:1}).amount,0);
    assert.equal(sim.transferItems('player','b1','food',3,{x:1,y:1}).amount,3);
    assert.equal(sim.transferItems('b1','player','food',10,{x:20,y:1}).amount,0);
    assert.equal(sim.transferItems('b1','player','food',10,{x:1,y:1}).amount,3);
    assert.equal(sim.state.entities.b1.items.food,20);
    assert.equal(sim.payConstruction('solar'),true);assert.equal(sim.state.items.regolith,30);
    assert.equal(sim.payConstruction('storage'),true);assert.equal(sim.state.items.regolith,10);
    assert.equal(sim.payConstruction('oxygenGenerator'),false);assert.equal(sim.state.items.regolith,10);
});

test('sleep consumes base reserves, wakes early on shortage, and partial-step reload is equivalent', () => {
    const world=[b('b1','base',0)];const sim=new Simulation(undefined,world);
    sim.state.ticks=120;sim.state.accumulatorMs=500;sim.state.entities.b1.energyMilli=30000;sim.state.entities.b1.oxygenMilli=200000;
    sim.state.items.food=6;
    const result=sim.skipNight('b1',{x:2.5,y:1});
    assert.equal(result.elapsedSteps,120);assert.equal(result.interrupted,false);assert.equal(sim.clock().hour,6);
    assert.equal(sim.state.entities.b1.energyMilli,6000);assert.equal(sim.state.entities.b1.oxygenMilli,170000);
    assert.equal(sim.state.oxygenMilli,60000);
    const restored=new Simulation(sim.serialize(),world);assert.deepEqual(restored.serialize(),sim.serialize());
    restored.state.ticks=120;restored.state.entities.b1.energyMilli=0;
    const beforeWake = restored.state.oxygenMilli;
    assert.equal(restored.skipNight('b1',{x:2.5,y:1}).interrupted,true);assert.equal(restored.state.ticks,121);
    assert.equal(restored.state.oxygenMilli,beforeWake);
    const a=new Simulation(),c=new Simulation();a.advance(10000);for(let i=0;i<600;i++)c.advance(1000/60);
    assert.equal(c.state.ticks,a.state.ticks);assert.equal(c.state.oxygenMilli,a.state.oxygenMilli);
});
