class StudioScene extends Phaser.Scene {
    constructor(){super('StudioScene');}
    create(){
        this.splash=document.getElementById('studio-splash');this.logo=document.getElementById('studio-logo');this.finished=false;
        this.onSkip=()=>this.finish();
        this.onKey=e=>{if(['Escape','Enter','Space'].includes(e.code)){e.preventDefault();this.finish();}};
        document.getElementById('studio-skip').addEventListener('click',this.onSkip);window.addEventListener('keydown',this.onKey);
        this.play();
    }
    async play(){
        try{await this.logo.decode();}catch{this.finish();return;}
        if(this.finished)return;
        const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const frames=reduced?[{opacity:1},{opacity:1}]:[
            {opacity:0,transform:'scale(0.96)',offset:0},
            {opacity:1,transform:'scale(1)',offset:0.25},
            {opacity:1,transform:'scale(1)',offset:0.4},
            {opacity:1,transform:'scale(1.055)',offset:0.48},
            {opacity:1,transform:'scale(1)',offset:0.56},
            {opacity:1,transform:'scale(1)',offset:0.8},
            {opacity:0,transform:'scale(1)',offset:1}
        ];
        this.animation=this.logo.animate(frames,{duration:reduced?900:2200,easing:'ease-in-out',fill:'forwards'});
        try{await this.animation.finished;if(!this.finished)this.finish();}catch{ /* Skipping cancels the logo animation. */ }
    }
    finish(){
        if(this.finished)return;this.finished=true;
        this.animation?.cancel();this.logo.style.opacity='0';
        document.getElementById('studio-skip').removeEventListener('click',this.onSkip);window.removeEventListener('keydown',this.onKey);
        this.scene.start('TitleScene');
        const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const fade=this.splash.animate([{opacity:1},{opacity:0}],{duration:reduced?0:550,fill:'forwards'});
        fade.finished.then(()=>{this.splash.hidden=true;fade.cancel();});
    }
}

class TitleScene extends Phaser.Scene {
    constructor() { super('TitleScene'); }
    init(data) { this.launchNew = data.launchNew === true; }
    create() {
        Platform.loadingDone();
        this.title = document.getElementById('title-screen');
        this.intro = document.getElementById('intro-screen');
        this.language = document.getElementById('title-language-select');
        this.phase = 'title';
        document.body.classList.add('front-end');
        this.title.hidden = false;
        this.intro.hidden = true;
        const saved = loadGame();
        const continueButton = document.getElementById('title-continue');
        continueButton.hidden = saved.status !== 'loaded';
        const warning = document.getElementById('title-save-warning');
        warning.hidden = !saved.writeBlocked&&!['invalid', 'unavailable'].includes(saved.status);
        if (!warning.hidden) I18n.setText(warning, saved.writeBlocked?(Platform.active?'platform.backupFailed':'backupUnavailable'):saved.status === 'invalid' ? 'titleInvalidSave' : Platform.active?'platform.failed':'titleStorageUnavailable');
        this.onNew = () => {
            if (this.phase !== 'title') return;
            if (['loaded', 'invalid'].includes(saved.status) && !window.confirm(I18n.t('replaceConfirm'))) return;
            if(!clearGame()){I18n.setText(warning,'platform.saveFailed');warning.hidden=false;return;} this.playIntro();
        };
        this.onContinue = () => { if (this.phase === 'title') { this.phase = 'starting'; this.scene.start('MarsScene', { fresh: false }); } };
        this.onLanguage = () => { this.language.value = I18n.language; };
        this.onSelectLanguage = () => I18n.setLanguage(this.language.value);
        document.getElementById('title-new-game').addEventListener('click', this.onNew);
        continueButton.addEventListener('click', this.onContinue);
        this.language.addEventListener('change', this.onSelectLanguage);
        window.addEventListener('languagechange', this.onLanguage);
        this.events.once('shutdown', () => {
            this.title.hidden = this.intro.hidden = true;
            document.body.classList.remove('front-end');
            document.getElementById('title-new-game').removeEventListener('click', this.onNew);
            continueButton.removeEventListener('click', this.onContinue);
            this.language.removeEventListener('change', this.onSelectLanguage);
            window.removeEventListener('languagechange', this.onLanguage);
        });
        this.onLanguage();
        if (this.launchNew) { if(!clearGame()){I18n.setText(warning,'platform.saveFailed');warning.hidden=false;return;} this.playIntro(); }
        else (saved.status === 'loaded' ? continueButton : document.getElementById('title-new-game')).focus({ preventScroll: true });
    }
    playIntro() {
        this.phase = 'starting';
        this.scene.start('MarsScene', { fresh: true, landing: true });
    }
}
