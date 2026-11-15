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
    nearestRepair(){const s=this.scene,position=s.equipment.playerPosition(),targets=[...s.simulation.state.robots,...s.state.buildings.filter(b=>['solar','greenhouse','drill','storage'].includes(b.type)).map(b=>({...b,health:s.simulation.state.entities[b.id].health??100}))];return targets.filter(t=>(t.health??100)<100&& (t.homeId?Math.hypot(position.x-t.x-0.5,position.y-t.y-0.5)<=1.5:s.simulation.inRange(t.id,position))).sort((a,b)=>(a.health??100)-(b.health??100))[0];}
    update(){
        const s=this.scene,sim=s.simulation,h=sim.state.hazards,t=sim.state.ticks,e=h.event??(h.last&&t<h.last.end+20?h.last:null);
        this.banner.hidden=!e||!!s.landing?.active;
        const erupting=e?.type==='eruption'?sim.byId.get(e.volcanoId):null;
        this.banner.classList.toggle('hazard-banner-left',!!erupting&&((erupting.column+1)*s.state.tileWidth-s.cameras.main.worldView.x)*s.cameras.main.zoomX>window.innerWidth/2);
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
    drawSprite(ctx,row,frame,x,y,width,height,alpha=1){
        const sheet=this.scene.textures.get('hazard-vfx').getSourceImage();
        const left=Math.round((frame%4)*sheet.width/4),right=Math.round(((frame%4)+1)*sheet.width/4);
        const top=Math.round(row*sheet.height/2),bottom=Math.round((row+1)*sheet.height/2);
        ctx.globalAlpha=alpha;
        ctx.drawImage(sheet,left,top,right-left,bottom-top,Math.round(x),Math.round(y),Math.round(width),Math.round(height));
        ctx.globalAlpha=1;
    }
    stormCloud(frame){
        this.stormClouds??=[];
        if(this.stormClouds[frame])return this.stormClouds[frame];
        const sheet=this.scene.textures.get('hazard-vfx').getSourceImage();
        const cloud=document.createElement('canvas');cloud.width=96;cloud.height=56;
        const g=cloud.getContext('2d');g.imageSmoothingEnabled=false;
        // Reuse only the plume's smoky crown: no diagonal ribbon or lava jet.
        const left=Math.round(frame*sheet.width/4),right=Math.round((frame+1)*sheet.width/4);
        g.drawImage(sheet,left,sheet.height/2,right-left,sheet.height*0.28,0,0,96,56);
        g.globalCompositeOperation='source-atop';g.fillStyle='rgba(205,112,48,0.65)';g.fillRect(0,0,96,56);
        this.stormClouds[frame]=cloud;return cloud;
    }
    draw(event){
        const s=this.scene,c=this.canvas,top=s.hudHeight??0,width=window.innerWidth,height=Math.max(1,window.innerHeight-top);
        if(c.width!==width||c.height!==height){c.width=width;c.height=height;}
        c.style.top=`${top}px`;const ctx=c.getContext('2d');ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=false;
        if(!event)return;
        const time=s.simulation.state.ticks+s.simulation.state.accumulatorMs/1000-event.start;
        if(event.type==='solar'){
            const strength=Math.max(0,Math.min(1,time/1.5,(event.end-event.start-time)/1.5));
            ctx.fillStyle=`rgba(205,88,28,${0.14*strength})`;ctx.fillRect(0,0,width,height);
            for(let i=0;i<9;i++){
                const random=n=>{let v=Math.imul(i+31,n)^event.start;v=Math.imul(v^(v>>>16),0x45d9f3b);return (v>>>0)/4294967296;};
                const size=320+random(7919)*320,speed=12+random(104729)*24;
                const x=((random(15485863)*(width+size)+time*speed)%(width+size))-size;
                const y=random(32452843)*(height+120)-100+Math.sin(time*0.3+i*2.4)*28;
                const frame=[2,3,2,3][Math.floor(time*3+random(49999)*4)%4];
                ctx.globalAlpha=(0.18+random(67867)*0.16)*strength;
                ctx.drawImage(this.stormCloud(frame),Math.round(x),Math.round(y),Math.round(size),Math.round(size*0.58));
            }
            ctx.globalAlpha=1;
        } else if(event.type==='meteors'){
            for(let i=0;i<7;i++){
                const size=[64,80,112,72,176,96,240][i];
                const age=time*(i===6?0.24:0.38)+i/7,cycle=Math.floor(age),phase=age-cycle;
                const seed=(Math.imul(i+1,7919)+Math.imul(cycle+1,104729)+event.start)>>>0;
                const impactX=width*(0.1+(seed%997)/997*0.8);
                const impactY=height*(0.2+((seed>>>3)%991)/991*0.65);
                const fallEnd=0.7;
                if(phase<fallEnd){
                    const progress=phase/fallEnd,travel=impactY+size;
                    const x=impactX-(1-progress)*travel*0.7;
                    const y=-size+progress*travel;
                    const image=s.textures.get(`meteorite-${i%3+1}`).getSourceImage();
                    ctx.drawImage(image,Math.round(x-size/2),Math.round(y-size),size,size);
                }else{
                    const progress=(phase-fallEnd)/(1-fallEnd),radius=size*(0.2+progress*0.5);
                    // Pixel dust ring and hot fragments; the meteor disappears at impact.
                    ctx.globalAlpha=1-progress;
                    for(let part=0;part<18;part++){
                        const angle=part*Math.PI*2/18,spread=radius*(0.6+(part%3)*0.2);
                        const x=impactX+Math.cos(angle)*spread;
                        const y=impactY+Math.sin(angle)*spread*0.45;
                        const pixel=part%3===0?10:6;
                        ctx.fillStyle=part%2?'#a9593c':'#d88950';
                        ctx.fillRect(Math.round(x),Math.round(y),pixel,pixel);
                    }
                    for(let part=0;part<12;part++){
                        const angle=part*2.399,spread=radius*progress;
                        const x=impactX+Math.cos(angle)*spread;
                        const y=impactY+Math.sin(angle)*spread*0.4-Math.sin(progress*Math.PI)*(20+part*3);
                        const pixel=Math.max(3,Math.round((1-progress)*12));
                        ctx.fillStyle=part%3===0?'#ffe19b':part%2?'#f29c42':'#e65e30';
                        ctx.fillRect(Math.round(x),Math.round(y),pixel,pixel);
                    }
                    ctx.globalAlpha=1;
                }
            }
        } else {
            const volcano=s.simulation.byId.get(event.volcanoId);if(!volcano)return;
            const cam=s.cameras.main;
            const x=((volcano.column+1)*s.state.tileWidth-cam.worldView.x)*cam.zoomX;
            const y=((volcano.row-1.9)*s.state.tileHeight-cam.worldView.y)*cam.zoomY;
            const scale=cam.zoomY,size=s.state.tileHeight*7*scale;
            const strength=Math.max(0,Math.min(1,time/0.5,(event.end-event.start-time)/1.2));
            // Stable crater anchor; sprite frames animate smoke, lava and debris together.
            this.drawSprite(ctx,1,[0,1,2,3,2,1][Math.floor(time*9)%6],x-size/2,y-size*0.94,size,size,strength);
            for(let i=0;i<5;i++){
                const p=(time*0.5+i/5)%1;
                const arc=Math.sin(p*Math.PI),spread=(i-2)*24*scale;
                const rock=(12+i%3*4)*scale;
                const image=s.textures.get(`meteorite-${i%3+1}`).getSourceImage();
                ctx.globalAlpha=(1-p)*strength;
                ctx.drawImage(image,Math.round(x+spread*p-rock/2),Math.round(y-arc*110*scale),Math.round(rock),Math.round(rock));
            }
            ctx.globalAlpha=1;
        }
    }
}
