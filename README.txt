Cross Regional Stats

This addon is isolated from Global Stats Sync. It adds managed-region
calibration, exact available lineups when RLCH exposes them, rating-banded
availability estimates, role-aware stat rates, regional calibration, and
opponent-strength context. These experimental estimates remain clearly marked
as addon estimates in the player profile.

Absence simulation mirrors RLCH's exposed rules: 0.1% daily absence chance,
an added 0.13% chance for under-18 players, event-week handling, and 3–18 day
injury/illness duration ranges. Simulated absences remove affected players
from lineup-based estimates until their return date. Real player.absence fields
are also respected. This is isolated experimental estimation, not a claim of
RLCH's hidden random outcome for each real off-region player.

Adds a Global Stats tab to manager and player careers with top-10 leaderboards
for goals, assists, saves, MVPs, games, and wins. Choose all regions or
one region, and view this season or career stats. Per-game comparison is the
default: goals, assists, saves, and MVPs are divided by games played. Use
Totals to view unadjusted counts. Games played and wins always remain totals.
The leaderboard uses RLCH-style category tabs, compact period and display
switches, and a region selector. The region filter uses a player's current
club; career totals may include stats from earlier clubs.

Player Search adds a name search and player profile panel inside Global Stats.
It reads the current season totals directly from the career save, including
games, wins, losses, goals, assists, saves, shots, and MVPs. Managed-region
players are marked as recorded; off-region totals are clearly marked as addon
estimates.
Profiles use RLCH's bundled player portraits when available and support
user-supplied portraits for players with 90+ potential. The public source
release does not include player photos; add portraits you have rights to use in
assets/player-portraits, named after each player's handle. Supported formats
are JPG, PNG, WebP, AVIF, and GIF. They are provided to RLCH's shared avatar
renderer and exported to BakkesMod's player photo folder before career matches
so the live scoreboard can use them. This integration runs for careers with
Cross Regional Stats enabled and requires the RL Career Hub BakkesMod plugin
for in-game scoreboard portraits. The Setup section includes a separate toggle
for enabling or disabling these portraits.

Leaderboard category tabs now show up to 100 ranked players and scroll within
the panel. Selecting a player from the leaderboard or search results opens the
same player-profile dialog over a blurred, darkened background.

The slanted search control sits directly in the category bar and remains
available in every leaderboard view. It is not a separate tab. The matching
player menu appears only after text is entered, and leaderboard columns use
fixed column widths for consistent alignment.

Player profiles include a current-stat year bar chart. Zero-value years are
excluded, and completed years read the save's archived player season stats
rather than evenly dividing career totals. Bars stay close together at the left
edge, and selecting a stat card updates the graph. Hover growth animations apply
to leaderboard rows, search results, and profile stat controls.

Player season totals are saved by season and reused on later profile views,
including recorded stats for managed-region players. Existing completed-season
player stats are backfilled from RLCH's season history, and each completed-season
rollover adds a new snapshot before the estimated current season is cleared.

Leaderboard category changes, search results, the search-layout resize, and
player-profile dialogs use short smooth entrance animations.

Off-region win/loss estimates are normalized so that games always equal wins
plus losses. Older estimated saves are repaired on sync as well.

Records Book remains available in its own tab and reads the synced player
season stats; its summary panel is not duplicated here.

RL Career Hub's off-region shadow events contain series results but no player
stat lines. The addon counts the actual number of games in each result
(winner's wins plus loser's wins), so sweeps and longer series contribute the
right number of appearances.

Some career addons add regional invitationals only for the region being
managed. To avoid giving that region extra games, this addon mirrors each
completed managed-region invitational for equivalent top teams in every
other region. It reuses the event's completed bracket and reads its fixture
game counts, so the active Bo3/Bo5/Bo7 format is respected. Player stat lines
are estimated from the managed region's per-game rates and player ratings;
one series MVP is modeled per completed series. This updates off-region season
stats and Records Book leaders without changing schedules, scores, or
standings. These lines are estimates, not recovered match records.

For completed international events (Majors, the Last Chance Qualifier, and
Worlds), off-region players are estimated from their teams' actual bracket
appearances and fixture results. The active region's real player stats are
left alone. This includes the actual playoff game counts and series formats.

Only events whose dates fall after the previous season's archived end date are
counted for the current season. This prevents retained schedule entries from
older seasons being counted again. At rollover, off-region estimated season
stats are cleared after the game's season archive is created. If the addon
finds a multi-season save with earlier sync markers, it rebuilds current
off-region season estimates once from current-season events only.

Off-region estimates are calibrated to 93% of their raw schedule totals, with
fractional remainders carried forward so small series are not each rounded
down independently. The managed region is never scaled. The uniform
calibration keeps deeper tournament runs ahead of shorter ones while making
all off-region totals slightly more conservative.

Enable the addon for a manager or player career before starting, or turn it
on in that career's Setup tab. Restart RL Career Hub after installing.
