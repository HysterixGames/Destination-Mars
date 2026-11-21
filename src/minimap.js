// World coordinates stay in tiles; this view never mutates the simulation or moves units.
const MAP_COLORS={structure:'#c3d0bc',volcano:'#ff9549',ice:'#8ee1ec',regolith:'#dca867',rover:'#e9cf65',player:'#ffffff',waypoint:'#9ef0b2'};
function mapMarkers(scene){
    const result=scene.state.buildings.map(b=>{
        const d=BUILDING_TYPES[b.type],entity=scene.simulation.state.entities[b.id];
        return {id:`building:${b.id}`,kind:b.type==='volcano'?'volcano':'structure',type:b.type,
            x:b.column+d.width/2,y:b.row+d.height/2,label:I18n.t(d.labelKey),health:entity?.health};
    });
    for(const [kind,nodes]of [['ice',scene.iceField.nodes],['regolith',scene.collection.nodes]])nodes.forEach((n,i)=>{
        if(kind==='ice'?n.remainingMilli<=0:n.depleted)return;
        result.push({id:`${kind}:${i}`,kind,x:n.column+(n.size??1)/2,y:n.row+(n.size??1)/2,
            label:I18n.t(kind==='ice'?'map.ice':'resource.regolith'),contamination:n.contamination??0});
    });
    for(const r of scene.simulation.state.robots)result.push({id:`rover:${r.id}`,kind:'rover',x:r.x+.5,y:r.y+.5,label:I18n.t('map.rover'),health:r.health});
    return result;
}
function mapProjection(width,height,columns,rows){
    const scale=Math.min((width-16)/columns,(height-24)/rows);
    return {scale,left:(width-columns*scale)/2,top:16+(height-24-rows*scale)/2};
}
class WorldMinimap {
    constructor(scene){
        this.scene=scene;this.filters={structure:true,volcano:true,ice:true,regolith:true,rover:true,networks:false};
        this.collapsed=false;try{this.collapsed=localStorage.getItem('mars-outpost.minimap-hidden')==='true';}catch{}
        this.backgrounds=new WeakMap();
        this.root=document.createElement('aside');this.root.id='minimap-panel';this.root.dataset.i18nAria='map.title';this.root.setAttribute('aria-label',I18n.t('map.title'));
        const header=document.createElement('div');header.className='minimap-header';
        this.toggle=this.button('map.hide',()=>this.toggleHidden());this.expand=this.button('map.expand',()=>this.open());this.expand.dataset.i18nAria='map.expandLabel';this.expand.setAttribute('aria-label',I18n.t('map.expandLabel'));
        const title=document.createElement('strong');I18n.setText(title,'map.title');header.append(title,this.expand,this.toggle);
        this.mini=document.createElement('canvas');this.mini.width=240;this.mini.height=140;this.mini.className='minimap-preview';
        this.mini.dataset.i18nAria='map.preview';this.mini.setAttribute('aria-label',I18n.t('map.preview'));this.mini.setAttribute('role','img');
        this.mini.addEventListener('click',()=>this.open());this.root.append(header,this.mini);document.body.append(this.root);
        this.dialog=document.createElement('dialog');this.dialog.id='world-map';this.dialog.className='game-menu';this.dialog.setAttribute('aria-labelledby','world-map-title');
        const heading=document.createElement('h2');heading.id='world-map-title';I18n.setText(heading,'map.title');
        const close=this.button('map.close',()=>this.close());const top=document.createElement('div');top.className='map-heading';top.append(heading,close);
        this.canvas=document.createElement('canvas');this.canvas.width=800;this.canvas.height=410;this.canvas.dataset.i18nAria='map.canvas';this.canvas.setAttribute('aria-label',I18n.t('map.canvas'));this.canvas.setAttribute('role','img');
        this.canvas.addEventListener('click',e=>this.selectAt(e));
        const hint=document.createElement('p');hint.className='map-hint';I18n.setText(hint,'map.hint');
        const layers=document.createElement('fieldset');layers.className='map-layers';const legend=document.createElement('legend');I18n.setText(legend,'map.layers');layers.append(legend);
        for(const key of Object.keys(this.filters)){
            const label=document.createElement('label'),input=document.createElement('input'),caption=document.createElement('span');
            input.type='checkbox';input.checked=this.filters[key];input.onchange=()=>{this.filters[key]=input.checked;this.refresh();};
            const dot=document.createElement('span');dot.className='map-key';dot.style.background=MAP_COLORS[key]??'#e5c16a';dot.setAttribute('aria-hidden','true');
            I18n.setText(caption,`map.layer.${key}`);label.append(input,dot,caption);layers.append(label);
        }
        const label=document.createElement('label');label.className='map-location-picker';const pickerCaption=document.createElement('span');I18n.setText(pickerCaption,'map.choose');label.append(pickerCaption);
        this.picker=document.createElement('select');this.picker.dataset.i18nAria='map.choose';this.picker.setAttribute('aria-label',I18n.t('map.choose'));label.append(this.picker);
        this.picker.onchange=()=>{const m=this.markers.find(m=>m.id===this.picker.value);if(m)this.setWaypoint(m);};
        this.detail=document.createElement('p');this.detail.className='map-detail';this.detail.setAttribute('role','status');
        const actions=document.createElement('div');actions.className='map-actions';actions.append(this.button('map.clear',()=>{this.waypoint=null;this.selected=null;this.refresh();}));
        this.dialog.append(top,hint,this.canvas,layers,label,this.detail,actions);document.body.append(this.dialog);
        this.onCancel=e=>{e.preventDefault();this.close();};this.dialog.addEventListener('cancel',this.onCancel);
        this.onLanguage=()=>{this.applyVisibility();this.refresh();};window.addEventListener('languagechange',this.onLanguage);
        this.applyVisibility();this.refresh();
        // Runs while Phaser is paused, including the full map; keep work bounded to 5 Hz.
        this.timer=setInterval(()=>this.refresh(),200);scene.events.once('shutdown',()=>this.destroy());
    }
    button(key,action){const b=document.createElement('button');b.type='button';I18n.setText(b,key);b.addEventListener('click',action);return b;}
    applyVisibility(){
        this.mini.hidden=this.collapsed;this.root.classList.toggle('minimap-collapsed',this.collapsed);
        I18n.setText(this.toggle,this.collapsed?'map.show':'map.hide');this.toggle.setAttribute('aria-expanded',String(!this.collapsed));this.toggle.dataset.i18nAria=this.collapsed?'map.showLabel':'map.hideLabel';this.toggle.setAttribute('aria-label',I18n.t(this.toggle.dataset.i18nAria));
    }
    toggleHidden(){this.collapsed=!this.collapsed;try{localStorage.setItem('mars-outpost.minimap-hidden',String(this.collapsed));}catch{}this.applyVisibility();this.refresh();}
    open(){
        const s=this.scene;if(s.gameOver||s.sleeping||s.landing?.active||document.querySelector('dialog[open]'))return;
        s.pauseMenu.pauseWorld();this.ownsPause=true;this.dialog.showModal();this.refresh();this.picker.focus({preventScroll:true});
    }
    close(){if(!this.dialog.open)return;this.dialog.close();if(this.ownsPause){this.ownsPause=false;this.scene.pauseMenu.resumeWorld();}this.expand.focus({preventScroll:true});}
    setWaypoint(marker){this.selected=marker.id;this.waypoint={x:marker.x,y:marker.y,label:marker.label};this.refresh();}
    selectAt(e){
        const rect=this.canvas.getBoundingClientRect(),p=this.projection;
        const x=(e.clientX-rect.left)*this.canvas.width/rect.width,y=(e.clientY-rect.top)*this.canvas.height/rect.height;
        const point={x:(x-p.left)/p.scale,y:(y-p.top)/p.scale};
        if(point.x<0||point.y<0||point.x>this.columns||point.y>this.rows)return;
        const candidates=this.markers.filter(m=>this.filters[m.kind]).map(m=>({m,d:Math.hypot((m.x-point.x)*p.scale,(m.y-point.y)*p.scale)})).sort((a,b)=>a.d-b.d);
        if(candidates[0]?.d<=12)this.setWaypoint(candidates[0].m);
        else{this.selected=null;this.waypoint={...point,label:I18n.t('map.waypoint')};this.refresh();}
    }
    refresh(){
        const s=this.scene;this.root.hidden=s.gameOver||s.sleeping||!!s.landing?.active;
        if(document.hidden||this.root.hidden)return;
        this.columns=s.state.terrain[0].length;this.rows=s.state.terrain.length;this.markers=mapMarkers(s);
        const selected=this.markers.find(m=>m.id===this.selected);
        if(selected&&this.waypoint)this.waypoint={x:selected.x,y:selected.y,label:selected.label};
        if(!this.collapsed)this.draw(this.mini,false);
        if(!this.dialog.open)return;
        this.draw(this.canvas,true);
        const visible=this.markers.filter(m=>this.filters[m.kind]);
        const signature=visible.map(m=>`${m.id}:${m.label}`).join('|');
        if(signature!==this.pickerSignature){
            this.pickerSignature=signature;this.picker.replaceChildren();const placeholder=document.createElement('option');placeholder.value='';I18n.setText(placeholder,'map.choose');this.picker.append(placeholder);
            for(const m of visible){const option=document.createElement('option');option.value=m.id;option.textContent=I18n.t('map.location',{name:m.label,x:Math.floor(m.x/s.state.zoneWidth)+1,y:Math.floor(m.y/s.state.zoneHeight)+1});this.picker.append(option);}
        }
        this.picker.value=visible.some(m=>m.id===this.selected)?this.selected:'';
        let message=I18n.t('map.noWaypoint');
        if(this.waypoint){
            const w=this.waypoint,px=s.player.x/s.state.tileWidth,py=s.player.y/s.state.tileHeight;
            message=I18n.t('map.distance',{name:w.label,distance:I18n.number(Math.hypot(w.x-px,w.y-py),{maximumFractionDigits:0})});
            if(selected?.health!==undefined)message+=' · '+I18n.t('map.condition',{value:I18n.number(selected.health)});
            if(selected?.contamination)message+=' · '+I18n.t('map.contamination',{value:I18n.number(selected.contamination)});
            if(this.selected&&!selected)message+=' · '+I18n.t('map.gone');
        }
        this.detail.textContent=message;
    }
    draw(canvas,large){
        const ctx=canvas.getContext('2d'),s=this.scene,w=canvas.width,h=canvas.height,p=mapProjection(w,h,this.columns,this.rows);
        if(large)this.projection=p;
        ctx.imageSmoothingEnabled=false;ctx.fillStyle='#1c1d25';ctx.fillRect(0,0,w,h);
        const X=x=>p.left+x*p.scale,Y=y=>p.top+y*p.scale;
        const density=large?Math.min(2.5,w/Math.max(1,canvas.getBoundingClientRect().width)):1;
        ctx.save();ctx.beginPath();ctx.rect(p.left,p.top,this.columns*p.scale,this.rows*p.scale);ctx.clip();
        let background=this.backgrounds.get(canvas);
        if(!background){
            background=document.createElement('canvas');background.width=w;background.height=h;const paint=background.getContext('2d');
            paint.fillStyle='#783f30';paint.fillRect(0,0,w,h);paint.fillStyle='#68372e';
            for(let y=0;y<this.rows;y++)for(let x=0;x<this.columns;x++)if(s.state.terrain[y][x]===3)paint.fillRect(X(x),Y(y),Math.max(1,p.scale),Math.max(1,p.scale));
            this.backgrounds.set(canvas,background);
        }
        ctx.drawImage(background,0,0);
        ctx.fillStyle='#ffdda01c';ctx.fillRect(X(s.zone.x*s.state.zoneWidth),Y(s.zone.y*s.state.zoneHeight),s.state.zoneWidth*p.scale,s.state.zoneHeight*p.scale);
        if(this.filters.networks)for(const c of s.state.connections){ctx.fillStyle={cable:'#e6cb68',pipe:'#e36c64',waterPipe:'#6cbbde'}[c.type];ctx.fillRect(X(c.column),Y(c.row),Math.max(1,p.scale),Math.max(1,p.scale));}
        for(const m of this.markers){
            if(!this.filters[m.kind])continue;const x=Math.round(X(m.x)),y=Math.round(Y(m.y)),r=large?Math.round(5*density):3;
            ctx.fillStyle=({lander:'#f5e6bd',base:'#cae5d7',storage:'#abb8cb',greenhouse:'#82bf87',solar:'#719fdf',oxygenGenerator:'#e98c87',waterPump:'#72ccd9'})[m.type]??MAP_COLORS[m.kind];ctx.strokeStyle='#201b25';ctx.lineWidth=large?2:1;ctx.beginPath();
            if(m.kind==='volcano'){ctx.moveTo(x,y-r-2);ctx.lineTo(x+r+2,y+r);ctx.lineTo(x-r-2,y+r);ctx.closePath();}
            else if(m.type==='lander'||m.kind==='ice'){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();}
            else ctx.rect(x-r,y-r,r*2,r*2);
            ctx.fill();ctx.stroke();
            if(m.kind==='rover'){ctx.fillStyle='#201b25';ctx.fillRect(x-1,y-1,2,2);}
            if(m.health!==undefined&&m.health<50){ctx.strokeStyle='#ff6b66';ctx.strokeRect(x-r-2,y-r-2,r*2+4,r*2+4);}
            if(m.id===this.selected){ctx.strokeStyle='#9ef0b2';ctx.strokeRect(x-r-3,y-r-3,r*2+6,r*2+6);}
        }
        if(this.waypoint){const wx=X(this.waypoint.x),wy=Y(this.waypoint.y);ctx.strokeStyle=MAP_COLORS.waypoint;ctx.lineWidth=1;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(X(s.player.x/s.state.tileWidth),Y(s.player.y/s.state.tileHeight));ctx.lineTo(wx,wy);ctx.stroke();ctx.setLineDash([]);ctx.strokeRect(wx-5,wy-5,10,10);}
        ctx.restore();
        ctx.strokeStyle='#edac7380';ctx.lineWidth=1;ctx.font=`${large?Math.round(11*density):9}px monospace`;ctx.textAlign='center';
        for(let y=0;y<2;y++)for(let x=0;x<3;x++){ctx.strokeRect(X(x*s.state.zoneWidth),Y(y*s.state.zoneHeight),s.state.zoneWidth*p.scale,s.state.zoneHeight*p.scale);if(large){ctx.fillStyle='#ffe5bc';ctx.fillText(`${x+1} · ${y+1}`,X((x+.5)*s.state.zoneWidth),Y(y*s.state.zoneHeight)+12*density);}}
        const px=Math.round(X(s.player.x/s.state.tileWidth)),py=Math.round(Y(s.player.y/s.state.tileHeight));
        const radius=large?Math.round(3*density):2;
        ctx.fillStyle='#131722';ctx.fillRect(px-radius-2,py-radius-2,radius*2+5,radius*2+5);ctx.fillStyle=MAP_COLORS.player;ctx.fillRect(px-radius,py-radius,radius*2+1,radius*2+1);
        ctx.fillStyle='#9ef0b2';ctx.font=`bold ${large?13:10}px monospace`;ctx.textAlign='left';ctx.fillText('N ↑',6,12);
    }
    destroy(){clearInterval(this.timer);window.removeEventListener('languagechange',this.onLanguage);this.dialog.removeEventListener('cancel',this.onCancel);this.dialog.close();this.dialog.remove();this.root.remove();}
}
if(typeof module!=='undefined'&&module.exports)module.exports={mapProjection};
