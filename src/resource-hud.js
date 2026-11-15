class ResourceHUD {
    constructor() {
        this.root = document.getElementById('resource-hud');
        this.nodes = {};
        for (const name of ['energy', 'oxygen', 'food', 'water', 'water-rates', 'food-rates', 'energy-rates', 'oxygen-rates', 'mission-clock', 'resource-warning', 'power-priority']) {
            this.nodes[name] = document.getElementById(name);
        }
        this.bars = { energy: document.getElementById('energy-bar'), oxygen: document.getElementById('oxygen-bar'), food: document.getElementById('food-bar'), water: document.getElementById('water-bar') };
        this.emergency=document.getElementById('oxygen-emergency');this.emergency.hidden=true;this.emergencyActive=false;
        this.root.hidden = false;
    }

    update(snapshot) {
        const active=!!snapshot.oxygenEmergency&&!snapshot.paused&&snapshot.oxygen>0;
        this.emergency.hidden=!active;
        if(active) {
            const countdown=document.getElementById('oxygen-emergency-countdown');
            const content=I18n.t('oxygenEmergencyTime',{seconds:I18n.number(snapshot.autonomy)});
            if(countdown.textContent!==content)countdown.textContent=content;
        }
        if(active!==this.emergencyActive){
            this.emergencyActive=active;
            // Future audio can subscribe to state transitions, without per-frame alarms.
            window.dispatchEvent(new CustomEvent('oxygen-emergency',{detail:{active,seconds:snapshot.autonomy}}));
        }
        const number = value => I18n.number(value);
        const text = (name, value) => {
            if (this.nodes[name].textContent !== value) this.nodes[name].textContent = value;
        };
        text('energy', `${number(snapshot.materials)} / ${number(snapshot.materialCapacity)}`);
        text('oxygen', `${number(snapshot.oxygen)} / ${number(snapshot.oxygenCapacity)}`);
        text('food', `${number(snapshot.food)} / ${number(snapshot.foodCapacity)}`);
        text('water', `${number(snapshot.water)} / ${number(snapshot.waterCapacity)}`);
        text('water-rates', I18n.t(snapshot.refillingWater ? 'waterRefilling' : 'waterReserveHelp'));
        text('food-rates', I18n.t('carriedFoodHelp'));
        text('energy-rates', I18n.t('bagMaterialsHelp'));
        text('oxygen-rates', I18n.t(snapshot.refilling ? 'refillingAutonomy' : 'suitAutonomy', { seconds: number(snapshot.autonomy) }));
        for (const name of ['energy', 'oxygen', 'food', 'water']) {
            const bar = this.bars[name];
            const capacity = name === 'energy' ? snapshot.materialCapacity : snapshot[`${name}Capacity`];
            const value = Math.max(0, Math.min(capacity, name === 'energy' ? snapshot.materials : snapshot[name]));
            const percent = capacity > 0 ? value / capacity * 100 : 0;
            bar.firstElementChild.style.width = `${percent}%`;
            bar.setAttribute('aria-valuemax', capacity);
            bar.setAttribute('aria-valuenow', value);
            bar.setAttribute('aria-valuetext', `${number(value)} / ${number(capacity)} ${name === 'energy' ? I18n.t('bagMaterials') : name === 'oxygen' ? ResourceUI.name('oxygen') : name === 'water' ? ResourceUI.name('water') : I18n.t('rations')}`);
            this.nodes[name].closest('.resource-card').dataset.critical = snapshot[`${name}Critical`];
        }
        const clock = snapshot.clock;
        text('power-priority', I18n.t('powerPriorityIndicator', { priority: I18n.t(snapshot.powerPriority === 'food' ? 'priorityFood' : 'priorityOxygen') }));
        text('mission-clock', I18n.t('clock', { sol: clock.sol, time: `${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}`, phase: I18n.t(clock.daylight ? 'day' : 'night'), paused: snapshot.paused ? ` · ${I18n.t('pause')}` : '' }));
        const warnings = [];
        if (snapshot.oxygen === 0) warnings.push(I18n.t('noOxygen'));
        else if (snapshot.oxygenCritical) warnings.push(I18n.t('lowOxygen'));
        if(snapshot.water===0)warnings.push(I18n.t('noWater',{seconds:number(snapshot.dehydrationRemaining)}));
        else if(snapshot.waterCritical)warnings.push(I18n.t('lowWater'));
        if (snapshot.food === 0) warnings.push(I18n.t('noFood', { seconds: number(snapshot.starvationRemaining) }));
        else if (snapshot.foodCritical) warnings.push(I18n.t('lowFood'));
        text('resource-warning', warnings.join(' '));
        this.nodes['resource-warning'].hidden = warnings.length === 0;
    }

    destroy() { this.root.hidden = true;this.emergency.hidden=true; }
}
