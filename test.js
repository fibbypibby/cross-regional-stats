"use strict";

const assert = require("assert");
const fs = require("fs");

const saveData = {};
const liveState = {};
let snapshotHandler;
let nativeExportOptions;
let nativeExportHook;
let originalPhotoExportCalls = 0;
const actions = {};
const engine = {
  advance: function (state) { return { state: state }; },
  startNextSeason: function (state) { return { state: state }; },
  autoLineup: function (_state, team) { return (team.lineup || team.playerIds || []).slice(0, 3); },
  teamStrength: function (_state, team) { return team.strength || 70; }
};
const hub = {
  dir: __dirname,
  engine: engine,
  electron: { nativeImage: {} },
  data: function () { return saveData; },
  state: function () { return liveState; },
  onSnapshot: function (callback) { snapshotHandler = callback; },
  get: function (_where, name) {
    if (name === "bmDataFile") return function () { return "C:\\\\test\\\\photos"; };
    if (name === "botPhotos") return {
      exportPhotos: function (options) {
        nativeExportOptions = options;
        return Promise.resolve({ written: 15, unreadable: 0 });
      },
      cutPhoto: function () { return Buffer.from("portrait"); }
    };
    return undefined;
  },
  replace: function (_where, _name, factory) {
    nativeExportHook = factory(function () { originalPhotoExportCalls++; });
  },
  action: function (name, callback) { actions[name] = callback; },
  log: function () {}
};

require("./main.js")(hub);
const test = require("./main.js").__test;
assert(test, "experimental addon must expose test hooks");
assert.strictEqual(typeof nativeExportHook, "function",
  "addon must hook RLCH's native match-photo export");
nativeExportHook();
assert.strictEqual(originalPhotoExportCalls, 1, "native portrait hook must preserve RLCH's original export");
if (test.playerPortraitNames.length) {
  assert.deepStrictEqual(Object.keys(nativeExportOptions.photos), test.playerPortraitNames,
    "native match export must include every supplied player portrait");
  if (nativeExportOptions.photos.m6r) {
    assert.strictEqual(nativeExportOptions.photos.m6r.file, "m6r.jpg");
  }
  assert.strictEqual(nativeExportOptions.destDir, "C:\\\\test\\\\photos");
} else {
  assert.strictEqual(nativeExportOptions, undefined,
    "native match export must skip photo work when no optional portraits are installed");
}
const mismatch = { games: 99, wins: 59, losses: 30 };
test.normalizeRecord(mismatch);
assert.strictEqual(mismatch.games, 99);
assert.strictEqual(mismatch.wins + mismatch.losses, mismatch.games);

assert.strictEqual(test.seriesResult({ winsW: 3, winsL: 2 }, {}).winsW, 3);
assert.strictEqual(test.seriesResult({ winsW: 3, winsL: 2 }, {}).winsL, 2);
assert.strictEqual(test.seriesResult({ winsW: 4, winsL: 0 }, {}).winsW, 4);

assert.strictEqual(test.addDays("2027-01-31", 1), "2027-02-01");
assert.strictEqual(test.cmpDay("2027-02-01", "2027-01-31"), 1);
assert.strictEqual(test.ratingBand(86), "85plus");
assert.strictEqual(test.ratingBand(72), "65to74");
assert.strictEqual(test.roleBand({ season: { goals: 20, assists: 10, saves: 2 } }), "striker");

const archiveData = {};
const archiveState = {
  season: 3,
  players: [
    { id: 42, teamId: 10, season: { games: 20, goals: 30 } },
    { id: 43, teamId: 11, season: { games: 50, goals: 60 } }
  ]
};
test.snapshotCrossRegionalSeason(
  archiveState,
  { 10: { id: 10, region: "na" }, 11: { id: 11, region: "eu" } },
  { 42: archiveState.players[0], 43: archiveState.players[1] },
  archiveData
);
assert.strictEqual(archiveData.crossRegionalSeasonStats["3"]["42"].games, 20);
assert.strictEqual(archiveData.crossRegionalSeasonStats["3"]["42"].goals, 30);
assert.strictEqual(archiveData.crossRegionalSeasonStats["3"]["43"].games, 50);
assert.strictEqual(archiveData.crossRegionalSeasonStats["3"]["43"].goals, 60);
assert.strictEqual(
  archiveData.crossRegionalSeasonStatsRetention,
  "permanent",
  "cross-region season stats must persist across rollovers"
);

const savedHistoryData = {
  crossRegionalSeasonStats: { "1": { "42": { games: 8, goals: 99 } } }
};
test.archiveSavedSeasonHistory({
  season: 3,
  seasonHistory: [{
    season: 1,
    players: [
      { id: 42, season: { games: 8, goals: 10 } },
      { id: 44, season: { games: 12, goals: 15 } }
    ]
  }]
}, savedHistoryData);
assert.strictEqual(savedHistoryData.crossRegionalSeasonStats["1"]["42"].goals, 99,
  "history backfill must not replace an existing addon estimate");
assert.strictEqual(savedHistoryData.crossRegionalSeasonStats["1"]["44"].goals, 15,
  "history backfill must preserve managed-region player season stats");

saveData.crossRegionalSeasonStats = {};
const snapshot = { career: {} };
snapshotHandler(snapshot, {
  season: 3,
  seasonHistory: [{ season: 2, players: [{ id: 45, season: { games: 5, goals: 7 } }] }]
});
assert.strictEqual(snapshot.crossRegionalSeasonStats["2"]["45"].goals, 7,
  "snapshot must expose backfilled season stats to the profile chart");
assert.strictEqual(snapshot.crossRegionalPlayerImagesEnabled, true,
  "new saves must keep player images enabled by default");
test.playerPortraitNames.forEach(function (name) {
  assert(/^data:image\/(?:avif|gif|jpeg|png|webp);base64,/.test(snapshot.crossRegionalPlayerPortraits[name]),
    "snapshot must expose the supplied " + name + " portrait as an image data URL");
});

const absenceState = { season: 1, currentDate: "2027-01-10" };
saveData.experimentalAbsences = {
  42: { since: "2027-01-01", until: "2027-01-20", days: 19 }
};
assert.strictEqual(test.playerAbsent({ id: 42 }, absenceState), true);
assert.strictEqual(test.playerAbsent({ id: 43, absence: { until: "2027-01-20" } }, absenceState), true);
assert.strictEqual(test.playerAbsent({ id: 43 }, absenceState), false);

const rngA = test.rngFor("deterministic:series:1");
const rngB = test.rngFor("deterministic:series:1");
assert.strictEqual(rngA(), rngB(), "same seed must be deterministic");

const ui = fs.readFileSync("./ui.js", "utf8");
assert(!ui.includes("Math.floor(past / pastSeasons)"), "profile chart must not evenly divide career totals");
assert(ui.includes("archived.season || archived.stats || archived"), "profile chart must read archived player season stats");
assert(ui.includes("crossRegionalSeasonStats"), "profile chart must prefer addon season snapshots");
assert(!ui.includes(".slice(-8)"), "profile chart must retain all seasons");
assert(ui.includes("S.crossRegionalSeasonStats"), "profile chart must read root snapshot archive after rollover");
assert(ui.includes("Array.isArray(record.players)"), "profile chart must read RLCH archived player season records");
assert(ui.includes('html(text("AGE"))'), "player profile must show age");
assert(ui.includes("crestHtml(team)"), "player profile must show the current club crest");
assert(ui.includes("rgs-player-meta"), "player profile header must use the expanded metadata layout");
assert(ui.includes("grid-template-areas:'head head head' 'identity achievements rating'"),
  "player profile, achievements, and rating must align across a shared heading row");
assert(ui.includes("entry.years.join("), "achievement years must be displayed separately from award names");
assert(ui.includes("grid-template-columns:repeat(auto-fit,minmax(128px,1fr))"),
  "achievement cards must use a consistent responsive grid");
assert(!ui.includes("entries.slice(0, 8)"), "profile must not truncate achievement history");
assert(ui.includes("max-height:170px;overflow-y:auto"),
  "achievement list must scroll within a compact fixed-height panel");
assert(ui.includes('tabindex="0"'), "achievement list must be keyboard-scrollable");
assert(ui.includes("grid-template-rows:minmax(0,1fr) auto;height:100%") &&
  ui.includes("rgs-player-meta{grid-column:1/-1;grid-row:2;justify-content:flex-start"),
  "player age and club must sit at the bottom of the profile section");
assert(ui.includes("grid-template-columns:112px minmax(0,1fr)") &&
  ui.includes("font-size:clamp(38px,4.4vw,50px)"),
  "desktop profile portrait and name must scale up to fill the available space");
assert(ui.includes("function bundledHighPotentialPortrait(player)") &&
  ui.includes("potential < 90") &&
  ui.includes('src="players/'), "high-potential players must use matching bundled player photos");
assert(ui.includes("function customHighPotentialPortrait(player)") &&
  ui.includes("S.crossRegionalPlayerPortraits"),
  "user-provided high-potential portraits must be rendered from the addon snapshot");
assert(ui.includes("function installGlobalPlayerPortraits()") &&
  ui.includes("faceHtml = wrappedFaceHtml") &&
  ui.includes("chat-face") && ui.includes("has-photo"),
  "all RLCH screens using faceHtml must render supplied player portraits");
assert(ui.includes("toggle-cross-regional-player-images") &&
  ui.includes("crossRegionalPlayerImagesEnabled") &&
  ui.includes("Disable RLCH Player Images") && ui.includes("Enable RLCH Player Images"),
  "Setup must expose a toggle for the supplied RLCH player portraits");
[
  "M7md.jpg", "Kevinacho.jpg", "Rw9.jpg", "zach.jpg", "Atow.jpg", "zen.jpg",
  "Tawk.jpg", "reveal.jpg", "dralii.jpg", "Sphinx.jpg", "Nico.jpg", "Joyo.avif",
  "Daniel.jpg", "stizzy.jpg", "diaz.jpg", "Vatira.jpg", "mtzr.jpg", "change.png"
].forEach(function (filename) {
  assert(ui.includes('"' + filename + '"'), "bundled player portrait must exist in the known portrait map: " + filename);
});
assert(ui.includes("toggle-experimental-global-stats"), "Setup toggle must exist");
assert(ui.includes("experimental-global-stats"), "Experimental tab key must exist");
assert(ui.includes("globalExperimentalStatsEnabled"), "Experimental snapshot setting must exist");
assert(ui.includes("rgs-table-no-games"), "Games tab must use no-games column alignment");
assert(ui.includes("Cross Regional Stats"), "Public addon name must be present");

const main = fs.readFileSync("./main.js", "utf8");
assert(main.includes("hub.data(state).enabled === false"), "Engine must allow Global Stats to be on by default");
assert(main.includes("archiveSavedSeasonHistory(state, data)"), "Snapshot must backfill saved managed-region history");

const manifest = JSON.parse(fs.readFileSync("./addon.json", "utf8"));
assert.strictEqual(manifest.id, "rlch-experimental-global-stats");
assert.strictEqual(manifest.default, false);
assert.strictEqual(manifest.name, "Cross Regional Stats");
assert.strictEqual(manifest.author, "Fibby");

async function testPlayerImageToggle() {
  const imageToggleState = {};
  const disabled = await actions["set-player-images-enabled"]({ enabled: false }, imageToggleState);
  assert.strictEqual(disabled.enabled, false);
  assert.strictEqual(saveData.playerImagesEnabled, false);
  const disabledSnapshot = {};
  snapshotHandler(disabledSnapshot, imageToggleState);
  assert.strictEqual(disabledSnapshot.crossRegionalPlayerImagesEnabled, false);
  const enabled = await actions["set-player-images-enabled"]({ enabled: true }, imageToggleState);
  assert.strictEqual(enabled.enabled, true);
  assert.strictEqual(saveData.playerImagesEnabled, true);
  const enabledSnapshot = {};
  snapshotHandler(enabledSnapshot, imageToggleState);
  assert.strictEqual(enabledSnapshot.crossRegionalPlayerImagesEnabled, true);
}

testPlayerImageToggle().then(function () {
  console.log("Cross Regional Stats release checks passed.");
}).catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
