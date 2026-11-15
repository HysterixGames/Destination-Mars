const {test}=require('node:test');const assert=require('node:assert/strict');const {Simulation}=require('../src/simulation.js');
const world=[{id:'b1',type:'base',column:0,row:0},{id:'b2',type:'greenhouse',column:2,row:0},{id:'b3',type:'oxygenGenerator',column:2,row:2}];
test('greenhouse harvest remains local; power shortage preserves growth and prioritizes consumers',()=>{
 const sim=new Simulation(undefined,world);sim.state.entities.b1.energyMilli=100000;sim.state.entities.b2.items.sulfur=2;
 sim.state.entities.b1.oxygenMilli=0;sim.state.oxygenMilli=60000;
 // Refill from connected base while working: no global oxygen supply.
 sim.startRefill('b1',{x:1,y:1});sim.advance(30000);
 const saved=sim.serialize();assert.equal(saved.entities.b2.growth,30000);
 const restored=new Simulation(saved,world);restored.startRefill('b1',{x:1,y:1});restored.advance(30000);
 assert.equal(restored.state.entities.b2.items.food,6);assert.equal(restored.state.items.food,5);
 restored.state.entities.b1.energyMilli=0;restored.advance(1000);assert.equal(restored.state.entities.b2.growth,0);
 for(const priority of ['oxygen','food']){const s=new Simulation(undefined,world);s.state.entities.b1.energyMilli=1000;s.state.entities.b2.items.sulfur=1;s.state.entities.b3.waterMilli=2000;s.setPowerPriority(priority);s.advance(1000);
 assert.equal(s.state.entities.b2.growth,priority==='food'?1000:0);assert.equal(s.state.entities.b3.oxygenMilli,priority==='oxygen'?1000:0);}
});
test('disabled or full greenhouse uses no power, starvation ignores remote food',()=>{
 const s=new Simulation(undefined,world);s.state.entities.b1.energyMilli=80000;s.state.entities.b2.items.food=12;
 s.buildings[2].enabled=false;s.advance(1000);assert.equal(s.state.entities.b1.energyMilli,80000);
 s.state.items.food=0;s.state.entities.b1.items.food=6;s.state.oxygenMilli=60000;s.advance(60000);
 assert.equal(s.state.starvationSteps,60);assert.equal(s.isDead(),true);
 assert.equal(new Simulation(s.serialize(),world).isDead(),true);
});
