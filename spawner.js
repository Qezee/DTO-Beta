// Spawns Astropods on the D1 ramp (rules in rules/spawn.js): out of sight, 10 m+ from the player,
// in rooms, corridors and the junction (CONFIG.spawn.spaceKinds), capped at 10 alive; size rolled per space kind. While looting (from M4) and for a short grace after, 25 m+ away.
// A share of spawns (CONFIG.spawn.surfaceShare) emerge on a wall or the ceiling instead, under the same rules.
var Spawner = (function () {
  var lastAt = null, st = null, cands = [], high = { wall: [], ceiling: [] }, corr = null, looting = false, forceNext = false, maxRate = false, scene = null, dots = null, last = '';

  function init(sc) {
    scene = sc;
    cands = SpawnRules.candidates(LEVEL, CONFIG.spawn);
    // Wall and ceiling spots (rules/surface.js), on the wall segments the Astropods use
    var A = CONFIG.astropods, SC = A.surfaces, solids = LEVEL.props.concat(LEVEL.containers).map(function (b) {
      return { minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, top: b.h };
    });
    var spots = SurfaceRules.spawnSpots(LEVEL, Astropods.segments(), cands, { kinds: CONFIG.spawn.spaceKinds, wallY: CONFIG.spawn.wallY,
      endMargin: SC.wallEndMargin * A.size.max, wallMinY: SC.wallMinY * A.size.max, solids: solids, climbMax: SC.climbMax });
    high = { wall: spots.filter(function (s) { return s.surface === 'wall'; }), ceiling: spots.filter(function (s) { return s.surface === 'ceiling'; }) };
    // 2026-11-26 (Laurent): the corridor spots a Mangler comes up on (not in a Centipede zone space, where none ever does)
    corr = null;
    var MRi = A.mangler && A.mangler.rules;
    if (MRi && typeof MangleRules !== 'undefined') {
      var ok = {}; LEVEL.spaces.forEach(function (s) { if (!s.centipede && MangleRules.isCorridor(MRi, s)) ok[s.id] = true; });
      var inC = function (s) { return !!ok[s.space]; };
      corr = { floor: cands.filter(inC), wall: high.wall.filter(inC), ceiling: high.ceiling.filter(inC) };
    }
    // Debug view of the spawn spots
    var g = new THREE.BufferGeometry(), pos = [];
    cands.forEach(function (c) { pos.push(c.x, 0.05, c.z); });
    spots.forEach(function (c) { pos.push(c.lx, c.ly, c.lz); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    dots = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x40ff80, size: 6, sizeAttenuation: false }));
    dots.visible = false; scene.add(dots);
  }

  function reset() { st = SpawnRules.create(CONFIG.spawn); forceNext = false; last = ''; lastAt = null; }

  // ctx: { t (run time), player, seen(x, y, z) }
  function update(dt, ctx) {
    var cfg = CONFIG.spawn;
    if (cfg.enabled === false) { last = 'Astropods off on this map (Map Rules)'; return; } // 2026-11-22 Map Rules
    SpawnRules.stepLoot(st, cfg, dt, looting);
    // R634 (2026-11-17): each floor has its own cap (maxAlive per floor); a floor at its cap gets no new spawns
    var fls = LevelGraph.floorList(LEVEL), open = fls.filter(function (fl) { return Astropods.slotsUsed(fl) < cfg.maxAlive; });
    var alive = open.length ? Math.min.apply(null, open.map(function (fl) { return Astropods.slotsUsed(fl); })) : cfg.maxAlive;
    var onOpen = open.length === fls.length ? null : function (s) { return open.indexOf(LevelGraph.floorOf(LEVEL, s.x)) >= 0; };
    // Intensity Director (D3): spawns pause in Release and Silence (the timer is held); the other phases scale the ramp's interval
    var dir = ctx.dir || null;
    if (dir && dir.pause) { st.next += dt; if (lastAt != null) lastAt += dt; last = 'paused by the director'; return; }
    if (dir && lastAt != null && !maxRate) st.next = DirectorRules.nextSpawn(CONFIG.director, lastAt, SpawnRules.interval(cfg, ctx.t), dir.scale, ctx.t - dir.phaseT);
    if (forceNext) { st.next = Math.min(st.next, ctx.t); forceNext = false; }
    if (!SpawnRules.due(st, cfg, { t: ctx.t, alive: alive })) return;
    var lootRule = SpawnRules.lootRuleOn(st, looting);
    var seenFn = function (s) { return s.surface ? ctx.seen(s.lx, s.ly, s.lz) : ctx.seen(s.x, 0.5, s.z); };
    var spot = null;
    // Some emerge on a wall or the ceiling; if no such spot is allowed right now, the floor
    // With the director on, spots lean toward ones within a short walk of the player (R357) so big floors keep their pressure near you
    var near = dir && dir.near ? dir.near : null, pk = function (list) { if (onOpen) list = list.filter(onOpen); return near ? SpawnRules.pickNear(cfg, list, ctx.player, lootRule, seenFn, Math.random, near) : SpawnRules.pick(cfg, list, ctx.player, lootRule, seenFn, Math.random); };
    // M3 (R1229): 1 in 5 is a Mangler where the map has Manglers on. 2026-11-26 (Laurent): it comes up in a corridor (9 in 10 of
    // them; the rest anywhere, as before); with no corridor spot allowed right now, a regular Astropod comes up as usual instead
    var MRu = CONFIG.astropods.mangler && CONFIG.astropods.mangler.rules;
    var isM = typeof MangleRules !== 'undefined' && !!MRu && MangleRules.rollSpawn(MRu, MRu.enabled !== false, 'spawner');
    var inCorr = false;
    if (isM && corr && MangleRules.needsCorridor(MRu)) {
      if (Math.random() < cfg.surfaceShare) spot = pk(Math.random() < cfg.ceilingShare ? corr.ceiling : corr.wall);
      if (!spot) spot = pk(corr.floor);
      if (spot) inCorr = true; else isM = false;
    }
    if (!spot && Math.random() < cfg.surfaceShare) spot = pk(Math.random() < cfg.ceilingShare ? high.ceiling : high.wall);
    if (!spot) spot = pk(cands);
    if (!spot) { SpawnRules.failed(st, cfg, ctx.t); last = 'no allowed spot (retrying)'; return; }
    // Small random offset so spawns don't line up on the grid (along the wall for wall spots)
    var jx = Math.random() - 0.5, jz = Math.random() - 0.5;
    if (spot.surface === 'wall') { if (Astropods.segments().some(function (sg) { return sg.id === spot.seg && sg.fixed === 'x'; })) jx = 0; else jz = 0; }
    // 2026-11-23 (Laurent): never in a Centipede zone space (BluuPrints tick box); a regular Astropod comes up there instead
    var spSp = (spot.space && LEVEL.spaces.filter(function (s) { return s.id === spot.space; })[0]) || LevelGraph.spaceAt(LEVEL, spot.x + jx, spot.z + jz);
    var inCenti = !!(spSp && spSp.centipede);
    Astropods.spawn(spot.x + jx, spot.z + jz, Math.random() * Math.PI * 2, { emerge: true, surface: spot.surface, seg: spot.seg, y: spot.y, t: ctx.t,
      mangler: isM && !inCenti, late: PodSize.lateFor(CONFIG.astropods.size, LEVEL.keyMap && LEVEL.keyMap.file) }); // 2026-12-01: no 0.8x+ before minute 7 on The RIG
    var d = Math.sqrt((spot.x - ctx.player.x) * (spot.x - ctx.player.x) + (spot.z - ctx.player.z) * (spot.z - ctx.player.z));
    Sfx.from({ x: spot.x, z: spot.z }).emerge(Math.max(0, 1 - d / CONFIG.astropods.skitterSoundRange)); // R280: from where it comes up
    SpawnRules.spawned(st, cfg, ctx.t); lastAt = ctx.t;
    if (maxRate) st.next = ctx.t + cfg.minInterval; // test key K: the ramp's fastest rate from the start
    last = 'spawned ' + (isM && !inCenti ? 'a Mangler ' + (inCorr ? '(corridor) ' : '') : '') + 'in ' + spot.space + (spot.surface ? ' (' + spot.surface + ')' : '');
  }

  function info(t) {
    var cfg = CONFIG.spawn;
    var fls = LevelGraph.floorList(LEVEL);
    return 'alive ' + (fls.length > 1 ? fls.map(function (fl) { return 'F' + fl + ' ' + Astropods.slotsUsed(fl) + '/' + cfg.maxAlive; }).join(', ') : Astropods.slotsUsed() + '/' + cfg.maxAlive) + '  next in ' + Math.max(0, st.next - t).toFixed(0) + ' s' +
      '\ninterval ' + (maxRate ? cfg.minInterval.toFixed(1) + ' s (MAX RATE)' : SpawnRules.interval(cfg, t).toFixed(1) + ' s') + (SpawnRules.lootRuleOn(st, looting) ? '  LOOT RULE' : '') +
      '\nlast   ' + last + '\nspawned ' + Astropods.stats().spawned + '  burrowed ' + Astropods.stats().burrowed;
  }

  return { looting: function () { return looting; }, maxRate: function () { return maxRate; }, 
    init: init, reset: reset, update: update, info: info,
    setLooting: function (on) { looting = on; },   // M4 containers call this; the debug panel can fake it
    spawnNow: function () { forceNext = true; },
    // Test key K: spawn at the fastest ramp rate (minInterval) right away; the cap of 10 still applies
    setMaxRate: function (on) { maxRate = !!on; if (maxRate) forceNext = true; },
    maxRate: function () { return maxRate; },
    showSpots: function (on) { dots.visible = on; },
    state: function () { return st; }
  };
})();
