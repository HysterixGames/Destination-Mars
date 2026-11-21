// A single delegated glossary works in HUD, inventory, prices and equipment dialogs.
const RESOURCE_SOURCES = {
    regolith:'https://www.nasa.gov/missions/mars-2020-perseverance/perseverance-rover/nasas-perseverance-rover-gets-the-dirt-on-mars/',
    sulfur:'https://science.nasa.gov/resource/curiosity-views-sulfur-crystals-within-a-crushed-rock/',
    food:'https://www.nasa.gov/exploration-research-and-technology/growing-plants-in-space/',
    energy:'https://www.jpl.nasa.gov/news/nasas-insight-mars-lander-gets-a-power-boost/',
    oxygen:'https://www.nasa.gov/reference/environmental-control-and-life-support-systems-eclss/',
    water:'https://science.nasa.gov/mars/facts/',
    waste:'https://www.nasa.gov/reference/environmental-control-and-life-support-systems-eclss/'
};
RESOURCE_SOURCES.materials=RESOURCE_SOURCES.regolith;RESOURCE_SOURCES.battery='https://www.energy.gov/cmei/systems/solar-integration-solar-energy-and-storage-basics';
function initializeResourceHelp(){
    const info=document.createElement('button');info.id='resource-info-button';info.type='button';
    const symbol=document.createElement('span');symbol.textContent='ⓘ';symbol.setAttribute('aria-hidden','true');
    const caption=document.createElement('span');I18n.setText(caption,'glossary.button');info.append(symbol,caption);
    info.dataset.i18nAria='glossary.open';info.setAttribute('aria-label',I18n.t('glossary.open'));
    info.setAttribute('aria-expanded','false');info.setAttribute('aria-controls','resource-help');
    const clock=document.getElementById('mission-clock'),bar=document.createElement('div');bar.className='resource-help-bar';
    clock.before(bar);bar.append(clock,info);
    const tip=document.createElement('aside');tip.id='resource-help';tip.hidden=true;tip.setAttribute('role','tooltip');
    tip.dataset.i18nAria='glossary.open';tip.setAttribute('aria-label',I18n.t('glossary.open'));
    const controls=document.createElement('div');controls.className='resource-help-controls';
    const picker=document.createElement('select');picker.dataset.i18nAria='glossary.choose';picker.setAttribute('aria-label',I18n.t('glossary.choose'));
    for(const key of Object.keys(RESOURCE_SOURCES)){
        const option=document.createElement('option');option.value=key;I18n.setText(option,`glossary.${key}.title`);picker.append(option);
    }
    const close=document.createElement('button');close.type='button';close.textContent='×';
    close.dataset.i18nAria='glossary.close';close.setAttribute('aria-label',I18n.t('glossary.close'));controls.append(picker,close);
    const title=document.createElement('strong'),definition=document.createElement('p'),comparison=document.createElement('p'),source=document.createElement('a');
    source.target='_blank';source.rel='noopener noreferrer';tip.append(controls,title,definition,comparison,source);
    let current=null,timer,leaveTimer,touchClick=null,pinned=false;
    const hide=()=>{
        clearTimeout(timer);clearTimeout(leaveTimer);current?.removeAttribute('aria-describedby');
        current=null;tip.hidden=true;pinned=false;info.setAttribute('aria-expanded','false');
    };
    const render=()=>{
        if(!current?.isConnected){hide();return;}
        const key=current.dataset.resource;
        controls.hidden=!pinned;picker.value=key;tip.setAttribute('role',pinned?'region':'tooltip');
        I18n.setText(title,`glossary.${key}.title`);I18n.setText(definition,`glossary.${key}.definition`);
        I18n.setText(comparison,`glossary.${key}.comparison`);I18n.setText(source,'glossary.source');source.href=RESOURCE_SOURCES[key];
        (current.closest('dialog[open]')??document.body).append(tip);tip.hidden=false;
        const rect=current.getBoundingClientRect();tip.style.left='8px';tip.style.top='8px';
        const box=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-box.width-8,rect.left))+'px';
        tip.style.top=Math.max(8,Math.min(innerHeight-box.height-8,rect.bottom+8))+'px';
    };
    const schedule=(node,delay=650)=>{
        if(!node||node===info||!RESOURCE_SOURCES[node.dataset.resource])return;
        if(node===current&&!tip.hidden){render();return;}hide();current=node;
        timer=setTimeout(()=>{if(current?.isConnected){current.setAttribute('aria-describedby',tip.id);render();}},delay);
    };
    info.addEventListener('click',()=>{
        const wasOpen=pinned&&!tip.hidden;hide();
        if(!wasOpen){
            current=info;pinned=true;info.dataset.resource??='regolith';info.setAttribute('aria-expanded','true');render();
            window.dispatchEvent(new Event('resourceglossaryopen'));picker.focus({preventScroll:true});
        }
    });
    picker.addEventListener('change',()=>{info.dataset.resource=picker.value;render();});
    close.addEventListener('click',()=>{hide();info.focus({preventScroll:true});});
    document.addEventListener('pointerover',e=>{
        if(e.pointerType==='touch'||pinned||info.contains(e.target))return;
        clearTimeout(leaveTimer);schedule(e.target.closest('[data-resource]'));
    });
    document.addEventListener('pointerout',e=>{
        if(pinned||current?.contains(e.relatedTarget)||tip.contains(e.relatedTarget))return;
        if(current?.contains(e.target))leaveTimer=setTimeout(hide,150);
    });
    tip.addEventListener('pointerenter',()=>clearTimeout(leaveTimer));
    tip.addEventListener('pointerleave',()=>{if(!pinned)leaveTimer=setTimeout(hide,150);});
    document.addEventListener('focusin',e=>{if(!pinned&&!tip.contains(e.target))schedule(e.target.closest('[data-resource]'),0);});
    document.addEventListener('focusout',e=>{
        if(pinned||current?.contains(e.relatedTarget)||tip.contains(e.relatedTarget))return;
        leaveTimer=setTimeout(hide,150);
    });
    document.addEventListener('pointerdown',e=>{
        if(info.contains(e.target)||tip.contains(e.target))return;hide();
        if(e.pointerType==='touch'){
            const node=e.target.closest('[data-resource]');
            if(node&&RESOURCE_SOURCES[node.dataset.resource]){
                current=node;timer=setTimeout(()=>{touchClick=node;node.setAttribute('aria-describedby',tip.id);render();},650);
            }
        }
    });
    for(const event of ['pointerup','pointercancel'])document.addEventListener(event,()=>clearTimeout(timer));
    document.addEventListener('click',e=>{
        if(touchClick?.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();}touchClick=null;
    },true);
    window.addEventListener('keydown',e=>{
        if(e.code==='Escape'&&!tip.hidden){e.preventDefault();e.stopImmediatePropagation();const restore=pinned;hide();if(restore)info.focus({preventScroll:true});}
    },true);
    window.addEventListener('languagechange',()=>queueMicrotask(()=>{if(!tip.hidden)render();}));
    window.addEventListener('resize',()=>{if(pinned)render();else hide();});
    document.addEventListener('scroll',e=>{if(!tip.contains(e.target))hide();},true);
    for(const [id,key]of [['energy-bar','materials'],['oxygen-bar','oxygen'],['food-bar','food'],['water-bar','water']]){
        const card=document.getElementById(id)?.closest('.resource-card');if(card){card.dataset.resource=key;card.tabIndex=0;}
    }
}
document.addEventListener('DOMContentLoaded',initializeResourceHelp);
