const {test}=require('node:test'),assert=require('node:assert/strict');
const {Simulation,SIMULATION_CONFIG}=require('../src/simulation.js');
const config={...SIMULATION_CONFIG,oxygenUsePerStep:0,foodUseSteps:100000,hazards:{...SIMULATION_CONFIG.hazards,protectedSols:0,firstDelay:2,warning:1}};
const world=[{id:'b1',type:'solar',column:0,row:0},{id:'b2',type:'battery',column:1,row:0},{id:'b3',type:'solar',column:3,row:0,enabled:false},{id:'b4',type:'storage',column:5,row:5},{id:'b5',type:'volcano',column:14,row:5}];
function setup(){return new Simulation(undefined,structuredClone(world),config);}
test('warning, partial meteor damage, folded protection, reduced output and paid repair persist',()=>{
 const s=setup();s.advance(1000);assert.equal(s.state.hazards.event.started,false);s.advance(1000);
 assert.equal(s.state.entities.b1.health,65);assert.equal(s.state.entities.b3.health,undefined);assert.equal(s.getNetworkPower('b1').production,1.95);
 const reload=new Simulation(s.serialize(),s.buildings,config);assert.equal(reload.state.entities.b1.health,65);assert.equal(reload.state.hazards.event.started,true);
 assert.equal(s.hazards.repair('b1',{x:50,y:50}),false);const before=s.state.items.regolith;assert.equal(s.hazards.repair('b1',{x:0,y:1}),true);assert.equal(s.state.items.regolith,before-4);assert.equal(s.state.entities.b1.health,100);
 s.setPaused(true);const snapshot=s.serialize();s.advance(9000);assert.deepEqual(s.serialize(),snapshot);
});
test('docked robots are protected; eruptions destroy exposed robots and repairs do not recreate cargo',()=>{
 const s=setup();s.attachEnvironment({width:25,height:20,nodes:[]});assert.equal(s.fleet.create('b4',{x:5,y:4}),true);
 const docked=s.state.robots[0];const exposed={...structuredClone(docked),id:'r2',x:15,y:5,cargo:{sulfur:3}};s.state.robots.push(exposed);s.state.nextRobotId=3;
 s.state.hazards.event={type:'solar',start:1,end:19,started:false,hits:0,volcanoId:null};s.advance(1000);assert.equal(exposed.health,95);assert.equal(docked.health,undefined);
 s.state.hazards.event={type:'eruption',start:2,end:20,started:false,hits:0,volcanoId:'b5'};exposed.active=false;exposed.forceReturn=false;s.advance(7000);assert.equal(exposed.health,0);assert.deepEqual(exposed.cargo,{});assert.equal(exposed.energyMilli,0);assert.equal(s.fleet.program('r2','regolith',true,{x:5,y:4}),false);
 s.state.items.regolith=30;assert.equal(s.hazards.repair('r2',{x:15.5,y:5.5}),true);assert.equal(exposed.health,100);assert.deepEqual(exposed.cargo,{});assert.equal(s.state.items.regolith??0,0);
 assert.doesNotThrow(()=>new Simulation(s.serialize(),s.buildings,config));
});
test('malformed event and health saves are rejected',()=>{const s=setup();s.state.entities.b1.health=101;assert.throws(()=>new Simulation(s.serialize(),s.buildings,config));s.state.entities.b1.health=100;s.state.hazards.nextStart=-1;assert.throws(()=>new Simulation(s.serialize(),s.buildings,config));});
