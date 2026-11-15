const HazardGround=typeof module!=='undefined'&&module.exports?require('./networks.js').buildingGroundBounds:buildingGroundBounds;
// Accelerated fictional events, not a forecast or physical Mars hazard model.
const HAZARD_CONFIG = { protectedSols:3, firstDelay:180, interval:240, warning:30, duration:18, pulse:6,
    panelDamage:35, solarDamage:5, eruptionDamage:60, eruptionRadius:6, health:100, forecastMiss:0.2, forecastFalseAlarm:0.2 };
class HazardSystem {
    constructor(sim) {
        this.sim=sim;this.config=sim.config.hazards ?? HAZARD_CONFIG;
        sim.state.hazards ??= {version:1,nextStart:sim.state.ticks+this.config.firstDelay,sequence:0,event:null,last:null};
        this.protectEarlySols();
        sim.state.hazards.forecastSeed??=Math.floor(Math.random()*4294967296);
    }
    protectionEnds(){return Math.max(0,(this.config.protectedSols??3)*this.sim.config.solSteps-this.sim.config.startOffsetSteps);}
    protectEarlySols(){
        const h=this.sim.state.hazards;
        if(this.sim.state.ticks>=this.protectionEnds()||h.event?.forced)return;
        const earliest=this.protectionEnds()+this.config.warning;
        if(h.event&&h.event.start<earliest){h.event=null;delete h.forecast;}
        if(h.nextStart<earliest){h.nextStart=earliest;delete h.forecast;}
    }
    static validate(state) {
        if (state===undefined) return;
        const integer=v=>Number.isSafeInteger(v)&&v>=0;
        if (!state||state.version!==1||!integer(state.nextStart)||!integer(state.sequence)) throw new Error('Invalid hazards');
        if(state.forecastSeed!==undefined&&(!integer(state.forecastSeed)||state.forecastSeed>4294967295))throw new Error('Invalid forecast seed');
        if(state.forecast!==undefined&&(!state.forecast||!integer(state.forecast.start)||!integer(state.forecast.end)||state.forecast.end<=state.forecast.start||typeof state.forecast.risk!=='boolean'))throw new Error('Invalid forecast');
        for (const e of [state.event,state.last]) if (e!==null && (!e||!['meteors','solar','eruption'].includes(e.type)||!integer(e.start)||!integer(e.end)||e.end<=e.start||typeof e.started!=='boolean'||e.forced!==undefined&&typeof e.forced!=='boolean'||!integer(e.hits)||e.volcanoId!==null&&typeof e.volcanoId!=='string')) throw new Error('Invalid hazard event');
    }
    forecast() {
        const s=this.sim.state,h=s.hazards,c=this.sim.config,period=c.solSteps;
        const total=s.ticks+c.startOffsetSteps,day=Math.floor(total/period),phase=total%period;
        const nightDay=phase<c.daylightStart*period/24?day-1:day;
        const start=Math.max(0,nightDay*period+c.daylightEnd*period/24-c.startOffsetSteps);
        const end=(nightDay+1)*period+c.daylightStart*period/24-c.startOffsetSteps;
        if(end<=this.protectionEnds())return h.forecast={start,end,risk:false};
        if(h.forecast?.end===end)return h.forecast;
        h.forecastSeed??=Math.floor(Math.random()*4294967296);
        let seed=(h.forecastSeed^Math.imul(nightDay+2,2654435761))>>>0;
        seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
        const roll=(seed>>>0)/4294967296;
        let expected=!!(h.event&&h.event.start<end&&h.event.end>start),next=h.event?h.event.end+this.config.interval:h.nextStart;
        if(next<end&&next+this.config.duration>start)expected=true;
        while(next+this.config.duration<=start)next+=this.config.duration+this.config.interval;
        if(next<end&&next+this.config.duration>start)expected=true;
        const risk=expected?roll>=(this.config.forecastMiss??HAZARD_CONFIG.forecastMiss):roll<(this.config.forecastFalseAlarm??HAZARD_CONFIG.forecastFalseAlarm);
        return h.forecast={start,end,risk};
    }
    docked(robot) {
        const home=this.sim.byId.get(robot.homeId);if(!home)return false;
        const b=HazardGround(home,1,1),left=Math.floor(b.x),right=Math.ceil(b.x+b.width),top=Math.floor(b.y),bottom=Math.ceil(b.y+b.height);
        return (robot.x>=left&&robot.x<right&&(robot.y===top-1||robot.y===bottom))||
            (robot.y>=top&&robot.y<bottom&&(robot.x===left-1||robot.x===right));
    }
    damageRobot(robot,amount) {
        const before=robot.health??100;if(!before)return false;
        robot.health=Math.max(0,before-amount);
        if(!robot.health){robot.active=false;robot.forceReturn=false;robot.target=null;robot.work=0;robot.status='paused';robot.energyMilli=0;robot.cargo={};this.sim.fleet?.invalidate();}
        return true;
    }
    step() {
        this.protectEarlySols();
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
        if(e.type==='eruption'&&(t-e.start)%c.pulse===0&&t<e.end){const v=this.sim.byId.get(e.volcanoId);if(v)for(const b of this.sim.buildings)if(['drill','storage'].includes(b.type)&&Math.hypot(b.column-v.column,b.row-v.row)<=c.eruptionRadius){const stock=s.entities[b.id];stock.health=Math.max(0,(stock.health??100)-c.eruptionDamage);e.hits++;}}
        if(t>=e.end){h.last=e;h.event=null;h.sequence++;h.nextStart=e.end+c.interval;}
    }
    repairCost(target){const health=target.health??100;return Math.ceil((100-health)/10)+(health===0&&target.homeId?20:0);}
    repair(id,position){
        const sim=this.sim,robot=sim.state.robots.find(r=>r.id===id),b=sim.byId.get(id),target=robot??(['solar','greenhouse','drill','storage'].includes(b?.type)?sim.state.entities[id]:null);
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
