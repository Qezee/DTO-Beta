// Map Rules (2026-11-22, Laurent): per-map settings for the maps picked as final in Registree (tools/registree.html, R1194).
// Which enemies spawn and how often, which raid types can roll and their odds, the Intensity Director's timings and tools,
// extraction and run settings. Environmental creatures (Moths, Centipedes, Leeches, Egg Clusters) stay on the map's zones in
// BluuPrints and are not here. Pure rules, no Three.js, no DOM.
//
// Data (CONFIG.mapRules, written by the tool's Config block):
//   { maps: { '<map file>': { notes: '', set: { '<CONFIG path>': value, ... } } } }
//   Only changed values are kept; a path not in `set` keeps the game's normal value from config.js.
//
// MapRules.fields(C)              the settings the tool shows, built from CONFIG (raid types and Pirate types are read from it)
// MapRules.groups                 the sections, in order
// MapRules.get(o, path) / set(o, path, v)
// MapRules.base(C, field)         the game's normal value of a field (before any map's settings)
// MapRules.apply(C, name, data)   puts map `name`'s settings into C (the live CONFIG), after putting back what an earlier
//                                 apply changed. Gives { map, applied: [paths], warnings: [text] }. name null = none (normal values).
// MapRules.check(C, entry)        warnings for one map's settings (no raid type can roll, every Pirate type off, ...)
// MapRules.flagScan(map)          every world flag a map file declares or uses: [{ id, label, notes, declared, uses: [{ list, id, label, how }] }]
// MapRules.questFlags(list)       flags quests set or need: { flagId: [{ quest, name, how }] } (both the HUB quest shape and Bounty's)
var MapRules = (function () {
  var PHASES = ['buildup', 'peak', 'release', 'silence', 'extraction'];
  var PHASE_NAME = { buildup: 'Build-up', peak: 'Peak', release: 'Release', silence: 'Silence', extraction: 'Extraction peak' };
  var PIRATE_NAME = { rat: 'Rat', bandit: 'Bandit', seeker: 'Seeker', hunter: 'Hunter', raider: 'Raider group', rogue: 'Rogue', mercenary: 'Mercenary', exMarine: 'Ex-Marine (Solo)', exMarineSquad: 'Ex-Marine Squad' };
  var STEER_TYPES = ['rat', 'bandit', 'seeker', 'hunter', 'raider']; // the types the director steers (D5); Rogue and Mercenary have their own goals

  var groups = [
    { id: 'enemies', name: 'Enemies that spawn', note: 'Astropods, Pirates, Roaches and the Larvae (Astropod Larvae, Mothmaggots: each on or off). Moths, Centipedes, Leeches and Egg Clusters come from the map\'s zones and water in BluuPrints and are not set here.' },
    { id: 'raids', name: 'Raid types', note: 'One raid type is rolled at the start of each run. Untick a type so it never rolls on this map. Weight = how often, against the other ticked types. The multipliers change the spawn rates for that raid type.' },
    { id: 'pace', name: 'Director: pacing', note: 'How long each phase lasts. The Director cycles Build-up, Peak, Release, Silence; breathers shrink over the run.' },
    { id: 'tools', name: 'Director: tools', note: 'What the Director can use to shape the run: spawn speed per phase, pulling wandering Astropods toward you, steering Pirates toward or away from you, the Raider group.' },
    { id: 'reads', name: 'Director: how it reads you', note: 'Tension (damage, low HP, being chased), Stakes (what you carry, time, distance from the airlock) and Heat (your noise). Higher readings bring Peaks sooner and pull harder.' },
    { id: 'atmos', name: 'Director: atmosphere', note: 'Mood of the ambient bed per phase, lamps that fail out of sight, false alarms.' },
    { id: 'extract', name: 'Extraction and run', note: 'The extraction countdown, the alarm, how long the airlock stays open, Disabled doors and lamps at the start of a run.' }
  ];

  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function get(o, path) {
    var p = String(path).split('.'), v = o;
    for (var i = 0; i < p.length; i++) { if (v == null || typeof v !== 'object') return undefined; v = v[p[i]]; }
    return v;
  }
  function set(o, path, val) {
    var p = String(path).split('.'), v = o;
    for (var i = 0; i < p.length - 1; i++) { if (v[p[i]] == null || typeof v[p[i]] !== 'object') v[p[i]] = {}; v = v[p[i]]; }
    if (val === undefined) delete v[p[p.length - 1]]; else v[p[p.length - 1]] = val;
  }

  // Normal values that config.js does not write down (a missing switch means on)
  var IMPLIED = { 'spawn.enabled': true };

  // ---- the settings ----
  // kind: 'bool' | 'num' | 'range' ([min, max]) | 'weight' (tick + number, 0 = off) | 'scale' (number, null = paused) |
  //       'steer' ({ pull: [types], push: [types] }) | 'phases' ([phase ids])
  // fixed: the question that locked the value (shown in the tool; changing it on a map is Laurent's call)
  function fields(C) {
    var F = [];
    function add(group, sub, path, label, kind, o) { var f = { path: path, group: group, sub: sub, label: label, kind: kind }; for (var k in o || {}) f[k] = o[k]; F.push(f); }

    // Enemies: Astropods
    add('enemies', 'Astropods', 'spawn.enabled', 'Astropods spawn', 'bool', { note: 'Off: no Astropod ever spawns on this map. The Director keeps its phases.' });
    add('enemies', 'Astropods', 'spawn.firstAt', 'First spawn', 'num', { unit: 's', min: 0, step: 5 });
    add('enemies', 'Astropods', 'spawn.baseInterval', 'Time between spawns at the start', 'num', { unit: 's', min: 1, step: 1 });
    add('enemies', 'Astropods', 'spawn.shrinkPerMinute', 'Interval shrinks each minute by', 'num', { unit: 'x', min: 0, max: 0.9, step: 0.01, note: '0.15 = 15% shorter for every minute of the run' });
    add('enemies', 'Astropods', 'spawn.minInterval', 'Shortest time between spawns', 'num', { unit: 's', min: 1, step: 1 });
    add('enemies', 'Astropods', 'spawn.maxAlive', 'Most alive at once (per floor)', 'num', { min: 0, step: 1, fixed: 'R359, R634' });
    add('enemies', 'Astropods', 'spawn.surfaceShare', 'Share that come out of a wall or ceiling', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('enemies', 'Astropods', 'spawn.ceilingShare', 'Of those, share on the ceiling', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('enemies', 'Astropods', 'astropods.size.tinyChance.room', 'Chance a spawn is tiny, in rooms', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('enemies', 'Astropods', 'astropods.mangler.rules.enabled', 'Manglers', 'bool', { fixed: 'R1229, R1243', note: 'Off: no Manglers on this map. On: 1 in 5 Astropods that spawn is a Mangler, at any size, 9 in 10 of them in corridors.' });
    add('enemies', 'Astropods', 'astropods.size.tinyChance.corridor', 'Chance a spawn is tiny, in corridors', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });

    // Enemies: Pirates
    add('enemies', 'Pirates', 'pirates.enabled', 'Pirates spawn', 'bool', { note: 'Off: no Pirate ever spawns on this map (quest raids may still place their own).' });
    Object.keys((C.pirates && C.pirates.typeWeights) || {}).forEach(function (t) {
      add('enemies', 'Pirates', 'pirates.typeWeights.' + t, PIRATE_NAME[t] || t, 'weight', { min: 0, step: 0.1,
        note: t === 'raider' ? 'Odds that a batch is one Raider group instead of 2 to 3 others' : t === 'exMarineSquad' ? 'Odds that a batch is one Ex-Marine Squad (three) instead of 2 to 3 others' : 'Untick: never spawns here' });
    });
    add('enemies', 'Pirates', 'pirates.firstSpawnAt', 'First batch', 'num', { unit: 's', min: 0, step: 10, fixed: 'R356' });
    add('enemies', 'Pirates', 'pirates.gap', 'Time between batches', 'range', { unit: 's', min: 0, step: 10 });
    add('enemies', 'Pirates', 'pirates.batch.size', 'Pirates in a batch', 'range', { min: 1, step: 1 });
    add('enemies', 'Pirates', 'pirates.maxAlive', 'Most alive at once', 'num', { min: 0, step: 1, fixed: 'R356' });
    add('enemies', 'Pirates', 'pirates.raiderGroupSize', 'Raiders in a group', 'num', { min: 1, step: 1, fixed: 'R342' });

    // Enemies: Roaches
    add('enemies', 'Roaches', 'roaches.rules.count', 'Roaches at the start of a run', 'num', { min: 0, step: 1, fixed: 'R609', note: 'One per free room corner, never respawn. 0 = none on this map.' });

    // Environmental creatures: Larvae (2026-11-22, Laurent: each kind on or off per map)
    add('enemies', 'Larvae', 'larvae.larvae.enabled', 'Astropod Larvae', 'bool', { fixed: 'R1215', note: 'Off: no Astropod Larvae on this map. On: 6 to 12 a room on walls, floors and ceilings, everywhere but airlocks.' });
    add('enemies', 'Larvae', 'larvae.maggots.enabled', 'Mothmaggots', 'bool', { fixed: 'R1217', note: 'Off: no Mothmaggots on this map. On: 6 to 12 in every Shallow water room, near the surface.' });

    // Raid types
    var RT = (C.director && C.director.raidTypes) || {};
    Object.keys(RT).forEach(function (k) {
      var t = RT[k], sub = t.name || k;
      add('raids', sub, 'director.raidTypes.' + k + '.weight', 'Can roll, weight', 'weight', { min: 0, step: 1, raid: k, unit: '%' });
      add('raids', sub, 'director.raidTypes.' + k + '.astro', 'Astropod spawn rate', 'num', { unit: 'x', min: 0, step: 0.1, raid: k });
      add('raids', sub, 'director.raidTypes.' + k + '.pirates', 'Pirate spawn rate', 'num', { unit: 'x', min: 0, step: 0.1, raid: k, note: '0 = no Pirates in this raid type' });
      if (t.pirateFirstAt) add('raids', sub, 'director.raidTypes.' + k + '.pirateFirstAt', 'First Pirates come inside', 'range', { unit: 's', min: 0, step: 5, raid: k, fixed: 'R361' });
      else add('raids', sub, 'director.raidTypes.' + k + '.pirateFirst', 'First Pirate time', 'num', { unit: 'x', min: 0, step: 0.1, raid: k });
    });
    add('raids', 'Surprise Raid swing', 'director.surprise.every', 'A swing roll every', 'range', { unit: 's', min: 10, step: 10 });
    add('raids', 'Surprise Raid swing', 'director.surprise.chance', 'Chance a roll swings to Hot Zone', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });

    // Director: pacing
    add('pace', 'Director', 'director.enabled', 'Intensity Director on', 'bool', { note: 'Off: the plain spawn ramp, no phases, the 1.2 s extraction hold' });
    add('pace', 'Phases', 'director.firstBuildUp', 'First Build-up', 'range', { unit: 's', min: 0, step: 5, fixed: 'R356' });
    add('pace', 'Phases', 'director.buildUp', 'Later Build-ups', 'range', { unit: 's', min: 0, step: 5 });
    add('pace', 'Phases', 'director.peakMin', 'Shortest Peak', 'num', { unit: 's', min: 0, step: 5 });
    add('pace', 'Phases', 'director.peakCap', 'Longest Peak', 'num', { unit: 's', min: 0, step: 5, fixed: 'R356' });
    add('pace', 'Phases', 'director.peakCalm', 'Calm that ends a Peak', 'num', { unit: 's', min: 0, step: 1, fixed: 'R356', note: 'seconds with nothing chasing you' });
    add('pace', 'Breathers', 'director.release.start', 'Release, early in the run', 'range', { unit: 's', min: 0, step: 5 });
    add('pace', 'Breathers', 'director.release.end', 'Release, late in the run', 'range', { unit: 's', min: 0, step: 5 });
    add('pace', 'Breathers', 'director.silence.start', 'Silence, early in the run', 'range', { unit: 's', min: 0, step: 5 });
    add('pace', 'Breathers', 'director.silence.end', 'Silence, late in the run', 'range', { unit: 's', min: 0, step: 5 });
    add('pace', 'Breathers', 'director.shrinkOver', 'Breathers reach their late length after', 'num', { unit: 's', min: 1, step: 60 });

    // Director: tools
    PHASES.forEach(function (ph) {
      add('tools', 'Astropod spawn speed per phase', 'director.levers.spawnScale.' + ph, PHASE_NAME[ph], 'scale', { unit: 'x interval', min: 0.05, step: 0.1, note: 'below 1 = faster spawns, above 1 = slower; Paused = no spawns in this phase' });
    });
    add('tools', 'Astropod spawn speed per phase', 'director.levers.minGap', 'Wait after a phase begins before its first spawn', 'num', { unit: 's', min: 0, step: 1 });
    add('tools', 'Astropod spawn speed per phase', 'director.levers.nearBias.target', 'Share of spawns kept near you', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('tools', 'Astropod spawn speed per phase', 'director.levers.nearBias.walk', 'Near you = within a walk of', 'num', { unit: 'm', min: 0, step: 5 });
    add('tools', 'Pulling Astropods (Peaks)', 'director.levers.pull.every', 'A Peak pulls one Astropod toward you every', 'num', { unit: 's', min: 1, step: 1, note: 'set it high to pull rarely' });
    add('tools', 'Pulling Astropods (Peaks)', 'director.levers.pull.stakesCut', 'High Stakes and Heat cut that time by up to', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('tools', 'Pulling Astropods (Peaks)', 'director.levers.pull.twoAt', 'Two at a time once pushed past', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('tools', 'Pulling Astropods (Peaks)', 'director.levers.pullReach', 'Pulled Astropods aim for spots within', 'num', { unit: 'm', min: 0, step: 5 });
    PHASES.forEach(function (ph) {
      add('tools', 'Steering Pirates per phase', 'director.pirates.steer.' + ph, PHASE_NAME[ph], 'steer', { types: STEER_TYPES, names: PIRATE_NAME });
    });
    add('tools', 'Steering Pirates per phase', 'pirates.steerChance', 'Chance a Pirate\'s walk follows the steering', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('tools', 'Raider group', 'director.pirates.raiderPull.extraction', 'Chance it is pulled for the Extraction peak', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('tools', 'Raider group', 'director.pirates.raiderPull.peak', 'Chance it is pulled for a high-Stakes Peak', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('tools', 'Raider group', 'director.pirates.raiderPull.stakesFrom', 'High Stakes = at least', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });

    // Director: how it reads you
    add('reads', 'Tension', 'director.tension.decay', 'Damage is forgotten over', 'num', { unit: 's', min: 1, step: 1 });
    add('reads', 'Tension', 'director.tension.cutShort', 'Tension that ends a Peak early', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('reads', 'Stakes', 'director.stakes.perMinute', 'Stakes per minute of the run', 'num', { min: 0, step: 0.1 });
    add('reads', 'Stakes', 'director.stakes.perMetre', 'Stakes per metre from the airlock', 'num', { min: 0, step: 0.01, note: 'bigger maps: lower this so distance alone does not max the Stakes' });
    add('reads', 'Stakes', 'director.stakes.full', 'Raw Stakes that reads as full', 'num', { min: 1, step: 1 });
    add('reads', 'Heat', 'director.heat.perMetre', 'Heat per metre of noise', 'num', { min: 0, step: 0.01 });
    add('reads', 'Heat', 'director.heat.decay', 'Heat lost per second', 'num', { min: 0, step: 0.1 });
    add('reads', 'Heat', 'director.heat.forceAt', 'Heat that forces a Peak', 'num', { min: 0, step: 1 });
    add('reads', 'Heat', 'director.heat.forceDelay', 'Forced Peak comes after', 'num', { unit: 's', min: 0, step: 1 });

    // Director: atmosphere
    PHASES.forEach(function (ph) {
      add('atmos', 'Ambient bed per phase', 'director.atmosphere.mood.' + ph, PHASE_NAME[ph], 'num', { unit: 'x', min: 0, step: 0.05 });
    });
    add('atmos', 'Ambient bed per phase', 'audio.ambience.level', 'Whole ambient bed on this map', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('atmos', 'Lamps failing', 'director.atmosphere.lamps.max', 'Most lamps failed in a run', 'num', { min: 0, step: 1, note: '0 = the Director never fails a lamp here' });
    add('atmos', 'Lamps failing', 'director.atmosphere.lamps.first', 'First lamp fails at', 'num', { unit: 's', min: 0, step: 10 });
    add('atmos', 'Lamps failing', 'director.atmosphere.lamps.every', 'Then one every', 'range', { unit: 's', min: 1, step: 10 });
    add('atmos', 'Lamps failing', 'director.atmosphere.lamps.faultyShare', 'Share that crackle (the rest go off)', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('atmos', 'False alarms', 'director.atmosphere.falseAlarm.phases', 'Can happen in', 'phases', { note: 'none ticked = no false alarms on this map' });
    add('atmos', 'False alarms', 'director.atmosphere.falseAlarm.every', 'One every', 'range', { unit: 's', min: 1, step: 5 });
    add('atmos', 'False alarms', 'director.atmosphere.falseAlarm.range', 'Heard from up to', 'num', { unit: 'm', min: 0, step: 5 });
    Object.keys((C.director && C.director.atmosphere && C.director.atmosphere.falseAlarm && C.director.atmosphere.falseAlarm.cues) || {}).forEach(function (cue) {
      add('atmos', 'False alarms', 'director.atmosphere.falseAlarm.cues.' + cue, 'Sound: ' + cue, 'weight', { min: 0, step: 1 });
    });

    // Extraction and run
    add('extract', 'Extraction', 'director.extraction.countdown', 'Countdown to the green light', 'num', { unit: 's', min: 0, step: 5, fixed: 'R356' });
    add('extract', 'Extraction', 'director.extraction.window', 'Door stays green for', 'num', { unit: 's', min: 0, step: 1, fixed: 'R356' });
    add('extract', 'Extraction', 'director.extraction.alarmEvery', 'Alarm blast every', 'num', { unit: 's', min: 1, step: 1 });
    add('extract', 'Extraction', 'director.extraction.alarmReach', 'Alarm heard within (Stakes 0 to 1)', 'range', { unit: 'm', min: 0, step: 5 });
    add('extract', 'Extraction', 'director.extraction.emptyIntensity', 'Strength of the Extraction peak empty-handed', 'num', { unit: 'x', min: 0, max: 1, step: 0.05 });
    add('extract', 'Run', 'extract.windowMinutes', 'Airlock closes for good after', 'num', { unit: 'min', min: 1, step: 5, fixed: 'Laurent 2026-11-16' });
    add('extract', 'Run', 'extract.warnMinutes', 'Warning before it closes', 'num', { unit: 'min', min: 0, step: 1, fixed: 'R395' });
    add('extract', 'Run', 'doors.lockedChance', 'Chance each door is Disabled this run', 'num', { unit: 'x', min: 0, max: 1, step: 0.01, fixed: '2026-11-11', note: 'the map\'s "no Disabled doors" rule in BluuPrints still wins' });
    add('extract', 'Run', 'look.lights.offChance', 'Chance each lamp starts off', 'num', { unit: 'x', min: 0, max: 1, step: 0.05, fixed: 'R125' });
    add('extract', 'Run', 'look.lights.faultyChance', 'Share of lit lamps that crackle', 'num', { unit: 'x', min: 0, max: 1, step: 0.05, fixed: 'R126' });
    return F;
  }

  function base(C, f) { var v = get(C, f.path); return v === undefined ? IMPLIED[f.path] : v; }

  // The normal values, kept the first time a path is changed, so a later apply (another map) can put them back
  var KEEP = '__mapRulesBase';
  function apply(C, name, data) {
    var out = { map: name || null, applied: [], warnings: [] };
    var kept = C[KEEP] || null;
    if (kept) Object.keys(kept).forEach(function (p) { set(C, p, clone(kept[p].v)); });
    var entry = name && data && data.maps ? data.maps[name] : null;
    if (!entry || !entry.set) return out;
    if (!C[KEEP]) Object.defineProperty(C, KEEP, { value: {}, enumerable: false, writable: true });
    kept = C[KEEP];
    out.warnings = check(C, entry);
    var skip = skipped(C, entry);
    Object.keys(entry.set).forEach(function (p) {
      if (skip[p]) return;
      if (!(p in kept)) kept[p] = { v: clone(get(C, p)) };
      set(C, p, clone(entry.set[p]));
      out.applied.push(p);
    });
    // every Pirate type at 0 with Pirates on: none can spawn (the roll would fall on the last type), so Pirates are off
    var pw = C.pirates && C.pirates.typeWeights;
    if (pw && C.pirates.enabled && !Object.keys(pw).some(function (k) { return pw[k] > 0; })) {
      if (!('pirates.enabled' in kept)) kept['pirates.enabled'] = { v: true };
      C.pirates.enabled = false; out.applied.push('pirates.enabled');
    }
    return out;
  }

  // Settings refused so the game keeps working: raid weights that leave no raid type able to roll
  function skipped(C, entry) {
    var s = {}, RT = (C.director && C.director.raidTypes) || {}, S = entry.set || {}, any = false;
    Object.keys(RT).forEach(function (k) { var p = 'director.raidTypes.' + k + '.weight', w = p in S ? S[p] : RT[k].weight; if (w > 0) any = true; });
    if (!any) Object.keys(RT).forEach(function (k) { s['director.raidTypes.' + k + '.weight'] = true; });
    return s;
  }

  function check(C, entry) {
    var w = [], S = (entry && entry.set) || {}, RT = (C.director && C.director.raidTypes) || {};
    function now(p) { // this map's value, else the game's normal one
      if (p in S) return S[p]; if (C[KEEP] && C[KEEP][p]) return C[KEEP][p].v; var v = get(C, p); return v === undefined ? IMPLIED[p] : v; }
    var on = Object.keys(RT).filter(function (k) { return now('director.raidTypes.' + k + '.weight') > 0; });
    if (!on.length) w.push('No raid type can roll: the raid type weights are ignored on this map until one is ticked.');
    if (on.length === 1 && RT[on[0]].surprise) w.push('Only the Surprise Raid can roll: it swings to the Hot Zone\'s numbers, which are set under Hot Zone.');
    var pw = Object.keys((C.pirates && C.pirates.typeWeights) || {}).filter(function (k) { return now('pirates.typeWeights.' + k) > 0; });
    if (now('pirates.enabled') && !pw.length) w.push('Pirates are on but every Pirate type is unticked: no Pirate will spawn.');
    if (now('pirates.enabled') && pw.length === 1 && pw[0] === 'raider') w.push('Only Raider groups can spawn: every batch will be one Raider group.');
    var bs = now('pirates.batch.size'); if (Array.isArray(bs) && bs[0] > now('pirates.maxAlive')) w.push('A Pirate batch is bigger than the most alive at once: batches will wait for room.');
    if (now('spawn.minInterval') > now('spawn.baseInterval')) w.push('Astropods: the shortest time between spawns is longer than the starting one.');
    if (now('director.peakMin') > now('director.peakCap')) w.push('Director: the shortest Peak is longer than the longest.');
    Object.keys(S).forEach(function (p) {
      var v = S[p];
      if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && v[0] > v[1]) w.push(p + ': the first number is bigger than the second.');
    });
    var steerBad = PHASES.filter(function (ph) { var st = now('director.pirates.steer.' + ph); return st && (st.pull || []).some(function (t) { return (st.push || []).indexOf(t) >= 0; }); });
    if (steerBad.length) w.push('Pirate steering: a type is both pulled and pushed in ' + steerBad.map(function (p) { return PHASE_NAME[p]; }).join(', ') + '.');
    return w;
  }

  // ---- world flags across maps and quests ----
  var NOT_ELEMENTS = { flags: 1, floors: 1, sectors: 1, zones: 1, rules: 1 };
  function ids(v) { return v == null || v === '' ? [] : (Array.isArray(v) ? v : [v]).filter(function (x) { return x != null && x !== ''; }).map(String); }
  function flagScan(map) {
    var by = {}, order = [];
    function slot(id) { if (!by[id]) { by[id] = { id: id, label: '', notes: '', declared: false, uses: [] }; order.push(id); } return by[id]; }
    (Array.isArray(map && map.flags) ? map.flags : []).forEach(function (f) {
      if (!f || f.id == null) return; var s = slot(String(f.id)); s.declared = true; s.label = f.label || ''; s.notes = f.notes || '';
    });
    function scan(listName, arr) {
      arr.forEach(function (el) {
        if (!el || typeof el !== 'object') return;
        var who = { list: listName, id: el.id != null ? String(el.id) : '?', label: el.label || el.name || el.kind || '' };
        ids(el.onlyWhen).forEach(function (k) { slot(k).uses.push({ list: who.list, id: who.id, label: who.label, how: 'only when on' }); });
        ids(el.goneWhen).forEach(function (k) { slot(k).uses.push({ list: who.list, id: who.id, label: who.label, how: 'gone when on' }); });
        (Array.isArray(el.changes) ? el.changes : []).forEach(function (c) {
          var what = c && c.set ? Object.keys(c.set).map(function (f) { return f + ' ' + JSON.stringify(c.set[f]); }).join(', ') : '';
          ids(c && c.when).forEach(function (k) { slot(k).uses.push({ list: who.list, id: who.id, label: who.label, how: 'changes: ' + what }); });
        });
      });
    }
    Object.keys(map || {}).forEach(function (k) {
      var v = map[k];
      if (NOT_ELEMENTS[k] || !Array.isArray(v)) return;
      scan(k, v);
      if (k === 'walls') v.forEach(function (w) { if (w && Array.isArray(w.doors)) scan('wall doors', w.doors); });
    });
    return order.sort().map(function (id) { return by[id]; });
  }

  function questFlags(list) {
    var out = {};
    function put(f, q, how) { (out[f] = out[f] || []).push({ quest: q.id, name: q.name || q.id, how: how }); }
    (list || []).forEach(function (q) {
      if (!q) return;
      ids(q.rewards && q.rewards.flags).concat(ids(q.reward && q.reward.flags)).forEach(function (f) { put(f, q, 'sets it when done'); });
      ids(q.needs && q.needs.flags).forEach(function (f) { put(f, q, 'needs it to be offered'); });
      (q.goals || []).forEach(function (g) { if (g && g.kind === 'flag' && g.flag) put(String(g.flag), q, 'goal: it must be on'); });
    });
    return out;
  }

  return { groups: groups, fields: fields, base: base, get: get, set: set, apply: apply, check: check, flagScan: flagScan, questFlags: questFlags,
    PHASES: PHASES, PHASE_NAME: PHASE_NAME, PIRATE_NAME: PIRATE_NAME };
})();
if (typeof module !== 'undefined') module.exports = MapRules;
