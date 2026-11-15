class PauseMenu {
    constructor(scene) {
        this.scene = scene;
        this.dialog = document.getElementById('pause-menu');
        this.resumeButton = document.getElementById('resume-game');
        this.previousFocus = null;
        this.hudElement = document.getElementById('resource-hud');
        this.onKeyDown = event => {
            if (scene.devMode?.dialog.open || document.getElementById('morning-report').open) return;
            if (scene.landing?.active) return;
            if (scene.tutorial?.dialog.open) return;
            if (scene.sleeping) return;
            if (event.code !== 'Escape') return;
            event.preventDefault();
            event.stopImmediatePropagation();
            if (scene.gameOver) return;
            if (event.repeat) return;
            if (scene.inventory?.dialog.open) { scene.inventory.close(); return; }
            if (scene.equipment?.isOpen) { scene.equipment.close(); return; }
            if (scene.collection?.active) { scene.collection.cancel(); return; }
            if (scene.construction?.mode) {
                scene.construction.cancel();
                return;
            }
            if (this.dialog.open) this.close();
            else this.open();
        };
        this.onCancel = event => {
            event.preventDefault();
            this.close();
        };
        this.onResume = () => this.close();
        this.onNewGame = () => {
            if (!window.confirm(I18n.t('replaceConfirm'))) return;
            this.close();
            scene.scene.start('TitleScene', { launchNew: true });
        };
        window.addEventListener('keydown', this.onKeyDown, true);
        this.dialog.addEventListener('cancel', this.onCancel);
        this.resumeButton.addEventListener('click', this.onResume);
        document.getElementById('new-game').addEventListener('click', this.onNewGame);
        scene.events.once('shutdown', () => this.destroy());
    }

    open() {
        if (this.dialog.open) return;
        this.pauseWorld();
        this.dialog.style.setProperty('--pause-hud-height', `${this.hudElement.hidden ? 0 : this.hudElement.getBoundingClientRect().height}px`);
        if (!this.hudElement.hidden) this.dialog.prepend(this.hudElement);
        this.dialog.showModal();
        this.resumeButton.disabled = !this.scene.player;
        (this.scene.player ? this.resumeButton : document.getElementById('new-game')).focus({ preventScroll: true });
        this.dialog.scrollTop = 0;
    }

    pauseWorld() {
        this.scene.touchControls?.release();
        this.previousFocus = document.activeElement;
        this.scene.setSimulationPaused(true);
        this.scene.player?.setVelocity(0);
        this.scene.persist();
        // Pausing the scene freezes updates, animations, timers and transition tweens.
        this.scene.scene.pause();
        this.scene.input.keyboard.resetKeys();
        this.scene.input.keyboard.enabled = false;
    }

    close() {
        if (!this.dialog.open || !this.scene.player || !this.scene.simulation || this.scene.persistenceBlocked) return;
        this.dialog.close();
        this.restoreHUD();
        this.resumeWorld();
    }

    resumeWorld() {
        if(!this.scene.player||!this.scene.simulation||this.scene.persistenceBlocked)return;
        this.scene.input.keyboard.resetKeys();
        this.scene.input.keyboard.enabled = true;
        this.scene.scene.resume();
        this.scene.setSimulationPaused(document.hidden);
        if (this.scene.pendingResize) {
            this.scene.pendingResize = false;
            if (this.scene.transitioning) this.scene.finishTransition();
            else this.scene.resizeView();
        }
        if (this.previousFocus instanceof HTMLElement) this.previousFocus.focus();
    }

    restoreHUD() {
        if (this.dialog.contains(this.hudElement)) document.body.prepend(this.hudElement);
    }

    destroy() {
        this.dialog.close();
        this.restoreHUD();
        window.removeEventListener('keydown', this.onKeyDown, true);
        this.dialog.removeEventListener('cancel', this.onCancel);
        this.resumeButton.removeEventListener('click', this.onResume);
        document.getElementById('new-game').removeEventListener('click', this.onNewGame);
    }
}
