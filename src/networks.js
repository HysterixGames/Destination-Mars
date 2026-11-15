// Pure grid topology. Resources remain in their individual containers.
const LOGISTICS = {
    waterPump: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 },
    waterTank: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 },
    lander: { energyMilli: 200000, oxygenMilli: 250000, materials: 200, food: 64, width: 2, height: 2 },
    volcano: { energyMilli: 0, oxygenMilli: 0, materials: 20, food: 0, width: 2, height: 2 },
    player: { energyMilli: 0, oxygenMilli: 60000, materials: 50, food: 6 },
    base: { energyMilli: 100000, oxygenMilli: 200000, materials: 20, food: 6, width: 2, height: 2 },
    storage: { energyMilli: 0, oxygenMilli: 0, materials: 600, food: 120, width: 2, height: 2 },
    solar: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 },
    oxygenGenerator: { energyMilli: 0, oxygenMilli: 20000, materials: 0, food: 0, width: 1, height: 1 },
    greenhouse: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 12, width: 2, height: 2 },
    battery: { energyMilli: 200000, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 },
    oxygenTank: { energyMilli: 0, oxygenMilli: 200000, materials: 0, food: 0, width: 1, height: 1 },
    recovery: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 }
};

const WATER_CAPACITIES = { player: 20000, lander: 100000, base: 100000, storage: 200000, waterPump: 20000, waterTank: 200000 };
for (const [type, cap] of Object.entries(LOGISTICS)) cap.waterMilli = WATER_CAPACITIES[type] ?? 0;

function resourceCapacity(building) {
    if (building.type !== 'recovery') return LOGISTICS[building.type];
    const capacity = { ...LOGISTICS.recovery };
    for (const key of ['energyMilli', 'oxygenMilli', 'materials', 'food']) capacity[key] = building.recoveryCapacity[key];
    return capacity;
}

function buildNetworks(buildings, connections) {
    const result = {};
    for (const kind of ['cable', 'pipe', 'waterPipe']) {
        const cells = new Map();
        const key = (x, y) => `${x},${y}`;
        const put = (x, y) => { const k = key(x, y); if (!cells.has(k)) cells.set(k, { x, y, buildings: [] }); return cells.get(k); };
        for (const link of connections) if (link.type === kind) put(link.column, link.row);
        const compatible = buildings.filter(b => kind === 'cable'
            ? ['base', 'storage', 'solar', 'oxygenGenerator', 'greenhouse', 'battery', 'waterPump'].includes(b.type) || resourceCapacity(b).energyMilli > 0
            : kind === 'waterPipe' ? resourceCapacity(b).waterMilli > 0 : resourceCapacity(b).oxygenMilli > 0);
        for (const b of compatible) {
            const size = resourceCapacity(b);
            for (let y = b.row; y < b.row + size.height; y++) for (let x = b.column; x < b.column + size.width; x++) put(x, y).buildings.push(b.id);
        }
        const byBuilding = new Map(), groups = [], visited = new Set();
        for (const [start, cell] of cells) {
            if (visited.has(start)) continue;
            const queue = [cell], ids = new Set(); visited.add(start);
            for (let i = 0; i < queue.length; i++) {
                const item = queue[i]; item.buildings.forEach(id => ids.add(id));
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const k = key(item.x + dx, item.y + dy);
                    if (!visited.has(k) && cells.has(k)) { visited.add(k); queue.push(cells.get(k)); }
                }
            }
            const group = [...ids].sort();
            if (group.length) { groups.push(group); group.forEach(id => byBuilding.set(id, group)); }
        }
        result[kind] = { groups, byBuilding };
    }
    return result;
}

function emptyContainer() { return { energyMilli: 0, oxygenMilli: 0, waterMilli: 0, items: {}, growth: 0 }; }
function materialCount(items) { return Object.entries(items).reduce((sum, [key, value]) => sum + (key === 'food' ? 0 : value), 0); }

if (typeof module !== 'undefined' && module.exports) module.exports = { LOGISTICS, resourceCapacity, buildNetworks, emptyContainer, materialCount };
