const {test}=require('node:test'),assert=require('node:assert/strict');
const {Simulation,SIMULATION_CONFIG}=require('../src/simulation');
const {INDUSTRY_CONFIG}=require('../src/industry');
const config={...SIMULATION_CONFIG,oxygenUsePerStep:0,waterUsePerStep:0,foodUseSteps:100000,solSteps:100000,startOffsetSteps:25000,industry:{...INDUSTRY_CONFIG,wearInterval:10000}};
test('panels accumulate dust and require an explicit nearby cleaning with real network oxygen',()=>{
 const s=new Simulation(undefined,[{id:'b1',type:'solar',column:0,row:0},{id:'b2',type:'base',column:1,row:0}],config);
 s.advance(30000);assert.equal(s.state.entities.b1.dust,1);assert.equal(s.state.entities.b1.health,undefined);
 assert.equal(s.industry.clean('b1',{x:.5,y:.5}),false);s.state.entities.b2.oxygenMilli=6000;
 assert.equal(s.industry.clean('b1',{x:50,y:50}),false);assert(s.industry.clean('b1',{x:.5,y:.5}));assert.equal(s.state.entities.b2.oxygenMilli,1000);assert.equal(s.state.entities.b1.dust,0);
});
test('sulfur is required for every crop, waste conserves capacity and damaged greenhouses still finish crops',()=>{
 const s=new Simulation(undefined,[{id:'b1',type:'greenhouse',column:3,row:2},{id:'b2',type:'solar',column:2,row:2}],config);
 s.advance(1000);assert.equal(s.state.entities.b1.growth,0);s.state.entities.b1.items.sulfur=1;s.state.entities.b1.health=98;
 s.advance(65000);assert.equal(s.state.entities.b1.items.food,6);assert.equal(s.state.entities.b1.items.sulfur,0);assert.equal(s.state.entities.b1.items.waste,2);assert.equal(s.state.entities.b1.growth,0);
 const r=new Simulation(s.serialize(),s.buildings,config);assert.deepEqual(r.state,s.state);
});
test('only greenhouse structure wears; pause freezes aging and repairs debit carried regolith',()=>{
 const s=new Simulation(undefined,[{id:'b1',type:'greenhouse',column:3,row:2},{id:'b2',type:'battery',column:8,row:2}]);s.invulnerable=true;
 s.advance(120000);assert.equal(s.state.entities.b1.health,98);assert.equal(s.state.entities.b2.health,undefined);s.setPaused(true);const saved=s.serialize();s.advance(120000);assert.deepEqual(s.serialize(),saved);s.setPaused(false);
 const before=s.state.items.regolith;assert(s.hazards.repair('b1',{x:4,y:4}));assert.equal(s.state.entities.b1.health,100);assert.equal(s.state.items.regolith,before-1);
});
test('powered drilling debits finite volcano sulfur and deposits it in connected storage; destruction stops extraction',()=>{
 const world=[{id:'b1',type:'volcano',column:9,row:10},{id:'b2',type:'drill',column:9,row:12},{id:'b3',type:'storage',column:11,row:12},{id:'b4',type:'solar',column:8,row:12}];
 const s=new Simulation(undefined,world,config);s.state.entities.b1.items.sulfur=10;s.advance(10000);assert.equal(s.state.entities.b3.items.sulfur,2);assert.equal(s.state.entities.b1.items.sulfur,8);
 s.state.entities.b2.health=0;s.advance(10000);assert.equal(s.state.entities.b3.items.sulfur,2);
});
test('transport rovers move canonical waste to a player-selected dump without duplicating it',()=>{
 const world=[{id:'b1',type:'storage',column:5,row:5},{id:'b2',type:'solar',column:4,row:5},{id:'b3',type:'greenhouse',column:12,row:4},{id:'b4',type:'wasteSite',column:3,row:10}];
 const s=new Simulation(undefined,world,config);s.attachEnvironment({width:20,height:15,nodes:[]});s.state.entities.b3.items.waste=10;
 assert(s.fleet.create('b1',{x:5,y:4}));const r=s.state.robots[0];r.mode='transport';assert(s.industry.programTransport(r.id,{source:'b3',destination:'b4',resource:'waste'},{x:5,y:4}));
 s.advance(150000);assert.equal(s.state.entities.b4.items.waste,10);assert.equal(s.state.entities.b3.items.waste,undefined);assert.equal(r.cargo.waste,undefined);assert(r.energyMilli<=60000);assert.doesNotThrow(()=>new Simulation(s.serialize(),world,config));
});
test('nearby waste gradually contaminates ice and mines, which remain unusable after regrowth',()=>{
 const s=new Simulation(undefined,[{id:'b1',type:'wasteSite',column:4,row:4}],config);s.state.entities.b1.items.waste=10;
 const n={column:6,row:4,zoneX:0,zoneY:0,size:1,remaining:10,depleted:false},ice={column:4,row:6,size:1,remainingMilli:200000};
 const field={nodes:[n],lastRespawnTick:0};s.attachEnvironment({width:20,height:15,zoneWidth:20,zoneHeight:15,nodes:[n],iceNodes:[ice],collection:field,collectionConfig:{respawnSteps:30,maxActiveDeposits:12}});
 s.advance(300000);assert.equal(n.contamination,100);assert.equal(n.depleted,true);assert.equal(ice.remainingMilli,0);s.advance(60000);assert.equal(n.depleted,true);
});
test('eruption damages the drill and volcanic storage and both can be repaired',()=>{
 const world=[{id:'b1',type:'volcano',column:9,row:8},{id:'b2',type:'drill',column:9,row:10},{id:'b3',type:'storage',column:11,row:10}];const s=new Simulation(undefined,world,config);s.attachEnvironment({width:20,height:20,nodes:[]});
 require('../src/dev-tools').trigger(s,'eruption',false,'b1');s.advance(8000);assert.equal(s.state.entities.b2.health,0);assert.equal(s.state.entities.b3.health,0);assert(s.hazards.repair('b2',{x:9,y:11}));assert.equal(s.state.entities.b2.health,100);
});
test('legacy sulfur programs recall without losing batteries or cargo',()=>{
 const world=[{id:'b1',type:'storage',column:5,row:5},{id:'b2',type:'volcano',column:12,row:8}],s=new Simulation(undefined,world,config);s.attachEnvironment({width:20,height:20,nodes:[]});assert(s.fleet.create('b1',{x:5,y:4}));
 const robot=s.state.robots[0];robot.mode='sulfur';robot.cargo={sulfur:5};robot.energyMilli=30000;robot.target={kind:'sulfur',id:'b2'};robot.work=2;
 const restored=new Simulation(s.serialize(),world,config),r=restored.state.robots[0];assert.equal(r.mode,'regolith');assert.equal(r.forceReturn,true);assert.equal(r.target,null);assert.equal(r.energyMilli,30000);assert.equal(r.cargo.sulfur,5);
});
test('mid-trip transport reload preserves route, cargo and resource conservation',()=>{
 const world=[{id:'b1',type:'storage',column:5,row:5},{id:'b2',type:'solar',column:4,row:5},{id:'b3',type:'greenhouse',column:12,row:4},{id:'b4',type:'wasteSite',column:3,row:10}];
 const s=new Simulation(undefined,world,config);s.attachEnvironment({width:20,height:15,nodes:[]});s.state.entities.b3.items.waste=10;s.fleet.create('b1',{x:5,y:4});s.state.robots[0].mode='transport';s.industry.programTransport('r1',{source:'b3',destination:'b4',resource:'waste'},{x:5,y:4});
 for(let i=0;i<100&&!s.state.robots[0].cargo.waste;i++)s.advance(1000);assert.equal(s.state.robots[0].cargo.waste,10);
 const loaded=new Simulation(s.serialize(),world,config);loaded.attachEnvironment({width:20,height:15,nodes:[]});s.advance(100000);loaded.advance(100000);
 assert.deepEqual(loaded.state.entities,s.state.entities);assert.equal(loaded.state.entities.b4.items.waste,10);assert.equal(loaded.fleet.cargo(loaded.state.robots[0]),0);
});
test('transport can pick sulfur directly from a drill buffer without duplicating local storage output',()=>{
 const world=[{id:'b1',type:'volcano',column:9,row:7},{id:'b2',type:'drill',column:9,row:9},{id:'b3',type:'storage',column:11,row:9},{id:'b4',type:'solar',column:8,row:9},{id:'b5',type:'storage',column:2,row:3}];
 const s=new Simulation(undefined,world,config);s.attachEnvironment({width:25,height:20,nodes:[]});s.state.entities.b1.items.sulfur=10;
 assert(s.fleet.create('b3',{x:12,y:11}));const r=s.state.robots[0];r.mode='transport';
 assert(s.industry.programTransport(r.id,{source:'b2',destination:'b5',resource:'sulfur'},{x:12,y:11}));
 s.advance(10000);assert.equal(s.state.entities.b2.items.sulfur,2);assert.equal(s.state.entities.b3.items.sulfur,undefined);
 const loaded=new Simulation(s.serialize(),world,config);loaded.attachEnvironment({width:25,height:20,nodes:[]});loaded.advance(150000);
 assert((loaded.state.entities.b5.items.sulfur??0)>0);assert.equal(loaded.state.entities.b3.items.sulfur,undefined);
 const total=Object.values(loaded.state.entities).reduce((n,e)=>n+(e.items.sulfur??0),0)+(loaded.state.robots[0].cargo.sulfur??0);
 assert(total<=10+5*Math.floor(160/30));assert(loaded.state.entities.b2.items.sulfur<=20);
});
