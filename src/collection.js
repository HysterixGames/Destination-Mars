const COLLECTION_CONFIG = {
    depositsPerZone: 2,
    maxActiveDeposits: 12, // Global deposit count cap; reserves scale with surface area.
    respawnSteps: 30, // One depleted deposit returns per 30 active simulation seconds.
    harvestMs: 6000,
    yield: 10,
    interactionRangeTiles: 1.5
};

function validateCollection(saved, state) {
    if (saved === undefined) return undefined;
    if (!saved || saved.version !== 1 || !Array.isArray(saved.nodes) || saved.nodes.length > 12) {
        throw new Error('Invalid collection save');
    }
    if (saved.lastRespawnTick !== undefined && (!Number.isSafeInteger(saved.lastRespawnTick) ||
        saved.lastRespawnTick < 0 || saved.lastRespawnTick > (state.simulation?.ticks ?? 0))) {
        throw new Error('Invalid deposit respawn clock');
    }
    const counts = new Map();
    const positions = new Set();
    for (const node of saved.nodes) {
        if (!node || !Number.isInteger(node.column) || !Number.isInteger(node.row) ||
            !Number.isInteger(node.zoneX) || node.zoneX < 0 || node.zoneX > 2 ||
            !Number.isInteger(node.zoneY) || node.zoneY < 0 || node.zoneY > 1 ||
            node.column < node.zoneX * state.zoneWidth || node.column >= (node.zoneX + 1) * state.zoneWidth ||
            node.row < node.zoneY * state.zoneHeight || node.row >= (node.zoneY + 1) * state.zoneHeight ||
            typeof node.depleted !== 'boolean'||!Number.isInteger(depositSize(node))||depositSize(node)<1||depositSize(node)>3||node.column+depositSize(node)>(node.zoneX+1)*state.zoneWidth||node.row+depositSize(node)>(node.zoneY+1)*state.zoneHeight||node.remaining!==undefined&&(!Number.isSafeInteger(node.remaining)||node.remaining<0||node.remaining>COLLECTION_CONFIG.yield*depositSize(node)**2)) throw new Error('Invalid deposit');
        const zone = `${node.zoneX},${node.zoneY}`;
        const position = `${node.column},${node.row},${depositSize(node)}`;
        counts.set(zone, (counts.get(zone) ?? 0) + 1);
        if (counts.get(zone) > COLLECTION_CONFIG.depositsPerZone || positions.has(position)) {
            throw new Error('Duplicate deposit');
        }
        for(let y=node.row;y<node.row+depositSize(node);y++)for(let x=node.column;x<node.column+depositSize(node);x++){const key=`${x},${y}`;if(positions.has(key))throw new Error('Overlapping deposits');positions.add(key);}
    }
    return saved;
}

class CollectionSystem {
    constructor(scene) {
        this.scene = scene;
        this.root = document.getElementById('collection-hint');
        this.text = document.getElementById('collection-text');
        this.progress = document.getElementById('collection-progress');
        this.active = null;
        this.elapsedMs = 0;
        scene.state.collection = validateCollection(scene.state.collection, scene.state) ?? this.generate();
        this.nodes = scene.state.collection.nodes;
        upgradeDepositSizes(this.nodes,scene,'regolith');
        scene.state.collection.lastRespawnTick ??= scene.simulation.state.ticks;
        this.visuals = this.nodes.map(node => this.draw(node));
        this.nodePositions = this.nodes.map(node => `${node.column},${node.row},${depositSize(node)}`);
        this.onKey = event => {
            if (scene.landing?.active) return;
            if (event.code !== 'KeyE' || event.repeat || scene.gameOver || scene.transitioning ||
                scene.scene.isPaused() || scene.construction?.mode || document.querySelector('dialog[open]')) return;
            if (this.active) return;
            const node = this.nearest();
            const building = scene.equipment?.nearest();
            if (building && (!node || scene.equipment.distance(building) <= this.distance(node))) return;
            if (!node) return;
            if (!scene.inventory.canAdd('regolith', 1)) {
                this.root.hidden = false; this.progress.hidden = true;
                I18n.setText(this.text, 'bagFull'); return;
            }
            event.preventDefault();
            event.stopImmediatePropagation();
            this.active = node;
            this.elapsedMs = 0;
            this.messageMs = 0;
            scene.player.setVelocity(0);
            scene.player.anims.stop();
            scene.player.setTexture('astronaut', PLAYER.directionRows[scene.facing] * 2);
            this.showProgress();
        };
        window.addEventListener('keydown', this.onKey);
        scene.events.once('shutdown', () => {
            window.removeEventListener('keydown', this.onKey);
            this.root.hidden = true;
        });
    }

    generate() {
        const nodes = [];
        for (let zoneY = 0; zoneY < 2; zoneY++) {
            for (let zoneX = 0; zoneX < 3; zoneX++) {
                const candidates = this.candidates(zoneX, zoneY);
                for (let i = 0; i < COLLECTION_CONFIG.depositsPerZone && candidates.length && nodes.length < COLLECTION_CONFIG.maxActiveDeposits; i++) {
                    const chosen = Math.floor(Math.random() * candidates.length);
                    const point = candidates.splice(chosen, 1)[0];
                    const size=chooseDepositSize(point,candidates);
                    nodes.push({ zoneX, zoneY, ...point,size,remaining:COLLECTION_CONFIG.yield*size*size, depleted: false });
                    // Keep distinct, easy-to-read resource locations.
                    for (let j = candidates.length - 1; j >= 0; j--) {
                        if (depositDistance({...point,size},candidates[j].column+0.5,candidates[j].row+0.5)<3) candidates.splice(j, 1);
                    }
                }
            }
        }
        return { version: 1, nodes };
    }

    regenerate() {
        const saved = this.scene.state.collection;
        const ticks = this.scene.simulation.state.ticks;
        const intervals = Math.floor((ticks - saved.lastRespawnTick) / COLLECTION_CONFIG.respawnSteps);
        if (intervals <= 0) return;
        // Full-map intervals are discarded, so harvesting cannot release a backlog.
        saved.lastRespawnTick += intervals * COLLECTION_CONFIG.respawnSteps;
        const activeCount = this.nodes.filter(node => !node.depleted).length;
        let remaining = Math.min(intervals, Math.max(0, COLLECTION_CONFIG.maxActiveDeposits - activeCount));
        const depleted = this.nodes.filter(node => node.depleted);
        while (remaining > 0 && depleted.length) {
            const node = depleted.splice(Math.floor(Math.random() * depleted.length), 1)[0];
            const candidates = this.candidates(node.zoneX, node.zoneY).filter(point =>
                !this.nodes.some(other => other !== node &&
                    (point.column === other.column && point.row === other.row ||
                        !other.depleted && depositDistance(other,point.column+0.5,point.row+0.5)<3)));
            if (!candidates.length) continue;
            const point=candidates[Math.floor(Math.random()*candidates.length)],size=chooseDepositSize(point,candidates);
            Object.assign(node,point,{size,remaining:COLLECTION_CONFIG.yield*size*size,depleted:false});
            const index = this.nodes.indexOf(node);
            this.visuals[index].destroy();
            this.visuals[index] = this.draw(node);
            remaining--;
        }
        this.scene.persist();
    }

    candidates(zoneX, zoneY) {
        const scene = this.scene;
        const state = scene.state;
        const bounds = scene.screenBounds({ x: zoneX, y: zoneY });
        const candidates = [];
        for (let row = zoneY * state.zoneHeight; row < (zoneY + 1) * state.zoneHeight; row++) {
            for (let column = zoneX * state.zoneWidth; column < (zoneX + 1) * state.zoneWidth; column++) {
                const x = (column + 0.5) * state.tileWidth;
                const y = (row + 0.5) * state.tileHeight;
                if (x < bounds.left + state.tileWidth || x > bounds.right - state.tileWidth ||
                    y < bounds.top + state.tileHeight || y > bounds.bottom - state.tileHeight) continue;
                if (Math.hypot(x - scene.player.x, y - scene.player.y) < state.tileWidth * 2) continue;
                if (state.buildings.some(building => {
                    const type = BUILDING_TYPES[building.type];
                    return column >= building.column - 1 && column <= building.column + type.width &&
                        row >= building.row - 1 && row <= building.row + type.height;
                })) continue;
                if(this.nodes?.some(n=>!n.depleted&&depositDistance(n,column+0.5,row+0.5)<1))continue;
                if (state.connections?.some(link => link.column === column && link.row === row)) continue;
                if (state.ice?.nodes.some(n => n.remainingMilli > 0 && depositDistance(n,column+0.5,row+0.5)<2)) continue;
                candidates.push({ column, row });
            }
        }
        return candidates;
    }

    draw(node) {
        const {tileWidth,tileHeight}=this.scene.state,texture=this.scene.textures.get('regolith-deposit');
        if(!texture.has('deposit')){const image=texture.getSourceImage();addDepositFrame(texture,'deposit',0,0,image.width,image.height);}
        const frame=texture.get('deposit'),width=tileWidth*depositSize(node);
        return attachDepositBody(this.scene,this.scene.add.image((node.column+depositSize(node)/2)*tileWidth,(node.row+depositSize(node))*tileHeight,'regolith-deposit','deposit')
            .setOrigin(0.5,1).setDisplaySize(width,width*frame.height/frame.width).setDepth(worldDepth((node.row+depositSize(node))*tileHeight)).setVisible(!node.depleted),node);
    }

    relocateHidden() {
        let changed = false;
        for (const [index, node] of this.nodes.entries()) {
            if (node.depleted) continue;
            const bounds = this.scene.screenBounds({ x: node.zoneX, y: node.zoneY });
            const x = (node.column + 0.5) * this.scene.state.tileWidth;
            const y = (node.row + 0.5) * this.scene.state.tileHeight;
            if (x >= bounds.left + 20 && x <= bounds.right - 20 && y >= bounds.top + 20 && y <= bounds.bottom - 20) continue;
            const candidates = this.candidates(node.zoneX, node.zoneY).filter(point =>
                !this.nodes.some(other => other !== node && point.column === other.column && point.row === other.row));
            const cells=new Set(candidates.map(p=>`${p.column},${p.row}`));
            for(let i=candidates.length-1;i>=0;i--){let fits=true;for(let y=0;y<depositSize(node);y++)for(let x=0;x<depositSize(node);x++)if(!cells.has(`${candidates[i].column+x},${candidates[i].row+y}`))fits=false;if(!fits)candidates.splice(i,1);}
            candidates.sort((a, b) => Math.hypot(a.column - node.column, a.row - node.row) -
                Math.hypot(b.column - node.column, b.row - node.row));
            if (!candidates.length) continue;
            if (this.active === node) this.cancel();
            Object.assign(node, candidates[0]);
            this.visuals[index].destroy();
            this.visuals[index] = this.draw(node);
            changed = true;
        }
        if (changed) this.scene.persist();
    }

    startVolcano(building) {
        const stock=this.scene.simulation.state.entities[building.id].items;
        const amount=Math.min(5,stock.sulfur??0);
        if(!amount||!this.scene.inventory.canAdd('sulfur',amount)){this.root.hidden=false;this.progress.hidden=true;I18n.setText(this.text,amount?'bagFull':'sulfurEmpty');return;}
        this.active={...building,kind:'volcano'};this.elapsedMs=0;this.messageMs=0;this.scene.player.setVelocity(0);this.showProgress();
    }

    distance(node) {
        if(node.kind==='volcano')return this.scene.equipment.distance(node);
        return depositDistance(node,this.scene.player.x/this.scene.state.tileWidth,this.scene.player.y/this.scene.state.tileHeight);
    }

    nearest() {
        return this.nodes.filter(node => !node.depleted && node.zoneX === this.scene.zone.x &&
            node.zoneY === this.scene.zone.y && this.distance(node) <= COLLECTION_CONFIG.interactionRangeTiles)
            .sort((a, b) => this.distance(a) - this.distance(b))[0];
    }

    harvestDuration(){return COLLECTION_CONFIG.harvestMs*(this.active?.kind==='volcano'?1:depositSize(this.active??{}));}
    showProgress() {
        this.root.hidden = false;
        this.progress.hidden = false;
        this.progress.max=this.harvestDuration();
        this.progress.value = Math.min(this.elapsedMs, this.harvestDuration());
        I18n.setText(this.text, this.active?.kind==='volcano'?'sulfurHarvesting':'harvesting', {
            seconds: I18n.number(Math.ceil((this.harvestDuration() - this.elapsedMs) / 1000))
        });
    }

    // Returns true while harvesting to let the scene suppress astronaut movement.
    update(elapsedMs, x, y) {
        if (this.active) {
            if (x || y || this.distance(this.active) > COLLECTION_CONFIG.interactionRangeTiles) {
                this.cancel();
                return false;
            }
            this.scene.player.setVelocity(0);
            this.elapsedMs += elapsedMs;
            if (this.elapsedMs >= this.harvestDuration()) {
                const node = this.active;
                if(node.kind==='volcano') {
                    const stock=this.scene.simulation.state.entities[node.id]?.items;
                    const amount=Math.min(5,stock?.sulfur??0);
                    if(amount&&this.scene.inventory.canAdd('sulfur',amount)) {
                        stock.sulfur-=amount;
                        this.scene.inventory.add('sulfur',amount);
                    }
                    this.cancel();return true;
                }
                const remaining=node.remaining??COLLECTION_CONFIG.yield*depositSize(node)**2;
                const amount=Math.min(remaining,COLLECTION_CONFIG.yield*depositSize(node),LOGISTICS.player.materials-materialCount(this.scene.inventory.items));
                node.remaining=remaining-amount;node.depleted=node.remaining===0;
                const rewarded=amount>0&&this.scene.inventory.add('regolith',amount);
                if(!rewarded){node.remaining=remaining;node.depleted=false;}
                setDepositVisible(this.scene,this.visuals[this.nodes.indexOf(node)],!node.depleted);
                this.cancel();
                if (rewarded){this.messageMs = 2500;this.lastHarvestAmount=amount;}
                if (rewarded) this.scene.tutorial?.record('harvest');
                return true;
            }
            this.showProgress();
            return true;
        }
        this.progress.hidden = true;
        if (this.messageMs > 0) {
            this.messageMs -= elapsedMs;
            this.root.hidden = false;
            I18n.setText(this.text, 'harvestDone', { amount: this.lastHarvestAmount??COLLECTION_CONFIG.yield });
            return false;
        }
        this.root.hidden = !this.nearest();
        const building = this.scene.equipment?.nearest();
        if (building && (!this.nearest() || this.scene.equipment.distance(building) <= this.distance(this.nearest()))) {
            this.root.hidden = true;
        }
        if (!this.root.hidden){const node=this.nearest(),size=depositSize(node);I18n.setText(this.text,'harvestSizedPrompt',{amount:I18n.number(Math.min(node.remaining??COLLECTION_CONFIG.yield*size*size,COLLECTION_CONFIG.yield*size,Math.max(0,LOGISTICS.player.materials-materialCount(this.scene.inventory.items)))),seconds:I18n.number(COLLECTION_CONFIG.harvestMs*size/1000),remaining:I18n.number(node.remaining??COLLECTION_CONFIG.yield*size*size)});}
        return false;
    }

    cancel() {
        const wasActive = !!this.active;
        this.active = null;
        this.elapsedMs = 0;
        this.root.hidden = true;
        return wasActive;
    }

    syncVisuals() {
        for (const [index, node] of this.nodes.entries()) {
            const position = `${node.column},${node.row},${depositSize(node)}`;
            if (this.nodePositions[index] !== position) {
                this.visuals[index].destroy(); this.visuals[index] = this.draw(node); this.nodePositions[index] = position;
            }
            setDepositVisible(this.scene,this.visuals[index],!node.depleted);
        }
        if (this.active?.depleted) this.cancel();
    }
}
