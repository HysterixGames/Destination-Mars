# Destination Mars

Current version: **2.2** — see [release notes](docs/releases/2.2.md).

Browser game built with Phaser 4.2.1 and plain JavaScript. Titles and UI support
English, French (Objectif Mars) and Spanish (Objetivo: Marte).

The game is published and playable at [https://objetivo-marte.earth](https://objetivo-marte.earth), hosted on Cloudflare Pages with a domain from the GoDaddy Global Offer.

## Run locally

Serve this directory with VS Code Live Server or:

```sh
python3 -m http.server 8765
```

Open http://localhost:8765. No build or package installation is required.
Phaser currently loads from its existing CDN URL.

## Project layout

```text
index.html          Page markup and ordered deferred script loading
favicon.ico         Browser root fallback; keep at this location
src/                Game scenes, systems, simulation, persistence and translations
styles/game.css     Extracted page and UI styles
assets/
  buildings/        Building sprites and the shared building sheet
  characters/       Astronaut animation sheet
  effects/          Thruster flame and hazard animation sheet
  maps/             Runtime map metadata
  terrain/          Terrain tiles and volcano sprite
  ui/               Logo, title backdrop, favicon and construction button
  vehicles/         Directional excavator animation sheet
docs/               Gameplay, simulation and integration documentation
  assets/           Asset dimensions, frame conventions and generation notes
tests/              Node tests for simulation, migration and tutorial
```

Asset and file names use lowercase English `kebab-case`; numbered variants use
two digits. See [the asset catalog](assets/README.md) for the complete rename map.
Unused pre-1.3 source material remains available in earlier Git tags.
See [the v1.3 audit report](docs/qa-v1.3.md) for corrections and verification.

Script asset URLs resolve relative to `index.html`, not `src/`. CSS URLs resolve
relative to `styles/game.css`. Tiled image paths resolve relative to their JSON.
Keep texture keys, building type IDs and localStorage keys stable: they are not
filenames, and changing them can affect saved missions.

## Checks

```sh
node --test tests/*.test.cjs
```

See [simulation](docs/simulation.md), [equipment](docs/equipment.md),
[inventory](docs/inventory.md), [collection](docs/collection.md) and
[tutorial](docs/tutorial.md) for implementation details.

See [excavators](docs/excavators.md) for autonomous collection and charging.

## Developer controls

During a mission (including its death screen), enter Up, Up, Down, Down, Left,
Right, Left, Right, B, A to unlock the developer panel. Reopen it with F2 or the
DEV badge. First unlocking enables immortality; its checkbox can explicitly disable it.
The DEV badge states IMMORTAL or MORTAL to show the actual protection.

The panel pauses gameplay and controls simulation speed/freeze, mission clock,
manual stepping, personal/building/robot resources and condition, hazards,
robot creation/recall, repairs, deposit restoration and screen teleportation.
World edits are saved; unlock, immortality, freeze and speed reset on page reload.
See [developer tools](docs/dev-tools.md) for scope and validation.

## Mobile controls

Touch devices automatically receive directional and action buttons. Pause includes
a persistent manual toggle. Compact interfaces support portrait and landscape;
standard desktop layouts are retained. See [touch controls](docs/touch-controls.md).

## Distribution builds

Run `python3 tools/build.py` to generate separate standalone and CrazyGames ZIPs
under `dist/`. Standalone keeps the Phaser CDN; CrazyGames bundles Phaser locally. See
[platform integration and submission](docs/crazygames.md). CrazyGames Progress Save
must be configured to use SDK Data in the Developer Portal.
