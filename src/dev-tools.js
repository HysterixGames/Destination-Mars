const DEV_LOGISTICS = typeof module !== 'undefined' && module.exports ? require('./networks.js') : { LOGISTICS, depositBounds, depositIsActive, rectsOverlap, buildingGroundBounds, resourceCapacity };
// Explicit test operations on canonical simulation state. No Phaser dependency.
const DevTools = {
    target(sim,id) {
        if(id==='player')return {stock:sim.state,items:sim.state.items,cap:DEV_LOGISTICS.LOGISTICS.player};
        const robot=sim.state.robots.find(r=>r.id===id);
        if(robot)return {stock:robot,items:robot.cargo,cap:{energyMilli:sim.config.excavator.batteryMilli,oxygenMilli:0,waterMilli:0,materials:sim.config.excavator.cargoCapacity,food:0}};
        const b=sim.byId.get(id);return b?{stock:sim.state.entities[id],items:sim.state.entities[id].items,cap:sim.capacity(b)}:null;
    },
    edit(sim,id,values) {
        const target=this.target(sim,id);if(!target)return false;
        const {stock,items,cap}=target;
        const clamp=(value,max)=>Math.max(0,Math.min(max,Math.floor(Number.isFinite(Number(value))?Number(value):0)));
        for(const resource of ['energy','oxygen','water'])if(cap[`${resource}Milli`]>0)stock[`${resource}Milli`]=clamp(Number(values[resource])*1000,cap[`${resource}Milli`]);
        let free=Math.max(0,cap.materials-Object.entries(items).reduce((n,[key,v])=>n+(!['food','regolith','sulfur'].includes(key)?v:0),0));
        for(const resource of ['regolith','sulfur']){const amount=clamp(values[resource],free);free-=amount;if(amount)items[resource]=amount;else delete items[resource];}
        if(cap.food){const food=clamp(values.food,cap.food);if(food)items.food=food;else delete items.food;}
        if(id!=='player')stock.health=clamp(values.health??stock.health??100,100);
        if(stock.homeId&&stock.health===0){stock.active=false;stock.forceReturn=false;stock.target=null;stock.work=0;stock.status='paused';stock.energyMilli=0;stock.cargo={};sim.fleet?.invalidate();}
        if(id==='player'&&stock.waterMilli>0)sim.state.dehydrationSteps=0;
        if(id==='player'&&(items.food??0)>0){sim.state.starvationSteps=0;sim.state.foodUseProgress=0;}
        sim.lastPower={};return true;
    },
    fill(sim,id,empty=false){const t=this.target(sim,id);if(!t)return false;const c=t.cap,n=empty?0:1;return this.edit(sim,id,{energy:c.energyMilli/1000*n,oxygen:c.oxygenMilli/1000*n,water:c.waterMilli/1000*n,regolith:Math.ceil(c.materials*0.7)*n,sulfur:Math.floor(c.materials*0.3)*n,food:c.food*n,health:t.stock.health??100});},
    setTime(sim,sol,hour,minute) {
        if(![sol,hour,minute].every(Number.isInteger)||sol<1||sol>1000000||hour<0||hour>23||minute<0||minute>59)return false;
        const ticks=Math.floor(((sol-1)+(hour*60+minute)/1440)*sim.config.solSteps)-sim.config.startOffsetSteps;
        if(ticks<0)return false;
        const shift=ticks-sim.state.ticks;sim.state.ticks=ticks;sim.state.accumulatorMs=0;sim.lastPower={};
        const h=sim.state.hazards;h.nextStart=Math.max(0,h.nextStart+shift);
        for(const key of ['event','last'])if(h[key]){if(h[key].start+shift<0)h[key]=null;else{h[key].start+=shift;h[key].end+=shift;}}
        for(const r of sim.state.robots)r.retryAt=Math.max(0,r.retryAt+shift);
        if(sim.fleet?.env.collection)sim.fleet.env.collection.lastRespawnTick=ticks;
        sim.fleet?.invalidate();return true;
    },
    trigger(sim,type,warning=true,volcanoId=null) {
        if(!['meteors','solar','eruption'].includes(type))return false;
        const start=sim.state.ticks+(warning?sim.hazards.config.warning:1);
        sim.state.hazards.event={type,forced:true,start,end:start+sim.hazards.config.duration,started:false,hits:0,volcanoId:type==='eruption'?volcanoId??sim.buildings.find(b=>b.type==='volcano')?.id??null:null};sim.state.hazards.nextStart=start;return true;
    },
    stopHazard(sim){sim.state.hazards.event=null;sim.state.hazards.last=null;sim.state.hazards.nextStart=sim.state.ticks+sim.hazards.config.interval;},
    repairAll(sim){for(const stock of Object.values(sim.state.entities))stock.health=100;for(const r of sim.state.robots)r.health=100;sim.lastPower={};},
    restoreDeposits(sim) {
        const env=sim.fleet?.env;if(!env)return false;
        const nodes=[...env.nodes,...(env.iceNodes??[])],g=DEV_LOGISTICS;
        for(const node of nodes){
            if((node.contamination??0)>=100)continue;
            const area=g.depositBounds(node);
            // A depleted record may now share space with a newer deposit or building.
            if(!g.depositIsActive(node)&&(
                nodes.some(other=>other!==node&&g.depositIsActive(other)&&g.rectsOverlap(area,g.depositBounds(other)))||
                sim.buildings.some(b=>g.rectsOverlap(area,g.buildingGroundBounds(b,1,1))||g.rectsOverlap(area,{x:b.column,y:b.row,width:g.resourceCapacity(b).width,height:g.resourceCapacity(b).height}))||
                sim.connections.some(c=>g.rectsOverlap(area,{x:c.column,y:c.row,width:1,height:1}))))continue;
            if(node.remainingMilli!==undefined)node.remainingMilli=sim.config.initialIceMilli*area.width**2;
            else{node.depleted=false;node.remaining=sim.config.excavator.regolithYield*area.width**2;}
        }
        sim.fleet.invalidate();return true;
    },
    spawnRobot(sim,homeId){
        const home=sim.byId.get(homeId);if(!home||home.type!=='storage'||!sim.fleet)return false;
        const previous=sim.state.items.regolith,paused=sim.paused;
        sim.state.items.regolith=sim.config.excavator.cost;sim.setPaused(false);
        try{return sim.fleet.create(homeId,{x:home.column,y:home.row-1});}
        finally{if(previous===undefined)delete sim.state.items.regolith;else sim.state.items.regolith=previous;sim.setPaused(paused);}
    },
    advance(sim,seconds){if(!Number.isInteger(seconds)||seconds<1||seconds>sim.config.solSteps*10)return false;const paused=sim.paused;sim.setPaused(false);try{sim.advance(seconds*1000);}finally{sim.setPaused(paused);}return true;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=DevTools;
