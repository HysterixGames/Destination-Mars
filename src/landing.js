const LANDING = { descentMs: 4500, settleMs: 700 };

class LandingSequence {
    constructor(scene) {
        this.scene = scene;
        this.active = true;
        this.elapsed = 0;
        const lander = scene.state.buildings.find(b => b.type === 'lander');
        this.groundSprite = scene.buildingBodies.getChildren().find(s => s.getData('building') === lander);
        this.x = (lander.column + 1) * scene.state.tileWidth;
        this.y = (lander.row + 2) * scene.state.tileHeight;
        const width = scene.state.tileWidth * 2, height = scene.state.tileHeight * 2;
        this.width = width;
        this.height = height;
        this.groundSprite.setVisible(false);
        scene.construction.connectionGraphics?.setVisible(false);
        scene.construction.portGraphics?.setVisible(false);
        scene.construction.portSprites?.forEach(sprite => sprite.setVisible(false));
        scene.player.setVisible(false).setVelocity(0);
        scene.input.keyboard.resetKeys();
        scene.input.keyboard.enabled = false;
        scene.hud.root.hidden = true;
        scene.hudHeight = 0;
        scene.resizeView();
        this.altitude = Math.max(scene.screenBounds().height * 1.3, height * 5);
        this.shadow = scene.add.graphics().setDepth(0.4);
        this.dust = scene.add.graphics().setDepth(3);
        this.actor = scene.add.image(this.x, this.y - this.altitude, 'lander').setOrigin(0.5, 1).setDisplaySize(width, height).setDepth(4);
        this.flames = [-0.23, 0.23].map(() => scene.add.image(0, 0, 'landing-flame').setOrigin(0.5, 0.05).setDepth(3.5));
        document.body.classList.add('landing-active');
        document.getElementById('intro-screen').hidden = false;
        this.onSkip = () => this.finish();
        this.onKey = event => { if (event.code === 'Escape') { event.preventDefault(); this.finish(); } };
        document.getElementById('intro-skip').addEventListener('click', this.onSkip);
        window.addEventListener('keydown', this.onKey);
        document.getElementById('intro-skip').focus({ preventScroll: true });
        scene.state.tutorial ??= { version: 2, status: 'offer', step: 0, chapter: 'supplies', events: {},
            origin: { x: scene.player.x, y: scene.player.y }, stepTick: scene.simulation.state.ticks };
        scene.events.once('shutdown', () => this.cleanup());
        scene.simulation.setPaused(true);
        this.draw();
    }
    update(delta) {
        if (document.hidden) return;
        this.elapsed += Math.min(delta, 50);
        this.draw();
        if (this.elapsed >= LANDING.descentMs + LANDING.settleMs) this.finish();
    }
    draw() {
        const t = Math.min(1, this.elapsed / LANDING.descentMs), ease = 1 - (1 - t) ** 3;
        const x = Math.round(this.x + Math.sin(t * Math.PI * 2) * 5 * (1 - t));
        const y = Math.round(this.y - this.altitude * (1 - ease));
        this.actor.setPosition(x, y).setAngle(Math.sin(t * Math.PI * 2) * 2 * (1 - t));
        this.shadow.clear().fillStyle(0x172635, 0.1 + ease * 0.25).fillRect(Math.round(this.x - this.width * (0.2 + 0.18 * ease)), this.y - 6,
            Math.round(this.width * (0.4 + 0.36 * ease)), 6);
        this.flames.forEach((flame, index) => {
            const flicker = (Math.floor(this.elapsed / 75) + index) % 3;
            flame.setVisible(t < 1).setPosition(Math.round(x + (index ? 0.23 : -0.23) * this.width), y - this.height * 0.04)
                .setDisplaySize(10 + flicker * 2, (14 + flicker * 4) * (1 - t * 0.3));
        });
        this.dust.clear();
        if (t > 0.78) {
            const settle = Math.max(0, this.elapsed - LANDING.descentMs) / LANDING.settleMs;
            for (let i = 0; i < 12; i++) {
                const side = i % 2 ? 1 : -1, spread = (t - 0.78) * 100 + settle * 35 + (i % 6) * 3;
                this.dust.fillStyle(i % 3 ? 0xc88a54 : 0xedac73, Math.max(0, 0.6 * (1 - settle)))
                    .fillRect(Math.round(this.x + side * spread), Math.round(this.y - 3 - (i % 3) * 3), 3 + i % 3, 2);
            }
        }
    }
    finish() {
        if (!this.active) return;
        this.active = false;
        const scene = this.scene;
        this.cleanup();
        this.groundSprite.setVisible(true);
        scene.construction.connectionGraphics?.setVisible(true);
        scene.construction.portGraphics?.setVisible(true);
        scene.construction.renderConnections();
        scene.player.setVisible(true);
        scene.hud.root.hidden = false;
        scene.input.keyboard.resetKeys(); scene.input.keyboard.enabled = true;
        scene.resizeView();
        scene.setSimulationPaused(document.hidden);
        scene.tutorial = new Tutorial(scene, true);
        scene.simulationLastTime = performance.now();
        scene.updateSimulationHUD(); scene.persist();
    }
    cleanup() {
        if (this.cleaned) return;
        this.cleaned = true;
        this.active = false;
        this.actor.destroy(); this.shadow.destroy(); this.dust.destroy();
        this.flames.forEach(f => f.destroy());
        document.getElementById('intro-screen').hidden = true;
        document.body.classList.remove('landing-active');
        document.getElementById('intro-skip').removeEventListener('click', this.onSkip);
        window.removeEventListener('keydown', this.onKey);
    }
}
