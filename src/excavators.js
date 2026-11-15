const RobotDeposits=typeof module!=='undefined'&&module.exports?require('./networks.js'):{depositDistance,chooseDepositSize};
const RobotGround = typeof module !== 'undefined' && module.exports ? require('./networks.js').buildingGroundBounds : buildingGroundBounds;
// Autonomous excavation is fixed-step simulation, independent of Phaser and DOM.
const EXCAVATOR_CONFIG = {
    cost: 20, maxRobots: 8, cargoCapacity: 20, batteryMilli: 60000,
    chargePerStep: 2000, moveEnergy: 200, harvestEnergy: 500,
    harvestSteps: 6, regolithYield: 10, sulfurYield: 5, reserveEnergy: 5000, retrySteps: 5
};
const EXCAVATOR_STATUSES = ['charging', 'seeking', 'travel', 'harvest', 'return', 'full', 'noPower', 'noSource', 'blocked', 'paused'];

class ExcavatorFleet {
    constructor(simulation, environment) {
        this.sim = simulation;
        this.env = environment;
        this.config = simulation.config.excavator;
        this.paths = new Map();
        this.motion = new Map();
        this.invalidate();
    }
    invalidate() { this.paths.clear(); this.blocked = null; }
    grid() {
        if (this.blocked) return this.blocked;
        const { width, height } = this.env;
        this.blocked = new Uint8Array(width * height);
        for (const b of this.sim.buildings) {
            const rect=RobotGround(b,1,1);
            for(let y=Math.max(0,Math.floor(rect.y));y<Math.min(height,Math.ceil(rect.y+rect.height));y++)for(let x=Math.max(0,Math.floor(rect.x));x<Math.min(width,Math.ceil(rect.x+rect.width));x++)this.blocked[y*width+x]=1;
        }
        for(const node of [...this.env.nodes,...(this.env.iceNodes??[])]){
            if(node.depleted||node.remainingMilli===0)continue;
            for(let y=node.row;y<node.row+(node.size??1);y++)for(let x=node.column;x<node.column+(node.size??1);x++)if(x>=0&&y>=0&&x<width&&y<height)this.blocked[y*width+x]=1;
        }
        return this.blocked;
    }
    key(x, y) { return y * this.env.width + x; }
    free(x, y) { return x >= 0 && y >= 0 && x < this.env.width && y < this.env.height && !this.grid()[this.key(x, y)]; }
    perimeter(building) {
        const ground=RobotGround(building,1,1), result=[];
        const left=Math.floor(ground.x),top=Math.floor(ground.y),right=Math.ceil(ground.x+ground.width),bottom=Math.ceil(ground.y+ground.height);
        for(let x=left;x<right;x++)for(const y of [top-1,bottom])if(this.free(x,y))result.push(this.key(x,y));
        for(let y=top;y<bottom;y++)for(const x of [left-1,right])if(this.free(x,y))result.push(this.key(x,y));
        return result;
    }
    path(start, goals) {
        if (!goals.size) return null;
        const { width, height } = this.env, count = width * height, first = this.key(start.x, start.y);
        const parents = new Int32Array(count); parents.fill(-1); parents[first] = first;
        const queue = new Int32Array(count); queue[0] = first; let head = 0, tail = 1;
        while (head < tail) {
            const key = queue[head++], x = key % width, y = Math.floor(key / width);
            if (goals.has(key)) {
                const path = []; let cursor = key;
                while (cursor !== first) { path.push({ x: cursor % width, y: Math.floor(cursor / width) }); cursor = parents[cursor]; }
                path.reverse(); return { path, goal: key, source: goals.get(key) };
            }
            for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
                if (!this.free(nx, ny)) continue;
                const next = this.key(nx, ny);
                if (parents[next] !== -1) continue;
                parents[next] = key; queue[tail++] = next;
            }
        }
        return null;
    }
    cargo(robot) { return Object.values(robot.cargo).reduce((sum, n) => sum + n, 0); }
    depositGoals(node){
        const size=node.size??1,goals=[];
        for(let x=node.column;x<node.column+size;x++)for(const y of [node.row-1,node.row+size])if(this.free(x,y))goals.push(this.key(x,y));
        for(let y=node.row;y<node.row+size;y++)for(const x of [node.column-1,node.column+size])if(this.free(x,y))goals.push(this.key(x,y));
        return goals;
    }
    source(robot) {
        if (!robot.target) return null;
        if (robot.target.kind === 'regolith') {
            const node = this.env.nodes[robot.target.index];
            if (!node || node.depleted || node === this.env.activeDeposit) return null;
            return { ...node, goals: this.depositGoals(node) };
        }
        const b = this.sim.byId.get(robot.target.id);
        if (!b || b.type !== 'volcano' || !(this.sim.state.entities[b.id].items.sulfur > 0)) return null;
        return { ...b, goals: this.perimeter(b) };
    }
    candidates(robot) {
        if (robot.mode === 'regolith') return this.env.nodes.flatMap((node, index) => {
            const claimed = this.sim.state.robots.some(other => other !== robot && other.active && other.target?.kind === 'regolith' && other.target.index === index);
            return node.depleted || node === this.env.activeDeposit || claimed || !this.depositGoals(node).length ? [] :
                [{ target: { kind: 'regolith', index }, goals: this.depositGoals(node) }];
        });
        return this.sim.buildings.filter(b => b.type === 'volcano' && this.sim.state.entities[b.id].items.sulfur > 0)
            .map(b => ({ target: { kind: 'sulfur', id: b.id }, goals: this.perimeter(b) }));
    }
    select(robot, homeGoals) {
        const candidates = this.candidates(robot), goals = new Map();
        for (const candidate of candidates) for (const key of candidate.goals) goals.set(key, candidate);
        while (goals.size) {
            const route = this.path(robot, goals);
            if (!route) return false;
            const point = { x: route.goal % this.env.width, y: Math.floor(route.goal / this.env.width) };
            const back = this.path(point, homeGoals);
            const required = (route.path.length + (back?.path.length ?? 0)) * this.config.moveEnergy + this.config.harvestSteps * this.config.harvestEnergy + this.config.reserveEnergy;
            if (back && robot.energyMilli >= required) {
                robot.target = route.source.target; robot.work = 0; robot.status = 'travel';
                this.paths.set(robot.id, { goal: route.goal, steps: route.path }); return true;
            }
            for (const key of route.source.goals) goals.delete(key);
        }
        return false;
    }
    move(robot, goals, status) {
        if (goals.has(this.key(robot.x, robot.y))) return true;
        let route = this.paths.get(robot.id);
        if (!route || !goals.has(route.goal) || !route.steps.length || !this.free(route.steps[0].x, route.steps[0].y)) {
            const found = this.path(robot, goals);
            if (!found) { robot.status = 'blocked'; return false; }
            route = { goal: found.goal, steps: found.path }; this.paths.set(robot.id, route);
        }
        if (robot.energyMilli < this.config.moveEnergy) { robot.status = 'noPower'; return false; }
        const next = route.steps.shift(), from = { x: robot.x, y: robot.y };
        robot.facing = next.x > robot.x ? 'east' : next.x < robot.x ? 'west' : next.y > robot.y ? 'south' : 'north';
        robot.x = next.x; robot.y = next.y;
        this.motion.set(robot.id, { from, to: { ...next }, facing: robot.facing, tick: this.sim.state.ticks + 1 });
        robot.energyMilli -= this.config.moveEnergy; robot.status = status;
        return goals.has(this.key(robot.x, robot.y));
    }
    dock(robot, home, spend) {
        this.faceSource(robot, home);
        const items = this.sim.state.entities[home.id].items;
        let free = this.sim.capacity(home).materials - this.sim.materialCount(items);
        for (const [resource, quantity] of Object.entries(robot.cargo)) {
            const moved = Math.min(quantity, free);
            if (moved) { items[resource] = (items[resource] ?? 0) + moved; robot.cargo[resource] -= moved; free -= moved; }
            if (!robot.cargo[resource]) delete robot.cargo[resource];
        }
        const request = Math.min(this.config.chargePerStep, this.config.batteryMilli - robot.energyMilli);
        const charge = request ? spend(home.id, request) : 0;
        robot.energyMilli += charge;
        robot.target = null; robot.work = 0; robot.forceReturn = false;
        this.paths.delete(robot.id);
        robot.status = this.cargo(robot) ? 'full' : !robot.active ? 'paused' : robot.energyMilli < this.config.batteryMilli ? charge ? 'charging' : 'noPower' : 'seeking';
    }
    step(spend) {
        for (const robot of this.sim.state.robots) {
            if (robot.health === 0) continue;
            const home = this.sim.byId.get(robot.homeId);
            if (!home) { robot.status = 'blocked'; continue; }
            const homeGoals = new Map(this.perimeter(home).map(key => [key, true]));
            if (!robot.active && !robot.forceReturn) {
                if (homeGoals.has(this.key(robot.x, robot.y))) this.dock(robot, home, spend);
                else robot.status = 'paused';
                continue;
            }
            if (robot.forceReturn || this.cargo(robot) >= this.config.cargoCapacity || robot.status === 'return' || robot.status === 'full' ||
                homeGoals.has(this.key(robot.x, robot.y)) && ['charging', 'noPower'].includes(robot.status)) {
                if (this.move(robot, homeGoals, 'return')) this.dock(robot, home, spend);
                // A departure starts next step: never traverse two tiles on a docking tick.
                continue;
            }
            if (robot.retryAt > this.sim.state.ticks && !robot.target) continue;
            if (!robot.target && !this.select(robot, homeGoals)) {
                if (!homeGoals.has(this.key(robot.x, robot.y))) {
                    robot.forceReturn = true;
                    if (this.move(robot, homeGoals, 'return')) this.dock(robot, home, spend);
                } else {
                    this.dock(robot, home, spend);
                    if (robot.status === 'seeking') robot.status = 'noSource';
                    robot.retryAt = this.sim.state.ticks + this.config.retrySteps;
                }
                continue;
            }
            const source = this.source(robot);
            if (!source) { robot.target = null; robot.work = 0; this.paths.delete(robot.id); continue; }
            const goals = new Map(source.goals.map(key => [key, true]));
            const back = this.path(robot, homeGoals);
            if (!back || robot.energyMilli < back.path.length * this.config.moveEnergy + this.config.harvestSteps * this.config.harvestEnergy) {
                robot.target = null; robot.work = 0; robot.forceReturn = true; continue;
            }
            if (!this.move(robot, goals, 'travel')) continue;
            if (robot.energyMilli < this.config.harvestEnergy) { robot.forceReturn = true; continue; }
            this.faceSource(robot, source);
            robot.status = 'harvest'; robot.work++; robot.energyMilli -= this.config.harvestEnergy;
            if (robot.work < this.config.harvestSteps) continue;
            const room = this.config.cargoCapacity - this.cargo(robot);
            if (robot.target.kind === 'regolith') {
                const node=this.env.nodes[robot.target.index];
                const remaining=node.remaining??this.config.regolithYield*(node.size??1)**2;
                const amount=Math.min(room,this.config.regolithYield,remaining);
                if(amount>0){node.remaining=remaining-amount;node.depleted=node.remaining===0;if(node.depleted)this.invalidate();robot.cargo.regolith=(robot.cargo.regolith??0)+amount;}

            } else {
                const stock = this.sim.state.entities[robot.target.id].items;
                const amount = Math.min(this.config.sulfurYield, stock.sulfur ?? 0, room);
                if (amount) { stock.sulfur -= amount; if (!stock.sulfur) delete stock.sulfur; robot.cargo.sulfur = (robot.cargo.sulfur ?? 0) + amount; }
            }
            robot.target = null; robot.work = 0; robot.status = 'seeking'; this.paths.delete(robot.id);
        }
    }
    faceSource(robot, source) {
        const size = source.type ? this.sim.capacity(source) : { width: 1, height: 1 };
        const dx = source.column + size.width / 2 - robot.x - 0.5;
        const dy = source.row + size.height / 2 - robot.y - 0.5;
        if (dx || dy) robot.facing = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'east' : 'west' : dy > 0 ? 'south' : 'north';
    }
    regenerateDeposits() {
        const field = this.env.collection, config = this.env.collectionConfig;
        if (!field || !config) return;
        const tick = this.sim.state.ticks + 1;
        const intervals = Math.floor((tick - field.lastRespawnTick) / config.respawnSteps);
        if (intervals <= 0) return;
        field.lastRespawnTick += intervals * config.respawnSteps;
        let remaining = Math.min(intervals, Math.max(0, config.maxActiveDeposits - field.nodes.filter(n => !n.depleted).length));
        const links = new Set(this.sim.connections.map(l => this.key(l.column, l.row)));
        const depleted = field.nodes.filter(n => n.depleted);
        while (remaining > 0 && depleted.length) {
            const node = depleted.splice(Math.floor(Math.random() * depleted.length), 1)[0];
            const bounds = this.env.bounds?.[node.zoneY * 3 + node.zoneX];
            const candidates = [];
            const left = node.zoneX * this.env.zoneWidth, top = node.zoneY * this.env.zoneHeight;
            for (let y = top; y < top + this.env.zoneHeight; y++) for (let x = left; x < left + this.env.zoneWidth; x++) {
                if (bounds && (x + 0.5 < bounds.left || x + 0.5 > bounds.right || y + 0.5 < bounds.top || y + 0.5 > bounds.bottom)) continue;
                if (!this.free(x, y) || links.has(this.key(x, y))) continue;
                if (this.env.iceNodes?.some(n => n.remainingMilli > 0 && RobotDeposits.depositDistance(n,x+0.5,y+0.5)<2)) continue;
                if (this.env.player && Math.hypot(x + 0.5 - this.env.player.x, y + 0.5 - this.env.player.y) < 2) continue;
                if (this.sim.buildings.some(b => { const size = this.sim.capacity(b); return x >= b.column - 1 && x <= b.column + size.width && y >= b.row - 1 && y <= b.row + size.height; })) continue;
                if (field.nodes.some(other => other !== node && (other.column === x && other.row === y || !other.depleted && RobotDeposits.depositDistance(other,x+0.5,y+0.5)<3))) continue;
                candidates.push({ column: x, row: y });
            }
            if (!candidates.length) continue;
            const point=candidates[Math.floor(Math.random()*candidates.length)],size=RobotDeposits.chooseDepositSize(point,candidates);
            Object.assign(node,point,{size,remaining:this.config.regolithYield*size*size,depleted:false});this.invalidate(); remaining--;
        }
    }
    create(homeId, position) {
        const home = this.sim.byId.get(homeId), s = this.sim.state;
        if (!home || home.type !== 'storage' || this.sim.paused || this.sim.isDead() || !this.sim.inRange(homeId, position) ||
            s.robots.length >= this.config.maxRobots || (s.items.regolith ?? 0) < this.config.cost) return false;
        const keys = this.perimeter(home).filter(key => !s.robots.some(r => this.key(r.x, r.y) === key));
        if (!keys.length) return false;
        const key = keys[0];
        s.items.regolith -= this.config.cost; if (!s.items.regolith) delete s.items.regolith;
        s.robots.push({ id: `r${s.nextRobotId++}`, homeId, mode: 'regolith', active: true, forceReturn: false,
            x: key % this.env.width, y: Math.floor(key / this.env.width), facing: 'south', energyMilli: 0, cargo: {}, status: 'charging', target: null, work: 0, retryAt: 0 });
        return true;
    }
    program(id, mode, active, position, recall = false) {
        const robot = this.sim.state.robots.find(r => r.id === id);
        if (!robot || robot.health === 0 || !['regolith', 'sulfur'].includes(mode) || typeof active !== 'boolean' || this.sim.paused ||
            !this.sim.inRange(robot.homeId, position)) return false;
        if (robot.mode !== mode || recall) { robot.target = null; robot.work = 0; robot.forceReturn = true; robot.status = 'return'; }
        robot.mode = mode; robot.active = active; robot.retryAt = 0; this.paths.delete(id);
        if (!active && !robot.forceReturn) robot.status = 'paused';
        return true;
    }
    chargingDemand(homeId) {
        const home = this.sim.byId.get(homeId);
        if (!home) return 0;
        const cells = new Set(this.perimeter(home));
        return this.sim.state.robots.filter(r => r.health !== 0 && r.homeId === homeId && cells.has(this.key(r.x, r.y)))
            .reduce((sum, r) => sum + Math.min(this.config.chargePerStep, this.config.batteryMilli - r.energyMilli), 0);
    }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { EXCAVATOR_CONFIG, EXCAVATOR_STATUSES, ExcavatorFleet };
