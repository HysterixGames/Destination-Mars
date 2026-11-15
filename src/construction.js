// Add future buildings here; footprints are measured in map tiles.
const CONSTRUCTION_RANGE_TILES = 3;
const NETWORK_STYLE = {
    waterPipe: { outline: 0x29455f, width: 6, fill: 0x3d81bd, inner: 4, highlight: 0x96ceec },
    cable: { outline: 0x68482f, width: 4, fill: 0xc99b43, inner: 2, highlight: 0xf2d18a },
    pipe: { outline: 0x652f35, width: 6, fill: 0xd65b61, inner: 4, highlight: 0xffb1a3 }
};
const BUILDING_TYPES = {
    waterPump: { labelKey: 'building.waterPump', texture: 'water-pump', image: 'assets/buildings/water-pump.png', width: 1, height: 1, controllable: true },
    waterTank: { labelKey: 'building.waterTank', texture: 'water-tank', width: 1, height: 1 },
    waterPipe: { labelKey: 'building.waterPipe', texture: 'water-pipe', width: 1, height: 1, connection: true },
    lander: { labelKey: 'building.lander', texture: 'lander', image: 'assets/buildings/lander.png', width: 2, height: 2, unbuildable: true },
    volcano: { labelKey: 'building.volcano', texture: 'volcano', image: 'assets/terrain/volcano-v2.png', width: 2, height: 2, visualScale: 3, unbuildable: true },
    storage: { labelKey: 'building.storage', texture: 'construction-buildings', frame: 0, width: 2, height: 2, visualScale: 2 },
    greenhouse: { labelKey: 'building.greenhouse', texture: 'construction-buildings', frame: 1, width: 2, height: 2, visualScale: 2, controllable: true },
    base: { labelKey: 'building.base', texture: 'construction-buildings', frame: 2, width: 2, height: 2, visualScale: 2, shelter: true },
    solar: { labelKey: 'building.solar', texture: 'solar-building', image: 'assets/buildings/solar-panel.png', width: 1, height: 1, controllable: true },
    oxygenGenerator: { labelKey: 'building.oxygenGenerator', texture: 'oxygen-building', image: 'assets/buildings/oxygen-generator.png', width: 1, height: 1, controllable: true },
    battery: { labelKey: 'building.battery', texture: 'battery-building', image: 'assets/buildings/battery.png', width: 1, height: 1 },
    oxygenTank: { labelKey: 'building.oxygenTank', texture: 'tank-building', image: 'assets/buildings/oxygen-tank.png', width: 1, height: 1 },
    recovery: { labelKey: 'building.recovery', texture: 'recovery-building', width: 1, height: 1, unbuildable: true },
    cable: { labelKey: 'building.cable', texture: 'cable-link', width: 1, height: 1, connection: true },
    pipe: { labelKey: 'building.pipe', texture: 'pipe-link', width: 1, height: 1, connection: true }
};

// Temporary code-drawn textures; replace with artist-provided PNGs when available.
function createBuildingPlaceholders(scene) {
    for (let direction = 0; direction < 4; direction++) {
        if (scene.textures.exists(`water-port-${direction}`)) continue;
        const g = scene.make.graphics({ x: 0, y: 0, add: false });
        const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][direction];
        g.fillStyle(0x29455f).fillRect(Math.min(6, 6 + dx * 6), Math.min(6, 6 + dy * 6), 4 + Math.abs(dx * 6), 4 + Math.abs(dy * 6));
        g.fillStyle(0x3d81bd).fillRect(Math.min(7, 7 + dx * 6), Math.min(7, 7 + dy * 6), 2 + Math.abs(dx * 6), 2 + Math.abs(dy * 6));
        g.fillStyle(0x172635).fillRect(3, 3, 10, 10);
        g.fillStyle(0x8d9da7).fillRect(4, 4, 8, 8);
        g.fillStyle(0x3d81bd).fillRect(7, 5, 2, 2).fillRect(6, 7, 4, 4);
        g.generateTexture(`water-port-${direction}`, 16, 16); g.destroy();
    }

    for (const [type, definition] of Object.entries(BUILDING_TYPES)) {
        if (definition.frame !== undefined || definition.image || scene.textures.exists(definition.texture)) continue;
        const g = scene.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(0x182635).fillRect(0, 0, 32, 32);
        if (definition.connection) {
            g.clear();
            const style = NETWORK_STYLE[type], offset = type === 'cable' ? 11 : type === 'pipe' ? 18 : 26;
            for (const [color, width] of [[style.outline, style.width], [style.fill, style.inner], [style.highlight, 1]]) {
                const edge = Math.round(offset - width / 2);
                g.fillStyle(color).fillRect(0, edge, 32, width).fillRect(edge, 0, width, 32);
            }
        } else if (type === 'waterTank') {
            g.clear().fillStyle(0x172635).fillRect(6, 2, 20, 28);
            g.fillStyle(0x8d9da7).fillRect(8, 4, 16, 24);
            g.fillStyle(0x3d81bd).fillRect(10, 9, 12, 15);
            g.fillStyle(0xb3e5f2).fillRect(12, 11, 2, 10);
        } else if (['battery', 'oxygenTank', 'recovery'].includes(type)) {
            g.fillStyle(type === 'battery' ? 0xe6b74a : type === 'oxygenTank' ? 0x80d9df : 0xc88a54).fillRect(5, 5, 22, 22);
            g.fillStyle(0x172635).fillRect(9, 13, 14, 4);
            if (type === 'battery') g.fillRect(14, 8, 4, 14);
        } else if (type === 'solar') {
            g.fillStyle(0x9aabb7).fillRect(2, 3, 28, 24);
            g.fillStyle(0x315f8c).fillRect(4, 5, 24, 20);
            g.lineStyle(1, 0x84b7cf);
            for (const x of [12, 20]) g.lineBetween(x, 5, x, 25);
            g.lineBetween(4, 15, 28, 15);
            g.fillStyle(0x9aabb7).fillRect(6, 28, 4, 4).fillRect(22, 28, 4, 4);
        } else {
            g.fillStyle(0x9aabb7).fillRect(5, 3, 22, 27);
            g.fillStyle(0xe4e9e4).fillRect(7, 5, 18, 4);
            g.fillStyle(0x315f8c).fillRect(9, 12, 14, 10);
            g.fillStyle(0x98deb6).fillRect(12, 15, 8, 4);
            g.fillStyle(0x182635).fillRect(9, 26, 4, 4).fillRect(19, 26, 4, 4);
        }
        g.generateTexture(definition.texture, 32, 32);
        g.destroy();
    }
}

class ConstructionSystem {
    constructor(scene) {
        this.scene = scene;
        this.mode = null;
        this.ghost = null;
        this.footprint = null;
        scene.state.buildings ??= [];
        this.button = document.getElementById('build-button');
        this.menu = document.getElementById('build-menu');
        this.hint = document.getElementById('build-placement');
        this.status = document.getElementById('placement-status');
        const options = document.getElementById('building-options');
        options.replaceChildren();
        this.labelUpdates = [];
        const categories = {
            habitat: ['base','storage'], power: ['solar','battery'],
            lifeSupport: ['oxygenGenerator','oxygenTank','waterPump','waterTank'],
            food: ['greenhouse'], networks: ['cable','pipe','waterPipe']
        };
        const navigation=document.createElement('nav');navigation.className='construction-categories';
        navigation.setAttribute('data-i18n-aria','buildCategories');navigation.setAttribute('aria-label',I18n.t('buildCategories'));options.append(navigation);
        const groups=new Map(),tabs=new Map();
        const showCategory=id=>{
            this.category=id;
            for(const [key,group]of groups)group.hidden=key!==id;
            for(const [key,tab]of tabs)tab.setAttribute('aria-pressed',String(key===id));
        };
        for(const id of Object.keys(categories)) {
            const tab=document.createElement('button');tab.type='button';tab.onclick=()=>showCategory(id);navigation.append(tab);tabs.set(id,tab);
            const group=document.createElement('section');group.id=`construction-category-${id}`;
            const title=document.createElement('h3');title.id=`construction-heading-${id}`;group.setAttribute('aria-labelledby',title.id);
            const grid=document.createElement('div');grid.className='menu-actions';group.append(title,grid);options.append(group);groups.set(id,group);
            this.labelUpdates.push(()=>{I18n.setText(tab,`buildCategory.${id}`);I18n.setText(title,`buildCategory.${id}`);});
        }
        showCategory('habitat');

        for (const [type, definition] of Object.entries(BUILDING_TYPES)) {
            if (definition.unbuildable) continue;
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.building = type;
            const image = document.createElement('img');
            image.src = definition.image || scene.textures.getBase64(definition.texture, definition.frame);
            image.alt = '';
            const label = document.createElement('span');
            const updateLabel = () => {
            const c = scene.simulation.config;
            const effects = {
                base: I18n.t('localBaseEffect'),
                greenhouse: I18n.t('greenhouseEffect'),
                storage: I18n.t('localStorageEffect'),
                battery: I18n.t('localBatteryEffect'), oxygenTank: I18n.t('localTankEffect'),
                waterPump: I18n.t('waterPumpEffect'), waterTank: I18n.t('waterTankEffect'), waterPipe: I18n.t('waterPipeEffect'),
                cable: I18n.t('cableEffect'), pipe: I18n.t('pipeEffect'),
                solar: I18n.t('solarEffect', { rate: I18n.number(c.solarEnergyPerStep / 1000) }),
                oxygenGenerator: I18n.t('generatorEffect', { rate: I18n.number(c.generatorTransferPerStep / 1000) })
            };
            const cost = c.costs[type];
            button.disabled = !scene.simulation.canAfford(type, scene.inventory.items);
            label.textContent = `${I18n.t(definition.labelKey)} · ${definition.width} × ${definition.height}`;
            const details = document.createElement('small');
            details.textContent = I18n.t(`ui.build.${type}`);
            button.title = effects[type];
            const costs = ResourceUI.cost(cost); costs.classList.add('building-cost');
            label.append(costs); 
            label.append(document.createElement('br'), details);
            };
            updateLabel();
            this.labelUpdates.push(updateLabel);
            button.append(image, label);
            button.onclick = () => this.select(type);
            const category=Object.keys(categories).find(id=>categories[id].includes(type))??'habitat';
            groups.get(category).lastElementChild.append(button);
        }
        for (const building of scene.state.buildings) this.renderBuilding(building);
        this.renderConnections();
        this.onLanguageChange = () => this.refreshEconomy();
        window.addEventListener('languagechange', this.onLanguageChange);
        this.onOpen = () => this.open();
        this.onCancel = event => { event.preventDefault(); this.cancel(); };
        this.onKeyDown = event => this.handleKey(event);
        this.onConfirm = () => this.confirm();
        this.onClose = () => this.cancel();
        this.button.addEventListener('click', this.onOpen);
        this.menu.addEventListener('cancel', this.onCancel);
        document.getElementById('close-build-menu').addEventListener('click', this.onClose);
        document.getElementById('confirm-building').addEventListener('click', this.onConfirm);
        document.getElementById('cancel-building').addEventListener('click', this.onClose);
        window.addEventListener('keydown', this.onKeyDown, true);
        const demolitionOptions=document.getElementById('demolition-options');
        demolitionOptions.replaceChildren();
        for(const kind of ['cable','pipe','waterPipe','building','robot']) {
            const button=document.createElement('button');button.type='button';
            I18n.setText(button,`demo.${kind}`);button.onclick=()=>this.selectDemolition(kind);demolitionOptions.append(button);
        }
        this.button.disabled = false;
        this.refreshEconomy();
        scene.events.once('shutdown', () => this.destroy());
    }

    refreshEconomy() {
        this.labelUpdates.forEach(update => update());
        I18n.setText(document.getElementById('build-balance'), 'regolithStock', {
            amount: I18n.number(this.scene.inventory.get('regolith'))
        });
        document.getElementById('build-balance').textContent += ` · ${I18n.t('resource.sulfur')} : ${I18n.number(this.scene.inventory.get('sulfur'))}`;
        if (['placement','demolition'].includes(this.mode)) this.refresh();
    }

    stopPlayer() {
        this.scene.collection?.cancel();
        this.scene.input.keyboard.resetKeys();
        this.scene.player.setVelocity(0);
        this.scene.player.anims.stop();
        this.scene.player.setTexture('astronaut', PLAYER.directionRows[this.scene.facing] * 2);
        this.scene.wasMoving = false;
    }

    open() {
        if (this.scene.landing?.active) return;
        if (this.scene.transitioning || this.scene.scene.isPaused()) return;
        this.scene.equipment?.close();
        this.cancel();
        this.stopPlayer();
        this.refreshEconomy();
        this.scene.persist();
        this.mode = 'menu';
        I18n.setText(document.getElementById('pause-hint'), 'cancelHint');
        this.menu.prepend(this.scene.hud.root);
        this.menu.showModal();
        this.menu.scrollTop = 0;
    }

    select(type) {
        this.menu.close();
        this.restoreHUD();
        this.mode = 'placement';
        I18n.setText(document.getElementById('confirm-building'),'confirmBuild');
        this.type = type;
        const scene = this.scene;
        const definition = BUILDING_TYPES[type];
        const direction = scene.facing;
        const dx = direction.toLowerCase().includes('left') ? -1 : direction.toLowerCase().includes('right') ? 1 : 0;
        const dy = direction.startsWith('up') ? -1 : direction.startsWith('down') ? 1 : 0;
        const playerColumn = Math.floor(scene.player.x / scene.state.tileWidth);
        const playerRow = Math.floor((scene.player.y - 1) / scene.state.tileHeight);
        // Anchor the near side of the footprint in front of the player's feet.
        this.column = playerColumn + (dx < 0 ? -definition.width : dx > 0 ? 1 : -Math.floor((definition.width - 1) / 2));
        this.row = playerRow + (dy < 0 ? -definition.height : dy > 0 ? 1 : -Math.floor((definition.height - 1) / 2));
        this.ghost = scene.add.image(0, 0, definition.texture, definition.frame).setOrigin(0).setAlpha(0.6).setDepth(2);
        this.footprint = scene.add.graphics().setDepth(2);
        this.rangeGuide = scene.add.graphics().setDepth(1.5);
        this.rangeGuide.lineStyle(1, 0xffe5bc, 0.5).strokeRect(
            Math.round(scene.player.x - CONSTRUCTION_RANGE_TILES * scene.state.tileWidth),
            Math.round(scene.player.y - CONSTRUCTION_RANGE_TILES * scene.state.tileHeight),
            CONSTRUCTION_RANGE_TILES * scene.state.tileWidth * 2,
            CONSTRUCTION_RANGE_TILES * scene.state.tileHeight * 2
        );
        this.hint.hidden = false;
        this.button.hidden = true;
        this.stopPlayer();
        document.activeElement?.blur();
        this.refresh();
    }

    selectDemolition(kind) {
        this.select('cable');
        this.mode='demolition';this.demolitionKind=kind;
        this.ghost.setVisible(false);
        I18n.setText(document.getElementById('confirm-building'),'demo.confirm');
        this.refresh();
    }
    refreshDemolition() {
        const scene=this.scene,tw=scene.state.tileWidth,th=scene.state.tileHeight;
        const quote=scene.simulation.demolitionQuote(this.demolitionKind,this.column,this.row,scene.equipment.playerPosition());
        this.footprint.clear().fillStyle(0xf07d78,0.25).fillRect(this.column*tw,this.row*th,tw,th).lineStyle(2,0xf07d78,1).strokeRect(this.column*tw,this.row*th,tw,th);
        this.status.replaceChildren();
        const label=document.createElement('span');
        const name=quote.target?I18n.t(this.demolitionKind==='robot'?'hazard.robot':BUILDING_TYPES[quote.target.type].labelKey):'';
        label.textContent=quote.reason?I18n.t(quote.reason,{range:CONSTRUCTION_RANGE_TILES}):I18n.t('demo.preview',{name});
        this.status.append(label);
        if(!quote.reason) {
            this.status.append(ResourceUI.cost(quote.refund));
            const note=document.createElement('small');note.textContent=I18n.t(this.demolitionKind==='building'||this.demolitionKind==='robot'?'demo.loss':'demo.noRefund');this.status.append(note);
        }
        this.status.dataset.valid=String(!quote.reason);
        document.getElementById('confirm-building').disabled=!!quote.reason;
        this.hint.classList.remove('overlaps-preview');
    }

    validity() {
        const scene = this.scene;
        const definition = BUILDING_TYPES[this.type];
        const left = scene.zone.x * scene.state.zoneWidth;
        const top = scene.zone.y * scene.state.zoneHeight;
        const visible = scene.screenBounds();
        if (this.column * scene.state.tileWidth < visible.left ||
            this.row * scene.state.tileHeight < visible.top ||
            (this.column + definition.width) * scene.state.tileWidth > visible.right ||
            (this.row + definition.height) * scene.state.tileHeight > visible.bottom) {
            return I18n.t('withinZone');
        }
        // Measure from the astronaut's feet to the footprint center, in tile units.
        const distance = Math.max(
            Math.abs(this.column + definition.width / 2 - scene.player.x / scene.state.tileWidth),
            Math.abs(this.row + definition.height / 2 - scene.player.y / scene.state.tileHeight)
        );
        if (distance > CONSTRUCTION_RANGE_TILES) {
            return I18n.t('outOfRange', { range: CONSTRUCTION_RANGE_TILES });
        }
        if (this.column < left || this.row < top ||
            this.column + definition.width > left + scene.state.zoneWidth ||
            this.row + definition.height > top + scene.state.zoneHeight) {
            return I18n.t('withinZone');
        }
        const overlap = (column, row, width, height) =>
            this.column < column + width && this.column + definition.width > column &&
            this.row < row + height && this.row + definition.height > row;
        if (scene.state.collection?.nodes.some(node => !node.depleted && overlap(node.column, node.row, depositSize(node), depositSize(node)))) {
            return I18n.t('depositOccupied');
        }
        if (scene.state.ice?.nodes.some(node => node.remainingMilli > 0 && overlap(node.column, node.row, depositSize(node), depositSize(node)))) return I18n.t('iceOccupied');
        if (this.type === 'waterPump' && !scene.simulation.pumpIce({ column: this.column, row: this.row })) return I18n.t('pumpNeedsIce');
        if (!definition.connection && scene.simulation.state.robots.some(robot => overlap(robot.x, robot.y, 1, 1))) return I18n.t('occupied');
        if(!definition.connection){
            const ground=buildingGroundBounds({type:this.type,column:this.column,row:this.row},scene.state.tileWidth,scene.state.tileHeight);
            const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
            if(scene.state.buildings.some(b=>intersects(ground,buildingGroundBounds(b,scene.state.tileWidth,scene.state.tileHeight))))return I18n.t('occupied');
            if(intersects(ground,{x:scene.player.body.x,y:scene.player.body.y,width:scene.player.body.width,height:scene.player.body.height}))return I18n.t('astronautSpace');
        }
        if (!definition.connection && scene.state.buildings.some(building => {
            const other = BUILDING_TYPES[building.type];
            return overlap(building.column, building.row, other.width, other.height);
        })) return I18n.t('occupied');
        if (definition.connection && scene.state.connections.some(link => link.type === this.type && link.column === this.column && link.row === this.row)) return I18n.t('occupied');
        const playerLeft = scene.player.x - PLAYER.bodyWidth / 2;
        const playerTop = scene.player.y - PLAYER.bodyHeight;
        if (!definition.connection && playerLeft < (this.column + definition.width) * scene.state.tileWidth &&
            playerLeft + PLAYER.bodyWidth > this.column * scene.state.tileWidth &&
            playerTop < (this.row + definition.height) * scene.state.tileHeight &&
            playerTop + PLAYER.bodyHeight > this.row * scene.state.tileHeight) {
            return I18n.t('astronautSpace');
        }
        const regolithCost = this.placementCost();
        if (scene.inventory.get('regolith') < regolithCost) {
            return I18n.t('needRegolith', { cost: I18n.number(regolithCost), owned: I18n.number(scene.inventory.get('regolith')) });
        }
        const sulfur = scene.simulation.config.costs[this.type].sulfur ?? 0;
        if (scene.inventory.get('sulfur') < sulfur) return I18n.t('needSulfur', { cost: sulfur, owned: scene.inventory.get('sulfur') });
        if (!scene.simulation.canAfford(this.type, scene.inventory.items)) return I18n.t('cannotAfford');
        return '';
    }

    connectionTiles() {
        const state = this.scene.state, bounds = this.scene.screenBounds();
        const cells = [{ type: this.type, column: this.column, row: this.row }];
        // Continue edge ports through camera-cropped strips so adjacent screens can connect.
        const left = this.scene.zone.x * state.zoneWidth, top = this.scene.zone.y * state.zoneHeight;
        if (this.column === Math.ceil(bounds.left / state.tileWidth)) for (let x = left; x < this.column; x++) cells.push({ type: this.type, column: x, row: this.row });
        if (this.column === Math.floor(bounds.right / state.tileWidth) - 1) for (let x = this.column + 1; x < left + state.zoneWidth; x++) cells.push({ type: this.type, column: x, row: this.row });
        if (this.row === Math.ceil(bounds.top / state.tileHeight)) for (let y = top; y < this.row; y++) cells.push({ type: this.type, column: this.column, row: y });
        if (this.row === Math.floor(bounds.bottom / state.tileHeight) - 1) for (let y = this.row + 1; y < top + state.zoneHeight; y++) cells.push({ type: this.type, column: this.column, row: y });
        return cells.filter(cell => !state.connections.some(link => link.type === cell.type && link.column === cell.column && link.row === cell.row));
    }

    placementCost() { return this.scene.simulation.config.costs[this.type].regolith * (BUILDING_TYPES[this.type].connection ? this.connectionTiles().length : 1); }

    costText(type = this.type) {
        const cost = this.scene.simulation.config.costs[type];
        return I18n.t('regolithCost', { amount: I18n.number(type === this.type && this.mode === 'placement' ? this.placementCost() : cost.regolith) }) +
            (cost.sulfur ? ` + ${I18n.number(cost.sulfur)} ${I18n.t('resource.sulfur')}` : '');
    }

    refresh() {
        if(this.mode==='demolition')return this.refreshDemolition();
        const definition = BUILDING_TYPES[this.type];
        const tileWidth = this.scene.state.tileWidth;
        const tileHeight = this.scene.state.tileHeight;
        const x = this.column * tileWidth;
        const y = this.row * tileHeight;
        const width = definition.width * tileWidth;
        const height = definition.height * tileHeight;
        const reason = this.validity();
        const color = reason ? 0xf07d78 : 0x98deb6;
        const visualScale=definition.visualScale??1;
        this.ghost.setPosition(x-width*(visualScale-1)/2,y-height*(visualScale-1)).setDisplaySize(width*visualScale,height*visualScale).setTint(color);
        this.footprint.clear().fillStyle(color, 0.15).fillRect(x, y, width, height)
            .lineStyle(1, color, 1).strokeRect(x, y, width, height);
        for (let column = 1; column < definition.width; column++) {
            this.footprint.lineBetween(x + column * tileWidth, y, x + column * tileWidth, y + height);
        }
        for (let row = 1; row < definition.height; row++) {
            this.footprint.lineBetween(x, y + row * tileHeight, x + width, y + row * tileHeight);
        }
        this.status.textContent = reason || `${I18n.t('validPlacement', { name: I18n.t(definition.labelKey), width: definition.width, height: definition.height })} · ${this.costText()}${definition.connection ? ' · ' + I18n.t('edgeConnections') : ''}`;
        this.status.dataset.valid = String(!reason);
        document.getElementById('confirm-building').disabled = !!reason;
        const panel = this.hint.getBoundingClientRect();
        const canvas = this.scene.game.canvas.getBoundingClientRect();
        const camera = this.scene.cameras.main;
        // Convert DOM bounds to world coordinates, accounting for HUD offset and zoom.
        const scaleX = this.scene.scale.width / canvas.width;
        const scaleY = this.scene.scale.height / canvas.height;
        const topLeft = camera.getWorldPoint((panel.left - canvas.left) * scaleX, (panel.top - canvas.top) * scaleY);
        const bottomRight = camera.getWorldPoint((panel.right - canvas.left) * scaleX, (panel.bottom - canvas.top) * scaleY);
        const preview=this.ghost.getBounds();
        this.hint.classList.toggle('overlaps-preview', preview.x < bottomRight.x && preview.right > topLeft.x &&
            preview.y < bottomRight.y && preview.bottom > topLeft.y);

    }

    handleKey(event) {
        if (!['placement','demolition'].includes(this.mode) || this.scene.scene.isPaused()) return;
        const directions = {
            ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
            ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1]
        };
        if (!directions[event.code] && !['Enter', 'NumpadEnter'].includes(event.code)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (directions[event.code]) {
            const [dx, dy] = directions[event.code];
            // Allow one invalid cell beyond each edge so invalid placement is explicit.
            const left = this.scene.zone.x * this.scene.state.zoneWidth;
            const top = this.scene.zone.y * this.scene.state.zoneHeight;
            this.column = Phaser.Math.Clamp(this.column + dx, left - 1, left + this.scene.state.zoneWidth);
            this.row = Phaser.Math.Clamp(this.row + dy, top - 1, top + this.scene.state.zoneHeight);
            this.refresh();
        } else if (!event.repeat) this.confirm();
    }

    confirm() {
        if(this.mode==='demolition') {
            const scene=this.scene;
            const result=scene.simulation.demolish(this.demolitionKind,this.column,this.row,scene.equipment.playerPosition());
            if(result) {
                for(const sprite of [...scene.buildingBodies.getChildren()])if(sprite.getData('building')?.id===result.target.id&&this.demolitionKind==='building')sprite.destroy();
                this.renderConnections();scene.excavatorView.update(0,true);scene.inventory.changed();scene.updateSimulationHUD();scene.persist();
            }
            this.refresh();return;
        }
        if (!['placement','demolition'].includes(this.mode) || this.scene.scene.isPaused()) return;
        if (this.validity()) { this.refresh(); return; }
        if (BUILDING_TYPES[this.type].connection) {
            const cells = this.connectionTiles();
            this.scene.inventory.items.regolith -= this.placementCost();
            if (!this.scene.inventory.items.regolith) delete this.scene.inventory.items.regolith;
            for (const link of cells) this.scene.state.connections.push(link);
            this.renderConnections();
            this.scene.simulation.setWorld(this.scene.state.buildings, this.scene.state.connections);
            this.scene.updateSimulationHUD();
            this.refreshEconomy(); this.refresh(); this.scene.persist(); return;
        }
        if (!this.scene.simulation.payConstruction(this.type, this.scene.inventory.items)) { this.refresh(); return; }
        const building = { id: `b${this.scene.state.nextBuildingId++}`, type: this.type, column: this.column, row: this.row };
        if (BUILDING_TYPES[this.type].controllable) building.enabled = true;
        this.scene.state.buildings.push(building);
        this.renderBuilding(building);
        this.renderConnections();
        this.scene.simulation.setBuildings(this.scene.state.buildings);
        this.scene.updateSimulationHUD();
        this.cancel();
        this.refreshEconomy();
        this.scene.persist();
    }

    renderBuilding(building) {
        const definition = BUILDING_TYPES[building.type];
        const sprite = this.scene.buildingBodies.create(building.column * this.scene.state.tileWidth,
            building.row * this.scene.state.tileHeight, definition.texture, definition.frame)
            .setOrigin(0).setDisplaySize(definition.width * this.scene.state.tileWidth,
                definition.height * this.scene.state.tileHeight).setDepth(0.5).refreshBody();
        sprite.setData('building', building);
        // Shared ground geometry follows the enlarged art, excluding roofs and transparent margins.
        const ground=buildingGroundBounds(building,this.scene.state.tileWidth,this.scene.state.tileHeight);
        sprite.body.setSize(ground.width,ground.height,false);
        sprite.body.setOffset(ground.x-sprite.x,ground.y-sprite.y);
        sprite.setDepth(worldDepth(ground.y+ground.height));
        if (definition.visualScale) {
            // Enlarge the artwork above the existing foundation, preserving saved layouts.
            sprite.setVisible(false);
            const visual=this.scene.add.image((building.column + definition.width / 2) * this.scene.state.tileWidth,
                (building.row + definition.height) * this.scene.state.tileHeight, definition.texture, definition.frame)
                .setOrigin(0.5, 1).setDisplaySize(sprite.displayWidth * definition.visualScale,
                    sprite.displayHeight * definition.visualScale).setDepth(sprite.depth);
            sprite.setData('visual',visual);sprite.once('destroy',()=>visual.destroy());
        }
    }

    touchingCablePlan(building) {
        const state = this.scene.state, compatible = b => ['base', 'storage', 'solar', 'oxygenGenerator', 'greenhouse', 'battery', 'waterPump'].includes(b.type) || resourceCapacity(b).energyMilli > 0;
        if (!compatible(building)) return [];
        const size = BUILDING_TYPES[building.type], tiles = new Map();
        for (const other of state.buildings) {
            if (other === building || !compatible(other) || this.scene.simulation.group(building.id, 'cable').includes(other.id)) continue;
            const target = BUILDING_TYPES[other.type];
            for (let row = building.row; row < building.row + size.height; row++) for (let column = building.column; column < building.column + size.width; column++) {
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const x = column + dx, y = row + dy;
                    if (x < other.column || x >= other.column + target.width || y < other.row || y >= other.row + target.height) continue;
                    for (const point of [{ column, row }, { column: x, row: y }]) tiles.set(`${point.column},${point.row}`, { type: 'cable', ...point });
                }
            }
        }
        return [...tiles.values()].filter(tile => !state.connections.some(c => c.type === 'cable' && c.column === tile.column && c.row === tile.row));
    }

    connectTouching(building) {
        if (this.scene.gameOver || this.scene.scene.isPaused() || !this.scene.simulation.inRange(building.id, this.scene.equipment.playerPosition())) return false;
        const tiles = this.touchingCablePlan(building), cost = tiles.length * this.scene.simulation.config.costs.cable.regolith;
        if (!tiles.length || this.scene.inventory.get('regolith') < cost) return false;
        this.scene.inventory.items.regolith -= cost;
        if (!this.scene.inventory.items.regolith) delete this.scene.inventory.items.regolith;
        this.scene.state.connections.push(...tiles);
        this.scene.simulation.setWorld(this.scene.state.buildings, this.scene.state.connections);
        this.renderConnections(); this.scene.inventory.changed(); this.scene.updateSimulationHUD();
        return true;
    }

    renderConnections() {
        const state = this.scene.state;
        this.connectionGraphics ??= this.scene.add.graphics().setDepth(0.2);
        const g = this.connectionGraphics.clear();
        this.portGraphics ??= this.scene.add.graphics().setDepth(0.51);
        this.portGraphics.clear();
        this.portSprites?.forEach(sprite => sprite.destroy());
        this.portSprites = [];
        for (const kind of ['cable', 'pipe', 'waterPipe']) {
            const occupied = new Set(state.connections.filter(l => l.type === kind).map(l => `${l.column},${l.row}`));
            for (const b of state.buildings) {
                const compatible = kind === 'cable' ? ['base', 'storage', 'battery', 'solar', 'oxygenGenerator', 'greenhouse', 'waterPump'].includes(b.type) || resourceCapacity(b).energyMilli > 0 : kind === 'waterPipe' ? resourceCapacity(b).waterMilli > 0 : resourceCapacity(b).oxygenMilli > 0;
                if (!compatible) continue;
                const size = BUILDING_TYPES[b.type];
                for (let y = b.row; y < b.row + size.height; y++) for (let x = b.column; x < b.column + size.width; x++) occupied.add(`${x},${y}`);
            }
            const segments = [];
            for (const link of state.connections.filter(l => l.type === kind)) {
                // Offset the two services so crossings remain legible.
                const offset = kind === 'cable' ? 0.35 : kind === 'pipe' ? 0.55 : 0.8;
                const x = Math.round((link.column + offset) * state.tileWidth), y = Math.round((link.row + offset) * state.tileHeight);
                const arms = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dx, dy]) => occupied.has(`${link.column + dx},${link.row + dy}`));
                segments.push([x, y, x, y]);
                for (const [dx, dy] of arms) {
                        const endX = dx < 0 ? link.column * state.tileWidth : dx > 0 ? (link.column + 1) * state.tileWidth : x;
                        const endY = dy < 0 ? link.row * state.tileHeight : dy > 0 ? (link.row + 1) * state.tileHeight : y;
                        segments.push([x, y, endX, endY]);
                }
            }
            this.drawNetworkSegments(g, segments, kind);
            this.renderBuildingPorts(kind, occupied);
        }
    }

    drawNetworkSegments(graphics, segments, kind) {
        const style = NETWORK_STYLE[kind];
        // Paint complete network layers, never one outlined tile over its neighbour.
        // This keeps the coloured core continuous across tile seams and junctions.
        for (const [color, width] of [[style.outline, style.width], [style.fill, style.inner], [style.highlight, 1]]) {
            graphics.fillStyle(color);
            for (const [ax, ay, bx, by] of segments) graphics.fillRect(
                Math.round(Math.min(ax, bx) - width / 2), Math.round(Math.min(ay, by) - width / 2),
                Math.round(Math.abs(bx - ax) + width), Math.round(Math.abs(by - ay) + width));
        }
    }

    renderBuildingPorts(kind, occupied) {
        const state = this.scene.state, tileW = state.tileWidth, tileH = state.tileHeight;
        // Attachment bounds follow the visible machinery, not transparent sprite margins.
        const mounts = {
            storage: [0.1, 0.5, 0.82, 0.88], waterPump: [0.2, 0.4, 0.8, 0.9], waterTank: [0.25, 0.3, 0.75, 0.8],
            lander: [0.16, 0.55, 0.84, 0.88],
            battery: [0.19, 0.47, 0.60, 0.91], solar: [0.08, 0.55, 0.90, 0.88],
            oxygenGenerator: [0.22, 0.40, 0.90, 0.90], base: [0.12, 0.45, 0.90, 0.90],
            greenhouse: [0.05, 0.40, 0.93, 0.90], recovery: [0.16, 0.20, 0.84, 0.84],
            oxygenTank: [0.16, 0.20, 0.84, 0.84]
        };
        const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
        const compatible = b => kind === 'cable'
            ? ['base', 'storage', 'battery', 'solar', 'oxygenGenerator', 'greenhouse', 'waterPump'].includes(b.type) || resourceCapacity(b).energyMilli > 0
            : resourceCapacity(b)[kind === 'waterPipe' ? 'waterMilli' : 'oxygenMilli'] > 0;
        const buildings = state.buildings.filter(compatible), owners = new Map();
        const bounds = b => {
            const size = BUILDING_TYPES[b.type], m = mounts[b.type] ?? [0.1, 0.2, 0.9, 0.9];
            return { left: (b.column + m[0] * size.width) * tileW, right: (b.column + m[2] * size.width) * tileW,
                top: (b.row + m[1] * size.height) * tileH, bottom: (b.row + m[3] * size.height) * tileH };
        };
        for (const b of buildings) {
            const size = BUILDING_TYPES[b.type];
            for (let y = b.row; y < b.row + size.height; y++) for (let x = b.column; x < b.column + size.width; x++) owners.set(`${x},${y}`, b);
        }
        const segments = [], sockets = new Map(), pairs = new Set();
        let socketDepth=1;
        const socket = (x, y, depth=socketDepth) => {
            x = Math.round(x); y = Math.round(y); sockets.set(`${x},${y}`, [x, y, depth]); return [x,y];
        };
        const serviceShift = ({cable:-5,pipe:0,waterPipe:5})[kind];
        for (const b of buildings) {
            const size = BUILDING_TYPES[b.type], box = bounds(b);
            const solid=buildingGroundBounds(b,tileW,tileH);socketDepth=worldDepth(solid.y+solid.height)+0.0000001;
            for (let row = b.row; row < b.row + size.height; row++) for (let column = b.column; column < b.column + size.width; column++) {
                for (const [dx, dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
                    const nx = column + dx, ny = row + dy, neighbour = owners.get(`${nx},${ny}`);
                    if (neighbour === b || !occupied.has(`${nx},${ny}`)) continue;
                    if (neighbour) {
                        // One straight coupling per neighbouring building pair, not one per touching tile.
                        const pair = [b.id, neighbour.id].sort().join(':');
                        if (pairs.has(pair)) continue;
                        pairs.add(pair);
                        const other = bounds(neighbour);
                        const low = dx ? Math.max(box.top, other.top) : Math.max(box.left, other.left);
                        const high = dx ? Math.min(box.bottom, other.bottom) : Math.min(box.right, other.right);
                        const axis = (low + high) / 2 + serviceShift;
                        const a = socket(dx ? dx > 0 ? box.right : box.left : clamp(axis,box.left,box.right),
                            dy ? dy > 0 ? box.bottom : box.top : clamp(axis,box.top,box.bottom));
                        const z = socket(dx ? dx > 0 ? other.left : other.right : clamp(axis,other.left,other.right),
                            dy ? dy > 0 ? other.top : other.bottom : clamp(axis,other.top,other.bottom),
                            worldDepth((()=>{const r=buildingGroundBounds(neighbour,tileW,tileH);return r.y+r.height;})())+0.0000001);
                        if (dx) {
                            const middle = Math.round((a[0]+z[0])/2);
                            segments.push([a[0],a[1],middle,a[1]],[middle,a[1],middle,z[1]],[middle,z[1],z[0],z[1]]);
                        } else {
                            const middle = Math.round((a[1]+z[1])/2);
                            segments.push([a[0],a[1],a[0],middle],[a[0],middle,z[0],middle],[z[0],middle,z[0],z[1]]);
                        }
                        continue;
                    }
                    const offset = kind === 'cable' ? 0.35 : kind === 'pipe' ? 0.55 : 0.8;
                    const edgeX = (column + (dx < 0 ? 0 : dx > 0 ? 1 : offset)) * tileW;
                    const edgeY = (row + (dy < 0 ? 0 : dy > 0 ? 1 : offset)) * tileH;
                    const [x,y] = socket(dx ? dx < 0 ? box.left : box.right : clamp(edgeX,box.left,box.right),
                        dy ? dy < 0 ? box.top : box.bottom : clamp(edgeY,box.top,box.bottom));
                    // Enter the visible edge directly; do not loop over the sprite's transparent margin.
                    const bendX = dx ? x : edgeX, bendY = dx ? edgeY : y;
                    segments.push([edgeX,edgeY,bendX,bendY],[bendX,bendY,x,y]);
                }
            }
        }
        this.drawNetworkSegments(this.portGraphics, segments, kind);
        // Small, readable terminals replace the oversized connector illustrations.
        const style = NETWORK_STYLE[kind];
        for (const [x,y,depth] of sockets.values()) {
            const terminal=this.scene.add.graphics().setDepth(depth);this.portSprites.push(terminal);
            terminal.fillStyle(style.outline).fillRect(x-4,y-4,8,8);
            terminal.fillStyle(style.fill).fillRect(x-2,y-2,4,4);
            terminal.fillStyle(style.highlight).fillRect(x-2,y-2,2,2);
        }
    }

    restoreHUD() {
        if (this.menu.contains(this.scene.hud.root)) document.body.prepend(this.scene.hud.root);
    }

    cancel() {
        const active = !!this.mode;
        this.mode = null;
        this.menu.close();
        this.restoreHUD();
        this.hint.hidden = true;
        this.hint.classList.remove('overlaps-preview');
        this.button.hidden = false;
        I18n.setText(document.getElementById('pause-hint'), 'pauseHint');
        this.ghost?.destroy();
        this.footprint?.destroy();
        this.rangeGuide?.destroy();
        this.rangeGuide = null;
        this.ghost = null;
        this.footprint = null;
        this.scene.input.keyboard.resetKeys();
        if (active) document.activeElement?.blur();
        return active;
    }

    destroy() {
        this.cancel();
        window.removeEventListener('languagechange', this.onLanguageChange);
        this.button.disabled = true;
        this.button.removeEventListener('click', this.onOpen);
        this.menu.removeEventListener('cancel', this.onCancel);
        document.getElementById('close-build-menu').removeEventListener('click', this.onClose);
        document.getElementById('confirm-building').removeEventListener('click', this.onConfirm);
        document.getElementById('cancel-building').removeEventListener('click', this.onClose);
        window.removeEventListener('keydown', this.onKeyDown, true);
    }
}
