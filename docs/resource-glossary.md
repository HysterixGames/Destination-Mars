# Resource glossary

`src/resource-help.js` provides a single delegated tooltip for labels created by
ResourceUI, HUD cards and inventory items. Hover delay is 650 ms; keyboard focus
shows help immediately; long press supports touch without accidentally selecting
a construction item. Tooltip content is rendered as text through the translation
catalog; only fixed official NASA or U.S. Department of Energy source URLs become links. Modal help lives inside its
own dialog to remain above the browser top layer. Help does not pause simulation.

Entries cover regolith, sulfur, oxygen, water, electricity, batteries, food, waste
and carried materials. Each separates game abstractions from actual concepts.
Regolith respawn, instantaneous usable water, one sulfur per crop, oxygen-based
solar cleaning and numeric contamination thresholds are explicitly game rules.
No NASA datasets or calibrated physiological units are claimed.

Sources checked 2026-11-20:
- Regolith definition: https://www.nasa.gov/missions/mars-2020-perseverance/perseverance-rover/nasas-perseverance-rover-gets-the-dirt-on-mars/
- Controlled crop conditions: https://www.nasa.gov/exploration-research-and-technology/growing-plants-in-space/
- Oxygen and recycling: https://www.nasa.gov/reference/environmental-control-and-life-support-systems-eclss/
- Ice on Mars: https://science.nasa.gov/mars/facts/
- Real dust mitigation: https://www.jpl.nasa.gov/news/nasas-insight-mars-lander-gets-a-power-boost/

Definitions give extra scientific context for unfamiliar resources, especially
regolith and sulfur (including the distinction between elemental sulfur and
sulfates). Familiar resources use brief, practical descriptions followed by one
short real-world comparison. EN/FR/ES remain aligned; game quantities are not
presented as calibrated physiological or engineering data. Active sulfur-producing
volcanoes and numeric contamination remain explicitly fictional game mechanics.

Additional sources checked 2026-11-20:
- Elemental sulfur versus sulfates, Curiosity observation in 2024: https://science.nasa.gov/resource/curiosity-views-sulfur-crystals-within-a-crushed-rock/
- Battery storage and electrochemistry (U.S. Department of Energy): https://www.energy.gov/cmei/systems/solar-integration-solar-energy-and-storage-basics
- Photovoltaics: https://www.energy.gov/cmei/systems/how-does-solar-energy-work
- Human nutrition: https://www.nasa.gov/directorates/esdmd/hhp/human-adaptation-to-spaceflight-the-role-of-food-and-nutrition/

A single ⓘ Definitions button sits beside the mission clock in the HUD on both
desktop and mobile. It follows the HUD into modal menus. The persistent glossary
has a resource selector and close button; Escape and outside taps dismiss it.
Desktop hover/focus and touch long press remain available, without per-item info
buttons or DOM mutation scanning. The first training chapter highlights this
button until opened; opening definitions is optional, not a completion gate.
