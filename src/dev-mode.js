// Unlock and test preferences are page-session only; explicit world edits are saved.
const DEV_SESSION = { unlocked:false, immortal:false, freeze:false, speed:1, collisions:false };
const KONAMI_CODE = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','KeyB','KeyA'];
class DevMode {
    constructor(scene){
        this.scene=scene;this.buffer=[];this.lastKeyTime=0;this.dialog=document.getElementById('dev-menu');this.root=document.getElementById('dev-controls');this.badge=document.getElementById('dev-mode-badge');
        scene.simulation.invulnerable=DEV_SESSION.immortal;this.updateBadge();
        this.onKey=e=>{
            if(this.dialog.open&&['Escape','F2'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();this.close();return;}
            if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
            if(DEV_SESSION.unlocked&&e.code==='F2'){e.preventDefault();e.stopImmediatePropagation();this.dialog.open?this.close():this.open();return;}
            const now=performance.now();if(now-this.lastKeyTime>4000)this.buffer=[];this.lastKeyTime=now;this.buffer.push(e.code);this.buffer=this.buffer.slice(-KONAMI_CODE.length);
            if(KONAMI_CODE.every((k,i)=>this.buffer[i]===k)){e.preventDefault();e.stopImmediatePropagation();this.buffer=[];if(!DEV_SESSION.unlocked){DEV_SESSION.immortal=true;scene.simulation.invulnerable=true;}DEV_SESSION.unlocked=true;this.updateBadge();this.dialog.open?this.close():this.open();}
        };
        this.onOpen=()=>this.open();this.onClose=()=>this.close();this.onCancel=e=>{e.preventDefault();this.close();};this.onLanguage=()=>{this.updateBadge();if(this.dialog.open)this.render();};
        window.addEventListener('keydown',this.onKey,true);window.addEventListener('languagechange',this.onLanguage);this.badge.addEventListener('click',this.onOpen);this.dialog.addEventListener('cancel',this.onCancel);document.getElementById('dev-close').addEventListener('click',this.onClose);
        scene.events.once('shutdown',()=>{window.removeEventListener('keydown',this.onKey,true);window.removeEventListener('languagechange',this.onLanguage);this.badge.removeEventListener('click',this.onOpen);this.dialog.removeEventListener('cancel',this.onCancel);document.getElementById('dev-close').removeEventListener('click',this.onClose);this.dialog.close();this.root.replaceChildren();this.badge.hidden=true;});
    }
    updateBadge(){this.badge.hidden=!DEV_SESSION.unlocked;I18n.setText(this.badge,DEV_SESSION.immortal?'dev.badgeImmortal':'dev.badgeMortal');}
    updateCollisions(){
        if(!DEV_SESSION.collisions){this.collisionGraphics?.clear();return;}
        this.collisionGraphics??=this.scene.add.graphics().setDepth(10000);
        const g=this.collisionGraphics.clear();
        const draw=(body,color)=>{
            if(!body||body.enable===false)return;
            g.lineStyle(1,color,1).strokeRect(body.position.x,body.position.y,body.width,body.height);
        };
        for(const sprite of this.scene.buildingBodies?.getChildren()??[])draw(sprite.body,0xff775e);
        draw(this.scene.player?.body,0x7dffb2);
    }
    get freeze(){return DEV_SESSION.freeze;}
    get speed(){return DEV_SESSION.speed;}
    open(){
        const s=this.scene;if(this.dialog.open||!s.player||s.transitioning||s.sleeping||s.landing?.active)return;
        s.equipment?.close();s.collection?.cancel();s.construction?.cancel();
        this.wasPaused=s.scene.isPaused();this.wasSimPaused=s.simulation.paused;this.previousFocus=document.activeElement;
        s.setSimulationPaused(true);s.player.setVelocity(0);s.scene.pause();s.input.keyboard.resetKeys();s.input.keyboard.enabled=false;
        this.render();document.getElementById('dev-feedback').textContent='';this.dialog.showModal();document.getElementById('dev-close').focus();this.dialog.scrollTop=0;
    }
    revive(){const s=this.scene;if(s.gameOver&&!s.simulation.isDead()){document.getElementById('end-menu').close();s.gameOver=false;document.getElementById('build-button').disabled=false;this.wasPaused=false;this.wasSimPaused=false;}}
    close(){if(!this.dialog.open)return;const s=this.scene;this.revive();this.dialog.close();s.persist();s.simulationLastTime=performance.now();s.input.keyboard.resetKeys();
        if(!this.wasPaused&&!s.gameOver){s.scene.resume();s.input.keyboard.enabled=true;s.setSimulationPaused(document.hidden);if(s.pendingResize){s.pendingResize=false;s.resizeView();}}
        else s.setSimulationPaused(true);
        if(!s.gameOver&&s.simulation.isDead())s.endMission();
        if(this.previousFocus?.isConnected)this.previousFocus.focus({preventScroll:true});
    }
    section(key){const section=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=I18n.t(key);section.append(legend);this.root.append(section);return section;}
    field(parent,key,value,options={}){const label=document.createElement('label'),text=document.createElement('span');text.textContent=I18n.t(key);let input;
        if(options.choices){input=document.createElement('select');for(const [id,name]of options.choices){const option=document.createElement('option');option.value=id;option.textContent=name;input.append(option);}input.value=value;}
        else{input=document.createElement('input');input.type=options.checkbox?'checkbox':'number';if(options.checkbox)input.checked=value;else{input.value=value;input.min=options.min??0;input.max=options.max??1000000;input.step=options.step??1;}}
        label.append(text,input);parent.append(label);return input;
    }
    button(parent,key,action){const b=document.createElement('button');b.type='button';b.textContent=I18n.t(key);b.onclick=()=>{try{const result=action();this.changed(result!==false);}catch{this.changed(false);}};parent.append(b);return b;}
    changed(success=true){const s=this.scene;this.updateBadge();this.revive();s.simulation.lastPower={};s.updateSimulationHUD();s.collection?.syncVisuals();s.iceField?.refresh();s.excavatorView?.update(0,true);s.hazardView?.update();s.persist();I18n.setText(document.getElementById('dev-feedback'),success?'dev.applied':'dev.invalid');}
    render(){
        const s=this.scene,sim=s.simulation;this.root.replaceChildren();
        const session=this.section('dev.session');
        const immortal=this.field(session,'dev.immortal',DEV_SESSION.immortal,{checkbox:true});immortal.onchange=()=>{DEV_SESSION.immortal=immortal.checked;sim.invulnerable=immortal.checked;this.changed();};
        const collisions=this.field(session,'dev.collisions',DEV_SESSION.collisions,{checkbox:true});collisions.onchange=()=>{DEV_SESSION.collisions=collisions.checked;this.updateCollisions();};
        const freeze=this.field(session,'dev.freeze',DEV_SESSION.freeze,{checkbox:true});freeze.onchange=()=>{DEV_SESSION.freeze=freeze.checked;this.changed();};
        const speed=this.field(session,'dev.speed',DEV_SESSION.speed,{choices:[0.25,1,2,5,10].map(n=>[n,`${I18n.number(n)}×`])});speed.onchange=()=>{DEV_SESSION.speed=Number(speed.value);};
        this.button(session,'dev.revive',()=>{DevTools.fill(sim,'player');this.revive();});
        const clock=this.section('dev.time'),current=sim.clock(),sol=this.field(clock,'dev.sol',current.sol,{min:1}),hour=this.field(clock,'dev.hour',current.hour,{max:23}),minute=this.field(clock,'dev.minute',current.minute,{max:59});
        this.button(clock,'dev.setTime',()=>{const valid=DevTools.setTime(sim,Number(sol.value),Number(hour.value),Number(minute.value));if(valid){const now=sim.clock();sol.value=now.sol;hour.value=now.hour;minute.value=now.minute;}return valid;});
        for(const seconds of [1,10,60,sim.config.solSteps]){const b=this.button(clock,'dev.advance',()=>DevTools.advance(sim,seconds));b.textContent=I18n.t('dev.advanceSeconds',{seconds:I18n.number(seconds)});}
        const reserves=this.section('dev.resources');
        const choices=[['player',I18n.t('dev.player')],...s.state.buildings.map(b=>[b.id,`${I18n.t(BUILDING_TYPES[b.type].labelKey)} · ${b.id}`]),...sim.state.robots.map(r=>[r.id,`${I18n.t('hazard.robot')} · ${r.id}`])];
        const select=this.field(reserves,'dev.target',choices.some(([id])=>id===this.targetId)?this.targetId:'player',{choices});this.targetId=select.value;
        const inputs={};for(const key of ['energy','oxygen','water','regolith','sulfur','food','health'])inputs[key]=this.field(reserves,key==='health'?'dev.health':key==='energy'?'ui.energy':key==='oxygen'?'ui.oxygen':key==='water'?'water':`resource.${key}`,0,{step:['energy','oxygen','water'].includes(key)?0.001:1});
        const load=()=>{this.targetId=select.value;const t=DevTools.target(sim,select.value);for(const [key,input]of Object.entries(inputs)){const fluid=['energy','oxygen','water'].includes(key);input.value=fluid?(t.stock[`${key}Milli`]??0)/1000:key==='health'?t.stock.health??100:t.items[key]??0;input.max=fluid?(t.cap[`${key}Milli`]??0)/1000:key==='health'?100:key==='food'?t.cap.food:t.cap.materials;input.disabled=key==='health'?select.value==='player':Number(input.max)===0;}};
        select.onchange=load;load();
        this.button(reserves,'dev.apply',()=>{DevTools.edit(sim,select.value,Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,Number(v.value)])));load();});
        this.button(reserves,'dev.fill',()=>{DevTools.fill(sim,select.value);load();});this.button(reserves,'dev.empty',()=>{DevTools.fill(sim,select.value,true);load();});
        this.button(reserves,'dev.fillAll',()=>{for(const [id]of choices)DevTools.fill(sim,id);load();});this.button(reserves,'dev.repairAll',()=>{DevTools.repairAll(sim);load();});
        const events=this.section('dev.hazards'),warning=this.field(events,'dev.warning',true,{checkbox:true}),volcano=this.field(events,'dev.volcano',s.state.buildings.find(b=>b.type==='volcano')?.id??'',{choices:s.state.buildings.filter(b=>b.type==='volcano').map(b=>[b.id,`${b.id} (${I18n.number(b.column)}, ${I18n.number(b.row)})`])});
        for(const type of ['meteors','solar','eruption'])this.button(events,`hazard.${type}`,()=>DevTools.trigger(sim,type,warning.checked,volcano.value||null));this.button(events,'dev.stopHazard',()=>DevTools.stopHazard(sim));
        const machines=this.section('dev.world');this.button(machines,'hazard.recall',()=>sim.hazards.recall());
        this.button(machines,'dev.startRobots',()=>{for(const r of sim.state.robots)if(r.health!==0){r.active=true;r.forceReturn=false;r.target=null;r.work=0;r.retryAt=0;}sim.fleet.invalidate();});
        for(const enabled of [false,true])this.button(machines,enabled?'hazard.unfold':'hazard.fold',()=>{for(const b of sim.buildings)if(b.type==='solar')b.enabled=enabled;sim.setWorld(sim.buildings,sim.connections);});
        this.button(machines,'dev.resetNodes',()=>{s.collection.cancel();for(const n of s.collection.nodes){n.depleted=false;n.remaining=COLLECTION_CONFIG.yield*depositSize(n)**2;}for(const n of s.iceField.nodes)n.remainingMilli=sim.config.initialIceMilli*depositSize(n)**2;});
        const homes=sim.buildings.filter(b=>b.type==='storage');
        const home=this.field(machines,'dev.robotHome',homes[0]?.id??'',{choices:homes.map(b=>[b.id,b.id])});
        const spawn=this.button(machines,'dev.spawnRobot',()=>{const created=DevTools.spawnRobot(sim,home.value);if(created)this.render();return created;});spawn.disabled=!homes.length;
        const zone=this.field(machines,'dev.zone',s.zone.y*3+s.zone.x,{choices:Array.from({length:6},(_,n)=>[n,`${I18n.number(n%3+1)} · ${I18n.number(Math.floor(n/3)+1)}`])});
        this.button(machines,'dev.teleport',()=>{s.zone={x:Number(zone.value)%3,y:Math.floor(Number(zone.value)/3)};s.state.zone={...s.zone};s.player.body.reset((s.zone.x*s.state.zoneWidth+s.state.zoneWidth/2)*s.state.tileWidth,(s.zone.y*s.state.zoneHeight+s.state.zoneHeight/2)*s.state.tileHeight);s.resizeView();s.restoreFreePosition();});
    }
}
