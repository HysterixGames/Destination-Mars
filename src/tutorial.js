// Guided objectives observe real world state; they never grant or move resources.
const TUTORIAL_STEPS = [
    { id: 'supplies', target: 'lander' },
    { id: 'networks', selector: '#build-button', target: 'networks' },
    { id: 'operate', running: true, target: 'networks' },
    { id: 'storage', selector: '#build-button', target: 'storage' },
    { id: 'excavators', running: true, target: 'storage' },
    { id: 'resources', target: 'resources' },
    { id: 'greenhouse', running: true, selector: '#build-button', target: 'greenhouse' },
    { id: 'finish', target: 'base', manual: true }
];

// Original 31 micro-steps map forward to grouped chapters; terminal states stay terminal.
const LEGACY_TUTORIAL_CHAPTERS = [0,0,0,0,0,1,1,1,1,2,2,2,2,2,2,3,3,3,3,4,4,4,4,4,4,4,4,4,4,4,4];
function validateTutorial(saved) {
    if (saved === undefined) return undefined;
    if (!saved || ![1, 2].includes(saved.version) || !['offer', 'active', 'completed', 'skipped'].includes(saved.status) ||
        !Number.isInteger(saved.step) || saved.step < 0 || saved.step >= (saved.version === 1 ? LEGACY_TUTORIAL_CHAPTERS.length : TUTORIAL_STEPS.length) ||
        !saved.events || typeof saved.events !== 'object' || Array.isArray(saved.events) ||
        Object.entries(saved.events).some(([key, value]) => !/^[a-zA-Z][a-zA-Z0-9]*$/.test(key) ||
            !Number.isSafeInteger(value) || value < 0) ||
        !saved.origin || !Number.isFinite(saved.origin.x) || !Number.isFinite(saved.origin.y) ||
        !Number.isSafeInteger(saved.stepTick) || saved.stepTick < 0) throw new Error('Invalid tutorial save');
    let step = saved.version === 1 ? LEGACY_TUTORIAL_CHAPTERS[saved.step] : saved.step;
    if (saved.version === 2 && saved.chapter !== undefined) {
        step = TUTORIAL_STEPS.findIndex(chapter => chapter.id === saved.chapter);
        if (step < 0) throw new Error('Unknown tutorial chapter');
    }
    return { ...saved, version: 2, step, chapter: TUTORIAL_STEPS[step].id, events: { ...saved.events } };
}

class Tutorial {
    constructor(scene, fresh) {
        this.scene = scene;
        this.card = document.getElementById('tutorial-card');
        this.dialog = document.getElementById('tutorial-welcome');
        this.state = scene.state.tutorial = validateTutorial(scene.state.tutorial) ?? {
            version: 2, status: fresh ? 'offer' : 'skipped', step: 0, chapter: 'supplies', events: {},
            origin: { x: scene.player.x, y: scene.player.y }, stepTick: scene.simulation.state.ticks
        };
        this.marker = scene.add.graphics().setDepth(2);
        this.onStart = () => {
            this.state.status = 'active'; this.dialog.close(); scene.pauseMenu.resumeWorld();
            this.render(); scene.persist();
        };
        this.onSkip = () => {
            const wasWelcome = this.dialog.open;
            this.state.status = 'skipped'; this.dialog.close();
            if (wasWelcome) scene.pauseMenu.resumeWorld();
            scene.simulationLastTime = performance.now();
            this.render(); scene.updateSimulationHUD(); scene.persist();
        };
        this.onNext = () => {
            if (!this.active) return;
            if (this.step.running) {
                if (!this.exerciseRunning && !this.readyForExercise()) return;
                this.exerciseRunning = !this.exerciseRunning;
                scene.simulationLastTime = performance.now();
                this.render(); scene.updateSimulationHUD();
            } else if (this.step.manual) this.advance();
        };
        this.onCancel = event => event.preventDefault();
        this.onLanguage = () => this.render();
        this.onGlossary = () => {
            if (!this.active) return;
            this.record('glossaryOpened'); this.render();
        };
        this.onToggle = () => { this.compactGuide = !this.compactGuide; this.render(); };
        document.getElementById('tutorial-toggle').addEventListener('click', this.onToggle);
        window.addEventListener('resourceglossaryopen', this.onGlossary);
        document.getElementById('tutorial-start').addEventListener('click', this.onStart);
        for (const id of ['tutorial-skip-welcome', 'tutorial-skip', 'tutorial-skip-pause']) document.getElementById(id).addEventListener('click', this.onSkip);
        document.getElementById('tutorial-next').addEventListener('click', this.onNext);
        this.dialog.addEventListener('cancel', this.onCancel);
        window.addEventListener('languagechange', this.onLanguage);
        scene.events.once('shutdown', () => this.destroy());
        this.render();
        if (this.state.status === 'offer') {
            scene.pauseMenu.pauseWorld(); this.dialog.showModal();
            document.getElementById('tutorial-start').focus();
        }
    }
    get step() { return TUTORIAL_STEPS[this.state.step]; }
    get active() { return this.state.status === 'active'; }
    get freezeTime() { return this.active && (!this.step.running || !this.exerciseRunning); }
    record(name, amount = 1) {
        if (!this.active) return;
        this.state.events[name] = (this.state.events[name] ?? 0) + amount;
        this.scene.persist();
    }
    connected(kind, a, b) {
        const sim = this.scene.simulation;
        return sim.buildings.some(first => first.type === a && sim.group(first.id, kind).some(id => sim.byId.get(id).type === b));
    }
    networkHub() {
        const sim = this.scene.simulation;
        return sim.buildings.find(b => ['base', 'lander'].includes(b.type) &&
            sim.group(b.id, 'cable').some(id => sim.byId.get(id).type === 'solar') &&
            sim.group(b.id, 'cable').some(id => sim.byId.get(id).type === 'oxygenGenerator') &&
            sim.group(b.id, 'pipe').some(id => sim.byId.get(id).type === 'oxygenGenerator'));
    }
    observe() {
        const sim = this.scene.simulation, e = this.state.events;
        if (Object.values(sim.lastRates ?? {}).some(rate => rate.oxygen > 0)) e.oxygenProduced = 1;
        if (Object.values(sim.lastRates ?? {}).some(rate => rate.water > 0)) e.waterPumped = 1;
        if (sim.state.robots.some(robot => robot.energyMilli > 0)) e.robotCharged = 1;
        if (sim.state.robots.some(robot => (robot.cargo.regolith ?? 0) > 0)) e.robotRegolith = 1;
    }
    requirements() {
        const scene = this.scene, sim = scene.simulation, e = this.state.events;
        const has = type => sim.buildings.some(b => b.type === type);
        const robots = sim.state.robots;
        switch (this.step.id) {
            case 'supplies': return [
                ['bag', !!e.inventory && !scene.inventory.dialog.open],
                ['kit', !!e.takeMaterials && ((sim.state.items.regolith ?? 0) >= sim.config.costs.solar.regolith + sim.config.costs.oxygenGenerator.regolith || has('solar') && has('oxygenGenerator'))]
            ];
            case 'networks': return [
                ['machines', has('solar') && has('oxygenGenerator')],
                ['connections', !!this.networkHub()],
                ['generatorWater', this.hasGeneratorWater()]
            ];
            case 'operate': return [
                ['oxygen', !!e.oxygenProduced], ['refill', !!e.refilled], ['food', (sim.state.items.food ?? 0) > 0]
            ];
            case 'storage': return [
                ['storePower', this.connected('cable', 'storage', 'solar')], ['deposit', !!e.storageTransfer]
            ];
            case 'excavators': return [
                ['robot', robots.length > 0], ['charge', !!e.robotCharged]
            ];
            case 'resources': return [
                ['regolith', !!e.harvest || !!e.robotRegolith || scene.collection.nodes.some(n => n.depleted)],
                ['sulfur', (sim.state.items.sulfur ?? 0) >= sim.config.costs.greenhouse.sulfur || has('greenhouse')]
            ];
            case 'greenhouse': return [
                ['cropPower', this.connected('cable', 'greenhouse', 'solar')&&sim.buildings.some(b=>b.type==='greenhouse'&&((sim.state.entities[b.id].items.sulfur??0)>0||sim.state.entities[b.id].growth>0||(sim.state.entities[b.id].items.food??0)>0))],
                ['growth', sim.buildings.some(b => b.type === 'greenhouse' &&
                    (sim.state.entities[b.id].growth > 0 || (sim.state.entities[b.id].items.food ?? 0) > 0))],
                ['water', !!e.waterPumped && sim.state.waterMilli > 0]
            ];
            default: return [];
        }
    }
    hasGeneratorWater(){
        const sim=this.scene.simulation;
        return sim.buildings.some(b=>b.type==='oxygenGenerator'&&(
            sim.total(sim.group(b.id,'waterPipe'),'waterMilli')>0||sim.group(b.id,'waterPipe').some(id=>{
                const pump=sim.byId.get(id);return pump?.type==='waterPump'&&pump.enabled!==false&&sim.pumpIce(pump)&&
                    (sim.total(sim.group(id,'cable'),'energyMilli')>0||sim.clock().daylight&&sim.group(id,'cable').some(powerId=>{const panel=sim.byId.get(powerId);return panel.type==='solar'&&panel.enabled!==false&&(sim.state.entities[powerId].health??100)>0;}));
            })));
    }
    readyForExercise() {
        if (this.step.id === 'operate') return !!this.networkHub() && this.hasGeneratorWater();
        if (this.step.id === 'excavators') return this.scene.simulation.state.robots.length > 0;
        if (this.step.id === 'greenhouse') return this.connected('cable', 'greenhouse', 'solar') && this.connected('cable', 'waterPump', 'solar');
        return true;
    }
    achieved() {
        const checks = this.requirements();
        return !this.step.manual && checks.length > 0 && checks.every(([, done]) => done);
    }
    parameters() {
        const sim = this.scene.simulation, c = sim.config, r = c.excavator;
        if (this.parameterLanguage === I18n.language && this.parameterConfig === c) return this.parameterValues;
        const values = { kit: c.costs.solar.regolith + c.costs.oxygenGenerator.regolith,
            bag: LOGISTICS.player.materials, base: LOGISTICS.base.materials, storage: LOGISTICS.storage.materials,
            robotCost: r.cost, robotCargo: r.cargoCapacity, robotChargeTime: r.batteryMilli / r.chargePerStep,
            robotPower: r.chargePerStep / 1000, sulfur: c.costs.greenhouse.sulfur,
            cropCost: c.costs.greenhouse.regolith, cropTime: c.greenhouseCycleEnergy / c.greenhouseEnergyPerStep,
            harvest: c.greenhouseHarvest, refill: c.refillPerStep / 1000, breathe: c.oxygenUsePerStep / 1000 };
        values.pumpCost = c.costs.waterPump.regolith;
        this.parameterLanguage = I18n.language; this.parameterConfig = c;
        this.parameterValues = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, I18n.number(value, { maximumFractionDigits: 2 })]));
        return this.parameterValues;
    }
    renderChecklist() {
        const list = document.getElementById('tutorial-checklist'), checks = this.requirements(), params = this.parameters();
        while (list.children.length > checks.length) list.lastElementChild.remove();
        checks.forEach(([id, done], index) => {
            const item = list.children[index] ?? list.appendChild(document.createElement('li'));
            const label = I18n.t(`tutorial.check.${id}`, params);
            const text = I18n.t(done ? 'tutorialCheckDone' : 'tutorialCheckTodo', { label });
            if (item.textContent !== text) item.textContent = text;
            item.dataset.done = String(done);
        });
        const next = document.getElementById('tutorial-next');
        next.disabled = this.step.running && !this.exerciseRunning && !this.readyForExercise();
    }
    advance() {
        if (this.state.step === TUTORIAL_STEPS.length - 1) this.state.status = 'completed';
        else this.state.step++;
        this.state.chapter = this.step.id;
        this.state.stepTick = this.scene.simulation.state.ticks;
        document.getElementById('tutorial-details').open = false;
        this.exerciseRunning = false;
        this.compactGuide = false;
        this.scene.simulationLastTime = performance.now();
        this.render(); this.scene.updateSimulationHUD(); this.scene.persist();
    }
    update() {
        if (!this.active || this.scene.gameOver) { this.card.hidden = true; this.marker.clear(); return; }
        this.observe();
        if (this.achieved()) this.advance();
        if (this.active) { this.renderChecklist(); this.drawTargets(); }
    }
    render() {
        this.card.hidden = !this.active;
        document.getElementById('tutorial-skip-pause').hidden = !this.active;
        document.querySelectorAll('.tutorial-target').forEach(node => node.classList.remove('tutorial-target'));
        this.marker.clear(); this.markerKey = null;
        if (!this.active) return;
        document.getElementById('tutorial-meter').max = TUTORIAL_STEPS.length;
        document.getElementById('tutorial-meter').value = this.state.step;
        document.getElementById('tutorial-body').hidden = !!this.compactGuide;
        const toggle = document.getElementById('tutorial-toggle');
        toggle.setAttribute('aria-expanded', String(!this.compactGuide));
        I18n.setText(toggle, this.compactGuide ? 'tutorialExpand' : 'tutorialCollapse');
        I18n.setText(document.getElementById('tutorial-progress'), 'tutorialProgress', { current: this.state.step + 1, total: TUTORIAL_STEPS.length });
        const params = this.parameters();
        I18n.setText(document.getElementById('tutorial-title'), `tutorial.${this.step.id}.title`, params);
        I18n.setText(document.getElementById('tutorial-objective'), `tutorial.${this.step.id}.goal`, params);
        I18n.setText(document.getElementById('tutorial-help'), `tutorial.${this.step.id}.help`, params);
        I18n.setText(document.getElementById('tutorial-clock'), this.freezeTime ? 'tutorialClockStopped' : 'tutorialClockRunning');
        document.getElementById('tutorial-clock').dataset.running = String(!this.freezeTime);
        document.getElementById('tutorial-next').hidden = !this.step.manual && !this.step.running;
        I18n.setText(document.getElementById('tutorial-next'), this.step.running ? this.exerciseRunning ? 'tutorialPauseExercise' : 'tutorialRun' : 'tutorialFinish');
        this.renderChecklist();
        if (this.step.selector) document.querySelector(this.step.selector)?.classList.add('tutorial-target');
        if (this.step.id === 'supplies' && !this.state.events.glossaryOpened)
            document.getElementById('resource-info-button')?.classList.add('tutorial-target');
    }
    drawTargets() {
        const scene = this.scene;
        const target = this.step.id === 'resources'
            ? (this.scene.simulation.state.items.sulfur ?? 0) < this.scene.simulation.config.costs.greenhouse.sulfur ? 'volcano' : 'deposit'
            : this.step.target;
        let points = [];
        if (target === 'player') points = [{ column: scene.player.x / scene.state.tileWidth - 0.5, row: scene.player.y / scene.state.tileHeight - 1, width: 1, height: 1 }];
        else if (target === 'deposit') {
            const nodes = scene.collection.nodes.filter(n => !n.depleted && n.zoneX === scene.zone.x && n.zoneY === scene.zone.y);
            nodes.sort((a, b) => scene.collection.distance(a) - scene.collection.distance(b));
            points = nodes.slice(0, 1).map(n => ({ ...n, width: depositSize(n), height: depositSize(n) }));
        } else points = scene.state.buildings.filter(b => (target === 'networks' ? ['base', 'lander', 'solar', 'oxygenGenerator'].includes(b.type) : b.type === target))
            .map(b => ({ ...b, width: LOGISTICS[b.type].width, height: LOGISTICS[b.type].height }));
        const key = JSON.stringify(points);
        if (key === this.markerKey) return;
        this.markerKey = key; this.marker.clear().lineStyle(2, 0xffe5bc, 1);
        for (const point of points) this.marker.strokeRect(point.column * scene.state.tileWidth - 2, point.row * scene.state.tileHeight - 2,
            point.width * scene.state.tileWidth + 4, point.height * scene.state.tileHeight + 4);
    }
    destroy() {
        this.card.hidden = true; this.dialog.close(); this.marker.destroy();
        document.querySelectorAll('.tutorial-target').forEach(node => node.classList.remove('tutorial-target'));
        document.getElementById('tutorial-start').removeEventListener('click', this.onStart);
        for (const id of ['tutorial-skip-welcome', 'tutorial-skip', 'tutorial-skip-pause']) document.getElementById(id).removeEventListener('click', this.onSkip);
        document.getElementById('tutorial-next').removeEventListener('click', this.onNext);
        this.dialog.removeEventListener('cancel', this.onCancel);
        window.removeEventListener('languagechange', this.onLanguage);
        window.removeEventListener('resourceglossaryopen', this.onGlossary);
        document.getElementById('tutorial-toggle').removeEventListener('click', this.onToggle);
    }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { TUTORIAL_STEPS, validateTutorial, Tutorial };
