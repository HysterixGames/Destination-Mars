const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function context(sdk,url='https://example.org',referrer=''){
 const local=new Map(),data=new Map(),events=[];
 const storage=map=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 const c=vm.createContext({window:{CrazyGames:sdk?{SDK:sdk}:undefined},location:{href:url,search:new URL(url).search},document:{referrer},URL,URLSearchParams,localStorage:storage(local),console});
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/platform.js'),'utf8')+'\nthis.platform=Platform',c);return {p:c.platform,local,data,events,storage};
}
test('standalone and disabled SDK retain local storage and do not activate platform events',async()=>{
 const a=context();await a.p.init();a.p.storage.setItem('save','local');assert.equal(a.local.get('save'),'local');assert.equal(a.p.active,false);
 const b=context({init:async()=>{},environment:'disabled'});await b.p.init();assert.equal(b.p.active,false);b.p.storage.setItem('x','y');assert.equal(b.local.get('x'),'y');
});
test('CrazyGames uses only SDK Data and deduplicates unchanged writes',async()=>{
 const data=new Map(),events=[];let writes=0;
 const sdk={init:async()=>{},environment:'crazygames',data:{getItem:k=>data.get(k)??null,setItem:(k,v)=>{writes++;data.set(k,v);},removeItem:k=>data.delete(k)},game:{loadingStart:()=>events.push('load'),gameplayStart:()=>events.push('start'),gameplayStop:()=>events.push('stop')}};
 const {p,local}=context(sdk);await p.init();p.storage.setItem('save','cloud');p.storage.setItem('save','cloud');assert.equal(writes,1);assert.equal(local.size,0);assert.equal(p.storage.getItem('save'),'cloud');p.gameplay(true);p.gameplay(true);p.gameplay(false);assert.deepEqual(events,['load','start','stop']);p.storage.removeItem('save');assert.equal(data.size,0);
});
test('portal initialization/Data failures never fall back to a different local mission',async()=>{
 const a=context(undefined,'https://games.crazygames.com/game');await assert.rejects(a.p.init());assert.equal(a.p.storage,null);
 const b=context({init:async()=>{throw Error('offline');},environment:'crazygames'});await assert.rejects(b.p.init());assert.equal(b.p.storage,null);
 const c=context({init:async()=>{},environment:'crazygames',data:{getItem(){throw Error('disabled');}}});await assert.rejects(c.p.init());assert.equal(c.p.storage,null);
});
test('each startup reads the currently selected account data rather than standalone progress',async()=>{
 let account='alice';const saves={alice:'mission-a',bob:'mission-b'},sdk={init:async()=>{},environment:'crazygames',data:{getItem:()=>saves[account]},game:{}};
 const first=context(sdk);first.local.set('save','unrelated');await first.p.init();assert.equal(first.p.storage.getItem('save'),'mission-a');account='bob';const next=context(sdk);await next.p.init();assert.equal(next.p.storage.getItem('save'),'mission-b');
});
