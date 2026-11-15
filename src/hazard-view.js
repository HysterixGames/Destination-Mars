// Presentation and controls only; damage and event clocks remain in the simulation.
class HazardView {
    constructor(scene){
        this.scene=scene;this.banner=document.getElementById('hazard-banner');this.hint=document.getElementById('repair-hint');
        this.canvas=document.createElement('canvas');this.canvas.id='hazard-effects';this.canvas.setAttribute('aria-hidden','true');document.body.append(this.canvas);
        this.fold=document.getElementById('hazard-fold');this.recall=document.getElementById('hazard-recall');this.repair=document.getElementById('repair-equipment');
        this.onFold=()=>{if(!this.canAct())return;const panels=scene.state.buildings.filter(b=>b.type==='solar'),open=panels.some(b=>b.enabled!==false);for(const b of panels)b.enabled=!open;scene.simulation.setWorld(scene.state.buildings,scene.state.connections);scene.updateSimulationHUD();scene.persist();this.update();};
        this.onRecall=()=>{if(!this.canAct())return;scene.simulation.hazards.recall();scene.persist();this.update();};
        this.onRepair=()=>{if(!this.canAct())return;this.fix(scene.equipment.selected?.id);};
        this.onKey=e=>{if(e.code!=='KeyR'||e.repeat||!this.canAct()||scene.construction.mode||scene.equipment.isOpen||document.querySelector('dialog[open]'))return;const target=this.nearestRepair();if(target){e.preventDefault();this.fix(target.id);}};
        this.onLanguage=()=>this.update();this.fold.addEventListener('click',this.onFold);this.recall.addEventListener('click',this.onRecall);this.repair.addEventListener('click',this.onRepair);window.addEventListener('keydown',this.onKey);window.addEventListener('languagechange',this.onLanguage);
        scene.events.once('shutdown',()=>{this.canvas.remove();this.banner.hidden=this.hint.hidden=true;this.fold.removeEventListener('click',this.onFold);this.recall.removeEventListener('click',this.onRecall);this.repair.removeEventListener('click',this.onRepair);window.removeEventListener('keydown',this.onKey);window.removeEventListener('languagechange',this.onLanguage);});
    }
    canAct(){return !this.scene.gameOver&&!this.scene.simulation.paused&&!this.scene.landing?.active&&!this.scene.transitioning;}
    fix(id){if(this.scene.simulation.hazards.repair(id,this.scene.equipment.playerPosition())){this.scene.inventory.changed();this.scene.updateSimulationHUD();this.scene.equipment.refresh();this.update();}}
    nearestRepair(){const s=this.scene,position=s.equipment.playerPosition(),targets=[...s.simulation.state.robots,...s.state.buildings.filter(b=>b.type==='solar').map(b=>({...b,health:s.simulation.state.entities[b.id].health??100}))];return targets.filter(t=>(t.health??100)<100&& (t.homeId?Math.hypot(position.x-t.x-0.5,position.y-t.y-0.5)<=1.5:s.simulation.inRange(t.id,position))).sort((a,b)=>(a.health??100)-(b.health??100))[0];}
    update(){
        const s=this.scene,sim=s.simulation,h=sim.state.hazards,t=sim.state.ticks,e=h.event??(h.last&&t<h.last.end+20?h.last:null);
        this.banner.hidden=!e||!!s.landing?.active;
        if(e){const warning=t<e.start;I18n.setText(document.getElementById('hazard-alert'),warning?'hazard.warning':t>=e.end?'hazard.ended':'hazard.active',{name:I18n.t(`hazard.${e.type}`),seconds:I18n.number(Math.max(0,(warning?e.start:e.end)-t))});I18n.setText(document.getElementById('hazard-advice'),`hazard.${e.type}Help`);
            const panels=s.state.buildings.filter(b=>b.type==='solar');this.fold.hidden=e.type!=='meteors';this.fold.disabled=!this.canAct()||!panels.length;I18n.setText(this.fold,panels.some(b=>b.enabled!==false)?'hazard.fold':'hazard.unfold');this.recall.hidden=e.type==='meteors';this.recall.disabled=!this.canAct()||!sim.state.robots.length;
        }
        const b=s.equipment.selected,stock=b&&sim.state.entities[b.id],cost=stock&&sim.hazards.repairCost(stock);
        this.repair.hidden=!s.equipment.isOpen||b?.type!=='solar';
        if(!this.repair.hidden){this.repair.disabled=!cost||(sim.state.items.regolith??0)<cost;I18n.setText(this.repair,'hazard.repairPanel',{health:I18n.number(stock.health??100),cost:I18n.number(cost)});}
        const target=this.nearestRepair();this.hint.hidden=!target||s.equipment.isOpen||!!s.landing?.active||s.scene.isPaused()||!!s.construction.mode;
        if(target)I18n.setText(this.hint,'hazard.repairHint',{name:I18n.t(target.homeId?'hazard.robot':BUILDING_TYPES[target.type].labelKey),health:I18n.number(target.health??100),cost:I18n.number(sim.hazards.repairCost(target))});
        this.draw(h.event&&t>=h.event.start?h.event:null);
    }
    draw(event){
        const s=this.scene,c=this.canvas,top=s.hudHeight??0,width=window.innerWidth,height=Math.max(1,window.innerHeight-top);
        if(c.width!==width||c.height!==height){c.width=width;c.height=height;}
        c.style.top=`${top}px`;const ctx=c.getContext('2d');ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=false;
        if(!event)return;
        const time=s.simulation.state.ticks+s.simulation.state.accumulatorMs/1000-event.start;
        if(event.type==='solar'){
            ctx.fillStyle='rgba(235,111,28,0.18)';ctx.fillRect(0,0,width,height);
            ctx.fillStyle='#ffb258';for(let i=0;i<65;i++){const x=((i*131+time*145)%(width+60))-30,y=((i*79-time*40)%(height+60)+height+60)%(height+60)-30;ctx.fillRect(Math.round(x),Math.round(y),i%3+2,i%2+2);}
        } else if(event.type==='meteors'){
            for(let i=0;i<7;i++){const p=(time*0.55+i*0.153)%1,x=(i*197+width*0.1)%width+p*100,y=-70+p*(height+140);ctx.fillStyle='#efb96b';ctx.fillRect(Math.round(x-3),Math.round(y-25),3,22);const image=s.textures.get(`meteorite-${i%3+1}`).getSourceImage();ctx.drawImage(image,Math.round(x),Math.round(y),26,26);}
        } else {
            const volcano=s.simulation.byId.get(event.volcanoId);if(!volcano)return;
            const cam=s.cameras.main,x=((volcano.column+1)*s.state.tileWidth-cam.worldView.x)*cam.zoomX,y=((volcano.row-2)*s.state.tileHeight-cam.worldView.y)*cam.zoomY;
            for(let i=0;i<30;i++){const p=(time*0.8+i/30)%1;ctx.fillStyle=i%2?'#e75a29':'#ffc564';ctx.fillRect(Math.round(x+Math.sin(i*7)*p*130),Math.round(y-Math.sin(p*Math.PI)*170),5,5);}
        }
    }
}
