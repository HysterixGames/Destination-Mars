// Shared pixel icons and compact resource displays. No simulation state lives here.
const ResourceUI = {
    paths: {
        waste:'<path fill="#9b9564" d="M7 5h18v24H7z"/><path fill="#423d35" d="M6 3h20v5H6zm0 10h20v3H6zm0 11h20v4H6z"/>',
        battery: '<path fill="#e9bf60" d="M11 2h10v4h5v24H6V6h5z"/><path fill="#263d46" d="M9 9h14v18H9z"/><path fill="#9bcf99" d="M11 12h10v4H11zm0 6h10v3H11zm0 5h10v2H11z"/>', 
        energy: '<path fill="#f7ca57" d="M18 2H10L5 18h8l-2 12L27 12H17z"/><path fill="#fff0a1" d="M12 4h4l-3 10H9z"/>',
        oxygen: '<path fill="#97dfdf" d="M12 2h8v4h4v22H8V6h4z"/><path fill="#e5ffff" d="M11 9h4v15h-4z"/><path fill="#315a70" d="M12 0h8v4h-8zM17 10h4v3h-4zm0 5h4v3h-4zm0 5h4v3h-4z"/>',
        water: '<path fill="#409cca" d="M14 2h4v5h3v5h3v5h3v9h-4v4H9v-4H5v-9h3v-5h3V7h3z"/><path fill="#b4efff" d="M10 17h4v8h-4z"/>',
        regolith: '<path fill="#bf7757" d="M3 22l5-9h8l5 9v6H3zm15-9l4-8h5l4 8v6H18z"/><path fill="#edaf78" d="M8 15h7v4H6zm14-8h4v4h-6z"/><path fill="#78423a" d="M13 21h5v5h-5z"/>',
        sulfur: '<path fill="#dbc94b" d="M5 16l7-11h8l7 11-5 13H10z"/><path fill="#fff194" d="M12 7h5l-4 11H8z"/><path fill="#9d902c" d="M17 18h8l-5 9h-5z"/>',
        food: '<path fill="#b7c779" d="M6 10h20v19H6z"/><path fill="#e5d5a3" d="M9 14h14v11H9z"/><path fill="#709b59" d="M15 5l-5-3H5v5l7 4h4V7l5-5h6v5l-7 4h-4v9h-3V9z"/>',
        materials: '<path fill="#ca975e" d="M4 10h24v19H4z"/><path fill="#f1d094" d="M8 12h16v4H8z"/><path fill="none" stroke="#ca975e" stroke-width="4" d="M11 10V4h10v6"/>'
    },
    name(resource) {
        return I18n.t(({battery:'electric.battery',energy:'ui.energy',oxygen:'ui.oxygen',water:'water',materials:'bagMaterials'})[resource] ?? `resource.${resource}`);
    },
    icon(resource) {
        const node = document.createElement('span'); node.className = 'resource-symbol'; node.setAttribute('aria-hidden','true');
        node.innerHTML = `<svg viewBox="0 0 32 32" shape-rendering="crispEdges">${this.paths[resource] ?? this.paths.materials}</svg>`;
        return node;
    },
    label(resource, text = this.name(resource)) {
        const node = document.createElement('span'); node.className = 'resource-label';node.dataset.resource=resource;node.tabIndex=0;
        const label = document.createElement('span'); label.textContent = text;
        node.append(this.icon(resource), label); return node;
    },
    cost(cost) {
        const node = document.createElement('span'); node.className = 'resource-cost';
        for (const [resource, amount] of Object.entries(cost)) {
            if (!Number.isFinite(amount) || amount <= 0) continue;
            const badge = this.label(resource, I18n.number(amount));
            badge.title = `${this.name(resource)}: ${I18n.number(amount)}`;
            badge.setAttribute('aria-label',badge.title); node.append(badge);
        }
        return node;
    },
    // Reuse the cards on resource ticks so focus and accessibility remain stable.
    metrics(node, entries) {
        const signature = entries.map(e=>e.id).join(',');
        if (node.dataset.metrics !== signature) {
            node.replaceChildren(); node.dataset.metrics = signature;
            for (const entry of entries) {
                const card = document.createElement('div'); card.className = 'stock-card';
                const label = this.label(entry.resource); label.classList.add('stock-label');
                const value = document.createElement('strong');
                const meter = document.createElement('progress'); meter.max = 1;
                const detail = document.createElement('small');
                card.append(meter,label,value,detail); node.append(card);
            }
        }
        entries.forEach((entry,index)=>{
            const card=node.children[index],meter=card.children[0],label=card.children[1],value=card.children[2],detail=card.children[3];
            label.lastElementChild.textContent=entry.label ?? this.name(entry.resource);
            if(entry.label){delete label.dataset.resource;label.removeAttribute('tabindex');}else{label.dataset.resource=entry.resource;label.tabIndex=0;}
            value.textContent=entry.cap === undefined ? entry.value : `${I18n.number(entry.value)} / ${I18n.number(entry.cap)}`;
            meter.hidden=entry.cap === undefined;
            if (!meter.hidden) {meter.max=entry.cap || 1;meter.value=entry.value;meter.setAttribute('aria-label',label.textContent);}
            detail.textContent=entry.detail ?? ''; detail.hidden=!entry.detail;
        });
        node.hidden = !entries.length;
    }
};
