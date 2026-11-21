// Inventory counts are independent of Phaser and the life-support reserves.
function validateInventory(items = {}) {
    if (!items || typeof items !== 'object' || Array.isArray(items)) throw new Error('Invalid inventory');
    const result = {};
    for (const [id, count] of Object.entries(items)) {
        if (!/^[a-z][a-z0-9_-]{0,47}$/.test(id) || ['constructor', 'prototype'].includes(id) ||
            !Number.isSafeInteger(count) || count < 0) throw new Error('Invalid inventory item');
        if (count > 0) result[id] = count;
    }
    return result;
}

class Inventory {
    constructor(scene) {
        this.scene = scene;
        this.items = scene.simulation.state.items;
        this.dialog = document.getElementById('inventory-menu');
        this.grid = document.getElementById('inventory-slots');
        this.closeButton = document.getElementById('close-inventory');
        this.onKey = event => {
            if (event.code !== 'Tab' || (!this.dialog.open && document.querySelector('dialog[open]'))) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            if (event.repeat) return;
            if (this.dialog.open) this.close();
            else this.open();
        };
        this.onClose = () => this.close();
        this.onCancel = event => { event.preventDefault(); this.close(); };
        this.onLanguage = () => this.render();
        window.addEventListener('keydown', this.onKey, true);
        window.addEventListener('languagechange', this.onLanguage);
        this.dialog.addEventListener('cancel', this.onCancel);
        this.closeButton.addEventListener('click', this.onClose);
        scene.events.once('shutdown', () => this.destroy());
    }

    get(id) { return Object.hasOwn(this.items, id) ? this.items[id] : 0; }

    canAdd(id, count = 1) {
        return Number.isSafeInteger(count) && count > 0 && (id === 'food'
            ? this.get(id) + count <= LOGISTICS.player.food
            : materialCount(this.items) + count <= LOGISTICS.player.materials);
    }

    add(id, count = 1) {
        if (!this.canAdd(id, count)) return false;
        const total = this.get(id) + count;
        try { validateInventory({ [id]: total }); } catch { return false; }
        this.items[id] = total;
        this.changed();
        return true;
    }

    remove(id, count = 1) {
        if (!Number.isSafeInteger(count) || count <= 0 || this.get(id) < count) return false;
        this.items[id] -= count;
        if (this.items[id] === 0) delete this.items[id];
        this.changed();
        return true;
    }

    changed() {
        this.scene.construction?.refreshEconomy();
        if (this.dialog.open) this.render();
        this.scene.persist();
    }

    open() {
        if (this.scene.landing?.active) return;
        if (this.scene.gameOver || this.scene.transitioning || this.scene.construction?.mode || this.scene.scene.isPaused()) return;
        this.scene.equipment?.close();
        this.scene.pauseMenu.pauseWorld();
        this.render();
        this.dialog.prepend(this.scene.hud.root);
        this.dialog.showModal();
        this.scene.tutorial?.record('inventory');
        this.closeButton.focus({ preventScroll: true });
        this.dialog.scrollTop = 0;
    }

    close() {
        if (!this.dialog.open) return;
        this.dialog.close();
        this.restoreHUD();
        this.scene.pauseMenu.resumeWorld();
    }

    render() {
        document.getElementById('inventory-load').max=LOGISTICS.player.materials;
        document.getElementById('inventory-load').value=materialCount(this.items);
        I18n.setText(document.getElementById('inventory-capacity'), 'bagCapacity', { count: I18n.number(materialCount(this.items)), cap: LOGISTICS.player.materials });
        this.grid.replaceChildren();
        const entries = Object.entries(this.items).sort(([a], [b]) => a.localeCompare(b));
        document.getElementById('inventory-empty').hidden = entries.length > 0;
        for (let index = 0; index < Math.max(12, entries.length); index++) {
            const slot = document.createElement('li');
            slot.className = 'inventory-slot';
            if (entries[index]) {
                const [id, count] = entries[index];
                const name = document.createElement('span');
                const key = `resource.${id}`;
                name.textContent = Object.hasOwn(TRANSLATIONS, key) ? I18n.t(key) : id;
                const quantity = document.createElement('strong');
                quantity.textContent = I18n.number(count);
                slot.dataset.resource=id;slot.tabIndex=0;slot.append(ResourceUI.icon(id), name, quantity);
            } else slot.setAttribute('aria-hidden', 'true');
            this.grid.append(slot);
        }
    }

    restoreHUD() {
        if (this.dialog.contains(this.scene.hud.root)) document.body.prepend(this.scene.hud.root);
    }

    destroy() {
        this.dialog.close();
        this.restoreHUD();
        window.removeEventListener('keydown', this.onKey, true);
        window.removeEventListener('languagechange', this.onLanguage);
        this.dialog.removeEventListener('cancel', this.onCancel);
        this.closeButton.removeEventListener('click', this.onClose);
    }
}
