const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {resourceCapacity,buildingGroundBounds}=require('../src/networks.js');
test('large touching buildings use one direct coupling and two compact terminals per service',()=>{
 const context=vm.createContext({resourceCapacity,buildingGroundBounds,worldDepth:y=>1+y/100000});vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/construction.js'),'utf8')+'\nthis.System=ConstructionSystem',context);
 const buildings=[{id:'b1',type:'greenhouse',column:0,row:0},{id:'b2',type:'lander',column:2,row:0}];
 const terminals=[],segments=[];const graphics={setDepth(){return this},fillStyle(){return this},fillRect(...args){terminals.push(args);return this}};
 const instance=Object.create(context.System.prototype);instance.scene={state:{buildings,tileWidth:32,tileHeight:32},simulation:{group:()=>['b1','b2']}};instance.scene.add={graphics:()=>graphics};instance.portSprites=[];instance.portGraphics=graphics;instance.drawNetworkSegments=(_,s)=>segments.push(...s);
 instance.renderBuildingPorts('cable',new Set(['0,0','1,0','0,1','1,1','2,0','3,0','2,1','3,1']));
 assert.equal(terminals.filter(r=>r[2]===8).length,2);assert.equal(segments.length,3);
 assert(segments.every(s=>s[1]===segments[0][1]&&s[3]===s[1]));
 assert.equal(instance.touchingCablePlan(buildings[0]).length,0);
});
