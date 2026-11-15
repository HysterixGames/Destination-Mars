const EXCAVATOR_SPRITES = {
    columns: 4, rows: 4, size: 32, baseline: 27 / 32, moveFps: 8, harvestFps: 4,
    directions: { south: 0, west: 1, east: 2, north: 3 }
};

function excavatorPose(robot, motion, ticks, fraction, snap = false) {
    const moving = !snap && motion?.tick === ticks;
    const x = moving ? motion.from.x + (motion.to.x - motion.from.x) * fraction : robot.x;
    const y = moving ? motion.from.y + (motion.to.y - motion.from.y) * fraction : robot.y;
    const facing = moving ? motion.facing : robot.facing ?? 'east';
    const time = ticks + fraction;
    const column = moving ? 1 + Math.floor(time * EXCAVATOR_SPRITES.moveFps) % 2 :
        robot.status === 'harvest' ? Math.floor(time * EXCAVATOR_SPRITES.harvestFps) % 2 * 3 : 0;
    return { x, y, facing, frame: EXCAVATOR_SPRITES.directions[facing] * EXCAVATOR_SPRITES.columns + column, moving };
}

class ExcavatorView {
    constructor(scene) {
        this.scene = scene;
        this.sprites = new Map();
        const texture = scene.textures.get('excavator-sheet'), source = texture.getSourceImage();
        if (!texture.has('pose-0')) for (let frame = 0; frame < 16; frame++) texture.add(`pose-${frame}`, 0,
            frame % 4 * source.width / 4, Math.floor(frame / 4) * source.height / 4, source.width / 4, source.height / 4);
        this.panel = document.getElementById('excavators-panel');
        this.rows = document.getElementById('excavator-list');
        this.createButton = document.getElementById('create-excavator');
        this.onCreate = () => {
            const home = scene.equipment.selected;
            if (home && scene.simulation.fleet.create(home.id, scene.equipment.playerPosition())) {
                scene.inventory.changed(); this.refreshPanel(); scene.updateSimulationHUD();
            }
        };
        this.onLanguage = () => this.refreshPanel();
        this.createButton.addEventListener('click', this.onCreate);
        window.addEventListener('languagechange', this.onLanguage);
        scene.events.once('shutdown', () => {
            this.panel.hidden = true; this.rows.replaceChildren();
            this.createButton.removeEventListener('click', this.onCreate);
            window.removeEventListener('languagechange', this.onLanguage);
        });
        this.update(0, true);
    }
    update(delta = 0, snap = false) {
        const scene = this.scene, sim = scene.simulation, ticks = sim.state.ticks;
        if (snap || ticks - (this.previousTick ?? ticks) > 1) this.snapTick = ticks;
        const fraction = Math.max(0, Math.min(1, sim.state.accumulatorMs / sim.config.stepMs));
        for(const [id,sprite] of this.sprites)if(!sim.state.robots.some(r=>r.id===id)){sprite.destroy();this.sprites.delete(id);}
        for (const robot of sim.state.robots) {
            let sprite = this.sprites.get(robot.id);
            const pose = excavatorPose(robot, sim.fleet.motion.get(robot.id), ticks, fraction, this.snapTick === ticks);
            const x = (pose.x + 0.5) * scene.state.tileWidth, y = (pose.y + 0.75) * scene.state.tileHeight;
            if (!sprite) {
                sprite = scene.add.image(x, y, 'excavator-sheet', `pose-${pose.frame}`)
                    .setOrigin(0.5, EXCAVATOR_SPRITES.baseline).setDisplaySize(EXCAVATOR_SPRITES.size, EXCAVATOR_SPRITES.size).setDepth(0.8);
                this.sprites.set(robot.id, sprite);
            }
            const event = sim.state.hazards?.event;
            const phase = event && ticks >= event.start && event.type === 'solar' && !sim.hazards.docked(robot) && robot.health !== 0
                ? ((ticks + fraction - event.start) % sim.hazards.config.pulse) : 2;
            const lift = phase < 1 ? Math.sin(phase * Math.PI) * 12 : 0;
            sprite.setDepth(worldDepth(y));
            sprite.setPosition(x, y - lift).setFrame(`pose-${pose.frame}`).setFlipX(false).setAngle(lift ? Math.sin(phase*Math.PI*2)*12 : 0);
            if (robot.health === 0) sprite.setTint(0x665b59); else if ((robot.health??100)<50) sprite.setTint(0xd99a74); else if(robot.mode==='transport')sprite.setTint(0x8acbe8);else sprite.clearTint();
        }
        this.previousTick = ticks;
        this.refreshPanel();
    }
    refreshPanel() {
        const scene = this.scene, selected = scene.equipment.selected, sim = scene.simulation, config = sim.config.excavator;
        this.panel.hidden = !scene.equipment.isOpen || selected?.type !== 'storage';
        if (this.panel.hidden) return;
        const costSignature = `${I18n.language}:${config.cost}`;
        if (this.createButton.dataset.costSignature !== costSignature) {
            this.createButton.dataset.costSignature = costSignature;
            const text = document.createElement('span'); text.textContent = I18n.t('ui.createExcavator');
            this.createButton.replaceChildren(text, ResourceUI.cost({regolith:config.cost}));
        }
        this.createButton.disabled = scene.inventory.get('regolith') < config.cost || sim.state.robots.length >= config.maxRobots || !sim.fleet.perimeter(selected).length;
        const robots = sim.state.robots.filter(r => r.homeId === selected.id), signature = `${selected.id}:${I18n.language}:${robots.map(r => r.id+':'+r.mode).join(',')+':'+sim.buildings.map(b=>b.id).join(',')}`;
        document.getElementById('excavator-empty').hidden = robots.length > 0;
        if (this.signature !== signature) {
            this.signature = signature; this.rows.replaceChildren();
            for (const robot of robots) {
                const row = document.createElement('div'); row.className = 'excavator-row'; row.dataset.robot = robot.id;
                const title = document.createElement('p'), stats = document.createElement('div'); stats.className = 'stock-grid';
                const label = document.createElement('label'); label.textContent = I18n.t('excavatorResource');
                const select = document.createElement('select');
                for (const resource of ['regolith', 'transport']) {
                    const option = document.createElement('option'); option.value = resource; option.textContent = I18n.t(`resource.${resource}`); select.append(option);
                }
                label.append(select);
                const program = (mode, active, recall = false) => {
                    if (sim.fleet.program(robot.id, mode, active, scene.equipment.playerPosition(), recall)) {
                        scene.persist(); this.refreshPanel(); scene.updateSimulationHUD();
                    }
                };
                select.onchange = () => {if(!sim.fleet.cargo(robot)){robot.mode=select.value;robot.route=null;robot.target=null;robot.work=0;robot.forceReturn=true;sim.fleet.invalidate();scene.persist();this.refreshPanel();}else select.value=robot.mode;};
                const toggle = document.createElement('button'); toggle.type = 'button'; toggle.onclick = () => program(robot.mode, !robot.active);
                const recall = document.createElement('button'); recall.type = 'button'; I18n.setText(recall, 'recallExcavator');
                recall.onclick = () => program(robot.mode, robot.active, true);
                row.append(title, stats, label, toggle, recall);if(robot.mode==='transport')row.append(transportRouteControls(scene,robot));this.rows.append(row);
            }
        }
        for (const row of this.rows.children) {
            const robot = robots.find(r => r.id === row.dataset.robot), paragraphs = row.querySelectorAll('p');
            I18n.setText(paragraphs[0], 'excavatorNameStatus', { id: robot.id.slice(1), status: I18n.t(`excavator.${robot.status}`) });
            ResourceUI.metrics(row.children[1], [
                {id:'cargo',resource:'materials',value:sim.fleet.cargo(robot),cap:config.cargoCapacity},
                {id:'battery',resource:'battery',value:robot.energyMilli / 1000,cap:config.batteryMilli / 1000,detail:I18n.t('hazard.condition',{health:I18n.number(robot.health??100)})},
                {id:'regolith',resource:'regolith',value:I18n.number(robot.cargo.regolith ?? 0)},
                {id:'sulfur',resource:'sulfur',value:I18n.number(robot.cargo.sulfur ?? 0)},
                ...['waste','food'].filter(k=>robot.cargo[k]>0).map(k=>({id:k,resource:k,value:I18n.number(robot.cargo[k])}))
            ]);
            row.querySelector('select').value = robot.mode;
            I18n.setText(row.querySelector('button'), robot.active ? 'pauseExcavator' : 'startExcavator');
        }
    }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { EXCAVATOR_SPRITES, excavatorPose };
