// Intensity Director, milestone D1 (R356): the phase machine, no graphics, no levers yet.
// Phases: buildup -> peak -> release -> silence -> buildup ... (extraction is called at the airlock, D4).
// Lengths are random but seeded: the same seed and the same inputs give the same run (replay).
// Only draws random numbers when a phase starts, so replay does not depend on frame rate.
var DirectorRules = (function () {
  // Small seeded random generator (mulberry32): rnd() in [0, 1)
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var NEXT = { buildup: 'peak', peak: 'release', release: 'silence', silence: 'buildup', extraction: 'release' };

  // Breathers shrink over the run: a range [startMin, startMax] easing to [endMin, endMax] over cfg.shrinkOver seconds
  function range(cfg, key, t) {
    var r = cfg[key], k = Math.min(1, t / cfg.shrinkOver);
    return [r.start[0] + (r.end[0] - r.start[0]) * k, r.start[1] + (r.end[1] - r.start[1]) * k];
  }

  function lengthFor(st, cfg, phase) {
    var r;
    if (phase === 'buildup') r = st.peaks === 0 ? cfg.firstBuildUp : cfg.buildUp;
    else if (phase === 'release') r = range(cfg, 'release', st.t);
    else if (phase === 'silence') r = range(cfg, 'silence', st.t);
    else if (phase === 'peak') return cfg.peakCap;           // a Peak ends by calm or the cap, not by a drawn length
    else return cfg.peakCap;                                  // extraction: set by D4
    return r[0] + st.rng() * (r[1] - r[0]);
  }

  // Raid type (R360): one weighted roll per run from its own seeded stream, so it never shifts the phase lengths.
  function rollRaid(cfg, seed) {
    var rng = makeRng((seed ^ 0x9E3779B9) >>> 0), keys = Object.keys(cfg.raidTypes), total = 0;
    keys.forEach(function (k) { total += cfg.raidTypes[k].weight; });
    var r = rng() * total;
    for (var i = 0; i < keys.length; i++) { r -= cfg.raidTypes[keys[i]].weight; if (r < 0) return keys[i]; }
    return keys[keys.length - 1];
  }

  function range1(r, rng) { return r[0] + rng() * (r[1] - r[0]); }

  function create(cfg, seed, raid) {
    var st = { events: [], raid: raid && cfg.raidTypes[raid] ? raid : rollRaid(cfg, seed), sur: { rng: makeRng((seed ^ 0x51ED270B) >>> 0), next: 0, until: -1 }, pr: makeRng((seed ^ 0x7F4A7C15) >>> 0), raiderPull: false, atm: { rng: makeRng((seed ^ 0x3C6EF372) >>> 0), lamp: cfg.atmosphere.lamps.first, lampN: 0, alarm: -1 }, cfg: cfg, seed: seed, rng: makeRng(seed), t: 0, phase: 'buildup', phaseT: 0, len: 0, peaks: 0, calm: 0, log: [],
      dmg: 0, lastHp: null, tension: 0, stakes: 0, stakesRaw: 0, heat: 0, bank: 0, forceT: -1, value: 0, dist: 0, chased: false,
      ex: { state: 'idle', t: 0, calls: 0, alarmT: 0, intensity: 1 }, alarm: null };
    st.len = lengthFor(st, cfg, 'buildup');
    st.sur.next = range1(cfg.surprise.every, st.sur.rng);
    st.log.push({ t: 0, phase: 'buildup', len: +st.len.toFixed(1), reason: 'start, raid type ' + cfg.raidTypes[st.raid].name });
    return st;
  }

  function enter(st, phase, reason) {
    if (st.phase === 'release' && st.bank > 0) { st.heat += st.bank; st.bank = 0; } // the banked Heat is paid out when the Release ends
    st.phase = phase; st.phaseT = 0; st.calm = 0; st.forceT = -1;
    if (phase === 'peak' || phase === 'extraction') st.peaks++;
    // D5: is the Raider group pulled toward you this Peak? Always on the Extraction peak's roll, only at high Stakes for a plain Peak. Own random stream: it never shifts the phase lengths.
    var RP = st.cfg.pirates.raiderPull;
    st.raiderPull = phase === 'extraction' ? st.pr() < RP.extraction : phase === 'peak' ? (st.stakes >= RP.stakesFrom && st.pr() < RP.peak) : false;
    if (st.raiderPull) st.events.push({ t: +st.t.toFixed(1), phase: phase, len: 0, reason: 'Raider group pulled toward the player' });
    st.len = lengthFor(st, st.cfg, phase);
    var e = { t: +st.t.toFixed(1), phase: phase, len: +st.len.toFixed(1), reason: reason };
    st.log.push(e);
    return e;
  }

  function itemValue(cfg, rarity) { return cfg.stakes.value[rarity] || 0; }
  function heatFor(cfg, radius) { return radius * cfg.heat.perMetre; }

  // What the director reads (D2). Called every step from step(); pure.
  function read(st, dt, inp) {
    var cfg = st.cfg, T = cfg.tension, S = cfg.stakes, H = cfg.heat;
    // Tension: recent damage (fades over T.decay s), how low the HP is, being chased
    var hp = inp.hp, maxHp = inp.maxHp || 100;
    if (hp != null) { if (st.lastHp != null && hp < st.lastHp) st.dmg += st.lastHp - hp; st.lastHp = hp; }
    st.dmg *= Math.exp(-dt / T.decay);
    st.chased = !!inp.chased;
    var dmgT = Math.min(1, st.dmg / (T.damageFull * maxHp)), hpT = hp != null ? Math.max(0, 1 - hp / maxHp) : 0;
    st.tension = Math.min(1, T.wDamage * dmgT + T.wHp * hpT + T.wChase * (st.chased ? 1 : 0));
    // Heat: the player's own sustained noise. Banked (no decay, paid out later) during Release.
    (inp.noises || []).forEach(function (r) { var h = heatFor(cfg, r); if (st.phase === 'release') st.bank += h; else st.heat += h; });
    if (st.phase !== 'release') st.heat = Math.max(0, st.heat - H.decay * dt);
    // Stakes: carried value + time in the raid + walking distance to the airlock + a little of the Heat
    if (inp.value != null) st.value = inp.value;
    if (inp.dist != null) st.dist = inp.dist;
    st.stakesRaw = st.value + (st.t / 60) * S.perMinute + st.dist * S.perMetre + (st.heat + st.bank) * S.heatMul;
    st.stakes = Math.min(1, st.stakesRaw / S.full);
  }

  // Advance by dt seconds. inputs: { chased, hp, maxHp, value (carried, by rarity), dist (m to the airlock), noises: [radius, ...] }.
  // Returns the log entry when the phase changed this step, else null.
  function step(st, dt, inputs) {
    var cfg = st.cfg; inputs = inputs || {};
    st.t += dt; st.phaseT += dt; st.alarm = null;
    if (cfg.raidTypes[st.raid].surprise && st.sur.until < 0 && st.t >= st.sur.next) { // Surprise Raid: a roll every 4 to 5 minutes until one hits; then Hot Zone numbers to the end of the raid, once only (R361)
      st.sur.next = st.t + range1(cfg.surprise.every, st.sur.rng);
      if (st.sur.rng() < cfg.surprise.chance) { st.sur.until = Infinity; st.events.push({ t: +st.t.toFixed(1), phase: st.phase, len: 0, reason: 'surprise: Hot Zone numbers for the rest of the raid' }); }
      else st.events.push({ t: +st.t.toFixed(1), phase: st.phase, len: 0, reason: 'surprise roll missed' });
    }
    read(st, dt, inputs);
    if (st.ex.state !== 'idle') return inputs.exHeld ? null : stepExtraction(st, dt, inputs); // 2026-11-30 (R2043): a blackout holds the countdown and the green window
    if (st.phase === 'peak') {
      st.calm = inputs.chased ? 0 : st.calm + dt;
      if (st.phaseT >= cfg.peakMin && st.calm >= cfg.peakCalm) return enter(st, 'release', 'calm for ' + cfg.peakCalm + ' s');
      if (st.phaseT >= cfg.peakMin && st.tension >= cfg.tension.cutShort) return enter(st, 'release', 'tension ' + st.tension.toFixed(2));
      if (st.phaseT >= cfg.peakCap) return enter(st, 'release', 'cap ' + cfg.peakCap + ' s');
      return null;
    }
    // Sustained noise past forceAt in Build-up brings the Peak forward (after forceDelay s); one loud act cannot
    if (st.phase === 'buildup') {
      if (st.forceT < 0 && st.heat >= cfg.heat.forceAt) st.forceT = cfg.heat.forceDelay;
      if (st.forceT >= 0) { st.forceT -= dt; if (st.forceT <= 0) { var h = st.heat; st.heat = 0; return enter(st, 'peak', 'heat ' + h.toFixed(0)); } }
    }
    // Each point of Heat shortens a Build-up or Silence by a second
    var shorten = st.phase === 'buildup' || st.phase === 'silence' ? st.heat : 0;
    if (st.phaseT + shorten >= st.len) return enter(st, NEXT[st.phase], 'length ' + st.len.toFixed(0) + ' s' + (shorten > 0.5 ? ', heat cut ' + shorten.toFixed(0) + ' s' : ''));
    return null;
  }

  // ---- D4: the extraction countdown (R356 sections 6 and 7) ----
  // idle -> (call) -> countdown -> green -> idle. The Extraction peak runs from the call until the window ends unused.
  // A call can only start from idle: there is no cancelling. Strength: 1, or cfg.extraction.emptyIntensity if empty-handed.
  function exState(st) { return st.ex.state; }
  function canExtract(st) { return st.ex.state === 'green'; }
  function alarmReach(st) { var A = st.cfg.extraction.alarmReach; return A[0] + (A[1] - A[0]) * st.stakes; }
  function callExtraction(st) {
    if (st.ex.state !== 'idle') return null;
    var X = st.cfg.extraction;
    st.ex.state = 'countdown'; st.ex.t = 0; st.ex.calls++; st.ex.alarmT = 0;
    st.ex.intensity = st.value > 0 ? 1 : X.emptyIntensity;
    return enter(st, 'extraction', 'extraction called' + (st.value > 0 ? '' : ' (empty-handed)'));
  }
  function stepExtraction(st, dt, inputs) {
    var X = st.cfg.extraction, ex = st.ex;
    ex.t += dt;
    if (ex.state === 'countdown') {
      ex.alarmT -= dt;
      if (ex.alarmT <= 0) { ex.alarmT = X.alarmEvery; st.alarm = alarmReach(st); } // heard through closed doors
      if (ex.t >= X.countdown) {
        ex.state = 'green'; ex.t = 0; ex.alarmT = 0; st.alarm = null;                // the alarm stops at the green light
        st.log.push({ t: +st.t.toFixed(1), phase: 'extraction', len: X.window, reason: 'green light' });
      }
      return null;
    }
    // green: a hold begun in the window finishes even if the window ends during it
    if (ex.t >= X.window && !inputs.exHolding) {
      ex.state = 'idle'; ex.t = 0;
      return enter(st, 'release', 'green window missed');
    }
    return null;
  }

  // The raid type's numbers right now: { name, astro, pirates, pirateFirst, swing } (a Surprise Raid swings to the Hot Zone's)
  function raidMods(st) {
    var T = st.cfg.raidTypes, swing = !!T[st.raid].surprise && st.t < st.sur.until, m = swing ? T.hotZone : T[st.raid];
    return { name: T[st.raid].name, astro: m.astro, pirates: m.pirates, pirateFirst: m.pirateFirst || 1, pirateFirstAt: m.pirateFirstAt || null, swing: swing };
  }

  // ---- Levers on the Astropods (D3) ----
  // The spawn plan for the current phase: { pause } (no spawns, the timer is held) or { scale } (x the ramp's interval).
  function spawnPlan(st) {
    var m = st.cfg.levers.spawnScale[st.phase];
    if (m == null) return { pause: true };
    return { pause: false, scale: (st.phase === 'extraction' ? m / st.ex.intensity : m) / raidMods(st).astro }; // empty-handed: a longer interval (D4); raid type: a faster or slower rate (R360)
  }
  // When the next spawn is due: the ramp's interval x the phase scale after the last spawn, but never sooner than
  // minGap s after the phase began (a Peak ramps up, it does not dump a wave on its first frame).
  function nextSpawn(cfg, lastAt, interval, scale, phaseStartT) {
    return Math.max(lastAt + interval * scale, phaseStartT + cfg.levers.minGap);
  }
  // How often (s) a Peak pulls a wandering Astropod toward the player, and how many: Stakes and Heat push it harder
  function pullPlan(st) {
    var L = st.cfg.levers.pull;
    if (st.phase !== 'peak' && st.phase !== 'extraction') return null;
    var push = Math.min(1, st.stakes + st.heat / 40);
    var weak = st.phase === 'extraction' && st.ex.intensity < 1; // empty-handed Extraction peak: half as often, one at a time (D4)
    var count = weak ? 1 : L.threeAt != null && push >= L.threeAt ? 3 : push >= L.twoAt ? 2 : 1; // 2026-11-27: three past threeAt
    return { every: L.every * (1 - L.stakesCut * push) / (weak ? st.ex.intensity : 1), count: count, hunt: L.huntShare || 0 };
  }

  // ---- D8 (2026-11-27, Laurent: "more confrontations with pirates and predatory astropods"): the confrontation levers ----
  // Pirate tips: is one due this step? Returns { count, fill } when it is, else null. Own random stream (st.cr): never shifts the phase lengths.
  // st.cf: { phase, peaks, next } for the phase that is running (a new phase, or a new Peak, starts its own timer at firstIn s).
  function confrontStep(st, dt) {
    var K = st.cfg.confront; if (!K || !K.on) return null;
    var row = K.tips && K.tips[st.phase];
    if (!st.cr) st.cr = makeRng((st.seed ^ 0x2545F491) >>> 0);
    if (!st.cf || st.cf.phase !== st.phase || st.cf.peaks !== st.peaks) st.cf = { phase: st.phase, peaks: st.peaks, next: K.firstIn || 0 };
    if (!row) return null;
    st.cf.next -= dt;
    if (st.cf.next > 0) return null;
    st.cf.next = range1(row.every, st.cr);
    var weak = st.phase === 'extraction' && st.ex.intensity < 1; // empty-handed: one at a time (as the Astropod pulls, D4)
    var n = weak ? 1 : row.count + (K.moreAt != null && st.stakes >= K.moreAt ? 1 : 0);
    return { count: n, fill: row.fill };
  }
  // x how fast the time to the next Pirate batch runs down in this phase (1 when the levers are off)
  function pirateSpawnRate(st) {
    var K = st.cfg.confront; if (!K || !K.on || !K.spawnRate) return 1;
    var r = K.spawnRate[st.phase]; return r == null ? 1 : r;
  }
  // The no-cheat rule for a pulled goal: out of sight and not closer than the spawn minimum
  function pullGoalOk(cfg, goal, player, seen) {
    var dx = goal.x - player.x, dz = goal.z - player.z;
    return Math.sqrt(dx * dx + dz * dz) >= cfg.spawn.minDistance && !seen(goal);
  }

  // ---- Levers on the Pirates (D5) ----
  // 'pull' (walk toward the player's side of the map), 'push' (away from it) or null, for a Pirate type in the current phase. The director never
  // spawns a chosen type; this only steers where a Pirate decides to walk. The Raider group is pulled only on a Peak where raiderPull was rolled.
  function pirateSteer(st, type) {
    var row = st.cfg.pirates.steer[st.phase];
    if (!row) return null;
    if (type === 'raider' && (st.phase === 'peak' || st.phase === 'extraction')) return st.raiderPull ? 'pull' : null;
    return row.pull.indexOf(type) >= 0 ? 'pull' : row.push.indexOf(type) >= 0 ? 'push' : null;
  }

  // ---- Atmosphere (D6) ----
  function atmMood(st) { var m = st.cfg.atmosphere.mood[st.phase]; return m == null ? 1 : m; }
  // Weighted cue for a false alarm: the Pirate cues (falseAlarm.pirateCues: gunshot, drop, kick) only count once a Pirate is alive
  function alarmCue(cfg, rnd, piratesAlive) {
    var F = cfg.atmosphere.falseAlarm, C = F.cues, pc = F.pirateCues || ['gunshot'];
    var keys = Object.keys(C).filter(function (k) { return C[k] > 0 && (pc.indexOf(k) < 0 || piratesAlive > 0); });
    var total = keys.reduce(function (a, k) { return a + C[k]; }, 0), r = rnd() * total;
    for (var i = 0; i < keys.length; i++) { r -= C[keys[i]]; if (r < 0) return keys[i]; }
    return keys[keys.length - 1];
  }
  // Timers for lamp failures and false alarms. Returns what is due: [{ kind: 'lamp' } | { kind: 'alarm', cue }]. The runtime does it
  // and reports back with atmDone(st, kind, ok); a miss tries again after `retry` s. Own random stream: it never shifts the phase lengths.
  function atmosphere(st, dt, inp) {
    var A = st.cfg.atmosphere, a = st.atm, out = [];
    if (st.ex.state !== 'idle') return out;
    a.lamp -= dt;
    if (a.lamp <= 0 && a.lampN < A.lamps.max) out.push({ kind: 'lamp' });
    if (A.falseAlarm.phases.indexOf(st.phase) >= 0) {
      if (a.alarm < 0) a.alarm = alarmGap(st);
      a.alarm -= dt;
      if (a.alarm <= 0) out.push({ kind: 'alarm', cue: alarmCue(st.cfg, a.rng, inp.piratesAlive || 0) });
    }
    return out;
  }
  // Seconds to the next false alarm: the `every` range, x everyMul of the phase (2026-11-26: more often in the low-intensity phases)
  function alarmGap(st) {
    var F = st.cfg.atmosphere.falseAlarm, m = F.everyMul && F.everyMul[st.phase];
    return range1(F.every, st.atm.rng) * (m > 0 ? m : 1);
  }
  function atmDone(st, kind, ok, note) {
    var A = st.cfg.atmosphere, a = st.atm;
    if (kind === 'lamp') { if (ok) { a.lampN++; a.lamp = range1(A.lamps.every, a.rng); st.events.push({ t: +st.t.toFixed(1), phase: st.phase, len: 0, reason: 'lamp ' + note }); } else a.lamp = A.lamps.retry; }
    else { if (ok) { a.alarm = alarmGap(st); st.events.push({ t: +st.t.toFixed(1), phase: st.phase, len: 0, reason: 'false alarm: ' + note }); } else a.alarm = A.falseAlarm.retry; }
  }

  // Debug (and later D4): jump to a phase now
  function force(st, phase, reason) { return enter(st, phase, reason || 'forced'); }

  return { confrontStep: confrontStep, pirateSpawnRate: pirateSpawnRate, atmMood: atmMood, alarmCue: alarmCue, alarmGap: alarmGap, atmosphere: atmosphere, atmDone: atmDone, pirateSteer: pirateSteer, spawnPlan: spawnPlan, nextSpawn: nextSpawn, pullPlan: pullPlan, pullGoalOk: pullGoalOk, itemValue: itemValue, heatFor: heatFor, makeRng: makeRng, create: create, rollRaid: rollRaid, raidMods: raidMods, step: step, force: force, range: range,
    exState: exState, canExtract: canExtract, callExtraction: callExtraction, alarmReach: alarmReach };
})();
