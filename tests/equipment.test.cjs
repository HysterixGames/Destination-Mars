const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
const {Simulation,SIMULATION_CONFIG}=require('../src/simulation.js');const deps=require('../src/networks.js');
function environment(){const context=vm.createContext({Simulation,SIMULATION_CONFIG,...deps});for(const file of ['inventory.js','collection.js','construction.js','logistics-save.js','save-game.js'])vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src',file),'utf8'),context);return context;}
function oldSave(){return {version:1,zoneWidth:20,zoneHeight:15,tileWidth:32,tileHeight:32,zone:{x:1,y:0},player:{x:320,y:240,facing:'down'},terrain:Array.from({length:30},()=>Array(60).fill(3)),buildings:[{type:'storage',column:22,row:2}],inventory:{regolith:500},starterRegolithGranted:true,simulation:{version:1,energyMilli:400000,oxygenMilli:300000,ticks:10,accumulatorMs:250,food:50,foodUseProgress:3,starvationSteps:0}};}
test('v1 migration preserves every resource, names, terrain and clocks; v2 validation rejects corruption',()=>{
 const ctx=environment(),old=oldSave(),before=JSON.stringify(old),s=ctx.validateGame(old);
 assert.equal(JSON.stringify(old),before);assert.equal(s.version,2);assert.equal(s.buildings[0].type,'base');assert.equal(s.simulation.accumulatorMs,250);
 let e=0,o=s.simulation.oxygenMilli,reg=s.simulation.items.regolith??0,food=s.simulation.items.food??0;
 for(const stock of Object.values(s.simulation.entities)){e+=stock.energyMilli;o+=stock.oxygenMilli;reg+=stock.items.regolith??0;food+=stock.items.food??0;}
 assert.equal(e,400000);assert.equal(o,300000);assert.equal(reg,500);assert.equal(food,50);
 assert.ok(s.buildings.some(b=>b.type==='recovery'));assert.equal(JSON.stringify(ctx.validateGame(JSON.parse(JSON.stringify(s)))),JSON.stringify(s));
 assert.throws(()=>ctx.validateGame({...old,simulation:{...old.simulation,energyMilli:-1}}));
 const corrupt=JSON.parse(JSON.stringify(s));corrupt.simulation.entities.b1.energyMilli=100001;assert.throws(()=>ctx.validateGame(corrupt));
 const bad=JSON.parse(JSON.stringify(s));bad.connections=[{type:'cable',column:1,row:1},{type:'cable',column:1,row:1}];assert.throws(()=>ctx.validateGame(bad));
});
test('new game starts with supplies in the lander and one-time arrival supplement preserves old supplies',()=>{
 const ctx=environment(),fresh=oldSave();delete fresh.simulation;fresh.inventory={};fresh.buildings=[];fresh.starterRegolithGranted=false;
 const s=ctx.initializeLogistics(fresh,true);const lander=s.buildings.find(b=>b.type==='lander');const stock=s.simulation.entities[lander.id];
 assert.equal(s.simulation.items.regolith,undefined);assert.equal(s.simulation.items.food,6);assert.equal(stock.items.food,30);assert.equal(stock.items.regolith,100);
 assert.equal(stock.energyMilli,160000);assert.equal(stock.oxygenMilli,180000);assert.equal(s.simulation.entities.b1.energyMilli,0);
 const oldWorld=ctx.validateGame(oldSave()),before=JSON.stringify(oldWorld.simulation.entities);ctx.ensureLander(oldWorld);
 assert.equal(oldWorld.buildings.filter(b=>b.type==='lander').length,1);const oldLander=oldWorld.buildings.find(b=>b.type==='lander');assert.equal(oldWorld.simulation.entities[oldLander.id].energyMilli,80000);
 const entities={...oldWorld.simulation.entities};delete entities[oldLander.id];assert.equal(JSON.stringify(entities),before);const packed=JSON.stringify(oldWorld.simulation);ctx.ensureLander(oldWorld);assert.equal(JSON.stringify(oldWorld.simulation),packed);assert.equal(oldWorld.buildings.filter(b=>b.type==='lander').length,1);
 const dead=oldSave();dead.simulation.oxygenMilli=0;assert.equal(new Simulation(ctx.validateGame(dead).simulation,ctx.validateGame(dead).buildings).isDead(),true);
});

test('smaller bases preserve legacy v2 overflow without mutating or losing resources',()=>{
 const ctx=environment(),world=oldSave();delete world.simulation;world.inventory={};world.buildings=[];world.starterRegolithGranted=false;
 const state=ctx.initializeLogistics(world,true),base=state.buildings.find(b=>b.type==='base');
 state.simulation.entities[base.id].items={regolith:180,sulfur:20,food:40};
 const original=JSON.stringify(state),upgraded=ctx.validateGame(state);
 assert.equal(JSON.stringify(state),original);assert.equal(upgraded.capacityMigration,1);
 assert.equal(deps.materialCount(upgraded.simulation.entities[base.id].items),20);
 assert.equal(upgraded.simulation.entities[base.id].items.food,6);
 const sum=(save,key)=>Object.values(save.simulation.entities).reduce((n,e)=>n+(e.items[key]??0),save.simulation.items[key]??0);
 for(const key of ['regolith','sulfur','food'])assert.equal(sum(upgraded,key),sum(state,key));
 assert.ok(upgraded.buildings.some(b=>b.type==='recovery'));
});

test('backpack cap migrates old 80-item loads without losing materials or repeating transfers',()=>{
 const ctx=environment(),world=oldSave();delete world.simulation;world.inventory={};world.buildings=[];
 const state=ctx.initializeLogistics(world,true);state.simulation.items={regolith:70,sulfur:10,food:6};
 const total=s=>Object.values(s.simulation.entities).reduce((n,e)=>n+deps.materialCount(e.items),deps.materialCount(s.simulation.items));
 const before=JSON.stringify(state),migrated=ctx.validateGame(state);
 assert.equal(deps.LOGISTICS.player.materials,50);assert.equal(deps.materialCount(migrated.simulation.items),50);
 assert.equal(migrated.simulation.items.food,6);assert.equal(total(migrated),total(state));assert.equal(JSON.stringify(state),before);
 assert.deepEqual(ctx.validateGame(migrated),migrated);
});
