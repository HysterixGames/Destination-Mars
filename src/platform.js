// CrazyGames owns progress on its platform, including guest progress.
// Local preferences (language/touch layout) intentionally remain device-local.
const Platform = {
    sdk:null, storage:null, active:false, running:false, loading:false,
    get expected(){
        const portal=url=>{try{return /(^|\.)crazygames\.com$/.test(new URL(url).hostname);}catch{return false;}};
        return window.MARS_CRAZYGAMES===true||portal(location.href)||portal(document.referrer)||new URLSearchParams(location.search).get('crazygames')==='1';
    },
    async init(){
        if(window.MARS_STANDALONE===true){this.storage=localStorage;return;}
        const sdk=window.CrazyGames?.SDK;
        if(!sdk){if(this.expected)throw new Error('CrazyGames SDK unavailable');this.storage=localStorage;return;}
        try{await sdk.init();}catch(error){if(this.expected)throw error;
            // Only a positively identified disabled environment may use local saves.
            if(sdk.environment!=='disabled')throw error;this.storage=localStorage;return;}
        if(sdk.environment==='disabled'){if(this.expected)throw new Error('CrazyGames SDK disabled');this.storage=localStorage;return;}
        if(!['crazygames','local'].includes(sdk.environment))throw new Error('Unknown CrazyGames environment');
        const data=sdk.data;data.getItem('mars-outpost.save.v1'); // Detect a disabled Data module before play.
        this.sdk=sdk;this.active=true;
        this.storage={getItem:key=>data.getItem(key),setItem:(key,value)=>{if(data.getItem(key)!==value)data.setItem(key,value);},removeItem:key=>data.removeItem(key)};
        this.loading=true;this.call('loadingStart');
    },
    call(method){try{this.sdk?.game?.[method]?.();}catch(error){console.warn('CrazyGames event unavailable',method,error);}},
    loadingDone(){if(this.loading){this.loading=false;this.call('loadingStop');}},
    gameplay(running){running=!!running&&this.active;if(this.running===running)return;this.running=running;this.call(running?'gameplayStart':'gameplayStop');},
    bindGame(game){
        const sync=()=>{const scene=game.scene.getScene('MarsScene');
            this.gameplay(!!scene?.player&&!scene.gameOver&&!scene.sleeping&&!scene.landing?.active&&!scene.scene.isPaused()&&!document.hidden&&!document.querySelector('dialog[open]'));};
        game.events.on('poststep',sync);
        document.addEventListener('visibilitychange',()=>{if(document.hidden)this.gameplay(false);else sync();});
        window.addEventListener('pagehide',()=>this.gameplay(false));
        const mute=settings=>{if(game.sound)game.sound.mute=!!settings?.muteAudio;};
        if(this.active){mute(this.sdk.game.settings);this.sdk.game.addSettingsChangeListener?.(mute);}
    }
};
