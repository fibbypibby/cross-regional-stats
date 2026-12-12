# Cross Regional Stats

Simple RLCH addon that tracks the stats of all teams from regions outside of your own. Also includes a Region Stats Tab with a leaderboard of the top 100 players for each stat. As well as a player search where you can view different stats of players from all regions, your own region included. The addon supports other addons that revolve around player stats, like the First-Touch-Awards, Records Book, etc.
## Player portraits

I also added portraits to 12 upcoming players: euxsy, devour, mech, risk, vorce, velocity, M6R, Teschow, KnS, life, BananaCat, and suco. (The Cross Regional Stats and the Player portraits are both under the same addon, but you can toggle them both on and off separately in the Setup tab of RLCH.)

## Install

Make sure you have the RLCH Addon Manager installed; you need it to use this plugin. Just download the zip files and place the


## Player portraits

Portraits are optional and are not included in this repository. Add images that you have permission to redistribute to `assets/player-portraits`, naming each file after the player's handle (for example, `playername.jpg`). The addon matches filenames case-insensitively and ignores punctuation. Supported formats: JPG, PNG, WebP, AVIF, and GIF.

## Checks

Run the addon checks with Node.js:

```text
node test.js
```

Requires RL Career Hub `0.2.0-beta.38` or a compatible version.
