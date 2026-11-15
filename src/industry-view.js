// Shared equipment controls; all mutations go through canonical simulation commands.
function createIndustryControls(equipment){
    const scene=equipment.scene,root=document.createElement('section');root.className='industry-controls';
    const meters=document.createElement('div');meters.className='stock-grid';
    const actions=document.createElement('div');actions.className='menu-actions equipment-actions';
    const clean=document.createElement('button'),repair=document.createElement('button');clean.type=repair.type='button';
    clean.onclick=()=>{if(scene.simulation.industry.clean(equipment.selected.id,equipment.playerPosition())){scene.persist();scene.updateSimulationHUD();equipment.update();}};
    repair.onclick=()=>{if(scene.simulation.hazards.repair(equipment.selected.id,equipment.playerPosition())){scene.persist();scene.updateSimulationHUD();equipment.update();}};
    actions.append(clean,repair);root.append(meters,actions);equipment.transfers.before(root);
    scene.events.once('shutdown',()=>root.remove());
    return ()=>{const b=equipment.selected;if(!b)return;const sim=scene.simulation,s=sim.state.entities[b.id],c=sim.industry.config;
        root.hidden=!['solar','greenhouse','drill','storage','wasteSite'].includes(b.type);if(root.hidden)return;
        const metrics=[];
        if(b.type!=='wasteSite')metrics.push({id:'health',resource:'materials',label:I18n.t('industry.condition'),value:s.health??100,cap:100,detail:I18n.t('industry.condition')});
        if(b.type==='solar')metrics.push({id:'dust',resource:'materials',label:I18n.t('industry.dustAmount'),value:s.dust??0,cap:c.maxDust,detail:I18n.t('industry.dust')});
        if(b.type==='greenhouse')metrics.push({id:'waste',resource:'waste',value:s.items.waste??0,cap:sim.capacity(b).materials,detail:I18n.t('industry.cropHelp')});
        if(b.type==='drill')metrics.push({id:'drill',resource:'sulfur',label:I18n.t('industry.drillProgress'),value:s.drillProgress??0,cap:c.drillInterval,detail:I18n.t('industry.drillHelp')});
        if(b.type==='wasteSite')metrics.push({id:'dump',resource:'waste',value:s.items.waste??0,cap:sim.capacity(b).materials,detail:I18n.t('industry.dumpHelp')});
        ResourceUI.metrics(meters,metrics);clean.hidden=b.type!=='solar';clean.disabled=!(s.dust>0)||sim.total(sim.group(b.id,'pipe'),'oxygenMilli')<c.cleanOxygenMilli;
        I18n.setText(clean,'industry.clean',{oxygen:I18n.number(c.cleanOxygenMilli/1000)});repair.hidden=b.type==='wasteSite'||(s.health??100)===100;
        const cost=sim.hazards.repairCost(s);repair.disabled=(sim.state.items.regolith??0)<cost;I18n.setText(repair,'industry.repair',{cost:I18n.number(cost)});
    };
}
function transportRouteControls(scene,robot){
    const sim=scene.simulation,root=document.createElement('fieldset');root.className='transport-route';
    const legend=document.createElement('legend');I18n.setText(legend,'industry.route');root.append(legend);
    const fields={};
    for(const key of ['source','destination','resource']){
        const label=document.createElement('label'),text=document.createElement('span'),select=document.createElement('select');I18n.setText(text,`industry.${key}`);
        const options=key==='resource'?['regolith','sulfur','food','waste'].map(id=>[id,I18n.t(`resource.${id}`)]):sim.buildings.filter(b=>!['volcano','solar'].includes(b.type)&&sim.capacity(b).materials+sim.capacity(b).food>0).map(b=>[b.id,`${I18n.t(BUILDING_TYPES[b.type].labelKey)} · ${b.id} (${I18n.number(b.column)},${I18n.number(b.row)})`]);
        for(const [id,name]of options){const option=document.createElement('option');option.value=id;option.textContent=name;select.append(option);}
        if(robot.route?.[key])select.value=robot.route[key];label.append(text,select);root.append(label);fields[key]=select;
    }
    const apply=document.createElement('button'),feedback=document.createElement('p');apply.type='button';I18n.setText(apply,'industry.applyRoute');
    apply.onclick=()=>{const route=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));const ok=sim.industry.programTransport(robot.id,route,scene.equipment.playerPosition());I18n.setText(feedback,ok?'industry.routeSaved':'industry.routeRejected');scene.persist();};root.append(apply,feedback);return root;
}

function updateIndustryWorld(scene){
    const g=scene.industryMarkers??=scene.add.graphics().setDepth(3);g.clear();
    for(const n of [...scene.collection.nodes,...scene.iceField.nodes])if(n.contamination>0){
        const x=n.column*scene.state.tileWidth,y=n.row*scene.state.tileHeight,w=(n.size??1)*scene.state.tileWidth;
        g.fillStyle(0x211e26).fillRect(x,y,w,5);g.fillStyle(n.contamination>=100?0xd55b4d:0xc9aa59).fillRect(x+1,y+1,(w-2)*n.contamination/100,3);
    }
}
