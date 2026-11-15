# Destination Mars project conventions

- Layout: JavaScript lives in `src/`, CSS in `styles/`, technical documentation in `docs/`. Keep `index.html` and the browser fallback `favicon.ico` at the root.
- Asset names use lowercase English kebab-case; categories and the old-to-new rename map are documented in `assets/README.md`. Keep only runtime assets in the working tree; pre-1.3 source studies are preserved in earlier Git tags. Do not delete new team artwork without authorization.
- Runtime asset URLs are relative to `index.html`; CSS asset URLs are relative to `styles/game.css`. Preserve texture keys and saved type IDs when renaming files.

- Game titles: English `Destination Mars`, French `Objectif Mars`, Spanish `Objetivo: Marte`. Use the `gameTitle` translation key. Keep existing save keys unchanged for compatibility.

- Communicate with the developer in French; write code and technical documentation in English.
- All player-facing text must use `src/i18n.js`, including errors, dialogs, building descriptions and accessibility labels.
- Maintain English (default), Spanish and French together whenever adding or changing UI text. Every catalog entry contains `[English, French, Spanish]`.
- Use `I18n.t(key, params)` for dynamic strings and `data-i18n` for plain DOM text. Use `I18n.setText` for dynamic DOM text that must refresh on language changes; never translate elements containing interactive children with `textContent`.
- Use `data-i18n-aria` and `data-i18n-title` for accessibility labels and tooltips. Use `I18n.number` for displayed numbers.
- Language changes apply immediately, including while paused. The browser preference is independent of the game save and survives a new game.
- Keep Phaser 4.2.1 and plain JavaScript without adding a build system or framework.
- Keep verification economical: check only behavior directly affected by a change and concrete regressions. Do not rerun broad suites without a reason.

- Keep the tutorial current whenever adding or changing player-facing mechanics: update grouped objectives, help, checklists and all three translations in the same change. Prefer a few coherent chapters over one step per button press. Explain optional mechanics without forcing long waits or every possible construction. Preserve chapter IDs and migrate older tutorial progress rather than restarting an ongoing or completed guide.

- Resources are local: `src/simulation.js` owns player items/suit oxygen and per-building entity reserves; do not reintroduce global colony reserves or a second saved player inventory.
- `src/networks.js` defines capacities and physical cable/pipe topology. Buildings have stable IDs; always rebuild topology with `setWorld` after layout changes, without resetting contents.
- Preserve version-2 saves and the version-1 migration/backup in `src/logistics-save.js` and `src/save-game.js`. Base is the round module, storage the hangar; legacy types are swapped only during migration.

- Excavators use fixed-step logic in `src/excavators.js` and rendering/UI in `src/excavator-view.js`. Batteries and cargo are canonical simulation state; charging must debit the actual storage power grid, and harvesting must never duplicate node yields.

- Resource UI prioritizes gauges before labels and numeric details. Use real capacities or measurable progress; keep numbers secondary and retain accessible labels. Do not invent gauge maxima for unbounded rates.
