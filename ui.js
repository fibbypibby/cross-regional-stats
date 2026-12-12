(function () {
  "use strict";

  var ID = "rlch-experimental-global-stats";
  var hubPlus = typeof window !== "undefined" ? window.hubPlus : null;
  var view = { region: "all", period: "season", scale: "perGame", metric: "goals", mode: "leaderboard", playerQuery: "", playerId: null, playerModalId: null, profileMetric: "games" };
  var metrics = [
    { key: "goals", label: "Goals", rateLabel: "Goals per game", perGame: true },
    { key: "assists", label: "Assists", rateLabel: "Assists per game", perGame: true },
    { key: "saves", label: "Saves", rateLabel: "Saves per game", perGame: true },
    { key: "mvps", label: "MVPs", rateLabel: "MVPs per game", perGame: true },
    { key: "games", label: "Games played" },
    { key: "wins", label: "Wins" }
  ];

  function html(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function text(value, vars) {
    try { return tl(value, vars); } catch (e) {
      return String(value).replace(/\{(\w+)\}/g, function (match, key) {
        return vars && vars[key] != null ? vars[key] : match;
      });
    }
  }

  function career() {
    return typeof S !== "undefined" && S && S.career ? S.career : null;
  }

  function enabled() {
    return !!(typeof S !== "undefined" && S && S.globalExperimentalStatsEnabled !== false);
  }

  function playerImagesEnabled() {
    return !(typeof S !== "undefined" && S && S.crossRegionalPlayerImagesEnabled === false);
  }

  function setupSectionHtml() {
    var on = enabled();
    var imagesOn = playerImagesEnabled();
    return '<section class="doc-section rgs-setup-section">' +
      '<h2 class="doc-section-title">' + html(text("Cross Regional Stats")) + '</h2>' +
      '<p class="doc-intro">' + html(text("Use managed-region calibration, absence simulation, and experimental cross-region estimates.")) + '</p>' +
      '<div class="doc-actions"><button type="button" class="btn ' + (on ? "primary" : "ghost") +
      '" data-action="toggle-experimental-global-stats" aria-pressed="' + on + '">' +
      html(on ? text("Disable Cross Regional Stats") : text("Enable Cross Regional Stats")) + '</button>' +
      '<button type="button" class="btn ' + (imagesOn ? "primary" : "ghost") +
      '" data-action="toggle-cross-regional-player-images" aria-pressed="' + imagesOn + '">' +
      html(imagesOn ? text("Disable RLCH Player Images") : text("Enable RLCH Player Images")) + '</button></div>' +
      '</section>';
  }

  function currentStats(player) {
    var season = player.season || {};
    if (view.period === "season") return season;

    var past = player.career || {};
    var result = {};
    ["games", "goals", "assists", "saves", "mvps", "wins"].forEach(function (key) {
      result[key] = (Number(past[key]) || 0) + (Number(season[key]) || 0);
    });
    return result;
  }

  function buildTeams(state) {
    var teams = Object.create(null);
    (state.teams || []).forEach(function (team) {
      if (team && team.id != null) teams[team.id] = team;
    });
    return teams;
  }

  function playerRegion(player, team) {
    return (team && team.region) || player.home || "";
  }

  function crestHtml(team) {
    if (!team) return "";
    try {
      if (typeof crest === "function") return crest(team, "small");
    } catch (error) {}
    return "";
  }

  var highPotentialPortraits = {
    m7md: "M7md.jpg",
    kevinacho: "Kevinacho.jpg",
    rw9: "Rw9.jpg",
    zach: "zach.jpg",
    atow: "Atow.jpg",
    zen: "zen.jpg",
    tawk: "Tawk.jpg",
    reveal: "reveal.jpg",
    dralii: "dralii.jpg",
    sphinx: "Sphinx.jpg",
    nico: "Nico.jpg",
    joyo: "Joyo.avif",
    daniel: "Daniel.jpg",
    stizzy: "stizzy.jpg",
    diaz: "diaz.jpg",
    vatira: "Vatira.jpg",
    mtzr: "mtzr.jpg",
    change: "change.png"
  };

  function bundledHighPotentialPortrait(player) {
    var potential = Number(player.potential);
    if (!Number.isFinite(potential) || potential < 90) return "";
    var key = String(player.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    var filename = highPotentialPortraits[key];
    if (!filename) return "";
    return '<span class="rgs-player-portrait-photo"><img src="players/' +
      html(encodeURI(filename)) + '" alt="' + html(player.name || "") + '"></span>';
  }

  function customHighPotentialPortrait(player) {
    if (!playerImagesEnabled()) return "";
    var potential = Number(player.potential);
    if (!Number.isFinite(potential) || potential < 90) return "";
    var key = String(player.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    var portraits = typeof S !== "undefined" && S ? S.crossRegionalPlayerPortraits : null;
    var source = portraits && portraits[key];
    if (!source) return "";
    return '<span class="rgs-player-portrait-photo"><img src="' + html(source) +
      '" alt="' + html(player.name || "") + '"></span>';
  }

  function installGlobalPlayerPortraits() {
    if (typeof faceHtml !== "function" || faceHtml.__rgsPortraitWrapper) return;
    var originalFaceHtml = faceHtml;
    var wrappedFaceHtml = function (name, id, size) {
      var key = String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      var portraits = typeof S !== "undefined" && S ? S.crossRegionalPlayerPortraits : null;
      var source = portraits && portraits[key];
      if (!source || !playerImagesEnabled()) return originalFaceHtml.apply(this, arguments);
      var initials = String(name || "?").trim().split(/\s+/).map(function (part) {
        return part.charAt(0);
      }).join("").slice(0, 2).toUpperCase();
      return '<span class="chat-face ' + html(size || "") + ' has-photo"><img src="' +
        html(source) + '" alt="' + html(name || "") + '"><span>' + html(initials) + "</span></span>";
    };
    wrappedFaceHtml.__rgsPortraitWrapper = true;
    faceHtml = wrappedFaceHtml;
  }
  installGlobalPlayerPortraits();

  function playerPortraitHtml(player) {
    var customPortrait = customHighPotentialPortrait(player);
    if (customPortrait) return customPortrait;
    var rendered = "";
    try {
      if (typeof faceHtml === "function") {
        rendered = faceHtml(player.name || "?", player.id, "big") || "";
      }
    } catch (error) {}
    if (rendered.indexOf("has-photo") >= 0) return rendered;
    var bundledPortrait = bundledHighPotentialPortrait(player);
    if (bundledPortrait) return bundledPortrait;
    if (rendered) return rendered;
    var initials = String(player.name || "?").trim().split(/\s+/).map(function (part) {
      return part.charAt(0);
    }).join("").slice(0, 2).toUpperCase();
    return '<span class="rgs-player-portrait-fallback">' + html(initials) + "</span>";
  }

  function metricLabel(metric) {
    return view.scale === "perGame" && metric.perGame ? metric.rateLabel : metric.label;
  }

  function formatValue(value, metric) {
    return view.scale === "perGame" && metric.perGame ? Number(value).toFixed(2) : String(value);
  }

  function normalizedRecord(stats) {
    var result = Object.assign({}, stats || {});
    var games = Number(result.games) || 0;
    var wins = Number(result.wins) || 0;
    var losses = Number(result.losses) || 0;
    var total = wins + losses;
    if (games <= 0 || total === games) return result;
    if (total <= 0) {
      result.wins = games;
      result.losses = 0;
      return result;
    }
    var normalizedWins = Math.round(wins * games / total);
    result.wins = normalizedWins;
    result.losses = Math.max(0, games - normalizedWins);
    return result;
  }

  function profileHistory(state, player, key) {
    var current = Number((player.season || {})[key]) || 0;
    var crossRegional = (typeof S !== "undefined" && S && S.crossRegionalSeasonStats)
      ? S.crossRegionalSeasonStats
      : (state.crossRegionalSeasonStats || {});
    var history = Array.isArray(state.seasonHistory) ? state.seasonHistory.slice() : [];
    history.sort(function (a, b) { return Number(a.season) - Number(b.season); });
    var points = [];

    Object.keys(crossRegional).forEach(function (season) {
      var seasonNumber = Number(season);
      if (!Number.isFinite(seasonNumber) || seasonNumber >= Number(state.season)) return;
      var archived = crossRegional[season];
      if (!archived) return;
      var stats = archived[String(player.id)];
      var value = stats ? (Number(stats[key]) || 0) : 0;
      if (value > 0) points.push({ label: String(seasonNumber), value: value });
    });

    history.forEach(function (record) {
      var alreadyArchived = points.some(function (point) {
        return point.label === String(record.season);
      });
      if (alreadyArchived) return;
      if (!record || Number(record.season) >= Number(state.season)) return;
      var archivedPlayers = Array.isArray(record.players) ? record.players : null;
      if (!archivedPlayers) return;
      var archived = archivedPlayers.filter(function (entry) {
        return entry && String(entry.id) === String(player.id);
      })[0];
      if (!archived) return;
      var stats = archived.season || archived.stats || archived;
      var value = Number(stats[key]) || 0;
      if (value > 0) points.push({ label: String(record.season), value: value });
    });

    if (current > 0) points.push({ label: String(state.season), value: current });
    points = points.filter(function (point, index, list) {
      return list.findIndex(function (other) { return other.label === point.label; }) === index;
    }).sort(function (a, b) { return Number(a.label) - Number(b.label); });
    return { label: "BY YEAR", points: points };
  }

  function profileChartHtml(state, player) {
    var history = profileHistory(state, player, view.profileMetric);
    history.points = history.points.filter(function (point) {
      return (Number(point.value) || 0) > 0;
    });
    var max = 1;
    history.points.forEach(function (point) { max = Math.max(max, Number(point.value) || 0); });
    var bars = history.points.map(function (point) {
      var height = Math.round((Number(point.value) || 0) * 100 / max);
      return '<div class="rgs-chart-column"><div class="rgs-chart-track">' +
        '<div class="rgs-chart-bar" style="height:' + height + '%"><span class="rgs-chart-value">' +
        html(Number(point.value) || 0) + "</span></div></div>" +
        '<span class="rgs-chart-label">' + html(point.label) + "</span></div>";
    }).join("");
    return '<div class="rgs-profile-chart"><div class="rgs-chart-title">' + html(text(history.label)) +
      "</div><div class=\"rgs-chart-bars\">" + bars + "</div></div>";
  }

  function rowsFor(state, metric, teams) {
    return (state.players || []).map(function (player) {
      var team = teams[player.teamId];
      var region = playerRegion(player, team);
      var stats = currentStats(player);
      var games = Number(stats.games) || 0;
      var total = Number(stats[metric.key]) || 0;
      return {
        player: player,
        team: team,
        region: region,
        value: view.scale === "perGame" && metric.perGame && games ? total / games : total,
        games: games
      };
    }).filter(function (row) {
      return row.games > 0 &&
        row.value > 0 &&
        (view.region === "all" || row.region === view.region);
    }).sort(function (a, b) {
      return b.value - a.value || String(a.player.name || "").localeCompare(String(b.player.name || ""));
    }).slice(0, 100);
  }

  function tableHtml(state, metric, teams, regionNames) {
    var rows = rowsFor(state, metric, teams);
    var showGames = metric.key !== "games";
    var body = rows.map(function (row, index) {
      return '<tr class="rgs-clickable-row ' + (index === 0 ? "rgs-leading" : "") +
        '" data-rgs-player="' + html(row.player.id) + '" tabindex="0">' +
        '<td class="rgs-rank"><span>' + (index + 1) + "</span></td>" +
        '<td class="rgs-player">' + html(row.player.name || "?") +
          (row.player.retired ? ' <span class="rgs-dim">(' + html(text("Retired")) + ")</span>" : "") + "</td>" +
        '<td><div class="rgs-club-cell">' + crestHtml(row.team) +
          "<span>" + html(row.team ? row.team.name : text("Free agent")) + "</span></div></td>" +
        '<td>' + html(regionNames[row.region] || row.region || text("Unknown")) + "</td>" +
        (showGames ? '<td class="rgs-games">' + html(row.games) + "</td>" : "") +
        '<td class="rgs-value">' + html(formatValue(row.value, metric)) + "</td>" +
        "</tr>";
    }).join("");

    return '<div class="rgs-table-wrap' + (showGames ? "" : " rgs-table-no-games") + '">' +
      '<div class="rgs-table-head"><div><span class="rgs-kicker">' + html(text("LEADERBOARD")) +
      '</span><h2>' + html(text(metricLabel(metric))) + '</h2></div><span class="rgs-count">' +
      html(text("{n} players", { n: rows.length })) + "</span></div>" +
      (rows.length
        ? '<div class="rgs-scroll"><table><thead><tr><th>#</th><th>' + html(text("Player")) + "</th><th>" + html(text("Club")) +
          "</th><th>" + html(text("Region")) + (showGames ? "</th><th>" + html(text("Games")) : "") +
          "</th><th class=\"rgs-stat-head\">" + html(text(metricLabel(metric))) +
          "</th></tr></thead><tbody>" + body + "</tbody></table></div>"
        : '<div class="rgs-empty">' + html(text("No recorded stats for this selection.")) + "</div>") +
      "</div>";
  }

  function playerListInnerHtml(state, teams, regionNames) {
    var query = String(view.playerQuery || "").trim().toLowerCase();
    var players = (state.players || []).filter(function (player) {
      return player && !player.retired && String(player.name || "").toLowerCase().indexOf(query) >= 0;
    }).sort(function (a, b) {
      var aName = String(a.name || "");
      var bName = String(b.name || "");
      var aStarts = query && aName.toLowerCase().indexOf(query) === 0 ? 0 : 1;
      var bStarts = query && bName.toLowerCase().indexOf(query) === 0 ? 0 : 1;
      return aStarts - bStarts || aName.localeCompare(bName);
    }).slice(0, 20);

    var resultButtons = players.map(function (player) {
      var team = teams[player.teamId];
      var region = playerRegion(player, team);
      var active = view.playerModalId != null && String(view.playerModalId) === String(player.id);
      return '<button type="button" class="rgs-player-result' + (active ? " active" : "") +
        '" data-rgs-player="' + html(player.id) + '">' +
        '<span><b>' + html(player.name || "?") + '</b><small>' +
        html(team ? team.name : text("Free agent")) + " · " +
        html(regionNames[region] || region || text("Unknown")) + "</small></span>" +
        '<em>' + html(Number(player.rating) || 0) + '</em></button>';
    }).join("");

    return '<div class="rgs-search-label">' +
      html(query ? text("Matching players") : text("Top players")) + "</div>" +
      (resultButtons || '<div class="rgs-search-empty">' + html(text("No player matches this search.")) + "</div>") +
      "";
  }

  function playerSearchHtml(state, teams, regionNames) {
    if (!String(view.playerQuery || "").trim()) return "";
    return '<div class="rgs-player-search"><div class="rgs-player-list">' +
      playerListInnerHtml(state, teams, regionNames) + "</div></div>";
  }

  function playerAchievementsHtml(player) {
    var names = {
      ft_super_wheel: "Super Wheel d'Or",
      ft_wheel_dor: "Wheel d'Or",
      ft_regional_mvp: "Regional MVP",
      ft_golden_striker: "Golden Striker",
      ft_golden_playmaker: "Golden Playmaker",
      ft_golden_savior: "Golden Savior",
      ft_ascent: "Golden Ascent",
      ft_rookie: "Rookie of the Year",
      major_champion: "Major Champion",
      worlds_champion: "World Champion",
      ewc_champion: "EWC Champion"
    };
    var titles = Array.isArray(player.titles) ? player.titles : [];
    var grouped = Object.create(null);
    titles.forEach(function (title) {
      if (!title || !title.k) return;
      var key = String(title.k);
      var base = key.replace(/_x\d+$/, "");
      var label = names[base] || base.replace(/[_-]+/g, " ").replace(/\b\w/g, function (ch) {
        return ch.toUpperCase();
      });
      if (!grouped[label]) grouped[label] = Object.create(null);
      if (title.y != null) grouped[label][String(title.y)] = true;
    });
    var entries = Object.keys(grouped).map(function (label) {
      var years = Object.keys(grouped[label]).sort(function (a, b) {
        return Number(a) - Number(b);
      });
      return { label: label, years: years };
    }).sort(function (a, b) { return a.label.localeCompare(b.label); });
    if (!entries.length) return '<span class="rgs-no-achievements">' + html(text("No achievements recorded")) + "</span>";
    return entries.map(function (entry) {
      return '<span class="rgs-achievement"><b>' + html(entry.label) + "</b>" +
        (entry.years.length ? '<small>' + html(entry.years.join(" · ")) + "</small>" : "") + "</span>";
    }).join("");
  }

  function playerModalHtml(state, teams, regionNames) {
    if (view.playerModalId == null) return "";
    var selected = (state.players || []).filter(function (player) {
      return player && String(player.id) === String(view.playerModalId);
    })[0];
    if (!selected) return "";

    var team = teams[selected.teamId];
    var region = playerRegion(selected, team);
    var age = selected.age == null || !Number.isFinite(Number(selected.age))
      ? text("Unknown")
      : Number(selected.age);
    var ownRegion = String(region) === String(state.userRegion);
    var season = ownRegion ? (selected.season || {}) : normalizedRecord(selected.season || {});
    var games = Number(season.games) || 0;
    var statItems = [
      ["Games", "games"], ["Wins", "wins"], ["Losses", "losses"],
      ["Goals", "goals"], ["Assists", "assists"], ["Saves", "saves"],
      ["Shots", "shots"], ["MVPs", "mvps"]
    ];
    var statCards = statItems.map(function (item) {
      var value = Number(season[item[1]]) || 0;
      var rate = games && ["goals", "assists", "saves", "shots", "mvps"].indexOf(item[1]) >= 0
        ? '<small>' + html((value / games).toFixed(2)) + " " + html(text("per game")) + "</small>"
        : "";
      return '<button type="button" class="rgs-stat-card' +
        (view.profileMetric === item[1] ? " active" : "") +
        '" data-rgs-profile-stat="' + item[1] + '" aria-pressed="' + (view.profileMetric === item[1]) +
        '"><span>' + html(text(item[0])) + '</span><b>' +
        html(value) + "</b>" + rate + "</button>";
    }).join("");

    return '<div class="rgs-modal-backdrop" data-rgs-modal-close="backdrop">' +
      '<section class="rgs-player-modal" role="dialog" aria-modal="true" aria-label="' +
      html(text("Player profile")) + '">' +
      '<div class="rgs-modal-accent"></div>' +
      '<div class="rgs-player-profile"><div class="rgs-profile-headings"><span class="rgs-kicker">' +
      html(text("PLAYER PROFILE")) + '</span><span class="rgs-profile-section-label">' +
      html(text("Achievements")) + '</span><span class="rgs-profile-section-label rgs-rating-label">' +
      html(text("Rating")) + '</span></div><div class="rgs-player-identity">' +
      '<div class="rgs-player-portrait">' + playerPortraitHtml(selected) + "</div>" +
      '<div class="rgs-player-copy"><h2>' + html(selected.name || "?") + '</h2></div>' +
      '<div class="rgs-player-meta"><span class="rgs-player-age"><b>' + html(text("AGE")) +
      '</b><strong>' + html(age) + '</strong></span><div class="rgs-player-club">' +
      '<span class="rgs-player-club-crest">' + crestHtml(team) + '</span><span><b>' +
      html(team ? team.name : text("Free agent")) + '</b><small>' +
      html(regionNames[region] || region || text("Unknown")) + "</small></span></div></div></div>" +
      '<aside class="rgs-player-achievements" aria-label="' + html(text("Achievements")) + '" tabindex="0">' +
      playerAchievementsHtml(selected) + "</aside>" +
      '<div class="rgs-player-rating"><b>' +
      html(Number(selected.rating) || 0) + "</b></div></div>" +
      profileChartHtml(state, selected) +
      '<div class="rgs-stat-grid">' + statCards + "</div></section></div>";
  }

  function pageHtml() {
    var state = career();
    if (!state) return '<div class="rgs-page"><div class="rgs-empty">' + html(text("Load a career to view global stats.")) + "</div></div>";

    var teams = buildTeams(state);
    var regions = state.regions || [];
    var regionNames = Object.create(null);
    regions.forEach(function (region) {
      if (region && region.id) regionNames[region.id] = region.name || region.short || region.id;
    });

    var regionOptions = '<option value="all"' + (view.region === "all" ? " selected" : "") + ">" +
      html(text("All regions")) + "</option>" + regions.filter(Boolean).map(function (region) {
        return '<option value="' + html(region.id) + '"' + (view.region === region.id ? " selected" : "") + ">" +
          html(text(region.name || region.short || region.id)) + "</option>";
      }).join("");
    var metric = metrics.filter(function (item) { return item.key === view.metric; })[0] || metrics[0];
    view.metric = metric.key;

    var periodButtons = [["season", "Season"], ["career", "Career"]].map(function (item) {
      return '<button type="button" class="rgs-segment' + (view.period === item[0] ? " active" : "") +
        '" data-rgs-period="' + item[0] + '" aria-pressed="' + (view.period === item[0]) + '">' +
        html(text(item[1])) + "</button>";
    }).join("");
    var scaleButtons = [["perGame", "Per game"], ["totals", "Totals"]].map(function (item) {
      return '<button type="button" class="rgs-segment' + (view.scale === item[0] ? " active" : "") +
        '" data-rgs-scale="' + item[0] + '" aria-pressed="' + (view.scale === item[0]) + '">' +
        html(text(item[1])) + "</button>";
    }).join("");
    var categoryTabs = metrics.map(function (item) {
      return '<button type="button" class="rgs-tab' + (view.mode === "leaderboard" && metric.key === item.key ? " active" : "") +
        '" data-rgs-metric="' + item.key + '" role="tab" aria-selected="' + (view.mode === "leaderboard" && metric.key === item.key) + '">' +
        html(text(item.label)) + "</button>";
    }).join("");
    categoryTabs += '<div class="rgs-inline-search"><span class="rgs-inline-label">' +
      html(text("Player Search")) + '</span><input id="rgs-player-search" type="search" data-rgs-player-search ' +
      'autocomplete="off" spellcheck="false" aria-label="' + html(text("Search players")) +
      '" placeholder="' + html(text("Search")) + '" value="' + html(view.playerQuery) + '"></div>';

    return '<div class="rgs-page"><header class="rgs-header"><div class="rgs-heading">' +
      '<div class="rgs-eyebrow">' + html(text("CAREER LEADERBOARD")) + '</div><h1>' +
      html(text("Cross Regional Stats")) + '</h1></div><div class="rgs-controls">' +
      '<label class="rgs-control"><span>' + html(text("Region")) + '</span><select data-rgs-region aria-label="' +
      html(text("Current club region")) + '">' + regionOptions + "</select></label>" +
      '<div class="rgs-control"><span>' + html(text("Period")) + '</span><div class="rgs-segments" role="group" aria-label="' +
      html(text("Period")) + '">' + periodButtons + "</div></div>" +
      '<div class="rgs-control"><span>' + html(text("View")) + '</span><div class="rgs-segments" role="group" aria-label="' +
      html(text("Stat display")) + '">' + scaleButtons + "</div></div></div></header>" +
      '<div class="rgs-tabs" role="tablist" aria-label="' + html(text("Stat category")) + '">' + categoryTabs + "</div>" +
      (view.mode === "search"
        ? (String(view.playerQuery || "").trim()
          ? '<div class="rgs-search-layout"><div class="rgs-search-leaderboard">' +
            tableHtml(state, metric, teams, regionNames) + '</div><div class="rgs-search-results">' +
            playerSearchHtml(state, teams, regionNames) + "</div></div>"
          : '<div class="rgs-search-layout rgs-search-layout-empty"><div class="rgs-search-leaderboard">' +
            tableHtml(state, metric, teams, regionNames) + "</div></div>")
        : tableHtml(state, metric, teams, regionNames)) +
      playerModalHtml(state, teams, regionNames) + "</div>";
  }

  var previousTab = tabInnerHtml;
  tabInnerHtml = function () {
    if (tab === "experimental-global-stats") {
      return enabled() ? pageHtml() : previousTab.apply(this, arguments);
    }
    return previousTab.apply(this, arguments);
  };

  var previousTopbar = topbarHtml;
  topbarHtml = function () {
    var result = previousTopbar.apply(this, arguments);
    if (!enabled()) return result;
    if (result.indexOf('data-tab="experimental-global-stats"') >= 0) return result;

    var button = '<button class="' + (tab === "experimental-global-stats" ? "active" : "") +
      '" data-action="tab" data-tab="experimental-global-stats">' + html(text("Regional Stats")) + "</button>";
    var positions = ['data-tab="inbox"', 'data-tab="agency"', 'data-tab="setup"'];
    for (var i = 0; i < positions.length; i++) {
      var position = result.indexOf(positions[i]);
      if (position < 0) continue;
      var start = result.lastIndexOf("<button", position);
      if (start >= 0) return result.slice(0, start) + button + result.slice(start);
    }
    return result + button;
  };

  var style = document.createElement("style");
  style.textContent =
    ".rgs-page{height:100%;overflow:auto;box-sizing:border-box;padding:20px max(20px,calc((100% - 1180px)/2));color:var(--text);--rgs-line:rgba(125,168,205,.22)}" +
    ".rgs-header{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding-bottom:16px;border-bottom:1px solid var(--rgs-line)}" +
    ".rgs-eyebrow,.rgs-control>span,.rgs-kicker{display:block;color:var(--text-dim);font-size:var(--f-tiny,11px);font-weight:900;letter-spacing:.08em;text-transform:uppercase}" +
    ".rgs-heading h1{font-size:var(--f-title,26px);font-weight:900;margin:3px 0}.rgs-heading p{color:var(--text-dim);font-size:var(--f-small,13px);margin:0}" +
    ".rgs-controls{display:flex;align-items:flex-end;justify-content:flex-end;flex-wrap:wrap;gap:14px}.rgs-control{display:flex;flex-direction:column;gap:5px}.rgs-control select{min-width:150px;max-width:210px;padding:7px 28px 7px 10px;border:1px solid var(--rgs-line);border-radius:6px;background:var(--panel);color:var(--text);font:inherit}" +
    ".rgs-segments{display:flex;border-radius:6px}.rgs-segment{min-height:34px;padding:6px 11px;background:var(--panel);color:var(--text-dim);border:1px solid var(--rgs-line);font:inherit;font-size:var(--f-small,13px);cursor:pointer}.rgs-segment+.rgs-segment{border-left:0}.rgs-segment:first-child{border-radius:6px 0 0 6px}.rgs-segment:last-child{border-radius:0 6px 6px 0}.rgs-segment.active{background:var(--accent);border-color:var(--accent);color:var(--accent-ink,#fff);font-weight:800}" +
    ".rgs-tabs{display:flex;gap:0;overflow-x:auto;margin:14px 0 0;padding:8px;background:var(--ground,#081322);border:0;border-top:3px solid var(--accent);border-radius:6px 6px 0 0;box-shadow:inset 0 -1px 0 var(--rgs-line)}.rgs-tab{flex:0 0 auto;min-width:82px;padding:10px 14px;border:0;background:var(--panel-2);color:var(--text-dim);font:inherit;font-size:var(--f-small,13px);font-weight:800;text-align:center;text-transform:uppercase;letter-spacing:.04em;cursor:pointer;white-space:nowrap;clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)}.rgs-tab+.rgs-tab{margin-left:-4px}.rgs-tab:hover{color:var(--text);background:var(--rule)}.rgs-tab.active{background:var(--accent);color:var(--accent-ink,#081322)}" +
    ".rgs-table-wrap{margin-top:12px;background:var(--panel-2);border:0;border-top:3px solid var(--accent);border-radius:6px;overflow:hidden}.rgs-table-head{position:relative;display:flex;align-items:center;justify-content:center;min-height:58px;gap:12px;padding:12px 16px;border-bottom:1px solid var(--rgs-line)}.rgs-table-head h2{position:absolute;left:50%;top:50%;margin:0;font-size:18px;line-height:1;font-weight:900;transform:translate(-50%,-50%);white-space:nowrap}.rgs-kicker{display:inline-block;width:max-content;padding:7px 24px 7px 12px;background:var(--accent);color:var(--accent-ink,#081322);font-size:12px;clip-path:polygon(0 0,100% 0,calc(100% - 10px) 100%,0 100%)}.rgs-table-head .rgs-kicker{position:absolute;left:16px;top:10px}.rgs-count{position:absolute;right:16px;top:50%;transform:translateY(-50%);color:var(--text-dim);font-size:var(--f-small,13px)}" +
    ".rgs-scroll{overflow-x:auto}.rgs-scroll table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:15px}.rgs-scroll th,.rgs-scroll td{padding:10px 12px;border-bottom:1px solid var(--rgs-line);text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rgs-scroll th:nth-child(1),.rgs-scroll td:nth-child(1){width:42px;text-align:center}.rgs-scroll th:nth-child(2),.rgs-scroll td:nth-child(2){width:19%}.rgs-scroll th:nth-child(3),.rgs-scroll td:nth-child(3){width:23%}.rgs-scroll th:nth-child(4),.rgs-scroll td:nth-child(4){width:20%}.rgs-scroll th:nth-child(5),.rgs-scroll td:nth-child(5){width:10%;text-align:right}.rgs-scroll th:nth-child(6),.rgs-scroll td:nth-child(6){width:12%;text-align:right}.rgs-scroll th{color:var(--text-dim);font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.04em}.rgs-scroll tbody tr:last-child td{border-bottom:0}.rgs-scroll tbody tr:hover{background:var(--card-hover,var(--panel))}.rgs-scroll tbody tr.rgs-leading{background:color-mix(in srgb,var(--gold,#d4a017) 8%,transparent)}" +
    ".rgs-table-no-games .rgs-scroll th:nth-child(2),.rgs-table-no-games .rgs-scroll td:nth-child(2){width:24%}.rgs-table-no-games .rgs-scroll th:nth-child(3),.rgs-table-no-games .rgs-scroll td:nth-child(3){width:24%}.rgs-table-no-games .rgs-scroll th:nth-child(4),.rgs-table-no-games .rgs-scroll td:nth-child(4){width:20%}.rgs-table-no-games .rgs-scroll th:nth-child(5),.rgs-table-no-games .rgs-scroll td:nth-child(5){width:12%;text-align:right}" +
    ".rgs-rank{width:42px;color:var(--text-dim);font-size:15px}.rgs-rank span{display:inline-flex;align-items:center;justify-content:center;min-width:28px;height:28px;border-radius:5px;background:var(--panel);font-size:15px;font-weight:900}.rgs-leading .rgs-rank span{color:var(--gold,#d4a017)}.rgs-player{font-size:15px;font-weight:800}.rgs-games{color:var(--text-dim);font-size:15px;text-align:right!important}.rgs-value,.rgs-stat-head{text-align:right!important;font-size:15px;font-weight:900}.rgs-dim,.rgs-empty{color:var(--text-dim)}.rgs-empty{padding:34px 16px;text-align:center;font-size:var(--f-small,13px)}.rgs-foot{padding:9px 16px;color:var(--text-dim);font-size:var(--f-tiny,11px);border-top:1px solid var(--rgs-line)}" +
    ".rgs-player-search{margin-top:12px}.rgs-search-bar{box-sizing:border-box;display:flex;flex-direction:column;gap:6px;padding:12px 16px;background:var(--panel-2);border-top:3px solid var(--accent)}.rgs-search-bar label,.rgs-search-label{color:var(--text-dim);font-size:var(--f-tiny,11px);font-weight:900;text-transform:uppercase;letter-spacing:.08em}.rgs-search-bar input{box-sizing:border-box;width:100%;padding:11px 13px;border:1px solid var(--rgs-line);background:var(--ground,#081322);color:var(--text);font:inherit;font-size:var(--f-body,14px)}.rgs-search-bar input:focus{outline:none;border-color:var(--accent);box-shadow:none}" +
    ".rgs-player-layout{display:grid;grid-template-columns:minmax(220px,280px) minmax(0,1fr);gap:12px;margin-top:12px}.rgs-player-list{min-height:320px;padding:10px;background:var(--panel-2);border-top:3px solid var(--accent);border-radius:6px}.rgs-search-label{margin:2px 4px 8px}.rgs-player-result{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px;padding:9px 10px;border:0;border-radius:6px;background:var(--rule);color:var(--text);font:inherit;text-align:left;cursor:pointer;transform-origin:center;transition:transform .18s cubic-bezier(.22,.75,.32,1),background .18s ease,box-shadow .18s ease}.rgs-player-result:hover,.rgs-player-result.active{background:var(--accent);color:var(--accent-ink,#081322)}.rgs-player-result:hover{transform:scale(1.012);box-shadow:0 4px 14px rgba(0,0,0,.12)}.rgs-player-result span{display:flex;flex-direction:column;min-width:0}.rgs-player-result b{font-size:var(--f-small,13px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rgs-player-result small{color:var(--text-dim);font-size:var(--f-tiny,11px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rgs-player-result.active small,.rgs-player-result:hover small{color:inherit;opacity:.75}.rgs-player-result em{font-style:normal;font-size:var(--f-sub,18px);font-weight:900}.rgs-search-empty{padding:24px 8px;color:var(--text-dim);font-size:var(--f-small,13px)}" +
    ".rgs-player-detail{min-height:320px;background:var(--panel-2);border-top:3px solid var(--accent);overflow:hidden}.rgs-player-profile{position:relative;display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:16px;border-bottom:1px solid var(--rgs-line);text-align:left}.rgs-player-identity{display:flex;flex-direction:column;align-items:flex-start;min-width:220px}.rgs-player-profile h2{margin:7px 0 4px;font-size:var(--f-screen,28px);line-height:1}.rgs-player-profile p{margin:4px 0 0;color:var(--text-dim);font-size:var(--f-small,13px)}.rgs-player-portrait{height:72px;display:flex;align-items:center;justify-content:flex-start}.rgs-player-portrait .chat-face,.rgs-player-portrait .face{width:72px!important;height:72px!important}.rgs-player-portrait-fallback{width:72px;height:72px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:linear-gradient(135deg,var(--rule),var(--panel));border:2px solid var(--rgs-line);color:var(--text);font-size:24px;font-weight:900}.rgs-player-achievements{width:280px;max-width:45%;margin-right:88px;margin-top:4px}.rgs-player-achievements>span{display:block;color:var(--text-dim);font-size:var(--f-tiny,11px);font-weight:900;text-transform:uppercase;letter-spacing:.08em}.rgs-player-achievements>div{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.rgs-achievement{padding:5px 8px;border-radius:5px;background:var(--rule);color:var(--text);font-size:10px;font-weight:800}.rgs-no-achievements{color:var(--text-dim);font-size:11px}.rgs-player-rating{position:absolute;right:16px;top:16px;display:flex;flex-direction:column;align-items:flex-end}.rgs-player-rating span{color:var(--text-dim);font-size:var(--f-tiny,11px);font-weight:900;text-transform:uppercase}.rgs-player-rating b{font-size:clamp(34px,5vw,64px);line-height:1}.rgs-recorded{color:var(--accent)}.rgs-estimated{color:var(--gold,#d4a017)}" +
    ".rgs-player-profile{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(220px,1fr) auto;align-items:center;gap:20px;min-height:150px}.rgs-player-identity{display:flex;flex-direction:row;align-items:center;gap:16px;min-width:0}.rgs-player-copy{min-width:0}.rgs-player-copy .rgs-kicker{margin-bottom:8px}.rgs-player-copy h2{margin:0 0 12px;overflow-wrap:anywhere}.rgs-player-meta{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.rgs-player-age,.rgs-player-club{min-height:42px;display:flex;align-items:center;gap:9px;padding:6px 10px;border-radius:6px;background:var(--rule)}.rgs-player-age{flex-direction:column;align-items:flex-start;justify-content:center;gap:1px}.rgs-player-age b{color:var(--text-dim);font-size:9px;letter-spacing:.07em}.rgs-player-age strong{font-size:14px}.rgs-player-club>span:last-child{display:flex;flex-direction:column;min-width:0}.rgs-player-club b{max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}.rgs-player-club small{color:var(--text-dim);font-size:10px}.rgs-player-club-crest{display:flex;align-items:center;justify-content:center;flex:0 0 30px;width:30px;height:30px}.rgs-player-club-crest .crest{width:30px;height:30px}.rgs-player-achievements{width:auto;max-width:none;margin:0}.rgs-player-rating{position:static;align-self:start;padding:0 0 0 6px}.rgs-player-rating b{font-size:clamp(40px,5vw,58px)}" +
    ".rgs-player-profile{grid-template-areas:'head head head' 'identity achievements rating';grid-template-rows:auto 1fr;align-items:start;padding-top:16px}.rgs-profile-headings{grid-area:head;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(220px,1fr) auto;align-items:center;gap:20px}.rgs-profile-headings .rgs-kicker{margin:0}.rgs-profile-section-label{color:var(--text-dim);font-size:var(--f-tiny,11px);font-weight:900;letter-spacing:.08em;text-transform:uppercase}.rgs-rating-label{text-align:right}.rgs-player-identity{grid-area:identity}.rgs-player-achievements{grid-area:achievements;display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));grid-auto-rows:minmax(42px,auto);align-content:start;gap:7px;min-width:0;max-height:170px;overflow-y:auto;padding-right:6px;scrollbar-width:thin;scrollbar-color:var(--text-dim) transparent}.rgs-player-achievements:focus{outline:2px solid var(--accent);outline-offset:2px}.rgs-player-achievements::-webkit-scrollbar{width:6px}.rgs-player-achievements::-webkit-scrollbar-thumb{border-radius:6px;background:var(--text-dim)}.rgs-player-achievements::-webkit-scrollbar-track{background:transparent}.rgs-player-achievements>.rgs-achievement{display:flex;color:var(--text);font-size:10px;font-weight:400}.rgs-achievement{flex-direction:column;justify-content:center;min-height:42px;padding:7px 9px;border-left:2px solid var(--accent);border-radius:4px;background:var(--rule);line-height:1.2}.rgs-achievement b{font-size:10px;font-weight:900;overflow-wrap:anywhere}.rgs-achievement small{margin-top:4px;color:var(--text-dim);font-size:9px;line-height:1.3;overflow-wrap:anywhere}.rgs-player-rating{grid-area:rating;align-self:start}.rgs-player-rating b{font-size:clamp(40px,5vw,58px);line-height:1}" +
    ".rgs-player-identity{display:grid;grid-template-columns:84px minmax(0,1fr);grid-template-rows:84px auto;align-items:center;gap:12px 16px}.rgs-player-portrait{grid-column:1;grid-row:1;width:84px;height:84px}.rgs-player-portrait .chat-face,.rgs-player-portrait .face,.rgs-player-portrait-fallback{width:84px!important;height:84px!important}.rgs-player-portrait-fallback{font-size:28px}.rgs-player-copy{grid-column:2;grid-row:1}.rgs-player-copy h2{margin:0;font-size:clamp(30px,3.8vw,40px);line-height:1.05}.rgs-player-meta{grid-column:1/-1;grid-row:2;justify-content:flex-start;gap:10px}.rgs-player-club{max-width:calc(100% - 58px)}.rgs-player-club b{max-width:180px}" +
    ".rgs-player-identity{align-self:stretch;grid-template-columns:112px minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;height:100%;gap:12px 18px}.rgs-player-portrait{width:112px;height:112px}.rgs-player-portrait .chat-face,.rgs-player-portrait .face,.rgs-player-portrait-fallback{width:112px!important;height:112px!important}.rgs-player-portrait-fallback{font-size:34px}.rgs-player-copy h2{font-size:clamp(38px,4.4vw,50px)}.rgs-player-meta{align-self:end}" +
    ".rgs-player-portrait-photo{display:block;width:112px;height:112px;overflow:hidden;border-radius:50%;background:var(--rule)}.rgs-player-portrait-photo img{display:block;width:100%;height:100%;object-fit:cover}" +
    ".rgs-stat-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:12px 16px}.rgs-stat-card{display:flex;flex-direction:column;min-height:68px;padding:10px;border:0;border-radius:6px;background:var(--rule);color:var(--text);font:inherit;text-align:left;cursor:pointer;transform-origin:center;transition:transform .18s cubic-bezier(.22,.75,.32,1),background .18s ease,box-shadow .18s ease}.rgs-stat-card:hover,.rgs-stat-card.active{background:var(--panel);box-shadow:0 5px 16px rgba(0,0,0,.12)}.rgs-stat-card:hover{transform:scale(1.018)}.rgs-stat-card.active{box-shadow:inset 0 3px 0 var(--accent)}.rgs-stat-card span{color:var(--text-dim);font-size:var(--f-tiny,11px);font-weight:900;text-transform:uppercase}.rgs-stat-card b{font-size:var(--f-screen,28px);line-height:1.15}.rgs-stat-card small{margin-top:auto;color:var(--accent);font-size:var(--f-tiny,11px)}.rgs-player-placeholder{display:flex;flex-direction:column;justify-content:center;padding:16px}.rgs-player-placeholder h2{margin:8px 0 4px}.rgs-player-placeholder p{margin:0;color:var(--text-dim)}" +
    ".rgs-search-layout{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:12px;align-items:start}.rgs-search-leaderboard .rgs-table-wrap{margin-top:12px}.rgs-search-results .rgs-player-search{margin-top:12px}.rgs-search-results .rgs-player-list{max-height:calc(100vh - 330px);min-height:320px;overflow-y:auto}.rgs-scroll{max-height:calc(100vh - 330px)}.rgs-clickable-row{cursor:pointer;transform-origin:center;transition:transform .18s cubic-bezier(.22,.75,.32,1),background .18s ease,box-shadow .18s ease}.rgs-clickable-row:hover{background:var(--card-hover,var(--panel));transform:scale(1.006);box-shadow:0 4px 14px rgba(0,0,0,.12);position:relative;z-index:2}.rgs-clickable-row:focus{outline:none}" +
    ".rgs-tabs .rgs-inline-search{margin-left:auto;display:flex;align-items:center;gap:0;min-width:360px;max-width:420px;height:38px}.rgs-inline-label{flex:0 0 132px;height:38px;display:flex;align-items:center;justify-content:center;background:var(--accent);color:var(--accent-ink,#081322);font-size:var(--f-small,13px);font-weight:900;text-transform:uppercase;letter-spacing:.04em;clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)}.rgs-inline-search input{box-sizing:border-box;flex:1 1 auto;min-width:180px;height:38px;margin-left:-7px;padding:8px 18px 8px 20px;border:1px solid var(--rgs-line);background:var(--panel-2);color:var(--text);font:inherit;font-size:var(--f-small,13px);clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)}.rgs-inline-search input:focus{outline:none;border-color:var(--accent);box-shadow:none;background:var(--panel)}.rgs-inline-search input::placeholder{color:var(--text-dim)}.rgs-search-layout-empty{grid-template-columns:minmax(0,1fr)}" +
    "@keyframes rgsContentIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@keyframes rgsSearchIn{from{opacity:0;transform:translateX(10px) scale(.985)}to{opacity:1;transform:translateX(0) scale(1)}}@keyframes rgsModalIn{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}" +
    ".rgs-table-wrap{animation:rgsContentIn .22s ease-out both}.rgs-search-layout{transition:grid-template-columns .28s ease,opacity .22s ease}.rgs-search-layout-empty{animation:rgsContentIn .22s ease-out both}.rgs-search-results{animation:rgsSearchIn .24s cubic-bezier(.22,.75,.32,1) both}.rgs-player-list{animation:rgsSearchIn .24s cubic-bezier(.22,.75,.32,1) both}.rgs-player-modal{animation:rgsModalIn .22s ease-out both}" +
    ".rgs-scroll th:nth-child(1){text-align:center!important}.rgs-scroll th:nth-child(2),.rgs-scroll th:nth-child(3),.rgs-scroll th:nth-child(4){text-align:left!important}.rgs-scroll th:nth-child(5),.rgs-scroll th:nth-child(6){text-align:right!important}.rgs-scroll td.rgs-rank{text-align:center}.rgs-scroll td.rgs-player{text-align:left}.rgs-club-cell{display:flex;align-items:center;justify-content:flex-start;gap:7px;min-width:0}.rgs-club-cell .crest{width:26px;height:26px;flex:0 0 26px}.rgs-club-cell span{overflow:hidden;text-overflow:ellipsis}" +
    "@media(prefers-reduced-motion:reduce){.rgs-table-wrap,.rgs-search-layout-empty,.rgs-search-results,.rgs-player-list,.rgs-player-modal{animation:none!important}.rgs-search-layout{transition:none}}" +
    ".rgs-profile-chart{height:260px;margin:12px 16px 8px;padding:12px 14px 8px;border-radius:6px;background:var(--rule);overflow:hidden}.rgs-chart-title{color:var(--text-dim);font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:.08em}.rgs-chart-bars{height:220px;display:flex;align-items:flex-end;justify-content:flex-start;gap:6px;padding-top:8px}.rgs-chart-column{height:100%;flex:0 0 46px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}.rgs-chart-track{position:relative;width:46px;height:176px;display:flex;align-items:flex-end;border-bottom:1px solid var(--rgs-line)}.rgs-chart-bar{position:relative;width:46px;min-height:2px;border-radius:5px 5px 0 0;background:linear-gradient(180deg,var(--accent),color-mix(in srgb,var(--accent) 55%,var(--panel)));transform-origin:bottom;animation:rgsBarRise .42s cubic-bezier(.22,.75,.32,1) both}.rgs-chart-value{position:absolute;left:50%;top:-24px;transform:translateX(-50%);color:var(--text);font-size:14px;font-weight:900;line-height:1;white-space:nowrap}.rgs-chart-label{height:18px;margin-top:4px;color:var(--text-dim);font-size:9px;white-space:nowrap}" +
    ".rgs-modal-backdrop{position:fixed;z-index:2147483000;inset:0;display:flex!important;align-items:center!important;justify-content:center!important;padding:24px;background:rgba(3,10,22,.72);backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px)}.rgs-player-modal{position:relative;width:min(760px,calc(100vw - 48px));max-height:calc(100vh - 48px);overflow:auto;border-radius:6px;background:var(--panel-2);border-top:3px solid var(--accent);box-shadow:0 18px 55px rgba(0,0,0,.45)}.rgs-modal-accent{height:18px;border-bottom:1px solid var(--rgs-line)}.rgs-modal-close{display:block;width:calc(100% - 32px);margin:0 16px 16px;padding:10px;border:0;border-radius:6px;background:var(--accent);color:var(--accent-ink,#081322);font:inherit;font-weight:900;text-transform:uppercase;letter-spacing:.06em;cursor:pointer}" +
    "@keyframes rgsBarRise{from{transform:scaleY(.05);opacity:.25}to{transform:scaleY(1);opacity:1}}" +
    ".rgs-page,.rgs-page *{border-color:var(--rgs-line)!important}.rgs-tabs,.rgs-table-wrap{box-shadow:none!important;outline:none!important}.rgs-tabs{border:0!important;border-top:3px solid var(--accent)!important}.rgs-table-wrap{border:0!important;border-top:3px solid var(--accent)!important}" +
    ".rgs-page button:focus,.rgs-page button:focus-visible,.rgs-page select:focus,.rgs-page select:focus-visible{outline:none!important;border-color:var(--accent)!important;box-shadow:none!important}" +
    "@media(max-width:1000px){.rgs-search-layout{grid-template-columns:minmax(0,1fr) 300px}.rgs-scroll{max-height:520px}.rgs-search-results .rgs-player-list{max-height:520px}}@media(max-width:850px){.rgs-header{align-items:flex-start;flex-direction:column}.rgs-controls{justify-content:flex-start}.rgs-search-layout{grid-template-columns:1fr}.rgs-search-results .rgs-player-list{max-height:280px}.rgs-scroll{max-height:520px}.rgs-stat-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.rgs-tabs{flex-wrap:wrap}.rgs-tabs .rgs-inline-search{order:2;width:100%;min-width:0;max-width:none;margin:4px 0 0}}@media(max-width:700px){.rgs-player-profile{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;grid-template-areas:'head head head' 'identity identity identity' 'achievements achievements rating';gap:14px}.rgs-profile-headings{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:10px}.rgs-player-identity{grid-column:auto;grid-template-columns:84px minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}.rgs-player-copy h2{font-size:clamp(30px,5vw,40px)}.rgs-player-portrait{flex:0 0 84px;width:84px;height:84px}.rgs-player-portrait .chat-face,.rgs-player-portrait .face,.rgs-player-portrait-fallback,.rgs-player-portrait-photo{width:84px!important;height:84px!important}.rgs-player-portrait-fallback{font-size:28px}}@media(max-width:600px){.rgs-page{padding:14px}.rgs-controls{gap:10px}.rgs-control select{min-width:130px}.rgs-player-layout{grid-template-columns:1fr}.rgs-player-list{min-height:0;max-height:220px;overflow:auto}.rgs-player-detail{min-height:280px}.rgs-modal-backdrop{padding:12px}.rgs-player-modal{width:calc(100vw - 24px)}}";
  document.head.appendChild(style);

  document.addEventListener("click", function (event) {
    if (event.target && event.target.classList && event.target.classList.contains("rgs-modal-backdrop")) {
      if (view.playerModalId != null) {
        view.playerModalId = null;
        render();
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    var button = event.target && event.target.closest
      ? event.target.closest("[data-rgs-scale],[data-rgs-period],[data-rgs-metric],[data-rgs-search],[data-rgs-player],[data-rgs-profile-stat]")
      : null;
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();
    var changed = false;
    if (button.hasAttribute("data-rgs-profile-stat")) {
      var profileMetric = button.getAttribute("data-rgs-profile-stat");
      if (view.profileMetric !== profileMetric) changed = true;
      view.profileMetric = profileMetric;
    } else if (button.hasAttribute("data-rgs-player")) {
      var playerId = button.getAttribute("data-rgs-player");
      if (view.playerModalId == null || String(view.playerModalId) !== String(playerId)) changed = true;
      view.playerId = playerId;
      view.playerModalId = playerId;
    } else if (button.hasAttribute("data-rgs-search")) {
      if (view.mode !== "search") changed = true;
      view.mode = "search";
    } else if (button.hasAttribute("data-rgs-metric")) {
      var metricKey = button.getAttribute("data-rgs-metric");
      if (view.mode !== "leaderboard" || view.metric !== metricKey) changed = true;
      view.mode = "leaderboard";
      view.metric = metricKey;
    }
    if (button.hasAttribute("data-rgs-period")) {
      var period = button.getAttribute("data-rgs-period");
      if (view.period !== period) changed = true;
      view.period = period;
    }
    if (button.hasAttribute("data-rgs-scale")) {
      var scale = button.getAttribute("data-rgs-scale");
      if (view.scale !== scale) changed = true;
      view.scale = scale;
    }
    if (changed) render();
  }, true);

  document.addEventListener("input", function (event) {
    var input = event.target;
    if (!input || !input.hasAttribute || !input.hasAttribute("data-rgs-player-search")) return;
    var wasEmpty = !String(view.playerQuery || "").trim();
    view.playerQuery = input.value;
    var isEmpty = !String(view.playerQuery || "").trim();
    view.mode = isEmpty ? "leaderboard" : "search";
    view.playerId = null;
    view.playerModalId = null;

    if (wasEmpty === isEmpty && !isEmpty) {
      var state = career();
      if (state) {
        var teams = buildTeams(state);
        var regions = state.regions || [];
        var regionNames = Object.create(null);
        regions.forEach(function (region) {
          if (region && region.id) regionNames[region.id] = region.name || region.short || region.id;
        });
        var list = document.querySelector(".rgs-search-results .rgs-player-list");
        if (list) list.innerHTML = playerListInnerHtml(state, teams, regionNames);
      }
      return;
    }

    render();
    var next = document.querySelector("#rgs-player-search");
    if (next) {
      next.focus();
      var end = next.value.length;
      if (next.setSelectionRange) next.setSelectionRange(end, end);
    }
  }, true);

  document.addEventListener("keydown", function (event) {
    var row = event.target && event.target.closest ? event.target.closest(".rgs-clickable-row") : null;
    if (row && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      view.playerModalId = row.getAttribute("data-rgs-player");
      render();
    }
  }, true);

  document.addEventListener("change", function (event) {
    var select = event.target;
    if (!select || !select.hasAttribute) return;
    if (select.hasAttribute("data-rgs-region")) view.region = select.value;
    else if (select.hasAttribute("data-rgs-period")) view.period = select.value;
    else return;
    render();
  }, true);

  try {
    var previousDoctorHtml = doctorHtml;
    doctorHtml = function () {
      var html = previousDoctorHtml.apply(this, arguments);
      if (typeof html !== "string") return html;
      var marker = html.indexOf('data-action="beta-update-check"');
      if (marker < 0) return html;
      var at = html.lastIndexOf('<section class="doc-section">', marker);
      if (at < 0) return html;
      return html.slice(0, at) + setupSectionHtml() + html.slice(at);
    };
  } catch (error) {}

  document.addEventListener("click", async function (event) {
    var statsButton = event.target && event.target.closest
      ? event.target.closest('[data-action="toggle-experimental-global-stats"]')
      : null;
    var imagesButton = event.target && event.target.closest
      ? event.target.closest('[data-action="toggle-cross-regional-player-images"]')
      : null;
    if ((!statsButton && !imagesButton) || !hubPlus) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      if (imagesButton) {
        var imageResult = await hubPlus.call(ID, "set-player-images-enabled", {
          enabled: !playerImagesEnabled()
        });
        if (imageResult && imageResult.ok) {
          if (imageResult.snapshot) S = imageResult.snapshot;
          else if (S) S.crossRegionalPlayerImagesEnabled = !!imageResult.enabled;
          if (imageResult.warning && typeof showToast === "function") {
            showToast(text(imageResult.warning), "error");
          }
          render();
        } else if (typeof showToast === "function") {
          showToast(text("Could not change the RLCH Player Images setting."), "error");
        }
        return;
      }
      var result = await hubPlus.call(ID, "set-enabled", { enabled: !enabled() });
      if (result && result.ok) {
        if (result.snapshot) S = result.snapshot;
        else if (S) S.globalExperimentalStatsEnabled = !!result.enabled;
        if (result.enabled) {
          try { await hubPlus.call("rlch-global-stats-sync", "set-enabled", { enabled: false }); } catch (error) {}
        }
        render();
      } else if (typeof showToast === "function") {
        showToast(text("Could not change the Cross Regional Stats setting."), "error");
      }
    } catch (error) {
      if (typeof showToast === "function") {
        showToast(text(imagesButton
          ? "Could not change the RLCH Player Images setting."
          : "Could not change the Cross Regional Stats setting."), "error");
      }
    }
  }, true);
})();
