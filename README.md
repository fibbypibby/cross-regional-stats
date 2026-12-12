# Cross Regional Stats

Experimental RL Career Hub addon adding cross-region stat estimates, leaderboards, and player search.

## Install

1. Download this repository as a ZIP and extract it. Move the extracted files, including the `assets` folder, into `addons/rlch-experimental-global-stats`. The `addon.json`, `main.js`, and `ui.js` files should be directly inside that folder.
2. Restart RLC Hub Addon Manager.
3. Enable **Cross Regional Stats** for a manager or player career. Existing careers can enable it from the Setup tab.

For in-match portraits, install and enable the RL Career Hub BakkesMod plugin. The Setup section has a separate toggle for the supplied player images.

## Player portraits

Portraits are optional and are not included in this repository. Add images that you have permission to redistribute to `assets/player-portraits`, naming each file after the player's handle (for example, `playername.jpg`). The addon matches filenames case-insensitively and ignores punctuation. Supported formats: JPG, PNG, WebP, AVIF, and GIF.

## Checks

Run the addon checks with Node.js:

```text
node test.js
```

Requires RL Career Hub `0.2.0-beta.38` or a compatible version.
