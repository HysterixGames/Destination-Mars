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
});

function constructionAtEdge(type='cable'){
 const deps=require('../src/networks.js'),ctx=vm.createContext({...deps});vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/construction.js'),'utf8')+'\nthis.System=ConstructionSystem',ctx);
 const c=Object.create(ctx.System.prototype);c.type=type;c.column=17;c.row=3;c.bridgeDirection='';
 c.scene={zone:{x:0,y:0},state:{zoneWidth:20,zoneHeight:15,tileWidth:32,tileHeight:32,connections:[],buildings:[]},
 screenBounds(z={x:0,y:0}){return {left:z.x*640+64,right:z.x*640+576,top:z.y*480+32,bottom:z.y*480+448};},simulation:{config:{costs:{[type]:{regolith:1}}}}};return c;
}
test('placing an isolated edge segment never generates or draws a phantom border connection',()=>{
 const c=constructionAtEdge();assert.equal(c.connectionTiles().length,1);assert.equal(c.placementCost(),1);
 c.scene.state.connections=c.connectionTiles();const g={clear(){return this;}};c.scene.add={graphics:()=>({setDepth:()=>g})};c.renderBuildingPorts=()=>{};
 const segments=[];c.drawNetworkSegments=(_,lines,kind)=>{if(kind==='cable')segments.push(...lines);};c.renderConnections();
 assert.equal(segments.length,1);assert.equal(segments[0][0],segments[0][2]);assert.equal(segments[0][1],segments[0][3]);
});
test('explicit bridges span both cropped margins and connect real world networks in either direction',()=>{
 const {buildNetworks}=require('../src/networks.js');
 for(const kind of ['cable','pipe','waterPipe']){
  const c=constructionAtEdge(kind);c.bridgeDirection='right';const cells=c.connectionTiles();assert.deepEqual(Array.from(cells,l=>l.column),[17,18,19,20,21,22]);assert.equal(c.placementCost(),6);
  c.scene.state.connections=Array.from(cells);c.scene.zone.x=1;c.column=22;c.bridgeDirection='left';assert.equal(c.connectionTiles().length,0);
  const buildings=kind==='cable'?[{id:'a',type:'solar',column:16,row:3},{id:'b',type:'battery',column:23,row:3}]:[{id:'a',type:'base',column:15,row:3},{id:'b',type:'base',column:23,row:3}];
  const network=buildNetworks(buildings,Array.from(cells))[kind];assert(network.byBuilding.get('a').includes('b'));
 }
});
