const { test } = require('node:test');
const assert = require('node:assert/strict');
const { excavatorPose, EXCAVATOR_SPRITES } = require('../src/excavator-view.js');
const { Simulation, SIMULATION_CONFIG } = require('../src/simulation.js');

test('cardinal movement selects the matching row and alternates wheel frames', () => {
    for (const [facing, row] of Object.entries(EXCAVATOR_SPRITES.directions)) {
        const robot = { x: 4, y: 2, facing, status: 'travel' };
        const motion = { from: { x: 3, y: 2 }, to: { x: 4, y: 2 }, facing, tick: 10 };
        const a = excavatorPose(robot, motion, 10, 0), b = excavatorPose(robot, motion, 10, 0.125);
        assert.equal(a.frame, row * 4 + 1); assert.equal(b.frame, row * 4 + 2);
    }
});

test('a right-angle turn stays on the actual path and docking settles to idle', () => {
    const robot = { x: 3, y: 2, facing: 'north', status: 'return' };
    const north = { from: { x: 3, y: 3 }, to: { x: 3, y: 2 }, facing: 'north', tick: 2 };
    const a = excavatorPose(robot, north, 2, 0.5);
    assert.equal(a.x, 3); assert.equal(a.y, 2.5);
    robot.x = 4; robot.facing = 'east';
    const east = { from: { x: 3, y: 2 }, to: { x: 4, y: 2 }, facing: 'east', tick: 3 };
    const b = excavatorPose(robot, east, 3, 0.5);
    assert.equal(b.x, 3.5); assert.equal(b.y, 2);
    robot.status = 'charging';
    const idle = excavatorPose(robot, east, 4, 0.5);
    assert.equal(idle.frame, 8); assert.equal(idle.x, 4); assert.equal(idle.moving, false);
    const snap = excavatorPose(robot, east, 3, 0.5, true);
    assert.equal(snap.x, 4); assert.equal(snap.moving, false);
});

test('dock and departure never move a robot twice in one fixed step; legacy facing is optional', () => {
    const world = [{ id: 'b1', type: 'storage', column: 3, row: 3 }, { id: 'b2', type: 'solar', column: 2, row: 3 }];
    const sim = new Simulation(undefined, world, { ...SIMULATION_CONFIG, oxygenUsePerStep: 0, foodUseSteps: 100000, solSteps: 100000, startOffsetSteps: 25000 });
    const nodes = [{ column: 8, row: 3, depleted: false }, { column: 10, row: 3, depleted: false }];
    sim.attachEnvironment({ width: 20, height: 12, nodes }); sim.fleet.create('b1', { x: 3, y: 2 });
    const robot = sim.state.robots[0];
    for (let i = 0; i < 160; i++) {
        if (i === 90) nodes.forEach(n => { n.depleted = false; });
        const before = { x: robot.x, y: robot.y };
        sim.advance(1000);
        assert.ok(Math.abs(before.x - robot.x) + Math.abs(before.y - robot.y) <= 1);
    }
    const legacy = sim.serialize(); delete legacy.robots[0].facing;
    const restored = new Simulation(legacy, world, sim.config);
    assert.equal(restored.state.robots[0].facing, 'east');
    legacy.robots[0].facing = 'invalid'; assert.throws(() => new Simulation(legacy, world, sim.config));
});
