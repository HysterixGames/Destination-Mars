const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Simulation}=require('../src/simulation.js');
const world=[{id:'pump',type:'waterPump',column:3,row:3},{id:'solar',type:'solar',column:2,row:3},{id:'tank',type:'storage',column:4,row:3}];
function setup(buildings=world){const sim=new Simulation(undefined,buildings),iceNodes=[{column:3,row:4,remainingMilli:10000}];sim.state.waterMilli=0;sim.attachEnvironment({width:20,height:12,nodes:[],iceNodes});return {sim,iceNodes};}
test('powered extraction conserves finite ice, tank contents and flask water across reload',()=>{
 const {sim,iceNodes}=setup();sim.advance(5000);assert.equal(iceNodes[0].remainingMilli,5000);assert.equal(sim.getBuildingSnapshot('pump').networkWater,5);assert.equal(sim.getNetworkPower('pump').consumption,1);
 assert.equal(sim.startWaterRefill('tank',{x:4,y:3}),true);sim.advance(1000);assert.equal(sim.state.waterMilli,1950);assert.equal(sim.getBuildingSnapshot('tank').networkWater,4);
 sim.setPaused(true);const saved=sim.serialize();sim.advance(1000);assert.deepEqual(sim.serialize(),saved);
 const restored=new Simulation(saved,world);assert.equal(restored.state.waterMilli,1950);assert.equal(restored.getBuildingSnapshot('tank').networkWater,4);
});
test('extraction stops without power or ice, at capacity, and water pipes remain separate from oxygen',()=>{
 const {sim,iceNodes}=setup(world.filter(b=>b.type!=='solar'));sim.advance(1000);assert.equal(iceNodes[0].remainingMilli,10000);
 const active=setup();active.sim.state.entities.pump.waterMilli=20000;active.sim.state.entities.tank.waterMilli=200000;active.sim.advance(1000);assert.equal(active.iceNodes[0].remainingMilli,10000);assert.equal(active.sim.getNetworkPower('pump').consumption,0);
 active.sim.state.entities.pump.waterMilli=0;active.iceNodes[0].remainingMilli=0;active.sim.advance(1000);assert.equal(active.sim.state.entities.pump.waterMilli,0);
 const distant=[world[0],{...world[2],column:5}];const isolated=new Simulation(undefined,distant);isolated.setWorld(distant,[{type:'pipe',column:4,row:3}]);assert.equal(isolated.group('pump','waterPipe').length,1);isolated.setWorld(distant,[{type:'waterPipe',column:4,row:3}]);assert.equal(isolated.group('pump','waterPipe').length,2);
});

test('only base, lander and storage can refill the flask',()=>{
 for(const type of ['base','lander','storage','waterTank','waterPump','oxygenGenerator']){
  const sim=new Simulation(undefined,[{id:'b1',type,column:0,row:0}]);sim.state.waterMilli=0;sim.state.entities.b1.waterMilli=1000;
  assert.equal(sim.startWaterRefill('b1',{x:1,y:1}),['base','lander','storage'].includes(type));
 }
});
