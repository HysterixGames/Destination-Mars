const SimulationIndustry=typeof module!=='undefined'&&module.exports?require('./industry.js'):{Industry,INDUSTRY_CONFIG};
const SimulationHazards = typeof module !== 'undefined' && module.exports ? require('./hazards.js') : { HazardSystem, HAZARD_CONFIG };
const SimulationLogistics = typeof module !== 'undefined' && module.exports ? require('./networks.js') : { LOGISTICS, resourceCapacity, buildNetworks, emptyContainer, materialCount, buildingGroundBounds };
const SimulationRobots = typeof module !== 'undefined' && module.exports ? require('./excavators.js') : { EXCAVATOR_CONFIG, EXCAVATOR_STATUSES, ExcavatorFleet };
// UE / UO are fictional game units, not physical energy or oxygen measurements.
// Resource values and costs use integer milli-units. One step is one active game second.
const SIMULATION_CONFIG = {
    industry: SimulationIndustry.INDUSTRY_CONFIG,
    excavator: SimulationRobots.EXCAVATOR_CONFIG,
    hazards: SimulationHazards.HAZARD_CONFIG,
    stepMs: 1000,
    solSteps: 240,
    startOffsetSteps: 60, // 06:00 on sol 1; daylight spans 06:00–18:00.
    daylightStart: 6,
    daylightEnd: 18,
    initialEnergyMilli: 80000,
    initialOxygenMilli: 120000,
    oxygenUsePerStep: 250,
    solarEnergyPerStep: 3000,
    generatorWaterPerOxygenMilli: 1000, // Fictional UW/UO ratio; not a mass or volume equivalence.
    generatorTransferPerStep: 2000, // 1 milli-UE -> 1 milli-UO.
    initialFood: 24, // Rations; fictional accelerated farming model.
    foodUseSteps: 60,
    starvationGraceSteps: 60,
    waterUsePerStep: 50, // 0.05 fictional water units per active second.
    dehydrationGraceSteps: 120,
    greenhouseEnergyPerStep: 1000,
    greenhouseCycleEnergy: 60000, // 60 fully powered seconds per harvest.
    greenhouseHarvest: 6,
    criticalFraction: 0.2,
    oxygenEmergencySeconds: 20,
    initialRegolith: 40,
    demolitionRange: 3,
    salvageFraction: 2 / 3,
    starterSupplies: { regolith: 100, sulfur: 10, food: 30, energyMilli: 160000, oxygenMilli: 180000, waterMilli: 24000 },
    supplyUpgrade: { regolith: 60, sulfur: 10, food: 12, energyMilli: 80000, oxygenMilli: 120000, waterMilli: 24000 },
    waterPumpPerStep: 1000,
    initialIceMilli: 200000,
    waterRefillPerStep: 2000,
    drinkingWaterBuildings: ['base', 'lander', 'storage'],
    defaultPowerPriority: 'oxygen',
    refillPerStep: 4000,
    habitatEnergyPerStep: 200,
    sulfurIntervalSteps: 30,
    sulfurYield: 5,
    initialSulfurPerVolcano: 5,
    costs: {
        drill:{regolith:25,sulfur:2}, wasteSite:{regolith:2},
        cable: { regolith: 1 }, pipe: { regolith: 1 }, waterPipe: { regolith: 1 },
        waterPump: { regolith: 15 }, waterTank: { regolith: 10 },
        battery: { regolith: 10 }, oxygenTank: { regolith: 10 },
        base: { energyMilli: 0, oxygenMilli: 0, regolith: 15 },
        greenhouse: { energyMilli: 0, oxygenMilli: 0, regolith: 20, sulfur: 5 },
        storage: { energyMilli: 0, oxygenMilli: 0, regolith: 20 },
        solar: { energyMilli: 0, oxygenMilli: 0, regolith: 10 },
        oxygenGenerator: { energyMilli: 0, oxygenMilli: 0, regolith: 15 }
    }
};

class Simulation {
    constructor(saved, buildings = [], config = SIMULATION_CONFIG, connections = []) {
        this.config = config;
        this.paused = false;
        this.refilling = null;
        this.refillingWater = null;
        this.sleepBase = null;
        this.state = saved ? Simulation.validateState(saved, buildings, config) : {
            version: 2, ticks: 0, accumulatorMs: 0, powerPriority: config.defaultPowerPriority,
            waterMilli: SimulationLogistics.LOGISTICS.player.waterMilli, dehydrationSteps: 0, oxygenMilli: SimulationLogistics.LOGISTICS.player.oxygenMilli, foodUseProgress: 0, starvationSteps: 0,
            items: { regolith: config.initialRegolith, food: SimulationLogistics.LOGISTICS.player.food }, entities: {}, robots: [], nextRobotId: 1
        };
        this.setWorld(buildings, connections);
        this.industry = new SimulationIndustry.Industry(this);
        this.hazards = new SimulationHazards.HazardSystem(this);
    }

    static validateState(state, buildings = [], config = SIMULATION_CONFIG, legacyCapacity = false) {
        const int = (v, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= 0 && v <= max;
        const itemsValid = (items, cap) => items && typeof items === 'object' && !Array.isArray(items) &&
            Object.entries(items).every(([key, value]) => /^[a-z][a-z0-9_-]{0,47}$/.test(key) &&
                !['constructor', 'prototype', '__proto__'].includes(key) && int(value)) &&
            int(SimulationLogistics.materialCount(items), cap.materials) && int(items.food ?? 0, cap.food);
        if (!state || state.version !== 2 || !int(state.ticks, Number.MAX_SAFE_INTEGER - config.startOffsetSteps) ||
            !Number.isFinite(state.accumulatorMs) || state.accumulatorMs < 0 || state.accumulatorMs >= config.stepMs ||
            !['oxygen', 'food'].includes(state.powerPriority) || !int(state.oxygenMilli, SimulationLogistics.LOGISTICS.player.oxygenMilli) ||
            !int(state.dehydrationSteps ?? 0, config.dehydrationGraceSteps) || !int(state.waterMilli ?? 0, SimulationLogistics.LOGISTICS.player.waterMilli) || !int(state.foodUseProgress, config.foodUseSteps - 1) || !int(state.starvationSteps, config.starvationGraceSteps) ||
            !itemsValid(state.items, legacyCapacity ? { ...SimulationLogistics.LOGISTICS.player, materials: 80 } : SimulationLogistics.LOGISTICS.player) || !state.entities || Array.isArray(state.entities)) throw new Error('Invalid personal reserves');
        SimulationHazards.HazardSystem.validate(state.hazards);
        const ids = new Set(buildings.map(b => b.id));
        if (Object.keys(state.entities).length !== ids.size || Object.keys(state.entities).some(id => !ids.has(id))) throw new Error('Invalid containers');
        for (const b of buildings) {
            const value = state.entities[b.id], cap = legacyCapacity && b.type === 'base'
                ? { ...SimulationLogistics.resourceCapacity(b), materials: 200, food: 40 } : SimulationLogistics.resourceCapacity(b);
            if (!value || !int(value.dust??0,80)||!int(value.drillProgress??0,(config.industry??SimulationIndustry.INDUSTRY_CONFIG).drillInterval-1)|| !int(value.health ?? 100, 100) || !int(value.waterMilli ?? 0, cap.waterMilli) || !int(value.energyMilli, cap.energyMilli) || !int(value.oxygenMilli, cap.oxygenMilli) ||
                !itemsValid(value.items, cap) || !int(value.growth, b.type === 'greenhouse' ? config.greenhouseCycleEnergy - 1 : 0) ||
                value.productionProgress !== undefined && !int(value.productionProgress, b.type === 'volcano' ? config.sulfurIntervalSteps - 1 : 0)) throw new Error('Invalid building reserves');
        }
        const robots = state.robots ?? [], robotIds = new Set();
        const rc = config.excavator;
        if (!Array.isArray(robots) || robots.length > rc.maxRobots) throw new Error('Invalid excavators');
        for (const r of robots) {
            if (!r || !int(r.health ?? 100, 100) || !/^r[1-9][0-9]*$/.test(r.id) || robotIds.has(r.id) || !buildings.some(b => b.id === r.homeId && b.type === 'storage') ||
                !['regolith', 'sulfur','transport'].includes(r.mode) || typeof r.active !== 'boolean' || typeof r.forceReturn !== 'boolean' ||
                r.facing !== undefined && !['south', 'west', 'east', 'north'].includes(r.facing) ||
                !int(r.x, 1535) || !int(r.y, 1023) || !int(r.energyMilli, rc.batteryMilli) || !int(r.work, rc.harvestSteps - 1) || !int(r.retryAt) ||
                !SimulationRobots.EXCAVATOR_STATUSES.includes(r.status) || !r.cargo || Array.isArray(r.cargo) ||
                Object.entries(r.cargo).some(([key, value]) => !['regolith', 'sulfur','food','waste'].includes(key) || !int(value, rc.cargoCapacity)) ||
                !int(Object.values(r.cargo).reduce((sum, n) => sum + n, 0), rc.cargoCapacity) ||
                r.target !== null && (!r.target || (r.target.kind === 'regolith' ? !int(r.target.index, 11) :
                    r.target.kind !== 'sulfur' || !buildings.some(b => b.type === 'volcano' && b.id === r.target.id)))) throw new Error('Invalid excavator');
            if(r.route&&(!['regolith','sulfur','food','waste'].includes(r.route.resource)||!['source','destination'].every(key=>typeof r.route[key]==='string')))throw new Error('Invalid transport route');
            robotIds.add(r.id);
        }
        const nextRobotId = state.nextRobotId ?? 1;
        if (!int(nextRobotId) || nextRobotId < 1 || robots.some(r => Number(r.id.slice(1)) >= nextRobotId)) throw new Error('Invalid robot ID counter');
        return JSON.parse(JSON.stringify({ ...state, waterMilli: state.waterMilli ?? 0, dehydrationSteps: state.dehydrationSteps ?? 0, entities: Object.fromEntries(Object.entries(state.entities).map(([id, value]) => [id, { ...value, waterMilli: value.waterMilli ?? 0 }])), robots: robots.map(r => ({ ...r, facing: r.facing ?? 'east', ...(r.mode==='sulfur'?{mode:'regolith',target:null,work:0,forceReturn:true}:{}) })), nextRobotId }));
    }

    setWorld(buildings, connections = this.connections ?? []) {
        this.buildings = buildings;
        this.connections = connections;
        this.byId = new Map(buildings.map(b => [b.id, b]));
        for (const b of buildings) this.state.entities[b.id] ??= SimulationLogistics.emptyContainer();
        this.networks = SimulationLogistics.buildNetworks(buildings, connections);
        this.lastPower = {};
        this.lastRates = {};
        this.fleet?.invalidate();
    }
    capacity(building) { return SimulationLogistics.resourceCapacity(building); }
    materialCount(items) { return SimulationLogistics.materialCount(items); }
    attachEnvironment(environment) {
        this.fleet = new SimulationRobots.ExcavatorFleet(this, environment);
        // Old saves may place a powerless robot inside a newly corrected wall.
        for(const robot of this.state.robots)if(!this.fleet.free(robot.x,robot.y)){
            const home=this.byId.get(robot.homeId);
            const cells=home?this.fleet.perimeter(home):[];
            cells.sort((a,b)=>Math.hypot(a%environment.width-robot.x,Math.floor(a/environment.width)-robot.y)-Math.hypot(b%environment.width-robot.x,Math.floor(b/environment.width)-robot.y));
            if(cells.length){robot.x=cells[0]%environment.width;robot.y=Math.floor(cells[0]/environment.width);robot.target=null;robot.work=0;}
        }
    }
    setBuildings(buildings) { this.setWorld(buildings); }
    setPaused(paused) { this.paused = !!paused; }
    setPowerPriority(priority) {
        if (!['oxygen', 'food'].includes(priority)) return false;
        this.state.powerPriority = priority; return true;
    }
    isDead() { return !this.invulnerable && (this.state.oxygenMilli === 0 || this.state.starvationSteps >= this.config.starvationGraceSteps || (this.state.dehydrationSteps ?? 0) >= this.config.dehydrationGraceSteps); }
    clock() {
        const total = this.state.ticks + this.config.startOffsetSteps, phase = total % this.config.solSteps;
        const hour = phase * 24 / this.config.solSteps;
        return { sol: Math.floor(total / this.config.solSteps) + 1, hour: Math.floor(hour),
            minute: Math.floor(phase * 1440 / this.config.solSteps % 60),
            daylight: hour >= this.config.daylightStart && hour < this.config.daylightEnd };
    }
    group(id, kind) { return this.networks[kind].byBuilding.get(id) ?? []; }
    total(ids, resource) { return ids.reduce((sum, id) => sum + (this.state.entities[id][resource] ?? 0), 0); }
    space(ids, resource) { return ids.reduce((sum, id) => sum + SimulationLogistics.resourceCapacity(this.byId.get(id))[resource] - this.state.entities[id][resource], 0); }
    moveReserve(ids, resource, amount, deposit = false) {
        let remaining = amount;
        // Larger tanks precede machine buffers. IDs break equal-capacity ties deterministically.
        const ordered = [...ids].sort((a, b) => SimulationLogistics.resourceCapacity(this.byId.get(b))[resource] - SimulationLogistics.resourceCapacity(this.byId.get(a))[resource] || a.localeCompare(b));
        for (const id of ordered) {
            const stock = this.state.entities[id];
            const part = Math.min(remaining, deposit ? SimulationLogistics.resourceCapacity(this.byId.get(id))[resource] - stock[resource] : stock[resource]);
            stock[resource] += deposit ? part : -part; remaining -= part;
        }
        return amount - remaining;
    }
    inRange(id, position) {
        const b = this.byId.get(id);
        if (!b || !position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return false;
        const box=SimulationLogistics.buildingGroundBounds(b,1,1);
        return Math.hypot(position.x-Math.max(box.x,Math.min(position.x,box.x+box.width)),
            position.y-Math.max(box.y,Math.min(position.y,box.y+box.height)))<=1.5;
    }
    startRefill(id, position) {
        if (this.paused || this.isDead() || !['base', 'lander', 'oxygenGenerator'].includes(this.byId.get(id)?.type) || !this.inRange(id, position)) return false;
        this.refilling = id; return true;
    }
    cancelRefill() { this.refilling = null; this.refillingWater = null; }
    canSupplyDrinkingWater(id) { return this.config.drinkingWaterBuildings.includes(this.byId.get(id)?.type); }
    startWaterRefill(id, position) {
        if (this.paused || this.isDead() || !this.canSupplyDrinkingWater(id) || !this.inRange(id, position)) return false;
        this.refillingWater = id; return true;
    }
    pumpStatus(id){
        const b=this.byId.get(id);if(!b||b.type!=='waterPump')return null;
        const ice=this.pumpIce(b)??this.pumpIce(b,false);
        if(b.enabled===false)return {key:'pump.off',ice};
        if(!ice)return {key:'pump.noIce',ice};
        if(ice.remainingMilli<=0)return {key:'pump.depleted',ice};
        if(this.space(this.group(id,'waterPipe'),'waterMilli')===0)return {key:'pump.full',ice};
        if(this.paused)return {key:'pump.paused',ice};
        if(!this.lastRates?.[id]){
            const grid=this.group(id,'cable');
            const powered=this.total(grid,'energyMilli')>0||this.clock().daylight&&grid.some(id=>{const panel=this.byId.get(id);return panel.type==='solar'&&panel.enabled!==false&&(this.state.entities[id].health??100)>0;});
            return {key:powered?'pump.ready':'pump.noPower',ice};
        }
        return {key:(this.lastRates?.[id]?.water??0)>0?'pump.working':'pump.noPower',ice};
    }
    pumpIce(building, availableOnly = true) {
        return this.fleet?.env.iceNodes?.find(node => ((building.column===node.column-1||building.column===node.column+(node.size??1))&&building.row>=node.row&&building.row<node.row+(node.size??1)||(building.row===node.row-1||building.row===node.row+(node.size??1))&&building.column>=node.column&&building.column<node.column+(node.size??1)) && (!availableOnly || node.remainingMilli > 0));
    }
    transferItems(sourceId, destinationId, resource, amount, position) {
        if (this.paused || this.isDead() || sourceId === destinationId ||
            ![sourceId, destinationId].includes('player') || !Number.isSafeInteger(amount) || amount <= 0 ||
            !/^[a-z][a-z0-9_-]{0,47}$/.test(resource) || ['constructor', 'prototype', '__proto__'].includes(resource)) return { amount: 0, reason: 'transferRejected' };
        const buildingId = sourceId === 'player' ? destinationId : sourceId;
        if (destinationId !== 'player' && this.byId.get(destinationId)?.type === 'volcano') return { amount: 0, reason: 'transferRejected' };
        if (!this.inRange(buildingId, position)) return { amount: 0, reason: 'transferRange' };
        const source = sourceId === 'player' ? this.state.items : this.state.entities[sourceId].items;
        const destination = destinationId === 'player' ? this.state.items : this.state.entities[destinationId].items;
        const cap = destinationId === 'player' ? SimulationLogistics.LOGISTICS.player : SimulationLogistics.resourceCapacity(this.byId.get(destinationId));
        const free = resource === 'food' ? cap.food - (destination.food ?? 0) : cap.materials - SimulationLogistics.materialCount(destination);
        const moved = Math.min(amount, source[resource] ?? 0, free);
        if (!moved) return { amount: 0, reason: 'transferRejected' };
        source[resource] -= moved; if (!source[resource]) delete source[resource];
        destination[resource] = (destination[resource] ?? 0) + moved;
        if ((this.state.items.food ?? 0) > 0) this.state.starvationSteps = 0;
        return { amount: moved, reason: '' };
    }

    step() {
        const c = this.config, s = this.state;
        this.hazards.step();
        for (const b of this.buildings) if (b.type === 'volcano') {
            const stock = s.entities[b.id];
            stock.productionProgress = ((stock.productionProgress ?? 0) + 1) % c.sulfurIntervalSteps;
            if (!stock.productionProgress) stock.items.sulfur = Math.min(SimulationLogistics.resourceCapacity(b).materials, (stock.items.sulfur ?? 0) + c.sulfurYield);
        }
        this.lastRates = {};
        const enabled = b => b.enabled !== false;
        const budgets = new Map();
        for (const ids of this.networks.cable.groups) {
            const solar = this.clock().daylight ? ids.filter(id => this.byId.get(id).type === 'solar' && enabled(this.byId.get(id))).reduce((sum,id)=>sum+this.industry.solarOutput(s.entities[id]),0) : 0;
            budgets.set(ids, { solar, available: solar + this.total(ids, 'energyMilli'), used: 0, demand: 0 });
        }
        const spend = (id, wanted, partial = true) => {
            const budget = budgets.get(this.group(id, 'cable'));
            if (!budget) return 0;
            budget.demand += wanted;
            if (!partial && budget.available < wanted) return 0;
            const amount = Math.min(wanted, budget.available);
            budget.available -= amount; budget.used += amount; return amount;
        };
        this.industry.step(spend);
        let cabin = false;
        const wasSleeping = !!this.sleepBase;
        if (this.sleepBase) {
            const gas = this.group(this.sleepBase, 'pipe');
            if (this.total(gas, 'oxygenMilli') >= c.oxygenUsePerStep && spend(this.sleepBase, c.habitatEnergyPerStep, false) === c.habitatEnergyPerStep) {
                this.moveReserve(gas, 'oxygenMilli', c.oxygenUsePerStep); cabin = true;
            } else { this.sleepBase = null; this.sleepInterrupted = true; }
        }
        if (!cabin && !wasSleeping) s.oxygenMilli = Math.max(0, s.oxygenMilli - c.oxygenUsePerStep);
        const order = s.powerPriority === 'oxygen' ? ['waterPump', 'oxygenGenerator', 'greenhouse'] : ['waterPump', 'greenhouse', 'oxygenGenerator'];
        for (const type of order) for (const b of [...this.buildings].sort((a, b) => a.id.localeCompare(b.id))) {
            if (b.type !== type || !enabled(b)||(s.entities[b.id].health??100)===0) continue;
            const stock = s.entities[b.id];
            if (type === 'oxygenGenerator') {
                const gas = this.group(b.id, 'pipe');
                const desired = Math.min(c.generatorTransferPerStep, this.space(gas, 'oxygenMilli'));
                const water=this.group(b.id,'waterPipe');
                const requested=Math.min(desired,Math.floor(this.total(water,'waterMilli')*1000/c.generatorWaterPerOxygenMilli));
                const power = spend(b.id, requested);
                const waterUsed=Math.ceil(power*c.generatorWaterPerOxygenMilli/1000);
                this.moveReserve(water,'waterMilli',waterUsed);
                this.moveReserve(gas, 'oxygenMilli', power, true);
                this.lastRates[b.id] = { power, oxygen: power, waterUsed, limited: power < desired };
            } else if (type === 'waterPump') {
                const ice = this.pumpIce(b), water = this.group(b.id, 'waterPipe');
                const requested = ice ? Math.min(c.waterPumpPerStep, ice.remainingMilli, this.space(water, 'waterMilli')) : 0;
                const power = spend(b.id, requested);
                if (ice) ice.remainingMilli -= power;
                this.moveReserve(water, 'waterMilli', power, true);
                this.lastRates[b.id] = { power, water: power, limited: power < requested };
            } else {
                const free = SimulationLogistics.resourceCapacity(b).food - (stock.items.food ?? 0);
                // Wait for room for the whole harvest; never discard crops.
                const canGrow=(stock.growth>0||(stock.items.sulfur??0)>=(c.industry??SimulationIndustry.INDUSTRY_CONFIG).sulfurPerCrop)&&this.materialCount(stock.items)+(c.industry??SimulationIndustry.INDUSTRY_CONFIG).wastePerCrop<=this.capacity(b).materials;
                const requested = canGrow&&free >= c.greenhouseHarvest ? Math.min(c.greenhouseEnergyPerStep, Math.ceil((c.greenhouseCycleEnergy - stock.growth)*100/(stock.health??100))) : 0;
                const power = spend(b.id, requested);
                if(power&&stock.growth===0)stock.items.sulfur-=(c.industry??SimulationIndustry.INDUSTRY_CONFIG).sulfurPerCrop;
                stock.growth += Math.floor(power*(stock.health??100)/100);
                if (stock.growth >= c.greenhouseCycleEnergy) { stock.items.food = (stock.items.food ?? 0) + c.greenhouseHarvest; stock.growth = 0; stock.items.waste=(stock.items.waste??0)+(c.industry??SimulationIndustry.INDUSTRY_CONFIG).wastePerCrop; }
                this.lastRates[b.id] = { power, limited: power < requested };
            }
        }
        this.fleet?.regenerateDeposits();
        this.fleet?.step(spend);
        for (const [ids, budget] of budgets) {
            const power = { production: Math.min(budget.solar, budget.used + this.space(ids, 'energyMilli')) / 1000,
                consumption: budget.used / 1000, demand: budget.demand / 1000, daylight: this.clock().daylight };
            for (const id of ids) this.lastPower[id] = power;
            if (budget.used > budget.solar) this.moveReserve(ids, 'energyMilli', budget.used - budget.solar);
            else this.moveReserve(ids, 'energyMilli', budget.solar - budget.used, true);
        }
        if (this.refilling) {
            const amount = Math.min(c.refillPerStep, SimulationLogistics.LOGISTICS.player.oxygenMilli - s.oxygenMilli);
            const moved = this.moveReserve(this.group(this.refilling, 'pipe'), 'oxygenMilli', amount);
            s.oxygenMilli += moved;
            if (!moved || s.oxygenMilli === SimulationLogistics.LOGISTICS.player.oxygenMilli) this.refilling = null;
        }
        if (this.refillingWater) {
            const needed = Math.min(c.waterRefillPerStep, SimulationLogistics.LOGISTICS.player.waterMilli - s.waterMilli);
            const moved = this.moveReserve(this.group(this.refillingWater, 'waterPipe'), 'waterMilli', needed);
            s.waterMilli += moved;
            if (!moved || s.waterMilli === SimulationLogistics.LOGISTICS.player.waterMilli) this.refillingWater = null;
        }
        s.waterMilli=Math.max(0,s.waterMilli-c.waterUsePerStep);
        s.dehydrationSteps=s.waterMilli>0?0:Math.min(c.dehydrationGraceSteps,(s.dehydrationSteps??0)+1);
        s.foodUseProgress = (s.foodUseProgress + 1) % c.foodUseSteps;
        if (!s.foodUseProgress && s.items.food) { s.items.food--; if (!s.items.food) delete s.items.food; }
        s.starvationSteps = s.items.food ? 0 : Math.min(c.starvationGraceSteps, s.starvationSteps + 1);
    }
    advance(elapsedMs) {
        if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new Error('Invalid elapsed time');
        if (this.paused) return false;
        this.state.accumulatorMs += elapsedMs;
        let changed = false;
        while (this.state.accumulatorMs + 1e-7 >= this.config.stepMs) {
            this.step(); this.state.ticks++;
            this.state.accumulatorMs = Math.max(0, this.state.accumulatorMs - this.config.stepMs); changed = true;
            if (this.isDead() || this.sleepInterrupted) { this.state.accumulatorMs = 0; if (this.isDead()) this.paused = true; break; }
        }
        return changed;
    }
    skipNight(baseId, position) {
        if (this.paused || this.clock().daylight || this.isDead() || this.byId.get(baseId)?.type !== 'base' || !this.inRange(baseId, position)) return null;
        const forecast=this.hazards.forecast();
        const panels=new Map(this.buildings.filter(b=>b.type==='solar').map(b=>[b.id,this.state.entities[b.id].health??100]));
        const robots=new Map(this.state.robots.map(r=>[r.id,r.health??100]));
        const eventBefore=this.state.hazards.sequence;
        const start = this.state.ticks, phase = (start + this.config.startOffsetSteps) % this.config.solSteps;
        const steps = (this.config.daylightStart * this.config.solSteps / 24 - phase + this.config.solSteps) % this.config.solSteps;
        this.cancelRefill(); this.sleepBase = baseId; this.sleepInterrupted = false;
        this.advance(steps * this.config.stepMs - this.state.accumulatorMs);
        const interrupted = this.sleepInterrupted;
        this.sleepBase = null; this.sleepInterrupted = false;
        const panelDamage=[...panels].filter(([id,h])=>(this.state.entities[id]?.health??100)<h).length;
        const robotDamage=this.state.robots.filter(r=>(r.health??100)<(robots.get(r.id)??100)&&r.health!==0).length;
        const destroyed=this.state.robots.filter(r=>r.health===0&&(robots.get(r.id)??0)>0).length;
        const incomplete=interrupted||this.state.ticks-start<steps;
        const occurred=this.state.hazards.sequence>eventBefore||!!(this.state.hazards.event?.started)||panelDamage+robotDamage+destroyed>0;
        return { elapsedSteps: this.state.ticks - start, survived: !this.isDead(), interrupted,
            morning:{panelDamage,robotDamage,destroyed,missed:!forecast.risk&&occurred,falseAlarm:forecast.risk&&!occurred&&!incomplete,incomplete,occurred} };
    }
    canAfford(type, inventory = this.state.items) { const cost = this.config.costs[type]; return !!cost && ['regolith', 'sulfur'].every(key => (inventory[key] ?? 0) >= (cost[key] ?? 0)); }
    demolitionQuote(kind, column, row, position) {
        const result = { reason: '', refund: {}, target: null };
        if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y) || Math.hypot(column + 0.5 - position.x, row + 0.5 - position.y) > this.config.demolitionRange) return { ...result, reason: 'outOfRange' };
        if (['cable','pipe','waterPipe'].includes(kind)) {
            result.target = this.connections.find(c=>c.type===kind&&c.column===column&&c.row===row);
        } else if (kind === 'robot') {
            result.target = this.state.robots.find(r=>r.x===column&&r.y===row);
        } else if (kind === 'building') {
            result.target = this.buildings.find(b=>{const size=this.capacity(b);return column>=b.column&&column<b.column+size.width&&row>=b.row&&row<b.row+size.height;});
        }
        const target=result.target;
        if (!target) return { ...result, reason: 'demo.empty' };
        if (kind==='building'&&!this.config.costs[target.type]) return { ...result, reason:'demo.protected' };
        if (kind==='building'&&this.state.robots.some(r=>r.homeId===target.id)) return {...result,reason:'demo.robotsFirst'};
        const items=kind==='robot'?target.cargo:kind==='building'?this.state.entities[target.id].items:{};
        if(Object.values(items).some(n=>n>0))return {...result,reason:'demo.emptyFirst'};
        const cost=kind==='robot'?{regolith:this.config.excavator.cost}:kind==='building'?this.config.costs[target.type]:{};
        for(const resource of ['regolith','sulfur'])if(cost[resource])result.refund[resource]=Math.floor(cost[resource]*this.config.salvageFraction);
        if(this.materialCount(this.state.items)+this.materialCount(result.refund)>SimulationLogistics.LOGISTICS.player.materials)return {...result,reason:'demo.bagFull'};
        return result;
    }
    demolish(kind,column,row,position) {
        if(this.paused||this.isDead())return false;
        const quote=this.demolitionQuote(kind,column,row,position);
        if(quote.reason)return false;
        const target=quote.target;
        if(kind==='robot')this.state.robots.splice(this.state.robots.indexOf(target),1);
        else if(kind==='building') {
            this.buildings.splice(this.buildings.indexOf(target),1);
            delete this.state.entities[target.id];
            this.cancelRefill();
        } else this.connections.splice(this.connections.indexOf(target),1);
        for(const [resource,n]of Object.entries(quote.refund))this.state.items[resource]=(this.state.items[resource]??0)+n;
        this.setWorld(this.buildings,this.connections);
        return quote;
    }

    payConstruction(type, inventory = this.state.items) {
        if (!this.canAfford(type, inventory)) return false;
        for (const key of ['regolith', 'sulfur']) if (this.config.costs[type][key]) {
            inventory[key] -= this.config.costs[type][key]; if (!inventory[key]) delete inventory[key];
        }
        return true;
    }
    getPlayerSnapshot() {
        const cap = SimulationLogistics.LOGISTICS.player;
        return { water: this.state.waterMilli / 1000, waterCapacity: cap.waterMilli / 1000, waterCritical: this.state.waterMilli <= cap.waterMilli * this.config.criticalFraction, dehydrationRemaining: this.config.dehydrationGraceSteps-(this.state.dehydrationSteps??0), refillingWater: !!this.refillingWater, oxygen: this.state.oxygenMilli / 1000, oxygenCapacity: cap.oxygenMilli / 1000, oxygenCritical: this.state.oxygenMilli <= cap.oxygenMilli * this.config.criticalFraction,
            oxygenEmergency: this.state.oxygenMilli <= this.config.oxygenUsePerStep * this.config.oxygenEmergencySeconds,
            autonomy: Math.floor(this.state.oxygenMilli / this.config.oxygenUsePerStep),
            food: this.state.items.food ?? 0, foodCapacity: cap.food, foodCritical: (this.state.items.food ?? 0) <= cap.food * this.config.criticalFraction,
            materials: SimulationLogistics.materialCount(this.state.items), materialCapacity: cap.materials,
            items: { ...this.state.items }, starvationRemaining: this.config.starvationGraceSteps - this.state.starvationSteps,
            clock: this.clock(), paused: this.paused, powerPriority: this.state.powerPriority, refilling: !!this.refilling };
    }
    getSnapshot() { return this.getPlayerSnapshot(); }
    getNetworkPower(id) {
        const ids = this.group(id, 'cable');
        if (!ids.length) return null;
        let power = this.lastPower?.[id];
        if (!power || power.daylight !== this.clock().daylight) {
            const c = this.config, rooms = new Map(), waterRooms = new Map();
            let solar = 0, demand = 0;
            for (const machineId of ids) {
                const b = this.byId.get(machineId), stock = this.state.entities[machineId];
                if (b.enabled === false) continue;
                if (b.type === 'waterPump') {
                    const ice = this.pumpIce(b);
                    if (ice) demand += Math.min(c.waterPumpPerStep, ice.remainingMilli, this.space(this.group(b.id, 'waterPipe'), 'waterMilli'));
                }
                if (b.type === 'solar' && this.clock().daylight) solar += this.industry.solarOutput(stock);
                if (b.type === 'storage') demand += this.fleet?.chargingDemand(b.id) ?? 0;
                if (b.type === 'greenhouse' && (stock.health??100)>0 && (stock.growth>0||(stock.items.sulfur??0)>0)&&this.materialCount(stock.items)+this.industry.config.wastePerCrop<=this.capacity(b).materials&&SimulationLogistics.resourceCapacity(b).food - (stock.items.food ?? 0) >= c.greenhouseHarvest)
                    demand += Math.min(c.greenhouseEnergyPerStep, c.greenhouseCycleEnergy - stock.growth);
                if (b.type === 'oxygenGenerator') {
                    const gas = this.group(machineId, 'pipe');
                    const room = rooms.get(gas) ?? this.space(gas, 'oxygenMilli');
                    const water=this.group(machineId,'waterPipe'),available=waterRooms.get(water)??this.total(water,'waterMilli');
                    const request = Math.min(c.generatorTransferPerStep, room,Math.floor(available*1000/c.generatorWaterPerOxygenMilli));
                    waterRooms.set(water,available-Math.ceil(request*c.generatorWaterPerOxygenMilli/1000));
                    demand += request; rooms.set(gas, room - request);
                }
            }
            const consumption = Math.min(demand, solar + this.total(ids, 'energyMilli'));
            power = { production: Math.min(solar, consumption + this.space(ids, 'energyMilli')) / 1000,
                consumption: consumption / 1000, demand: demand / 1000 };
        }
        const net = power.production - power.consumption;
        const stored = this.total(ids, 'energyMilli') / 1000;
        const capacity = ids.reduce((sum,id)=>sum+this.capacity(this.byId.get(id)).energyMilli,0)/1000;
        return { ...power, net, stored, capacity, unmet: Math.max(0, power.demand - power.consumption),
            status: power.demand > power.consumption ? 'powerShortage' : net > 0 ? 'powerSurplus' : net < 0 ? 'powerOnBattery' : 'powerBalanced' };
    }
    getBuildingSnapshot(id) {
        const b = this.byId.get(id); if (!b) return null;
        const energy = this.group(id, 'cable'), gas = this.group(id, 'pipe'), water = this.group(id, 'waterPipe');
        return { id, ...JSON.parse(JSON.stringify(this.state.entities[id])), capacities: { ...SimulationLogistics.resourceCapacity(b) },
            power: this.getNetworkPower(id),
            networkWater: this.total(water, 'waterMilli') / 1000,
            networkWaterCapacity: water.reduce((sum, id) => sum + this.capacity(this.byId.get(id)).waterMilli / 1000, 0),
            networkEnergy: this.total(energy, 'energyMilli') / 1000,
            networkEnergyCapacity: energy.reduce((sum, id) => sum + SimulationLogistics.resourceCapacity(this.byId.get(id)).energyMilli / 1000, 0),
            networkOxygen: this.total(gas, 'oxygenMilli') / 1000,
            networkOxygenCapacity: gas.reduce((sum, id) => sum + SimulationLogistics.resourceCapacity(this.byId.get(id)).oxygenMilli / 1000, 0),
            powered: this.total(energy, 'energyMilli') > 0 || this.clock().daylight && energy.some(id => this.byId.get(id).type === 'solar' && this.byId.get(id).enabled !== false && (this.state.entities[id].health??100)>0),
            progress: this.state.entities[id].growth / this.config.greenhouseCycleEnergy,
            rates: { ...(this.lastRates?.[id] ?? { power: 0, oxygen: 0, limited: false }) } };
    }
    serialize() { return JSON.parse(JSON.stringify(this.state)); }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { Simulation, SIMULATION_CONFIG };

