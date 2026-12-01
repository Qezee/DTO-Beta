// The Circle, the multiplayer mode's match rules (2026-11-30, brief v4.83 section 4, the-circle-build-plan.md C1, R2068 to R2087).
// Pure: no DOM, no Three.js. The match layer: who is in, teams, score, kill credit, spawns, respawn timers, the clock and the win.
// The game (circle.js, game.js) feeds it events and draws what it returns; online play later puts a network under this layer.
//
// CircleRules.create(C, o, rand)        a match. o = { mode: 'ffa' | 'boarding', bots: bool, difficulty, friendlyFire: bool,
//                                        team: 'marines' | 'raiders' (yours, boarding), name: 'YOU',
//                                        spectate: bool (BigScreen, 2026-11-30: no seat for you, bots fill every seat; m.watch) }
// CircleRules.kill(m, C, victimId, killerId, weapon)  a death: score, deaths, the kill feed line, the respawn timer, the win.
//                                        killerId null / the victim = a self kill (C.selfKillScore); a teammate = C.teamKillScore.
//                                        Returns { feed: { killer, victim, weapon, self, team }, over: bool }
// CircleRules.step(m, C, dt)            the clock and respawn timers. Returns { respawn: [ids ready to come back], over: bool }
// CircleRules.canHurt(m, aId, bId)      false for a shielded bId, and for teammates with friendly fire off (your own grenade still hurts you)
// CircleRules.respawned(m, id, C)       a player is back in, with the spawn shield (C.spawn.shield s; R2104)
// CircleRules.shielded(m, id), unshield(m, id)  the spawn shield: nothing hurts a shielded player; it ends early at their first shot or throw
// CircleRules.teamScore(m, team), standings(m), winner(m, C)
// CircleRules.spawnsFor(m, spawns, id)  the spawn points this player may use (ffa: 'ffa'; boarding: their team's; none placed: all)
// CircleRules.pickSpawn(m, C, spawns, id, at, rand)  at: { id: { x, z, alive } }. The free spawn farthest from the nearest living
//                                        enemy (teammates do not count as enemies); a spawn with anyone within C.spawn.blockRadius is skipped
// CircleRules.spreadSpot(sp, at, C, id, ok)  C4: a spot at or around one spawn marker, clear of everyone (C.spawn.spread):
//                                        rings of slots around it, the first one nobody stands within personGap of and ok(x, z) allows
//                                        (the game: on the marker's floor plan, not in a prop). None free: the marker itself.
// CircleRules.board(m, C)              C5: the scoreboard: { groups: [{ team, score, rows: [player...] }] }, one group (team null) in
//                                        Free-For-All, one per team in the config's order in Boarding Party; rows in standings order
// CircleRules.feedLive(m, C)            C5: the kill feed lines still shown: the last C.feed.max, none older than C.feed.time s
//                                        (the feed line's weapon is a 'how' key: a weapon id, 'grenade:<type>', 'fire', 'bleed', 'fall'...)
// CircleRules.tempSpawns(spaces, n)     until Circle spawns are placed: the centres of the n biggest rooms (no airlocks, no lift cars)
var CircleRules = (function () {
  function create(C, o, rand) {
    o = o || {}; rand = rand || Math.random;
    var mode = C.modes[o.mode] ? o.mode : 'ffa', M = C.modes[mode];
    var m = { mode: mode, time: 0, over: false, winner: null, draw: false, friendlyFire: !!o.friendlyFire, difficulty: o.difficulty || C.difficulty,
      bots: o.bots !== false, players: [], feed: [], watch: !!o.spectate };
    var teams = M.teams, myTeam = teams ? (teams.indexOf(o.team) >= 0 ? o.team : teams[0]) : null;
    if (m.watch) m.bots = true; // BigScreen: a match of bots only, watched
    else m.players.push(player('you', o.name || 'YOU', myTeam, false));
    if (m.bots) {
      for (var i = 1; i < M.players + (m.watch ? 1 : 0); i++) {
        // boarding: fill the teams evenly, yours first counted (R2082: 4 against 4)
        var t = null;
        if (teams) { var cnt = {}; teams.forEach(function (k) { cnt[k] = 0; }); m.players.forEach(function (p) { cnt[p.team]++; }); t = teams.reduce(function (a, b) { return cnt[b] < cnt[a] ? b : a; }); } // ties: the first team
        m.players.push(player('bot' + i, 'BOT ' + i, t, true));
      }
    }
    var sh = C.spawn && C.spawn.shield || 0; m.players.forEach(function (p) { p.shieldT = sh; }); // R2104: the first spawn is shielded too
    return m;
  }
  function player(id, name, team, bot) { return { id: id, name: name, team: team, bot: bot, kills: 0, deaths: 0, alive: true, respawnT: 0, cls: null, shieldT: 0 }; }
  function get(m, id) { for (var i = 0; i < m.players.length; i++) if (m.players[i].id === id) return m.players[i]; return null; }
  function sameTeam(m, a, b) { var pa = get(m, a), pb = get(m, b); return !!(pa && pb && pa.team && pa.team === pb.team); }

  function shielded(m, id) { var p = get(m, id); return !!(p && p.alive && p.shieldT > 0); }
  function unshield(m, id) { var p = get(m, id); if (p) p.shieldT = 0; }
  function canHurt(m, aId, bId) {
    if (bId && shielded(m, bId)) return false; // R2104: the spawn shield
    if (!aId || !bId || aId === bId) return true; // your own grenade or fire hurts you
    return m.friendlyFire || !sameTeam(m, aId, bId);
  }

  function teamScore(m, team) { return m.players.reduce(function (s, p) { return s + (p.team === team ? p.kills : 0); }, 0); }
  function standings(m) {
    return m.players.slice().sort(function (a, b) { return b.kills - a.kills || a.deaths - b.deaths || (a.id === 'you' ? -1 : b.id === 'you' ? 1 : 0); });
  }
  // The leader now: a player (ffa) or a team id (boarding); null when tied at the top
  function leader(m, C) {
    var teams = C.modes[m.mode].teams;
    if (teams) {
      var sc = teams.map(function (t) { return { t: t, s: teamScore(m, t) }; }).sort(function (a, b) { return b.s - a.s; });
      return sc[0].s > sc[1].s ? sc[0].t : null;
    }
    var st = standings(m);
    return st.length > 1 && st[0].kills === st[1].kills ? null : st[0].id;
  }
  function reached(m, C) {
    var M = C.modes[m.mode];
    if (M.teams) return M.teams.filter(function (t) { return teamScore(m, t) >= M.killsToWin; })[0] || null;
    var p = m.players.filter(function (q) { return q.kills >= M.killsToWin; })[0];
    return p ? p.id : null;
  }
  function end(m, w) { m.over = true; m.winner = w; m.draw = !w; }
  function winner(m) { return m.over ? m.winner : null; }

  function kill(m, C, victimId, killerId, weapon) {
    var v = get(m, victimId); if (!v || m.over || !v.alive) return { feed: null, over: m.over };
    var self = !killerId || killerId === victimId, k = self ? null : get(m, killerId), team = !self && sameTeam(m, killerId, victimId);
    v.deaths++; v.alive = false; v.respawnT = C.respawnWait;
    if (self) v.kills += C.selfKillScore;
    else if (k) k.kills += team ? C.teamKillScore : 1;
    var feed = { killer: self ? null : killerId, victim: victimId, weapon: weapon || null, self: self, team: team, t: m.time };
    m.feed.push(feed);
    var w = reached(m, C); if (w) end(m, w);
    return { feed: feed, over: m.over };
  }

  function step(m, C, dt) {
    var out = { respawn: [], over: false };
    if (m.over) { out.over = true; return out; }
    m.time += dt;
    m.players.forEach(function (p) {
      if (p.alive) { if (p.shieldT > 0) p.shieldT = Math.max(0, p.shieldT - dt); return; }
      p.respawnT = Math.max(0, p.respawnT - dt);
      if (p.respawnT <= 0) out.respawn.push(p.id);
    });
    if (m.time >= C.timeLimit) end(m, leader(m, C)); // R2087: most kills wins, a tie is a draw
    out.over = m.over;
    return out;
  }
  function respawned(m, id, C) { var p = get(m, id); if (p) { p.alive = true; p.respawnT = 0; p.shieldT = C && C.spawn && C.spawn.shield || 0; } }

  function spawnsFor(m, spawns, id) {
    var p = get(m, id), want = m.mode === 'ffa' ? 'ffa' : p && p.team;
    var own = (spawns || []).filter(function (s) { return s.team === want; });
    return own.length ? own : (spawns || []).slice(); // none placed for this use: any
  }
  function pickSpawn(m, C, spawns, id, at, rand) {
    rand = rand || Math.random;
    var list = spawnsFor(m, spawns, id); if (!list.length) return null;
    var others = Object.keys(at || {}).filter(function (k) { return k !== id && at[k] && at[k].alive !== false; });
    var enemies = others.filter(function (k) { return m.mode === 'ffa' || !sameTeam(m, id, k); });
    function near(s, ids) { return ids.reduce(function (d, k) { return Math.min(d, Math.hypot(at[k].x - s.x, at[k].z - s.z)); }, Infinity); }
    var free = list.filter(function (s) { return near(s, others) > C.spawn.blockRadius; });
    var pool = free.length ? free : list;
    if (!enemies.length) return pool[Math.floor(rand() * pool.length) % pool.length];
    var best = null, bd = -1;
    pool.forEach(function (s) { var d = near(s, enemies); if (d > bd + 1e-6 || (Math.abs(d - bd) <= 1e-6 && rand() < 0.5)) { bd = d; best = s; } });
    return best;
  }

  // C4 (2026-11-30): Boarding Party puts a whole team on one marker (Laurent placed one per team): each one gets its own spot around it
  function spreadSpot(sp, at, C, id, ok) {
    var S = C.spawn.spread, gap2 = S.personGap * S.personGap, others = Object.keys(at || {}).filter(function (k) { return k !== id && at[k] && at[k].alive !== false; });
    function clear(x, z) { return others.every(function (k) { var dx = at[k].x - x, dz = at[k].z - z; return dx * dx + dz * dz >= gap2; }) && (!ok || ok(x, z)); }
    for (var r = 0; r < S.rings.length; r++) {
      var rad = S.rings[r], n = rad > 0 ? S.slots[r] : 1, a0 = (sp.yaw || 0) + r * 0.5;
      for (var i = 0; i < n; i++) {
        var a = a0 + i * 2 * Math.PI / n, x = sp.x + Math.sin(a) * rad, z = sp.z + Math.cos(a) * rad;
        if (clear(x, z)) return { x: x, z: z, yaw: sp.yaw || 0, floor: sp.floor, id: sp.id, spread: r > 0 };
      }
    }
    return { x: sp.x, z: sp.z, yaw: sp.yaw || 0, floor: sp.floor, id: sp.id, spread: false };
  }

  // C5 (2026-11-30): the Tab scoreboard and the end table (R2081: a must)
  function board(m, C) {
    var teams = C.modes[m.mode].teams, st = standings(m);
    if (!teams) return { groups: [{ team: null, score: null, rows: st }] };
    return { groups: teams.map(function (t) { return { team: t, score: teamScore(m, t), rows: st.filter(function (p) { return p.team === t; }) }; }) };
  }
  function feedLive(m, C) {
    var F = C.feed || { max: 5, time: 6 };
    return m.feed.filter(function (l) { return m.time - l.t <= F.time; }).slice(-F.max);
  }

  function tempSpawns(spaces, n) {
    return (spaces || []).filter(function (s) { return s.kind !== 'airlock' && s.kind !== 'elevator' && isFinite(s.x0) && isFinite(s.x1); })
      .map(function (s) { return { s: s, a: (s.x1 - s.x0) * (s.z1 - s.z0) }; })
      .sort(function (a, b) { return b.a - a.a; }).slice(0, n)
      .map(function (q, i) { return { id: 'temp' + (i + 1), team: 'any', temp: true, x: (q.s.x0 + q.s.x1) / 2, z: (q.s.z0 + q.s.z1) / 2, yaw: 0, space: q.s.id }; });
  }

  // 2026-12-01 (Laurent): an attachment of a rarity in CC.noAttachRarities (Epic, Prime) is never used in The Circle
  function attachOk(CC, rarity) { return (CC.noAttachRarities || []).indexOf(rarity) < 0; }

  return { create: create, get: get, kill: kill, step: step, canHurt: canHurt, respawned: respawned, shielded: shielded, unshield: unshield, teamScore: teamScore, standings: standings,
    leader: leader, winner: winner, spawnsFor: spawnsFor, pickSpawn: pickSpawn, spreadSpot: spreadSpot, board: board, feedLive: feedLive, tempSpawns: tempSpawns, attachOk: attachOk };
})();
if (typeof module !== 'undefined') module.exports = CircleRules;
