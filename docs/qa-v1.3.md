# Version 1.3 code audit and verification

Date: 2026-11-15. Scope: all 26 JavaScript modules, script loading/markup,
CSS, runtime assets, save compatibility, translations, tutorial and documentation.
The review followed actual state changes and interactions between systems; it was
not limited to executing the existing tests. Phaser 4.2.1, plain scripts, saved
building IDs, version-2 format and the existing localStorage keys are retained.

## Corrected defects

| Area | Finding and correction |
| --- | --- |
| Save validity | Regolith regrowth could occupy an old depleted 3×3 record, then validation rejected the legitimate save. Only active deposits now reserve footprint cells; contradictory remaining/depleted fields are still rejected. |
| Persistence | A failed migration backup marked valid data corrupt. It now loads with a translated read-only warning, protecting the original until storage is fixed and the page reloaded. Validation/storage failures return false instead of throwing out of `saveGame`. |
| Placement | Generation, legacy size upgrades, migration supplies and respawn checked inconsistent point-sized areas. Shared checks cover whole active deposits, connections and building ground solids; construction also checks ground intersections. |
| Robot paths | Creating/replacing deposit collision bodies did not invalidate the cached obstacle grid. Both creation and destruction now clear cached paths/obstacles. |
| Regrowth clock | Removed a duplicate renderer-side respawn implementation. The fixed-step simulation is the only owner, including sleep. |
| Sleep report | An early wake could incorrectly declare a false alarm before the predicted event. Incomplete nights now have an explicit EN/FR/ES report; damage/missed events remain reported. |
| Electricity | Destroyed solar panels were reported as power sources. Their health is now checked, and topology changes clear stale machine-rate caches. |
| Migration clock | V1 hazard timing was initialized before restoring elapsed time. It now schedules after the restored clock and respects the early-sol protection window. |
| Scene lifecycle | Restart initialization clears stale system references. A failed load cannot resume an incomplete scene through Escape, and updates require an initialized player/simulation. |
| Developer UI | The DEV badge inherited disabled pointer events from the HUD. It is now clickable. Feedback distinguishes unsaved changes. Deposit restoration skips inactive records whose space has since been occupied. |
| Tutorial/collection | Large-deposit target outlines cover the full size. Sulfur collection stops the walking animation. Harvest rewards clamp free bag space at zero. Updated the grouped guide's forecast explanation in all three languages. |

## Cleanup

Removed 12 archived source files, 23 old QA outputs and the unused connector atlas.
Removed its preload, unused generated water-port textures, unreachable placeholder
branches, the obsolete touching-building cable action and its UI/listeners/string,
and an unused simulation field. Adjacent compatible buildings already connect
automatically, so no wiring functionality was removed.

The deleted artwork and historical QA remain in tags up to v1.2.1. New QA images
and machine-readable reports are attached separately to the v1.3 GitHub release;
they are excluded from the playable project archive. Generated QA output is ignored.
Updated the asset catalog, README and technical docs, removing obsolete claims
about global resources, water placeholders, pipe colors, pump ordering and wiring.
No current runtime image was removed. Static asset references resolve successfully.

## Verification results

- Baseline: 57 existing tests passed before changes.
- Final: **66 tests passed, zero failures**, including nine focused regressions.
- All JavaScript files passed `node --check`; `git diff --check` passed.
- EN/FR/ES catalog checks cover entry completeness, duplicate keys, interpolation
  parameters and static bindings. Runtime instrumentation found no missing keys
  or interpolation parameters in exercised interfaces.
- Chromium desktop: title, landing skip, tutorial welcome and all eight chapters
  in all three languages, construction categories, inventory, equipment and DEV UI.
- Pump diagnostics: off, unpowered, working, full and exhausted in all three languages.
- Chromium behavior checks: keyboard Konami unlock, actual DEV-badge click,
  immortality with empty oxygen, pause without simulation changes, screen transition,
  repeated resizing with valid saves, three forced hazard effects, reload/Continue,
  early-wake fade/report and invalid-save recovery after a previous live scene.
- Narrow-screen construction was separately opened and checked in EN/FR/ES at
  390×844. Desktop used 1440×1000; resize checks also used 1280×720. No horizontal
  overflow in the final inspected dialogs. Screenshots were visually inspected.
- Final browser runs recorded **zero JavaScript errors and zero HTTP errors**.

Some diagnostic states were set through the scene API to reach them quickly;
keyboard/modal interaction was exercised directly for the affected UI flows.
The early exploratory mobile captures did not open construction because scene
resume was queued; the final `narrow.json` and captures supersede those entries.
This is targeted release verification, not a complete survival playthrough.
Firefox/Safari, screen readers, offline CDN availability and long-duration
balancing were not newly verified. No claim of zero remaining bugs is made.
