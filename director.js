// Intensity Director runtime (R356, milestone D1): owns the phase machine for a run, shows it in the debug panel and
// keeps the raid log, runs the Astropod levers (D3) and the extraction countdown (D4). ?director=off turns it off; ?seed=N replays.
var Director = (function () {
  var tr = { time: {}, dmg: {}, lastHp: null, marks: [], peakHp: [] }, pullT = 0, st = null, on = true, seed = 0, meta = {}, noises = [], distT = 0, dist = 0;

  function fromAddress() {
    var s = typeof location !== 'undefined' ? location.search : '';
    on = CONFIG.director.enabled && !/[?&]director=off/.test(s);
    var m = /[?&]seed=(\d+)/.exec(s);
    return m ? parseInt(m[1], 10) : null;
  }
  var urlSeed = fromAddress();

  // A new run: a fresh seed (or the ?seed=N one, or opts.seed) so the whole phase run can be replayed
  function reset(opts) {
    on = CONFIG.director.enabled && !/[?&]director=off/.test(typeof location !== 'undefined' ? location.search : '');
    seed = opts && opts.seed != null ? opts.seed : urlSeed != null ? urlSeed : Math.floor(Math.random() * 4294967295) + 1;
    meta = { map: (typeof MapLoader !== 'undefined' && MapLoader.loaded()) || 'cycle1 ship' };
    var rm = /[?&]raid=(\w+)/.exec(typeof location !== 'undefined' ? location.search : '');
    st = DirectorRules.create(CONFIG.director, seed, opts && opts.raid ? opts.raid : rm ? rm[1] : null);
    noises = []; distT = 0; dist = 0; pullT = 0;
    tr = { time: {}, dmg: {}, lastHp: null, marks: [], peakHp: [] };
  }

  // The player made a noise of this radius (Heat reads it); called from the game's onNoise
  function noise(radius) { if (on && st && radius > 0) noises.push(radius); }

  // Walking distance from the player to the airlock, refreshed once a second
  function airlockDist(dt, player) {
    distT -= dt;
    if (distT > 0) return dist;
    distT = 1;
    var ps = LevelGraph.spaceAt(LEVEL, player.x, player.z), al = LEVEL.spaces.filter(function (s) { return s.kind === 'airlock'; })[0];
    // 2026-11-20 Airlock Sets: the walk to the nearest airlock of the open set (the room on the inside of its outer door)
    if (ps && LEVEL.airRoles && typeof AirlockRules !== 'undefined') {
      dist = Infinity;
      AirlockRules.openDoors(LEVEL, LEVEL.airRoles).forEach(function (d) {
        var r = LEVEL.spaces.filter(function (s) { return s.id === d.a; })[0]; if (!r) return;
        var c = SpaceShape.centre(r), v = NavRules.pathDistance(LEVEL, { x: player.x, z: player.z, space: ps.id }, { x: c.x, z: c.z, space: r.id }, null);
        if (v < dist) dist = v;
      });
      if (!isFinite(dist)) dist = 0;
      return dist;
    }
    if (!al) { // a map with no airlock space: the room with the exit door counts as the airlock
      var ex = LEVEL.doors.filter(function (d) { return d.exit; })[0];
      al = ex && LEVEL.spaces.filter(function (s) { return s.id === ex.a; })[0];
    }
    if (ps && al) dist = NavRules.pathDistance(LEVEL, { x: player.x, z: player.z, space: ps.id }, { x: SpaceShape.centre(al).x, z: SpaceShape.centre(al).z, space: al.id }, null);
    if (!isFinite(dist)) dist = 0;
    return dist;
  }

  // ctx: { chased, hp, maxHp, value (carried, by rarity), player }
  function update(dt, ctx) {
    if (!on || !st) return null;
    var ph = st.phase; tr.time[ph] = (tr.time[ph] || 0) + dt; // D7: time and damage per phase, for the run report
    if (tr.lastHp != null && ctx.hp < tr.lastHp) tr.dmg[ph] = (tr.dmg[ph] || 0) + (tr.lastHp - ctx.hp);
    tr.lastHp = ctx.hp;
    ctx.dist = airlockDist(dt, ctx.player); ctx.noises = noises; noises = [];
    return DirectorRules.step(st, dt, ctx);
  }

  // 2026-11-24 performance: walking distances from where the player stands, worked out once (NavRules.distancesFrom) and kept
  // while the player, the space and the door list stay the same (no passable test: doors open or shut do not change them)
  var fromCache = null;
  function fromPlayer(player, ps) {
    var k = fromCache;
    if (!k || k.x !== player.x || k.z !== player.z || k.space !== ps.id || k.level !== LEVEL || k.nd !== LEVEL.doors.length)
      k = fromCache = { x: player.x, z: player.z, space: ps.id, level: LEVEL, nd: LEVEL.doors.length, dist: NavRules.distancesFrom(LEVEL, { x: player.x, z: player.z, space: ps.id }, null) };
    return k.dist;
  }

  // What the spawner reads each frame (null when the director is off: the plain ramp)
  function spawnCtx(player) {
    if (!on || !st) return null;
    var plan = DirectorRules.spawnPlan(st), C = CONFIG.director.levers;
    return { pause: plan.pause, scale: plan.scale, phaseT: st.phaseT,
      near: { walk: C.nearBias.walk, target: C.nearBias.target, dist: function (sp) {
        var ps = LevelGraph.spaceAt(LEVEL, player.x, player.z); if (!ps || !sp.space) return Infinity;
        return fromPlayer(player, ps)({ x: sp.x, z: sp.z, space: sp.space }); // 2026-11-24: one search per frame, not one per spawn point
      } } };
  }

  // A Peak pulls wandering Astropods toward the player by pathing (they walk there like any wander goal; nothing is
  // spawned or moved). Goals are out of sight and 10 m+ away (DirectorRules.pullGoalOk). seen(x, y, z) is the game's sight test.
  function pull(dt, player, seen, passable) {
    if (!on || !st) return 0;
    var plan = DirectorRules.pullPlan(st);
    if (!plan) { pullT = 0; return 0; }
    pullT -= dt;
    if (pullT > 0) return 0;
    pullT = plan.every;
    var n = Astropods.pull(player, plan.count, CONFIG.director.levers.pullReach, function (g) { return DirectorRules.pullGoalOk(CONFIG, g, player, function (q) { return seen(q.x, 0.5, q.z); }); }, passable, plan.hunt);
    if (n > 0) st.log.push({ t: +st.t.toFixed(1), phase: st.phase, len: 0, reason: 'pulled ' + n + ' Astropod' + (n > 1 ? 's' : '') });
    return n;
  }

  // D8 (2026-11-27): the director tips off Pirates near you to where you are (CONFIG.director.confront.tips). playerSpace: the space you stand in.
  function confront(dt, player, playerSpace) {
    if (!on || !st || typeof Pirates === 'undefined' || !Pirates.tip) return 0;
    var due = DirectorRules.confrontStep(st, dt); if (!due) return 0;
    var K = CONFIG.director.confront, ctx = pirateCtx(player);
    var n = Pirates.tip(due.count, { player: player, space: playerSpace, fill: due.fill, reach: K.reach, steer: ctx.steer, dist: ctx.dist });
    if (n > 0) st.events.push({ t: +st.t.toFixed(1), phase: st.phase, len: 0, reason: 'tipped off ' + n + ' Pirate' + (n > 1 ? 's' : '') });
    return n;
  }

  // ---- D4: the extraction countdown ----
  // exState: null when the director is off (the game then keeps the plain 1.2 s hold), else 'idle' | 'countdown' | 'green'
  function exState() { return on && st ? DirectorRules.exState(st) : null; }
  function exLeft() { // seconds left: to the green light (countdown), or of the window (green)
    if (!on || !st) return 0;
    var X = CONFIG.director.extraction, ex = st.ex;
    return ex.state === 'countdown' ? Math.max(0, X.countdown - ex.t) : ex.state === 'green' ? Math.max(0, X.window - ex.t) : 0;
  }
  function callExtraction() { return on && st ? DirectorRules.callExtraction(st) : null; }
  // The alarm reach (m) when a blast is due this step, else 0; the game plays it and everything within reach hears it
  function takeAlarm() { var a = on && st && st.alarm ? st.alarm : 0; if (st) st.alarm = null; return a; }
  function exDone() { if (on && st && st.ex.state === 'green') st.log.push({ t: +st.t.toFixed(1), phase: 'extraction', len: 0, reason: 'extracted' }); }

  // The Pirate spawner's multipliers (null when the director is off): { rate (0 = none), first }
  // D5 adds steer(type) -> 'pull' | 'push' | null and dist(a, b): walking distance from the player's space to a point (the Pirates pick goals with them)
  function pirateCtx(player) {
    if (!on || !st) return null;
    var m = DirectorRules.raidMods(st);
    return { rate: m.pirates, first: m.pirateFirst, firstAt: m.pirateFirstAt,
      phase: st.phase, peaks: st.peaks, phaseRate: DirectorRules.pirateSpawnRate(st), // D8 (2026-11-27): the batch timer runs faster in a Peak; a Peak may bring the next batch in
      steer: function (type) { return DirectorRules.pirateSteer(st, type); },
      dist: function (pt) {
        var ps = LevelGraph.spaceAt(LEVEL, player.x, player.z); if (!ps || !pt.space) return Infinity;
        return fromPlayer(player, ps)({ x: pt.x, z: pt.z, space: pt.space });
      } };
  }

  function steerList(kind) {
    var out = ['rat', 'bandit', 'seeker', 'hunter', 'raider'].filter(function (t) { return DirectorRules.pirateSteer(st, t) === kind; });
    return out.length ? out.join(', ') : '-';
  }

  // ---- D6: atmosphere. The timers are rules; this does the work (game.js passes the sight test and the sound hooks) ----
  function mood() { return on && st ? DirectorRules.atmMood(st) : 1; }
  // hooks: { player, seen(x,y,z), failLamp(minDist, faultyShare) -> note|null, alarm(cue) -> note|null, piratesAlive }
  function atmosphere(dt, hooks) {
    if (!on || !st) return;
    var A = CONFIG.director.atmosphere;
    DirectorRules.atmosphere(st, dt, { piratesAlive: hooks.piratesAlive }).forEach(function (d) {
      var note = d.kind === 'lamp' ? hooks.failLamp(A.lamps.minDistance, A.lamps.faultyShare) : hooks.alarm(d.cue);
      DirectorRules.atmDone(st, d.kind, !!note, note);
    });
  }

  function info() {
    if (!on) return 'director OFF (plain spawn ramp)';
    if (!st) return 'director: no run';
    var left = st.ex.state !== 'idle' ? 'EXTRACTION ' + st.ex.state + ', ' + exLeft().toFixed(0) + ' s left (calls ' + st.ex.calls + ', strength ' + st.ex.intensity + ')' : st.phase === 'peak' ? 'cap in ' + Math.max(0, st.cfg.peakCap - st.phaseT).toFixed(0) + ' s, calm ' + st.calm.toFixed(0) + '/' + st.cfg.peakCalm
      : 'ends in ' + Math.max(0, st.len - st.phaseT).toFixed(0) + ' s';
    var last = st.log[st.log.length - 1];
    var rm = DirectorRules.raidMods(st);
    return 'raid ' + rm.name + (rm.swing ? ' (HOT ZONE SWING)' : '') + '  Astropods x' + rm.astro + '  Pirates x' + rm.pirates + '\n' + 'director ' + st.phase.toUpperCase() + '  ' + left + '\nTension ' + st.tension.toFixed(2) + '  (damage ' + st.dmg.toFixed(1) + (st.chased ? ', chased' : '') + ')' +
      '\nStakes  ' + st.stakes.toFixed(2) + '  (raw ' + st.stakesRaw.toFixed(1) + ': value ' + st.value + ', walk ' + st.dist.toFixed(0) + ' m)' +
      '\nHeat    ' + st.heat.toFixed(1) + (st.bank > 0 ? '  banked ' + st.bank.toFixed(1) : '') + (st.forceT >= 0 ? '  PEAK in ' + st.forceT.toFixed(0) + ' s' : '') +
      '\nPirates pull ' + steerList('pull') + ' push ' + steerList('push') + '\nseed ' + seed + '  peaks ' + st.peaks + '  last: ' + last.reason;
  }

  // D7: the player pressed J: "that spawned on me". Kept in the raid log with the phase and the run time.
  function markSpawn() {
    if (!on || !st) return false;
    var e = { t: +st.t.toFixed(1), phase: st.phase, len: 0, reason: 'PLAYER: spawned on me' };
    st.events.push(e); tr.marks.push(e); return true;
  }

  // D7: the director's part of the run report
  function report(carried, extracted) {
    if (!on || !st) return 'Director: off (plain spawn ramp)';
    var rm = DirectorRules.raidMods(st), fmt = function (o) { return ['buildup', 'peak', 'release', 'silence', 'extraction'].filter(function (k) { return o[k]; }).map(function (k) { return k + ' ' + Math.round(o[k]); }).join(', ') || '-'; };
    var ev = function (word) { return st.events.filter(function (e) { return e.reason.indexOf(word) === 0; }).length; };
    var peakDmg = (tr.dmg.peak || 0) + (tr.dmg.extraction || 0), totDmg = Object.keys(tr.dmg).reduce(function (a, k) { return a + tr.dmg[k]; }, 0);
    return ['Director: raid ' + rm.name + (rm.swing ? ' (swung to Hot Zone)' : '') + ' · seed ' + seed + ' · map ' + meta.map + ' · Peaks ' + st.peaks + ' · extraction calls ' + st.ex.calls + ' · ' + (extracted ? 'extracted' : 'not extracted') + ', carrying value ' + carried,
      'Seconds per phase: ' + fmt(tr.time) + ' · damage taken per phase (HP): ' + fmt(tr.dmg) + ' · ' + (totDmg > 0 ? Math.round(100 * peakDmg / totDmg) + '% of damage came in Peaks' : 'no damage'),
      'Atmosphere: lamps failed ' + ev('lamp') + ' · false alarms ' + ev('false alarm') + ' · Raider group pulled ' + ev('Raider') + ' times',
      'IT SPAWNED ON ME marks (J): ' + tr.marks.length + (tr.marks.length ? ' at ' + tr.marks.map(function (m) { return Math.floor(m.t / 60) + ':' + ('0' + Math.floor(m.t % 60)).slice(-2) + ' ' + m.phase; }).join(', ') : ''),
      'Phase log (copy the whole raid log with Copy raid log in the ~ panel for the exact times)'].join('\n');
  }

  function exportLog() {
    return JSON.stringify({ game: 'Despite the Odds', what: 'director raid log', seed: seed, raidType: st ? st.raid : null, map: meta.map, enabled: on, runTime: st ? +st.t.toFixed(1) : 0, log: st ? st.log : [], events: st ? st.events : [] }, null, 1);
  }

  return { confront: confront, markSpawn: markSpawn, report: report, mood: mood, atmosphere: atmosphere, pirateCtx: pirateCtx, exState: exState, exLeft: exLeft, callExtraction: callExtraction, takeAlarm: takeAlarm, exDone: exDone, reset: reset, update: update, noise: noise, spawnCtx: spawnCtx, pull: pull, info: info, exportLog: exportLog,
    on: function () { return on; }, state: function () { return st; }, seed: function () { return seed; },
    phase: function () { return st && on ? st.phase : null; },
    force: function (phase, reason) { if (st) return DirectorRules.force(st, phase, reason || 'debug button'); return null; } };
})();
