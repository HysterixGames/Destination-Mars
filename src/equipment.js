const EQUIPMENT_RANGE_TILES = 1.5;

class EquipmentSystem {
    constructor(scene) {
        this.scene = scene;
        this.panel = document.getElementById('equipment-panel');
        this.hint = document.getElementById('equipment-hint');
        this.toggle = document.getElementById('equipment-toggle');
        this.priority = document.getElementById('power-priority-select');
        this.sleep = document.getElementById('sleep-in-base');
        this.refill = document.getElementById('refill-suit');
        this.waterRefill = document.getElementById('refill-water');
        this.transfers = document.getElementById('equipment-transfers');
        this.selected = null;
        this.onKey = event => {
            if (scene.landing?.active) return;
            if ((scene.simulation.refilling || scene.simulation.refillingWater) && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) {
                this.close(); return;
            }
            if (event.code !== 'KeyE' || event.repeat || scene.gameOver || scene.transitioning ||
                scene.scene.isPaused() || scene.construction?.mode || scene.collection?.active ||
                document.querySelector('dialog[open]')) return;
            if (this.isOpen) { event.preventDefault(); this.close(); return; }
            const building = this.nearest();
            const deposit = scene.collection?.nearest();
            if (!building || (deposit && scene.collection.distance(deposit) < this.distance(building))) return;
            event.preventDefault();
            this.open(building);
        };
        this.onToggle = () => {
            if (!this.isOpen || !BUILDING_TYPES[this.selected.type].controllable || scene.gameOver) return;
            this.selected.enabled = this.selected.enabled === false;
            scene.simulation.setBuildings(scene.state.buildings);
            scene.updateSimulationHUD();
            scene.persist();
        };
        this.onPriority = () => {
            if (!this.isOpen || !scene.simulation.setPowerPriority(this.priority.value)) return;
            scene.updateSimulationHUD();
            scene.persist();
        };
        this.onClose = () => this.close();
        this.onConnectTouching = () => { if (this.isOpen) scene.construction.connectTouching(this.selected); };
        document.getElementById('connect-touching').addEventListener('click', this.onConnectTouching);
        this.onRefill = () => {
            if (!this.isOpen) return;
            if (scene.simulation.refilling) scene.simulation.cancelRefill();
            else scene.simulation.startRefill(this.selected.id, this.playerPosition());
            scene.updateSimulationHUD(); scene.persist();
        };
        this.refill.addEventListener('click', this.onRefill);
        this.onWaterRefill = () => {
            if (!this.isOpen) return;
            if (scene.simulation.refillingWater) scene.simulation.refillingWater = null;
            else scene.simulation.startWaterRefill(this.selected.id, this.playerPosition());
            scene.updateSimulationHUD(); scene.persist();
        };
        this.waterRefill.addEventListener('click', this.onWaterRefill);
        this.onDismissNotice = () => { scene.state.logisticsNotice = false; this.refresh(); scene.persist(); };
        document.getElementById('dismiss-logistics-notice').addEventListener('click', this.onDismissNotice);
        this.onSleep = async () => {
            if (!this.isOpen || !BUILDING_TYPES[this.selected.type].shelter || scene.gameOver ||
                scene.sleeping || scene.simulation.paused || scene.simulation.clock().daylight ||
                this.distance(this.selected) > EQUIPMENT_RANGE_TILES) return;
            scene.sleeping = true;
            const baseId = this.selected.id;
            this.close();
            scene.scene.pause();
            scene.input.keyboard.enabled = false;
            const curtain = document.createElement('dialog');
            curtain.className = 'sleep-curtain';
            curtain.setAttribute('aria-hidden', 'true');
            curtain.addEventListener('cancel', event => event.preventDefault());
            document.body.append(curtain);
            curtain.showModal();
            let result;
            try {
                await curtain.animate([{ opacity: 0 }, { opacity: 1 }],
                    { duration: 350, fill: 'forwards' }).finished;
                if (scene.simulation.fleet) scene.simulation.fleet.env.activeDeposit = scene.collection.active;
                result = scene.simulation.skipNight(baseId, this.playerPosition());
                scene.collection?.regenerate();
                scene.collection?.syncVisuals();
                scene.iceField?.refresh();
                scene.excavatorView?.update(0, true);
                scene.updateSimulationHUD();
                scene.updateNightLighting();
                scene.persist();
                await curtain.animate([{ opacity: 1 }, { opacity: 0 }],
                    { duration: 500, delay: 150, fill: 'forwards' }).finished;
            } finally {
                curtain.close();
                curtain.remove();
                scene.sleeping = false;
                scene.simulationLastTime = performance.now();
                scene.scene.resume();
                scene.input.keyboard.resetKeys();
                scene.input.keyboard.enabled = !scene.gameOver;
            }
            if(result?.survived&&result.morning){
                const m=result.morning;
                I18n.setText(document.getElementById('morning-warning'),m.missed?'forecast.missed':m.falseAlarm?'forecast.falseAlarm':m.occurred?'forecast.occurred':'forecast.calm');
                I18n.setText(document.getElementById('morning-damage'),'forecast.damage',{panels:I18n.number(m.panelDamage),robots:I18n.number(m.robotDamage),destroyed:I18n.number(m.destroyed)});
                scene.pauseMenu.pauseWorld();this.morningDialog.showModal();document.getElementById('morning-close').focus();
            }
            if (result && !result.survived) scene.endMission();
            else if (result?.interrupted) {
                this.open(scene.state.buildings.find(b => b.id === baseId));
                I18n.setText(document.getElementById('transfer-message'), 'sleepInterrupted');
            }
        };
        this.morningDialog=document.getElementById('morning-report');
        this.onMorningClose=()=>{this.morningDialog.close();scene.pauseMenu.resumeWorld();};
        this.onMorningCancel=e=>{e.preventDefault();this.onMorningClose();};
        document.getElementById('morning-close').addEventListener('click',this.onMorningClose);
        this.morningDialog.addEventListener('cancel',this.onMorningCancel);
        this.onLanguage = () => {this.refresh();this.update();};
        window.addEventListener('keydown', this.onKey);
        window.addEventListener('languagechange', this.onLanguage);
        this.toggle.addEventListener('click', this.onToggle);
        this.priority.addEventListener('change', this.onPriority);
        this.sleep.addEventListener('click', this.onSleep);
        document.getElementById('close-equipment').addEventListener('click', this.onClose);
        this.refresh();
        scene.events.once('shutdown', () => {
            this.morningDialog.close();
            document.getElementById('morning-close').removeEventListener('click',this.onMorningClose);
            this.morningDialog.removeEventListener('cancel',this.onMorningCancel);
            this.panel.hidden = true;
            this.hint.hidden = true;
            window.removeEventListener('keydown', this.onKey);
            window.removeEventListener('languagechange', this.onLanguage);
            this.toggle.removeEventListener('click', this.onToggle);
            this.priority.removeEventListener('change', this.onPriority);
            this.sleep.removeEventListener('click', this.onSleep);
            this.refill.removeEventListener('click', this.onRefill);
            this.waterRefill.removeEventListener('click', this.onWaterRefill);
            document.getElementById('connect-touching').removeEventListener('click', this.onConnectTouching);
            document.getElementById('dismiss-logistics-notice').removeEventListener('click', this.onDismissNotice);
            document.getElementById('close-equipment').removeEventListener('click', this.onClose);
        });
    }

    get isOpen() { return !this.panel.hidden; }

    playerPosition() { return { x: this.scene.player.x / this.scene.state.tileWidth, y: this.scene.player.y / this.scene.state.tileHeight }; }

    distance(building) {
        const state=this.scene.state,box=buildingGroundBounds(building,state.tileWidth,state.tileHeight);
        return Math.hypot((this.scene.player.x-Phaser.Math.Clamp(this.scene.player.x,box.x,box.x+box.width))/state.tileWidth,
            (this.scene.player.y-Phaser.Math.Clamp(this.scene.player.y,box.y,box.y+box.height))/state.tileHeight);
    }

    nearest() {
        return this.scene.state.buildings.filter(building =>
            Math.floor(building.column / this.scene.state.zoneWidth) === this.scene.zone.x &&
            Math.floor(building.row / this.scene.state.zoneHeight) === this.scene.zone.y &&
            this.distance(building) <= EQUIPMENT_RANGE_TILES)
            .sort((a, b) => this.distance(a) - this.distance(b))[0];
    }

    open(building) {
        if(building.type==='volcano'){this.scene.collection.startVolcano(building);return;}
        this.selected = building;
        this.previousFocus = document.activeElement;
        this.scene.collection?.cancel();
        this.scene.player.setVelocity(0);
        this.scene.player.anims.stop();
        this.scene.input.keyboard.resetKeys();
        this.scene.input.keyboard.enabled = false;
        this.panel.hidden = false;
        this.transferSignature = null;
        document.getElementById('transfer-message').textContent = '';
        this.hint.hidden = true;
        this.refresh();
        if(BUILDING_TYPES[building.type].shelter)this.scene.persist();
        document.getElementById('close-equipment').focus({ preventScroll: true });
    }

    close() {
        if (!this.isOpen) return false;
        this.panel.hidden = true;
        this.scene.simulation.cancelRefill();
        this.selected = null;
        this.scene.input.keyboard.resetKeys();
        this.scene.input.keyboard.enabled = !this.scene.gameOver && !this.scene.scene.isPaused();
        if (this.previousFocus instanceof HTMLElement) this.previousFocus.focus();
        return true;
    }

    refresh() {
        for (const sprite of this.scene.buildingBodies.getChildren()) {
            const building = sprite.getData('building');
            if (building?.type === 'solar') { const health=this.scene.simulation.state.entities[building.id].health??100; if(health<100)sprite.setTint(health===0?0x665b59:0xd99a74);else sprite.clearTint(); }
            if (building) {const visual=sprite.getData('visual')??sprite;visual.setAlpha(BUILDING_TYPES[building.type].controllable && building.enabled === false ? 0.45 : 1);}
        }
        if (!this.isOpen || !this.selected) return;
        const building = this.selected;
        const definition = BUILDING_TYPES[building.type];
        const snapshot = this.scene.simulation.getSnapshot();
        const forecastPanel=document.getElementById('night-forecast');forecastPanel.hidden=!definition.shelter;
        if(definition.shelter)I18n.setText(document.getElementById('forecast-text'),this.scene.simulation.hazards.forecast().risk?'forecast.high':'forecast.low');
        this.sleep.hidden = !definition.shelter;
        this.sleep.disabled = snapshot.clock.daylight;
        document.getElementById('sleep-help').hidden = !definition.shelter;
        I18n.setText(document.getElementById('equipment-title'), definition.labelKey);
        this.toggle.hidden = !definition.controllable;
        I18n.setText(this.toggle, building.type === 'solar' ? building.enabled === false ? 'hazard.unfoldOne' : 'hazard.foldOne' : building.enabled === false ? 'turnOn' : 'turnOff');
        this.toggle.setAttribute('aria-pressed', String(building.enabled !== false));
        this.priority.value = snapshot.powerPriority;
        const local = this.scene.simulation.getBuildingSnapshot(building.id);
        const touching = this.scene.construction.touchingCablePlan(building);
        const connect = document.getElementById('connect-touching');
        const connectionCost = touching.length * this.scene.simulation.config.costs.cable.regolith;
        connect.hidden = !touching.length;
        connect.disabled = this.scene.inventory.get('regolith') < connectionCost;
        I18n.setText(connect, 'connectTouching', { cost: I18n.number(connectionCost) });
        const number = v => I18n.number(v);
        const powerNode = document.getElementById('equipment-power');
        powerNode.hidden = !local.power;
        if (local.power) this.displayPower(powerNode, local.power);
        const growth=document.getElementById('equipment-growth');growth.hidden=building.type!=='greenhouse';growth.value=Math.floor(local.progress*100);
        const status = document.getElementById('equipment-status');
        I18n.setText(status, building.enabled === false ? 'ui.off' : 'ui.running');
        status.hidden = !definition.controllable;
        if (building.type === 'greenhouse') I18n.setText(status, 'ui.growth', { value: number(Math.floor(local.progress * 100)) });
        if (building.type === 'volcano') {
            status.hidden = false;
            I18n.setText(status, 'volcanoProduction', { amount: this.scene.simulation.config.sulfurYield,
                seconds: this.scene.simulation.config.sulfurIntervalSteps - (local.productionProgress ?? 0) });
        }
        if(building.type==='waterPump'){
            const pump=this.scene.simulation.pumpStatus(building.id);
            I18n.setText(status,pump.key,{remaining:number((pump.ice?.remainingMilli??0)/1000)});
        }
        const outputs = [];
        for (const resource of ['oxygen', 'water']) if (building.type === (resource === 'oxygen' ? 'oxygenGenerator' : 'waterPump')) {
            outputs.push({ id: resource, resource, value: I18n.t('ui.rate', { value: number((local.rates[resource] ?? 0) / 1000) }), detail: I18n.t('ui.production') });
        }
        if(building.type==='oxygenGenerator')outputs.push({id:'waterInput',resource:'water',value:I18n.t('ui.rate',{value:number((local.rates.waterUsed??0)/1000)}),detail:I18n.t('ui.consumption')});
        ResourceUI.metrics(document.getElementById('equipment-output'), outputs);
        const network = document.getElementById('equipment-network');
        network.hidden = !local.power;
        I18n.setText(network, local.powered ? 'networkPowered' : 'networkUnpowered');
        const reserve = (id, resource, value, cap, networkValue, networkCap) => ({ id, resource, value, cap,
            detail: networkCap ? I18n.t('ui.networkReserve', { value: number(networkValue), cap: number(networkCap) }) : '' });
        const reserves = [
            reserve('energy', 'energy', local.energyMilli / 1000, local.capacities.energyMilli / 1000, local.networkEnergy, local.networkEnergyCapacity),
            reserve('oxygen', 'oxygen', local.oxygenMilli / 1000, local.capacities.oxygenMilli / 1000, local.networkOxygen, local.networkOxygenCapacity),
            reserve('water', 'water', local.waterMilli / 1000, local.capacities.waterMilli / 1000, local.networkWater, local.networkWaterCapacity),
            reserve('materials', 'materials', materialCount(local.items), local.capacities.materials),
            reserve('food', 'food', local.items.food ?? 0, local.capacities.food)
        ].filter(entry => entry.cap > 0 || entry.detail).map(entry => {
            if (entry.cap === 0) {
                const networkValues = { energy: [local.networkEnergy, local.networkEnergyCapacity], oxygen: [local.networkOxygen, local.networkOxygenCapacity], water: [local.networkWater, local.networkWaterCapacity] }[entry.resource];
                [entry.value, entry.cap] = networkValues; entry.detail = I18n.t('ui.connectedOnly');
            }
            return entry;
        });
        if(building.type==='battery') {
            const battery=reserves.find(r=>r.id==='energy');
            if(battery){battery.resource='battery';battery.detail=I18n.t('electric.percent',{percent:I18n.number(battery.cap?Math.round(battery.value/battery.cap*100):0)});}
        }
        ResourceUI.metrics(document.getElementById('equipment-stocks'), reserves);
        this.waterRefill.hidden = !this.scene.simulation.canSupplyDrinkingWater(building.id);
        this.waterRefill.disabled = !snapshot.refillingWater && (snapshot.water >= snapshot.waterCapacity || local.networkWater <= 0);
        this.actionLabel(this.waterRefill, 'water', snapshot.refillingWater ? 'ui.stopFill' : 'ui.fillWater');
        document.getElementById('logistics-notice').hidden = !this.scene.state.logisticsNotice;
        document.getElementById('dismiss-logistics-notice').hidden = !this.scene.state.logisticsNotice;
        this.refill.hidden = !['base', 'lander', 'oxygenGenerator'].includes(building.type);
        this.refill.disabled = !snapshot.refilling && (snapshot.oxygen >= snapshot.oxygenCapacity || local.networkOxygen <= 0);
        this.actionLabel(this.refill, 'oxygen', snapshot.refilling ? 'ui.stopFill' : 'ui.fillOxygen');
        this.renderTransfers(local);
        const warning = document.getElementById('equipment-warning');
        warning.hidden = building.type !== 'oxygenGenerator' || building.enabled === false || !local.rates.limited;
    }

    renderTransfers(local) {
        const sim = this.scene.simulation, player = sim.state.items;
        const resources = [...new Set([...Object.keys(local.items), ...Object.keys(player)])].sort();
        const signature = `${local.id}:${I18n.language}:${resources.join(',')}`;
        if (signature !== this.transferSignature) {
            this.transferSignature = signature;
            this.transfers.replaceChildren();
            for (const resource of resources) {
                const row = document.createElement('div'); row.className = 'transfer-row';
                const label = document.createElement('div'); label.className = 'transfer-heading';
                label.append(ResourceUI.label(resource), document.createElement('span')); row.append(label);
                for (const direction of ['take', 'store']) for (const amount of [1, 10, Number.MAX_SAFE_INTEGER]) {
                    const button = document.createElement('button'); button.type = 'button';
                    button.dataset.direction = direction; button.dataset.amount = amount;
                    button.onclick = () => {
                        const result = sim.transferItems(direction === 'take' ? local.id : 'player', direction === 'take' ? 'player' : local.id, resource, amount, this.playerPosition());
                        if (result.amount) {
                            const type = this.scene.simulation.byId.get(local.id).type;
                            if (['base', 'lander'].includes(type)) this.scene.tutorial?.record(`${direction === 'take' ? 'take' : 'store'}${resource === 'food' ? 'Food' : 'Materials'}`, result.amount);
                            if (type === 'storage' && direction === 'store') this.scene.tutorial?.record('storageTransfer', result.amount);
                        }
                        I18n.setText(document.getElementById('transfer-message'), result.amount ? 'transferDone' : result.reason, { amount: I18n.number(result.amount) });
                        this.scene.inventory.changed(); this.scene.updateSimulationHUD();
                    };
                    let group = row.querySelector(`[data-transfer-group="${direction}"]`);
                    if (!group) {
                        group = document.createElement('div'); group.className = 'transfer-actions'; group.dataset.transferGroup = direction;
                        const heading = document.createElement('span'); heading.className = 'transfer-direction';
                        heading.textContent = I18n.t(direction === 'take' ? 'ui.take' : 'ui.store'); group.append(heading); row.append(group);
                    }
                    group.append(button);
                }
                row.dataset.resource = resource; this.transfers.append(row);
            }
        }
        for (const row of this.transfers.children) {
            const resource = row.dataset.resource, isFood = resource === 'food';
            const name = Object.hasOwn(TRANSLATIONS, `resource.${resource}`) ? I18n.t(`resource.${resource}`) : resource;
            row.firstElementChild.lastElementChild.textContent = `${I18n.t('ui.here')} ${I18n.number(local.items[resource] ?? 0)}  ·  ${I18n.t('ui.bag')} ${I18n.number(player[resource] ?? 0)}`;
            for (const button of row.querySelectorAll('button')) {
                const take = button.dataset.direction === 'take';
                const free = take ? isFood ? LOGISTICS.player.food - (player.food ?? 0) : LOGISTICS.player.materials - materialCount(player)
                    : isFood ? local.capacities.food - (local.items.food ?? 0) : local.capacities.materials - materialCount(local.items);
                const quantity = Math.min(Number(button.dataset.amount), (take ? local.items : player)[resource] ?? 0, free);
                button.disabled = quantity <= 0 || !take && this.selected.type === 'volcano';
                const key = Number(button.dataset.amount) === Number.MAX_SAFE_INTEGER ? take ? 'takeMax' : 'storeMax' : take ? 'takeAmount' : 'storeAmount';
                button.textContent = Number(button.dataset.amount) === Number.MAX_SAFE_INTEGER ? I18n.t('ui.all') : I18n.number(Number(button.dataset.amount));
                const accessible = `${name}: ${I18n.t(key, { amount: I18n.number(quantity) })}`;
                button.setAttribute('aria-label', accessible); button.title = accessible;
            }
        }
    }

    update() {
        const nearby = this.isOpen ? this.selected : this.nearest();
        const power = nearby ? this.scene.simulation.getNetworkPower(nearby.id) : null;
        const powerHUD = document.getElementById('network-power-hud');
        powerHUD.hidden = false;
        if (power) this.displayPower(powerHUD, power);
        else if (powerHUD.dataset.power !== 'none') {
            delete powerHUD.dataset.metrics; powerHUD.classList.remove('stock-grid', 'power-grid');
            I18n.setText(powerHUD, 'networkPowerNearby'); powerHUD.dataset.power = 'none';
        }
        if (this.isOpen || this.scene.transitioning || this.scene.construction?.mode || this.scene.scene.isPaused() || this.scene.collection?.messageMs > 0) {
            this.hint.hidden = true;
            return;
        }
        const building = this.nearest();
        const deposit = this.scene.collection?.nearest();
        this.hint.hidden = !building || !!deposit && this.scene.collection.distance(deposit) < this.distance(building);
        if (!this.hint.hidden) {
            const snapshot = this.scene.simulation.getBuildingSnapshot(building.id);
            if (building.type === 'volcano') {
                I18n.setText(this.hint, 'volcanoPrompt', { amount: I18n.number(snapshot.items.sulfur ?? 0) });
                return;
            }
            I18n.setText(this.hint, 'equipmentPrompt', { name: I18n.t(BUILDING_TYPES[building.type].labelKey) });
        }
    }

    actionLabel(node, resource, key) {
        delete node.dataset.i18n;
        if (node.dataset.labelKey === key && node.dataset.language === I18n.language) return;
        node.dataset.labelKey = key; node.dataset.language = I18n.language;
        node.replaceChildren(ResourceUI.label(resource, I18n.t(key)));
    }

    displayPower(node, power) {
        const rate = value => I18n.t('ui.rate', { value: I18n.number(value) });
        delete node.dataset.i18n; delete node.dataset.i18nParams;
        node.classList.add('stock-grid', 'power-grid');
        const reserve = power.capacity > 0 ? [{ id:'reserve',resource:'battery',label:I18n.t('electric.reserve'),value:power.stored,cap:power.capacity,
            detail:I18n.t('electric.percent',{percent:I18n.number(Math.round(power.stored/power.capacity*100))}) }] : [];
        let condition=I18n.t(power.status);
        if(power.net < 0 && power.stored > 0)condition=I18n.t('electric.autonomy',{seconds:I18n.number(Math.floor(power.stored/-power.net))});
        ResourceUI.metrics(node, [
            ...reserve,
            { id: 'production', resource: 'energy', label: I18n.t('ui.production'), value: rate(power.production) },
            { id: 'consumption', resource: 'energy', label: I18n.t('ui.consumption'), value: rate(power.consumption) },
            { id: 'balance', resource: 'energy', label: I18n.t('ui.balance'), value: `${power.net > 0 ? '+' : ''}${rate(power.net)}`, detail: condition }
        ]);
        node.dataset.power = power.status;
    }
}
