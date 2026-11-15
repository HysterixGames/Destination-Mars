const COLLECTION_CONFIG = {
    depositsPerZone: 2,
    maxActiveDeposits: 12, // Global cap: 120 collectible regolith at yield 10.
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
            typeof node.depleted !== 'boolean') throw new Error('Invalid deposit');
        const zone = `${node.zoneX},${node.zoneY}`;
        const position = `${node.column},${node.row}`;
        counts.set(zone, (counts.get(zone) ?? 0) + 1);
        if (counts.get(zone) > COLLECTION_CONFIG.depositsPerZone || positions.has(position)) {
            throw new Error('Duplicate deposit');
        }
        positions.add(position);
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
        scene.state.collection.lastRespawnTick ??= scene.simulation.state.ticks;
        this.visuals = this.nodes.map(node => this.draw(node));
        this.nodePositions = this.nodes.map(node => `${node.column},${node.row}`);
        this.onKey = event => {
            if (scene.landing?.active) return;
            if (event.code !== 'KeyE' || event.repeat || scene.gameOver || scene.transitioning ||
                scene.scene.isPaused() || scene.construction?.mode || document.querySelector('dialog[open]')) return;
            if (this.active) return;
            const node = this.nearest();
            const building = scene.equipment?.nearest();
            if (building && (!node || scene.equipment.distance(building) <= this.distance(node))) return;
            if (!node) return;
            if (!scene.inventory.canAdd('regolith', COLLECTION_CONFIG.yield)) {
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
                    nodes.push({ zoneX, zoneY, ...point, depleted: false });
                    // Keep distinct, easy-to-read resource locations.
                    for (let j = candidates.length - 1; j >= 0; j--) {
                        if (Math.hypot(candidates[j].column - point.column, candidates[j].row - point.row) < 3) candidates.splice(j, 1);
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
                        !other.depleted && Math.hypot(point.column - other.column, point.row - other.row) < 3)));
            if (!candidates.length) continue;
            Object.assign(node, candidates[Math.floor(Math.random() * candidates.length)], { depleted: false });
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
                if (state.connections?.some(link => link.column === column && link.row === row)) continue;
                if (state.ice?.nodes.some(n => n.remainingMilli > 0 && Math.hypot(n.column - column, n.row - row) < 2)) continue;
                candidates.push({ column, row });
            }
        }
        return candidates;
    }

    draw(node) {
        const g = this.scene.add.graphics().setDepth(0.3);
        const x = Math.round((node.column + 0.5) * this.scene.state.tileWidth);
        const y = Math.round((node.row + 0.5) * this.scene.state.tileHeight);
        // Pixel-art mound and a small survey marker distinguish useful deposits from terrain.
        g.fillStyle(0x542a1a).fillRect(x - 13, y - 2, 26, 8);
        g.fillStyle(0xc88a54).fillRect(x - 10, y - 5, 20, 8).fillRect(x - 5, y - 8, 10, 4);
        g.fillStyle(0xe6b77b).fillRect(x - 6, y - 5, 5, 2).fillRect(x + 4, y - 1, 4, 2);
        g.fillStyle(0x172635).fillRect(x + 10, y - 17, 2, 15);
        g.fillStyle(0xe6b77b).fillRect(x + 12, y - 17, 7, 5);
        if (node.depleted) g.setVisible(false);
        return g;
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

    distance(node) {
        return Math.hypot(this.scene.player.x / this.scene.state.tileWidth - node.column - 0.5,
            this.scene.player.y / this.scene.state.tileHeight - node.row - 0.5);
    }

    nearest() {
        return this.nodes.filter(node => !node.depleted && node.zoneX === this.scene.zone.x &&
            node.zoneY === this.scene.zone.y && this.distance(node) <= COLLECTION_CONFIG.interactionRangeTiles)
            .sort((a, b) => this.distance(a) - this.distance(b))[0];
    }

    showProgress() {
        this.root.hidden = false;
        this.progress.hidden = false;
        this.progress.value = Math.min(this.elapsedMs, COLLECTION_CONFIG.harvestMs);
        I18n.setText(this.text, 'harvesting', {
            seconds: I18n.number(Math.ceil((COLLECTION_CONFIG.harvestMs - this.elapsedMs) / 1000))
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
            if (this.elapsedMs >= COLLECTION_CONFIG.harvestMs) {
                const node = this.active;
                node.depleted = true; // Persist depletion and reward together via inventory.add().
                const rewarded = this.scene.inventory.add('regolith', COLLECTION_CONFIG.yield);
                if (!rewarded) node.depleted = false;
                this.visuals[this.nodes.indexOf(node)].setVisible(!node.depleted);
                this.cancel();
                if (rewarded) this.messageMs = 2500;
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
            I18n.setText(this.text, 'harvestDone', { amount: COLLECTION_CONFIG.yield });
            return false;
        }
        this.root.hidden = !this.nearest();
        const building = this.scene.equipment?.nearest();
        if (building && (!this.nearest() || this.scene.equipment.distance(building) <= this.distance(this.nearest()))) {
            this.root.hidden = true;
        }
        if (!this.root.hidden) I18n.setText(this.text, 'harvestPrompt', { amount: COLLECTION_CONFIG.yield });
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
            const position = `${node.column},${node.row}`;
            if (this.nodePositions[index] !== position) {
                this.visuals[index].destroy(); this.visuals[index] = this.draw(node); this.nodePositions[index] = position;
            }
            this.visuals[index].setVisible(!node.depleted);
        }
        if (this.active?.depleted) this.cancel();
    }
}
