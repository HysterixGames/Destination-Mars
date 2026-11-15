// Accelerated fictional events, not a forecast or physical Mars hazard model.
const HAZARD_CONFIG = { firstDelay:180, interval:240, warning:30, duration:18, pulse:6,
    panelDamage:35, solarDamage:5, eruptionDamage:60, eruptionRadius:6, health:100 };
class HazardSystem {
    constructor(sim) {
        this.sim=sim;this.config=sim.config.hazards ?? HAZARD_CONFIG;
        sim.state.hazards ??= {version:1,nextStart:sim.state.ticks+this.config.firstDelay,sequence:0,event:null,last:null};
    }
    static validate(state) {
        if (state===undefined) return;
        const integer=v=>Number.isSafeInteger(v)&&v>=0;
        if (!state||state.version!==1||!integer(state.nextStart)||!integer(state.sequence)) throw new Error('Invalid hazards');
        for (const e of [state.event,state.last]) if (e!==null && (!e||!['meteors','solar','eruption'].includes(e.type)||!integer(e.start)||!integer(e.end)||e.end<=e.start||typeof e.started!=='boolean'||!integer(e.hits)||e.volcanoId!==null&&typeof e.volcanoId!=='string')) throw new Error('Invalid hazard event');
    }
    docked(robot) {
        const home=this.sim.byId.get(robot.homeId),size=home&&this.sim.capacity(home);
        if (!size) return false;
        return robot.x>=home.column-1&&robot.x<=home.column+size.width&&robot.y>=home.row-1&&robot.y<=home.row+size.height&&
            !(robot.x<home.column&&robot.y<home.row)&&!(robot.x<home.column&&robot.y>=home.row+size.height)&&
            !(robot.x>=home.column+size.width&&robot.y<home.row)&&!(robot.x>=home.column+size.width&&robot.y>=home.row+size.height);
    }
    damageRobot(robot,amount) {
        const before=robot.health??100;if(!before)return false;
        robot.health=Math.max(0,before-amount);
        if(!robot.health){robot.active=false;robot.forceReturn=false;robot.target=null;robot.work=0;robot.status='paused';robot.energyMilli=0;robot.cargo={};this.sim.fleet?.invalidate();}
        return true;
    }
    step() {
        const s=this.sim.state,h=s.hazards,c=this.config,t=s.ticks+1;
        if(!h.event&&t>=h.nextStart-c.warning){
            const volcanoes=this.sim.buildings.filter(b=>b.type==='volcano');
            const type=['meteors','solar','eruption'][h.sequence%3];
            h.event={type,start:h.nextStart,end:h.nextStart+c.duration,started:false,hits:0,
                volcanoId:type==='eruption'?(volcanoes[Math.floor(h.sequence/3)%Math.max(1,volcanoes.length)]?.id??null):null};
        }
        const e=h.event;if(!e||t<e.start)return;
        if(!e.started){e.started=true;
            if(e.type==='meteors'){
                const panels=this.sim.buildings.filter(b=>b.type==='solar'&&b.enabled!==false).sort((a,b)=>a.id.localeCompare(b.id));
                panels.forEach((b,index)=>{if(index%2!==h.sequence%2&&panels.length>1)return;const stock=s.entities[b.id];stock.health=Math.max(0,(stock.health??100)-c.panelDamage);e.hits++;});
            }
        }
        if((t-e.start)%c.pulse===0&&t<e.end)for(const robot of s.robots){
            if(this.docked(robot))continue;
            if(e.type==='solar'&&this.damageRobot(robot,c.solarDamage))e.hits++;
            const volcano=this.sim.byId.get(e.volcanoId);
            if(e.type==='eruption'&&volcano&&Math.hypot(robot.x-volcano.column,robot.y-volcano.row)<=c.eruptionRadius&&this.damageRobot(robot,c.eruptionDamage))e.hits++;
        }
        if(t>=e.end){h.last=e;h.event=null;h.sequence++;h.nextStart=e.end+c.interval;}
    }
    repairCost(target){const health=target.health??100;return Math.ceil((100-health)/10)+(health===0&&target.homeId?20:0);}
    repair(id,position){
        const sim=this.sim,robot=sim.state.robots.find(r=>r.id===id),b=sim.byId.get(id),target=robot??(b?.type==='solar'?sim.state.entities[id]:null);
        if(!target||sim.paused||sim.isDead()||!position)return false;
        const nearby=robot?Math.hypot(position.x-(robot.x+0.5),position.y-(robot.y+0.5))<=1.5:sim.inRange(id,position);
        const cost=this.repairCost(target);
        if(!nearby||!cost||(sim.state.items.regolith??0)<cost)return false;
        sim.state.items.regolith-=cost;if(!sim.state.items.regolith)delete sim.state.items.regolith;
        target.health=100;sim.lastPower={};return true;
    }
    recall(){for(const r of this.sim.state.robots)if((r.health??100)>0){r.forceReturn=true;r.active=false;r.target=null;r.work=0;}this.sim.fleet?.invalidate();}
}
if(typeof module!=='undefined'&&module.exports)module.exports={HazardSystem,HAZARD_CONFIG};
