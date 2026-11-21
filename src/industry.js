// Accelerated game balance, not a physical compressed-gas or contamination model.
const INDUSTRY_CONFIG = { dustInterval:30, maxDust:80, cleanOxygenMilli:5000,
    wearInterval:120, greenhouseWear:2, sulfurPerCrop:1, wastePerCrop:2,
    drillPower:1000, drillInterval:10, drillYield:2, drillRange:3,
    pollutionRadius:4, contaminationInterval:30, contaminationLimit:100,
    dumpHabitatDistance:6, wasteCapacity:40 };
class Industry {
    constructor(sim){this.sim=sim;this.config=sim.config.industry??INDUSTRY_CONFIG;}
    solarOutput(stock){return Math.floor(this.sim.config.solarEnergyPerStep*(stock.health??100)/100*(100-(stock.dust??0))/100);}
    volcanoFor(b){const sim=this.sim,c=this.config;return sim.buildings.find(v=>v.type==='volcano'&&
        b.row>=v.row+1&&Math.hypot(b.column-v.column,b.row-v.row)<=c.drillRange+1);}
    clean(id,position){const s=this.sim,b=s.byId.get(id);if(s.paused||s.isDead()||b?.type!=='solar'||!s.inRange(id,position)||!(s.state.entities[id].dust>0))return false;
        const gas=s.group(id,'pipe');if(s.total(gas,'oxygenMilli')<this.config.cleanOxygenMilli)return false;
        s.moveReserve(gas,'oxygenMilli',this.config.cleanOxygenMilli);s.state.entities[id].dust=0;s.lastPower={};return true;}
    step(spend){const sim=this.sim,c=this.config,t=sim.state.ticks+1;
        for(const b of sim.buildings){const stock=sim.state.entities[b.id];
            if(b.type==='solar'&&t%c.dustInterval===0)stock.dust=Math.min(c.maxDust,(stock.dust??0)+1);
            if(b.type==='greenhouse'&&t%c.wearInterval===0)stock.health=Math.max(0,(stock.health??100)-c.greenhouseWear);
            if(b.type==='drill'&&b.enabled!==false&&(stock.health??100)>0){
                const volcano=this.volcanoFor(b),stores=sim.group(b.id,'cable').filter(id=>sim.byId.get(id).type==='storage'&&Math.hypot(sim.byId.get(id).column-b.column,sim.byId.get(id).row-b.row)<=c.drillRange&&(sim.state.entities[id].health??100)>0);
                if(!volcano||!stores.length)continue;
                const source=sim.state.entities[volcano.id].items;
                // Assigned transport routes reserve production in the drill's own buffer.
                const direct=sim.state.robots.some(r=>r.mode==='transport'&&r.route?.source===b.id);
                const storageRoom=stores.reduce((n,id)=>n+sim.capacity(sim.byId.get(id)).materials-sim.materialCount(sim.state.entities[id].items),0);
                const room=Math.min(sim.capacity(b).materials-sim.materialCount(stock.items),direct?Infinity:storageRoom);
                if(!(source.sulfur>0)||room<=0)continue;
                const power=spend(b.id,c.drillPower,false);if(power<c.drillPower)continue;
                stock.drillProgress=(stock.drillProgress??0)+1;
                if(stock.drillProgress<c.drillInterval)continue;
                let quantity=Math.min(c.drillYield,source.sulfur,room);source.sulfur-=quantity;stock.drillProgress=0;
                stock.items.sulfur=(stock.items.sulfur??0)+quantity;
                if(!direct)for(const id of stores){const items=sim.state.entities[id].items,amount=Math.min(quantity,sim.capacity(sim.byId.get(id)).materials-sim.materialCount(items));if(amount){items.sulfur=(items.sulfur??0)+amount;stock.items.sulfur-=amount;}quantity-=amount;}

            }
        }
        if(t%c.contaminationInterval===0)for(const n of [...(sim.fleet?.env.nodes??[]),...(sim.fleet?.env.iceNodes??[])]){
            const exposure=sim.buildings.filter(b=>b.type==='wasteSite'&&(sim.state.entities[b.id].items.waste??0)>0&&Math.hypot(b.column-n.column,b.row-n.row)<=c.pollutionRadius+(n.size??1)/2)
                .reduce((sum,b)=>sum+Math.min(10,sim.state.entities[b.id].items.waste),0);
            if(exposure)n.contamination=Math.min(c.contaminationLimit,(n.contamination??0)+exposure);
            if(n.contamination>=c.contaminationLimit){if(n.remainingMilli!==undefined)n.remainingMilli=0;else{n.remaining=0;n.depleted=true;}sim.fleet?.invalidate();}
        }
    }
    transport(robot,spend){const sim=this.sim,fleet=sim.fleet,home=sim.byId.get(robot.homeId),route=robot.route;
        const homeGoals=new Map(fleet.perimeter(home).map(k=>[k,true]));
        if(robot.forceReturn||!robot.active){if(robot.forceReturn&&fleet.move(robot,homeGoals,'return'))fleet.dock(robot,home,spend);else if(homeGoals.has(fleet.key(robot.x,robot.y)))fleet.dock(robot,home,spend);else robot.status='paused';return;}
        if(!route||!sim.byId.has(route.source)||!sim.byId.has(route.destination)){robot.status='noSource';return;}
        const carrying=fleet.cargo(robot)>0,target=sim.byId.get(carrying?route.destination:route.source);
        const goals=new Map(fleet.perimeter(target).map(k=>[k,true]));
        if(!carrying&&homeGoals.has(fleet.key(robot.x,robot.y))&&robot.energyMilli<sim.config.excavator.batteryMilli){fleet.dock(robot,home,spend);return;}
        const onward=fleet.path(robot,goals),back=onward&&fleet.path({x:onward.goal%fleet.env.width,y:Math.floor(onward.goal/fleet.env.width)},homeGoals);
        if(!onward||!back){robot.status='blocked';return;}
        if(!carrying){const destination=sim.byId.get(route.destination),destGoals=new Map(fleet.perimeter(destination).map(k=>[k,true]));
            const leg=fleet.path({x:onward.goal%fleet.env.width,y:Math.floor(onward.goal/fleet.env.width)},destGoals);
            const last=leg&&fleet.path({x:leg.goal%fleet.env.width,y:Math.floor(leg.goal/fleet.env.width)},homeGoals);
            if(!leg||!last||(onward.path.length+leg.path.length+last.path.length)*sim.config.excavator.moveEnergy+sim.config.excavator.reserveEnergy>robot.energyMilli){robot.forceReturn=true;return;}
        }
        if(robot.energyMilli<(onward.path.length+back.path.length)*sim.config.excavator.moveEnergy){robot.forceReturn=true;return;}
        if(!fleet.move(robot,goals,carrying?'return':'travel'))return;
        const source=carrying?robot.cargo:sim.state.entities[route.source].items,dest=carrying?sim.state.entities[route.destination].items:robot.cargo;
        const free=carrying?(route.resource==='food'?sim.capacity(target).food-(dest.food??0):sim.capacity(target).materials-sim.materialCount(dest)):sim.config.excavator.cargoCapacity-fleet.cargo(robot);
        const amount=Math.max(0,Math.min(source[route.resource]??0,free));
        if(amount){source[route.resource]-=amount;if(!source[route.resource])delete source[route.resource];dest[route.resource]=(dest[route.resource]??0)+amount;}
        robot.status=amount?'seeking':carrying?'full':'noSource';fleet.paths.delete(robot.id);
        if(carrying&&!fleet.cargo(robot))robot.forceReturn=true;
    }
    programTransport(id,route,position){if(!route||typeof route!=='object')return false;const s=this.sim,r=s.state.robots.find(r=>r.id===id),source=s.byId.get(route.source),dest=s.byId.get(route.destination);
        if(!r||r.mode!=='transport'||s.paused||s.isDead()||!s.inRange(r.homeId,position)||s.fleet.cargo(r)||!source||!dest||source.id===dest.id||source.type==='volcano'||dest.type==='volcano'||!['regolith','sulfur','food','waste'].includes(route.resource)||
            (route.resource==='food'?s.capacity(dest).food:s.capacity(dest).materials)<=0||(route.resource==='waste'&&dest.type!=='wasteSite'))return false;
        r.route={source:source.id,destination:dest.id,resource:route.resource};r.forceReturn=true;r.active=true;r.target=null;s.fleet.invalidate();return true;}
}
if(typeof module!=='undefined'&&module.exports)module.exports={Industry,INDUSTRY_CONFIG};
