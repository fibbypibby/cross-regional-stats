"use strict";

const fs = require("fs");
const path = require("path");

const PORTRAIT_MIME_TYPES = {
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp"
};

module.exports = function (hub) {
  const playerPortraits = {};
  const playerPortraitFiles = {};
  const portraitDirectory = path.join(hub.dir, "assets", "player-portraits");
  try {
    for (const filename of fs.readdirSync(portraitDirectory).sort()) {
      const extension = path.extname(filename).toLowerCase();
      const mimeType = PORTRAIT_MIME_TYPES[extension];
      if (!mimeType) continue;
      const name = path.basename(filename, path.extname(filename))
        .toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!name) continue;
      if (playerPortraitFiles[name]) {
        hub.log("duplicate cross regional player portrait name ignored: " + filename);
        continue;
      }
      try {
        const portrait = fs.readFileSync(path.join(portraitDirectory, filename));
        playerPortraits[name] = "data:" + mimeType + ";base64," + portrait.toString("base64");
        playerPortraitFiles[name] = filename;
      } catch (error) {
        hub.log("cross regional player portrait " + filename + " failed: " + error.message);
      }
    }
  } catch (error) {
    hub.log("cross regional player portrait directory unavailable: " + error.message);
  }

  const nativePortraitExports = new Map();
  function nativePortraitContext() {
    const fileOf = hub.get("main", "bmDataFile");
    const photoTools = hub.get("main", "botPhotos");
    const electron = hub.electron || require("electron");
    if (typeof fileOf !== "function" || !photoTools ||
        typeof photoTools.exportPhotos !== "function" ||
        typeof photoTools.cutPhoto !== "function" || !electron.nativeImage) {
      throw new Error("RLCH photo helpers were not found");
    }
    const destination = fileOf("photos");
    if (!destination) throw new Error("BakkesMod photos path is empty");
    return {
      photoTools: photoTools,
      nativeImage: electron.nativeImage,
      destination: destination,
      source: portraitDirectory
    };
  }

  function portraitPhotos() {
    const photos = {};
    for (const name of Object.keys(playerPortraitFiles)) {
      photos[name] = { file: playerPortraitFiles[name], x: 50, y: 50 };
    }
    return photos;
  }

  function exportNativePlayerPortraits() {
    let context;
    try {
      context = nativePortraitContext();
    } catch (error) {
      hub.log("native player portrait export unavailable: " + error.message);
      return Promise.resolve();
    }
    if (!Object.keys(playerPortraitFiles).length) return Promise.resolve();
    if (nativePortraitExports.has(context.destination)) {
      return nativePortraitExports.get(context.destination);
    }

    try {
      const task = context.photoTools.exportPhotos({
        nativeImage: context.nativeImage,
        photos: portraitPhotos(),
        srcDir: context.source,
        destDir: context.destination,
        defaultFaces: {}
      });
      const pending = Promise.resolve(task).then(function (result) {
        if (result && result.unreadable) {
          hub.log("native player portrait export had " + result.unreadable + " unreadable image(s)");
        }
      }).catch(function (error) {
        nativePortraitExports.delete(context.destination);
        hub.log("native player portrait export failed: " + error.message);
      });
      nativePortraitExports.set(context.destination, pending);
      return pending;
    } catch (error) {
      hub.log("native player portrait export failed: " + error.message);
      return Promise.resolve();
    }
  }

  function removeNativePlayerPortraits() {
    let context;
    try {
      context = nativePortraitContext();
    } catch (error) {
      return Promise.reject(error);
    }

    const cleanup = function () {
      for (const name of Object.keys(playerPortraitFiles)) {
        const source = path.join(context.source, playerPortraitFiles[name]);
        const target = path.join(context.destination, name + ".png");
        if (!fs.existsSync(target)) continue;
        const expected = context.photoTools.cutPhoto(context.nativeImage, source, 50, 50);
        if (expected && fs.readFileSync(target).equals(expected)) fs.unlinkSync(target);
      }
      nativePortraitExports.delete(context.destination);
    };
    const pending = nativePortraitExports.get(context.destination);
    return pending ? pending.then(cleanup) : Promise.resolve().then(cleanup);
  }

  function playerImagesEnabled(state) {
    const activeState = state || (typeof hub.state === "function" ? hub.state() : null);
    return !!activeState && hub.data(activeState).playerImagesEnabled !== false;
  }

  try {
    hub.replace("main", "exportBotPhotos", function (exportBotPhotos) {
      return function () {
        const result = exportBotPhotos.apply(this, arguments);
        const state = typeof hub.state === "function" ? hub.state() : null;
        if (state && playerImagesEnabled(state)) exportNativePlayerPortraits();
        else if (state) removeNativePlayerPortraits().catch(function (error) {
          hub.log("native player portrait cleanup failed: " + error.message);
        });
        return result;
      };
    });
  } catch (error) {
    hub.log("native match portrait hook failed: " + error.message);
  }

  hub.onSnapshot(function (snapshot, state) {
    if (!state) return;
    const data = hub.data(state);
    archiveSavedSeasonHistory(state, data);
    snapshot.globalExperimentalStatsEnabled = data.enabled !== false;
    snapshot.crossRegionalSeasonStats = data.crossRegionalSeasonStats || {};
    snapshot.crossRegionalPlayerPortraits = playerPortraits;
    snapshot.crossRegionalPlayerImagesEnabled = data.playerImagesEnabled !== false;
    if (snapshot.career) snapshot.career.crossRegionalSeasonStats = snapshot.crossRegionalSeasonStats;
  });

  hub.action("set-enabled", function (payload, state) {
    if (!state) return { ok: false, error: "No career loaded." };
    hub.data(state).enabled = !!(payload && payload.enabled);
    return { ok: true, enabled: hub.data(state).enabled };
  });

  hub.action("set-player-images-enabled", async function (payload, state) {
    if (!state) return { ok: false, error: "No career loaded." };
    const enabled = !!(payload && payload.enabled);
    hub.data(state).playerImagesEnabled = enabled;
    if (enabled) exportNativePlayerPortraits();
    else {
      try {
        await removeNativePlayerPortraits();
      } catch (error) {
        hub.log("native player portrait cleanup failed: " + error.message);
        return {
          ok: true,
          enabled: false,
          warning: "RLCH images were disabled, but some existing match portraits could not be removed."
        };
      }
    }
    return { ok: true, enabled: enabled };
  });

  const STAT_KEYS = ["games", "goals", "assists", "saves", "shots", "mvps", "wins", "losses"];
  const RATE_KEYS = ["goals", "assists", "saves", "shots"];
  const FALLBACK_RATES = { goals: 1, assists: 0.6, saves: 1.2, shots: 3 };
  const OFF_REGION_STAT_SCALE = 0.93;
  const engine = hub.engine;
  const advance = engine.advance;

  function number(value) {
    const result = Number(value);
    return Number.isFinite(result) ? result : 0;
  }

  function normalizeRecord(stats) {
    const games = number(stats.games);
    if (games <= 0) return;
    const wins = number(stats.wins);
    const losses = number(stats.losses);
    const total = wins + losses;
    if (total === games) return;

    let normalizedWins;
    if (total <= 0) normalizedWins = games;
    else normalizedWins = Math.round(wins * games / total);
    stats.wins = Math.max(0, normalizedWins);
    stats.losses = Math.max(0, games - normalizedWins);
  }

  function archiveSavedSeasonHistory(state, data) {
    if (!data.crossRegionalSeasonStats ||
        typeof data.crossRegionalSeasonStats !== "object" ||
        Array.isArray(data.crossRegionalSeasonStats)) {
      data.crossRegionalSeasonStats = {};
    }
    data.crossRegionalSeasonStatsRetention = "permanent";
    const currentSeason = Number(state.season);
    for (const record of state.seasonHistory || []) {
      const season = Number(record && record.season);
      if (!Number.isFinite(season) || season < 1 || season >= currentSeason ||
          !Array.isArray(record.players)) continue;
      const archivedPlayers = data.crossRegionalSeasonStats[String(season)] ||
        (data.crossRegionalSeasonStats[String(season)] = {});
      for (const player of record.players) {
        if (!player || player.id == null || !player.season ||
            typeof player.season !== "object") continue;
        const id = String(player.id);
        if (archivedPlayers[id]) continue;
        const stats = {};
        for (const stat of STAT_KEYS) stats[stat] = number(player.season[stat]);
        normalizeRecord(stats);
        archivedPlayers[id] = stats;
      }
    }
  }

  function isoDay(value) {
    const text = String(value || "").slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!match) return null;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function addDays(value, days) {
    const date = isoDay(value);
    if (!date) return "";
    date.setUTCDate(date.getUTCDate() + Number(days));
    return date.toISOString().slice(0, 10);
  }

  function cmpDay(a, b) {
    const left = isoDay(a), right = isoDay(b);
    if (!left || !right) return 0;
    return left < right ? -1 : left > right ? 1 : 0;
  }

  const EXPERIMENTAL_ABSENCES = [
    { reason: "RSI flare-up", cat: "injury", lo: 7, hi: 18 },
    { reason: "wrist tendonitis", cat: "injury", lo: 7, hi: 15 },
    { reason: "back strain", cat: "injury", lo: 6, hi: 12 },
    { reason: "neck strain", cat: "illness", lo: 5, hi: 10 },
    { reason: "recurring migraines", cat: "illness", lo: 4, hi: 10 },
    { reason: "a chest infection", cat: "illness", lo: 5, hi: 12 },
    { reason: "minor surgery", cat: "injury", lo: 10, hi: 18 },
    { reason: "food poisoning", cat: "illness", lo: 3, hi: 8 },
    { reason: "travel delay", cat: "travel", lo: 3, hi: 7 }
  ];

  function isEventWeek(state) {
    return (state.events || []).some(function (event) {
      if (!event || !event.startDate || !event.endDate) return false;
      const startMinusWeek = addDays(event.startDate, -7);
      return cmpDay(state.currentDate, startMinusWeek) >= 0 &&
        cmpDay(state.currentDate, event.endDate) <= 0;
    });
  }

  function processExperimentalAbsences(state, activeRegion, teams, players) {
    const data = hub.data(state);
    if (!data.experimentalAbsences || typeof data.experimentalAbsences !== "object") {
      data.experimentalAbsences = {};
    }
    const absences = data.experimentalAbsences;
    const today = String(state.currentDate || "").slice(0, 10);
    for (const id of Object.keys(absences)) {
      if (cmpDay(today, absences[id].until) > 0) delete absences[id];
    }

    const eventWeek = isEventWeek(state);
    const baseChance = 0.001;
    for (const player of Object.values(players)) {
      if (player.isUser || player.retired) continue;
      const team = teams[String(player.teamId)];
      if (!team) continue;
      if (absences[String(player.id)]) continue;
      const seed = [state.season, today, "absence", player.id].join(":");
      const rng = rngFor(seed);
      const under18 = number(player.age) > 0 && number(player.age) < 18;
      let chance = baseChance + (under18 ? 0.0013 : 0);
      if (eventWeek) chance *= 0.5;
      if (rng() > chance) continue;

      const choiceIndex = Math.floor(rng() * EXPERIMENTAL_ABSENCES.length);
      const choice = EXPERIMENTAL_ABSENCES[Math.min(choiceIndex, EXPERIMENTAL_ABSENCES.length - 1)];
      const duration = choice.lo + Math.floor(rng() * (choice.hi - choice.lo + 1));
      absences[String(player.id)] = {
        reason: choice.reason,
        cat: choice.cat,
        since: today,
        until: addDays(today, duration),
        days: duration
      };
    }
  }

  function playerAbsent(player, state) {
    if (player.absence) {
      const until = player.absence.until || "";
      if (cmpDay(String(state.currentDate || "").slice(0, 10), until) <= 0) return true;
    }
    if (!state || !state.season) return false;
    const data = hub.data(state);
    const absence = data.experimentalAbsences && data.experimentalAbsences[String(player.id)];
    if (!absence) return false;
    const today = String(state.currentDate || "").slice(0, 10);
    return cmpDay(today, absence.until) <= 0;
  }

  function ratingBand(rating) {
    const value = number(rating);
    if (value >= 85) return "85plus";
    if (value >= 75) return "75to84";
    if (value >= 65) return "65to74";
    return "under65";
  }

  function roleBand(player) {
    const season = player.season || {};
    const goals = number(season.goals);
    const assists = number(season.assists);
    const saves = number(season.saves);
    if (saves >= assists && saves >= goals) return "defender";
    if (goals >= assists) return "striker";
    return "playmaker";
  }

  function average(values) {
    if (!values.length) return 0;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  function learnManagedRegionCalibration(state, activeRegion, teams, players) {
    const data = Object.create(null);
    const buckets = Object.create(null);
    for (const player of Object.values(players)) {
      const team = teams[String(player.teamId)];
      if (!team || team.region !== activeRegion) continue;
      const season = player.season || {};
      const games = number(season.games);
      if (games <= 0) continue;
      const rating = number(player.rating) || 60;
      const key = ratingBand(rating) + ":" + roleBand(player);
      if (!buckets[key]) buckets[key] = { games: [], rates: {}, count: 0 };
      let teamGames = 0;
      for (const id of (team.lineup || team.playerIds || [])) {
        const rosterPlayer = players[String(id)];
        teamGames = Math.max(teamGames, number(rosterPlayer && rosterPlayer.season && rosterPlayer.season.games));
      }
      const appearance = teamGames > 0 ? Math.max(0, Math.min(1, games / teamGames)) : 1;
      buckets[key].games.push(appearance);
      buckets[key].count++;
      for (const stat of RATE_KEYS) {
        if (!buckets[key].rates[stat]) buckets[key].rates[stat] = [];
        buckets[key].rates[stat].push(number(season[stat]) / games);
      }
    }

    for (const key of Object.keys(buckets)) {
      const bucket = buckets[key];
      data[key] = {
        availability: Math.max(0.55, Math.min(1, average(bucket.games))),
        rates: {}
      };
      for (const stat of RATE_KEYS) {
        data[key].rates[stat] = average(bucket.rates[stat]);
      }
    }
    data.region = activeRegion;
    data.season = number(state.season);
    data.minimumSamples = Object.keys(buckets).reduce((sum, key) => sum + buckets[key].count, 0);
    return data;
  }

  function rngFor(seed) {
    let value = 2166136261;
    for (const ch of String(seed)) value = Math.imul(value ^ ch.charCodeAt(0), 16777619);
    return function () {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function addStat(deltas, matchLines, player, key, amount) {
    const id = String(player.id);
    let entry = deltas[id];
    if (!entry) entry = deltas[id] = { player, stats: {} };
    entry.stats[key] = (entry.stats[key] || 0) + amount;

    let line = matchLines[id];
    if (!line) line = matchLines[id] = { player, stats: {} };
    line.stats[key] = (line.stats[key] || 0) + amount;
  }

  function applyShadowDeltas(deltas, data, seasonNumber) {
    if (!data.shadowStatScaleRemainders || typeof data.shadowStatScaleRemainders !== "object" ||
        Array.isArray(data.shadowStatScaleRemainders)) data.shadowStatScaleRemainders = {};
    for (const id of Object.keys(deltas)) {
      const entry = deltas[id];
      const stats = entry.player.season || (entry.player.season = {});
      const carryKey = [seasonNumber, id].join(":");
      const carry = data.shadowStatScaleRemainders[carryKey] ||
        (data.shadowStatScaleRemainders[carryKey] = {});
      for (const stat of STAT_KEYS) {
        const amount = number(entry.stats[stat]);
        if (amount <= 0) continue;
        const scaled = amount * OFF_REGION_STAT_SCALE + number(carry[stat]);
        const applied = Math.round(scaled);
        carry[stat] = scaled - applied;
        if (applied) stats[stat] = number(stats[stat]) + applied;
      }
      normalizeRecord(stats);
    }
  }

  function resetOffRegionSeasonStats(state, activeRegion, teams, players, data) {
    for (const player of Object.values(players)) {
      const team = teams[String(player.teamId)];
      if (!team || team.region === activeRegion || !player.season) continue;
      for (const stat of STAT_KEYS) player.season[stat] = 0;
    }
    data.shadowStatScaleRemainders = {};
  }

  function snapshotCrossRegionalSeason(state, teams, players, data) {
    if (!data.crossRegionalSeasonStats ||
        typeof data.crossRegionalSeasonStats !== "object" ||
        Array.isArray(data.crossRegionalSeasonStats)) {
      data.crossRegionalSeasonStats = {};
    }
    data.crossRegionalSeasonStatsRetention = "permanent";
    const season = Number(state.season);
    if (!Number.isFinite(season) || season < 1) return;
    const snapshot = {};
    for (const player of Object.values(players)) {
      const team = teams[String(player.teamId)];
      if (!team) continue;
      const seasonStats = {};
      for (const stat of STAT_KEYS) {
        seasonStats[stat] = number(player.season && player.season[stat]);
      }
      normalizeRecord(seasonStats);
      snapshot[String(player.id)] = seasonStats;
    }
    data.crossRegionalSeasonStats[String(season)] = snapshot;
  }

  function markerSeason(key) {
    const parts = String(key).split(":");
    const index = parts[0] === "v2" ? 1
      : parts[0] === "v3" ? 2
        : parts[0] === "v4" ? (parts[1] === "international" ? 2 : 1)
          : 0;
    const season = Number(parts[index]);
    return Number.isFinite(season) ? season : null;
  }

  function clearSeasonMarkers(data, seasonNumber) {
    for (const key of Object.keys(data.processedShadowEvents || {})) {
      if (markerSeason(key) === Number(seasonNumber)) delete data.processedShadowEvents[key];
    }
  }

  function prepareShadowSeason(state, activeRegion, teams, players, data) {
    const currentSeason = Number(state.season);
    if (Number(data.shadowSeasonStatsSeason) === currentSeason) return;

    const hasPreviousSeason = (state.seasonHistory || []).some((history) =>
      history && Number(history.season) < currentSeason);
    const hasPreviousMarkers = Object.keys(data.processedShadowEvents || {}).some((key) => {
      const season = markerSeason(key);
      return season != null && season < currentSeason;
    });

    if (hasPreviousSeason && hasPreviousMarkers) {
      resetOffRegionSeasonStats(state, activeRegion, teams, players, data);
      clearSeasonMarkers(data, currentSeason);
      hub.log("rebuilt off-region stats for season " + currentSeason);
    }
    data.shadowSeasonStatsSeason = currentSeason;
  }

  function belongsToCurrentSeason(state, event) {
    const currentSeason = Number(state.season);
    if (event.season != null && Number.isFinite(Number(event.season))) {
      return Number(event.season) === currentSeason;
    }
    const previousSeasons = (state.seasonHistory || [])
      .filter((history) => history && Number(history.season) < currentSeason && history.endDate)
      .sort((a, b) => Number(b.season) - Number(a.season));
    const previousEnd = previousSeasons[0] && previousSeasons[0].endDate;
    return !event.startDate || !previousEnd || event.startDate > previousEnd;
  }

  function calibrateExistingShadowStats(state, activeRegion, teams, data) {
    if (data.shadowStatScaleVersion >= 1) return;
    if (!data.shadowStatScaleRemainders || typeof data.shadowStatScaleRemainders !== "object" ||
        Array.isArray(data.shadowStatScaleRemainders)) data.shadowStatScaleRemainders = {};
    for (const player of state.players || []) {
      const team = teams[String(player.teamId)];
      if (!team || team.region === activeRegion || !player.season) continue;
      const carryKey = [state.season, player.id].join(":");
      const carry = data.shadowStatScaleRemainders[carryKey] ||
        (data.shadowStatScaleRemainders[carryKey] = {});
      for (const stat of STAT_KEYS) {
        const current = number(player.season[stat]);
        if (current <= 0) continue;
        const scaled = current * OFF_REGION_STAT_SCALE;
        const applied = Math.round(scaled);
        carry[stat] = scaled - applied;
        player.season[stat] = applied;
      }
      normalizeRecord(player.season);
    }
    data.shadowStatScaleVersion = 1;
    hub.log("calibrated existing off-region estimated stats to 93%");
  }

  function poisson(rng, mean) {
    const limit = Math.exp(-Math.min(mean, 12));
    let product = 1, count = 0;
    do {
      count++;
      product *= rng();
    } while (product > limit && count < 24);
    return count - 1;
  }

  function ratesFor(state, teams, players, region) {
    const totals = { games: 0, goals: 0, assists: 0, saves: 0, shots: 0, mvps: 0 };
    let ratingTotal = 0, ratingCount = 0;
    for (const player of Object.values(players)) {
      const team = teams[String(player.teamId)];
      if (!team || team.region !== region) continue;
      ratingTotal += number(player.rating) || 60;
      ratingCount++;
      const season = player.season || {};
      const games = number(season.games);
      if (games <= 0) continue;
      totals.games += games;
      for (const stat of RATE_KEYS) totals[stat] += number(season[stat]);
      totals.mvps += number(season.mvps);
    }

    const rates = {};
    for (const stat of RATE_KEYS) {
      rates[stat] = totals.games ? totals[stat] / totals.games : FALLBACK_RATES[stat];
    }
    return { rates, averageRating: ratingCount ? ratingTotal / ratingCount : 60 };
  }

  function calibrationFor(player, calibration) {
    if (!calibration) return null;
    const key = ratingBand(player.rating) + ":" + roleBand(player);
    return calibration[key] || null;
  }

  function applyAvailability(state, roster, calibration, seed) {
    if (!calibration || !roster.length) return roster;
    const rng = rngFor(seed);
    return roster.filter(function (player) {
      if (playerAbsent(player, state)) return false;
      const bucket = calibrationFor(player, calibration);
      const probability = bucket ? bucket.availability : 0.98;
      return rng() <= probability;
    });
  }

  function estimateLine(rng, roster, deltas, matchLines, rates, calibration, opponentFactor) {
    for (const player of roster) {
      const calibrated = calibrationFor(player, calibration);
      const ratingFactor = Math.max(0.65, Math.min(1.35, (number(player.rating) || rates.averageRating) / rates.averageRating));
      const factor = ratingFactor * (Number(opponentFactor) || 1);
      const line = {};
      for (const stat of RATE_KEYS) {
        const baseRate = calibrated && calibrated.rates[stat] != null
          ? calibrated.rates[stat]
          : rates.rates[stat];
        line[stat] = poisson(rng, baseRate * factor);
      }
      line.shots = Math.max(line.shots, line.goals);
      for (const stat of RATE_KEYS) if (line[stat]) addStat(deltas, matchLines, player, stat, line[stat]);
    }
  }

  function mvpOf(roster, matchLines) {
    return roster.slice().sort((a, b) => {
      const aStats = matchLines[String(a.id)].stats;
      const bStats = matchLines[String(b.id)].stats;
      const score = (player, stats) =>
        (stats.goals || 0) * 4 + (stats.assists || 0) * 2 + (stats.saves || 0) * 0.5 + number(player.rating) * 0.01;
      return score(b, bStats) - score(a, aStats);
    })[0];
  }

  function rosterFor(state, team, players, userPlayerId) {
    let ids = [];
    if (typeof engine.autoLineup === "function") {
      try { ids = engine.autoLineup(state, team) || []; } catch (error) {}
    }
    if (!ids.length) ids = Array.isArray(team.lineup) && team.lineup.length
      ? team.lineup
      : (team.playerIds || []);
    const roster = [];
    for (const id of ids) {
      const player = players[String(id)];
      if (!player || player.retired || String(player.id) === String(userPlayerId) ||
          String(player.teamId) !== String(team.id)) continue;
      if (playerAbsent(player, state)) continue;
      if (roster.indexOf(player) < 0) roster.push(player);
      if (roster.length === 3) break;
    }
    return roster;
  }

  function seriesResult(slot, fixtures) {
    if (slot.winsW != null && slot.winsL != null) {
      return {
        winsW: Math.max(0, Math.floor(number(slot.winsW))),
        winsL: Math.max(0, Math.floor(number(slot.winsL)))
      };
    }

    const fixture = slot.fixtureId == null ? null : fixtures[String(slot.fixtureId)];
    if (!fixture) return null;
    let homeWins = number(fixture.homeWins), awayWins = number(fixture.awayWins);
    if (!homeWins && !awayWins && Array.isArray(fixture.games)) {
      for (const game of fixture.games) {
        if (number(game.homeGoals) > number(game.awayGoals)) homeWins++;
        else if (number(game.awayGoals) > number(game.homeGoals)) awayWins++;
      }
    }
    const teamAWins = String(fixture.homeId) === String(slot.teamA) ? homeWins : awayWins;
    const teamBWins = String(fixture.homeId) === String(slot.teamB) ? homeWins : awayWins;
    return String(slot.winner) === String(slot.teamA)
      ? { winsW: teamAWins, winsL: teamBWins }
      : { winsW: teamBWins, winsL: teamAWins };
  }

  function simulateSeries(state, region, event, slot, slotIndex, teams, players, rates, deltas, fixtures, alreadyCounted, includeCrossRegion, calibration) {
    if (!slot || slot.teamA == null || slot.teamB == null || slot.winner == null) return false;
    const teamA = teams[String(slot.teamA)], teamB = teams[String(slot.teamB)];
    if (!teamA || !teamB || teamA.duelSide || teamB.duelSide ||
        (!includeCrossRegion && (teamA.region !== region || teamB.region !== region))) return false;

    const winnerId = String(slot.winner);
    if (winnerId !== String(teamA.id) && winnerId !== String(teamB.id)) return false;
    const rosterA = includeCrossRegion && teamA.region === region
      ? [] : rosterFor(state, teamA, players, state.userPlayerId);
    const rosterB = includeCrossRegion && teamB.region === region
      ? [] : rosterFor(state, teamB, players, state.userPlayerId);
    if (includeCrossRegion
      ? !rosterA.length && !rosterB.length
      : !rosterA.length || !rosterB.length) return false;

    let availableA = rosterA;
    let availableB = rosterB;
    if (includeCrossRegion) {
      availableA = applyAvailability(state, rosterA, calibration, [state.season, region, event.id, slotIndex, "A"].join(":"));
      availableB = applyAvailability(state, rosterB, calibration, [state.season, region, event.id, slotIndex, "B"].join(":"));
      if (!availableA.length && rosterA.length) availableA = [rosterA[0]];
      if (!availableB.length && rosterB.length) availableB = [rosterB[0]];
    }
    const winner = winnerId === String(teamA.id) ? availableA : availableB;
    const result = seriesResult(slot, fixtures);
    if (!result) return false;
    const winsW = result.winsW;
    const winsL = result.winsL;
    const seriesGames = Math.min(11, winsW + winsL);
    if (!seriesGames) return false;

    const oldGames = alreadyCounted ? 1 : 0;
    const gamesToAdd = Math.max(0, seriesGames - oldGames);
    const winsWToAdd = Math.max(0, winsW - oldGames);
    const winsLToAdd = winsL;
    const slotId = slot.id == null ? slotIndex : slot.id;
    const seed = [state.season, region, event.id, slotId].join(":");
    const matchLines = Object.create(null);

    for (const player of availableA) {
      if (gamesToAdd) addStat(deltas, matchLines, player, "games", gamesToAdd);
      if (winnerId === String(teamA.id)) {
        if (winsWToAdd) addStat(deltas, matchLines, player, "wins", winsWToAdd);
        if (winsLToAdd) addStat(deltas, matchLines, player, "losses", winsLToAdd);
      } else {
        if (winsLToAdd) addStat(deltas, matchLines, player, "wins", winsLToAdd);
        if (winsWToAdd) addStat(deltas, matchLines, player, "losses", winsWToAdd);
      }
    }
    for (const player of availableB) {
      if (gamesToAdd) addStat(deltas, matchLines, player, "games", gamesToAdd);
      if (winnerId === String(teamB.id)) {
        if (winsWToAdd) addStat(deltas, matchLines, player, "wins", winsWToAdd);
        if (winsLToAdd) addStat(deltas, matchLines, player, "losses", winsLToAdd);
      } else {
        if (winsLToAdd) addStat(deltas, matchLines, player, "wins", winsLToAdd);
        if (winsWToAdd) addStat(deltas, matchLines, player, "losses", winsWToAdd);
      }
    }
    for (let game = 0; game < gamesToAdd; game++) {
      const rng = rngFor(alreadyCounted ? seed + ":topup:" + game : seed + ":game:" + game);
      const strengthA = teamStrength(state, teamA, players);
      const strengthB = teamStrength(state, teamB, players);
      const opponentFactor = strengthA && strengthB
        ? Math.max(0.82, Math.min(1.18, 1 + (strengthA - strengthB) * 0.002))
        : 1;
      estimateLine(rng, availableA.concat(availableB), deltas, matchLines, rates, calibration, opponentFactor);
    }
    if (!alreadyCounted && winner.length) addStat(deltas, matchLines, mvpOf(winner, matchLines), "mvps", 1);
    return true;
  }

  function managedRegion(state, teams, players) {
    const managerTeam = teams[String(state.userTeamId)];
    const userPlayer = state.userPlayerId == null ? null : players[String(state.userPlayerId)];
    const playerTeam = userPlayer ? teams[String(userPlayer.teamId)] : null;
    const playerCareer = state.mode === "player" || state.player === true;
    const team = playerCareer ? (playerTeam || managerTeam) : (managerTeam || playerTeam);
    return (team && team.region) || state.userRegion || null;
  }

  function teamStrength(state, team, players) {
    if (typeof engine.teamStrength === "function" && typeof engine.autoLineup === "function") {
      try {
        return number(engine.teamStrength(state, engine.autoLineup(state, team)));
      } catch (error) {
        hub.log("could not rank invitational field for " + team.name + ": " + (error && error.message || error));
      }
    }
    const roster = rosterFor(state, team, players, state.userPlayerId);
    return roster.length
      ? roster.reduce((total, player) => total + (number(player.rating) || 60), 0) / roster.length
      : 0;
  }

  function invitationalFieldMap(state, event, region, teams, players) {
    const sourceField = Array.isArray(event.field) ? event.field.slice() : [];
    if (!sourceField.length) {
      for (const slot of event.slots || []) {
        for (const id of [slot.teamA, slot.teamB]) {
          if (id != null && sourceField.indexOf(id) < 0) sourceField.push(id);
        }
      }
    }
    const uniqueField = sourceField.filter((id, index) =>
      id != null && sourceField.findIndex((value) => String(value) === String(id)) === index);
    if (uniqueField.length < 2) return null;

    const candidates = Object.values(teams)
      .filter((team) => team.region === region && !team.duelSide && !team.national)
      .map((team) => ({ team, strength: teamStrength(state, team, players) }))
      .sort((a, b) => b.strength - a.strength || String(a.team.id).localeCompare(String(b.team.id)));
    if (candidates.length < uniqueField.length) return null;

    const map = Object.create(null);
    uniqueField.forEach((sourceId, index) => {
      map[String(sourceId)] = candidates[index].team.id;
    });
    return map;
  }

  function syncShadowInvitationals(state, activeRegion, teams, players, rates, fixtures, data, calibration) {
    let processed = 0;
    for (const event of state.events || []) {
      if (!event || !event.invitational || event.kind !== "invitational" || event.stage !== "done" ||
          event.id == null || (event.regionId || activeRegion) !== activeRegion ||
          !belongsToCurrentSeason(state, event)) continue;

      for (const region of Object.keys(state.regionEvents || {})) {
        if (region === activeRegion) continue;
        const key = "v3:invitational:" + [state.season, region, event.id].join(":");
        if (data.processedShadowEvents[key]) continue;
        const fieldMap = invitationalFieldMap(state, event, region, teams, players);
        if (!fieldMap) continue;

        const deltas = Object.create(null);
        let seriesCount = 0;
        (event.slots || []).forEach((slot, index) => {
          if (!slot || fieldMap[String(slot.teamA)] == null || fieldMap[String(slot.teamB)] == null ||
              fieldMap[String(slot.winner)] == null) return;
          const result = seriesResult(slot, fixtures);
          if (!result) return;
          const mirrored = Object.assign({}, slot, {
            teamA: fieldMap[String(slot.teamA)],
            teamB: fieldMap[String(slot.teamB)],
            winner: fieldMap[String(slot.winner)],
            winsW: result.winsW,
            winsL: result.winsL
          });
          if (simulateSeries(state, region, event, mirrored, index, teams, players, rates, deltas, fixtures, false, false, calibration)) {
            seriesCount++;
          }
        });

        applyShadowDeltas(deltas, data, state.season);
        data.processedShadowEvents[key] = true;
        processed += seriesCount;
      }
    }
    return processed;
  }

  function syncShadowInternationalEvents(state, activeRegion, teams, players, rates, fixtures, data, calibration) {
    let processed = 0;
    for (const event of state.events || []) {
      if (!event || !event.international || event.id == null || event.stage !== "done" ||
          !belongsToCurrentSeason(state, event)) continue;
      const key = "v4:international:" + state.season + ":" + event.id;
      if (data.processedShadowEvents[key]) continue;

      const deltas = Object.create(null);
      let seriesCount = 0;
      (event.slots || []).forEach((slot, index) => {
        if (simulateSeries(state, activeRegion, event, slot, index, teams, players, rates, deltas, fixtures, false, true, calibration)) {
          seriesCount++;
        }
      });

      applyShadowDeltas(deltas, data, state.season);
      data.processedShadowEvents[key] = true;
      processed += seriesCount;
    }
    return processed;
  }

  function syncShadowEvents(state) {
    if (hub.data(state).enabled === false) return;
    const data = hub.data(state);
    if (!data.processedShadowEvents || typeof data.processedShadowEvents !== "object" ||
        Array.isArray(data.processedShadowEvents)) data.processedShadowEvents = {};

    const teams = Object.create(null);
    for (const team of state.teams || []) if (team && team.id != null) teams[String(team.id)] = team;
    const players = Object.create(null);
    for (const player of state.players || []) if (player && player.id != null) players[String(player.id)] = player;
    const fixtures = Object.create(null);
    for (const fixture of state.fixtures || []) {
      if (fixture && fixture.id != null) fixtures[String(fixture.id)] = fixture;
    }
    const activeRegion = managedRegion(state, teams, players);
    processExperimentalAbsences(state, activeRegion, teams, players);
    prepareShadowSeason(state, activeRegion, teams, players, data);
    calibrateExistingShadowStats(state, activeRegion, teams, data);
    const rates = ratesFor(state, teams, players, activeRegion);
    const calibration = learnManagedRegionCalibration(state, activeRegion, teams, players);
    data.experimentalCalibration = calibration;
    let processed = 0;

    for (const region of Object.keys(state.regionEvents || {})) {
      if (region === activeRegion) continue;
      for (const event of state.regionEvents[region] || []) {
        if (!event || event.international || event.id == null || event.stage !== "done" ||
            !belongsToCurrentSeason(state, event)) continue;
        const eventRegion = event.regionId || region;
        if (eventRegion === activeRegion) continue;

        const key = [state.season, eventRegion, event.id].join(":");
        const currentKey = "v2:" + key;
        if (data.processedShadowEvents[currentKey]) continue;
        const alreadyCounted = !!data.processedShadowEvents[key];

        const deltas = Object.create(null);
        let seriesCount = 0;
        (event.slots || []).forEach((slot, index) => {
          if (simulateSeries(state, eventRegion, event, slot, index, teams, players, rates, deltas, fixtures, alreadyCounted, false, calibration)) seriesCount++;
        });

        applyShadowDeltas(deltas, data, state.season);
        data.processedShadowEvents[currentKey] = true;
        processed += seriesCount;
      }
    }

    processed += syncShadowInvitationals(state, activeRegion, teams, players, rates, fixtures, data, calibration);
    processed += syncShadowInternationalEvents(state, activeRegion, teams, players, rates, fixtures, data, calibration);
    for (const player of Object.values(players)) {
      const team = teams[String(player.teamId)];
      if (team && team.region !== activeRegion) normalizeRecord(player.season || (player.season = {}));
    }
    snapshotCrossRegionalSeason(state, teams, players, data);
    if (processed) hub.log("estimated player stats from " + processed + " shadow series");
  }

  engine.advance = function (state) {
    const result = advance.apply(this, arguments);
    if (!state || !Array.isArray(state.players) || !state.regionEvents) return result;
    try {
      syncShadowEvents(state);
    } catch (error) {
      hub.log("shadow stat sync failed: " + (error && error.stack || error));
    }
    return result;
  };

  const startNextSeason = engine.startNextSeason;
  if (typeof startNextSeason === "function") {
    engine.startNextSeason = function (state) {
      if (state && Array.isArray(state.players) && state.regionEvents) {
        try {
          syncShadowEvents(state);
        } catch (error) {
          hub.log("shadow stat sync before season rollover failed: " + (error && error.stack || error));
        }
      }
      if (state && Array.isArray(state.players) && Array.isArray(state.teams)) {
        const teams = Object.create(null);
        for (const team of state.teams) if (team && team.id != null) teams[String(team.id)] = team;
        const players = Object.create(null);
        for (const player of state.players) if (player && player.id != null) players[String(player.id)] = player;
        const data = hub.data(state);
        const activeRegion = managedRegion(state, teams, players);
        snapshotCrossRegionalSeason(state, teams, players, data);
      }
      const previousSeason = state && state.season;
      const result = startNextSeason.apply(this, arguments);
      if (state && state.season !== previousSeason && Array.isArray(state.players)) {
        const teams = Object.create(null);
        for (const team of state.teams || []) if (team && team.id != null) teams[String(team.id)] = team;
        const players = Object.create(null);
        for (const player of state.players) if (player && player.id != null) players[String(player.id)] = player;
        const data = hub.data(state);
        const activeRegion = managedRegion(state, teams, players);
        resetOffRegionSeasonStats(state, activeRegion, teams, players, data);
        data.shadowSeasonStatsSeason = Number(state.season);
      }
      return result;
    };
  }

  hub.log("ready (experimental managed-region-calibrated shadow stats)");

  module.exports.__test = {
    playerPortraitNames: Object.keys(playerPortraitFiles),
    exportNativePlayerPortraits: exportNativePlayerPortraits,
    removeNativePlayerPortraits: removeNativePlayerPortraits,
    normalizeRecord: normalizeRecord,
    seriesResult: seriesResult,
    rngFor: rngFor,
    isoDay: isoDay,
    addDays: addDays,
    cmpDay: cmpDay,
    ratingBand: ratingBand,
    roleBand: roleBand,
    playerAbsent: playerAbsent,
    archiveSavedSeasonHistory: archiveSavedSeasonHistory,
    snapshotCrossRegionalSeason: snapshotCrossRegionalSeason
  };
};
