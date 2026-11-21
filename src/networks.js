// Pure grid topology. Resources remain in their individual containers.
const LOGISTICS = {
    drill: {energyMilli:0,oxygenMilli:0,materials:20,food:0,width:2,height:2},
    wasteSite: {energyMilli:0,oxygenMilli:0,materials:1000,food:0,width:1,height:1},
    waterPump: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 },
    waterTank: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 },
    lander: { energyMilli: 200000, oxygenMilli: 250000, materials: 200, food: 64, width: 2, height: 2 },
    volcano: { energyMilli: 0, oxygenMilli: 0, materials: 20, food: 0, width: 2, height: 2 },
    player: { energyMilli: 0, oxygenMilli: 60000, materials: 50, food: 6 },
    base: { energyMilli: 100000, oxygenMilli: 200000, materials: 20, food: 6, width: 2, height: 2 },
    storage: { energyMilli: 0, oxygenMilli: 0, materials: 600, food: 120, width: 2, height: 2 },
    solar: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 },
    oxygenGenerator: { energyMilli: 0, oxygenMilli: 20000, materials: 0, food: 0, width: 1, height: 1 },
    greenhouse: { energyMilli: 0, oxygenMilli: 0, materials: 40, food: 12, width: 2, height: 2 },
    battery: { energyMilli: 200000, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 },
    oxygenTank: { energyMilli: 0, oxygenMilli: 200000, materials: 0, food: 0, width: 1, height: 1 },
    recovery: { energyMilli: 0, oxygenMilli: 0, materials: 0, food: 0, width: 1, height: 1 }
};

const WATER_CAPACITIES = { oxygenGenerator: 20000, player: 20000, lander: 100000, base: 100000, storage: 200000, waterPump: 20000, waterTank: 200000 };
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
            ? ['base', 'storage', 'solar', 'oxygenGenerator', 'greenhouse', 'battery', 'waterPump','drill'].includes(b.type) || resourceCapacity(b).energyMilli > 0
            : kind === 'waterPipe' ? resourceCapacity(b).waterMilli > 0 : b.type==='solar'||resourceCapacity(b).oxygenMilli > 0);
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

// Ground-level solids in world pixels, measured against the rendered artwork.
// Foundation dimensions stay unchanged for save/network compatibility.
const BUILDING_GROUND = {
 drill:{x:0.05,y:0.60,width:0.90,height:0.35},
 storage:{scale:2,x:0.17,y:0.42,width:0.66,height:0.51},
 greenhouse:{scale:2,x:0.08,y:0.36,width:0.84,height:0.57},
 base:{scale:2,x:0.18,y:0.46,width:0.70,height:0.47},
 volcano:{scale:3,x:0.15,y:0.50,width:0.70,height:0.34},
 lander:{x:0.12,y:0.30,width:0.76,height:0.65},
 solar:{x:0.03,y:0.55,width:0.91,height:0.40},
 oxygenGenerator:{x:0.19,y:0.48,width:0.73,height:0.49},
 battery:{x:0.16,y:0.57,width:0.47,height:0.39},
 oxygenTank:{x:0.12,y:0.56,width:0.69,height:0.28},
 waterPump:{x:0.25,y:0.40,width:0.69,height:0.38},
 waterTank:{x:0.20,y:0.50,width:0.60,height:0.40}
};
function buildingGroundBounds(building,tileWidth=32,tileHeight=32){
 const size=resourceCapacity(building),p=BUILDING_GROUND[building.type]??{x:0,y:0,width:1,height:1},scale=p.scale??1;
 const w=size.width*tileWidth,h=size.height*tileHeight;
 return {x:building.column*tileWidth-w*(scale-1)/2+p.x*w*scale,y:building.row*tileHeight-h*(scale-1)+p.y*h*scale,width:w*scale*p.width,height:h*scale*p.height};
}
if(typeof module!=='undefined'&&module.exports)Object.assign(module.exports,{BUILDING_GROUND,buildingGroundBounds});

function depositSize(node){return node.size??1;}
function depositDistance(node,x,y){const s=depositSize(node);return Math.hypot(x-Math.max(node.column,Math.min(x,node.column+s)),y-Math.max(node.row,Math.min(y,node.row+s)));}
function chooseDepositSize(point,candidates){const cells=new Set(candidates.map(p=>`${p.column},${p.row}`));cells.add(`${point.column},${point.row}`);let size=1+Math.floor(Math.random()*3);while(size>1){let fits=true;for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!cells.has(`${point.column+x},${point.row+y}`))fits=false;if(fits)break;size--;}return size;}
if(typeof module!=='undefined'&&module.exports)Object.assign(module.exports,{depositSize,depositDistance,chooseDepositSize});

function rectsOverlap(a,b){return a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;}
function depositBounds(node){return {x:node.column,y:node.row,width:depositSize(node),height:depositSize(node)};}
function depositIsActive(node){return node.remainingMilli!==undefined?node.remainingMilli>0:!node.depleted;}
// Used for every cell of a candidate footprint, including old-save upgrades.
function depositCellAvailable(column,row,{buildings=[],connections=[],nodes=[],iceNodes=[],ignore=null,margin=1}={}){
    const cell={x:column,y:row,width:1,height:1};
    for(const b of buildings){
        const size=resourceCapacity(b),foundation={x:b.column-1,y:b.row-1,width:size.width+2,height:size.height+2};
        if(rectsOverlap(cell,foundation)||rectsOverlap(cell,buildingGroundBounds(b,1,1)))return false;
    }
    if(connections.some(l=>l.column===column&&l.row===row))return false;
    return ![...nodes,...iceNodes].some(n=>n!==ignore&&depositIsActive(n)&&rectsOverlap(cell,
        {x:n.column-margin,y:n.row-margin,width:depositSize(n)+margin*2,height:depositSize(n)+margin*2}));
}
function depositGroundBounds(node,tileWidth=32,tileHeight=32){
    const size=depositSize(node);
    return {x:(node.column+size*0.13)*tileWidth,y:(node.row+size*0.53)*tileHeight,width:size*0.74*tileWidth,height:size*0.42*tileHeight};
}
if(typeof module!=='undefined'&&module.exports)Object.assign(module.exports,{rectsOverlap,depositBounds,depositIsActive,depositCellAvailable,depositGroundBounds});
