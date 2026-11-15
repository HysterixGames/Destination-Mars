function validateIce(saved, state) {
    if (saved === undefined) return undefined;
    const positions = new Set();
    if (!saved || saved.version !== 1 || !Array.isArray(saved.nodes) || saved.nodes.length > 12) throw new Error('Invalid ice field');
    for (const n of saved.nodes) {
        const key = `${n.column},${n.row}`;
        if (!Number.isInteger(n.column) || n.column < 0 || n.column >= state.zoneWidth * 3 ||
            !Number.isInteger(n.row) || n.row < 0 || n.row >= state.zoneHeight * 2 ||
            ![1, 2, 3].includes(n.variant) || !Number.isSafeInteger(n.remainingMilli) || n.remainingMilli < 0 ||
            n.remainingMilli > SIMULATION_CONFIG.initialIceMilli || positions.has(key)) throw new Error('Invalid ice deposit');
        positions.add(key);
    }
    return saved;
}

class IceField {
    constructor(scene) {
        this.scene = scene;
        scene.state.ice = validateIce(scene.state.ice, scene.state) ?? { version: 1, nodes: this.generate() };
        this.nodes = scene.state.ice.nodes;
        this.sprites = this.nodes.map(n => scene.add.image((n.column + 0.5) * scene.state.tileWidth,
            (n.row + 0.5) * scene.state.tileHeight, `ice-${n.variant}`).setDisplaySize(scene.state.tileWidth, scene.state.tileHeight).setDepth(0.3));
        this.refresh();
    }
    generate() {
        const scene = this.scene, state = scene.state, nodes = [];
        for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) {
            const bounds = scene.screenBounds({ x, y }), points = [];
            for (let row = y * state.zoneHeight; row < (y + 1) * state.zoneHeight; row++) for (let column = x * state.zoneWidth; column < (x + 1) * state.zoneWidth; column++) {
                const px = (column + 0.5) * state.tileWidth, py = (row + 0.5) * state.tileHeight;
                if (px < bounds.left + state.tileWidth * 2 || px > bounds.right - state.tileWidth * 2 ||
                    py < bounds.top + state.tileHeight * 2 || py > bounds.bottom - state.tileHeight * 2 ||
                    Math.hypot(px - scene.player.x, py - scene.player.y) < state.tileWidth * 3) continue;
                if (state.buildings.some(b => { const d = BUILDING_TYPES[b.type]; return column >= b.column - 2 && column <= b.column + d.width + 1 && row >= b.row - 2 && row <= b.row + d.height + 1; }) ||
                    state.connections.some(l => Math.abs(l.column - column) + Math.abs(l.row - row) <= 1) ||
                    state.collection?.nodes.some(n => !n.depleted && Math.hypot(n.column - column, n.row - row) < 3)) continue;
                points.push({ column, row });
            }
            for (let i = 0; i < 2 && points.length; i++) {
                const point = points.splice(Math.floor(Math.random() * points.length), 1)[0];
                nodes.push({ ...point, variant: nodes.length % 3 + 1, remainingMilli: scene.simulation.config.initialIceMilli });
                for (let j = points.length - 1; j >= 0; j--) if (Math.hypot(point.column - points[j].column, point.row - points[j].row) < 4) points.splice(j, 1);
            }
        }
        return nodes;
    }
    refresh() { this.nodes.forEach((node, i) => this.sprites[i].setVisible(node.remainingMilli > 0)); }
}
