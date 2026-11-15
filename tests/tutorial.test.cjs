const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs'),vm=require('node:vm');
const {TUTORIAL_STEPS,validateTutorial,Tutorial}=require('../src/tutorial.js');
const {Simulation}=require('../src/simulation.js');
test('eight grouped chapters and checklists have English/French/Spanish text',()=>{
 const ctx=vm.createContext({document:{addEventListener(){}},localStorage:{getItem(){return null;}}});
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/i18n.js'),'utf8')+'\nthis.catalog=TRANSLATIONS',ctx);
 assert.equal(TUTORIAL_STEPS.length,8);
 for(const step of TUTORIAL_STEPS)for(const suffix of ['title','goal','help']){
  const key=`tutorial.${step.id}.${suffix}`;assert.ok(ctx.catalog[key],key);assert.equal(ctx.catalog[key].length,3);assert.ok(ctx.catalog[key].every(s=>s.length>0));
 }
 for(const [key,values] of Object.entries(ctx.catalog))if(key.startsWith('tutorial.check.'))assert.ok(values.length===3&&values.every(s=>s.length>0));
});
const guide=(sim,chapter,events={})=>{
 const t=Object.create(Tutorial.prototype);t.state={version:2,status:'active',step:TUTORIAL_STEPS.findIndex(s=>s.id===chapter),chapter,events,stepTick:0};
 t.scene={simulation:sim,inventory:{dialog:{open:false}},collection:{nodes:[]}};return t;
};
test('network chapter validates a single shared receiver, not unrelated connections',()=>{
 const world=[{id:'b1',type:'base',column:0,row:0},{id:'b2',type:'solar',column:4,row:0},{id:'b3',type:'oxygenGenerator',column:4,row:2}];
 const sim=new Simulation(undefined,world),t=guide(sim,'networks');sim.state.entities.b3.waterMilli=2000;assert.equal(t.achieved(),false);
 sim.setWorld(world,[{type:'cable',column:2,row:0},{type:'cable',column:3,row:0},{type:'cable',column:4,row:1}]);assert.equal(t.achieved(),false);
 sim.setWorld(world,[...sim.connections,{type:'pipe',column:2,row:1},{type:'pipe',column:3,row:1},{type:'pipe',column:4,row:1}]);assert.equal(t.achieved(),true);
});
test('real grouped evidence is required; no full charge/harvest wait is imposed',()=>{
 const sim=new Simulation();const operate=guide(sim,'operate');assert.equal(operate.freezeTime,true);operate.exerciseRunning=true;assert.equal(operate.freezeTime,false);
 assert.equal(operate.achieved(),false);operate.state.events.oxygenProduced=1;operate.state.events.refilled=1;assert.equal(operate.achieved(),true);
 const robot=guide(sim,'excavators');assert.equal(robot.readyForExercise(),false);
 sim.state.robots.push({energyMilli:2000,cargo:{}});assert.equal(robot.readyForExercise(),true);robot.observe();assert.equal(robot.achieved(),true);
 const crop={id:'b1',type:'greenhouse',column:0,row:0},solar={id:'b2',type:'solar',column:2,row:0};sim.setWorld([crop,solar]);
 const growth=guide(sim,'greenhouse');assert.equal(growth.achieved(),false);sim.state.entities.b1.growth=1000;assert.equal(growth.achieved(),false);growth.state.events.waterPumped=1;sim.state.waterMilli=1000;assert.equal(growth.achieved(),true);
});
test('legacy progress migrates to grouped chapters without restarting or reactivating finished guides',()=>{
 const old={version:1,status:'active',step:10,events:{inventory:1,refilled:1},origin:{x:100,y:100},stepTick:3};
 const migrated=validateTutorial(old);assert.equal(migrated.version,2);assert.equal(migrated.chapter,'operate');assert.equal(migrated.step,2);assert.equal(old.version,1);
 for(const step of [19,25,29,30])assert.equal(validateTutorial({...old,step}).chapter,'excavators');
 for(const status of ['completed','skipped'])assert.equal(validateTutorial({...old,status,step:30}).status,status);
 const v2=validateTutorial({...migrated,step:0,chapter:'greenhouse'});assert.equal(v2.step,6);
 assert.equal(validateTutorial(undefined),undefined);assert.throws(()=>validateTutorial({...old,step:100}));assert.throws(()=>validateTutorial({...old,events:{harvest:-1}}));
 assert.throws(()=>validateTutorial({...migrated,chapter:'unknown'}));
});
