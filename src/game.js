// Ground-foot sorting keeps perspective independent of artwork height.
function worldDepth(y) { return 1 + y / 100000; }

const PLAYER = {
    frameWidth: 190,
    frameHeight: 255,
    height: 32,
    speed: 40,
    runSpeed: 65,
    animationRate: 16 / 3,
    bodyWidth: 12,
    bodyHeight: 8,
    directionRows: {
        down: 0, left: 1, right: 2, up: 3,
        downLeft: 4, downRight: 5, upLeft: 6, upRight: 7
    }
};


const LIGHTING = { nightOpacity: 0.48, twilightSteps: 6 };

class MarsScene extends Phaser.Scene {
    constructor() {
        super('MarsScene');
    }

    preload() {
        this.load.image('ice-deposits','assets/terrain/ice-deposits-sheet.png');
        this.load.image('excavator-sheet', 'assets/vehicles/excavator-sheet.png');
        this.load.image('landing-flame', 'assets/effects/thruster-flame.png');
        this.load.spritesheet('construction-buildings', 'assets/buildings/buildings-sheet.png', {
            frameWidth: 128, frameHeight: 128
        });
        for (const definition of Object.values(BUILDING_TYPES)) {
            if (definition.image) this.load.image(definition.texture, definition.image);
        }
        this.load.tilemapTiledJSON('marsMap', 'assets/maps/mars-map.json');
        this.load.image('regolith-deposit', 'assets/terrain/regolith-deposit.png');
        this.load.image('hazard-vfx', 'assets/effects/hazard-vfx-sheet.png');
        for (let i=1;i<=3;i++) this.load.image(`meteorite-${i}`, `assets/terrain/meteorite-0${i}.png`);
        this.load.spritesheet('astronaut', 'assets/characters/astronaut-walk-sheet.png', {
            frameWidth: PLAYER.frameWidth,
            frameHeight: PLAYER.frameHeight
        });
        this.load.image('craterSource', 'assets/terrain/mars-tileset.png?v=pixel-dust-1');

    }

    create() {
        const endMenu = document.getElementById('end-menu');
        endMenu.oncancel = event => event.preventDefault();
        document.getElementById('restart-mission').onclick = () => {
            endMenu.close();
            this.scene.start('TitleScene', { launchNew: true });
        };
        this.events.once('shutdown', () => endMenu.close());
        this.saveStatus = document.getElementById('save-status');
        this.zoneLabel = document.getElementById('zone-label');
        const source = this.cache.tilemap.get('marsMap').data;
        this.sourceMap = source;
        const saved = loadGame();
        this.persistenceBlocked = saved.status === 'invalid';
        this.saveWriteBlocked=!!saved.writeBlocked&&!this.startFresh;
        this.pauseMenu = new PauseMenu(this);
        if (this.startFresh) this.persistenceBlocked = false;
        if (this.persistenceBlocked) {
            I18n.setText(this.saveStatus, 'invalidSave');
            this.pauseMenu.open();
            return;
        }
        this.state = !this.startFresh && saved.status === 'loaded' ? saved.state : this.generateWorld(source);
        // A changed tileset must not silently reinterpret an existing save.
        if (this.state.tileWidth !== source.tilewidth || this.state.tileHeight !== source.tileheight) {
            this.persistenceBlocked = true;
            I18n.setText(this.saveStatus, 'invalidTiles');
            this.pauseMenu.open();
            return;
        }
        if (this.state.version === 1) initializeLogistics(this.state, true);
        ensureLander(this.state);
        this.simulation = new Simulation(this.state.simulation, this.state.buildings, SIMULATION_CONFIG, this.state.connections);
        this.hud = new ResourceHUD();
        this.devMode = new DevMode(this);
        const onLanguageChange = () => this.updateSimulationHUD();
        window.addEventListener('languagechange', onLanguageChange);
        this.events.once('shutdown', () => window.removeEventListener('languagechange', onLanguageChange));
        this.simulationLastTime = performance.now();
        createBuildingPlaceholders(this);
        this.zoneWidth = this.state.zoneWidth * this.state.tileWidth;
        this.zoneHeight = this.state.zoneHeight * this.state.tileHeight;
        this.zone = { ...this.state.zone };
        renderMarsLandscape(this);
        this.facing = this.state.player.facing;
        this.player = this.physics.add.sprite(
            this.zone.x * this.zoneWidth + this.state.player.x,
            this.zone.y * this.zoneHeight + this.state.player.y,
            'astronaut', PLAYER.directionRows[this.facing] * 2
        ).setOrigin(0.5, 1).setScale(PLAYER.height / PLAYER.frameHeight).setDepth(worldDepth(this.zone.y*this.zoneHeight+this.state.player.y));
        const scale = this.player.scaleX;
        this.player.body.setSize(PLAYER.bodyWidth / scale, PLAYER.bodyHeight / scale, false);
        this.player.body.setOffset((PLAYER.frameWidth - PLAYER.bodyWidth / scale) / 2,
            PLAYER.frameHeight - PLAYER.bodyHeight / scale);
        this.player.setCollideWorldBounds(true);
        this.transitioning = false;
        this.wasMoving = false;

        for (const [direction, row] of Object.entries(PLAYER.directionRows)) {
            const key = `walk-${direction}`;
            if (!this.anims.exists(key)) {
                this.anims.create({
                    key,
                    frames: this.anims.generateFrameNumbers('astronaut', {
                        start: row * 2,
                        end: row * 2 + 1
                    }),
                    frameRate: PLAYER.animationRate,
                    repeat: -1
                });
            }
        }
        createPlayerIdleAnimations(this, PLAYER);
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keys = this.input.keyboard.addKeys('W,A,S,D');

        this.buildingBodies = this.physics.add.staticGroup();
        this.inventory = new Inventory(this);
        this.construction = new ConstructionSystem(this);
        this.physics.add.collider(this.player, this.buildingBodies);
        // Old saves may contain a player who walked through a building before collisions existed.
        this.restoreFreePosition();
        this.resizeView();
        ensureVolcanoes(this);
        this.iceField = new IceField(this);
        this.collection = new CollectionSystem(this);
        this.collection.syncVisuals();this.restoreFreePosition();
        this.simulation.attachEnvironment({ width: this.state.zoneWidth * 3, height: this.state.zoneHeight * 2,
            zoneWidth: this.state.zoneWidth, zoneHeight: this.state.zoneHeight,
            nodes: this.collection.nodes, collection: this.state.collection, collectionConfig: COLLECTION_CONFIG,
            iceNodes: this.iceField.nodes, bounds: [] });
        this.updateExcavatorBounds();
        this.equipment = new EquipmentSystem(this);
        this.excavatorView = new ExcavatorView(this);
        this.hazardView = new HazardView(this);
        if (this.playLanding) this.landing = new LandingSequence(this);
        else this.tutorial = new Tutorial(this, this.startFresh || saved.status !== 'loaded');
        this.setSimulationPaused(document.hidden);
        const onResize = () => {
            if (this.transitioning && this.scene.isPaused()) {
                this.pendingResize = true;
                return;
            }
            if (this.transitioning) this.finishTransition();
            this.resizeView();
        };
        this.scale.on('resize', onResize);
        const hudObserver = new ResizeObserver(() => {
            // Dialogs temporarily contain the HUD; keep the gameplay reservation unchanged.
            if (this.hud.root.parentElement !== document.body || this.transitioning) return;
            this.resizeView();
        });
        hudObserver.observe(this.hud.root);
        const onHidden = () => {
            this.setSimulationPaused(document.hidden || this.scene.isPaused());
            if (document.hidden) this.persist();
        };
        const onPageHide = () => this.persist();
        document.addEventListener('visibilitychange', onHidden);
        window.addEventListener('pagehide', onPageHide);
        this.time.addEvent({ delay: 2000, loop: true, callback: () => this.persist() });
        this.events.once('shutdown', () => {
            hudObserver.disconnect();
            this.hud.destroy();
            this.scale.off('resize', onResize);
            document.removeEventListener('visibilitychange', onHidden);
            window.removeEventListener('pagehide', onPageHide);
        });
        updateIndustryWorld(this);
        this.touchControls = new TouchControls(this);
        this.minimap = new WorldMinimap(this);
        this.persist();
        if (this.simulation.isDead()) this.endMission();
    }

    init(data) {
        this.startFresh = data.fresh === true;
        this.playLanding = data.landing === true;
        this.industryMarkers = null;
        this.touchControls = null;
        this.landing = null;
        this.gameOver = false;
        this.sleeping = false;
        this.player = null;
        this.construction = null;
        this.inventory = null;
        this.collection = null;
        this.devMode = null;
        this.hazardView = null;
        this.buildingBodies = null;
        this.saveWriteBlocked = false;
        this.equipment = null;
        this.excavatorView = null;
        this.iceField = null;
        this.tutorial = null;
        this.simulation = null;
        this.hud = null;
        document.getElementById('resource-hud').hidden = true;
        document.getElementById('build-button').disabled = true;
        this.pendingResize = false;
    }

    generateWorld(source) {
        const aspect = this.scale.width / this.scale.height;
        let width = source.width;
        let height = source.height;
        if (width * source.tilewidth / (height * source.tileheight) < aspect) {
            width = Math.ceil(height * source.tileheight * aspect / source.tilewidth);
        } else {
            height = Math.ceil(width * source.tilewidth / aspect / source.tileheight);
        }
        // Keep saves bounded even on unusually wide displays.
        width = Phaser.Math.Clamp(width, 20, 512);
        height = Phaser.Math.Clamp(height, 15, 512);
        const original = source.layers.find(layer => layer.type === 'tilelayer').data;
        const probability = original.filter(tile => tile === 2).length / original.length;
        return {
            version: 1, buildings: [], zoneWidth: width, zoneHeight: height,
            tileWidth: source.tilewidth, tileHeight: source.tileheight,
            terrain: Array.from({ length: height * 2 }, () =>
                Array.from({ length: width * 3 }, () => Math.random() < probability ? 2 : 3)),
            zone: { x: 1, y: 0 },
            player: { x: width * source.tilewidth / 2, y: height * source.tileheight / 2, facing: 'down' }
        };
    }

    resizeView() {
        if (this.hud.root.parentElement === document.body && !this.hud.root.hidden) {
            this.hudHeight = Math.ceil(this.hud.root.getBoundingClientRect().height);
        }
        const hudHeight = Math.min(this.hudHeight ?? 0, Math.max(0, this.scale.height - 1));
        const availableHeight = Math.max(1, this.scale.height - hudHeight);
        document.documentElement.style.setProperty('--hud-height', `${hudHeight}px`);
        // Offset the canvas in the DOM: a nonzero viewport Y clips the lower area in Phaser 4.
        this.game.canvas.style.position = 'fixed';
        this.game.canvas.style.left = '0';
        this.game.canvas.style.top = `${hudHeight}px`;
        this.game.canvas.style.zIndex = '0';
        document.getElementById('night-overlay').style.top = `${hudHeight}px`;
        // Local viewport coordinates preserve the full visible area and uniform sprite proportions.
        this.cameras.main.setViewport(0, 0, this.scale.width, availableHeight)
            .setZoom(Math.max(this.scale.width / this.zoneWidth, availableHeight / this.zoneHeight));
        const center = this.cameraCenter();
        this.cameras.main.centerOn(center.x, center.y);
        // The foot collider is smaller than the sprite: keep the whole astronaut on screen at outer edges.
        const sideInset = Math.max(0, (this.player.displayWidth - PLAYER.bodyWidth) / 2);
        const topInset = Math.max(0, this.player.displayHeight - PLAYER.bodyHeight);
        const bounds = this.screenBounds();
        this.physics.world.setBounds(bounds.left + sideInset, bounds.top + topInset,
            bounds.width - sideInset * 2, bounds.height - topInset);
        this.restoreFreePosition();
        this.collection?.relocateHidden();
        this.updateExcavatorBounds();
        I18n.setText(this.zoneLabel, 'zone', { x: this.zone.x + 1, y: this.zone.y + 1 });
    }

    cameraCenter(zone = this.zone) {
        return { x: (zone.x + 0.5) * this.zoneWidth, y: (zone.y + 0.5) * this.zoneHeight };
    }

    screenBounds(zone = this.zone) {
        const camera = this.cameras.main;
        const width = Math.min(this.zoneWidth, camera.width / camera.zoomX);
        const height = Math.min(this.zoneHeight, camera.height / camera.zoomY);
        const left = zone.x * this.zoneWidth + (this.zoneWidth - width) / 2;
        const top = zone.y * this.zoneHeight + (this.zoneHeight - height) / 2;
        return { left, top, width, height, right: left + width, bottom: top + height };
    }

    persist() {
        if (!this.player || this.persistenceBlocked) return false;
        if(this.saveWriteBlocked){I18n.setText(this.saveStatus,Platform.active?'platform.backupFailed':'backupUnavailable');return false;}
        this.state.simulation = this.simulation.serialize();
        // The state remains the last stable position throughout a transition.
        if (!this.transitioning) {
            this.state.zone = { ...this.zone };
            this.state.player = {
                x: this.player.x - this.zone.x * this.zoneWidth,
                y: this.player.y - this.zone.y * this.zoneHeight,
                facing: this.facing
            };
        }
        const saved=saveGame(this.state);
        I18n.setText(this.saveStatus,saved?'saved':'unsaved');
        return saved;
    }

    changeZone(dx, dy) {
        this.collection?.cancel();
        this.destination = { x: this.zone.x + dx, y: this.zone.y + dy };
        const insetX = this.player.displayWidth / 2 + 2;
        const insetY = this.player.displayHeight + 2;
        const bounds = this.screenBounds(this.destination);
        this.arrival = {
            x: dx > 0 ? bounds.left + insetX : dx < 0 ? bounds.right - insetX : this.player.x,
            y: dy > 0 ? bounds.top + insetY : dy < 0 ? bounds.bottom - 2 : this.player.y
        };
        this.player.setVelocity(0);
        // A building on the neighboring edge must not become a teleport destination.
        if (!this.canStandAt(this.arrival.x, this.arrival.y)) return;
        this.persist();
        this.transitioning = true;
        this.construction.button.disabled = true;
        this.player.body.enable = false;
        this.player.anims.stop();
        this.player.setTexture('astronaut', PLAYER.directionRows[this.facing] * 2);
        const camera = this.cameras.main;
        const center = this.cameraCenter(this.destination, this.arrival);
        const targetScroll = camera.getScroll(center.x, center.y);
        this.transitionTween = this.tweens.add({
            targets: camera,
            scrollX: targetScroll.x,
            scrollY: targetScroll.y,
            duration: 400,
            ease: 'Sine.easeInOut',
            onComplete: () => this.finishTransition()
        });
        this.playerTween = this.tweens.add({ targets: this.player,
            x: this.arrival.x, y: this.arrival.y, duration: 400, ease: 'Sine.easeInOut' });
    }

    finishTransition() {
        if (!this.transitioning) return;
        this.transitionTween?.stop();
        this.playerTween?.stop();
        this.zone = this.destination;
        this.construction.button.disabled = false;
        this.player.body.reset(this.arrival.x, this.arrival.y);
        this.player.body.enable = true;
        this.transitioning = false;
        this.resizeView();
        this.persist();
    }

    canStandAt(x, y) {
        return this.physics.overlapRect(x - PLAYER.bodyWidth / 2, y - PLAYER.bodyHeight,
            PLAYER.bodyWidth, PLAYER.bodyHeight, false, true).length === 0;
    }

    restoreFreePosition() {
        const bounds = this.screenBounds();
        const withinScreen = (x, y) => x >= bounds.left + this.player.displayWidth / 2 &&
            x <= bounds.right - this.player.displayWidth / 2 &&
            y >= bounds.top + this.player.displayHeight && y <= bounds.bottom;
        if (withinScreen(this.player.x, this.player.y) && this.canStandAt(this.player.x, this.player.y)) return;
        const candidates = [];
        for (let row = 0; row < this.state.zoneHeight; row++) {
            for (let column = 0; column < this.state.zoneWidth; column++) {
                const x = this.zone.x * this.zoneWidth + (column + 0.5) * this.state.tileWidth;
                const y = this.zone.y * this.zoneHeight + Math.max(PLAYER.height, (row + 0.75) * this.state.tileHeight);
                if (withinScreen(x, y)) candidates.push({ x, y, distance: Math.hypot(x - this.player.x, y - this.player.y) });
            }
        }
        const free = candidates.sort((a, b) => a.distance - b.distance).find(point => this.canStandAt(point.x, point.y));
        if (free) this.player.body.reset(free.x, free.y);
    }

    updateSimulationHUD() {
        if (!this.simulation || !this.hud) return;
        const snapshot = this.simulation.getSnapshot();
        snapshot.paused ||= !!this.tutorial?.freezeTime || !!this.devMode?.freeze;
        this.hud.update(snapshot);
        this.updateNightLighting();
        this.equipment?.refresh();
        if (this.construction?.mode === 'placement') this.construction.refresh();
    }

    updateExcavatorBounds() {
        const env = this.simulation?.fleet?.env;
        if (!env) return;
        env.bounds = [0, 1].flatMap(y => [0, 1, 2].map(x => {
            const b = this.screenBounds({ x, y });
            return { left: b.left / this.state.tileWidth + 1, right: b.right / this.state.tileWidth - 1,
                top: b.top / this.state.tileHeight + 1, bottom: b.bottom / this.state.tileHeight - 1 };
        }));
    }

    updateNightLighting() {
        const state = this.simulation.state;
        const config = this.simulation.config;
        const phase = (state.ticks + state.accumulatorMs / config.stepMs + config.startOffsetSteps) % config.solSteps;
        const dawn = config.daylightStart * config.solSteps / 24;
        const dusk = config.daylightEnd * config.solSteps / 24;
        const smooth = value => {
            const x = Math.max(0, Math.min(1, value));
            return x * x * (3 - 2 * x);
        };
        let strength = phase >= dusk || phase < dawn - LIGHTING.twilightSteps ? 1 : 0;
        if (phase >= dawn - LIGHTING.twilightSteps && phase < dawn) {
            strength = 1 - smooth((phase - dawn + LIGHTING.twilightSteps) / LIGHTING.twilightSteps);
        } else if (phase >= dusk - LIGHTING.twilightSteps && phase < dusk) {
            strength = smooth((phase - dusk + LIGHTING.twilightSteps) / LIGHTING.twilightSteps);
        }
        // Simulation time freezes the fade during pause and restores the right light on reload.
        document.getElementById('night-overlay').style.opacity = (strength * LIGHTING.nightOpacity).toFixed(4);
    }

    setSimulationPaused(paused) {
        if (!this.simulation) return;
        if (paused) this.simulation.cancelRefill();
        this.simulation.setPaused(paused || this.gameOver || !!this.landing?.active);
        if (paused && this.collection) this.collection.root.hidden = true;
        if (paused && this.equipment) this.equipment.hint.hidden = true;
        // Reset the wall-clock baseline so hidden and paused time is never caught up.
        this.simulationLastTime = performance.now();
        this.updateSimulationHUD();
    }

    endMission() {
        if (this.gameOver || this.simulation?.invulnerable) return;
        const oxygenDepleted = this.simulation.state.oxygenMilli === 0;
        const thirst=this.simulation.state.starvationSteps<this.simulation.config.starvationGraceSteps;
        I18n.setText(document.getElementById('end-title'), oxygenDepleted ? 'endTitle' : thirst?'endThirstTitle':'endFoodTitle');
        I18n.setText(document.getElementById('end-reason'), oxygenDepleted ? 'endReason' : thirst?'endThirstReason':'endFoodReason');
        I18n.setText(document.getElementById('end-help'), oxygenDepleted ? 'endHelp' : thirst?'endThirstHelp':'endFoodHelp');
        this.gameOver = true;
        this.touchControls?.release();
        this.touchControls?.update();
        this.equipment?.close();
        this.collection?.cancel();
        this.construction?.cancel();
        this.pauseMenu.dialog.close();
        this.pauseMenu.restoreHUD();
        this.player.setVelocity(0);
        this.player.anims.stop();
        this.setSimulationPaused(true);
        this.persist();
        this.input.keyboard.resetKeys();
        this.input.keyboard.enabled = false;
        document.getElementById('build-button').disabled = true;
        const clock = this.simulation.getSnapshot().clock;
        I18n.setText(document.getElementById('end-summary'), 'endSummary', { sol: clock.sol,
            time: `${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}` });
        document.getElementById('end-menu').showModal();
        document.getElementById('restart-mission').focus();
        this.scene.pause();
    }

    update(time, delta) {
        this.touchControls?.update();
        if(!this.player||!this.simulation)return;
        if(this.player)this.player.setDepth(worldDepth(this.player.y));
        this.devMode?.updateCollisions();
        if (this.gameOver) return;
        if (this.landing?.active) { this.landing.update(delta); this.simulationLastTime = performance.now(); return; }
        if (this.sleeping) { this.simulationLastTime = performance.now(); return; }
        this.tutorial?.update();
        let activeElapsedMs = 0;
        if (this.simulation) {
            const env = this.simulation.fleet?.env;
            if (env) { env.activeDeposit = this.collection.active; env.player = this.equipment.playerPosition(); }
            if (this.simulation.refilling && !this.simulation.inRange(this.simulation.refilling, this.equipment.playerPosition())) this.simulation.cancelRefill();
            if (this.simulation.refillingWater && !this.simulation.inRange(this.simulation.refillingWater, this.equipment.playerPosition())) this.simulation.refillingWater = null;
            const now = performance.now();
            const elapsed = (now - this.simulationLastTime) * (this.devMode?.speed ?? 1);
            if (!document.hidden && !this.devMode?.freeze) activeElapsedMs = elapsed;
            this.simulationLastTime = now;
            const oxygenBefore = this.simulation.state.oxygenMilli;
            const wasRefilling = !!this.simulation.refilling;
            if (!document.hidden && !this.tutorial?.freezeTime && !this.devMode?.freeze && this.simulation.advance(elapsed)) {
                if (wasRefilling && this.simulation.state.oxygenMilli > oxygenBefore) this.tutorial?.record('refilled');
                this.updateSimulationHUD();
                this.collection.syncVisuals();
                this.iceField.refresh();
                updateIndustryWorld(this);
            }
            this.updateNightLighting();
            if (this.simulation.isDead()) {
                this.endMission();
                return;
            }
        }
        this.hazardView?.update();
        this.equipment?.update();
        this.excavatorView?.update(delta);
        if (!this.player || this.transitioning || this.equipment?.isOpen) return;
        if (this.construction?.mode) return;
        const x = Number(this.cursors.right.isDown || this.keys.D.isDown || this.touchControls?.held('ArrowRight'))
            - Number(this.cursors.left.isDown || this.keys.A.isDown || this.touchControls?.held('ArrowLeft'));
        const y = Number(this.cursors.down.isDown || this.keys.S.isDown || this.touchControls?.held('ArrowDown'))
            - Number(this.cursors.up.isDown || this.keys.W.isDown || this.touchControls?.held('ArrowUp'));
        if (this.collection.update(activeElapsedMs, x, y)) return;

        if (x === 0 && y === 0) {
            this.player.setVelocity(0);
            if (this.wasMoving) this.persist();
            this.wasMoving = false;
            this.player.anims.timeScale = 1;
            this.player.play(`idle-${this.facing}`, true);
            return;
        }

        // Normalize diagonal movement; cap long frames after a tab switch.
        const running = this.cursors.shift.isDown || this.touchControls?.held('ShiftLeft');
        const speed = running ? PLAYER.runSpeed : PLAYER.speed;
        this.player.anims.timeScale = running ? PLAYER.runSpeed / PLAYER.speed : 1;
        const distance = speed * Math.min(delta, 50) / 1000 / Math.hypot(x, y);
        this.wasMoving = true;
        const halfWidth = this.player.displayWidth / 2;
        const bounds = this.screenBounds();
        const left = bounds.left;
        const top = bounds.top;
        const nextX = this.player.x + x * distance;
        const nextY = this.player.y + y * distance;
        if (x !== 0 && y !== 0) {
            this.facing = `${y > 0 ? 'down' : 'up'}${x > 0 ? 'Right' : 'Left'}`;
        } else {
            this.facing = x !== 0 ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
        }
        this.player.play(`walk-${this.facing}`, true);
        // Horizontal crossings take priority at corners.
        if (nextX < left + halfWidth && x < 0 && this.zone.x > 0) return this.changeZone(-1, 0);
        if (nextX > bounds.right - halfWidth && x > 0 && this.zone.x < 2) return this.changeZone(1, 0);
        if (nextY < top + this.player.displayHeight && y < 0 && this.zone.y > 0) return this.changeZone(0, -1);
        if (nextY > bounds.bottom && y > 0 && this.zone.y < 1) return this.changeZone(0, 1);
        this.player.setVelocity(x * speed / Math.hypot(x, y), y * speed / Math.hypot(x, y));
    }
}

const config = {
    type: Phaser.AUTO,
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } },
    scale: {
        mode: Phaser.Scale.RESIZE,
        width: window.innerWidth,
        height: window.innerHeight
    },
    backgroundColor: '#171717',
    pixelArt: true,
    roundPixels: true,
    scene: [StudioScene, TitleScene, MarsScene]
};

let game;
(async()=>{
    try{
        await Platform.init();
        game=new Phaser.Game(config);Platform.bindGame(game);
        document.getElementById('platform-loading').hidden=true;
    }catch(error){
        console.error('Progress initialization failed',error);
        I18n.setText(document.getElementById('platform-message'),'platform.failed');
        const retry=document.getElementById('platform-retry');retry.hidden=false;retry.onclick=()=>location.reload();
    }
})();
