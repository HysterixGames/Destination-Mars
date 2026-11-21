# Maintenance, sulfur drilling and transport

`src/industry.js` is Phaser-independent fixed-step logic. All balance is exposed
as `SIMULATION_CONFIG.industry` / `INDUSTRY_CONFIG`; stocks remain canonical local
simulation entities. These are accelerated fictional game values, not NASA data.

## Maintenance

Solar panels collect one dust point every 30 active seconds, capped at 80; output
is multiplied by (100-dust)/100 as well as existing damage health. Dust does not
reduce health. Connect a panel to red oxygen pipes and manually clean it through
E controls: each operation removes all dust and debits exactly 5 UO from that
physical network. No automatic cleaning or personal suit debit is introduced.

Greenhouses lose two health every 120 active seconds. Reduced health slows crops;
zero health stops them. Other equipment has no temporal structural wear. Existing
hazard damage remains, and eruptions additionally damage nearby drills and storage.
Repairs restore health using ceil(missing health/10) carried regolith; rover wrecks
retain their existing surcharge. E controls or R nearby support repairs.

Each greenhouse crop requires one sulfur, consumed when actual powered growth
starts, and produces six portions plus two waste. Its material buffer holds 40
items, shared between sulfur and waste; insufficient space pauses growth without
discarding goods. Existing partial crops finish; future crops require sulfur.

## Sulfur supply

Harvesters now gather regolith only. Legacy sulfur-program rovers migrate to
regolith and recall, retaining battery and cargo. Manual volcanic sulfur collection
remains available.

Construct a 2×2-tile sulfur drill at a volcano foot. Its shared ground profile
keeps roof space traversable and blocks the lower platform. Supply electricity and a local storage
building on the same electrical network (within three tiles). The drill consumes
1 UE per working second; ten powered seconds transfer up to two existing volcanic
sulfur into available local storage. Empty sources, full storage, disabled equipment
or zero health stop work. It never creates extra sulfur or sends it across a remote
power grid. Volcanic source replenishment retains its existing balance.

## Transport and disposal

Manufacture a rover at powered Storage, then choose its Transport program. Set a
source building, destination and resource (regolith, sulfur, food or waste). Apply
while in reach of its home station and with empty cargo. Transport rovers use the
same real batteries, navigation, charging, hazard damage and repair as harvesters;
a blue tint identifies the transport program. Route state, battery and cargo save.

They charge at home, collect, deliver and return. Planning checks clear paths and
battery range for collection, delivery and return before picking up cargo. Loading
and unloading debit the actual containers and respect capacities. A full receiver
retains cargo aboard the rover. Recall returns remaining cargo to home storage;
stop pauses a trip. A destroyed/missing destination does not delete cargo. Configure
a different route after unloading. Damaged storage cannot recharge robots.

Place a disposal zone using construction, at least six tiles from bases/lander.
Use a waste route from a greenhouse to that player-selected zone. Every 30 seconds,
nearby waste adds up to ten contamination points to ice/regolith within roughly
four tiles. At 100, the deposit becomes permanently unusable, including across
saves and regrowth. Moving waste prevents further exposure but does not undo damage.
Water-pump controls expose the adjacent ice contamination gauge.

## Verification

`node --test tests/industry.test.cjs tests/food.test.cjs tests/excavators.test.cjs`

Covers explicit oxygen cleaning, sulfur-dependent crops, waste, worn-crop completion,
exclusive greenhouse wear, pause/save/restore, real drilling stocks/power, transport
conservation, irreversible contamination and eruption damage/repair. Existing
simulation, save, hazard, tutorial and translation checks remain applicable.

## Direct drill pickup

A drill now has its own 20-material buffer. Choose it as the source of a sulfur
Transport route. While such a route is assigned, new sulfur stays in this buffer
for pickup; otherwise the existing nearby-storage output continues. Extraction
still requires power and nearby connected healthy storage. Only actual extracted
sulfur is debited from the volcano; transport loading debits the buffer, preserving
quantities across pause and reload. Existing storage-based transport routes work.
