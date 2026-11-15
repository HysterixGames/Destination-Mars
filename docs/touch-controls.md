# Touch controls

`src/touch-controls.js` adds an optional pointer-based overlay without a framework.
It detects touch capability using `maxTouchPoints` and `any-pointer: coarse`, rather
than guessing a device from its user agent. Hybrid devices can therefore enable it
too. The Pause checkbox overrides automatic detection; the independent
`mars-outpost.touch-controls` preference survives reload and new missions.

Four held arrows feed the same normalized movement as the keyboard, supporting
simultaneous directions and the held Run button. Arrows repeat grid moves during
construction/demolition. Interact, Repair, Bag and Pause/Back reuse existing command
handlers. Construction, transfers, equipment, tutorial and other dialogs retain
their existing touchable buttons. There is no second gameplay implementation.

Pointer capture, cancellation, lost capture, blur, visibility changes, pause and
scene shutdown release held directions. Shutdown removes listeners and the repeat
timer. Controls hide during landing, sleep, death and outside the gameplay scene;
modal dialogs use their own controls. UI text/help are maintained in EN/FR/ES.

Chromium touch emulation at 390×844 verified automatic activation, held movement,
release without stuck keys, bag/pause, manual checkbox and construction arrows.
Translation/tutorial checks passed. Physical iOS/Android hardware is not verified.

## Mobile interface density

`mobile-ui` scopes compact styles to touch-capable devices or the explicit touch
preference, at widths up to 1024px or heights up to 600px. Desktop layouts outside
that mode retain their previous selectors and dimensions. Disabling the touch
buttons on a touch device does not disable responsive sizing. Resize/orientation
changes update this class on title screens as well as during gameplay.

Mobile HUD keeps four icon/gauge/value cards, hiding secondary explanations and
priority text available in equipment controls. Landscape uses four columns.
Menus, inventory, construction, equipment, tutorial and alerts use compact spacing;
long panels scroll. Touch targets remain at least 44px on the main controls.
Normal reserve updates and HUD ResizeObserver still drive camera space: no world,
saved coordinates, camera scaling algorithm or collision geometry was changed.

Chromium checks: 390×844 portrait (145px HUD), 844×390 landscape (75px HUD),
French/Spanish construction, equipment and pause, without horizontal overflow or
JavaScript errors. A 1440×1000 non-touch desktop retained the standard layout.
