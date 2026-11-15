// Responsive styles are opt-in: ordinary desktop layouts keep their existing rules.
let touchLayoutEnabled;
function updateMobileLayout() {
    const touchDevice=navigator.maxTouchPoints>0&&matchMedia('(any-pointer: coarse)').matches;
    let enabled=touchLayoutEnabled;
    if(enabled===undefined){
        enabled=touchDevice;
        try{const saved=localStorage.getItem('mars-outpost.touch-controls');if(saved!==null)enabled=saved==='true';}catch{}
    }
    document.body.classList.toggle('mobile-ui',(enabled||touchDevice)&&(innerWidth<=1024||innerHeight<=600));
}
window.addEventListener('resize',updateMobileLayout);
document.addEventListener('DOMContentLoaded',updateMobileLayout);

// Touch is a capability, not a reliable device identity. An explicit preference wins.
class TouchControls {
    constructor(scene) {
        this.scene=scene;this.root=document.getElementById('touch-controls');
        this.setting=document.getElementById('touch-controls-enabled');this.pointers=new Map();
        this.query=matchMedia('(any-pointer: coarse)');this.preference=null;
        try { const value=localStorage.getItem('mars-outpost.touch-controls');if(value!==null)this.preference=value==='true'; } catch { /* Session preference still works. */ }
        this.onSetting=()=>{this.preference=this.setting.checked;try{localStorage.setItem('mars-outpost.touch-controls',String(this.preference));}catch{}this.apply();};
        this.onCapability=()=>this.apply();this.onRelease=()=>this.release();this.onContext=e=>e.preventDefault();
        this.onDown=e=>{
            const button=e.target.closest('button[data-code]');if(!button||button.disabled||e.button>0)return;
            e.preventDefault();button.setPointerCapture(e.pointerId);
            const code=button.dataset.code;this.pointers.set(e.pointerId,code);button.classList.add('held');
            if(code!=='ShiftLeft')this.press(code);
        };
        this.onUp=e=>{const code=this.pointers.get(e.pointerId);this.pointers.delete(e.pointerId);if(!this.held(code))this.root.querySelector(`[data-code="${code}"]`)?.classList.remove('held');};
        this.root.addEventListener('pointerdown',this.onDown);this.root.addEventListener('contextmenu',this.onContext);
        for(const event of ['pointerup','pointercancel','lostpointercapture'])this.root.addEventListener(event,this.onUp);
        this.setting.addEventListener('change',this.onSetting);this.query.addEventListener('change',this.onCapability);
        window.addEventListener('blur',this.onRelease);document.addEventListener('visibilitychange',this.onRelease);
        // Repeating arrows move the construction ghost; normal movement reads held state.
        this.repeat=setInterval(()=>{if(['placement','demolition'].includes(scene.construction?.mode))for(const code of new Set(this.pointers.values()))if(code.startsWith('Arrow'))this.press(code,true);},160);
        this.apply();scene.events.once('shutdown',()=>this.destroy());
    }
    held(code){return [...this.pointers.values()].includes(code);}
    press(code,repeat=false){for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true,repeat:type==='keydown'&&repeat}));}
    release(){this.pointers.clear();for(const b of this.root.querySelectorAll('.held'))b.classList.remove('held');}
    apply(){this.enabled=this.preference??(navigator.maxTouchPoints>0&&this.query.matches);this.setting.checked=this.enabled;touchLayoutEnabled=this.enabled;updateMobileLayout();document.body.classList.toggle('touch-enabled',this.enabled);this.release();this.update();}
    update(){this.root.hidden=!this.enabled||!this.scene.player||this.scene.gameOver||this.scene.sleeping||!!this.scene.landing?.active;}
    destroy(){clearInterval(this.repeat);this.release();this.root.hidden=true;document.body.classList.remove('touch-enabled');this.root.removeEventListener('pointerdown',this.onDown);this.root.removeEventListener('contextmenu',this.onContext);for(const event of ['pointerup','pointercancel','lostpointercapture'])this.root.removeEventListener(event,this.onUp);this.setting.removeEventListener('change',this.onSetting);this.query.removeEventListener('change',this.onCapability);window.removeEventListener('blur',this.onRelease);document.removeEventListener('visibilitychange',this.onRelease);}
}
