# CrazyGames and standalone distributions

Generate both bundles with `python3 tools/build.py`. No JS build system is added.
For offline packaging, pass `--phaser /path/to/phaser-4.2.1.js`. Output:

- `dist/standalone/` and `dist/destination-mars-standalone.zip`
- `dist/crazygames/` and `dist/destination-mars-crazygames.zip`

Both ZIPs have index.html at their root and all runtime assets. Standalone keeps
Phaser 4.2.1 on the existing CDN; CrazyGames includes a local copy. Serve the standalone directory on the independent site. Upload the
CrazyGames ZIP through the Developer Portal; these files are not automatically
published by generating them. SDK code is included only in the CrazyGames HTML.
The standalone bundle explicitly ignores any SDK and uses local progress storage.

## Accounts and persistence

This game has no internal user accounts, usernames, avatars or backend. It follows
CrazyGames' games-without-accounts scenario. No JWT verification, signup/login UI,
authentication prompts or logout actions are needed or implemented.

The CrazyGames bundle awaits SDK v3 initialization and its preloaded data before
starting Phaser or reading a save. The existing save key and migrations/backups
use SDK Data exclusively, for both guests and authenticated players. No standalone
save is imported, merged or used as a fallback. SDK errors stop startup with a
translated retry action or report failed saves through the existing UI. Unchanged
writes are deduplicated. SDK acceptance means data is queued by the SDK; it is not
a server-acknowledged durability guarantee. Existing migration backups may hit the
SDK's total 1 MB quota, in which case the original remains protected and saving is
blocked as before. Language and touch preferences remain device-local.

SDK Data handles guest storage, synchronization and platform-triggered reload on
login. Each boot reads the current SDK data, preventing a stale in-memory mission
from a different account being used. The game never derives an identity from a
username or a locally cached profile. Independent-site and CrazyGames saves remain
separate by design. A reload retrieves the relevant provider's own save.

Loading and active gameplay events are emitted; dialogs, pause, hidden tabs, death
and landing stop active-gameplay reporting. SDK muteAudio is applied to Phaser.
This integration does not add advertisements, purchases or multiplayer.

## Submission and verification

In the CrazyGames submission select **Yes, using the Data Module from the
CrazyGames SDK** for Progress Save; otherwise SDK Data is disabled. Upload the
CrazyGames ZIP and verify it in their Preview tool with guest, existing account,
guest login, account changes, device sync, failed storage and saved-mission reload.
Actual cloud synchronization needs platform QA; unit/browser mocks do not prove it.
This account integration alone does not certify every publishing requirement.

Official references, checked 2026-11-15:
- https://docs.crazygames.com/requirements/account-integration/
- https://docs.crazygames.com/sdk/intro/
- https://docs.crazygames.com/sdk/data/
- https://docs.crazygames.com/sdk/user/#auth-listener
- https://docs.crazygames.com/sdk/game/
