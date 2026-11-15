# Translation and Chromium visual audit

## Scope and evidence

- All 415 catalog entries checked for three nonempty EN/FR/ES translations,
  duplicate keys and matching parameter names.
- HTML translation bindings and literal JavaScript I18n.t keys checked.
- Chromium exercised title, welcome, tutorial, construction categories, building
  controls, inventory, developer panel and oxygen warning.
- All eight tutorial chapters rendered in each language (24 combinations).
- Five pump states rendered in each language (15 combinations): off, no power,
  working, full reserves and exhausted ice.
- Desktop viewport 1440×1000; narrow viewport 390×844. No horizontal overflow in
  inspected pages, dialogs or equipment panel; vertical scrolling is intentional.
- Final browser runs: no JavaScript errors, missing translation calls, missing
  interpolation parameters or HTTP errors in the exercised flows.
- Some panels and diagnostic states were opened/injected through the scene API;
  this was presentation verification, not an end-to-end survival playthrough.

20 screenshots and machine-readable reports are in `artifacts/ui-audit/`.
Selected evidence:

- [French construction](../artifacts/ui-audit/construction-fr.png)
- [French building reserves](../artifacts/ui-audit/building-fr.png)
- [Spanish narrow-screen construction](../artifacts/ui-audit/mobile-construction-es.png)
- [French network tutorial](../artifacts/ui-audit/tutorial-networks-fr.png)
- [Oxygen warning](../artifacts/ui-audit/oxygen-warning-fr.png)

## Corrections

- Oxygen pipe guidance in the storage chapter now says red in all languages.
- Refill hints list the base, lander and oxygen generator rather than only base.
- The water prerequisite checklist now accepts a working pump, matching its logic.
- Pump remaining-water messages use grammatical unit descriptions in all languages.
- Removed two unused obsolete food/water "simulation coming soon" entries.
- Power HUD now refreshes immediately on language changes, even while paused.
- Darker electricity numbers restore contrast on the light HUD background.
- Construction has a wider desktop dialog and a compact two-column resource HUD;
  secondary resource explanations are hidden only within that construction HUD.

`tests/i18n.test.cjs` preserves the catalog/binding checks. The tutorial and pump
checks passed (6 tests), and the new translation checks passed (2 tests).
This does not certify every possible runtime state, browser or grammatical nuance;
Firefox/Safari, assistive technology and long-duration play were not exercised.
