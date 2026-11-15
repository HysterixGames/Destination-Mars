// Page-session only. Never persisted with a player's mission.
const DEV_SESSION = { enabled: false };
const KONAMI_CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];

class DevMode {
    constructor(scene) {
        this.scene = scene;
        this.buffer = [];
        this.lastKeyTime = 0;
        this.badge = document.getElementById('dev-mode-badge');
        scene.simulation.invulnerable = DEV_SESSION.enabled;
        this.badge.hidden = !DEV_SESSION.enabled;
        this.onKey = event => {
            if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
                event.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
            const now = performance.now();
            if (now - this.lastKeyTime > 4000) this.buffer = [];
            this.lastKeyTime = now;
            this.buffer.push(event.code); this.buffer = this.buffer.slice(-KONAMI_CODE.length);
            if (!KONAMI_CODE.every((key, index) => this.buffer[index] === key)) return;
            event.preventDefault(); event.stopImmediatePropagation(); this.buffer = [];
            this.toggle();
        };
        window.addEventListener('keydown', this.onKey, true);
        scene.events.once('shutdown', () => {
            window.removeEventListener('keydown', this.onKey, true);
            this.badge.hidden = true;
        });
    }
    toggle() {
        const scene = this.scene;
        DEV_SESSION.enabled = !DEV_SESSION.enabled;
        scene.simulation.invulnerable = DEV_SESSION.enabled;
        this.badge.hidden = !DEV_SESSION.enabled;
        if (DEV_SESSION.enabled && scene.gameOver) {
            document.getElementById('end-menu').close();
            scene.gameOver = false;
            scene.scene.resume();
            scene.input.keyboard.resetKeys(); scene.input.keyboard.enabled = true;
            document.getElementById('build-button').disabled = false;
            scene.setSimulationPaused(document.hidden);
        } else if (!DEV_SESSION.enabled && scene.simulation.isDead()) {
            scene.inventory?.close(); scene.endMission();
        }
        scene.simulationLastTime = performance.now();
        scene.updateSimulationHUD();
    }
}
