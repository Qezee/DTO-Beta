// Pirates in the game (2026-11-13; pirate-build-plan.md, pirate-scope.md; Laurent R249 to R268, R342 to R350).
// Rules (pure, tested): rules/pirate-brain.js (states, hostility), pirate-perception.js (the detection meter), pirate-light.js (light at a
// point), pirate-spawn.js (7:00, gaps, cap, types, loadout), pirate-loot.js. Numbers: CONFIG.pirates. This file senses, moves and acts.
//
// What a Pirate does each frame: build its view (who it could target, what it sees: cone, range, a clear line, light at the target) ->
// PirateBrain.step (meter, state, goal, gait, wants to fire) -> move along door routes (opens doors, cuts Disabled and Blocked ones, never
// Locked ones; R345, 2026-11-13) -> act (fire through the combat rules, loot a container or the floor, cut a door) -> pose its model.
// A Pirate is its own "actor" for Astropods (x, z, y, radius, height, hp): they notice, chase and bite it like the player (astropods.js).
// Noises: game.js onNoise calls Pirates.hear next to Astropods.hear; a Pirate's footsteps and shots go through game.js onNoise too, so
// Astropods and other Pirates hear them. Drawing: the grey-box humanoid, or PirateModel / PirateAnim when CONFIG.pirates.useModel is on.
var Pirates = (function () {
  var scene = null, list = [], corpses = [], nextId = 1, nextSquad = 1, spawnSt = null, cands = [], stats = { spawned: 0, kills: 0, deaths: 0 };
  var voiceG = {}, squads = {}, showDebug = false, lastSpawn = '', clockT = 0, last = { light: {} };
  var env = { solids: [], obst: [], boxes: [], door: {}, openBox: null, ctx: null, t: 0 };
  var src = { lamps: [], beams: [], points: [] }, beam = { dist: 24, cosHalf: 0.9 };
  var spots = [], tracers = [], tracerI = 0, sparks = [], sparkI = 0, muzzleLight = null, flashes = [], mats = {};
  var STATE_COL = { wander: 0xffffff, loot: 0x60e060, investigate: 0xffe040, alerted: 0xff3030, search: 0xff9a30, return: 0x9090ff, hide: 0x808080, hunt: 0xff40ff, follow: 0x40c0ff, flee: 0x00ffd0, cower: 0xb0b0ff, dead: 0x303030,
    avoid: 0x60ff90, stalk: 0xa02020, lurk: 0x601010, flank: 0xff6060, evade: 0xc08080 }; // 2026-11-17: Mercenary hiding from Raiders; Rogue phases
  var WEAPON_NOISE = {};

  function P() { return typeof PiratePatrol !== 'undefined' && typeof MapPick !== 'undefined' ? PiratePatrol.config(CONFIG.pirates, MapPick.current()) : CONFIG.pirates; } // 2026-11-26: guard maps (Ring Station) read their own Rogue settings
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function angleDiff(a, b) { var d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
  function dist2(ax, az, bx, bz) { return Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz)); }
  function spaceAt(x, z) { return LevelGraph.spaceAt(LEVEL, x, z); }
  // 2026-11-19: the floor height at (x, z): the highest raised floor there, else the room's sunk floor, else 0
  function floorUnder(x, z) {
    var t = null; (LEVEL.platforms || []).forEach(function (q) { if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) t = t == null ? q.top : Math.max(t, q.top); });
    if (t != null) return t;
    var id = spaceAt(x, z), sp = id && LevelGraph.byId(LEVEL)[id]; return sp && sp.sink ? -sp.sink : 0;
  }
  function mat(c) { return mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c })); }
  function basic(c) { var k = 'b' + c; return mats[k] || (mats[k] = new THREE.MeshBasicMaterial({ color: c })); }

  // ---------------------------------------------------------------- setup
  function init(sc) {
    scene = sc;
    if (typeof location !== 'undefined' && /[?&]pirates(&|=|$)/.test(location.search)) P().test = true; // ?pirates: first Pirate early, short gaps
    cands = SpawnRules.candidates(LEVEL, P().spawn);
    var F = CONFIG.look.flashlight;
    beam = PirateLight.beamShape(F, P().light);
    for (var i = 0; i < P().flashlightPool; i++) {
      var sl = new THREE.SpotLight(F.colour, 0, F.distance, F.angle * (F.glow || 1), F.penumbra, F.decay);
      sl.castShadow = false; scene.add(sl); scene.add(sl.target); spots.push(sl);
    }
    muzzleLight = new THREE.PointLight(0xffc070, 0, P().light.muzzle.radius); scene.add(muzzleLight);
    for (var t = 0; t < 10; t++) {
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      var ln = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe6b0 })); ln.visible = false; ln.frustumCulled = false; scene.add(ln);
      tracers.push({ line: ln, t: 0 });
    }
    for (var s = 0; s < 24; s++) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xffc060 }));
      m.visible = false; scene.add(m); sparks.push({ mesh: m, t: 0, vx: 0, vy: 0, vz: 0 });
    }
    for (var id in CONFIG.weapons) if (CONFIG.weapons[id].noise) WEAPON_NOISE[CONFIG.weapons[id].noise] = true;
    reset();
  }

  function reset() {
    clearAll();
    spawnSt = PirateSpawn.create(P());
    stats = { spawned: 0, kills: 0, deaths: 0 }; lastSpawn = ''; flashes = []; squads = {}; voiceG = {}; nearG = {}; radioG = {}; radioQ = [];
    pressReset();
  }
  function clearAlive() { list.forEach(removeModel); list = []; }
  function clearAll() {
    clearAlive();
    corpses.forEach(function (c) { scene.remove(c.model); if (c.box) Loot.removeBox(c.box); }); corpses = [];
  }
  function removeModel(p) { if (p.tgtLine) scene.remove(p.tgtLine); scene.remove(p.model); if (p.label) scene.remove(p.label); if (p.cone) scene.remove(p.cone); if (p.pathLine) scene.remove(p.pathLine); if (p.marker) scene.remove(p.marker); }

  // ---------------------------------------------------------------- spawning
  function newPirate(type, x, z, yaw, loadout) {
    var C = P(), T = C.types[type], p = PirateBrain.create(type, nextId++, x, z, yaw), CB = loadout && loadout.circle;
    if (CB) p.cb = CB; // 2026-11-30 The Circle C2: a deathmatch bot (CircleBot brain; type = its look only, R2068)
    p.kind = 'pirate'; p.y = 0; p.radius = C.radius; p.height = C.height; p.hp = p.maxHp = (C.hpByType && C.hpByType[type]) || C.maxHp; // 2026-11-28: HP per type
    p.bleed = typeof BleedRules !== 'undefined' ? BleedRules.create() : null; // 2026-11-28: Bleeds (bleedStep)
    if (CB) p.hp = p.maxHp = CONFIG.circle.bot.hp || CONFIG.player.maxHp; // a fair fight: the player's HP
    p.space = (spaceAt(x, z) || {}).id; p.flashlight = CB ? !!CB.light : !!T.flashlight; p.slowT = 0; p.hurtT = 0; p.flashT = 0; p.fireAnimT = 0; p.stepT = 0.3; p.moving = 0;
    p.act = ''; p.actProgress = 0; p.lootRef = null; p.lootSkip = {}; p.lootT = 0; p.lootOpened = false; p.cutT = 0; p.cutNoiseT = 0; p.sparkT = 0; p.cutDoor = null;
    p.crouchAmt = (T.crouched && !p.cb) ? 1 : 0; p.recent = []; p.stuckT = 0; p.lastX = x; p.lastZ = z; p.avoid = null; p.cooldownTick = 0; p.light = 0; p.steerPt = null; p.dbgKey = '';
    // 2026-11-17 (Laurent): two grids. p.inv = the loot it finds in the raid (the player's 5 x 4, CONFIG.pirates.inventoryScale);
    // p.gear = its spawn gear (weapon, ammo, Stash Key, Crowbar), which does not take loot space (CONFIG.pirates.gearGrid)
    var g = PirateLoot.gridSize(CONFIG.inventory.cols, CONFIG.inventory.rows, C.inventoryScale), L = CONFIG.loot;
    p.inv = InvRules.create(g.cols, g.rows); p.gear = InvRules.create(C.gearGrid.cols, C.gearGrid.rows);
    var lo = loadout || PirateSpawn.loadout(C, Math.random, type);
    p.weaponId = lo.weapon; p.wd = CombatRules.weaponDef(CONFIG.weapons, lo.weapon);
    // 2026-11-24 (Laurent): a type with attachRoll (the Rogue) gets a random attachment set (CONFIG.pirates.attachRoll); the gun's numbers
    // (magazine, reload, noise, spread) follow it as the player's do, and the set stays on the gun it drops
    p.attach = lo.attach !== undefined ? lo.attach : T.attachRoll ? PirateSpawn.rollAttach(C.attachRoll, CONFIG.attachments, (CONFIG.weaponModels || {}).views, lo.weapon, attachRarity, Math.random) : null;
    p.amods = p.attach ? AttachRules.mods(CONFIG.attachments, p.attach) : null; // per-shot ones (the shot's sound and volume)
    if (p.attach) p.wd = AttachRules.effective(CONFIG.attachments, p.wd, p.attach);
    p.w = CombatRules.createWeapon(p.wd, 0);
    var wi = LootRules.weaponItem(L, lo.weapon, p.wd.magSize); if (p.attach) wi.attach = p.attach; InvRules.autoAdd(p.gear, wi, L.stackLimit); p.weaponItem = wi;
    if (p.wd.family === 'ballistic') InvRules.addAmmo(p.gear, p.wd.ammo, C.startSpareMags * p.wd.magSize * (p.wd.ammoPerRound || 1), L.stackLimit, function (f, n) { return LootRules.ammoItem(L, f, n); }, L.cellSize);
    else InvRules.addAmmo(p.gear, p.wd.family, C.startFuelCells * (L.cellSize[p.wd.family] || 60), L.stackLimit, function (f, n) { return LootRules.ammoItem(L, f, n); }, L.cellSize);
    if (!CB && (lo.stashKey || T.stashKey)) InvRules.autoAdd(p.gear, LootRules.stashKeyItem(L), L.stackLimit); // T.stashKey: the Rogue, always (2026-11-20)
    if (!CB && (lo.crowbar || T.crowbar)) InvRules.autoAdd(p.gear, LootRules.weaponItem(L, 'crowbar', 0), L.stackLimit); // 2026-11-17: it can pry doors with the power off
    p.pryDoor = null;
    // 2026-11-20 (Laurent, R914, R915): the Rogue carries the key of one door still locked by a key, at random (none left: no key),
    // and uses it itself. Its goal memory: the stash spots it checked and the goal rooms it reached (CONFIG.pirates.rogue.goals).
    p.doorKey = null; p.rGoal = null; p.rFound = null; p.rDone = { spots: {}, rooms: {} }; p.rWatchT = 0;
    if (T.doorKey && !CB) {
      var kl = PirateLoot.pickKeyLock(Doors.all().map(function (d) { return d.state; }), Math.random), ki = kl && LootRules.doorKeyItem(L, kl);
      if (ki && InvRules.autoAdd(p.gear, ki, L.stackLimit) !== false) p.doorKey = ki;
    }
    // 2026-11-16 (R430): some Pirates carry Cigarettes; it smokes one when it calls a truce with a smoking player (CONFIG.smoking.pirate)
    var SP = CONFIG.smoking && CONFIG.smoking.pirate; p.truceT = 0; p.smoke = null;
    if (SP && !CB && Math.random() < SP.carryChance) { var cg = LootRules.pickItem(L, 'valuable:' + (SP.item || CONFIG.smoking.item)); if (cg) { cg.count = SP.carry[0] + Math.floor(Math.random() * (SP.carry[1] - SP.carry[0] + 1)); InvRules.autoAdd(p.gear, cg, L.stackLimit); } }
    // 2026-11-17 (R566): the Mercenary wears the Security Plate: Armour Level and an HP layer used up first (as the player's), dropped on its body
    p.armourId = T.armour || null; p.armourLvl = 0; p.armourHp = 0; p.armourMax = 0; p.grudge = false;
    if (CB) p.armourId = CB.armour || null; // The Circle: the class's armour and helmet (R2071), not the look's
    var AS = p.armourId && CONFIG.armour.stats[p.armourId]; if (AS) { p.armourLvl = AS.level; p.armourHp = p.armourMax = AS.hp; }
    p.helmetId = CB ? CB.helmet || null : T.helmet || null; p.maskId = CB ? CB.mask || null : null; // The Circle: the Worker's Welding Mask // 2026-11-21 (R1110): Raiders and Rogues wear the helmet on their model (CONFIG.helmets), dropped on death
    p.fireRange = Math.min((CB ? CONFIG.circle.bot.fireRange[lo.weapon] : 0) || C.shooting.fireRange[lo.weapon] || 10, p.wd.range);
    p.melee = p.wd.fireMode === 'stream'; // the Cutting Torch: it has to get close (tactics: rush or hold)
    p.model = buildModel(p); p.model.userData.hostile = true; scene.add(p.model); // 2026-11-21: Apex Sight outline
    var mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), basic(STATE_COL.wander)); mk.visible = showDebug; scene.add(mk); p.marker = mk;
    list.push(p); stats.spawned++; stats.byType = stats.byType || {}; stats.byType[p.type] = (stats.byType[p.type] || 0) + 1; // 2026-11-18: the run report's Pirate line
    return p;
  }

  // An attachment's rarity (CONFIG.loot.items.attachment), for the Rogue's attachment roll
  function attachRarity(id) { return PirateSpawn.attachRarity(CONFIG.loot, CONFIG.attachments, id); }

  // type: 'rat' ... 'raider' (a group of C.raiderGroupSize), 'exMarine' (Solo), 'exMarineSquad' (a group of Ex-Marines). Returns the Pirates made.
  // 2026-11-22: a group key (CONFIG.pirates.groups) makes a squad of its member type, the first one its leader
  function spawn(type, x, z, opts) {
    opts = opts || {};
    var C = P(), sp = spaceAt(x, z), out = [], member = PirateSpawn.groupOf(C, type);
    if (member && opts.single) type = member;
    else if (member) {
      var spots2 = PirateSpawn.groupSpots({ x: x, z: z, space: sp ? sp.id : null }, sp, C.raiderGroupSize, C.spawn.groupSpacing), id = 'sq' + (nextSquad++);
      spots2.forEach(function (s, i) {
        var p = newPirate(member, s.x, s.z, opts.yaw !== undefined ? opts.yaw : Math.random() * Math.PI * 2, opts.loadout);
        p.squad = id; p.squadIndex = i; p.leader = i === 0; out.push(p);
      });
    } else out.push(newPirate(type, x, z, opts.yaw !== undefined ? opts.yaw : Math.random() * Math.PI * 2, opts.loadout));
    return out;
  }

  // Debug / tests: spawn in a named space (a free point), or in front of the player when spaceId is left out
  function spawnNow(type, spaceId, ctxPlayer, loadout) {
    var sp = spaceId ? LevelGraph.byId(LEVEL)[spaceId] : null, pt = null;
    if (sp) pt = freePoint(sp, 1.2);
    else if (ctxPlayer) {
      var fx = -Math.sin(ctxPlayer.yaw), fz = -Math.cos(ctxPlayer.yaw), here = spaceAt(ctxPlayer.x, ctxPlayer.z);
      for (var d = 9; d >= 3 && !pt; d -= 1) { var x = ctxPlayer.x + fx * d, z = ctxPlayer.z + fz * d; if (here && spaceAt(x, z) === here) pt = { x: x, z: z }; }
      if (!pt) pt = { x: ctxPlayer.x, z: ctxPlayer.z };
    }
    if (!pt) return [];
    return spawn(type, pt.x, pt.z, { yaw: ctxPlayer ? Math.atan2(ctxPlayer.x - pt.x, ctxPlayer.z - pt.z) : undefined, loadout: loadout });
  }

  function spawnStep(dt, ctx) {
    var C = P();
    if (!spawnSt || !C.enabled) return;
    // Raid type (R360): Infestation has no Pirates; others move the first spawn and scale the gaps. Not in the ?pirates test mode.
    var rd = C.test ? null : ctx.raid || null;
    if (rd) {
      if (rd.rate <= 0) return;
      if (!spawnSt.raidFirst) { spawnSt.raidFirst = true; spawnSt.next = rd.firstAt ? rd.firstAt[0] + Math.random() * (rd.firstAt[1] - rd.firstAt[0]) : spawnSt.next * rd.first; } // R361: Raid Party and Hot Zone: inside the first 30 s
    }
    // D8 (2026-11-27, CONFIG.director.confront): the time to the next batch runs faster in a Peak (slower in the breathers), and a Peak
    // that begins with no Pirate near you brings the next batch in soon (only once the raid's first batch has come)
    var K = CONFIG.director.confront;
    if (rd && K && K.on) {
      if (rd.phaseRate != null && rd.phaseRate !== 1 && spawnSt.spawned > 0) spawnSt.next -= (rd.phaseRate - 1) * dt;
      if (rd.peaks != null && spawnSt.peaks !== rd.peaks) {
        var fresh = spawnSt.peaks != null && (rd.phase === 'peak' || rd.phase === 'extraction'); spawnSt.peaks = rd.peaks;
        var PB = K.peakBatch, inT = PB && ctx.t + PB.in[0] + Math.random() * (PB.in[1] - PB.in[0]);
        if (fresh && PB && spawnSt.spawned > 0 && spawnSt.next - ctx.t > PB.inMax && !anyNear(PB.ifNoneWithin, rd)) { spawnSt.next = inT; spawnSt.near = PB.near || 0; lastSpawn = 'Peak: next batch brought in'; }
      }
    }
    // 2026-11-29 (P11): the threat level speeds the time to the next batch (after the first) and raises the smart types' odds
    var THc = PRc() && PRc().threat, lvl = press ? press.threat.level : 0;
    if (THc && THc.on && lvl > 0 && spawnSt.spawned > 0) spawnSt.next -= lvl * THc.paceBoost * dt;
    C = threatWeights(C);
    if (!spawnSt.startDone) { spawnSt.startDone = true; if (C.startCount > 0) startSpawn(C, ctx); } // 2026-11-28: the raid-start batch
    var units = PirateSpawn.units(C, list);
    if (!PirateSpawn.due(spawnSt, C, { t: ctx.t, units: units })) return;
    // D5 (R356): a batch of 2 to 3 at separate out-of-sight spots, or one Raider group; what does not fit under the cap is dropped (at least minSize, else it waits)
    var batch = PirateSpawn.fitBatch(C, PirateSpawn.rollBatch(C, Math.random), C.maxAlive - units);
    if (!batch) { PirateSpawn.failed(spawnSt, C, ctx.t); lastSpawn = 'no room for a batch'; return; }
    var seenFn = function (s) { return ctx.seen(s.x, 0.5, s.z); }, spots = [], made = [], pool = SpawnRules.notCleared(cands, ctx.cleared); // 2026-11-28: never in a room you cleared
    var near = spawnSt.near > 0 && rd && rd.dist ? { walk: spawnSt.near, target: 1, dist: rd.dist } : null; // D8: the batch a Peak brought in comes near you
    batch.forEach(function (type) {
      for (var k = 0; k < C.batch.tries; k++) {
        var spot = near ? SpawnRules.pickNear(C.spawn, pool, ctx.player, false, seenFn, Math.random, near) : SpawnRules.pick(C.spawn, pool, ctx.player, false, seenFn, Math.random);
        if (!spot) break;
        if (spots.some(function (q) { return dist2(q.x, q.z, spot.x, spot.z) < C.batch.minSpacing; })) continue; // not on top of each other
        spots.push(spot); made = made.concat(spawn(type, spot.x, spot.z, {}).map(function (m) { return { p: m, type: type, space: spot.space }; }));
        return;
      }
    });
    if (!made.length) { PirateSpawn.failed(spawnSt, C, ctx.t); lastSpawn = 'no allowed spot (retrying)'; return; }
    PirateSpawn.spawned(spawnSt, C, ctx.t, Math.random); spawnSt.near = 0;
    if (rd) spawnSt.next = ctx.t + (spawnSt.next - ctx.t) / rd.rate;
    var names = batch.map(function (t, i) { return t + (t === 'raider' ? ' group' : '') + ' in ' + (spots[i] ? spots[i].space : '?'); });
    lastSpawn = 'batch of ' + batch.length + ' (' + names.join(', ') + ') at ' + Math.round(ctx.t) + ' s';
  }

  // 2026-11-28 (Laurent): C.startCount Pirates at once when the raid begins, each at its own out-of-sight spot (batch.minSpacing apart)
  function startSpawn(C, ctx) {
    var types = PirateSpawn.startBatch(C, Math.random), seenFn = function (s) { return ctx.seen(s.x, 0.5, s.z); }, spots = [], n = 0;
    var pool = SpawnRules.notCleared(cands, ctx.cleared);
    types.forEach(function (type) {
      for (var k = 0; k < C.batch.tries * 4; k++) {
        var spot = SpawnRules.pick(C.spawn, pool, ctx.player, false, seenFn, Math.random);
        if (!spot) break;
        if (spots.some(function (q) { return dist2(q.x, q.z, spot.x, spot.z) < C.batch.minSpacing; })) continue;
        spots.push(spot); n += spawn(type, spot.x, spot.z, {}).length;
        return;
      }
    });
    lastSpawn = 'raid start: ' + spots.length + ' of ' + types.length + ' (' + n + ' Pirates)';
  }

  // D8: is a living Pirate within `walk` m of walking from you (rd.dist: the director's walking distance from your space)
  function anyNear(walk, rd) {
    return list.some(function (p) { return p.mode !== 'dead' && p.hp > 0 && rd.dist({ x: p.x, z: p.z, space: p.space }) <= walk; });
  }

  // D8 (2026-11-27, Laurent: "more confrontations with pirates"): the director tips off up to n Pirates to where you are. Each hears it as
  // a noise of yours (o.fill of its meter at once, as a radio callout) and comes to look. o: { player, space, fill, reach (m of walking),
  // steer(type) -> 'pull' | 'push' | null, dist(point) }. Pulled types first, then the nearest. Returns how many were tipped.
  function tip(n, o) {
    var C = P(); if (!C.enabled || !o || !o.player || !o.space || n <= 0) return 0;
    var cands = [];
    list.forEach(function (p) {
      if (p.mode === 'dead' || p.hp <= 0 || p.truceT > 0 || p.erratic === 'flee' || p.erratic === 'cower') return;
      if (p.meter >= 1 && p.target === 'player') return;                   // already after you
      if (isMerc(p) && mercCalm(p)) return;                                 // a calm Mercenary keeps to its own business (the Trust Factor)
      var s = o.steer ? o.steer(p.type) : null; if (s === 'push') return;   // this phase sends that type away from you
      var d = o.dist({ x: p.x, z: p.z, space: p.space }); if (!(d <= o.reach)) return;
      cands.push({ p: p, d: d, pull: s === 'pull' });
    });
    cands.sort(function (a, b) { return (b.pull - a.pull) || (a.d - b.d); });
    var pl = o.player;
    cands.slice(0, n).forEach(function (c) {
      c.p.heard.push({ x: pl.x, z: pl.z, d: 0, r: 1, fill: o.fill, kind: 'director', hostile: true, own: false, door: false, gun: false, key: 'player' });
    });
    stats.tips = (stats.tips || 0) + Math.min(n, cands.length);
    return Math.min(n, cands.length);
  }

  // ---------------------------------------------------------------- the grey box (and the model)
  function modelOn() { return P().useModel && typeof PirateModel !== 'undefined' && typeof PirateAnim !== 'undefined'; }
  function buildModel(p) {
    var C = P(), T = C.types[p.type], G = C.grey, g;
    if (modelOn()) {
      var opts = PirateModel.options(), opt = C.modelOption || (opts[0] && opts[0].id);
      g = PirateModel.make(opt, { type: p.type, weapon: p.weaponId === 'torchPirate' || p.weaponId === 'torch' ? 'torch' : ['bulkhead', 'p9', 'whisper', 'carbine', 'carbineQ', 'simplePistol', 'smg', 'bullpup', 't00b', 'vulcan', 'rifle', 'pocketShotgun'].indexOf(p.weaponId) >= 0 ? p.weaponId : 'muncher', attach: p.attach, flashlight: !!p.flashlight, typeMarks: !!C.typeMarks }); // 2026-11-24: the Rogue's Slate-1, Kestrel, Gremlin
      g.userData.anim = true;
    } else {
      g = new THREE.Group();
      var body = new THREE.Group(); g.add(body); g.userData.body = body;
      var add = function (w, h, d, x, y, z, m) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; body.add(b); return b; };
      add(0.5, 0.7, 0.3, 0, 1.05, 0, mat(G.body)); add(0.42, 0.7, 0.26, 0, 0.35, 0, mat(G.body)); add(0.26, 0.26, 0.26, 0, 1.55, 0, mat(G.body));
      add(0.1, 0.06, 0.16, 0, 1.55, 0.2, basic(0xffffff));                         // facing marker (the nose)
      add(0.54, 0.1, 0.34, 0, 1.25, 0, mat(G.bands[p.type] || 0xffffff));          // colour band per type
      add(0.1, 0.12, 0.5, 0.3, 1.1, 0.35, mat(0x2a2a2a));                          // the weapon
      var muzzle = new THREE.Object3D(); muzzle.position.set(0.3, 1.1, 0.62); body.add(muzzle);
      var lamp = null;
      if (p.flashlight) { add(0.08, 0.08, 0.08, -0.3, 1.1, 0.45, basic(G.lens)); lamp = new THREE.Object3D(); lamp.position.set(-0.3, 1.1, 0.5); body.add(lamp); }
      g.userData.muzzle = muzzle; g.userData.lamp = lamp; g.userData.hitHeight = C.height;
    }
    var flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 4.5, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7030, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    flame.geometry.translate(0, 2.25, 0); flame.rotation.x = Math.PI / 2; flame.visible = false;
    (g.userData.muzzle || g).add(flame); g.userData.flame = flame;
    g.position.set(p.x, 0, p.z); g.rotation.y = p.yaw;
    return g;
  }

  // ---------------------------------------------------------------- doors and routes
  // 2026-11-24 performance part 5: built again only when a list changes (a new array, its length or its ends); it ran every frame
  // (750 doors and 1,000 spaces on Asclepius, about 0.3 ms). Nothing changes a door's id or a space's kind during a run.
  var doorIx = { a: null, an: -1, a0: null, b: null, bn: -1, b0: null, c: null, cn: -1, c0: null };
  function listSame(l, k) { var n = l ? l.length : -1, x = doorIx; if (x[k] === l && x[k + 'n'] === n && x[k + '0'] === (n > 0 ? l[n - 1] : null)) return true; x[k] = l; x[k + 'n'] = n; x[k + '0'] = n > 0 ? l[n - 1] : null; return false; }
  function indexDoors() {
    var da = Doors.all(), ld = LEVEL.doors, ls = LEVEL.spaces;
    if (env.door && P().fastLookups !== false && listSame(da, 'a') & listSame(ld, 'b') & listSame(ls, 'c')) return; // & (not &&): every key kept up to date
    env.door = {}; da.forEach(function (d) { env.door[d.def.id] = d; }); env.doorDef = {}; (ld || []).forEach(function (d) { env.doorDef[d.id] = d; });
    env.spaceKind = {}; (ls || []).forEach(function (s) { env.spaceKind[s.id] = s.kind; }); } // F4: which spaces are elevator cars
  // A door a Pirate can route through: open, or closed and not locked, or Disabled or Blocked (it cuts it). Never Locked (R250, R345 2026-11-13: Blocked too)
  // The Crowbar model in the right hand (made the first time it pries; the animator shows it only while prying), claw forward
  function crowbarInHand(p) {
    var u = p.model && p.model.userData; if (!u || !u.anim || !u.parts || u.parts.crowbar || !u.parts.weapon || typeof CrowbarModel === 'undefined') return;
    var w = u.parts.weapon, piv = new THREE.Group(), cb = CrowbarModel.make(CONFIG.weaponModels.views.crowbar.option);
    piv.position.copy(w.position); cb.rotation.x = Math.PI / 2; piv.add(cb); piv.visible = false; w.parent.add(piv); u.parts.crowbar = piv;
  }
  // 2026-11-17: a Pirate with a Crowbar anywhere in its inventory can pry a door open while the power is off (Doors.canPry)
  // 2026-11-17: everything it carries, gear grid then loot grid; ammo counts from both (gear first)
  function carried(p) { return InvRules.allItems(p.gear || InvRules.create(1, 1)).concat(InvRules.allItems(p.inv)); }
  function ammoAll(p, fam) { return (p.gear ? InvRules.ammoTotal(p.gear, fam) : 0) + InvRules.ammoTotal(p.inv, fam); }
  function takeAmmoAll(p, fam, n) { var got = p.gear ? InvRules.takeAmmo(p.gear, fam, n) : 0; if (got < n) InvRules.takeAmmo(p.inv, fam, n - got); }
  function hasStashKey(p) { var n = CONFIG.loot.containers.stash.needsKey; return !!p && carried(p).some(function (it) { return it.kind === 'key' && it.unique === n; }); } // 2026-11-20
  function hasCrowbar(p) { return !!p && carried(p).some(function (it) { return it.kind === 'weapon' && it.weapon === 'crowbar'; }); }
  var navCrow = false; // set by steer / pathFrom for the Pirate being routed: its unpowered pryable doors are routable
  // 2026-11-20 debug: Pirates.prof(true) times the costly calls (grid walks, goal picks); Pirates.prof() reads { name: [ms total, calls, worst] }
  var PROF = null;
  function timed(name, fn) { return function () { if (!PROF) return fn.apply(this, arguments); var a = performance.now(), r = fn.apply(this, arguments), d = performance.now() - a, e = PROF[name] || (PROF[name] = [0, 0, 0]); e[0] += d; e[1]++; if (d > e[2]) e[2] = d; return r; }; }
  var navKey = null;  // 2026-11-20: the routed Pirate's door key (the Rogue): a door it fits is routable while powered
  var navAvoid = null; // 2026-11-17 erratic flee: { spaceId: true } rooms holding a threat it sees (not its own), routed round when it can
  function routable(id) {
    if (navAvoid) { var dl = env.doorDef[id]; if (dl && (navAvoid[dl.a] || navAvoid[dl.b])) return false; }
    var d = env.door[id]; if (!d) return Doors.passable(id); // no door object: a seam inside a shaped room (always open), or nothing
    if (DoorRules.isPassable(d.state, CONFIG.doors)) return true;
    if (d.def.elevator) return typeof Elevator !== 'undefined' && Elevator.usable(id); // F4: a shut elevator door: only by calling the car (never by hand)
    if (!d.def.exit && !Doors.powered(d) && navCrow) return Doors.canPry(d);
    if (d.def.exit || !Doors.powered(d)) return false;     // the exit; or no power: the door stays as it is (R242)
    if (d.state.locked) return DoorRules.canCut(d.state) || (!!navKey && DoorRules.keyFits(d.state, navKey));
    return true;
  }
  function pathFrom(p, tx, tz) {
    var ts = spaceAt(tx, tz); if (!ts || !p.space) return Infinity;
    navCrow = hasCrowbar(p); navKey = p.doorKey || null;
    var dd = NavRules.pathDistance(LEVEL, { x: p.x, z: p.z, space: p.space }, { x: tx, z: tz, space: ts.id }, routable);
    navCrow = false; navKey = null; return dd;
  }

  // 2026-11-18 (Laurent: a Mercenary spinning at the Control Room's doors): a point dist m from the door on that side, brought
  // closer to the door while a prop covers it (the Control Room's consoles stand where the 2 m point fell, so it could never be
  // reached and the Pirate circled it)
  function doorPoint(d, spaceId, dist) {
    var r = P().radius + P().move.avoidMargin + 0.05, pt = null; // the room moveToward's prop avoidance keeps
    [1, 0.75, 0.55, 0.4].some(function (k) { pt = NavRules.doorSidePoint(LEVEL, d, spaceId, Math.max(0.6, dist * k)); return !blockedPoint(pt.x, pt.z, r); });
    return pt;
  }
  // Where to head this frame: { x, z } or { x, z, door, atDoor } (stop and work the door) or { fail: true }
  // 2026-11-20 (a Rogue circling in Ring Station's Living Spaces: a table stands across the seam between two pieces of the room, and
  // the crossing point fell inside it, so no walk could reach it): a crossing point inside a prop slides along the seam to the nearest
  // free point, keeping how far past the seam it was
  function freeSeamPoint(d, q) {
    var r = P().radius + 0.1; if (!blockedPoint(q.x, q.z, r)) return q;
    var onZ = d.axis === 'z', half = (d.w || 2) / 2, c0 = onZ ? d.x : d.z, u0 = onZ ? q.x : q.z, best = null, bd = Infinity;
    for (var t = c0 - half + r; t <= c0 + half - r + 1e-6; t += 0.2) {
      var x = onZ ? t : q.x, z = onZ ? q.z : t;
      if (!spaceAt(x, z) || blockedPoint(x, z, r)) continue;
      var dd = Math.abs(t - u0); if (dd < bd) { bd = dd; best = { x: x, z: z }; }
    }
    return best || q;
  }
  // 2026-11-30 (Laurent, RIG-Circle: "Pirates are getting stuck at the top of stairs"): a point to head for in the same room on
  // another floor height (a door on a raised landing, ROOM ???'s Supervisor door; a sunk stair room's landing) was walked at in a
  // straight line, into the side of the raised floor. Now the Pirate goes by a stair in its room that joins the two heights: to its
  // near end, up or down it, then on. The room's stairs from LEVEL.steps (one entry per stair id), built once per level.
  var stairIdx = null, stairLevel = null;
  function roomStairs() {
    if (stairLevel === LEVEL && stairIdx) return stairIdx;
    var by = {}; stairLevel = LEVEL; stairIdx = [];
    (LEVEL.steps || []).forEach(function (b) {
      if (!b.stair || !b.run) return;
      var s = by[b.stair] || (by[b.stair] = { id: b.stair, x0: b.minX != null ? b.minX : b.x0, x1: b.maxX != null ? b.maxX : b.x1, z0: b.minZ != null ? b.minZ : b.z0, z1: b.maxZ != null ? b.maxZ : b.z1, axis: b.run.axis, dir: b.run.dir });
      s.x0 = Math.min(s.x0, b.minX != null ? b.minX : b.x0); s.x1 = Math.max(s.x1, b.maxX != null ? b.maxX : b.x1);
      s.z0 = Math.min(s.z0, b.minZ != null ? b.minZ : b.z0); s.z1 = Math.max(s.z1, b.maxZ != null ? b.maxZ : b.z1);
    });
    Object.keys(by).forEach(function (k) {
      var s = by[k], o = 0.7, cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
      if (s.axis === 'x') { s.foot = { x: s.dir > 0 ? s.x0 - o : s.x1 + o, z: cz }; s.top = { x: s.dir > 0 ? s.x1 + o : s.x0 - o, z: cz }; }
      else { s.foot = { x: cx, z: s.dir > 0 ? s.z0 - o : s.z1 + o }; s.top = { x: cx, z: s.dir > 0 ? s.z1 + o : s.z0 - o }; }
      var fs = spaceAt(s.foot.x, s.foot.z), tsp = spaceAt(s.top.x, s.top.z);
      if (!fs || !tsp) return;
      s.footSpace = fs.id; s.topSpace = tsp.id; s.footH = floorUnder(s.foot.x, s.foot.z); s.topH = floorUnder(s.top.x, s.top.z);
      if (s.topH - s.footH > 0.4) stairIdx.push(s);
    });
    return stairIdx;
  }
  function viaStairs(p, r) {
    if (!r || r.fail || r.climbing || p.climb || r.x == null) return r;
    var hp = p.y || 0, ht = r.h != null ? r.h : floorUnder(r.x, r.z), up;
    // a point on a stair's own step counts at that step's top (The RIG's Office door: its approach point is on the top step, and
    // counting it at 0 sent a Pirate near the top back down and up for good)
    (LEVEL.steps || []).forEach(function (b) {
      var x0 = b.minX != null ? b.minX : b.x0, x1 = b.maxX != null ? b.maxX : b.x1, z0 = b.minZ != null ? b.minZ : b.z0, z1 = b.maxZ != null ? b.maxZ : b.z1;
      if (r.h == null && r.x >= x0 && r.x <= x1 && r.z >= z0 && r.z <= z1 && b.top > ht) ht = b.top;
    });
    up = ht > hp;
    var root = function (id) { var s = id && LevelGraph.byId(LEVEL)[id]; return s ? (s.splitOf || s.group || s.id) : id; }, mine = root(p.space), best = null, bd = Infinity;
    // already on a stair: on to the end at the target's height, off the stair, before anything else (partway up its height matches
    // neither end, and near the top it is within 0.4 m of the goal's; let go of there, it cut across to the goal into the stair's rail)
    var onS = roomStairs().filter(function (s) { return hp > s.footH + 0.1 && hp < s.topH - 0.1 && p.x > s.x0 - 0.3 && p.x < s.x1 + 0.3 && p.z > s.z0 - 0.3 && p.z < s.z1 + 0.3; })[0];
    if (onS && r.x > onS.x0 - 0.3 && r.x < onS.x1 + 0.3 && r.z > onS.z0 - 0.3 && r.z < onS.z1 + 0.3) return r; // the point is on this stair: straight to it
    if (onS) {
      if (Math.abs(ht - onS.topH) < 0.4 || ht > onS.topH) return { x: onS.top.x, z: onS.top.z, viaStair: onS.id, straight: true, ht: ht };
      if (Math.abs(ht - onS.footH) < 0.4 || ht < onS.footH) return { x: onS.foot.x, z: onS.foot.z, viaStair: onS.id, straight: true, ht: ht };
    }
    if (Math.abs(ht - hp) < 0.4) return r;
    roomStairs().forEach(function (s) {
      if (root(s.footSpace) !== mine && root(s.topSpace) !== mine) return;
      var from = up ? s.footH : s.topH, to = up ? s.topH : s.footH;
      if (Math.abs(from - hp) > 0.4 || Math.abs(to - ht) > 0.4) return;
      var e = up ? s.foot : s.top, d = dist2(p.x, p.z, e.x, e.z);
      if (d < bd) { bd = d; best = s; }
    });
    if (!best) return r;
    var on = p.x > best.x0 - 0.3 && p.x < best.x1 + 0.3 && p.z > best.z0 - 0.3 && p.z < best.z1 + 0.3;
    var entry = up ? best.foot : best.top, exit = up ? best.top : best.foot;
    var pt = on || dist2(p.x, p.z, entry.x, entry.z) < 0.5 ? exit : entry;
    // straight: walked without steering round props: on a stair its rails sit inside radius + avoidMargin of the middle (a 1.5 m stair
    // with a rail each side read as blocked, and the Pirate stopped partway); the rails still stop it bodily
    return { x: pt.x, z: pt.z, viaStair: best.id, straight: pt === exit, ht: ht };
  }
  // The stair point is steered to like any point, so a room drawn in pieces (The RIG's Work Bay) is crossed seam by seam on the way
  // to it. The goal itself is checked first when it is in the same room (else the seam toward the goal's piece and the stair in the
  // other piece sent the Pirate back and forth over the seam).
  // 2026-11-30 (RIG-Circle, The RIG's Admin): the crossing point of a seam lies on the line toward the next waypoint; with furniture on
  // that line (the 3 m round table and its chairs by the catwalk) the point could not be walked to and the Pirate jittered by the
  // table for good. When the straight walk to it is blocked, points along the seam every 0.5 m are tried: the shortest way through
  // one it can walk straight to (and on from, if any), else the point as before
  function clearSeamPoint(p, d, q, next) {
    var r = P().radius + 0.05;
    if (!firstBlocker(p.x, p.z, q.x, q.z, r)) return q;
    var onZ = d.axis === 'z', half = (d.w || 2) / 2, c0 = onZ ? d.x : d.z, off = onZ ? q.z - d.z : q.x - d.x, best = null, bs = Infinity, bothOk = false;
    for (var t = c0 - half + r; t <= c0 + half - r + 1e-6; t += 0.5) {
      var x = onZ ? t : d.x + off, z = onZ ? d.z + off : t;
      if (!spaceAt(x, z) || blockedPoint(x, z, r) || firstBlocker(p.x, p.z, x, z, r)) continue;
      var on = !next || !firstBlocker(x, z, next.x, next.z, r), s = dist2(p.x, p.z, x, z) + (next ? dist2(x, z, next.x, next.z) : 0);
      if ((on && !bothOk) || ((on === bothOk) && s < bs)) { best = { x: x, z: z }; bs = s; bothOk = on; }
    }
    return best || q;
  }
  function steer(p, g) {
    var root = function (id) { var s = id && LevelGraph.byId(LEVEL)[id]; return s ? (s.splitOf || s.group || s.id) : id; };
    var gs = spaceAt(g.x, g.z), w;
    function on(w, ht) {
      // remembered until it stands at the other height or its goal moves: the stair's end can be in another piece of the room (The
      // RIG's Admin: the catwalk door in one piece, the stair's foot in the other), and asked afresh each frame the seam toward the
      // goal and the seam toward the stair took turns, so it crossed the seam back and forth
      if (ht != null) p.stairVia = { ht: ht, gx: g.x, gz: g.z, n: 900 };
      var a = steerRaw(p, w); a.viaStair = w.viaStair; if (w.straight && a.x === w.x && a.z === w.z) a.near = true; return a;
    }
    var sv = p.stairVia;
    if (sv && (--sv.n <= 0 || Math.abs((p.y || 0) - sv.ht) < 0.3 || dist2(g.x, g.z, sv.gx, sv.gz) > 2)) sv = p.stairVia = null;
    if (sv && (w = viaStairs(p, { x: sv.gx, z: sv.gz, h: sv.ht })) && w.viaStair) return on(w);
    if (gs && root(gs.id) === root(p.space) && (w = viaStairs(p, { x: g.x, z: g.z })) && w.viaStair) return on(w, w.ht);
    var r = steerRaw(p, g);
    w = viaStairs(p, r);
    if (w && w.viaStair) return on(w, w.ht);
    return r;
  }
  function steerRaw(p, g) {
    var mine = p.space, ts = spaceAt(g.x, g.z), tspace = ts ? ts.id : mine, C = P();
    if (!mine || mine === tspace) return { x: g.x, z: g.z };
    navCrow = hasCrowbar(p); navKey = p.doorKey || null; var route = null;
    if (p.erratic === 'flee' && p.avoidSpaces) { navAvoid = p.avoidSpaces; route = NavRules.route(LEVEL, mine, tspace, routable, LINKS); navAvoid = null; } // R555: round the threats first
    if (!route) route = NavRules.route(LEVEL, mine, tspace, routable, LINKS);
    navCrow = false; navKey = null;
    if (!route) return { fail: true };
    if (!route.length) return { x: g.x, z: g.z };
    var d = route[0], other = d.a === mine ? d.b : d.a, dd = env.door[d.id];
    if (d.kind === 'shaft') return shaftSteer(p, d, mine); // F3: up or down the shaft with the ledge grab (R630)
    if (d.kind === 'elevator') return elevSteer(p, d, mine); // F4: in the car: stand in it and press (R620)
    if (dd && dd.def.elevator && !DoorRules.isPassable(dd.state, CONFIG.doors)) { // F4: at the shut car door: call the car and wait
      var ea = NavRules.doorSidePoint(LEVEL, d, mine, C.doors.approach);
      if (dist2(p.x, p.z, ea.x, ea.z) < 1.0) { Elevator.aiCall(d.id); p.elevWait = true; return { x: p.x, z: p.z }; }
      return { x: ea.x, z: ea.z };
    }
    // 2026-11-20 (Ring Station: Housing 4's door stands 0.5 m past a seam of the Living Spaces, a strip too thin to stand in, so the
    // Pirate stopped at the seam for good): within 1 m of a seam whose next step is a door within 1.5 m of it, work that door as if across
    if (!dd && d.seam && route.length > 1 && !route[1].kind) {
      var d2 = route[1], acr = d.axis === 'x' ? Math.abs(p.x - d.x) : Math.abs(p.z - d.z), gap = d.axis === 'x' ? Math.abs(d2.x - d.x) : Math.abs(d2.z - d.z);
      if (d2.axis === d.axis && acr < 1.0 && gap < 1.5 && env.door[d2.id]) { mine = other; d = d2; other = d.a === mine ? d.b : d.a; dd = env.door[d.id]; }
    }
    var lat = d.axis === 'x' ? Math.abs(p.z - d.z) : Math.abs(p.x - d.x), along = d.axis === 'x' ? Math.abs(p.x - d.x) : Math.abs(p.z - d.z);
    var midPry = dd && dd.state.pry > 0 && dd.state.state !== 'open' && !Doors.powered(dd) && hasCrowbar(p); // 2026-11-17: finish prying before going through
    if (!dd && d.seam) { var nx = NavRules.afterFirst(route, mine, g), sq = clearSeamPoint(p, d, freeSeamPoint(d, NavRules.seamPoint(LEVEL, d, mine, other, p.x, p.z, P().radius, nx)), nx); return { x: sq.x, z: sq.z }; } // 2026-11-18 (a Mercenary spinning in a diagonal corridor): a seam inside a shaped room
    if (!dd || (DoorRules.isPassable(dd.state, CONFIG.doors) && !midPry)) { // no door object: a seam, always open
      if (lat < 0.45 && along < 2.2) { var far = doorPoint(d, other, 2.0); return { x: far.x, z: far.z }; }
      var near = doorPoint(d, mine, 1.6); return { x: near.x, z: near.z };
    }
    var ap = doorPoint(d, mine, C.doors.approach);
    if (dist2(p.x, p.z, ap.x, ap.z) < 0.5) return { x: ap.x, z: ap.z, door: dd, atDoor: true };
    return { x: ap.x, z: ap.z };
  }

  // ---- F4 (v1.67, R620): the elevator. In the car, stand in the middle and press once it is ready; everything in it rides along.
  function elevSteer(p, link, mine) {
    var e = NavRules.linkEnd(link, mine), other = link.a === mine ? link.b : link.a, sp = Elevator.spot(mine, p.id) || e;
    if (env.spaceKind && env.spaceKind[mine] === 'elevator' && dist2(p.x, p.z, sp.x, sp.z) < 0.45) { Elevator.aiPress(mine, other); p.elevWait = true; return { x: p.x, z: p.z }; }
    if (env.spaceKind && env.spaceKind[mine] === 'elevator') p.elevWait = true; // shuffling into place among the others is not being stuck
    return { x: sp.x, z: sp.z };
  }
  // A ride ended: everything in rect (the car it left) moves dx along x
  function shiftIn(rect, dx) {
    list.forEach(function (p) {
      if (p.mode === 'dead' || !ElevatorRules.inRect(rect, p.x, p.z)) return;
      p.x += dx; p.lastX = p.x; if (p.model) p.model.position.x += dx;
      if (p.lastSeen && ElevatorRules.inRect(rect, p.lastSeen.x, p.lastSeen.z, 1)) p.lastSeen = { x: p.lastSeen.x + dx, z: p.lastSeen.z };
      if (p.goal && ElevatorRules.inRect(rect, p.goal.x, p.goal.z, 1)) PirateBrain.setGoal(p, { x: p.goal.x + dx, z: p.goal.z });
      p.avoid = null; p.steerPt = null; p.stuckT = 0;
      var sp = spaceAt(p.x, p.z); if (sp) p.space = sp.id;
    });
  }
  // A ride with you in it starts (R620): a Pirate whose last sight or sound of you was at the car (within range m) follows you to the
  // car on the floor it goes to (it calls the car and rides after you)
  function followRide(rect, dx, range) {
    var cx = (rect.x0 + rect.x1) / 2, cz = (rect.z0 + rect.z1) / 2;
    list.forEach(function (p) {
      if (p.mode === 'dead' || ElevatorRules.inRect(rect, p.x, p.z)) return;
      if (p.target === 'player' && p.lastSeen && ElevatorRules.inRect(rect, p.lastSeen.x, p.lastSeen.z, range)) {
        p.lastSeen = { x: cx + dx, z: cz };
        if (p.goal && ElevatorRules.inRect(rect, p.goal.x, p.goal.z, range)) PirateBrain.setGoal(p, { x: cx + dx, z: cz });
      }
    });
  }

  // ---- F3 (v1.67, R630, R631): Pirates climb the shaft with the ledge grab, ledge by ledge (ShaftRules.chain), and go down
  // the same way, dropping from ledge to ledge (never more than floorLinks.shaft.pirateDrop m, so no fall damage). Partway they
  // move to the other floor's coordinates like the player. Each pull-up and landing clangs (R622: 12 m on both floors).
  var LINKS = { links: true, oneWay: true }; // R659 A: a shaft that can't be climbed is down only for Pirates
  // R659 A (2026-11-18): down a shaft with no way up, a Pirate steps off the rim on its side and drops to the floor below
  // (a two-point chain: the rim at the top, the shaft's middle at the bottom). It steps off the middle of the side nearest to
  // it (where a railing round the hole leaves its gap, R672). The landing takes fall damage (R631).
  function dropChain(sh, p) {
    var r = sh.lo, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, m = (P().radius || 0.4) + 0.15;
    var px = p.x - sh.dx, pz = p.z, ex = cx, ez = cz, dx = px - cx, dz = pz - cz;
    if (Math.abs(dx) * (r.z1 - r.z0) >= Math.abs(dz) * (r.x1 - r.x0)) ex = dx < 0 ? r.x0 - m : r.x1 + m; else ez = dz < 0 ? r.z0 - m : r.z1 + m;
    return [{ x: cx, z: cz, top: 0 }, { x: ex, z: ez, top: sh.H }];
  }
  function shaftSteer(p, link, mine) {
    var sh = (LEVEL.shafts || []).filter(function (q) { return q.id === link.shaft; })[0];
    // 2026-11-27 (stairwell-link-build-plan.md S3, R1678 A): a stairwell is walked through its points (ShaftRules.walk), not climbed
    var ch = sh ? (sh.stairs ? sh.walk || null : ShaftRules.chain(sh, CONFIG.climb.maxLedge, MapLoader.SHAFT_GAP)) : null;
    if (!ch && sh && link.downOnly && link.b === mine) ch = dropChain(sh, p);
    if (!ch) return { fail: true };
    var up = link.a === mine, st = up ? ch[0] : ch[ch.length - 1], sx = st.x + (up ? 0 : sh.dx), sz = st.z;
    if (dist2(p.x, p.z, sx, sz) < 0.35 * 0.35) { p.climb = { sh: sh, ch: ch, up: up, i: up ? 0 : ch.length - 1, hop: null, wait: 0, hi: !up }; p.x = sx; p.z = sz; return { x: sx, z: sz, climbing: true }; }
    return { x: sx, z: sz, near: dist2(p.x, p.z, sx, sz) < 2.5 }; // 2026-11-18: the last steps go straight in (the first ledge stands right beside this spot; steering round it circled for good)
  }
  function climbPoint(c, i) { var q = c.ch[i], o = { x: q.x, y: q.top, z: q.z }; if (c.hi) { o.x += c.sh.dx; o.y -= c.sh.H; } return o; }
  function climbStep(p, dt, ctx) {
    var c = p.climb, F = CONFIG.floorLinks.shaft, CC = CONFIG.climb;
    p.moving = 0; p.wantFire = false;
    if (!c.hop) {
      if (c.wait > 0) { c.wait -= dt; return; }
      var ni = c.i + (c.up ? 1 : -1);
      if (ni < 0 || ni >= c.ch.length) { p.climb = null; p.y = c.sh.stairs && !c.up ? (c.sh.base || 0) : 0; return; } // off at the top (the floor above) or the bottom
      var to = climbPoint(c, ni);
      if (c.sh.stairs) { // S3: walk to the next point of the stairwell at walking pace, rising or sinking with the steps
        var dd = Math.sqrt(Math.pow(to.x - p.x, 2) + Math.pow(to.z - p.z, 2)), ws = Math.max(0.5, P().types[p.type].walk || 2);
        c.hop = { t: 0, time: Math.max(0.05, dd / ws), from: { x: p.x, y: p.y || 0, z: p.z }, to: to, ni: ni, walk: true };
      } else {
        c.hop = { t: 0, time: c.up ? CC.time : 0.6, from: { x: p.x, y: p.y || 0, z: p.z }, to: to, ni: ni };
        if (c.up) Sfx.from(p, 15).pullUp(); // F5: its hands on the next ledge (the clang comes as it stands on it)
      }
      p.yaw = Math.atan2(to.x - p.x, to.z - p.z);
    }
    var h = c.hop; h.t += dt;
    var u = Math.min(1, h.t / h.time), f = h.from, g = h.to;
    if (h.walk) { p.x = f.x + (g.x - f.x) * u; p.z = f.z + (g.z - f.z) * u; p.y = f.y + (g.y - f.y) * u; p.moving = Math.max(0.5, P().types[p.type].walk || 2); }
    else if (c.up) { var q = ClimbRules.pullPos(h, CC); p.x = q.x; p.y = q.y; p.z = q.z; }
    else { var e = u * u * (3 - 2 * u); p.x = f.x + (g.x - f.x) * e; p.z = f.z + (g.z - f.z) * e; p.y = f.y + (g.y - f.y) * u * u + 0.25 * Math.sin(Math.PI * u); }
    if (!h.walk) { p.act = 'climb'; p.actProgress = u; }
    // The crossing line (rules/shaft.js cross)
    var sh = c.sh, cr = ShaftRules.cross(LEVEL.shafts, { x: p.x, y: p.y, z: p.z }, F);
    if (cr && cr.sh === sh) {
      p.x += cr.dx; p.y += cr.dy; c.hi = cr.dir > 0;
      h.from.x += cr.dx; h.from.y += cr.dy; h.to.x += cr.dx; h.to.y += cr.dy;
    }
    if (u >= 1 && h.walk) { c.i = h.ni; c.hop = null; p.y = h.to.y; return; } // S3: stairs: no wait, no clang, no fall
    if (u >= 1) {
      var drop = h.from.y - h.to.y;
      c.i = h.ni; c.hop = null; c.wait = F.pirateGap; p.y = h.to.y;
      if (drop > CONFIG.fall.safe) hit(p, ClimbRules.fallDamage(drop, CONFIG.fall, p.maxHp, 10), 'body', 'burn', { family: 'melee' }, null); // R631 (never on the chain's own drops)
      if (p.mode === 'dead') { p.climb = null; return; }
      var at = { x: p.x, z: p.z, spaces: [p.space], pirate: p }, mr = ShaftRules.mirror(LEVEL.shafts, p.x, p.z);
      Sfx.from(at, F.clangRange).shaftClang(1); // F5: you hear it from where it is (on the other floor: up or down the shaft)
      ctx.onNoise('land', F.clangRange, at);
      if (mr) ctx.onNoise('land', F.clangRange, { x: mr.x, z: mr.z, spaces: [mr.space], pirate: p });
    }
  }
  // Pirates on foot never walk into a shaft's hole (they go down it only by climbing)
  function keepOutOfHoles(p) {
    (LEVEL.shafts || []).forEach(function (sh) {
      var r = ShaftRules.hi(sh), m = P().radius || 0.4;
      if (!ShaftRules.inRect(r, p.x, p.z, m)) return;
      var d = { W: p.x - (r.x0 - m), E: (r.x1 + m) - p.x, N: p.z - (r.z0 - m), S: (r.z1 + m) - p.z }, k = null;
      // 2026-11-27 (Depot stairwell): out over the nearest edge that has floor past it (before: the nearest edge, so a Pirate over
      // a stairwell's hole was pushed through the room's wall); none: the nearest edge as before
      var to = { W: [r.x0 - m, p.z], E: [r.x1 + m, p.z], N: [p.x, r.z0 - m], S: [p.x, r.z1 + m] };
      var here = spaceAt(p.x, p.z), room = here && (here.group || here.splitOf || here.id);
      function sameRoom(q) { var o = spaceAt(q[0], q[1]); return !!o && (o.group || o.splitOf || o.id) === room; } // floor of this room past it (not a room behind a wall)
      for (var key in d) if ((k === null || d[key] < d[k]) && sameRoom(to[key])) k = key;
      if (k === null) { k = 'W'; for (var k2 in d) if (d[k2] < d[k]) k = k2; }
      if (k === 'W') p.x = r.x0 - m; else if (k === 'E') p.x = r.x1 + m; else if (k === 'N') p.z = r.z0 - m; else p.z = r.z1 + m;
    });
  }

  // Open a door, or cut a Disabled or Blocked one with the Torch (noise, sound and sparks like the player's cut)
  function workDoor(p, dd, dt, ctx) {
    var s = dd.state, C = P(), DC = C.doors, side = Doors.sideOf(dd, p.space), at = { x: dd.def.x, z: dd.def.z, spaces: [dd.def.a, dd.def.b] };
    p.yaw = faceTo(p, dd.def.x, dd.def.z, dt, 12);
    if (!Doors.powered(dd)) {
      // 2026-11-17: with a Crowbar in its inventory it pries the door open (as loud and as long as the player's pry)
      if (!Doors.canPry(dd) || !hasCrowbar(p)) { p.goalFail = true; return; }
      var PR = CONFIG.doors.pry, el0 = s.pry || 0;
      var k = DoorRules.pryStep(s, dt, CONFIG.doors, side), el = k * PR.time, c0 = el0 / PR.grindEvery, c1 = el / PR.grindEvery;
      p.act = 'pryDoor'; p.actProgress = k; p.pryDoor = dd; crowbarInHand(p);
      if (Math.floor(c1) !== Math.floor(c0) || el0 === 0) Sfx.from(at, 40).doorGrind(1, PR.grindEvery * 0.7);
      if ((c0 % 1) < 0.7 && (c1 % 1) >= 0.7) Sfx.from(at, 40).clang('metal');
      p.cutNoiseT -= dt;
      if (p.cutNoiseT <= 0) { p.cutNoiseT = PR.noiseEvery; ctx.onNoise('pirateCut', CONFIG.noise.pry, { x: at.x, z: at.z, spaces: at.spaces, pirate: p }); }
      if (k >= 1) { Sfx.from(at, 40).doorUnlock(1); p.pryDoor = null; p.cutNoiseT = 0; }
      return;
    }
    if (s.locked && p.doorKey && DoorRules.keyFits(s, p.doorKey)) {
      // 2026-11-20 (R914): the Rogue turns its own key, as long as yours takes (CONFIG.doors.keyTime); the door is then an ordinary door
      if (p.keyDoor !== dd) { p.keyDoor = dd; p.keyT = 0; }
      p.keyT += dt; p.act = 'openDoor'; p.actProgress = clamp(p.keyT / CONFIG.doors.keyTime, 0, 1);
      if (p.keyT >= CONFIG.doors.keyTime) { DoorRules.unlock(s, p.doorKey, side); p.keyDoor = null; p.keyT = 0; Sfx.from(at, 30).doorUnlock(1); }
      return;
    }
    if (s.locked) {
      if (!DoorRules.canCut(s)) { p.goalFail = true; return; } // Locked: it never opens it (R250); Disabled and Blocked: cut (R345, 2026-11-13)
      if (p.cutDoor !== dd) { p.cutDoor = dd; p.cutT = 0; p.cutNoiseT = 0; }
      if (p.weaponId === 'torchPirate') { // R353: the Torch cuts as the player's does: it needs CONFIG.doors.cutCost Fuel loaded, used when the cut ends
        var tw = p.w, cost = CONFIG.doors.cutCost;
        if (tw.reloading > 0) { p.act = 'cutDoor'; return; }
        if (tw.mag < cost) { if (CombatRules.startReload(tw, p.wd) === 'noAmmo') p.goalFail = true; return; }
        if (p.model.userData.flame) { p.model.userData.flame.visible = true; p.flameT = 0.14; }
      }
      p.act = 'cutDoor'; p.cutT += dt; p.actProgress = clamp(p.cutT / DC.cutTime, 0, 1);
      p.cutNoiseT -= dt; p.sparkT -= dt;
      if (p.cutNoiseT <= 0) {
        p.cutNoiseT = DC.cutNoiseEvery;
        ctx.onNoise('pirateCut', DC.cutNoise, { x: at.x, z: at.z, spaces: at.spaces, pirate: p });
        Sfx.from(at, 30).shot('torch'); // the Torch's flame loop, from the door
        Sfx.from(at, 30).torchCut(); // 2026-11-16: and the lock sizzling
      }
      if (typeof CutFX !== 'undefined') CutFX.at(dd, p.x, p.z, p.actProgress); // 2026-11-16: the same light, glow and sparks as the player's cut
      else if (p.sparkT <= 0) { p.sparkT = DC.sparkEvery; spark(at.x, 0.9 + Math.random() * 0.7, at.z); }
      if (p.cutT >= DC.cutTime) { if (p.weaponId === 'torchPirate') p.w.mag -= CONFIG.doors.cutCost; DoorRules.cut(s, side); p.cutDoor = null; p.cutT = 0; Sfx.from(at, 30).doorUnlock(1); }
      return;
    }
    p.cutDoor = null;
    if (s.state === 'closed' || s.state === 'closing') DoorRules.interact(s, side); // the door's own events make its sound and noise
    p.act = 'openDoor'; p.actProgress = clamp(s.t, 0, 1);
  }

  function spark(x, y, z) {
    var sp = sparks[sparkI++ % sparks.length], a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 2;
    sp.mesh.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4); sp.mesh.visible = true;
    sp.t = 0.35 + Math.random() * 0.2; sp.vx = Math.cos(a) * v; sp.vz = Math.sin(a) * v; sp.vy = 1 + Math.random() * 1.5;
  }

  // ---------------------------------------------------------------- movement
  function faceTo(p, tx, tz, dt, rate) {
    var want = Math.atan2(tx - p.x, tz - p.z), err = angleDiff(want, p.yaw), r = rate * dt;
    return p.yaw + clamp(err, -r, r);
  }
  function wading(p) { return !!(LEVEL.hazards && LEVEL.hazards.length && HazardRules.floodAt(LEVEL.hazards, p.x, p.z, p.y || 0)); } // 2026-11-18: its feet (sunk rooms)
  // feetY left out: on the floor there (2026-11-18: a sunk room's floor is below 0)
  function hazardAt(x, z, feetY) { return LEVEL.hazards && LEVEL.hazards.length ? HazardRules.floorAt(LEVEL.hazards, x, z, CONFIG.hazards, feetY) : null; }
  // 2026-11-20 (speed-up): the nearby boxes from the grids (env.grid all solids, env.obstGrid props to walk round, env.wallGrid walls);
  // before the first frame builds them, the whole list. Each caller has its own buffer (no allocation per call).
  var bufP = [], bufS = [], bufW = [], bufG = [], bufC = [];
  function nearIn(g, all, x0, z0, x1, z1, buf) { return g ? PropRules.boxesNear(g, x0, z0, x1, z1, buf) : (all || []); }
  function blockedPoint(x, z, r) {
    var L = nearIn(env.obstGrid, env.obst, x - r, z - r, x + r, z + r, bufP);
    for (var i = 0; i < L.length; i++) { var b = L[i]; if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true; }
    return false;
  }
  // A random spot in a space clear of props and hazards (goals avoid hazards, R266)
  function freePoint(sp, inset) {
    for (var k = 0; k < 16; k++) {
      var rp = SpaceShape.random(sp, inset), x = rp.x, z = rp.z; // 2026-11-18: inside a slanted piece's outline too
      if (!blockedPoint(x, z, 0.7) && !hazardAt(x, z) && !ShaftRules.inHole(LEVEL.shafts, x, z, 0.6)) return { x: x, z: z }; // 2026-11-27: never over a hole
    }
    return null;
  }

  // Does the segment a -> b cross the box grown by r? Returns the entry fraction (0..1) or -1 (slab test)
  function segBox(ax, az, bx, bz, s, r) {
    var t0 = 0, t1 = 1, d = [bx - ax, bz - az], a = [ax, az], lo = [s.minX - r, s.minZ - r], hi = [s.maxX + r, s.maxZ + r];
    for (var i = 0; i < 2; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (a[i] < lo[i] || a[i] > hi[i]) return -1; continue; }
      var u0 = (lo[i] - a[i]) / d[i], u1 = (hi[i] - a[i]) / d[i];
      if (u0 > u1) { var tm = u0; u0 = u1; u1 = tm; }
      t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
      if (t0 > t1) return -1;
    }
    return t0;
  }
  function wallBlocker(ax, az, bx, bz, r) {
    var W = nearIn(env.wallGrid, env.walls, Math.min(ax, bx) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(az, bz) + r, bufW);
    for (var i = 0; i < W.length; i++) { var t = segBox(ax, az, bx, bz, W[i], r); if (t >= 0 && t <= 1) return W[i]; }
    return null;
  }
  function firstBlocker(ax, az, bx, bz, r, shrink) {
    var best = null, bt = 2, rr = r * (shrink || 1);
    var L = nearIn(env.obstGrid, env.obst, Math.min(ax, bx) - rr, Math.min(az, bz) - rr, Math.max(ax, bx) + rr, Math.max(az, bz) + rr, bufS);
    for (var i = 0; i < L.length; i++) { var t = segBox(ax, az, bx, bz, L[i], rr); if (t >= 0 && t < bt) { bt = t; best = L[i]; } }
    return best;
  }
  // 2026-11-18 (Laurent: a Mercenary spinning in the Control Room): with props in the straight way, a short walk on a 0.3 m
  // grid round all of them and the walls (NavRules.gridPath, over the box round it and the target plus 3 m), kept until the
  // target moves or 1.5 s pass, followed to the farthest of its corners in clear sight. null: nothing in the way, or no path
  // (avoidGoal then tries its corner way).
  function gridWay(p, tx, tz) {
    var r = P().radius;
    // 2026-11-20: walls count too (thin margin, so room edges it walks along don't): a partition inside one room (The RIG's Work
    // Officer Quarters) had Pirates walking straight into it for good
    if (!firstBlocker(p.x, p.z, tx, tz, r + 0.05) && !wallBlocker(p.x, p.z, tx, tz, 0.15)) { p.gpath = null; p.gClear = true; return null; }
    p.gClear = false;
    var G = p.gpath;
    // 2026-11-28 (Laurent: a Rogue stuck looking at a wall on Asclepius): a failed search is kept 1 s for the same target, so the
    // wider search below is not run every frame
    if (G && G.none && Math.abs(G.tx - tx) <= 0.5 && Math.abs(G.tz - tz) <= 0.5 && env.t - G.t <= 1) return null;
    if (!G || G.none || Math.abs(G.tx - tx) > 0.5 || Math.abs(G.tz - tz) > 0.5 || env.t - G.t > 1.5 || !G.pts.length) {
      // 2026-11-28: the grid is laid over each of CONFIG.pirates.move.gridMargins in turn: a number is the box round it and the target
      // plus that many m; 'room' is the whole room it stands in (every piece of it) with the target. In Asclepius's Blood Bank two 12 m
      // cabinet rows end at a counter with a gap too narrow to pass: a Rogue in the pocket by the counter had the way back round the row
      // off its 3 m grid, walked into the counter, gave up, and picked the same way again for good, looking at the wall
      var roomBox = function () {
        var here = LevelGraph.byId(LEVEL)[p.space]; if (!here) return null;
        var b = { x0: Math.min(p.x, tx), z0: Math.min(p.z, tz), x1: Math.max(p.x, tx), z1: Math.max(p.z, tz) };
        LEVEL.spaces.forEach(function (q) { if ((q.floor || 0) === (here.floor || 0) && sameRoom(q, here)) { b.x0 = Math.min(b.x0, q.x0); b.z0 = Math.min(b.z0, q.z0); b.x1 = Math.max(b.x1, q.x1); b.z1 = Math.max(b.z1, q.z1); } });
        return b;
      };
      var search = function (m) {
        var bx = m === 'room' ? roomBox() : { x0: Math.min(p.x, tx) - m, z0: Math.min(p.z, tz) - m, x1: Math.max(p.x, tx) + m, z1: Math.max(p.z, tz) + m };
        if (!bx) return null;
        var pad = m === 'room' ? 0.3 : 0, cell = 0.3, x0 = bx.x0 - pad, z0 = bx.z0 - pad, x1 = bx.x1 + pad, z1 = bx.z1 + pad;
        var nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), rr = r + 0.08, fy = p.y || 0;
        if (nx * nz > 9000) return 'far'; // too far for a local walk: the routes and corners handle it
        var near = nearIn(env.grid, env.solids, x0 - rr, z0 - rr, x1 + rr, z1 + rr, bufG).filter(function (b) { return b.maxX > x0 - rr && b.minX < x1 + rr && b.maxZ > z0 - rr && b.minZ < z1 + rr && !b.stepUp && PropRules.blocks(b, fy, 0.05, true); }); // 2026-11-20: stair steps are walked up, never walls
        var free = function (i, j) {
          var x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell;
          if (!spaceAt(x, z)) return false;
          for (var k = 0; k < near.length; k++) { var b = near[k]; if (x > b.minX - rr && x < b.maxX + rr && z > b.minZ - rr && z < b.maxZ + rr) return false; }
          return true;
        };
        // 2026-11-20: a target inside a prop (a door or seam point a table stands on) can't be reached: aim at the nearest free cell
        // within 1.5 m instead (no path at all left the Pirate circling on the corner avoidance)
        var to = { x: tx, z: tz }, ti = Math.floor((tx - x0) / cell), tj = Math.floor((tz - z0) / cell);
        if (!free(ti, tj)) {
          var bestC = null, bdC = Infinity, R = Math.ceil(1.5 / cell);
          for (var di = -R; di <= R; di++) for (var dj = -R; dj <= R; dj++) {
            var ii = ti + di, jj = tj + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
            var dC = di * di + dj * dj; if (dC < bdC && free(ii, jj)) { bdC = dC; bestC = { x: x0 + (ii + 0.5) * cell, z: z0 + (jj + 0.5) * cell }; }
          }
          if (bestC) to = bestC;
        }
        subTo = to.x !== tx || to.z !== tz ? to : null;
        return NavRules.gridPath(free, x0, z0, nx, nz, cell, { x: p.x, z: p.z }, to);
      };
      var margins = P().move.gridMargins || [3], pts = null, subTo = null;
      for (var mi = 0; mi < margins.length && !pts; mi++) { pts = search(margins[mi]); if (pts === 'far') { pts = null; if (!mi) { p.gpath = null; return null; } break; } }
      p.gpath = G = { tx: tx, tz: tz, t: env.t, pts: pts || [], none: !pts, sub: subTo }; // sub: the free point it aims at instead of a target inside a prop
      if (!pts) return null;
    }
    while (G.pts.length > 1 && dist2(p.x, p.z, G.pts[0].x, G.pts[0].z) < 0.35) G.pts.shift();
    var pick = 0; // the farthest corner in clear sight (string pulling)
    // 2026-11-28: walls count too: with props only, a Rogue in the doorway of one of Asclepius's small cells skipped to a container in
    // the next cell, through the wall between them, and pushed into that wall for good
    for (var k = G.pts.length - 1; k > 0; k--) if (!firstBlocker(p.x, p.z, G.pts[k].x, G.pts[k].z, r * 0.9) && !wallBlocker(p.x, p.z, G.pts[k].x, G.pts[k].z, 0.15)) { pick = k; break; }
    if (pick) G.pts.splice(0, pick);
    return G.pts[0] || null;
  }
  // Round a prop in the way: head for the corner of it that gives the shortest way (kept until reached)
  function sameRoom(a, b) { return !!a && !!b && (a === b || (!!a.group && a.group === b.group) || (a.label === b.label && a.sector === b.sector && (a.floor || 0) === (b.floor || 0))); }
  function avoidGoal(p, gx, gz) {
    var M = P().move, r = P().radius + M.avoidMargin, box = firstBlocker(p.x, p.z, gx, gz, r);
    if (!box) { p.avoid = null; return null; }
    if (p.avoid && dist2(p.x, p.z, p.avoid.x, p.avoid.z) > 0.3 && !firstBlocker(p.x, p.z, p.avoid.x, p.avoid.z, r, 0.9)) return p.avoid;
    p.avoid = null;
    var o = r + M.cornerPad, best = null, bl = Infinity;
    [[box.minX - o, box.minZ - o], [box.maxX + o, box.minZ - o], [box.minX - o, box.maxZ + o], [box.maxX + o, box.maxZ + o]].forEach(function (k) {
      var first = dist2(k[0], k[1], p.x, p.z);
      // 2026-11-13 playtest fix: a corner inside a wall (a prop against the wall of a corridor) is no way round
      var pr = P().radius;
      if (!spaceAt(k[0], k[1]) || !spaceAt(k[0] + pr, k[1]) || !spaceAt(k[0] - pr, k[1]) || !spaceAt(k[0], k[1] + pr) || !spaceAt(k[0], k[1] - pr)) return;
      // 2026-11-20: nor is a corner across a wall, in another room (a prop near the Locker Room door sent Pirates back out into the
      // Main Hall, then in again, for good): it must be in the room it stands in or the goal's room (pieces of one shaped room count)
      var ks = spaceAt(k[0], k[1]); if (!sameRoom(ks, spaceAt(p.x, p.z)) && !sameRoom(ks, spaceAt(gx, gz))) return;
      if (first < 0.3 || firstBlocker(p.x, p.z, k[0], k[1], r, 0.9)) return; // 2026-11-14: 0.3 (was 0.5) so a goal tight against a prop (cover) is reachable
      var len = first + dist2(gx, gz, k[0], k[1]);
      if (len < bl) { bl = len; best = { x: k[0], z: k[1] }; }
    });
    p.avoid = best;
    return best;
  }
  // R266: look a little ahead; if a hazard lies there (and it is not already on one), turn aside to a clear heading when one exists
  function hazardSteer(p, want) {
    if (!LEVEL.hazards || !LEVEL.hazards.length) return want;
    var d = P().move.hazardAvoid;
    function bad(a) { var h = hazardAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d); return !!h && h.type !== 'flood'; } // a flooded room has no way round: walk in
    // 2026-11-13 playtest fix (stuck at doors): a way round must stay walkable and still head forward. The old
    // offsets (up to 1.8 rad) turned a Pirate into the wall beside a hazard that fills a corridor (a grating just
    // past a door) and it stood there for good. Now: offsets up to 1 rad, the probe must be in a space and clear of
    // props, and after move.stuckGiveUp s without progress it walks straight through and trips the hazard (R266).
    function clear(a) {
      var x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      return !!spaceAt(x, z) && !firstBlocker(p.x, p.z, x, z, P().radius);
    }
    if (hazardAt(p.x, p.z) || !bad(want) || p.stuckT > P().move.stuckGiveUp) return want;
    var offs = [0.5, -0.5, 1.0, -1.0];
    for (var i = 0; i < offs.length; i++) if (!bad(want + offs[i]) && clear(want + offs[i])) return want + offs[i];
    return want; // no way round: it walks through and trips it
  }
  function speedOf(p) {
    var T = p.cb ? CONFIG.circle.bot.speed : P().types[p.type], g = p.gait; // The Circle: every bot look the same speeds
    if (g === 'stand') return 0;
    var wet = wading(p), noRun = wet && !CONFIG.hazards.flood.sprint; // R576: slowed like the player; sprinting in it allowed since 2026-11-17 (Laurent)
    var s = g === 'sprint' && !noRun ? T.sprint : g === 'crouch' ? T.crouch : T.walk;
    if (wet) s *= CONFIG.hazards.flood.podSpeedMul;
    if (p.eggMul !== undefined) s *= p.eggMul; // Egg Clusters E3 (2026-11-19): 15% slower per tiny Centipede on it, multiplied (R841 A)
    if (p.leechMul !== undefined) s *= p.leechMul; // Leech L3 (2026-11-17): half speed per Leech on a leg, two hold it still (R589, R592)
    if (p.nailSlowT > 0) s *= p.nailSlowF; // 2026-11-29 Nail Gun: a nail hit slows a Pirate hard for a moment (CONFIG.nailGun.pirateSlow)
    return p.slowT > 0 ? s * P().hurtSlow.factor : s;
  }
  function deepStop(p, nx, nz) {
    var H = LEVEL.hazards; if (!H || !H.length || typeof SwimRules === 'undefined') return false;
    return !!SwimRules.deepFloor(H, nx, nz) && !SwimRules.deepFloor(H, p.x, p.z);
  }
  function moveToward(p, tx, tz, speed, dt, straight) {
    var dx = tx - p.x, dz = tz - p.z, dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 1e-3 || speed <= 0) { p.moving = 0; return; }
    // 2026-11-20: a line clear for its body (gridWay says so) is walked straight; the corner avoidance (a wider margin) only when the
    // grid finds no way. Before, a goal 0.4 to 0.65 m from furniture read as blocked to avoidGoal and the Pirate circled it for good.
    var gx = tx, gz = tz, gw = straight ? null : gridWay(p, tx, tz), way = straight ? null : (gw || (p.gClear ? (p.avoid = null) : avoidGoal(p, tx, tz)));
    if (way) { gx = way.x; gz = way.z; }
    var want = hazardSteer(p, Math.atan2(gx - p.x, gz - p.z)), err = angleDiff(want, p.yaw), tr = P().move.turnRate * dt;
    if (p.cbFace) { // 2026-11-30 The Circle: a bot strafing moves any way while it keeps facing its enemy (the aim turns it, not the walk)
      var sf = Math.min(speed * dt, dist), fx = p.x + Math.sin(want) * sf, fz = p.z + Math.cos(want) * sf;
      if (deepStop(p, fx, fz)) { p.moving = 0; return; }
      p.x = fx; p.z = fz; p.moving = speed; return;
    }
    p.yaw += clamp(err, -tr, tr);
    var sp = speed * clamp(Math.cos(err), 0.15, 1), step = Math.min(sp * dt, dist);
    var nx = p.x + Math.sin(p.yaw) * step, nz = p.z + Math.cos(p.yaw) * step;
    if (deepStop(p, nx, nz)) { p.moving = 0; return; } // 2026-11-27 (R1686): Pirates never go into deep water; they stop at the edge
    p.x = nx; p.z = nz;
    p.moving = sp;
  }

  function footstep(p, ctx) {
    var C = P(), T = C.types[p.type], cls = (T.crouched && !p.cb) || p.gait === 'crouch' ? 'crouch' : p.gait === 'sprint' && !(wading(p) && !CONFIG.hazards.flood.sprint) ? 'sprint' : 'walk';
    var hz = hazardAt(p.x, p.z, p.y || 0), radius = C.noise[cls], v = cls === 'sprint' ? 1 : cls === 'crouch' ? 0.15 : 0.6;
    var at = { x: p.x, z: p.z, spaces: [p.space] };
    if (hz) { // R266: it trips the hazard: the same step noise as the player's, crouched or not (R233)
      radius = HazardRules.stepNoise(CONFIG.hazards, hz.type, cls === 'sprint' ? 'sprintStep' : cls === 'crouch' ? 'crouchStep' : 'walkStep');
      Sfx.from(at, C.stepSoundRange, C.stepSound).hazardStep(hz.type, cls === 'crouch' ? 0.55 : cls === 'sprint' ? 1.2 : 0.85, cls === 'sprint' ? 'sprintStep' : 'walkStep');
    } else { var SS = C.stepSound; if (SS) Sfx.from(at, C.stepSoundRange, SS).pirateStep(v); else Sfx.from(at, C.stepSoundRange).step(v); } // 2026-11-23 (Laurent): heavy, ringing on the hull, carries through doors
    if (radius > 0) ctx.onNoise('pirateStep', radius, { x: p.x, z: p.z, spaces: [p.space], pirate: p });
  }

  // ---------------------------------------------------------------- light and sight
  function clearFn(ax, az, bx, bz) {
    var dx = bx - ax, dz = bz - az, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.2) return true;
    return CombatRules.cast({ x: ax, y: 1.2, z: az }, { x: dx / d, y: 0, z: dz / d }, d, sightBoxes(ax, az, bx, bz), [], 0).dist >= d - 0.05;
  }
  function lightAt(x, z) {
    var sp = spaceAt(x, z);
    return PirateLight.lightAt(src, P().light, { x: x, z: z, space: sp ? sp.id : null }, clearFn, undefined, beam.dist, beam.cosHalf);
  }
  function buildLight(ctx) {
    var L = P().light, pl = ctx.player;
    src.lamps = (ctx.lamps || []).filter(function (l) { return l.on && l.level > 0; });
    src.lampsBySpace = PirateLight.bySpace(src.lamps); // 2026-11-24 performance: each light test reads its own space's lamps
    src.beams = [];
    if (ctx.flashLevel > 0) { // R369: the player's beam has the equipped flashlight's reach and width
      var ps = ctx.flashShape ? PirateLight.beamShape(CONFIG.look.flashlight, L, ctx.flashShape.range, ctx.flashShape.width) : beam;
      src.beams.push({ x: pl.x, z: pl.z, dx: -Math.sin(pl.yaw), dz: -Math.cos(pl.yaw), level: ctx.flashLevel, owner: 'player', dist: ps.dist, cosHalf: ps.cosHalf });
    }
    list.forEach(function (p) { if (p.flashlight) src.beams.push({ x: p.x, z: p.z, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw), level: 1, owner: p.id }); });
    src.points = [];
    flashes = flashes.filter(function (f) { return f.t > 0; });
    flashes.forEach(function (f) { src.points.push({ x: f.x, z: f.z, r: L.muzzle.radius, level: L.muzzle.level * Math.min(1, f.t / L.muzzle.time) }); });
    (ctx.flares || []).forEach(function (f) { src.points.push({ x: f.x, z: f.z, r: L.flare.radius, level: L.flare.level }); });
    (ctx.sticks || []).forEach(function (s) { src.points.push(s); }); // 2026-11-22: placed light sticks ({ x, z, r, level })
    if (ctx.smokeLight) src.points.push({ x: pl.x, z: pl.z, r: ctx.smokeLight.r, level: ctx.smokeLight.level }); // R431: the lighter flame, the lit tip
    (ctx.fires || []).forEach(function (f) { if (f.surf !== 'wall') src.points.push({ x: f.x, z: f.z, r: f.r + L.fire.extra, level: L.fire.level }); });
  }
  // The player's muzzle flash counts as light for a moment (R255)
  function flash(x, z) { flashes.push({ x: x, z: z, t: P().light.muzzle.time }); }

  // 2026-11-19: behind cover it crouches lower (tactics.coverCrouch.eye), p.lowAmt 0..1 eases into it
  function eyeY(p) {
    var low = P().crouchEyeHeight - ((P().tactics.coverCrouch || {}).eye || P().crouchEyeHeight);
    var e = (p.y || 0) + P().crouchEyeHeight + (P().eyeHeight - P().crouchEyeHeight) * (1 - p.crouchAmt) - low * (p.lowAmt || 0) * p.crouchAmt;
    // 2026-11-20 (R942): a look over low cover raises its eyes just over the top (coverMoves.lookClear)
    if (p.lookAmt > 0.01 && p.coverLook === 'over' && p.cover && p.cover.top != null) e += Math.max(0, p.cover.top + ((P().tactics.coverMoves || {}).lookClear || 0.1) - e) * p.lookAmt;
    return e;
  }
  // 2026-11-20 (R942): a look round a tall prop's edge moves its head (eyes and head hit sphere) sideways by coverMoves.lean
  function eyeOff(p) {
    var L = p.cover && p.cover.look;
    if (p.lookAmt > 0.01 && p.coverLook === 'over' && p.lookLean) { // 2026-11-20: leaned to one side over low cover (+ = its left: (cos yaw, -sin yaw))
      var dl = ((P().tactics.coverMoves || {}).overLeanHead || 0.13) * p.lookAmt * p.lookLean; return { x: Math.cos(p.yaw) * dl, z: -Math.sin(p.yaw) * dl };
    }
    if (entryLook(p)) L = p.ov.e.lookAt; // 2026-11-29 (smart): leaned into a doorway before going in
    else if (!(p.lookAmt > 0.01) || p.coverLook !== 'side' || !L) return null;
    if (!(p.lookAmt > 0.01)) return null;
    var d = ((P().tactics.coverMoves || {}).lean || 0.3) * p.lookAmt; return { x: L.dx * d, z: L.dz * d };
  }
  // 2026-11-29 (smart, CONFIG.pirates.smart.entry): leaning into a doorway from beside it (PirateBrain's entry overlay, p.ov)
  function entryLook(p) { return !!(p.ov && p.ov.kind === 'entry' && p.ov.ph === 'look' && p.ov.in); }
  function lookingNow(p) { return (p.tactic === 'cover' && p.sub === 'look' && !!p.lookIn && p.mode === 'alerted') || entryLook(p); }
  // 2026-11-19 (Laurent: "pirates should know to hide behind cover"): crouched low behind its cover (the brain's coverCrouch, only while fighting from cover)
  function coverLow(p) { return !!p.coverCrouch && p.tactic === 'cover' && p.mode === 'alerted'; } // 2026-11-18: + its feet (down in a sunk room's water, up a shaft)
  // Geometry of seeing: range, the cone (or very close), and a clear line from its eye
  // Pirates see through glass windows (2026-11-16); bullets are another matter (fireAt)
  // ax, az, bx, bz: the line's two ends on the plan (a ray from one to the other only hits a box inside the square round them)
  function sightBoxes(ax, az, bx, bz) {
    if (env.sightNear) return env.sightNear(ax, az, bx, bz);
    if (!env.sight) env.sight = typeof Glass !== 'undefined' ? Glass.clearOf(env.boxes) : env.boxes;
    return env.sight || env.boxes;
  }
  // 2026-11-18 (Laurent: "leaning out should expose you to them"): it sees the player's body, or, while you lean, your head
  // where the lean put it. Returns 'body', 'head' or null.
  function seePlayer(p, pl) {
    if (canSee(p, pl.x, pl.z, Player.eyeHeight(pl) - 0.2, true)) return 'body';
    if (pl.lean && Math.abs(pl.lean) > 0.05) { var h = Player.headAt(pl); if (canSee(p, h.x, h.z, h.y - 0.1, true)) return 'head'; }
    return null;
  }
  // 2026-11-22 (Laurent, White Flare): a Pirate looking at a burning White Flare is blinded for blind.time s: it sees nothing (canSee) and
  // can't spot you. Looking = the flare is within blind.range, inside a cone of blind.cone degrees round where it faces, with a clear line.
  function blindStep(dt, ctx) {
    var fl = (ctx.flares || []).filter(function (f) { return f.blind; });
    list.forEach(function (p) {
      if (p.blindT > 0) p.blindT -= dt;
      if (p.mode === 'dead' || !fl.length) return;
      var eo = eyeOff(p), ex = p.x + (eo ? eo.x : 0), ez = p.z + (eo ? eo.z : 0), ey = eyeY(p);
      fl.forEach(function (f) {
        var B = f.blind, dx = f.x - ex, dz = f.z - ez, d = Math.sqrt(dx * dx + dz * dz);
        if (d > B.range || (p.y || 0) > f.y + 3 || (p.y || 0) < f.y - 3) return;
        if (d > 1 && !PirateSense.inCone(Math.sin(p.yaw), Math.cos(p.yaw), dx, dz, Math.cos(B.cone * Math.PI / 180))) return;
        if (!sightClear(ex, ey, ez, f.x, f.y, f.z)) return;
        p.blindT = Math.max(p.blindT || 0, B.time);
      });
    });
  }
  function canSee(p, tx, tz, ty, cone) {
    if (p.blindT > 0) return false; // 2026-11-22: blinded by a White Flare
    var D = P().detect, eo = eyeOff(p), ex = p.x + (eo ? eo.x : 0), ez = p.z + (eo ? eo.z : 0), dx = tx - ex, dz = tz - ez, dist = Math.sqrt(dx * dx + dz * dz); // 2026-11-20: from the leaned head
    if (dist > D.sightRange) return false;
    if (cone && dist > D.closeRange && !PirateSense.inCone(Math.sin(p.yaw), Math.cos(p.yaw), dx, dz, Math.cos(D.coneHalfDeg * Math.PI / 180))) return false;
    var ey = eyeY(p), dy = ty - ey, d3 = Math.sqrt(dist * dist + dy * dy);
    if (d3 < 0.05) return true;
    return CombatRules.cast({ x: ex, y: ey, z: ez }, { x: dx / d3, y: dy / d3, z: dz / d3 }, d3, sightBoxes(ex, ez, tx, tz), [], 0).dist >= d3 - 0.3;
  }

  // A clear line at chest height between two floor points (walls, props, closed doors block it) (2026-11-17, the Rogue's spots)
  function clearLine(ax, az, bx, bz) {
    var dx = bx - ax, dz = bz - az, d = Math.sqrt(dx * dx + dz * dz); if (d < 0.05) return true;
    return CombatRules.cast({ x: ax, y: 1.3, z: az }, { x: dx / d, y: 0, z: dz / d }, d, sightBoxes(ax, az, bx, bz), [], 0).dist >= d - 0.3;
  }
  // 2026-11-19: a clear 3D line between two points (walls, props, closed doors block it; glass does not): the cover pick's hidden and over-the-top tests
  function sightClear(ax, ay, az, bx, by, bz) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 0.05) return true;
    return CombatRules.cast({ x: ax, y: ay, z: az }, { x: dx / d, y: dy / d, z: dz / d }, d, sightBoxes(ax, az, bx, bz), [], 0).dist >= d - 0.3;
  }
  function keyOf(a) { return a === env.ctx.player ? 'player' : a.kind === 'pirate' ? 'p' + a.id : a.kind === 'stalker' ? 'k' + a.id : 'a' + a.id; } // 'k': a Stalker (2026-11-30)
  function actorByKey(k) {
    if (k === 'player') return env.ctx.player;
    if (k && k[0] === 'p') { var id = +k.slice(1); for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
    if (k && k[0] === 'k' && typeof Stalkers !== 'undefined') { var sk = Stalkers.byId(+k.slice(1)); return sk && sk.s.state !== 'dead' && sk.s.state !== 'gone' ? sk : null; } // 2026-11-30 Stalkers
    if (k && k[0] === 'a') { var id2 = +k.slice(1), pods = Astropods.all(); for (var j = 0; j < pods.length; j++) if (pods[j].id === id2) return pods[j]; }
    return null;
  }

  // The room whose edge a point just outside every room touches (within 0.6 m), the nearest one, or null
  function goalRoom(x, z) {
    var best = null, bd = 0.6;
    LEVEL.spaces.forEach(function (s) { var dx = Math.max(s.x0 - x, 0, x - s.x1), dz = Math.max(s.z0 - z, 0, z - s.z1), d = Math.sqrt(dx * dx + dz * dz); if (d < bd) { bd = d; best = s; } });
    return best;
  }
  // 2026-11-18: where a Pirate looks at and goes for an Astropod. ax, ay, az: the middle of its body; x, z: the floor spot to go to
  // (on the floor: where it is; on a wall or the ceiling: that point pulled into its room, clear of the walls). null: out of reach
  // of this Pirate's weapon from the floor below it.
  function podSpot(p, pod) {
    var a = Astropods.aimPoint(pod), out = { ax: a.x, ay: a.y, az: a.z, x: pod.x, z: pod.z };
    if (Astropods.nearFloor(pod)) return out;
    var sp = LevelGraph.byId(LEVEL)[pod.space] || spaceAt(pod.x, pod.z);
    if (sp) { var c = SpaceShape.clamp(sp, a.x, a.z, P().radius + 0.4); out.x = c.x; out.z = c.z; }
    if (p.wd && p.wd.range && a.y - eyeY(p) > p.wd.range - 0.5) return null; // the flame cannot reach up there
    return out;
  }

  // 2026-11-17 (R561 to R569): how a Mercenary treats you now: 'help' | 'neutral' | 'hostile' (null: not a Mercenary)
  function trustNow() { var c = env.ctx; return c && c.trust ? c.trust() : CONFIG.trust.start; }
  function isMerc(p) { return PirateBrain.isMerc(P(), p.type); } // 2026-11-22: the Mercenary faction (Mercenary, Ex-Marine)
  function smartType(p) { return PirateBrain.isSmart(P(), p.type) && !p.erratic; } // 2026-11-29 (R1984 to R1987): Hunter, Raider, Ex-Marine, Rogue
  function rawMood(p) { return isMerc(p) ? PirateBrain.mercMood(CONFIG.trust, trustNow(), p.grudge) : null; }
  // 2026-11-28 (Laurent): a trust-hostile Mercenary sparing you in low ready (lowReadyStep below) counts as neutral
  function moodOf(p) { var m = rawMood(p); return m === 'hostile' && p.lrSpared ? 'neutral' : m; }
  // 2026-11-28 (Laurent): the low-ready standoff (CONFIG.trust.lowReady, PirateBrain.lowReadyStep). After its brain step: is it
  // sparing you (p.lrSpared, read by moodOf next frame), may it fire at you (p.lrHold), must it call its line now (p.lrWarn, voiceStep)
  var LR_BUSY = ['alerted', 'search', 'hunt', 'investigate', 'flank'];
  function lowReadyStep(p, dt, ctx, pc) {
    var LG = CONFIG.trust.lowReady, was = !!p.lrSpared;
    var eligible = !!LG && isMerc(p) && rawMood(p) === 'hostile' && p.erratic !== 'rampage' && !(ctx.mercAttacked && ctx.mercAttacked());
    p.lrElig = eligible; // 2026-11-29 (R1986): the standoff applies, so the smart shout split does not
    if (!eligible && !p.lrSt) { p.lrSpared = p.lrHold = false; return; }
    p.lrSt = p.lrSt || {};
    var r = PirateBrain.lowReadyStep(p.lrSt, dt, LG, { eligible: eligible, low: !!(ctx.playerLow && ctx.playerLow()),
      spots: !!(pc && pc.seen) && p.meter >= 1 && p.target === 'player', gaveUp: p.meter <= 0 && LR_BUSY.indexOf(p.mode) < 0 });
    p.lrSpared = r.spared; p.lrHold = r.hold;
    // 2026-11-28 (Laurent): it shows it: the gun goes down (deep low ready) while it spares you and sees you, and ack.hold s after
    var AK = LG.ack || {}, pl = ctx.player;
    p.lrSees = r.spared && dist2(p.x, p.z, pl.x, pl.z) <= P().detect.sightRange && !!seePlayer(p, pl);
    if (p.lrAckT > 0) p.lrAckT -= dt; if (p.lrStopT > 0) p.lrStopT -= dt;
    if (p.lrSees) p.lrAckT = Math.max(p.lrAckT || 0, AK.hold || 0);
    if (!r.spared) p.lrAckT = p.lrStopT = 0;
    if (r.warned) { p.lrWarn = true; var LS = stats.lowReady = stats.lowReady || {}; LS.warned = (LS.warned || 0) + 1; }
    if (r.stoodDown || (r.spared && !was && p.target === 'player')) { // it lets you be: forget you, back to its business
      if (r.stoodDown) { var LS2 = stats.lowReady = stats.lowReady || {}; LS2.stoodDown = (LS2.stoodDown || 0) + 1; }
      p.meter = 0; p.target = null; p.lastSeen = null; p.hunting = false; p.lrWarn = false; PirateBrain.setMode(p, 'wander'); PirateBrain.setGoal(p, null);
      if (r.stoodDown) { // the acknowledgement: it stops, turns to you, nods, gun down
        p.lrStopT = AK.stop || 0; p.lrAckT = Math.max(p.lrAckT || 0, AK.hold || 0);
        p.spotT = 0; p.spotKind = 'nod'; p.spotAt = { x: pl.x, y: Player.eyeHeight(pl) - P().look.chest, z: pl.z };
      }
    }
    if (p.lrStopT > 0) { p.gait = 'stand'; p.yaw = faceTo(p, pl.x, pl.z, dt, 4); }
    if (p.lrSt.phase === 'aggro' && r.hold === false && !p.lrAggroCounted) { p.lrAggroCounted = true; var LS3 = stats.lowReady = stats.lowReady || {}; LS3.aggro = (LS3.aggro || 0) + 1; }
    if (p.lrSt.phase !== 'aggro') p.lrAggroCounted = false;
  }
  function mercCalm(p) { var m = moodOf(p); return m === 'help' || m === 'neutral'; }

  // What this Pirate could target now (hostility table), and what it sees
  function buildView(p, ctx) {
    var C = P(), D = C.detect, pl = ctx.player, V = { cands: [], leader: null, squadAlert: null, pick: pick };
    var me = { kind: 'pirate', type: p.type, id: p.id, mood: moodOf(p) };
    // The player (a Mercenary only when it is hostile to you: the Trust Factor or a grudge, 2026-11-17).
    // facing: cos of the angle between where you look and this Pirate (the Rogue reads it, R567)
    var pd = dist2(p.x, p.z, pl.x, pl.z);
    if (PirateBrain.hostile(C, me, { kind: 'player' }) || p.erratic === 'rampage') {
      var sp = seePlayer(p, pl), seen = pd <= D.sightRange && !!sp, fx = -Math.sin(pl.yaw || 0), fz = -Math.cos(pl.yaw || 0);
      p.headOnly = seen && sp === 'head'; // 2026-11-18: only your leaned-out head shows: it aims there
      var lp = p.headOnly ? Player.headAt(pl) : pl;
      V.cands.push({ key: 'player', kind: 'player', x: pl.x, z: pl.z, dist: pd, seen: seen, light: seen ? lightAt(lp.x, lp.z) : 0, crouched: pl.crouchAmt > 0.5,
        facing: pd > 1e-3 ? (fx * (p.x - pl.x) + fz * (p.z - pl.z)) / pd : 1 });
    }
    // Other Pirates (free for all, Raiders never against Raiders); a rampaging Pirate (erratic, R554) against every one of them
    var ramp = p.erratic === 'rampage';
    list.forEach(function (q) {
      if (q === p || !(ramp || q.erratic === 'rampage' || PirateBrain.hostile(C, me, { kind: 'pirate', type: q.type, id: q.id }))) return;
      var d = dist2(p.x, p.z, q.x, q.z), sn = d <= D.sightRange && canSee(p, q.x, q.z, eyeY(q) - 0.2, true);
      V.cands.push({ key: 'p' + q.id, kind: 'pirate', type: q.type, x: q.x, z: q.z, dist: d, seen: sn, light: sn ? lightAt(q.x, q.z) : 0, crouched: q.crouchAmt > 0.5 });
    });
    // Astropods that have turned on it (R249): noticed at once inside attackerSight.
    // 2026-11-18 (Laurent: a Mercenary shooting endlessly at a pod on the ceiling; another walking into a hangar wall): a pod on a
    // wall or the ceiling is looked at where its body is (Astropods.aimPoint), its place to go is the floor spot in its room below it
    // (podSpot), and one out of reach of this Pirate's weapon (a Cutting Torch under a 9 m hangar ceiling) is not a target.
    Astropods.all().forEach(function (pod) {
      if (ramp && pod.hp > 0 && pod.victim !== p) { // R554: a rampaging Pirate goes for any Astropod it sees
        var dr = dist2(p.x, p.z, pod.x, pod.z), ar = podSpot(p, pod);
        if (dr <= D.sightRange && ar) { var sr = canSee(p, ar.ax, ar.az, ar.ay, true); V.cands.push({ key: 'a' + pod.id, kind: 'astropod', x: ar.x, z: ar.z, dist: dr, seen: sr, light: 1 }); }
        return;
      }
      // 2026-11-17 (R563): a Mercenary that trusts you goes for an Astropod attacking you or near you, when it sees it
      if (me.mood === 'help' && pod.hp > 0 && pod.victim !== p && ((pod.victim === pl && (pod.mode === 'chase' || pod.mode === 'contact')) || dist2(pl.x, pl.z, pod.x, pod.z) <= P().types[p.type].helpRange)) {
        var dh = dist2(p.x, p.z, pod.x, pod.z), ah = podSpot(p, pod);
        if (dh <= D.sightRange && ah) { var sh = canSee(p, ah.ax, ah.az, ah.ay, true); V.cands.push({ key: 'a' + pod.id, kind: 'astropod', x: ah.x, z: ah.z, dist: dh, seen: sh, light: 1 }); }
        return;
      }
      if (pod.victim !== p || pod.hp <= 0 || (pod.mode !== 'chase' && pod.mode !== 'contact')) return;
      var d = dist2(p.x, p.z, pod.x, pod.z), a = podSpot(p, pod);
      if (a) V.cands.push({ key: 'a' + pod.id, kind: 'astropod', x: a.x, z: a.z, dist: d, seen: d <= D.attackerSight && canSee(p, a.ax, a.az, a.ay, false), light: 1 });
    });
    // 2026-11-30 Moondocks Stalkers (R2056): a Stalker it sees is always an enemy, noticed at once (like an Astropod on it)
    if (typeof Stalkers !== 'undefined') Stalkers.all().forEach(function (sk) {
      if (sk.s.state === 'dead' || sk.s.state === 'gone' || sk.s.hidden) return;
      var dk = dist2(p.x, p.z, sk.x, sk.z); if (dk > D.sightRange) return;
      var ak = Stalkers.aimPoint(sk);
      V.cands.push({ key: 'k' + sk.id, kind: 'stalker', x: sk.x, z: sk.z, dist: dk, seen: canSee(p, ak.x, ak.z, ak.y, true), light: 1 });
    });
    if (p.squad) {
      // 2026-11-14: one decision for the whole group, kept while any of it fights (and groupMemory s after): all rush, or all retreat to one room
      V.groupTactic = function (rand) {
        var TC = P().tactics, sq = squads[p.squad];
        var SMg = P().smart, smartSq = SMg && SMg.squadSmart && smartType(p); // 2026-11-29 (R1987): a smart squad never rushes
        if (!sq || env.t - sq.seen > TC.groupMemory) sq = squads[p.squad] = { tactic: smartSq ? 'smart' : rand() < TC.groupRushChance ? 'rush' : 'retreat', room: null, claimed: {}, seen: env.t };
        sq.seen = env.t; return sq.tactic;
      };
      var mates = list.filter(function (q) { return q.squad === p.squad && q !== p; });
      V.leader = p.leader ? null : (mates.filter(function (q) { return q.leader; })[0] || null);
      mates.forEach(function (q) {
        if (V.squadAlert || q.mode !== 'alerted' || !q.target || (q.target === 'player' && p.truceT > 0)) return;
        // 2026-11-29: what the squadmate knows: where you are while it sees you (fresh), else where it last saw you (was: your live
        // position every frame, so a squad never lost you, even out of sight of all of it)
        var a = actorByKey(q.target); if (!a || !(a === pl || a.hp > 0)) return;
        var kn = q.sSeen ? { x: a.x, z: a.z } : q.lastSeen; if (kn) V.squadAlert = { key: q.target, x: kn.x, z: kn.z, fresh: !!q.sSeen };
      });
    }
    // 2026-11-29 (P2, P3): the squad's orders for this member (squadRoles)
    var sqo = p.squad ? squads[p.squad] : null;
    if (sqo) { V.pincer = sqo.pincerAssign === p.id; V.suppress = sqo.supId === p.id && env.t < sqo.supUntil; }
    return V;
  }

  // ---------------------------------------------------------------- goal picking (the brain asks)
  // Where to stand to search a container: just outside one of its sides, the side facing the Pirate first.
  // 2026-11-20: the point must be in the container's own room and clear of props (a container against a wall gave a point on
  // the far side of that wall, in the next room, and the Pirate walked back and forth there for good)
  function boxSide(p, c) {
    var w = c.w || 1, d = c.d || 1, hw = w / 2 + 0.7, hd = d / 2 + 0.7, dx = p.x - c.x, dz = p.z - c.z;
    var sx = dx >= 0 ? 1 : -1, sz = dz >= 0 ? 1 : -1, xFirst = Math.abs(dx) / hw > Math.abs(dz) / hd;
    var cx = clamp(p.x, c.x - w / 2, c.x + w / 2), cz = clamp(p.z, c.z - d / 2, c.z + d / 2);
    var sides = [{ x: c.x + sx * hw, z: cz }, { x: cx, z: c.z + sz * hd }, { x: cx, z: c.z - sz * hd }, { x: c.x - sx * hw, z: cz }];
    if (!xFirst) sides = [sides[1], sides[0], sides[3], sides[2]];
    var home = spaceAt(c.x, c.z), r = P().radius + 0.05;
    for (var i = 0; i < sides.length; i++) { var q = spaceAt(sides[i].x, sides[i].z); if (home && q === home && !blockedPoint(sides[i].x, sides[i].z, r)) return sides[i]; }
    // 2026-11-28: then the middle and the two ends of each side: the spot level with it can be blocked while the rest of the side is
    // free (Asclepius box30: wall, cabinets, counter and a cover pile round it, the Rogue sent into the pile, turning on the spot)
    for (var i2 = 0; i2 < sides.length; i2++) {
      var alongX = Math.abs(sides[i2].z - c.z) > Math.abs(sides[i2].x - c.x), fr = [0, -0.5, 0.5];
      for (var f = 0; f < fr.length; f++) {
        var sx2 = alongX ? c.x + fr[f] * w : sides[i2].x, sz2 = alongX ? sides[i2].z : c.z + fr[f] * d;
        if (home && spaceAt(sx2, sz2) === home && !blockedPoint(sx2, sz2, r)) return { x: sx2, z: sz2 };
      }
    }
    // none free (a container standing on top of a crate or a desk): the nearest free point further out
    var far = standNear(p, c.x, c.z); if (blockedPoint(far.x, far.z, r) === false && far.x !== c.x) return far;
    for (var j = 0; j < sides.length; j++) if (home && spaceAt(sides[j].x, sides[j].z) === home) return sides[j];
    return sides[0];
  }
  // 2026-11-20: where to stand to pick up a loose item: on it when the floor there is free, else the nearest free point beside it
  // in its room (an item lying on a shelf: the shelf's own spot can't be reached and the Pirate circled the room's door)
  function standNear(p, x, z) {
    // the clearance prop avoidance keeps (radius + avoidMargin): a point closer to a prop than that reads as blocked to avoidGoal,
    // which then walks it round a corner and away (a Rogue in The RIG's Work Officer Quarters, 0.6 m from a shelf)
    var r = P().radius + P().move.avoidMargin + 0.05, home = spaceAt(x, z), best = null, bd = Infinity;
    if (!blockedPoint(x, z, r)) return { x: x, z: z };
    [0.6, 0.9, 1.2, 1.6, 2.0].forEach(function (dd) {
      if (best) return;
      for (var a = 0; a < 8; a++) {
        var qx = x + Math.cos(a * Math.PI / 4) * dd, qz = z + Math.sin(a * Math.PI / 4) * dd;
        if (spaceAt(qx, qz) !== home || blockedPoint(qx, qz, r)) continue;
        var dp = dist2(p.x, p.z, qx, qz); if (dp < bd) { bd = dp; best = { x: qx, z: qz }; }
      }
    });
    return best || { x: x, z: z };
  }
  // 2026-11-20 (R912, R913): every Pirate Stash spot the map places, kept this raid or not (game.js keeps them in LEVEL.stashSpots),
  // and the Rogue's goal rooms (CONFIG.pirates.rogue.goalSectors), worked out once per level
  // 2026-11-20: the floor links' ends (shafts, elevators) by floor, worked out once per level (the loot pick's lower bound)
  function linkEnds() {
    if (env.endsLevel === LEVEL) return env.ends;
    var o = {}; env.endsLevel = LEVEL; env.ends = o;
    (LEVEL.links || []).forEach(function (l) {
      [[l.ax, l.az], [l.bx, l.bz]].forEach(function (q) { var sp = spaceAt(q[0], q[1]); if (!sp) return; var f = sp.floor || 0; (o[f] = o[f] || []).push({ x: q[0], z: q[1] }); });
    });
    return o;
  }
  function stashSpots() { return LEVEL.stashSpots || (LEVEL.containers || []).filter(function (d) { return d.type === 'stash'; }); }
  function zoneRooms() {
    if (env.zoneLevel !== LEVEL) { env.zoneLevel = LEVEL; env.zoneRooms = PirateLoot.zoneRooms(LEVEL.spaces, P().rogue.goalSectors); }
    return env.zoneRooms;
  }
  // 2026-11-20 (R912): the Rogue looks at the stash spots as it goes. A spot is checked when it stands in the spot's room or sees the
  // spot within spotSee m; a stash there with loot is remembered (p.rFound) and a trip to an empty spot is dropped (it changes course).
  // Reaching a goal room marks it visited.
  function rogueWatch(p, dt) {
    var RC = P().rogue; if (!RC.goals || !p.rDone || p.mode === 'dead') return;
    if (p.rTripT0 !== undefined && (p.mode !== 'wander' || p.rPhase && p.rPhase !== 'idle')) p.rTripT0 += dt; // the trip clock stops while it loots, stalks or fights
    p.rWatchT -= dt; if (p.rWatchT > 0) return; p.rWatchT = 0.25;
    var st = p.rDone, cur = p.space;
    stashSpots().forEach(function (d) {
      if (st.spots[d.id]) return;
      var sp = spaceAt(d.x, d.z), dd = dist2(p.x, p.z, d.x, d.z);
      if (!((sp && sp.id === cur) || (dd <= RC.spotSee && clearLine(p.x, p.z, d.x, d.z)))) return;
      st.spots[d.id] = true;
      var box = Loot.all().filter(function (b) { return b.def === d || (b.def.id === d.id && b.def.type === 'stash'); })[0];
      if (box && box.items.length) p.rFound = box;
      var g = p.goal, onTrip = g && g.rogue && p.rGoal && p.rGoal.kind === 'stash' && p.rGoal.spot === d;
      if ((onTrip || p.rFound) && p.mode === 'wander' && g && g.rogue) p.goalFail = true; // change course (or go and loot it)
    });
    if (cur) zoneRooms().forEach(function (r) { if (!st.rooms[r.id] && r.spaces.indexOf(cur) >= 0) st.rooms[r.id] = true; });
  }
  function remember(p, id) { p.recent.push(id); if (p.recent.length > 3) p.recent.shift(); }
  // Retreat room for a Raider group: not the room you are in, in walking reach, preferring one with several props (cover); the nearest such
  // 2026-11-24 performance (Asclepius: an ambush's room pick took 200 to 300 ms, a hitch mid-fight): the props per room are counted
  // once per obstacle list (each prop's centre in the room LevelGraph.spaceAt gives, found through a grid of the rooms' boxes: the
  // first room in list order that holds it, as spaceAt), and the walking distances come from one search (NavRules.distancesFrom,
  // the same numbers as pathDistance). Same pick as before.
  var roomGrid = { spaces: null, n: -1, cell: 8, map: null }, propCount = { obst: null, n: -1, by: null };
  function spaceAtFast(x, z) {
    var G = roomGrid, S = LEVEL.spaces, e = 1e-3, c = G.cell, i;
    if (G.spaces !== S || G.n !== S.length) {
      G.spaces = S; G.n = S.length; G.map = new Map();
      for (i = 0; i < S.length; i++) {
        var s = S[i];
        if (!(isFinite(s.x0) && isFinite(s.x1) && isFinite(s.z0) && isFinite(s.z1))) { G.map = null; break; } // odd bounds: the plain search
        for (var gx = Math.floor((s.x0 - e) / c); gx <= Math.floor((s.x1 + e) / c); gx++) for (var gz = Math.floor((s.z0 - e) / c); gz <= Math.floor((s.z1 + e) / c); gz++) {
          var k = gx + ',' + gz, a = G.map.get(k); if (a) a.push(i); else G.map.set(k, [i]);
        }
      }
    }
    if (!G.map) return spaceAt(x, z);
    var list = G.map.get(Math.floor(x / c) + ',' + Math.floor(z / c));
    if (list) for (i = 0; i < list.length; i++) if (LevelGraph.contains(S[list[i]], x, z)) return S[list[i]];
    return null;
  }
  function propsBySpace() {
    var C = propCount, O = env.obst || [];
    if (C.obst !== O || C.n !== O.length || roomGrid.spaces !== LEVEL.spaces || roomGrid.n !== LEVEL.spaces.length) {
      C.obst = O; C.n = O.length; C.by = new Map();
      for (var i = 0; i < O.length; i++) { var b = O[i], s = spaceAtFast((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2); if (s) C.by.set(s, (C.by.get(s) || 0) + 1); }
    }
    return C.by;
  }
  function chooseRoom(p, thr) {
    var tc = P().tactics, ts = spaceAt(thr.x, thr.z), best = null, bs = Infinity, any = null, as = Infinity;
    var fast = P().fastLookups !== false && !!LevelGraph.contains && !!NavRules.distancesFrom, counts = fast ? propsBySpace() : null;
    var from = { x: p.x, z: p.z, space: p.space }, distTo = fast && p.space ? NavRules.distancesFrom(LEVEL, from, routable) : null;
    LEVEL.spaces.forEach(function (sp) {
      if (sp.kind === 'airlock' || sp.kind === 'elevator' || (ts && sp.id === ts.id)) return; // F4: never retreats into an elevator car
      var to = { x: SpaceShape.centre(sp).x, z: SpaceShape.centre(sp).z, space: sp.id };
      var pd = sp.id === p.space ? 0 : distTo ? distTo(to) : NavRules.pathDistance(LEVEL, from, to, routable);
      if (!isFinite(pd) || pd > tc.retreatMaxPath) return;
      var props = counts ? (counts.get(sp) || 0) : env.obst.filter(function (b) { return spaceAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2) === sp; }).length;
      if (!props) return;
      var spc = SpaceShape.centre(sp), td = dist2(spc.x, spc.z, thr.x, thr.z), sc = pd - Math.min(props, 4) * 3 - (td < 6 ? 8 : 0);
      if (props >= tc.retreatMinProps && sc < bs) { bs = sc; best = sp.id; }
      if (sc < as) { as = sc; any = sp.id; }
    });
    return best || any;
  }
  // Where the threat enters a room from: the door of the room on the threat's route, a metre inside; the threat itself if it is in the room
  function entryPoint(roomId, thr) {
    var ts = spaceAt(thr.x, thr.z); if (!ts || ts.id === roomId) return { x: thr.x, z: thr.z };
    var route = NavRules.route(LEVEL, ts.id, roomId, routable);
    if (!route || !route.length) return { x: thr.x, z: thr.z };
    var d = route[route.length - 1], q = NavRules.doorSidePoint(LEVEL, d, roomId, 1.0);
    return { x: q.x, z: q.z };
  }
  // Where a Torch ambusher must be hidden from: the far side of the door you would come through, 2 m outside the room (so the wall beside the door hides it)
  function entryOutside(roomId, thr) {
    var ts = spaceAt(thr.x, thr.z); if (!ts || ts.id === roomId) return { x: thr.x, z: thr.z };
    var route = NavRules.route(LEVEL, ts.id, roomId, routable);
    if (!route || !route.length) return { x: thr.x, z: thr.z };
    var d = route[route.length - 1], other = d.a === roomId ? d.b : d.a, q = NavRules.doorSidePoint(LEVEL, d, other, 2.0);
    return { x: q.x, z: q.z };
  }
  chooseRoom = timed('chooseRoom', chooseRoom);
  gridWay = timed('gridWay', gridWay); pathFrom = timed('pathFrom', pathFrom); steer = timed('steer', steer); avoidGoal = timed('avoidGoal', avoidGoal);
  // ---- 2026-11-29 smart Pirates: doorways and corners (CONFIG.pirates.smart.doors) ----
  // The frame of door (or opening) d seen from space `id`: half its width, the wall's direction (wx, wz) and the way into `id`
  // (nx, nz); at(inset, lat) -> the floor point inset m into `id` from the door's line and lat m along the wall from its middle
  function doorFrame(d, id) {
    var q = NavRules.doorSidePoint(LEVEL, d, id, 1); if (!q) return null;
    var nx = q.x - d.x, nz = q.z - d.z, nl = Math.sqrt(nx * nx + nz * nz) || 1; nx /= nl; nz /= nl;
    var wx = -nz, wz = nx, half = (d.w || CONFIG.doors.width) / 2;
    return { half: half, wx: wx, wz: wz, nx: nx, nz: nz, at: function (inset, lat) { return { x: d.x + nx * inset + wx * lat, z: d.z + nz * inset + wz * lat }; } };
  }
  // (floor hazards are only loud floors, water, glass, grating: a doorway spot may be on one; never over a shaft's hole)
  function spotOk(pt, spaceId, r) { var sp = spaceAt(pt.x, pt.z); return !!sp && sp.id === spaceId && !blockedPoint(pt.x, pt.z, r) && !(LEVEL.shafts && ShaftRules.inHole(LEVEL.shafts, pt.x, pt.z, 0.5)); }
  // Cover spots beside the doors and openings of space sp (each side of each opening: in sp, or in the space beyond it), hidden from
  // the threat T0 standing (eyes thrY), with a peek point in the opening that sees it. Same shape as V.pick.cover's: { stand, peek, look, key, prop, over: false, wall: true }
  function wallSpots(sp, T0, thrY, range) {
    var SMd = P().smart.doors, out = [], eye = P().eyeHeight, ad = P().move.arriveDist; // goals one arrival distance past the spot (it stops that far short)
    (LEVEL.doors || []).forEach(function (d) {
      if (d.kind || (d.a !== sp.id && d.b !== sp.id) || !d.a || !d.b) return;
      var dd = env.door[d.id]; if (dd && !DoorRules.isPassable(dd.state, CONFIG.doors)) return; // a shut door is a wall: nothing to peek through
      [d.a, d.b].forEach(function (side) {
        var G = doorFrame(d, side); if (!G) return;
        [1, -1].forEach(function (s) {
          var sn = G.at(SMd.inset, s * (G.half + SMd.side)), st = G.at(SMd.inset, s * (G.half + SMd.side + ad)), pn = G.at(SMd.inset, s * (G.half - SMd.peekIn)), pk = G.at(SMd.inset, s * (G.half - SMd.peekIn - ad)), lk = G.at(SMd.inset, s * (G.half + SMd.lookSide - ad));
          if (!spotOk(st, side, 0.4) || !spotOk(sn, side, 0.4) || !spotOk(pk, side, 0.35) || !spotOk(pn, side, 0.35)) return;
          var fy = floorUnder(sn.x, sn.z); // sn: where it stops, back from a peek; it must be out of sight there
          if (sightClear(T0.x, thrY, T0.z, sn.x, eye + fy, sn.z) || sightClear(T0.x, thrY, T0.z, sn.x, 1.0 + fy, sn.z)) return; // seen there: no cover
          if (!clearFn(T0.x, T0.z, pn.x, pn.z) || dist2(pn.x, pn.z, T0.x, T0.z) > range) return; // it must see the threat from where the peek stops
          var look = spotOk(lk, side, 0.35) ? { x: lk.x, z: lk.z, dx: -s * G.wx, dz: -s * G.wz } : null;
          out.push({ stand: st, peek: pk, look: look, key: 'door:' + d.id + ':' + side + ':' + s, prop: 'door:' + d.id + ':' + side + ':' + s, over: false, wall: true, top: null });
        });
      });
    });
    return out;
  }

  var pick = {
    // 2026-11-26 (Laurent): a guard's next patrol stop (CONFIG.pirates.guards.patrol). Its loop is made the first time: stops among the
    // rooms (pieces of one room count once) it can walk to within maxDist m, on its own floor, never an elevator car or an airlock
    patrol: function (p) {
      var G = P().guards, PT = G && G.patrol; if (!PT || !p.space) return null;
      if (!p.patrol) {
        var by = LevelGraph.byId(LEVEL), me = by[p.space], seen = {}, cands = [], fl = LevelGraph.floorOf(LEVEL, p.x);
        LEVEL.spaces.forEach(function (sp) {
          var room = typeof PirateNearby !== 'undefined' ? PirateNearby.roomOf(LEVEL, sp.id) : sp.id;
          if (seen[room] || sp.kind === 'elevator' || sp.kind === 'airlock' || sp.id === p.space) return; seen[room] = 1;
          var cx = (sp.x0 + sp.x1) / 2, cz = (sp.z0 + sp.z1) / 2;
          if (PT.sameFloor && LevelGraph.floorOf(LEVEL, cx) !== fl) return;
          if (NavRules.route(LEVEL, p.space, sp.id, routable) === null) return;
          var d = NavRules.pathDistance(LEVEL, { x: p.x, z: p.z, space: p.space }, { x: cx, z: cz, space: sp.id }, routable);
          if (isFinite(d) && d <= PT.maxDist) cands.push({ id: sp.id, x: cx, z: cz, d: d });
        });
        var n = PT.stops[0] + Math.floor(Math.random() * (PT.stops[1] - PT.stops[0] + 1));
        var ids = PiratePatrol.route(cands, n, Math.random, PT.gap);
        if (me) ids.unshift(me.id); // the loop comes back through where it spawned
        p.patrol = { ids: ids, i: 1 % Math.max(1, ids.length) };
      }
      for (var k = 0; k < p.patrol.ids.length; k++) {
        var sp2 = LevelGraph.byId(LEVEL)[PiratePatrol.next(p.patrol)], pt = sp2 ? freePoint(sp2, 1.0) : null;
        if (pt) { pt.space = sp2.id; pt.patrol = true; return pt; }
      }
      return null;
    },
    wander: function (p) {
      var mine = p.space, C = P();
      if (!mine) return null;
      var spaces = LEVEL.spaces, tries = 0, rd = env.ctx && env.ctx.raid, mode = rd && rd.steer && Math.random() < C.steerChance ? rd.steer(p.type) : null, cands = [];
      while (tries++ < 8) {
        var sp = Math.random() < 0.75 ? spaces[Math.floor(Math.random() * spaces.length)] : LevelGraph.byId(LEVEL)[mine];
        if (!sp || (sp.id === mine && tries < 6 && Math.random() < 0.6)) continue;
        if (sp.kind === 'elevator' || (sp.kind === 'airlock' && Math.random() < 0.7)) continue; // F4: never wanders into an elevator car
        if (p.recent.indexOf(sp.id) >= 0 && tries < 6) continue;
        if (sp.id !== mine && NavRules.route(LEVEL, mine, sp.id, routable) === null) continue;
        var pt = freePoint(sp, 1.0); if (!pt) continue;
        pt.space = sp.id;
        if (!mode) { remember(p, sp.id); return pt; }
        cands.push(pt);
        if (cands.length >= C.steerCandidates) break;
      }
      if (!cands.length) return null;
      // D5: the director pulls this type toward you or pushes it away, by where it chooses to walk. A pulled goal obeys the no-cheat rule:
      // out of sight and not closer than the spawn minimum (the same as a pulled Astropod, DirectorRules.pullGoalOk).
      var pl = env.ctx.player, best = null, bd = 0;
      cands.forEach(function (q) {
        if (mode === 'pull' && !DirectorRules.pullGoalOk(CONFIG, q, pl, function (g) { return env.ctx.seen(g.x, 0.5, g.z); })) return;
        var d = rd.dist(q); if (!isFinite(d)) return;
        var score = mode === 'pull' ? -d : d;
        if (!best || score > bd) { best = q; bd = score; }
      });
      if (!best) best = cands[0];
      remember(p, best.space);
      return best;
    },
    loot: function (p) {
      var L = P().loot, targets = [];
      Loot.all().forEach(function (b) {
        if (b.floor || (b.corpse && !P().lootCorpses) || b === env.openBox || !b.items.length) return;
        targets.push({ kind: 'box', id: b.def.id, items: b.items, x: b.def.x, z: b.def.z, ref: b });
      });
      Loot.drops().forEach(function (d) { targets.push({ kind: 'drop', id: 'drop' + d.item.uid, items: [d.item], x: d.x, z: d.z, ref: d }); });
      targets = targets.filter(function (t) { return PirateLoot.hasRoom(p.inv, t.items) || t.items.some(function (it) { return it.kind === 'ammo' && !it.single; }); }); // worth a trip only if something fits
      // 2026-11-20 (speed-up): a lower bound of the walk to each target: the straight distance on its own floor; on another floor, the
      // straight distance to the nearest floor link end on this floor plus from the nearest link end on that floor to the target
      var here = LevelGraph.byId(LEVEL)[p.space], fl = here ? (here.floor || 0) : null, ends = linkEnds(), toLink = Infinity;
      if (fl !== null && ends[fl]) ends[fl].forEach(function (e) { toLink = Math.min(toLink, dist2(p.x, p.z, e.x, e.z)); });
      var t = PirateLoot.pickTarget(targets, function (q) { return pathFrom(p, q.x, q.z); }, L.maxPath, p.lootSkip, function (q) {
        var qs = spaceAt(q.x, q.z); if (!qs || fl === null) return 0;
        var qf = qs.floor || 0; if (qf === fl) return dist2(p.x, p.z, q.x, q.z);
        var fromLink = Infinity; (ends[qf] || []).forEach(function (e) { fromLink = Math.min(fromLink, dist2(q.x, q.z, e.x, e.z)); });
        return isFinite(toLink) && isFinite(fromLink) ? toLink + fromLink : 0;
      });
      if (!t) return null;
      p.lootRef = t; p.lootT = 0; p.lootOpened = false;
      if (t.kind === 'drop') return standNear(p, t.x, t.z);
      return boxSide(p, t.ref.def);
    },
    // 2026-11-20 (Laurent, R912): the Rogue found a Pirate Stash at a spot it checked: a loot trip to it (null: none, or nothing fits)
    rogueFound: function (p) {
      var b = p.rFound; p.rFound = null;
      if (!b || Loot.all().indexOf(b) < 0 || b === env.openBox || !b.items.length || !PirateLoot.hasRoom(p.inv, b.items)) return null;
      p.lootRef = { kind: 'box', id: b.def.id, items: b.items, x: b.def.x, z: b.def.z, ref: b }; p.lootT = 0; p.lootOpened = false;
      return boxSide(p, b.def);
    },
    // 2026-11-20 (Laurent, R912, R913): the Rogue's next trip: the nearest unchecked stash spot, then the nearest unvisited Storage,
    // Security or Admin room; null once every one is done (it wanders). Not steered by the Director.
    rogue: function (p) {
      var RC = P().rogue; if (!RC.goals || !p.rDone) return null;
      var g = null;
      for (var n = 0; n < 4; n++) {
        g = PirateLoot.rogueGoal(stashSpots(), zoneRooms(), p.rDone,
          function (sp) { return pathFrom(p, sp.x, sp.z); },
          function (r) { var sp = LevelGraph.byId(LEVEL)[r.spaces[0]], c = sp && SpaceShape.centre(sp); return c ? pathFrom(p, c.x, c.z) : Infinity; },
          RC.goalMaxPath);
        if (!g) break;
        // a goal it has been heading for tripGiveUp s without getting there is given up (stuck behind props): marked done
        var gid = g.kind === 'stash' ? 's:' + g.spot.id : 'r:' + g.room.id;
        if (p.rTripId !== gid) { p.rTripId = gid; p.rTripT0 = env.t; break; }
        if (env.t - p.rTripT0 <= RC.tripGiveUp) break;
        if (g.kind === 'stash') p.rDone.spots[g.spot.id] = true; else p.rDone.rooms[g.room.id] = true;
        g = null;
      }
      p.rGoal = g;
      if (!g) return null;
      if (g.kind === 'stash') { var o = boxSide(p, g.spot); o.rogue = true; return o; }
      var byId = LevelGraph.byId(LEVEL), pts = g.room.spaces.map(function (id) { var sp = byId[id]; var q = sp && freePoint(sp, 1.0); if (q) q.space = id; return q; }).filter(Boolean);
      if (!pts.length) { p.rDone.rooms[g.room.id] = true; return null; }
      var pt = pts[Math.floor(Math.random() * pts.length)]; pt.rogue = true; return pt;
    },
    // 2026-11-14: cover for a gun. Returns { stand, peek, key, over }: stand = behind a prop, hidden from the threat; peek = just past its edge, where the
    // threat can be seen (and shot) from. A retreating Raider group works in ONE room (squads[id].room) against the room's entrance, each on its own prop.
    // 2026-11-19 (Laurent: "pirates should know to hide behind cover"): hidden = crouched low (tactics.coverCrouch.eye) and out of the threat's
    // sight in 3D, so waist-high props count; low cover (top up to overTop) is hugged closer (lowStandOff) and fired OVER (over: true, the peek
    // is standing up where it is) when standing there sees the threat; else it steps out the side as before. Props made for cover
    // (solid.cover: the cover props, the tipped-desk placeholder, the flipped table) are preferred by coverPropBonus m of walking.
    cover: function (p, thr) {
      var tc = P().tactics, sq = p.squad ? squads[p.squad] : null, byId = LevelGraph.byId(LEVEL), T0 = thr, sp = byId[p.space], room = null;
      if (sq && sq.tactic === 'retreat') {
        if (!sq.room) sq.room = chooseRoom(p, thr);
        if (!sq.room) return null;
        sp = byId[sq.room]; room = sq.room; T0 = entryPoint(sq.room, thr);
      }
      if (!sp) return null;
      // 2026-11-19: heights from the floor each side stands on (a raised floor's top, a sunk room's floor), not from 0
      var cc = tc.coverCrouch || {}, hideY0 = (cc.eye || P().crouchEyeHeight) + (cc.headroom || 0), thrY = (tc.threatEye || 1.5) + floorUnder(T0.x, T0.z), best = null, bs = Infinity;
      env.obst.forEach(function (b) {
        var bb = b.base || 0, rel = b.top - bb, hideY = hideY0 + bb; // the piece's own height above the floor it stands on
        var cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, hw = (b.maxX - b.minX) / 2, hd = (b.maxZ - b.minZ) / 2, lowTop = rel <= tc.overTop && !b.noOver, o = rel <= tc.overTop ? tc.lowStandOff : tc.standOff; // noOver: glass above (checkpoint barrier)
        if (rel < tc.minCoverTop || spaceAt(cx, cz) !== sp) return;
        [{ x: cx, z: b.minZ - o, ax: 'x', h: hw }, { x: cx, z: b.maxZ + o, ax: 'x', h: hw }, { x: b.minX - o, z: cz, ax: 'z', h: hd }, { x: b.maxX + o, z: cz, ax: 'z', h: hd }].forEach(function (sd) {
          var prop = Math.round(cx * 10) + ':' + Math.round(cz * 10);
          if (sq && sq.claimed[prop] && sq.claimed[prop] !== p.id) return;           // a squadmate has this prop
          if (spaceAt(sd.x, sd.z) !== sp || blockedPoint(sd.x, sd.z, 0.45) || hazardAt(sd.x, sd.z)) return;
          if (sightClear(T0.x, thrY, T0.z, sd.x, hideY, sd.z)) return;                // hidden there, crouched
          if (dist2(sd.x, sd.z, T0.x, T0.z) < tc.coverMinDist) return;
          var pd = pathFrom(p, sd.x, sd.z); if (pd > (room ? tc.retreatMaxPath + 15 : tc.coverSearchPath)) return;
          var base = pd - (b.cover ? tc.coverPropBonus : 0);
          // over the top: standing up where it hides, it sees the threat
          if (lowTop && dist2(sd.x, sd.z, T0.x, T0.z) <= p.fireRange && sightClear(sd.x, P().eyeHeight, sd.z, T0.x, thrY - 0.3, T0.z)) {
            var sc0 = base - tc.overBonus + Math.random() * 1.5;
            if (sc0 < bs) { bs = sc0; best = { stand: { x: sd.x, z: sd.z }, peek: { x: sd.x, z: sd.z }, key: prop + ':' + Math.round(sd.x * 10) + ':' + Math.round(sd.z * 10) + ':o', prop: prop, over: true, top: b.top }; }
          }
          [1, -1].forEach(function (sg) {                                             // step out past an edge
            // 2026-11-19: the goal is one arrival distance past the spot it must see from (it may stop that much short: tall cover's own edge hid it)
            var ad = P().move.arriveDist, r0 = sd.h + tc.peekReach, r1 = r0 + ad;
            var pk = sd.ax === 'x' ? { x: sd.x + sg * r1, z: sd.z } : { x: sd.x, z: sd.z + sg * r1 }, pn = sd.ax === 'x' ? { x: sd.x + sg * r0, z: sd.z } : { x: sd.x, z: sd.z + sg * r0 };
            if (spaceAt(pk.x, pk.z) !== sp || blockedPoint(pk.x, pk.z, 0.45) || blockedPoint(pn.x, pn.z, 0.45) || hazardAt(pk.x, pk.z)) return;
            if (!clearFn(T0.x, T0.z, pn.x, pn.z) || !clearFn(T0.x, T0.z, pk.x, pk.z) || dist2(pk.x, pk.z, T0.x, T0.z) > p.fireRange) return; // seen from where it stops
            var score = base + Math.random() * 1.5;
            // 2026-11-20 (R942): look = where it crouches for a look only, just short of this edge; dx, dz = the way it leans out
            var le = Math.max(0, sd.h - ((P().tactics.coverMoves || {}).lookEdge || 0.15)), lk = sd.ax === 'x' ? { x: sd.x + sg * le, z: sd.z, dx: sg, dz: 0 } : { x: sd.x, z: sd.z + sg * le, dx: 0, dz: sg };
            if (blockedPoint(lk.x, lk.z, 0.45) || hazardAt(lk.x, lk.z)) lk = null;
            if (score < bs) { bs = score; best = { stand: { x: sd.x, z: sd.z }, peek: pk, look: lk, key: prop + ':' + Math.round(sd.x * 10) + ':' + Math.round(sd.z * 10) + ':' + sg, prop: prop, over: false, top: b.top }; }
          });
        });
      });
      // 2026-11-29 (Laurent: "taking fights while peeking from doorways, corners, or cover"): a smart type also weighs the spots beside
      // the doors and openings of its room (or of the retreat room): against the wall, out of the threat's sight standing; it fires
      // stepped into the opening (peek) and looks by leaning out from its edge (look)
      var SMd = P().smart && P().smart.doors;
      if (SMd && SMd.on && smartType(p)) wallSpots(sp, T0, thrY, p.fireRange).forEach(function (c) {
        if (sq && sq.claimed[c.prop] && sq.claimed[c.prop] !== p.id) return;
        if (dist2(c.stand.x, c.stand.z, T0.x, T0.z) < tc.coverMinDist) return;
        var pd = pathFrom(p, c.stand.x, c.stand.z); if (pd > (room ? tc.retreatMaxPath + 15 : tc.coverSearchPath)) return;
        var sc = pd - (SMd.bonus || 0) + Math.random() * 1.5;
        if (sc < bs) { bs = sc; best = c; }
      });
      if (best && sq) sq.claimed[best.prop] = p.id;
      return best;
    },
    // 2026-11-29 (smart): the next door on its way, for a look into the room before it goes in (PirateBrain smartPost, CONFIG.pirates.smart.entry).
    // { id, stand, lookAt: { x, z, dx, dz }, face } or null: no door within entry.reach, a seam, a shaft or a lift, a shut door (it opens
    // it first; the next check finds it open), one it looked through within entry.memory s, or no free spot beside it
    entry: function (p) {
      var E = P().smart.entry, g = p.goal; if (!g || !p.space) return null;
      var ts = spaceAt(g.x, g.z); if (!ts || ts.id === p.space) return null;
      navCrow = hasCrowbar(p); navKey = p.doorKey || null;
      var route = NavRules.route(LEVEL, p.space, ts.id, routable, LINKS);
      navCrow = false; navKey = null;
      if (!route || !route.length) return null;
      var d = route[0]; if (d.kind || d.seam) return null;
      var dd = env.door[d.id]; if (dd && !DoorRules.isPassable(dd.state, CONFIG.doors)) return null;
      if (p.entryDone && p.entryDone[d.id] != null && p.t - p.entryDone[d.id] < E.memory) return null;
      if (dist2(p.x, p.z, d.x, d.z) > E.reach) return null;
      var other = d.a === p.space ? d.b : d.a, G = doorFrame(d, p.space); if (!G) return null;
      var SMd = P().smart.doors, best = null, bd = Infinity;
      [1, -1].forEach(function (s) {
        var st = G.at(SMd.inset, s * (G.half + SMd.side)), lk = G.at(SMd.inset, s * (G.half + SMd.lookSide - P().move.arriveDist)); // it stops one arrival distance short
        if (!spotOk(st, p.space, 0.4) || !spotOk(lk, p.space, 0.35)) return;
        var dd2 = dist2(p.x, p.z, st.x, st.z); if (dd2 < bd) { bd = dd2; best = { stand: st, lookAt: { x: lk.x, z: lk.z, dx: -s * G.wx, dz: -s * G.wz } }; }
      });
      if (!best) { // no wall beside the door (a strip as wide as the door): a crouched pause just short of the threshold, looking in
        var st0 = G.at(1.4, 0), lk0 = G.at(0.75 - P().move.arriveDist * 0.5, 0);
        if (!spotOk(st0, p.space, 0.4) || !spotOk(lk0, p.space, 0.35)) return null;
        best = { stand: st0, lookAt: { x: lk0.x, z: lk0.z, dx: 0, dz: 0 } };
      }
      var f = G.at(-3, 0); best.id = d.id; best.face = { x: f.x, z: f.z }; best.into = other;
      return best;
    },
    // A spot for a Torch to wait: a corner or the side of a door, out of the threat's sight, not too far from it, near the way it will come.
    ambush: function (p, thr) {
      var tc = P().tactics, sq = p.squad ? squads[p.squad] : null, byId = LevelGraph.byId(LEVEL), T0 = thr, ids = [];
      if (sq && sq.tactic === 'retreat') {
        if (!sq.room) sq.room = chooseRoom(p, thr);
        if (!sq.room) return null;
        ids = [sq.room]; T0 = entryOutside(sq.room, thr);
      } else {
        ids = [p.space];
        (LEVEL.doors || []).forEach(function (d) { var o = d.a === p.space ? d.b : d.b === p.space ? d.a : null; if (o && routable(d.id) && byId[o] && ids.indexOf(o) < 0) ids.push(o); });
      }
      var best = null, bs = Infinity, ins = P().hide.cornerInset;
      ids.forEach(function (id) {
        var s2 = byId[id]; if (!s2) return;
        var pts = SpaceShape.pts(s2).map(function (c) { var k2 = SpaceShape.clamp(s2, c.x, c.z, ins); return [k2.x, k2.z]; }); // its corners, ins inside
        (LEVEL.doors || []).forEach(function (d) {
          if (d.a !== id && d.b !== id) return;
          var q = NavRules.doorSidePoint(LEVEL, d, id, ins);
          if (d.axis === 'x') { pts.push([q.x, q.z + 1.4], [q.x, q.z - 1.4]); } else { pts.push([q.x + 1.4, q.z], [q.x - 1.4, q.z]); }
        });
        pts.forEach(function (k) {
          if (spaceAt(k[0], k[1]) !== s2 || blockedPoint(k[0], k[1], 0.5) || hazardAt(k[0], k[1])) return;
          if (clearFn(T0.x, T0.z, k[0], k[1])) return;                                  // it must be out of sight of where the threat is
          var dt0 = dist2(k[0], k[1], T0.x, T0.z); if (dt0 < tc.ambushMinDist) return;
          if (sq && sq.spots) for (var oid in sq.spots) if (oid != p.id && dist2(k[0], k[1], sq.spots[oid].x, sq.spots[oid].z) < 1.6) return; // a squadmate holds this spot
          var pd = pathFrom(p, k[0], k[1]); if (pd > (sq && sq.tactic === 'retreat' ? tc.retreatMaxPath + 15 : tc.coverSearchPath + 10)) return;
          var score = pd + dt0 * 0.3 + Math.random() * 1.5;
          if (score < bs) { bs = score; best = { x: k[0], z: k[1] }; }
        });
      });
      if (best && sq) (sq.spots = sq.spots || {})[p.id] = best;
      return best;
    },
    hide: function (p, from) {
      var sp = LevelGraph.byId(LEVEL)[p.space]; if (!sp) return null;
      var ins = P().hide.cornerInset, fx = from ? from.x : p.x, fz = from ? from.z : p.z, best = null, bd = -1;
      SpaceShape.pts(sp).map(function (c) { var k2 = SpaceShape.clamp(sp, c.x, c.z, ins); return [k2.x, k2.z]; }).forEach(function (k) {
        if (blockedPoint(k[0], k[1], 0.5) || hazardAt(k[0], k[1])) return;
        var d = dist2(k[0], k[1], fx, fz); if (d > bd) { bd = d; best = { x: k[0], z: k[1] }; }
      });
      return best || freePoint(sp, 1.0);
    },
    // 2026-11-17 Rogue (R567): a waiting spot stalkDist m from your last noise, out of that spot's line of sight, reachable; the nearest walk wins
    stalk: function (p, noise) {
      var RC = P().rogue, best = null, bs = Infinity, here = dist2(p.x, p.z, noise.x, noise.z);
      var ux = here > 0.1 ? (p.x - noise.x) / here : 1, uz = here > 0.1 ? (p.z - noise.z) / here : 0; // its own side of the noise
      if (here >= RC.stalkDist[0] && here <= RC.stalkDist[1] + 2 && !clearLine(noise.x, noise.z, p.x, p.z)) return { x: p.x, z: p.z }; // already a good spot
      for (var k = 0; k < 32; k++) {
        var a = Math.random() * Math.PI * 2, r = RC.stalkDist[0] + Math.random() * (RC.stalkDist[1] - RC.stalkDist[0]), x = noise.x + Math.cos(a) * r, z = noise.z + Math.sin(a) * r;
        if (((x - noise.x) * ux + (z - noise.z) * uz) < 0.2 * r) continue; // never round the far side of you (it would walk past you)
        var sp = spaceAt(x, z); if (!sp || sp.kind === 'airlock' || sp.kind === 'elevator' || blockedPoint(x, z, 0.5) || hazardAt(x, z)) continue;
        if (clearLine(noise.x, noise.z, x, z)) continue;  // out of sight of where you were
        var pd = pathFrom(p, x, z); if (!isFinite(pd) || pd >= bs) continue;
        bs = pd; best = { x: x, z: z };
      }
      if (best) return best;
      if (here >= RC.stalkDist[0]) return { x: p.x, z: p.z }; // nowhere hidden on its side: it holds back where it is
      var bx = noise.x + ux * RC.stalkDist[1], bz = noise.z + uz * RC.stalkDist[1]; // too close: it backs off to stalkDist away on its side
      return spaceAt(bx, bz) && !blockedPoint(bx, bz, 0.5) && isFinite(pathFrom(p, bx, bz)) ? { x: bx, z: bz } : { x: p.x, z: p.z };
    },
    // 2026-11-17 Rogue (R567): where it comes out to strike: flankDist m from you, at least flankAngle degrees off where you face,
    // reachable and with a clear line to you; the shortest walk wins. null: no such spot (it strikes from where it is)
    flank: function (p, cue) {
      var RC = P().rogue, pl = env.ctx.player, best = null, bs = Infinity, f = Math.atan2(-Math.sin(pl.yaw || 0), -Math.cos(pl.yaw || 0));
      for (var k = 0; k < 24; k++) {
        var off = (RC.flankAngle + Math.random() * (180 - RC.flankAngle)) * Math.PI / 180 * (Math.random() < 0.5 ? -1 : 1), a = f + off;
        var r = RC.flankDist[0] + Math.random() * (RC.flankDist[1] - RC.flankDist[0]), x = pl.x + Math.cos(a) * r, z = pl.z + Math.sin(a) * r;
        var sp = spaceAt(x, z); if (!sp || blockedPoint(x, z, 0.5) || hazardAt(x, z)) continue;
        if (!clearLine(x, z, pl.x, pl.z)) continue;
        var pd = pathFrom(p, x, z); if (!isFinite(pd) || pd >= bs) continue;
        bs = pd; best = { x: x, z: z };
      }
      return best;
    },
    // 2026-11-29 (P3, CONFIG.pirates.pressure.pincer): a spot round your side for a squad member: pincer.dist m from where you were,
    // at least pincer.angle degrees off the line from the rest of its squad to you, with a clear line to you, reachable within
    // pincer.maxPath m; the shortest walk wins. null: none (it stays in cover)
    pincer: function (p, at) {
      var PI = PRc() && PRc().pincer; if (!PI || !at) return null;
      var mates = list.filter(function (q) { return q !== p && q.squad === p.squad && q.hp > 0; }); if (!mates.length) return null;
      var mx = 0, mz = 0; mates.forEach(function (q) { mx += q.x; mz += q.z; }); var from = { x: mx / mates.length, z: mz / mates.length };
      var base = Math.atan2(from.z - at.z, from.x - at.x), best = null, bs = Infinity;
      for (var k = 0; k < (PI.tries || 28); k++) {
        var off = (PI.angle + Math.random() * (180 - PI.angle)) * Math.PI / 180 * (Math.random() < 0.5 ? -1 : 1), a = base + off;
        var r = PI.dist[0] + Math.random() * (PI.dist[1] - PI.dist[0]), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
        var sp = spaceAt(x, z); if (!sp || sp.kind === 'airlock' || sp.kind === 'elevator' || blockedPoint(x, z, 0.5) || hazardAt(x, z)) continue;
        if (PiratePressure.offAngle(from, at, { x: x, z: z }) < PI.angle || !clearLine(x, z, at.x, at.z)) continue;
        var pd = pathFrom(p, x, z); if (!isFinite(pd) || pd > PI.maxPath || pd >= bs) continue;
        bs = pd; best = { x: x, z: z };
      }
      return best;
    },
    // 2026-11-17 erratic flee (R555): the inner side of the Extract door
    exit: function (p) {
      // 2026-11-20 Airlock Sets: the nearest airlock of either set [CLAUDE] (Pirates are not bound to the player's sets)
      var best = null, bd = Infinity;
      (LEVEL.doors || []).forEach(function (d) {
        if (!d.exit) return;
        var q = NavRules.doorSidePoint(LEVEL, d, d.a || d.b, 0.8), v = pathFrom(p, q.x, q.z);
        if (!best || v < bd) { bd = v; best = q; }
      });
      return best ? { x: best.x, z: best.z } : null;
    },
    // R1283: a Rat leaving a gunshot: a free spot in a room next to its own (through a door or opening it can use) that is at least
    // CONFIG.pirates.gunshot.awayGain m farther from the shot than it is, reached without going toward the shot; the farthest wins. Else the
    // spot of its own room farthest from the shot, or where it stands when none is farther
    away: function (p, from) {
      var G = P().gunshot, here = dist2(p.x, p.z, from.x, from.z), best = null, bd = -1, byId = LevelGraph.byId(LEVEL);
      (LEVEL.doors || []).forEach(function (d) {
        if (d.exit || !d.a || !d.b || (d.a !== p.space && d.b !== p.space)) return;
        var nb = byId[d.a === p.space ? d.b : d.a]; if (!nb || nb.kind === 'airlock' || nb.kind === 'elevator') return;
        if (dist2(d.x, d.z, from.x, from.z) < here) return; // the way out is toward the shot
        for (var k = 0; k < 8; k++) { // 8 tries a room: the farthest reachable spot of it
          var q = freePoint(nb, 0.6); if (!q) continue; // 0.6: a narrow corridor piece still has room
          var v = dist2(q.x, q.z, from.x, from.z); if (v < here + G.awayGain || v <= bd || !isFinite(pathFrom(p, q.x, q.z))) continue;
          bd = v; best = q;
        }
      });
      if (best) return best;
      // no room away: the spot of its own room farthest from the shot (its hiding corner, or open floor when props fill the corners)
      var sp = LevelGraph.byId(LEVEL)[p.space], c = pick.hide(p, from), cd = c ? dist2(c.x, c.z, from.x, from.z) : -1;
      for (var k = 0; sp && k < 40; k++) { var fp = freePoint(sp, 0.9); if (!fp) continue; var fv = dist2(fp.x, fp.z, from.x, from.z); if (fv > cd) { cd = fv; c = fp; } }
      return c && cd > here ? c : { x: p.x, z: p.z }; // nowhere farther: it crouches where it is (never toward the shot)
    },
    // 2026-11-17 erratic cower (R556): the corner of its room farthest from the door it came in by (or its nearest door), facing that door
    cower: function (p) {
      var dd = p.entryDoor && env.doorDef[p.entryDoor], from = null;
      if (!dd || (dd.a !== p.space && dd.b !== p.space)) dd = nearestDoor(p, p.space);
      if (dd) from = { x: dd.x, z: dd.z };
      var c = pick.hide(p, from || { x: p.x, z: p.z }); if (!c) return null;
      return { x: c.x, z: c.z, face: from };
    },
    search: function (p, centre, radius) {
      var c = centre || { x: p.x, z: p.z }, sp = spaceAt(c.x, c.z) || LevelGraph.byId(LEVEL)[p.space];
      for (var k = 0; k < 10; k++) {
        var a = Math.random() * Math.PI * 2, r = Math.random() * radius, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
        if (sp && !SpaceShape.inside(sp, x, z, 0.7)) continue;
        if (!blockedPoint(x, z, 0.6) && !hazardAt(x, z)) return { x: x, z: z };
      }
      return sp ? freePoint(sp, 1.0) : null;
    }
  };

  // ---------------------------------------------------------------- hearing (called from game.js onNoise next to Astropods.hear)
  // source: 'player' (the player's own noise), a Pirate, or null (a sound of the world: a door, a flare, a thrown item: a place to check)
  // kind (2026-11-17): the noise's kind from game.js onNoise ('search', 'heal', 'gunshot', ...), read by the Rogue
  // thruPass (Mangler M5, 2026-11-22): the hearing pass with every closed door open; a noise only reaching a Pirate that way is heard at
  // CONFIG.pirates.detect.doorHearMul of its range and only sends it to look (door: true, never hostile: no meter fill, no hunt)
  function hear(x, z, r, fromSpaces, source, passable, lure, kind, thruPass) {
    if (r <= 0) return;
    var C = P(), gun = !!(kind && C.gunshot && C.gunshot.kinds.indexOf(kind) >= 0); // R1283: a gunshot (CONFIG.pirates.gunshot)
    var PRh = PRc(), PUh = PRh && PRh.push && PRh.push.on ? PRh.push : null, pushKind = !!(PUh && source === 'player' && !lure && PUh.cues.indexOf(kind) >= 0);
    if (PRh && PRh.threat && source === 'player' && !lure && PRh.threat.loudKinds.indexOf(kind) >= 0) press.loud++; // P11: a loud shot of yours
    list.forEach(function (p) {
      if (p.mode === 'dead' || source === p) return;
      if (p.cb) { botHear(p, x, z, fromSpaces, passable, gun || WEAPON_NOISE[kind]); return; } // 2026-11-30 The Circle: only gunfire, from anyone
      if (source === 'player' && p.truceT > 0) return; // R428: a Pirate in a truce ignores your noises (a cough too)
      var T = C.types[p.type], hostileSrc = false;
      if (source === 'player') hostileSrc = !lure && !(isMerc(p) && mercCalm(p) && p.erratic !== 'rampage'); // a calm Mercenary is not alarmed by you
      else if (source && source.kind === 'pirate') {
        if (!PirateBrain.hostile(C, { kind: 'pirate', type: p.type, id: p.id }, { kind: 'pirate', type: source.type, id: source.id })) return;
        if (T.avoids && T.avoids.indexOf(source.type) >= 0) return; // R564: a Mercenary does not go toward Raiders it hears
        hostileSrc = !lure;
      }
      var d = Infinity, rr = source === 'player' ? r * (T.hearMul || 1) : r; // the Rogue's sharp ears (R567)
      if (T.rogue && !T.guard && source === 'player' && !lure && C.rogue.cues.indexOf(kind) >= 0) rr = Math.max(rr, C.rogue.cueHear); // it listens for these
      if (pushKind && (p.meter >= PUh.minMeter || (p.target === 'player' && (p.mode === 'alerted' || p.mode === 'search' || p.mode === 'hunt'))) && smartType(p) && PiratePressure.forType(C, PUh.types, p.type)) rr = Math.max(rr, PUh.hear); // P4: it knows you are about and listens for your reload or med
      (fromSpaces || []).forEach(function (s) { if (s) d = Math.min(d, NavRules.pathDistance(LEVEL, { x: x, z: z, space: s }, { x: p.x, z: p.z, space: p.space }, passable)); });
      var dm = C.detect.doorHearMul || 0, dAll = Infinity;
      if (d > rr && thruPass && dm > 0) (fromSpaces || []).forEach(function (s) { if (s) dAll = Math.min(dAll, NavRules.pathDistance(LEVEL, { x: x, z: z, space: s }, { x: p.x, z: p.z, space: p.space }, thruPass)); });
      var h = PirateSense.heardThrough(d, dAll, rr, dm);
      if (!h) return;
      p.heard.push({ x: x, z: z, d: h.d, r: h.door ? rr * dm : rr, kind: kind || null, hostile: hostileSrc && !h.door, own: false, door: h.door, gun: gun, key: source === 'player' ? 'player' : source && source.kind === 'pirate' ? 'p' + source.id : null });
    });
  }

  // ---------------------------------------------------------------- shooting
  function targetsFor(p, ctx) {
    var out = [], pl = ctx.player, pe = Player.eyeHeight(pl), hd = Player.headAt(pl), H = P().playerHit, me = { kind: 'pirate', type: p.type, id: p.id };
    if (!(isMerc(p) && mercCalm(p) && p.erratic !== 'rampage')) // 2026-11-17 [CLAUDE]: a calm Mercenary's rounds pass you (no friendly fire on you)
      out.push({ id: 'player', player: true, spheres: [{ x: pl.x, y: (pl.y || 0) + (pe - (pl.y || 0)) * 0.55, z: pl.z, r: H.bodyR, part: 'body' }, { x: hd.x, y: hd.y - 0.1, z: hd.z, r: H.headR, part: 'head' }] }); // 2026-11-18: the head sphere follows the lean
    Astropods.targets().forEach(function (t) { out.push(t); });
    if (typeof Stalkers !== 'undefined') Stalkers.targets().forEach(function (t) { out.push(t); }); // 2026-11-30: its rounds hit Stalkers too
    list.forEach(function (q) {
      if (q === p) return;
      if (p.type === 'raider' && q.type === 'raider' && p.erratic !== 'rampage' && q.erratic !== 'rampage') return; // no friendly fire between Raiders (R346), unless one is rampaging (R554)
      if (p.squad && q.squad === p.squad && p.erratic !== 'rampage' && q.erratic !== 'rampage') return; // 2026-11-22: nor inside an Ex-Marine Squad
      if (PirateBrain.isRogue(P(), p.type) && PirateBrain.isRogue(P(), q.type) && p.erratic !== 'rampage' && q.erratic !== 'rampage') return; // 2026-11-24 (Laurent): nor between Rogues
      out.push(pirateTarget(q));
    });
    return out;
  }
  function pirateTarget(q) {
    var H = P().hit, k = (eyeY(q) - (q.y || 0)) / P().eyeHeight; // crouch share (eyeY includes its feet since 2026-11-18)
    var y0 = q.y || 0; // F3: up a shaft ledge
    var eo = eyeOff(q) || { x: 0, z: 0 }; // 2026-11-20 (R942): the head leaned out past a tall prop's edge
    return { id: 'pirate' + q.id, pirate: q, spheres: [{ x: q.x, y: y0 + H.bodyY * k, z: q.z, r: H.bodyR, part: 'body' }, { x: q.x + eo.x, y: y0 + H.headY * k, z: q.z + eo.z, r: H.headR, part: 'head' }] };
  }
  function targets() { return list.map(pirateTarget); }

  function muzzlePos(p) {
    var m = p.model.userData.muzzle, v = new THREE.Vector3();
    p.model.updateMatrixWorld(true);
    if (m) m.getWorldPosition(v); else v.set(p.x + Math.sin(p.yaw) * 0.5, 1.2, p.z + Math.cos(p.yaw) * 0.5);
    return v;
  }

  function tracer(o, x, y, z, colour, life) {
    var tr = tracers[tracerI++ % tracers.length], a = tr.line.geometry.attributes.position;
    a.setXYZ(0, o.x, o.y, o.z); a.setXYZ(1, x, y, z); a.needsUpdate = true; tr.line.material.color.setHex(colour); tr.line.visible = true; tr.t = life;
  }

  // opt.warn (2026-11-29, R1985): a warning shot: a real round (sound, tracer, impact, the whiz past your head) that hits no one.
  // Returns true when a shot went out.
  function fireAt(p, tgt, dt, ctx, opt) {
    var C = P(), wd = p.wd, w = p.w, S = C.shooting, id = p.weaponId;
    var o = muzzlePos(p), cy = tgt.y + 0.0, dx = tgt.x - o.x, dy = cy - o.y, dz = tgt.z - o.z, len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    var dir = { x: dx / len, y: dy / len, z: dz / len }, stream = wd.fireMode === 'stream';
    if (w.cooldown > 0 || w.reloading > 0) return;
    if (p.cb && (p.cbSwapT > 0 || p.cbGren || p.cbUse)) return; // 2026-11-30 The Circle C3: drawing a gun, a grenade in hand, healing
    if (p.cb && wd.family === 'melee') return botStrike(p, ctx); // C3: the Pipe, Crowbar or Shiv sidearm
    var res = CombatRules.fire(w, wd, 1);
    if (res === 'empty') { var rr = CombatRules.startReload(w, wd); if (rr === 'noAmmo') p.fireRange = 0; w.cooldown = 0.3; return; }
    if (res !== 'fired') return;
    if (p.cb && ctx.circle) ctx.circle.unshield(p); // R2104: its first shot ends its spawn shield
    w.cooldown = S.fireRate[id] || wd.fireInterval;
    var spread = (wd.spreadHip || 0) + S.baseSpread + (p.moving > 0.2 ? S.moveSpread : 0), pellets = wd.fireMode === 'pellets' ? (wd.pellets || 1) : 1;
    var PRf = PRc(), loose = !!(opt && opt.loose), mul = loose && PRf ? PRf.suppress.damage : 1;
    if (loose && PRf) spread = PRf.suppress.spread;                                                      // P2: loose shots on your spot (its own cone, the gun's hip spread left out)
    else if (PRf && !(opt && opt.warn) && !p.cb) spread = Math.max(0, spread + PiratePressure.settle(PRf.settle, p.seeT || 0)); // P6: its aim settles
    if (p.cb) spread *= p.cb.D.spread; // 2026-11-30 The Circle: the bot difficulty's aim
    var tl = opt && opt.warn ? [] : p.cb ? botTargets(p, ctx) : targetsFor(p, ctx);
    for (var i = 0; i < pellets; i++) {
      var d = CombatRules.spreadDir(dir, spread, Math.random(), Math.random());
      // 2026-11-24 performance: the boxes near the shot's line (ctx.shotNear, box grids), the same answers as the whole list
      var ex = o.x + d.x * wd.range, ez = o.z + d.z * wd.range;
      if (stream) {
        CombatRules.castAll(o, d, wd.range, ctx.shotNear ? ctx.shotNear(o.x, o.z, ex, ez, false) : env.boxes, tl).forEach(function (h) { applyHit(p, h, wd, ctx, 'stream'); if (h.target.pod) Weapons.addFire(h.target.pod.x, h.target.pod.z, wd); });
        Weapons.flameAt(o, d, wd, env.boxes, ctx.shotNear, p); // R353: fire on the floor or wall where the flame ends, as the player's Torch (2026-11-24 part 5: boxes near the flame through ctx.shotNear)
      } else {
        // 2026-11-16: a Pirate's Ballistic rounds go through glass and shatter it too
        var thru = typeof Glass !== 'undefined' && Glass.passes(wd.family);
        var h = CombatRules.castSoft(o, d, wd.range, ctx.shotNear ? ctx.shotNear(o.x, o.z, ex, ez, thru) : thru ? Glass.shotClear(env.boxes) : env.boxes, tl, 0, 0, { pen: CombatRules.penetration(wd, CONFIG.penetration), rand: Math.random }); // 2026-12-03: Prop Armour rolls, as the player's bullets
        if (thru) Glass.rayBreak(o, d, h.dist, 'pirate');
        if (typeof BulletFX !== 'undefined') { // R371 / R378: tracer, landing (sparks, blood), whiz past the player's head
          var hk = h.target ? (h.target.player ? 'player' : h.target.pod ? 'pod' : h.target.pirate ? 'pirate' : 'surface') : h.box && h.dist < wd.range ? 'surface' : 'none';
          if (p.cb && ctx.circle && h.target && (h.target.player || h.target.pirate) && !ctx.circle.canHurt(p, h.target.player ? ctx.player : h.target.pirate)) hk = 'surface'; // R2102: a spark on a teammate, no blood
          var hb = hk === 'surface' ? 0.01 : 0, he = { x: o.x + d.x * (h.dist - hb), y: o.y + d.y * (h.dist - hb), z: o.z + d.z * (h.dist - hb) };
          BulletFX.shot(o, he, { family: wd.family, kind: hk, mat: h.box ? h.box.mat || 'wall' : 'metal', floor: p.y || 0, by: 'pirate', pellet: pellets > 1, whiz: hk !== 'player' });
        } else tracer(o, o.x + d.x * h.dist, o.y + d.y * h.dist, o.z + d.z * h.dist, 0xffe6b0, S.tracerLife);
        if (h.target) applyHit(p, h, wd, ctx, 'gun', mul);
      }
    }
    p.fireAnimT = 0.25; p.flashT = P().light.muzzle.time; flashes.push({ x: o.x, z: o.z, t: P().light.muzzle.time });
    p.lastShotAt = env.t; // 2026-11-30: the pump and the bolt after each shot (PirateAnim opts.shotAgo)
    if (!stream && typeof BulletFX !== 'undefined') BulletFX.muzzle(o, dir); // R371: a flash at the Pirate's muzzle
    var at = { x: p.x, z: p.z, spaces: [p.space], pirate: p }, nr = CONFIG.noise[wd.noise] || 0;
    if (stream) {
      p.model.userData.flame.visible = true; p.flameT = 0.14;
      p.noiseT2 = (p.noiseT2 || 0) - (S.fireRate[id] || wd.fireInterval);
      if (p.noiseT2 <= 0) { p.noiseT2 = CONFIG.noise.streamNoiseEvery; ctx.onNoise('pirateShot', nr, at); Sfx.from(p, 30).shot('torch'); }
    } else {
      ctx.onNoise(wd.noise || 'pirateShot', nr, at); // R1283: the gun's own noise kind, so Pirates know a gunshot (the Torch stream stays 'pirateShot')
      // 2026-11-24 (Laurent): a muzzle attachment on its gun (the Rogue's rolled set) sounds as it does on yours: a Silencer all but silent
      // (shotVol), a Suppressor or Silencer with the Whisper's sound (mods.sound)
      var am = p.amods, sf = Sfx.from(p, nr || 30); if (am && am.shotVol < 1) sf.quiet(am.shotVol);
      sf.shot(am && am.sound || id); // the gun's own shot, from where the Pirate stands
    }
    return true;
  }
  // 2026-11-29 (Laurent, R1985): the warning shot, smart.warnDelay s after its line (p.warnShotT, set by openWith). It turns its gun on
  // you and fires over and beside your head (smart.warnMiss); normal fire is held (p.yellHoldT) until it is out, or warnGiveUp s
  // later when it can't (turning, reloading): then it simply fights.
  function warnStep(p, dt, ctx, tgt) {
    var SM = P().smart, pl = ctx.player;
    p.warnShotT -= dt;
    if (p.mode !== 'alerted' || tgt !== pl || p.hp <= 0) { p.warnShotT = null; p.warnAim = null; if (p.yellHoldT > 50) p.yellHoldT = 0; return; }
    if (p.warnShotT > 0) return;
    var dx = pl.x - p.x, dz = pl.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1, W = SM.warnMiss;
    p.yaw = faceTo(p, pl.x, pl.z, dt, 10);
    if (Math.abs(angleDiff(Math.atan2(dx, dz), p.yaw)) < 0.3 && !(p.w.cooldown > 0) && !(p.w.reloading > 0)) {
      if (!p.warnAim) p.warnAim = { s: (Math.random() < 0.5 ? 1 : -1) * (W.side[0] + Math.random() * (W.side[1] - W.side[0])), up: W.up[0] + Math.random() * (W.up[1] - W.up[0]) };
      var A = p.warnAim, pt = { x: pl.x - dz / d * A.s, y: Player.eyeHeight(pl) + A.up, z: pl.z + dx / d * A.s };
      if (fireAt(p, pt, dt, ctx, { warn: true })) { p.warnShotT = null; p.warnAim = null; p.yellHoldT = 0; stats.warnShots = (stats.warnShots || 0) + 1; return; }
    }
    if (p.warnShotT < -SM.warnGiveUp) { p.warnShotT = null; p.warnAim = null; p.yellHoldT = 0; }
  }

  function applyHit(p, h, wd, ctx, kind, mul) { // mul (2026-11-29, P2): x the damage (suppressing shots)
    var t = h.target, part = h.part, C = P(), P2 = CONFIG.penetration;
    if (p.cb && ctx.circle && (t.player || t.pirate) && !ctx.circle.canHurt(p, t.player ? ctx.player : t.pirate)) return; // R2102, R2104: stopped, nothing done
    var dmg = CombatRules.gunDamage(wd, part, h.dist) * C.shooting.damageMul * (mul != null ? mul : 1);
    if (t.player) {
      var lvl = ctx.playerArmour ? ctx.playerArmour() : CONFIG.player.armourLevel; // R412: the worn armour's level
      lvl = CombatRules.armourLevel({ body: lvl, head: lvl }, part, false, 0, CONFIG.armour.headshotsIgnore); // 2026-11-16: a head hit ignores it
      if (part === 'head' && ctx.playerHead) lvl = ctx.playerHead(p); // 2026-11-21 (R1105): your helmet or mask, on the part this shot lands
      var tier = CombatRules.armourTier(CombatRules.penetration(wd, P2), lvl), raw = dmg; // 2026-11-29: the plate loses tier.plate of the raw damage, health takes tier.hit
      dmg = raw * tier.hit;
      ctx.hurtPlayer(dmg, p, part, undefined, lvl > 0 && part !== 'head' ? raw * tier.plate : undefined);
      stats.shotHits = (stats.shotHits || 0) + 1; stats.dmgToYou = (stats.dmgToYou || 0) + dmg; // 2026-11-18: the run report
    } else if (t.pod) {
      if (wd.podDamageMult && kind === 'gun') dmg *= wd.podDamageMult;
      if (wd.family === 'fuel') Astropods.ignite(t.pod);
      dmg = CombatRules.armoured(dmg, CombatRules.penetration(wd, P2), Astropods.armour(t.pod, part), P2.belowFactor);
      if (Astropods.damage(t.pod, dmg, p)) Sfx.from(t.pod).podDie(1);
    } else if (t.stalker) { Stalkers.hit(t.stalker, dmg, part, kind, wd, p); stats.stalkerHits = (stats.stalkerHits || 0) + 1; } // 2026-11-30: Pirates fight Stalkers (R2056)
    else if (t.pirate) hit(t.pirate, dmg, part, kind, wd, p);
  }

  // ---------------------------------------------------------------- damage and death
  // The player's weapons (and other Pirates) call this. Returns true when it killed. byActor: who shot it (it turns on them, R251)
  // 2026-11-21 (R1106): the Armour Level of a Pirate's helmet on the part of the head a hit from `at` lands on (no source: skull).
  // Pirates face +z at yaw 0 (yaw = atan2(dx, dz)).
  function helmetLevel(p, at) {
    var H = CONFIG.helmets, cv = HelmetRules.cover(H, p.helmetId, p.maskId || null);
    var z = HelmetRules.zone(Math.sin(p.yaw || 0), Math.cos(p.yaw || 0), p.x, p.z, at && at.x, at && at.z, H.faceArc);
    return HelmetRules.headLevel(cv, z);
  }
  // C5 (2026-11-30): the kill feed's 'how' for a hit on a Circle bot: a grenade's type, fire, a throw, else the shooter's weapon
  // (a bot's own; null for you: game.js fills in the weapon in your hands)
  function circleHow(kind, src, by) {
    if (src && src.grenade) return src.family === 'fuel' && kind !== 'blast' ? 'fire' : 'grenade:' + src.grenade;
    if (kind === 'burn' || kind === 'burnWall') return 'fire';
    if (kind === 'thrown') return 'thrown';
    return by && by.weaponId ? by.weaponId : null;
  }
  function hit(p, dmg, part, kind, src, byActor, from) {
    if (p.hp <= 0) return false;
    if (p.cb && env.ctx && env.ctx.circle && env.ctx.circle.shielded(p)) return false; // R2104: the spawn shield, from anything
    if (p.cb && byActor && byActor !== p && env.ctx && env.ctx.circle) { // 2026-11-30 The Circle: friendly fire off spares a teammate; who hurt it last gets the kill
      if (!env.ctx.circle.canHurt(byActor, p)) return false;
      p.cbBy = { a: byActor, t: env.t, how: circleHow(kind, src, byActor) }; // C5: what did it, for the kill feed
    }
    if (p.cb && byActor === p) p.cbSelf = { t: env.t, how: circleHow(kind, src, p) }; // C5: its own grenade, for a self kill's feed line
    // 2026-11-18 (Laurent): where its last hit came from (a blast's centre, the shooter, the biting pod): it falls away from it
    var hf = (src && src.at) || byActor || from;
    if (hf && hf !== p && typeof hf.x === 'number' && dist2(p.x, p.z, hf.x, hf.z) > 0.05) p.hitFrom = { x: hf.x, z: hf.z };
    var P2 = CONFIG.penetration, C = P();
    var head = part === 'head' && CONFIG.armour.headshotsIgnore, lvl = p.armourHp > 0 && !head ? p.armourLvl : C.armourLevel; // 2026-11-17: worn armour (Mercenary)
    var helm = part === 'head' && p.helmetId ? helmetLevel(p, hf) : 0; // 2026-11-21 (R1105, R1106): its helmet, face or skull
    if (helm > 0) lvl = Math.max(head ? 0 : lvl, helm);
    var raw = dmg, tier = CombatRules.ignoresArmour(src) ? { hit: 1, plate: 1 } : CombatRules.armourTier(CombatRules.penetration(src, P2), lvl);
    dmg = raw * tier.hit; // 2026-11-29 (Laurent): armour tiers: health takes tier.hit of the damage and the plate loses tier.plate of it, both (no soak)
    var soak = 0, hpBefore = p.hp;
    if (p.armourHp > 0 && !head && !CombatRules.ignoresArmour(src)) { soak = Math.min(p.armourHp, raw * tier.plate); p.armourHp -= soak; }
    p.hp -= dmg; p.hurtT = 0.3; p.slowT = C.hurtSlow.time;
    if (dmg > 0) { if (p.bleed && CONFIG.bleed.fireCures && BleedRules.fire(src)) BleedRules.cure(p.bleed); else bleedRoll(p, kind, src, byActor); } // 2026-11-28 Bleeds: only a hit that took health (R1925); 2026-12-02 (Laurent): fire clears them
    var byYou = !!(byActor && env.ctx && byActor === env.ctx.player);
    // 2026-11-18 (Rogue playtest): what the plate took, for the armour clank (game.js) and the run report
    p.lastHit = { soak: soak, through: Math.max(0, Math.min(dmg, hpBefore)), broke: soak > 0 && p.armourHp <= 0, helmet: helm > 0 }; // helmet (2026-11-21): the round met its helmet: the clank
    if (byYou) { var Y = stats.you = stats.you || { hits: 0, head: 0, dmg: 0, soaked: 0, broke: 0 };
      Y.hits++; if (part === 'head') Y.head++; Y.dmg += p.lastHit.through; Y.soaked += soak; if (p.lastHit.broke) Y.broke++; }
    if (byYou && isMerc(p)) mercHurt(p);
    if (byActor && !(byActor.kind === 'pirate' && byActor === p) && !(byYou && moodOf(p) === 'help' && p.erratic !== 'rampage')) p.hitBy = { key: keyOf(byActor), x: byActor.x, z: byActor.z }; // R563: a trusting Mercenary never turns on you
    if (byActor && env.ctx && byActor === env.ctx.player && p.truceT > 0) { p.truceT = 0; stats.trucesBroken = (stats.trucesBroken || 0) + 1; } // R429: hurting it ends the truce
    if (p.hp <= 0) { if (byYou && press) press.kills++; die(p); return true; } // P11: a kill of yours
    return false;
  }

  // ---- 2026-11-28 (Laurent): Bleeds on Pirates (CONFIG.bleed, rules/bleed.js). A hit that took health rolls its chance: the weapon's or
  // ammo kind's bleedChance when higher (the Shiv 1/4), else 10% (2026-12-02); plasma, shock, fire and the Mangler's blast never. Drains never roll (R1924: CONFIG.bleed.noRollKinds: flame
  // streams, fire, Astropods biting it, cables, falls, Leeches and hatchlings). Who gave the last stack gets the kill if it bleeds out.
  function bleedRoll(p, kind, src, byActor) {
    var B = CONFIG.bleed; if (!p.bleed || !B || !B.on || (B.noRollKinds || []).indexOf(kind) >= 0) return;
    var source = kind === 'blast' ? (src && src.mangler ? 'manglerBlast' : 'blast') : kind === 'thrown' ? 'thrown' : byActor && byActor.kind === 'pirate' ? 'pirate' : null;
    var thrownSrc = kind === 'thrown' ? null : src; // a thrown item's src is a stand-in (family melee), not a weapon
    if (BleedRules.roll(p.bleed, B, BleedRules.chance(B, thrownSrc, source), Math.random, (byActor || src || kind), env.t || 0, byActor || null)) stats.bleedStacks = (stats.bleedStacks || 0) + 1;
  }
  // The ticks (1 HP a stack every 3 s): straight off health, no hurt pose or slow, no armour; the squirts (bleed-fx.js)
  function bleedStep(p, dt, ctx) {
    var b = p.bleed; if (!b) return;
    var loss = BleedRules.step(b, CONFIG.bleed, dt);
    if (typeof BleedFx !== 'undefined') BleedFx.pirate(p, dt, b.stacks);
    if (!(loss > 0) || p.hp <= 0) return;
    p.hp -= loss; stats.bledHp = (stats.bledHp || 0) + loss;
    if (p.hp <= 0) {
      var by = b.by, byYou = !!(by && ctx && by === ctx.player);
      if (by && typeof by.x === 'number') p.hitFrom = { x: by.x, z: by.z };
      if (p.cb && by && typeof by.x === 'number' && by !== p) p.cbBy = { a: by, t: env.t, how: 'bleed' }; // The Circle (R2087): bleeding out is the kill of whoever caused the bleed
      stats.bledOut = (stats.bledOut || 0) + 1;
      die(p);
      if (ctx && ctx.bleedKill) ctx.bleedKill(p, byYou ? by : null);
    }
  }

  // 2026-11-17 (R562): you hurt a Mercenary: it holds a grudge for the raid, and so does every Mercenary that sees it or you (not at 'help', R563)
  function mercHurt(p) {
    if (moodOf(p) === 'help') return;
    var pl = env.ctx.player; p.grudge = true;
    list.forEach(function (q) {
      if (q === p || !isMerc(q) || q.hp <= 0 || q.grudge) return;
      if (canSee(q, p.x, p.z, eyeY(p) - 0.2, true) || seePlayer(q, pl)) q.grudge = true;
    });
  }

  // 2026-11-24 (Laurent): the stack of base ammo a dead Pirate drops with its weapon (CONFIG.pirates.deathAmmo): the regular kind of the
  // gun's ammo, its own magazine x mags (capped at one stack), or `cells` cells for a Fuel or Plasma gun. null: no weapon, or a melee one.
  function deathAmmo(p) {
    var D = P().deathAmmo, L = CONFIG.loot; if (!D || !D.on || !p.weaponItem || !p.weaponId) return null;
    var wd = CombatRules.weaponDef(CONFIG.weapons, p.weaponId), fam = wd.family === 'ballistic' ? wd.ammo : wd.family;
    if (!fam || !L.ammoName || !L.ammoName[fam]) return null;
    var cell = L.cellSize && L.cellSize[fam];
    var n = cell ? cell * (D.cells || 1) : Math.min((wd.magSize || 1) * (wd.ammoPerRound || 1) * (D.mags || 1), (L.stackLimit && L.stackLimit[fam]) || 999);
    return n > 0 ? LootRules.ammoItem(L, fam, n) : null;
  }

  // 2026-11-27 (Laurent): a Pirate that lost health (and lives) groans (CONFIG.audio.hurtGroans.pirate): heard only by you, only within
  // range m, muffled under a helmet; never a noise for Astropods or Pirates. Any damage counts (watched on p.hp); one at a time.
  function groanStep(p, dt) {
    var G = CONFIG.audio.hurtGroans; if (p.groanT > 0) p.groanT -= dt;
    var hurt = p.groanHp != null && p.hp < p.groanHp - 0.001; p.groanHp = p.hp;
    if (!hurt || !G || !G.on || p.groanT > 0 || !(p.hp > 0)) return;
    var pl = env.ctx && env.ctx.player, R = G.pirate.range; if (!pl || Math.hypot(pl.x - p.x, pl.z - p.z) > R) return;
    var len = Sfx.from(p, R).hurtGroan(p.helmetId ? 'pirateHelmet' : 'pirate', p.voiceRate); if (len) p.groanT = len + G.pirate.gap;
  }

  function die(p) {
    p.hp = 0; p.mode = 'dead'; stats.deaths++;
    var DS = CONFIG.audio.deathScreams; if (DS && DS.on) Sfx.from(p, DS.pirate.range).deathScream('pirate', p.voiceRate); // 2026-11-27 (Laurent): a random death scream from the body
    if (p.climb) { // F3: killed on the shaft's ledges: it drops onto the ledge or floor under it (lower floor coordinates)
      var sc = p.climb.sh; if (p.climb.hi) { p.x -= sc.dx; p.y = (p.y || 0) + sc.H; }
      p.y = PropRules.groundAt(env.solids || [], p.x, p.z, 0.3, (p.y || 0) + 0.1, 0.05); p.climb = null;
      p.model.position.set(p.x, p.y, p.z);
    }
    if (p.smoke) { p.smoke = null; if (p.model.userData.cig) Smoking.pirateView(p.model, null, 0); } // the cigarette falls with it
    var i = list.indexOf(p); if (i >= 0) list.splice(i, 1);
    if (p.weaponItem) p.weaponItem.mag = p.w.mag; // the gun keeps the rounds left in it
    // 2026-11-18 (Laurent: "Pirates' death fall should happen in the opposite direction of their last received damage, not always
    // backwards"): hit from the front half it turns to face where the hit came from and falls on its back; from the back half it
    // turns away from it and falls on its front. The turn (90 degrees at most) plays during the fall (corpses loop below).
    var fallYaw = p.yaw, front = false;
    if (p.hitFrom) {
      var rel = angleDiff(Math.atan2(p.hitFrom.x - p.x, p.hitFrom.z - p.z), p.yaw);
      if (Math.abs(rel) <= Math.PI / 2) fallYaw = p.yaw + rel; else { front = true; fallYaw = p.yaw + angleDiff(rel + Math.PI, 0); }
    }
    var fdx = Math.sin(fallYaw) * (front ? 1 : -1), fdz = Math.cos(fallYaw) * (front ? 1 : -1); // the way the body falls
    // A model falls with its hips where it stood: the loot point sits under its chest
    var fallsBack = !!(p.model.userData.anim && modelOn()), back = P().corpseLootBack;
    var lx = p.x + fdx * back, lz = p.z + fdz * back;
    if (!fallsBack || !spaceAt(lx, lz)) { lx = p.x; lz = p.z; }
    // 2026-11-16 (Laurent, R369): a Pirate holding a flashlight drops a Scav Light, with a random charge (CONFIG.flashlights.pirateDrop)
    // 2026-11-17 (Laurent): 10% a dead Pirate (not a Mercenary) drops a Stash Key, if its loot grid has room (CONFIG.pirates.stashKeyDrop)
    var KD = P().stashKeyDrop;
    if (KD && KD.not.indexOf(p.type) < 0 && !hasStashKey(p) && Math.random() < KD.chance) { var sk = LootRules.stashKeyItem(CONFIG.loot); if (InvRules.findSpot(p.inv, sk)) InvRules.autoAdd(p.inv, sk, CONFIG.loot.stackLimit); }
    var bodyItems = (p.gear ? p.gear.items : []).concat(p.inv.items), // 2026-11-17: gear and loot; the body panel lists them all, whatever the count
        FD = CONFIG.flashlights && CONFIG.flashlights.pirateDrop;
    if (p.flashlight && FD) { var li = LootRules.pickItem(CONFIG.loot, 'light:' + FD.item); if (li) { li.charge = FD.charge[0] + Math.random() * (FD.charge[1] - FD.charge[0]); bodyItems.push(li); } }
    if (p.armourId && (P().types[p.type] || {}).dropArmour !== false) { var ai = LootRules.pickItem(CONFIG.loot, 'armour:' + p.armourId); if (ai) { ai.armour = p.armourMax > 0 ? p.armourHp / p.armourMax : 1; bodyItems.push(ai); } } // 2026-11-17: the Mercenary's Security Plate, as worn down as it was; never a type with dropArmour false (the Raider, Laurent 2026-11-24)
    if (p.helmetId) { var hi = LootRules.pickItem(CONFIG.loot, 'helmet:' + p.helmetId); if (hi) bodyItems.push(hi); } // 2026-11-21 (R1110): its helmet
    var da = deathAmmo(p); if (da) bodyItems.push(da); // 2026-11-24 (Laurent): a stack of the gun's base ammo with every dropped weapon
    var box = Loot.addCorpse({ x: lx, z: lz, base: p.y || 0 }, bodyItems); // 2026-11-28 (Laurent): a body on a prop or container is looted where it lies (its height)
    box.body = p.model; // 2026-11-19: the body glows while its F prompt is up (AimGlow)
    // Lying on the floor (the grey box tips over; a model plays its dead pose)
    // 2026-11-13 playtest fix: a model falls over through its dead animation, played every frame from poseAll (corpses), not
    // posed once here (a single step with dt 0 never left the standing pose)
    var falls = !!(p.model.userData.anim && modelOn());
    if (falls) p.model.position.y = p.y || 0; // 2026-11-28: it falls where it stood (on a prop or container too)
    if (!falls) { p.model.rotation.y = fallYaw; p.model.rotation.x = front ? Math.PI / 2 : -Math.PI / 2; p.model.position.y = (p.y || 0) + 0.2; }
    if (p.model.userData.flame) p.model.userData.flame.visible = false;
    if (p.tgtLine) { scene.remove(p.tgtLine); p.tgtLine = null; }
    if (p.label) { scene.remove(p.label); p.label = null; } if (p.cone) { scene.remove(p.cone); p.cone = null; } if (p.pathLine) { scene.remove(p.pathLine); p.pathLine = null; } if (p.marker) { scene.remove(p.marker); p.marker = null; }
    corpses.push({ p: p, model: p.model, box: box, fallT: falls ? 0 : -1, yaw0: p.yaw, turn: angleDiff(fallYaw, p.yaw), front: front, ttl: p.cb ? CONFIG.circle.bot.corpseTime : null }); // ttl: a Circle bot's body is taken away
    if (p.cb && env.ctx && env.ctx.circle) { var CBy = p.cbBy && env.t - p.cbBy.t <= CONFIG.circle.bot.creditTime ? p.cbBy.a : null; var CT = CONFIG.circle.bot.creditTime; env.ctx.circle.death(p, CBy, CBy ? p.cbBy.how : p.cbSelf && env.t - p.cbSelf.t <= CT ? p.cbSelf.how : null); } // 2026-11-30 The Circle: the match counts it
    if (!falls) Sfx.from(p, 25).thunk(); // TODO: a Pirate death sound (a model thuds when it lands, deathThud)
  }

  // ---------------------------------------------------------------- per-frame update
  function weaponStep(p, dt) {
    var w = p.w, wd = p.wd, fam = wd.ammo, before; // R386: the ammo type (Shells for the Bulkhead and Mulcher)
    if (wd.family === 'melee') { if (w.cooldown > 0) w.cooldown -= dt; return; } // 2026-11-30 The Circle C3: a bot's melee sidearm has no magazine
    w.reserve = ammoAll(p, fam); before = w.reserve;
    CombatRules.step(w, wd, dt);
    if (w.reserve < before) takeAmmoAll(p, fam, before - w.reserve);
    if (w.mag <= 0 && w.reloading <= 0 && w.cooldown <= 0) CombatRules.startReload(w, wd); // reload when empty
    if (p.fireRange === 0 && (w.mag > 0 || ammoAll(p, fam) > 0)) p.fireRange = Math.min(P().shooting.fireRange[p.weaponId] || 10, wd.range); // picked up ammo
  }

  function separate(p, ctx) {
    var r = p.radius, i, o;
    for (i = 0; i < list.length; i++) {
      o = list[i]; if (o === p) continue;
      var dx = p.x - o.x, dz = p.z - o.z, d = Math.sqrt(dx * dx + dz * dz), min = r + o.radius;
      if (d < min && d > 1e-4) { var k = (min - d) / d * 0.5; p.x += dx * k; p.z += dz * k; }
    }
    var pl = ctx.player, pdx = p.x - pl.x, pdz = p.z - pl.z, pd = Math.sqrt(pdx * pdx + pdz * pdz), pmin = r + CONFIG.player.radius;
    if (pd < pmin && pd > 1e-4 && !(ctx.circle && ctx.circle.watch)) { p.x += pdx / pd * (pmin - pd); p.z += pdz / pd * (pmin - pd); } // BigScreen (2026-11-30): the watching camera has no body
    (ctx.blockers || []).forEach(function (c) {
      var dx = p.x - c.x, dz = p.z - c.z, d = Math.sqrt(dx * dx + dz * dz), min = r + c.r;
      if (d < min && d > 1e-4) { p.x += dx / d * (min - d); p.z += dz / d * (min - d); }
    });
  }

  function hazardHurt(p, dt, ctx) {
    var C = P(), dmg = 0;
    var bites = Astropods.bitersOf(p);
    if (bites.length) dmg += PodSize.contactDamage(bites, CONFIG.astropods.contactDamagePerSec, CONFIG.astropods.penetration, p.armourHp > 0 ? p.armourLvl : C.armourLevel, CONFIG.penetration.belowFactor, dt);
    var mb = Astropods.manglerBitersOf ? Astropods.manglerBitersOf(p) : 0, MB = CONFIG.astropods.mangler.rules.bite; // M3: Manglers' flat bite, as a drain
    if (mb) { dmg += mb * CombatRules.armoured(MB.damage, MB.penetration, p.armourHp > 0 ? p.armourLvl : C.armourLevel, CONFIG.penetration.belowFactor) / MB.period * dt; bites = bites.concat([1]); }
    var best = 0, bestBy = null;
    var CIf = p.cb && env.ctx && env.ctx.circle; // C4 (2026-11-30): friendly fire off, a teammate's fire does not burn a bot (R2083)
    (ctx.fires || []).forEach(function (f) { if (CIf && f.by && f.by !== p && !CIf.canHurt(f.by === 'player' ? ctx.player : f.by, p)) return; if (f.surf !== 'wall' && f.dps > best && dist2(p.x, p.z, f.x, f.z) < f.r + CONFIG.fire.playerMargin && Math.abs((p.y || 0) - (f.y || 0)) < 1) { best = f.dps; bestBy = f.by; } }); // 2026-11-29: on the patch's floor, not a walkway over or under it
    // 2026-11-30 The Circle (R2087): a bot burning in a fire someone else lit: that one gets the kill if it dies of it (its own fire: a self kill)
    if (p.cb && best > 0 && bestBy && env.ctx && env.ctx.circle) { var fb = bestBy === 'player' ? ctx.player : bestBy; if (fb && fb !== p && env.ctx.circle.canHurt(fb, p)) p.cbBy = { a: fb, t: env.t, how: 'fire' }; else if (fb === p) p.cbSelf = { t: env.t, how: 'fire' }; }
    if (best > 0 && p.bleed && CONFIG.bleed.fireCures && p.bleed.stacks) BleedRules.cure(p.bleed); // 2026-12-02 (Laurent): standing in fire clears its Bleeds
    dmg += best * CONFIG.fire.playerShare * dt; // R353: fire patches burn Pirates as they burn the player (no Armour loss: Pirates are never ignited)
    if ((ctx.powerAt ? ctx.powerAt(p.x) : ctx.powerOn) && LEVEL.hazards && LEVEL.hazards.length && HazardRules.liveAt(LEVEL.hazards, CONFIG.hazards, p.x, p.z, p.radius, p.y || 0)) dmg += CONFIG.hazards.cable.dps * dt;
    if (dmg > 0) hit(p, dmg, 'body', 'burn', { family: 'melee' }, null, bites.length ? Astropods.all().filter(function (q) { return q.touching && q.hp > 0 && q.victim === p; })[0] : null);
  }

  // ---------------------------------------------------------------- voicelines (2026-11-20, Laurent; CONFIG.pirates.voice, rules/pirate-voice.js)
  // It spots you: a hostile Pirate when its meter is full on you while it sees you; the Rogue (it keeps you out of its meter) when it
  // sees you in enough light to notice you; a friendly one (a calm Mercenary) when its own quiet meter fills the same way. Quiet while
  // fleeing or cowering (erratic) or in the smoking truce [CLAUDE]. Each Pirate keeps its own pitch (pitchVar).
  function voiceStep(p, dt, ctx, pc) {
    var VC = P().voice; if (!VC || !VC.on || p.mode === 'dead') return;
    var T = P().types[p.type], D = P().detect, pl = ctx.player;
    p.voice = p.voice || {};
    // R946: the smoking truce starts: its friendly "Sup", then quiet until 20 s without seeing you, as after any line
    if (p.truceSup) {
      var ts = VC.truceSup && p.erratic !== 'flee' && p.erratic !== 'cower' ? PirateVoice.lineFor(VC, p.type, p.leader, true) : null, okT = ts ? PirateVoice.free(voiceG, env.t, VC, null) : 'ok';
      if (okT === 'gap') return; // another Pirate just spoke: next frame
      p.truceSup = false;
      if (ts) { say(p, ts, true); p.voice.armed = false; p.voice.away = 0; }
      return;
    }
    // R944: this Raider was picked to answer its group's call
    var ans = p.squad && voiceG.answers && voiceG.answers[p.squad];
    if (ans && ans.who === p.id && env.t >= ans.at) {
      if (env.t > ans.at + 2 || p.erratic === 'flee' || p.erratic === 'cower' || p.truceT > 0) { delete voiceG.answers[p.squad]; }
      else if (PirateVoice.free(voiceG, env.t, VC, null) === 'ok') {
        delete voiceG.answers[p.squad];
        var al = PirateVoice.lineFor(VC, p.type, p.leader, false);
        if (al) { say(p, al, true); p.voice.armed = false; p.voice.away = 0; }
        return;
      }
    }
    var quiet = p.erratic === 'flee' || p.erratic === 'cower' || p.truceT > 0;
    // 2026-11-28 (Laurent): the low-ready window opened: its line now, even within the rearm; the 1 s counts from the line
    if (p.lrWarn) {
      var wl = quiet ? null : PirateVoice.lineFor(VC, p.type, p.leader, false), wok = wl ? PirateVoice.free(voiceG, env.t, VC, p.squad) : 'skip';
      if (wok === 'gap') { if (p.lrSt) p.lrSt.t = 0; return; } // another Pirate just spoke: the line (and the window) next frame
      p.lrWarn = false;
      if (wok === 'ok') { say(p, wl); p.voice.armed = false; p.voice.away = 0; return; }
    }
    var friendly = isMerc(p) && mercCalm(p) && p.erratic !== 'rampage', spots = false;
    if (!quiet && friendly) {
      var pd = dist2(p.x, p.z, pl.x, pl.z), f = pd <= D.sightRange && seePlayer(p, pl) ? PirateSense.sightFill(D, pd, lightAt(pl.x, pl.z), T.fillMul, pl.crouchAmt > 0.5) : 0;
      p.voiceMeter = PirateSense.step(p.voiceMeter || 0, f, dt, f > 0, D);
      spots = f > 0 && p.voiceMeter >= 1;
    } else if (!quiet && pc && pc.seen) {
      spots = T.rogue && !T.guard ? PirateSense.sightFill(D, pc.dist, pc.light, T.fillMul, pc.crouched) > 0 : (p.meter >= 1 && p.target === 'player');
    }
    // 2026-11-29 (Laurent, R1985): a smart type spots you when it turns on you (a fight on you, a Rogue's strike, a sprung ambush), and
    // rolls how it opens the fight (CONFIG.pirates.smart.spot): shout | warn | open. The Ex-Marine's low-ready standoff comes first (R1986).
    var smartSpot = !friendly && smartType(p) && !p.lrElig;
    if (smartSpot) spots = !quiet && !!(pc && pc.seen) && p.mode === 'alerted' && p.meter >= 1 && p.target === 'player';
    if (!PirateVoice.step(p.voice, dt, spots, VC)) return;
    var roll = null;
    if (smartSpot) {
      roll = p.spotRoll || (p.spotRoll = p.ambSprung ? 'open' : spotRoll(Math.random));
      if (roll === 'warn' && (p.melee || !p.wd || p.wd.fireMode === 'stream')) roll = 'shout'; // a Torch has no warning shot
      if (roll === 'open') { openWith(p, 'open'); return; }
    }
    var line = PirateVoice.lineFor(VC, p.type, p.leader, friendly); if (!line) { if (roll) openWith(p, roll); return; }
    var ok = PirateVoice.free(voiceG, env.t, VC, p.squad);
    if (ok === 'gap') { p.voice.armed = true; return; } // another Pirate just spoke: try again next frame
    if (ok !== 'ok') { if (roll) openWith(p, roll); return; } // its Raider group just called it out: this one stays quiet (or answers)
    say(p, line);
    if (roll) openWith(p, roll);
    if (p.squad && !friendly && VC.answer) { // R944: one squadmate answers
      var mates = list.filter(function (q) { return q.squad === p.squad; }).map(function (q) {
        return { id: q.id, leader: q.leader, ok: q.mode !== 'dead' && q.hp > 0 && q.erratic !== 'flee' && q.erratic !== 'cower' && !(q.truceT > 0) };
      });
      var who = PirateVoice.answerer({ id: p.id, leader: p.leader }, mates);
      if (who) { voiceG.answers = voiceG.answers || {}; voiceG.answers[p.squad] = { who: who.id, at: env.t + VC.answerDelay[0] + Math.random() * (VC.answerDelay[1] - VC.answerDelay[0]) }; }
    }
  }
  // 2026-11-23 (Laurent): a calm Pirate in another room than yours, within range (R1356: by distance, not only next door) drops things, knocks into props, reloads
  // and mutters now and then (CONFIG.pirates.nearby; rules/pirate-nearby.js). Only you hear these: no AI noise.
  var nearG = {};
  function sameFloor(a, b) { var by = LEVEL._nearById || (LEVEL._nearById = LevelGraph.byId(LEVEL)), A = by[a], B = by[b]; return !!A && !!B && (A.floor || 0) === (B.floor || 0); }
  function nearbyStep(p, ctx) {
    var N = P().nearby, pl = ctx.player; if (!N || !N.on || !pl || typeof PirateNearby === 'undefined') return;
    var mode = p.mode === 'loot' || p.act === 'loot' ? 'loot' : p.mode;
    var ok = N.modes.indexOf(mode) >= 0 && !p.erratic && !(p.truceT > 0) && !p.climb && dist2(p.x, p.z, pl.x, pl.z) <= N.range
      && PirateNearby.otherRoom(LEVEL, ctx.playerSpace, p.space) && sameFloor(ctx.playerSpace, p.space);
    p.nearSt = p.nearSt || {};
    if (!PirateNearby.step(p.nearSt, nearG, env.t, ok, N, Math.random)) return;
    var files = ((N.mutter && N.mutter.files) || []).filter(function (f) { return typeof GUN_SAMPLE_DATA !== 'undefined' && GUN_SAMPLE_DATA[f]; });
    var kind = PirateNearby.pick(N, mode, Math.random, function (k) { return k !== 'mutter' || (files.length && N.quietTypes.indexOf(p.type) < 0); });
    var at = { x: p.x, z: p.z, spaces: [p.space] }, NS = stats.nearby = stats.nearby || {}; NS[kind] = (NS[kind] || 0) + 1; stats.lastNearby = p.type + ': ' + kind;
    if (kind === 'drop') Sfx.from(at, N.range).clatter(1);
    else if (kind === 'bump') Sfx.from(at, N.range).bump(1);
    else if (kind === 'reload') Sfx.from(at, N.range).reloadAway((p.wd && p.wd.family) || 'ballistic', N.reloadGap);
    else if (kind === 'mutter') {
      if (p.voiceRate == null) p.voiceRate = 1 + (Math.random() * 2 - 1) * ((P().voice || {}).pitchVar || 0);
      var mf = files[Math.floor(Math.random() * files.length)], mc = PirateNearby.clip((N.mutter.clips || {})[mf], N.mutter.maxLen || 99, Math.random);
      Sfx.from(at, N.range).pirateVoice(mf, N.mutter.style, p.voiceRate, mc); // R1355: one phrase of the placeholder recording
    }
  }
  // ---------------------------------------------------------------- walkie-talkies (2026-11-24, Laurent; CONFIG.pirates.radio, rules/pirate-radio.js)
  // radioQ: sounds and messages waiting for their moment (game time), so the walkies go off at about the same time, not at once
  var radioG = {}, radioQ = [];
  function radioLater(at, fn) { radioQ.push({ at: at, fn: fn }); }
  function radioRun() {
    if (!radioQ.length) return;
    var due = radioQ.filter(function (e) { return env.t >= e.at; }); if (!due.length) return;
    radioQ = radioQ.filter(function (e) { return env.t < e.at; });
    due.forEach(function (e) { e.fn(); });
  }
  function radioSound(p, kind) {
    if (p.mode === 'dead' || p.hp <= 0) return;
    var R = P().radio, RS = stats.radio = stats.radio || {}; RS[kind] = (RS[kind] || 0) + 1;
    Sfx.from({ x: p.x, z: p.z, spaces: [p.space] }, R.range, R.place).radio(kind, R.callout); // R.place (2026-11-28): its own fade and door muffle
  }
  // Every Rogue on the map: the same blip at about the same time
  function radioBlips() {
    var R = P().radio; if (!R || typeof PirateRadio === 'undefined') return;
    var rogues = list.filter(function (p) { return p.mode !== 'dead' && p.hp > 0 && PirateBrain.isRogue(P(), p.type); });
    if (!PirateRadio.blipStep(radioG, env.t, rogues.length, R, Math.random)) return;
    var ds = PirateRadio.delays(rogues.length, R.blips.spread, Math.random);
    rogues.forEach(function (p, i) { radioLater(env.t + ds[i], function () { radioSound(p, 'blip'); }); });
  }
  // A Pirate that spots you on a callout map keys its walkie; the others' walkies play the chatter and they hear where you were
  function radioStep(p, dt, ctx, pc, force) { // force: debug (radioTest), as if it spotted you
    var R = P().radio; if (!R || typeof PirateRadio === 'undefined' || typeof MapPick === 'undefined' || !PirateRadio.onMap(R, MapPick.current())) return;
    var C = P(), T = C.types[p.type], K = R.callout;
    if (!PirateRadio.onChannel(C, p.type)) return;
    var quiet = p.erratic === 'flee' || p.erratic === 'cower' || p.truceT > 0;
    var spots = force || !quiet && !!(pc && pc.seen) && (T.rogue && !T.guard ? PirateSense.sightFill(C.detect, pc.dist, pc.light, T.fillMul, pc.crouched) > 0 : (p.meter >= 1 && p.target === 'player'));
    p.radioSt = p.radioSt || {};
    if (!PirateRadio.spotStep(p.radioSt, dt, spots, R) || !PirateRadio.free(radioG, env.t, R)) return;
    PirateRadio.mark(radioG, env.t);
    var pl = ctx.player, at = { x: pl.x, z: pl.z, space: ctx.playerSpace }, t0 = env.t + K.keyDelay;
    stats.lastRadio = p.type + ' called you in';
    radioSound(p, 'key');
    var others = list.filter(function (q) { return q !== p && q.mode !== 'dead' && q.hp > 0 && PirateRadio.onChannel(C, q.type); });
    var ds = PirateRadio.delays(others.length, K.spread, Math.random);
    others.forEach(function (q, i) {
      radioLater(t0 + ds[i], function () {
        if (q.mode === 'dead' || q.hp <= 0) return;
        if (PirateRadio.hearsSound(R, C, q.type)) radioSound(q, 'call');
        if (q.truceT > 0 || q.erratic === 'flee' || q.erratic === 'cower') return; // not listening
        q.heard.push({ x: at.x, z: at.z, d: 0, r: 1, fill: K.fill, kind: 'radio', hostile: true, own: false, door: false, gun: false, key: 'player' });
      });
    });
  }
  // 2026-11-29 (R1985): how a smart type opens a fight on you: shout (its line, then it holds fire voice.yellHold s), warn (its line,
  // then a warning shot smart.warnDelay s later: p.warnShotT, weaponStep... fireStep), open (no line, it fires as soon as it can)
  function spotRoll(rand) {
    var S = P().smart.spot, r = rand() * ((S.shout || 0) + (S.warn || 0) + (S.open || 0));
    return r < S.shout ? 'shout' : r < S.shout + S.warn ? 'warn' : 'open';
  }
  function openWith(p, roll) {
    var SM = P().smart, VC = P().voice, ST = stats.smartOpen = stats.smartOpen || { shout: 0, warn: 0, open: 0, ambush: 0 };
    ST[roll] = (ST[roll] || 0) + 1; if (p.ambSprung) ST.ambush++;
    p.spotRoll = null; p.ambSprung = false; p.lastRoll = roll;
    if (roll === 'shout') p.yellHoldT = Math.max(p.yellHoldT || 0, VC.yellHold || 0);
    else if (roll === 'warn') { p.warnShotT = SM.warnDelay; p.yellHoldT = 99; } // held until the warning shot is out (warnStep)
    else p.yellHoldT = 0;
  }
  function say(p, line, noSquad) { // noSquad: an answer or a truce "Sup" (does not restart its group's squadGap)
    var VC = P().voice, S = VC.styles[line.style]; if (!S) return;
    if (p.voiceRate == null) p.voiceRate = 1 + (Math.random() * 2 - 1) * (VC.pitchVar || 0);
    PirateVoice.mark(voiceG, env.t, noSquad ? null : p.squad);
    var VS = stats.voiceLines = stats.voiceLines || {}; VS[line.key] = (VS[line.key] || 0) + 1; stats.lastVoice = p.type + ': ' + line.text;
    // 2026-11-20 (A2, V2): the spot reaction and the goggle flare; R948: only the Raider leader's "Over there!" points
    if (p.model && env.ctx) {
      var pl = env.ctx.player; p.spotT = 0; p.flareT = 0; p.spotAt = { x: pl.x, y: Player.eyeHeight(pl) - P().look.chest, z: pl.z };
      p.spotKind = line.key === 'overThere' && p.leader ? 'point' : /^sup/.test(line.key) ? 'nod' : line.style === 'whisper' ? 'whisper' : 'gun';
    }
    Sfx.from(p, S.range).pirateVoice(line.file, S, p.voiceRate);
    if (p.lrSpared && /^sup/.test(line.key)) p.lrAckT = Math.max(p.lrAckT || 0, ((CONFIG.trust.lowReady || {}).ack || {}).hold || 0); // 2026-11-28: its "Sup" to you in low ready, gun down
    if (line.style === 'yell' && !/^sup/.test(line.key) && VC.yellHold > 0) p.yellHoldT = Math.max(p.yellHoldT || 0, VC.yellHold); // 2026-11-21 (Laurent): a beat before it shoots
    // R947: a yell is a noise of this Pirate's: Astropods come for it, hostile Pirates hear it (a test copy has no id: no noise)
    if (S.noise > 0 && p.id != null && env.ctx && env.ctx.onNoise) env.ctx.onNoise('pirateYell', S.noise, { x: p.x, z: p.z, spaces: [p.space], pirate: p });
  }

  function updatePirate(p, dt, ctx) {
    var C = P(), T = C.types[p.type];
    p.act = ''; p.actProgress = 0;
    if (p.swingT > 0) p.swingT -= dt; // 2026-11-17: the melee swing pose (contact hit, door blows)
    groanStep(p, dt); // 2026-11-27 (Laurent): hurt, a groan only you hear within 6 m
    if (p.hurtT > 0) p.hurtT -= dt; if (p.slowT > 0) p.slowT -= dt; if (p.nailSlowT > 0) p.nailSlowT -= dt; if (p.fireAnimT > 0) p.fireAnimT -= dt; if (p.flashT > 0) p.flashT -= dt; if (p.yellHoldT > 0) p.yellHoldT -= dt;
    if (p.flameT > 0) { p.flameT -= dt; if (p.flameT <= 0 && p.model.userData.flame) p.model.userData.flame.visible = false; }
    var sp0 = p.space; p.space = (spaceAt(p.x, p.z) || { id: p.space }).id;
    if (T.rogue && !T.guard && !p.cb) rogueWatch(p, dt); // 2026-11-20 (R912): stash spots checked, goal rooms reached
    // 2026-11-20: its first frame puts it on the floor under it (a raised room's floor; it started at 0, inside the Office's raised floor on The RIG)
    if (!p.placed) { p.placed = true; if (!p.climb) p.y = PropRules.aiGround(ctx.solids, p.x, p.z, 0.25, 99); }
    if (sp0 && p.space !== sp0) { // 2026-11-17 (R558): the door it came in by (a real door, not a seam inside a shaped room)
      var ed = (LEVEL.doors || []).filter(function (d) { return env.door[d.id] && ((d.a === sp0 && d.b === p.space) || (d.b === sp0 && d.a === p.space)); })[0];
      if (ed) p.entryDoor = ed.id;
    }
    weaponStep(p, dt);
    hazardHurt(p, dt, ctx); if (p.mode === 'dead') return;
    bleedStep(p, dt, ctx); if (p.mode === 'dead') return; // 2026-11-28 Bleeds
    var low = coverLow(p);
    p.crouchAmt += (((T.crouched && !p.cb) || p.gait === 'crouch' || p.erratic === 'cower' || p.crouchHold || low ? 1 : 0) - p.crouchAmt) * Math.min(1, 8 * dt); // crouchHold: hiding (Rogue, Mercenary, 2026-11-17); low: behind cover (2026-11-19)
    var sideLook = p.sub === 'look' && p.coverLook === 'side'; // 2026-11-20 (R942): a side look is from the plain crouch, not the low one
    p.lowAmt = (p.lowAmt || 0) + ((low && !sideLook ? 1 : 0) - (p.lowAmt || 0)) * Math.min(1, 8 * dt);
    p.lookAmt = (p.lookAmt || 0) + ((lookingNow(p) ? 1 : 0) - (p.lookAmt || 0)) * Math.min(1, ((P().tactics.coverMoves || {}).lookSpeed || 12) * dt);
    if (p.cb) { if (p.stunT > 0) { p.stunT -= dt; p.moving = 0; p.wantFire = false; separate(p, ctx); Player.collide(p, nearIn(env.grid, ctx.solids, p.x - 1.5, p.z - 1.5, p.x + 1.5, p.z + 1.5, bufC)); return; } botThink(p, dt, ctx); } // 2026-11-30 The Circle C2: the deathmatch brain
    else {
    var V = buildView(p, ctx);
    smokeTruce(p, V, dt, ctx); // 2026-11-16 (R428 to R430)
    if (p.stunT > 0) { p.stunT -= dt; p.moving = 0; p.act = ''; p.wantFire = false; separate(p, ctx); Player.collide(p, nearIn(env.grid, ctx.solids, p.x - 1.5, p.z - 1.5, p.x + 1.5, p.z + 1.5, bufC)); return; } // 2026-11-17 Shock Rounds: frozen, no moving, turning or firing
    if (p.erratic === 'flee') p.avoidSpaces = threatSpaces(p, V);
    var pcV = null; for (var vi = 0; vi < V.cands.length; vi++) if (V.cands[vi].key === 'player') { pcV = V.cands[vi]; break; } // before the Rogue's brain hides it
    PirateBrain.step(p, dt, V, C, Math.random);
    pressAfterBrain(p, dt, ctx); // 2026-11-29 (P1, P3, P5, P6): sight timers, the pincer order taken, the grenade
    lowReadyStep(p, dt, ctx, pcV); // 2026-11-28 (Laurent): a trust-hostile Mercenary and your low ready
    voiceStep(p, dt, ctx, pcV); // 2026-11-20: its line when it spots you
    nearbyStep(p, ctx);         // 2026-11-23: busy noises when it is in the room next to yours
    radioStep(p, dt, ctx, pcV); // 2026-11-24: on Ring Station it radios the others when it spots you
    if (p.rBreak) { var RB = stats.rogueBreaks = stats.rogueBreaks || {}; RB[p.rBreak] = (RB[p.rBreak] || 0) + 1; p.rBreak = null; } // 2026-11-18: the run report counts Rogue break-offs by reason
    if (!p.erratic) lungeStep(p);         // 2026-11-17 (R557): a loose Epic or Prime item in sight: it sprints for it
    var locked = lockStep(p, dt, ctx);   // 2026-11-17 (R558, R559): locked in by the Fusebox
    if (p.mode === 'cower' && (p.arrived || !p.goal) && p.cowerFace) p.yaw = faceTo(p, p.cowerFace.x, p.cowerFace.z, dt, 4);
    // 2026-11-29 (smart): it faces into the doorway it looks through, or the way you come while it waits or lies in ambush
    if (p.ov && p.ov.kind === 'entry' && p.ov.ph === 'look' && p.ov.at) p.yaw = faceTo(p, p.ov.e.face.x, p.ov.e.face.z, dt, 8);
    else if (((p.ov && p.ov.kind === 'wait' && p.ov.at) || (p.mode === 'ambush' && (p.arrived || !p.goal))) && p.ambPos) p.yaw = faceTo(p, p.ambPos.x, p.ambPos.z, dt, 6);
    } // !p.cb
    p.light = lightAt(p.x, p.z);
    var tgt = null, tk = p.target ? actorByKey(p.target) : null;
    if (tk && (tk === ctx.player || tk.hp > 0)) tgt = tk;

    // ---- move along the goal (doors, routes, props, hazards)
    p.moving = 0; p.steerPt = null;
    if (p.climb) { climbStep(p, dt, ctx); if (p.mode === 'dead') return; if (p.climb) { p.lastX = p.x; p.lastZ = p.z; contactStep(p, dt, ctx); return; } } // F3: hands on the ledges, no moving or firing
    else if (locked === 'bash') { bashStep(p, dt, ctx); }
    else if (locked === 'fuse') { fuseStep(p, dt, ctx); }
    else if (p.mode === 'loot' && p.arrived && p.lootRef) { lootStep(p, dt, ctx); }
    // 2026-11-18 (Laurent: a Pirate walking into the wall behind a hangar's shuttle): a goal inside a wall (a noise or a pod on the
    // wall plane) is pulled into the room it touches, clear of the walls, so it can be reached
    if (p.goal && p.mode !== 'flee' && !spaceAt(p.goal.x, p.goal.z)) {
      var gs = goalRoom(p.goal.x, p.goal.z) || LevelGraph.byId(LEVEL)[p.space];
      if (gs) { var gq = SpaceShape.clamp(gs, p.goal.x, p.goal.z, C.radius + 0.3); p.goal.x = gq.x; p.goal.z = gq.z; }
    }
    else if (p.goal && p.gait !== 'stand') {
      var arriveR = C.move.arriveDist, gd = dist2(p.x, p.z, p.goal.x, p.goal.z), GP = p.gpath;
      // 2026-11-28: a goal inside a prop is reached at the free point the grid walk aims at instead (before, a Rogue 0.5 m from that
      // point's cell turned on the spot for good, never close enough to the goal itself)
      var subHere = GP && GP.sub && Math.abs(GP.tx - p.goal.x) < 0.5 && Math.abs(GP.tz - p.goal.z) < 0.5 && gd < 2 && dist2(p.x, p.z, GP.sub.x, GP.sub.z) < 0.4;
      if (gd <= arriveR || subHere) p.arrived = true;
      else {
        var st = steer(p, p.goal);
        p.steerPt = st;
        if (st.fail) p.goalFail = true;
        else if (st.atDoor) workDoor(p, st.door, dt, ctx);
        else moveToward(p, st.x, st.z, speedOf(p), dt, st.near);
      }
    } else if (p.goal && dist2(p.x, p.z, p.goal.x, p.goal.z) <= C.move.arriveDist) p.arrived = true;

    // ---- stuck: no progress for a while: give the goal up
    if (p.elevWait) { p.stuckT = 0; p.elevWait = false; } // F4: standing at the car door or in the car, waiting for it
    else if (p.moving > 0) {
      if (dist2(p.x, p.z, p.lastX, p.lastZ) < p.moving * dt * 0.25) p.stuckT += dt; else p.stuckT = Math.max(0, p.stuckT - dt);
      if (p.stuckT > C.move.stuckTime) { p.goalFail = true; p.stuckT = 0; p.avoid = null; }
    } else p.stuckT = 0;
    p.lastX = p.x; p.lastZ = p.z;
    separate(p, ctx);
    var mine = nearIn(env.grid, ctx.solids, p.x - 1.5, p.z - 1.5, p.x + 1.5, p.z + 1.5, bufC); // 2026-11-20: the solids within 1.5 m, not the whole map
    Player.collide(p, mine, true);
    keepOutOfHoles(p); // F3
    if ((LEVEL.sinks && LEVEL.sinks.length) || (LEVEL.propFloors && LEVEL.propFloors.length) || (LEVEL.steps && LEVEL.steps.length) || (LEVEL.platforms && LEVEL.platforms.length)) { // 2026-11-20: + stairs and raised floors // 2026-11-18: down into a sunk room's water, up onto its walkway and lip; S5: up a shuttle's ramp
      var gy = PropRules.aiGround(mine, p.x, p.z, 0.25, p.y || 0), cy = p.y || 0;
      p.y = gy < cy ? Math.max(gy, cy - 4 * dt) : Math.min(gy, cy + 3 * dt);
    }
    contactStep(p, dt, ctx); // 2026-11-17 (R560): touching you, it hits you
    if (p.mode === 'flee' && p.goal && dist2(p.x, p.z, p.goal.x, p.goal.z) <= C.erratic.exitReach) { leave(p); return; } // R555: out through the Extract
    // ---- aim and fire at the target
    if (p.warnShotT != null) warnStep(p, dt, ctx, tgt); // 2026-11-29 (R1985): its warning shot first
    if (p.mode === 'alerted' && tgt) {
      var tx = tgt.x, tz = tgt.z, ty = tgt === ctx.player ? (tgt.y || 0) + (Player.eyeHeight(tgt) - (tgt.y || 0)) * 0.6 : tgt.kind === 'pirate' ? pirateTarget(tgt).spheres[0].y : 0.6; // 2026-11-30: over the target's own floor (a sunk or raised room; was a height over 0, so shots flew over anyone in The RIG's sunk Crew Quarters)
      if (tgt !== ctx.player && tgt.kind !== 'pirate') { var pa = tgt.kind === 'stalker' ? Stalkers.aimPoint(tgt) : Astropods.aimPoint(tgt); tx = pa.x; ty = pa.y; tz = pa.z; } // 2026-11-18: an Astropod where its body is (a wall, the ceiling)
      if (tgt === ctx.player && p.headOnly) { var th = Player.headAt(tgt); tx = th.x; tz = th.z; ty = th.y - 0.1; } // 2026-11-18: only the leaned head shows
      var want = Math.atan2(tx - p.x, tz - p.z), err = angleDiff(want, p.yaw);
      var trn = C.move.turnRate * 1.5 * (p.cb ? p.cb.D.turn : 1) * dt; // The Circle: the difficulty's turn speed
      if (!p.act && (p.moving === 0 || p.wantFire)) p.yaw += clamp(err, -trn, trn);
      if (p.wantFire && !(p.yellHoldT > 0) && !(p.lrHold && tgt === ctx.player) && Math.abs(angleDiff(want, p.yaw)) < 0.25) {
        if (tgt !== ctx.player || p.cb) fireAt(p, { x: tx, y: ty, z: tz }, dt, ctx); // a Circle bot: no cap on who fires at you
        else if (capOk(p)) { if (fireAt(p, { x: tx, y: ty, z: tz }, dt, ctx)) capTake(p); } // P10: at most cap.max at you at once
        else press.stats.capHeld++;
      }
      if (!p.cb) pressFire(p, dt, ctx); // 2026-11-29 (P2, P5): suppressing shots, last-known shots
    }
    // ---- footsteps
    // 2026-11-28 (Laurent): the walk animation's plants give the steps; while it does not play (firing, flinching from a hit,
    // opening a door on the move) the timer steps in, so a moving Pirate is never silent (p.animSteps: set by poseAll)
    if (p.moving > 0.2 && p.animSteps) p.stepT = C.stepInterval.walk * 0.5; // the first timer step comes half a step after the walk stops
    else if (p.moving > 0.2) {
      p.stepT -= dt;
      if (p.stepT <= 0) { var cls = (T.crouched && !p.cb) || p.gait === 'crouch' ? 'crouch' : p.gait === 'sprint' ? 'sprint' : 'walk'; p.stepT = C.stepInterval[cls]; footstep(p, ctx); }
    } else if (p.moving <= 0.2) p.stepT = Math.min(p.stepT, 0.15);
  }


  // ---------------------------------------------------------------- The Circle's bots (2026-11-30, the-circle-build-plan.md C2)
  // A Circle bot is a Pirate body (p.cb set) driven by CircleBot (rules/circle-bot.js) instead of PirateBrain. ctx.circle (game.js):
  // { roam: [{ x, z }], youIn: bool (you are alive in the match), canHurt(a, b), death(p, killerActor), enemy(a, b) }.
  // p.cb = { id, name, cls, D (its difficulty's numbers), brain, thinkT, cands }
  function botEnemies(p, ctx) {
    var CI = ctx.circle, out = [];
    if (CI.youIn && CI.enemy(p, ctx.player)) out.push(ctx.player);
    list.forEach(function (q) { if (q !== p && q.cb && q.hp > 0 && CI.enemy(p, q)) out.push(q); });
    return out;
  }
  // Sight with the difficulty's range and cone (anyone within detect.closeRange is noticed whatever the cone), a clear line to its chest
  function botSees(p, a, ctx) {
    if (p.blindT > 0) return false;
    var D = p.cb.D, ex = p.x, ez = p.z, ey = eyeY(p), dx = a.x - ex, dz = a.z - ez, dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > D.sight) return false;
    if (dist > P().detect.closeRange && !PirateSense.inCone(Math.sin(p.yaw), Math.cos(p.yaw), dx, dz, Math.cos(D.fov * Math.PI / 180))) return false;
    var ty = a === ctx.player ? Player.eyeHeight(a) - 0.2 : eyeY(a) - 0.2;
    return sightClear(ex, ey, ez, a.x, ty, a.z);
  }
  function botTargets(p, ctx) { // its rounds stop on every other living player; one it may not hurt (a teammate, friendly fire off; a spawn shield) takes nothing (R2102)
    var CI = ctx.circle, out = [], pl = ctx.player, H = P().playerHit;
    if (CI.youIn) { var pe = Player.eyeHeight(pl), hd = Player.headAt(pl);
      out.push({ id: 'player', player: true, spheres: [{ x: pl.x, y: (pl.y || 0) + (pe - (pl.y || 0)) * 0.55, z: pl.z, r: H.bodyR, part: 'body' }, { x: hd.x, y: hd.y - 0.1, z: hd.z, r: H.headR, part: 'head' }] }); }
    list.forEach(function (q) { if (q !== p && q.hp > 0) out.push(pirateTarget(q)); }); // R2102: a teammate's body stops its rounds (no damage: applyHit)
    return out;
  }
  function botHear(p, x, z, fromSpaces, passable, gun) {
    if (!gun) return;
    var R = CONFIG.circle.bot.hearGun * p.cb.D.hear, d = Infinity;
    if (dist2(p.x, p.z, x, z) > R) return;
    (fromSpaces || []).forEach(function (sp) { if (sp) d = Math.min(d, NavRules.pathDistance(LEVEL, { x: x, z: z, space: sp }, { x: p.x, z: p.z, space: p.space }, passable)); });
    if (!(fromSpaces || []).some(Boolean)) d = dist2(p.x, p.z, x, z);
    if (d <= R) (p.cbHeard = p.cbHeard || []).push({ x: x, z: z, d: d, gun: true });
  }
  function botThink(p, dt, ctx) {
    var cb = p.cb, B = CONFIG.circle.bot, CI = ctx.circle;
    if (!CI) return;
    cb.thinkT = (cb.thinkT || 0) - dt;
    if (cb.thinkT <= 0 || !cb.cands) { // who is in sight, every bot.think s
      cb.thinkT = B.think;
      cb.cands = botEnemies(p, ctx).map(function (a) { return { a: a, key: keyOf(a), seen: botSees(p, a, ctx) }; });
    }
    var cands = cb.cands.filter(function (c) { return c.a === ctx.player ? CI.youIn : c.a.hp > 0 && list.indexOf(c.a) >= 0; })
      .map(function (c) { return { key: c.key, x: c.a.x, z: c.a.z, dist: dist2(p.x, p.z, c.a.x, c.a.z), seen: c.seen }; });
    var heard = p.cbHeard || []; p.cbHeard = [];
    if (p.cbSwapT > 0) p.cbSwapT -= dt;
    var it = cb.items || {};
    var o = CircleBot.step(cb.brain, { me: { x: p.x, z: p.z, hp: p.hp, maxHp: p.maxHp, melee: p.melee, fireRange: p.fireRange, arrived: !!p.arrived, goalFail: !!p.goalFail,
        grenades: p.cbGren || (cb.thrownLife || 0) >= (B.grenade.perLife || Infinity) ? 0 : it.grenades || 0, heals: { kit: it.kit || 0, injector: it.injector || 0, tourniquet: it.tourniquet || 0 }, bleeding: p.bleed ? p.bleed.stacks : 0,
        using: !!p.cbUse, regen: !!cb.regen, arm: cb.arm || 'main', mainEmpty: cb.arms ? botMainEmpty(p) : false, side: cb.arms ? botSide(p) : null },
      cands: cands, heard: heard, roam: CI.roam }, B, cb.D, dt, Math.random);
    if (cb.arms && o.arm !== cb.arm && !p.cbGren && !p.cbUse) botArmSwap(p, o.arm); // C3: main gun or sidearm
    p.mode = o.mode === 'fight' ? 'alerted' : o.mode === 'roam' ? 'wander' : 'hunt'; // the Pirate poses and look follow these
    p.target = o.target; p.wantFire = o.wantFire; p.gait = o.gait; p.cbFace = !!o.face && !!o.target; cb.why = cb.brain.why;
    if (o.newGoal) { p.goal = { x: o.goal.x, z: o.goal.z }; p.arrived = false; p.goalFail = false; p.stuckT = 0; }
    else if (!o.goal) { p.goal = null; p.arrived = false; p.goalFail = false; }
    p.meter = o.target ? 1 : 0;
    if (cb.items) { // C3: its grenade and its healing items
      if (o.throwAt) botGrenade(p, dt, o.throwAt);
      botGrenade(p, dt, null);
      botHeal(p, dt, o.heal, o.mode === 'fight');
      if (p.cbGren || p.cbUse) { p.wantFire = false; p.goal = null; } // it stands (botGrenade gives the goal back after the throw)
    }
    botTopUp(p);
  }
  // R2072: unlimited spare magazines: its spare ammo is kept at two magazines (a Fuel gun: two cells)
  function botTopUp(p) {
    if (p.wd.family === 'melee') return;
    var wd = p.wd, L = CONFIG.loot, fam = wd.family === 'ballistic' ? wd.ammo : wd.family, want = wd.family === 'ballistic' ? 2 * wd.magSize * (wd.ammoPerRound || 1) : 2 * (L.cellSize[fam] || 60);
    var have = ammoAll(p, fam); if (have >= want) return;
    InvRules.addAmmo(p.gear, fam, want - have, L.stackLimit, function (f, n) { return LootRules.ammoItem(L, f, n); }, L.cellSize);
  }
  // ---- C3 (2026-11-30, R2092): a bot's two guns, its grenade, its healing items ----
  // An arm: what the body fires with (the main gun or the sidearm), swapped in and out of the Pirate's fields
  var ARM_KEYS = ['weaponId', 'wd', 'w', 'attach', 'amods', 'fireRange', 'melee', 'weaponItem'];
  function armOf(p) { var a = {}; ARM_KEYS.forEach(function (k) { a[k] = p[k]; }); return a; }
  function armUse(p, a) { ARM_KEYS.forEach(function (k) { p[k] = a[k]; }); }
  function makeArm(wid, attach) {
    var B = CONFIG.circle.bot, wd = CombatRules.weaponDef(CONFIG.weapons, wid); if (!wd) return null;
    if (attach) wd = AttachRules.effective(CONFIG.attachments, wd, attach);
    var melee = wd.family === 'melee', a = { weaponId: wid, wd: wd, attach: attach || null, amods: attach ? AttachRules.mods(CONFIG.attachments, attach) : null, weaponItem: null };
    a.w = melee ? { mag: 1, reserve: 0, cooldown: 0, reloading: 0, shotsFired: 0, roundsLost: 0 } : CombatRules.createWeapon(wd, 0);
    a.fireRange = melee ? (wd.reach || 2) * 0.9 : Math.min(B.sideRange[wid] || B.fireRange[wid] || 10, wd.range || 10);
    a.melee = melee || wd.fireMode === 'stream'; // it has to get close (the brain rushes)
    return a;
  }
  function botArmSwap(p, which) {
    var cb = p.cb; if (!cb.arms || !cb.arms[which] || cb.arm === which) return;
    cb.arms[cb.arm] = armOf(p);
    if (p.w.reloading > 0) p.w.reloading = 0; // a reload in progress is dropped (it starts again on the way back)
    armUse(p, cb.arms[which]); cb.arm = which;
    p.cbSwapT = CONFIG.circle.bot.swapTime;
    if (p.model && typeof PirateModel !== 'undefined' && PirateModel.swapGun) PirateModel.swapGun(p.model, p.weaponId, p.attach);
    botTopUp(p);
    Sfx.from(p, 12).whoosh('bare');
    cb.swaps = (cb.swaps || 0) + 1;
  }
  function botSide(p) { // what the brain knows of its sidearm: null when it has none it can use
    var cb = p.cb, a = cb.arm === 'side' ? p : cb.arms && cb.arms.side; if (!a) return null;
    return { range: a.fireRange, empty: a.wd.family !== 'melee' && a.w.mag <= 0 }; // a gun sidearm out of rounds: the main gun again (it reloads)
  }
  function botMainEmpty(p) { var cb = p.cb, a = cb.arm === 'main' ? p : cb.arms && cb.arms.main; return !!a && a.wd.family !== 'melee' && a.w.mag <= 0; }
  // A melee sidearm's blow on its target (the Pirate contact swing; the weapon's body damage; friendly fire as for rounds)
  function botStrike(p, ctx) {
    var wd = p.wd, a = p.target ? actorByKey(p.target) : null, CI = ctx.circle; if (!a || !CI) return false;
    var reach = (wd.reach || 2) + 0.2, d = dist2(p.x, p.z, a.x, a.z); if (d > reach) return false;
    if (CI.unshield) CI.unshield(p); // R2104
    var pr = wd.primary || {}; p.w.cooldown = (pr.windup || 0.2) + (pr.strike || 0.1) + (pr.recover || 0.3) + 0.15;
    p.swingT = P().contact.swingTime; p.yaw = Math.atan2(a.x - p.x, a.z - p.z);
    Sfx.from(p, 15).whoosh(wd.whoosh || 'heavy');
    if (!CI.canHurt(p, a)) return true;
    var dmg = wd.bodyDamage || 20;
    if (a === ctx.player) { ctx.hurtPlayer(dmg, p, 'body', 'melee'); stats.dmgToYou = (stats.dmgToYou || 0) + dmg; }
    else hit(a, dmg, 'body', 'melee', wd, p);
    p.cb.strikes = (p.cb.strikes || 0) + 1;
    return true;
  }
  // Its grenade: the pin out (windup s, facing the spot), then the lob (the Pirate P1 throw, with its class's grenade)
  function botGrenade(p, dt, to) {
    var G = CONFIG.circle.bot.grenade, cb = p.cb;
    if (to) {
      if (p.cbGren || !(cb.items.grenades > 0) || (cb.thrownLife || 0) >= (G.perLife || Infinity)) return; // R2098: one per life
      var fy = floorUnder(to.x, to.z);
      if (!sightClear(p.x, (p.y || 0) + P().eyeHeight, p.z, to.x, fy + G.aimY, to.z)) return; // no line for a lob: it keeps chasing
      if (env.ctx && env.ctx.circle) env.ctx.circle.unshield(p); // R2104: a throw ends the spawn shield
      p.cbGren = { t: 0, to: { x: to.x, y: fy + 0.05, z: to.z }, goal: p.goal }; cb.items.grenades--; cb.thrownLife = (cb.thrownLife || 0) + 1; // goal: where it was going, back after the throw
      Sfx.from(p, G.pinRange).pinPull();
      return;
    }
    var g = p.cbGren; if (!g) return;
    g.t += dt; p.yaw = faceTo(p, g.to.x, g.to.z, dt, 10); p.gait = 'stand';
    if (p.hp <= 0) { p.cbGren = null; return; }
    if (g.t < G.windup) return;
    var o = { x: p.x + Math.sin(p.yaw) * 0.5, y: (p.y || 0) + 1.55, z: p.z + Math.cos(p.yaw) * 0.5 };
    var v = PiratePressure.lob(o, g.to, G.angle, CONFIG.throwing.gravity, G.maxSpeed);
    if (v && typeof Grenades !== 'undefined') {
      Grenades.lob({ kind: 'grenade', item: cb.items.grenadeId, rarity: 'uncommon', w: 1, h: 1, n: 1 }, o, v, CONFIG.grenades.fuse, p);
      p.swingT = 0.45; cb.thrown = (cb.thrown || 0) + 1;
    }
    p.goal = g.goal || null; p.arrived = false; p.goalFail = false;
    p.cbGren = null;
  }
  // A healing item: it stands for CONFIG.meds useTime s, then the item works (the Combat Kit at once, the Injector over its time,
  // the Tourniquet on the bleed). An enemy in sight stops it (the item is not used up).
  function botHeal(p, dt, start, fighting) {
    var cb = p.cb, M = CONFIG.meds, it = cb.items;
    if (cb.regen) { var r = Math.min(cb.regen.left, cb.regen.rate * dt); p.hp = Math.min(p.maxHp, p.hp + r); cb.regen.left -= r; if (cb.regen.left <= 0.001) cb.regen = null; }
    if (start && !p.cbUse && it[start] > 0) { p.cbUse = { kind: start, t: 0 }; Sfx.from(p, 10).whoosh('bare'); }
    var u = p.cbUse; if (!u) return;
    if (fighting || p.hp <= 0) { p.cbUse = null; return; }
    u.t += dt; p.gait = 'stand';
    var med = it.meds[u.kind]; if (u.t < (M[med.rarity].useTime || 2.5)) return;
    var mc = M[med.rarity][med.kind] || {};
    it[u.kind]--; p.cbUse = null; cb.healed = (cb.healed || 0) + 1;
    if (mc.time > 0) cb.regen = { left: mc.heal || 0, rate: (mc.heal || 0) / mc.time };
    else if (mc.heal) p.hp = Math.min(p.maxHp, p.hp + mc.heal);
    if (p.bleed && typeof BleedRules !== 'undefined') BleedRules.med(p.bleed, mc);
  }
  // The class's grenades and healing items, as counts: kit (Combat Kit), injector (Combat Injector), tourniquet
  function botItems(cls) {
    var it = { grenades: 0, grenadeId: null, kit: 0, injector: 0, tourniquet: 0, meds: {} }, NAME = { overTime: 'kit', instant: 'injector', tourniquet: 'tourniquet' };
    (cls.grenades || []).forEach(function (g) { if (!it.grenadeId) it.grenadeId = g[0]; it.grenades += g[1]; });
    (cls.heals || []).forEach(function (h) { var q = String(h[0]).split(':'), k = NAME[q[2]]; if (q[0] !== 'med' || !k) return; it[k] += h[1]; it.meds[k] = { rarity: q[1], kind: q[2] }; });
    return it;
  }

  // o = { id, name, cls (a CONFIG.circle.classes entry), type (its look), x, z, yaw, difficulty, team }
  function circleSpawn(o) {
    var B = CONFIG.circle.bot, cls = o.cls, T = P().types[o.type] || {}, wid = cls.weapon;
    // R2085: bots get a random fitting attachment set (the Rogue's roll); 2026-12-01 (Laurent): never Epic or Prime (a rarity with no weight)
    var circleRarity = function (id) { var r = attachRarity(id); return CircleRules.attachOk(CONFIG.circle, r) ? r : 'none'; };
    var att = PirateSpawn.rollAttach(P().attachRoll, CONFIG.attachments, (CONFIG.weaponModels || {}).views, wid, circleRarity, Math.random);
    var p = newPirate(o.type, o.x, o.z, o.yaw || 0, { weapon: wid, attach: att, circle: { id: o.id, name: o.name, team: o.team || null, cls: cls.id, light: cls.light, armour: cls.armour, helmet: cls.helmet, mask: cls.mask || null,
      D: B.difficulty[o.difficulty] || B.difficulty.normal, brain: CircleBot.create(Math.random) } });
    p.y = 0; p.placed = false;
    // C3 (R2092): the sidearm (its own random attachment set, R2085), the grenade and the healing items of its class
    var cb = p.cb; cb.arm = 'main'; cb.arms = { main: armOf(p), side: null };
    if (cls.sidearm && (B.noSide || []).indexOf(cls.sidearm) < 0) {
      var sat = PirateSpawn.rollAttach(P().attachRoll, CONFIG.attachments, (CONFIG.weaponModels || {}).views, cls.sidearm, circleRarity, Math.random);
      cb.arms.side = makeArm(cls.sidearm, sat);
    }
    cb.items = botItems(cls); cb.regen = null; p.cbUse = null; p.cbGren = null; p.cbSwapT = 0;
    return p;
  }
  function botLabel(p) {
    var cb = p.cb, tn = '-';
    if (p.target) { var a = actorByKey(p.target); tn = a === (env.ctx && env.ctx.player) ? 'YOU' : a && a.cb ? a.cb.name : p.target; }
    var it = cb.items || {}, kit = (cb.arm === 'side' ? 'SIDE ' : '') + p.weaponId + ' g' + (it.grenades || 0) + ' k' + (it.kit || 0) + ' i' + (it.injector || 0) + ' t' + (it.tourniquet || 0); // C3
    return cb.name + ' ' + cb.cls.toUpperCase() + ' (' + p.type + ')|' + (cb.why || p.mode) + ' ' + (p.gait || '') + '|hp ' + Math.round(p.hp) + ' > ' + tn + '|' + kit;
  }
  function botTargetLine(p) { // debug: a red line from a fighting bot to its enemy
    if (!p.tgtLine) {
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      p.tgtLine = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xff3030 })); p.tgtLine.frustumCulled = false; scene.add(p.tgtLine);
    }
    var a = p.target ? actorByKey(p.target) : null;
    p.tgtLine.visible = !!a;
    if (!a) return;
    var at = p.tgtLine.geometry.attributes.position; at.setXYZ(0, p.x, 1.3, p.z); at.setXYZ(1, a.x, 1.3, a.z); at.needsUpdate = true;
  }

  // ---------------------------------------------------------------- pressure (2026-11-29, Laurent picked P1 to P6, P10, P11)
  // CONFIG.pirates.pressure; pure parts in rules/pirate-pressure.js, brain phases (push, pincer, suppress, throw hold) in pirate-brain.js.
  // press: { slots (P10: Pirate id -> last time it fired at you), threat (P11), lastThrow (P1, any Pirate), loud, kills (P11 events
  // since the last step), stats (the run report and DTO checks) }
  var press = null;
  function PRc() { var C = P(); return C.pressure && C.pressure.on && typeof PiratePressure !== 'undefined' ? C.pressure : null; }
  function pressReset() {
    press = { slots: {}, threat: typeof PiratePressure !== 'undefined' ? PiratePressure.threatNew() : { level: 0 }, lastThrow: -99, loud: 0, kills: 0,
              stats: { capHeld: 0, grenades: 0, pincers: 0, suppress: 0, supShots: 0, lastKnown: 0 } };
  }
  function pressStep(dt) {
    var PR = PRc(); if (!PR || !press) return;
    PiratePressure.threatStep(press.threat, dt, PR.threat, { loudShots: press.loud, kills: press.kills });
    press.loud = 0; press.kills = 0;
  }
  // P11: the spawn odds with the smart types (and their squads) raised by the threat level
  function threatWeights(C) {
    var PR = PRc(), lvl = press ? press.threat.level : 0;
    if (!PR || !PR.threat || !PR.threat.on || lvl <= 0) return C;
    var o = Object.create(C); o.typeWeights = PiratePressure.weights(C.typeWeights, C.smart.types, lvl, PR.threat.smartBoost, C.groups);
    return o;
  }
  // P10: may it fire at you now (at most cap.max Pirates at once)
  function capOk(p) { var PR = PRc(); return !PR || !press || PiratePressure.capFree(PR.cap, press.slots, p.id, env.t); }
  function capTake(p) { if (PRc() && press) PiratePressure.capTake(press.slots, p.id, env.t); }
  // P2, P3: each squad fighting you: who goes round your side (pincerAssign, taken by the brain on its next step), who suppresses
  function squadRoles(dt, ctx) {
    var PR = PRc(); if (!PR || !press) return;
    var groups = {}, id;
    list.forEach(function (p) { if (p.squad && p.hp > 0 && p.mode !== 'dead') (groups[p.squad] = groups[p.squad] || []).push(p); });
    for (id in groups) {
      var m = groups[id], sq = squads[id]; if (!sq) continue;
      var fighting = m.filter(function (q) { return q.mode === 'alerted' && q.target === 'player' && !q.erratic; });
      sq.rolesDbg = { members: m.length, fighting: fighting.length, cover: fighting.filter(function (q) { return q.tactic === 'cover'; }).map(function (q) { return q.id + ':' + q.sub + (q.sSeen ? ':seen' : '') + (q.leader ? ':L' : ''); }) };
      if (!fighting.length) { sq.pincerId = null; sq.pincerAssign = null; sq.supId = null; sq.nextPincer = null; continue; }
      var PI = PR.pincer;
      if (PI && PI.on && sq.pincerAssign == null) {
        if (sq.pincerId != null) {
          var pm = m.filter(function (q) { return q.id === sq.pincerId; })[0];
          if (!pm || pm.tactic !== 'pincer') { sq.pincerId = null; sq.nextPincer = env.t + rnd(PI.every[0], PI.every[1]); }
        } else {
          if (sq.nextPincer == null) sq.nextPincer = env.t + rnd(PI.every[0], PI.every[1]);
          if (env.t >= sq.nextPincer && m.length >= PI.minAlive) {
            sq.nextPincer = env.t + rnd(PI.every[0], PI.every[1]);
            var cand = fighting.filter(function (q) { return !q.leader && !q.melee && q.tactic === 'cover' && !q.sSeen && !(q.pushT > 0) && !q.throwing; });
            if (cand.length && Math.random() < PiratePressure.chance(PI.chance, PI.chanceAtMax, press.threat.level)) sq.pincerAssign = cand[Math.floor(Math.random() * cand.length)].id;
          }
        }
      }
      var SU = PR.suppress;
      if (SU && SU.on) {
        if (sq.supId != null) {
          var sm = m.filter(function (q) { return q.id === sq.supId; })[0];
          if (env.t >= sq.supUntil || !sm || sm.mode !== 'alerted' || sm.throwing) sq.supId = null;
        }
        var mover = fighting.some(function (q) { return q.tactic === 'pincer' || (q.tactic === 'cover' && q.sub === 'move'); });
        if (sq.supId == null && mover && !(sq.supNext > env.t)) {
          var sc = fighting.filter(function (q) { return q.tactic === 'cover' && q.cover && !q.melee && !q.sSeen && (q.sub === 'duck' || q.sub === 'look') && !q.throwing; });
          if (sc.length) { var s1 = sc[Math.floor(Math.random() * sc.length)]; sq.supId = s1.id; sq.supUntil = env.t + rnd(SU.time[0], SU.time[1]); sq.supNext = sq.supUntil + 2; press.stats.suppress++; }
        }
      }
    }
  }
  // After its brain step: P6 sight timers, P3 the pincer order taken (its walkie keys up), P5 sight lost, P1 the grenade
  function pressAfterBrain(p, dt, ctx) {
    var PR = PRc(); if (!PR || !press) return;
    var S = PR.settle;
    if (p.sSeen) { p.seeT = (p.seeT || 0) + dt; p.unseenT = 0; } else { p.unseenT = (p.unseenT || 0) + dt; if (p.unseenT > S.reset) p.seeT = 0; }
    var sq = p.squad ? squads[p.squad] : null;
    if (sq && sq.pincerAssign === p.id) {
      sq.pincerAssign = null;
      if (p.tactic === 'pincer') { sq.pincerId = p.id; press.stats.pincers++; radioSound(p, 'key'); }
      else sq.nextPincer = env.t + rnd(PR.pincer.every[0], PR.pincer.every[1]);
    }
    var C = P(), sawP = p.mode === 'alerted' && !!p.sSeen && !!p.sBest && p.sBest.key === 'player', LK = PR.lastKnown;
    if (LK && LK.on && !p.melee && smartType(p) && PiratePressure.forType(C, LK.types, p.type) && p.wasSawP && !sawP && p.mode === 'alerted' && p.target === 'player') {
      p.lkLeft = LK.shots[0] + Math.floor(Math.random() * (LK.shots[1] - LK.shots[0] + 1)); p.lkT = LK.window;
    }
    p.wasSawP = sawP;
    grenadeStep(p, dt, ctx, PR.grenade, sawP);
    if (p.mode === 'wander' || p.mode === 'return') p.grenUsed = 0; // a new fight, a new grenade
  }
  // P1: pin pulled (clack), "Watch out!", then the lob onto where it last saw you
  function grenadeStep(p, dt, ctx, G, sawP) {
    if (!G || !G.on) return;
    if (p.gren) {
      p.gren.t += dt;
      if (p.hp <= 0 || p.stunT > 0 || p.mode !== 'alerted' || p.climb) { p.gren = null; p.throwing = false; return; } // the pin goes back
      p.yaw = faceTo(p, p.gren.to.x, p.gren.to.z, dt, 10);
      if (p.gren.t >= G.windup) {
        var o = { x: p.x + Math.sin(p.yaw) * 0.5, y: (p.y || 0) + 1.55, z: p.z + Math.cos(p.yaw) * 0.5 }; // its hand, in front of its body
        var v = PiratePressure.lob(o, p.gren.to, G.angle, CONFIG.throwing.gravity, G.maxSpeed);
        if (v && typeof Grenades !== 'undefined') {
          Grenades.lob({ kind: 'grenade', item: G.grenade, rarity: 'uncommon', w: 1, h: 1, n: 1 }, o, v, G.fuse, p);
          press.stats.grenades++; p.swingT = 0.45; stats.lastGrenade = p.type + ' threw at ' + Math.round(env.t) + ' s';
        }
        p.gren = null; p.throwing = false;
      }
      return;
    }
    if (sawP) { p.grenLost = rnd(G.lost[0], G.lost[1]); p.grenRolled = false; return; }
    if (p.mode !== 'alerted' || p.target !== 'player' || p.melee || !smartType(p) || !PiratePressure.forType(P(), G.types, p.type)) return;
    if ((p.grenUsed || 0) >= G.perFight || p.grenRolled || !p.lastSeen || p.pushT > 0 || p.tactic === 'pincer' || p.suppressing || p.climb || p.stunT > 0) return;
    if (p.grenLost == null || p.loseT < p.grenLost || env.t - press.lastThrow < G.gap) return;
    var ls = p.lastSeen, d = dist2(p.x, p.z, ls.x, ls.z); if (d < G.range[0] || d > G.range[1]) return;
    var fy = floorUnder(ls.x, ls.z);
    if (!sightClear(p.x, (p.y || 0) + P().eyeHeight, p.z, ls.x, fy + G.aimY, ls.z)) return;
    p.grenRolled = true; // one roll each time it loses you
    if (Math.random() >= PiratePressure.chance(G.chance, G.chanceAtMax, press.threat.level)) return;
    p.gren = { t: 0, to: { x: ls.x, y: fy + 0.05, z: ls.z } }; p.throwing = true; p.grenUsed = (p.grenUsed || 0) + 1; press.lastThrow = env.t;
    Sfx.from(p, G.pinRange).pinPull();
    var VC = P().voice, L = VC && VC.lines.watchOut;
    if (L && VC.on) say(p, { key: 'watchOut', text: L.text, file: L.file, style: L.style }, true);
  }
  // P2: where a suppressing shot aims at spot ls: suppress.aimY over its floor, raised so the whole cone (suppress.spread at that
  // distance) passes over a crouched player's head (crouch eye height + the head sphere + 5 cm)
  function suppressPoint(p, ls) {
    var SU = PRc().suppress, fy = floorUnder(ls.x, ls.z), d = dist2(p.x, p.z, ls.x, ls.z);
    var top = CONFIG.player.crouchEyeHeight + P().playerHit.headR + 0.05 + Math.tan(SU.spread * Math.PI / 180) * d;
    return { x: ls.x, y: fy + Math.max(SU.aimY, top), z: ls.z };
  }
  // P2 suppressing shots (no cap slot) and P5 last-known shots (a cap slot), aimed at where it last saw you
  function pressFire(p, dt, ctx) {
    var PR = PRc(); if (!PR || !press || p.throwing) return;
    if (p.suppressing && p.lastSeen) {
      var SU = PR.suppress, pt = suppressPoint(p, p.lastSeen), want = Math.atan2(pt.x - p.x, pt.z - p.z);
      p.yaw = faceTo(p, pt.x, pt.z, dt, 8);
      p.supT = (p.supT || 0) - dt;
      if (p.supT <= 0 && Math.abs(angleDiff(want, p.yaw)) < 0.2 && fireAt(p, pt, dt, ctx, { loose: true })) { p.supT = rnd(SU.every[0], SU.every[1]); press.stats.supShots++; }
      return;
    }
    if (p.lkLeft > 0) {
      var LK = PR.lastKnown; p.lkT -= dt;
      if (p.lkT <= 0 || p.sSeen || p.mode !== 'alerted' || p.coverCrouch || p.pushT > 0 || !p.lastSeen) { p.lkLeft = 0; return; }
      var l2 = p.lastSeen, q = { x: l2.x, y: floorUnder(l2.x, l2.z) + LK.aimY, z: l2.z }, w2 = Math.atan2(q.x - p.x, q.z - p.z);
      p.yaw = faceTo(p, q.x, q.z, dt, 10);
      if (Math.abs(angleDiff(w2, p.yaw)) < 0.2 && capOk(p) && fireAt(p, q, dt, ctx)) { capTake(p); p.lkLeft--; press.stats.lastKnown++; }
    }
  }

  // ---------------------------------------------------------------- erratic Pirates (2026-11-17, Laurent, R552 to R557)
  function rarityOk(it) { return !!it && P().erratic.rarities.indexOf(it.rarity) >= 0; }
  // A loose Epic or Prime item it can see (its sight rules: range, cone, line of sight, enough light): it drops what it was doing and sprints for it
  function lungeStep(p) {
    var E = P().erratic, D = P().detect;
    if (p.lunge) { // keep sprinting while the trip lasts
      if (p.mode === 'loot' && p.lootRef && p.lootRef.ref === p.lunge && Loot.drops().indexOf(p.lunge) >= 0) { if (!p.arrived) p.gait = 'sprint'; return; }
      p.lunge = null;
    }
    if (p.mode !== 'wander' && p.mode !== 'loot' && p.mode !== 'investigate' && p.mode !== 'return' && p.mode !== 'follow' && p.mode !== 'hunt' && p.mode !== 'search') return;
    if (p.lock && p.lock.phase !== 'pace') return;
    var rolled = p.erraticRolled || {}, best = null, bd = Infinity;
    Loot.drops().forEach(function (d) {
      if (!rarityOk(d.item) || rolled[d.item.uid] || (p.lootSkip && p.lootSkip['drop' + d.item.uid])) return; // 2026-11-20: not one it gave up on
      var dd = dist2(p.x, p.z, d.x, d.z); if (dd > E.lungeSight || dd >= bd) return;
      if (!canSee(p, d.x, d.z, 0.15, true)) return;
      if (PirateSense.sightFill(D, dd, lightAt(d.x, d.z), 1, false) <= 0) return; // too dark to see it
      if (!isFinite(pathFrom(p, d.x, d.z))) return;
      best = d; bd = dd;
    });
    if (!best) return;
    p.lootRef = { kind: 'drop', id: 'drop' + best.item.uid, items: [best.item], x: best.x, z: best.z, ref: best }; p.lootT = 0; p.lootOpened = false;
    PirateBrain.setMode(p, 'loot'); PirateBrain.setGoal(p, standNear(p, best.x, best.z)); p.lootDone = false; p.gait = 'sprint'; p.lunge = best; // 2026-11-20: beside an item on a prop
  }
  // One roll per Epic or Prime item (R557); true when it turned erratic
  function tryErratic(p, it) {
    if (!rarityOk(it)) return false;
    var k = PirateBrain.rollErratic(p, P(), it, Math.random);
    stats.erraticRolls = (stats.erraticRolls || 0) + 1;
    if (!k) return false;
    setErratic(p, k); return true;
  }
  function setErratic(p, kind) {
    p.erratic = kind; stats.erratic = (stats.erratic || 0) + 1;
    if (p.squad) { p.squad = null; p.leader = true; } // it leaves its group (the others pick a new leader)
    p.lootRef = null; p.lootDone = false; p.lunge = null; p.cowerPicked = false; p.truceT = 0; p.tactic = 'rush'; p.sub = null; p.cover = null; p.ambush = null;
    PirateBrain.setMode(p, 'wander'); PirateBrain.setGoal(p, null);
    if (kind === 'rampage') { p.meter = 0; }
  }
  // Rooms holding a threat it sees right now (flee routes round them, R555); not its own room
  function threatSpaces(p, V) {
    var out = null;
    V.cands.forEach(function (c) { if (!c.seen) return; var s2 = spaceAt(c.x, c.z); if (s2 && s2.id !== p.space) (out = out || {})[s2.id] = true; });
    Astropods.all().forEach(function (pod) {
      if (pod.hp <= 0 || dist2(p.x, p.z, pod.x, pod.z) > P().detect.sightRange) return;
      var s2 = spaceAt(pod.x, pod.z); if (s2 && s2.id !== p.space && canSee(p, pod.x, pod.z, 0.5, false)) (out = out || {})[s2.id] = true;
    });
    return out;
  }
  // Out through the Extract with everything it carries (no body, no loot left)
  function leave(p) {
    if (p.smoke) p.smoke = null;
    var i = list.indexOf(p); if (i >= 0) list.splice(i, 1);
    removeModel(p); p.mode = 'gone'; stats.fled = (stats.fled || 0) + 1;
  }
  // The nearest real door (a door object, not a seam) on the edge of the room `space` belongs to
  function roomOf(space) { return PirateBrain.reach(LEVEL, space, function (id) { return !env.door[id] && Doors.passable(id); }); }
  function nearestDoor(p, space) {
    var room = roomOf(space), best = null, bd = Infinity;
    (LEVEL.doors || []).forEach(function (d) {
      if (!env.door[d.id]) return;
      var inA = !!room[d.a], inB = !!(d.b && room[d.b]); if (inA === inB) return;
      var dd = dist2(p.x, p.z, d.x, d.z); if (dd < bd) { bd = dd; best = d; }
    });
    return best;
  }

  // ---------------------------------------------------------------- locked in by the Fusebox (2026-11-17, Laurent, R558, R559)
  // Called once when the power goes off. A Pirate with a Crowbar skips it all (it pries as usual); a cowering one stays put.
  function lockInStart(ctx, fl) { // fl (F2, v1.67): only the Pirates on that floor (null = all)
    var LC = P().lockIn, seam = function (id) { return !env.door[id] && Doors.passable(id); };
    list.forEach(function (p) {
      if (fl != null && LevelGraph.floorOf(LEVEL, p.x) !== fl) return;
      p.lock = null;
      if (p.hp <= 0 || hasCrowbar(p) || p.erratic === 'cower') return;
      if (!PirateBrain.lockedIn(LEVEL, p.space, routable, seam)) return;
      var area = PirateBrain.reach(LEVEL, p.space, routable);
      var fb = ctx.blackout ? null : (ctx.fuseboxes || []).filter(function (b) { return (b.def.floor || 1) === (fl != null ? fl : 1) && area[b.def.space]; })[0];
      if (fb) { p.lock = { phase: 'fuse', t: 0, box: fb, door: null }; return; }
      var room = roomOf(p.space), door = p.entryDoor && env.doorDef[p.entryDoor];
      if (!door || !!room[door.a] === !!(door.b && room[door.b])) door = nearestDoor(p, p.space);
      if (!door) return;
      p.lock = { phase: 'wait', t: 0, startAt: Math.random() * LC.startWithin, door: door, side: room[door.a] ? door.a : door.b, blowT: 0 };
    });
    stats.lockIns = (stats.lockIns || 0) + list.filter(function (p) { return p.lock; }).length;
  }
  // Each frame after the brain. Returns 'bash' | 'fuse' when it drives the Pirate this frame, else null (its usual behaviour)
  function lockStep(p, dt, ctx) {
    var L = p.lock; if (!L) return null;
    L.t += dt;
    if (L.phase === 'wait') { if (L.t >= L.startAt) { L.phase = 'bash'; L.t = 0; L.started = false; } else return null; }
    if (L.phase === 'bash' && L.started && L.t >= P().lockIn.bashFor) { L.phase = 'pace'; }
    if (L.phase === 'pace') return null;                                   // R558: then it paces its room until the power is back
    if (p.mode === 'alerted' || p.mode === 'hide' || p.erratic === 'rampage' && p.target) return null; // a fight comes first
    if (p.mode !== 'wander' && p.mode !== 'flee') { PirateBrain.setMode(p, 'wander'); p.lootRef = null; p.lunge = null; }
    var g = L.phase === 'fuse' ? fusePoint(L.box) : NavRules.doorSidePoint(LEVEL, L.door, L.side, P().doors.approach);
    if (!p.goal || Math.abs(p.goal.x - g.x) + Math.abs(p.goal.z - g.z) > 0.05) PirateBrain.setGoal(p, { x: g.x, z: g.z });
    var there = dist2(p.x, p.z, g.x, g.z) <= (L.phase === 'fuse' ? P().lockIn.fuseReach : 0.6);
    p.gait = there ? 'stand' : 'walk';
    return there ? L.phase : null;
  }
  function fusePoint(b) { var r = P().lockIn.fuseReach * 0.7; return { x: b.def.x + (b.def.nx || 0) * r, z: b.def.z + (b.def.nz || 0) * r }; }
  // At the door: a blow every blowEvery s (a gun-butt swing at it). Ambiance only: the door is not harmed (R558)
  function bashStep(p, dt, ctx) {
    var L = p.lock, LC = P().lockIn, d = L.door, at = { x: d.x, z: d.z, spaces: [d.a, d.b].filter(Boolean), pirate: p };
    p.moving = 0; p.yaw = faceTo(p, d.x, d.z, dt, 10);
    if (!L.started) { L.started = true; L.t = 0; L.blowT = 0; }
    L.blowT -= dt;
    if (L.blowT <= 0) {
      L.blowT = LC.blowEvery; p.swingT = P().contact.swingTime;
      Sfx.from(at, 40).clang('metal'); ctx.onNoise('pirateBash', LC.blowNoise, at);
    }
  }
  // At the Fusebox: switch it back on (the same 5 s wait after a flip as the player's)
  function fuseStep(p, dt, ctx) {
    var b = p.lock.box; p.moving = 0; p.yaw = faceTo(p, b.def.x, b.def.z, dt, 10);
    p.act = 'openDoor'; p.actProgress = 0.5;
    if (!b.st.on && !(b.st.wait > 0) && ctx.flipPower) { ctx.flipPower(b, p); stats.fuseFlips = (stats.fuseFlips || 0) + 1; }
  }

  // ---------------------------------------------------------------- contact melee (2026-11-17, Laurent, R560)
  function contactStep(p, dt, ctx) {
    var K = P().contact, pl = ctx.player;
    if (p.cb) return; // The Circle: bots fight with their guns only
    if (p.contactT > 0) p.contactT -= dt;
    if (p.truceT > 0 || p.erratic === 'flee' || p.lock && (p.lock.phase === 'fuse')) return;
    if (isMerc(p) && mercCalm(p) && p.erratic !== 'rampage') return; // 2026-11-17: a calm Mercenary only bumps you
    if (p.lrHold) return; // 2026-11-28 (Laurent): a Mercenary in the low-ready standoff does not strike you either
    var d = dist2(p.x, p.z, pl.x, pl.z); if (d > p.radius + CONFIG.player.radius + K.reach) return;
    if (p.contactT > 0) return;
    p.contactT = K.every; p.swingT = K.swingTime;
    p.yaw = Math.atan2(pl.x - p.x, pl.z - p.z);
    Sfx.from(p, 15).whoosh('bare');
    ctx.hurtPlayer(K.damage, p, 'body', 'melee');
    stats.dmgToYou = (stats.dmgToYou || 0) + K.damage;
    stats.contactHits = (stats.contactHits || 0) + 1;
    if (p.erratic !== 'cower') { p.hitBy = { key: 'player', x: pl.x, z: pl.z }; } // it knows you are there: it fights
  }

  // ---- Smoking truce (2026-11-16, R428 to R430): a Pirate that sees you smoking (its own sight rules) leaves you alone for
  // CONFIG.smoking.truceTime s (each Pirate its own timer); hurting it ends it. If it carries Cigarettes it smokes one meanwhile.
  function smokeTruce(p, V, dt, ctx) {
    var SC = CONFIG.smoking; if (!SC) return;
    if (p.truceT > 0) p.truceT = Math.max(0, p.truceT - dt);
    if (ctx.smoking && !(p.truceT > 0) && p.erratic !== 'rampage') { // R554: a rampaging Pirate ignores the truce
      var pc = V.cands.filter(function (c) { return c.key === 'player'; })[0];
      if (pc && SmokeRules.noticed(P().detect, pc.seen, pc.dist, pc.light)) {
        p.truceT = SC.truceTime; stats.truces = (stats.truces || 0) + 1; p.truceSup = true; // R946: it says "Sup" (voiceStep)
        p.meter = 0; p.hitBy = null; p.hunting = false; p.interest = null;
        if (p.target === 'player') { p.target = null; p.lastSeen = null; p.loseT = 0; }
        if (p.mode !== 'wander' && p.mode !== 'loot' && p.mode !== 'follow') { PirateBrain.setMode(p, 'wander'); PirateBrain.setGoal(p, null); }
        if (!p.smoke) { // a Cigarette from its grid
          var cg = carried(p).filter(function (it) { return it.kind === 'loot' && it.item === ((SC.pirate && SC.pirate.item) || SC.item) && it.count > 0; })[0];
          if (cg) { if (cg.count > 1) cg.count--; else if (!InvRules.remove(p.gear, cg)) InvRules.remove(p.inv, cg); p.smoke = SmokeRules.pirateCreate(SC.pirate, typeof SmokeMode !== 'undefined' && SmokeMode.on()); } // 2026-11-25: a candy bar in Smoke Sensitive mode
        }
      }
    }
    if (p.truceT > 0) {
      V.cands = V.cands.filter(function (c) { return c.key !== 'player'; });
      if (V.squadAlert && V.squadAlert.key === 'player') V.squadAlert = null;
      if (p.target === 'player') { p.target = null; p.lastSeen = null; }
    }
    if (p.smoke) {
      var cdy = !!p.smoke.candy;
      SmokeRules.pirateStep(p.smoke, SC.pirate, dt, Math.random).forEach(function (e) {
        if (cdy) { // 2026-11-25 (Laurent): a Pirate eats a candy bar: a bite as the hand comes up, chewing as it goes down
          if (e.type === 'dragStart') Sfx.from(p, 8).candyBite(0.9);
          if (e.type === 'exhale') Sfx.from(p, 8).candyMunch(0.9);
        } else if (e.type === 'exhale') { Smoking.pirateExhale(p.model, p.yaw); Sfx.from(p, 12).exhale(1.2); }
        if (e.type === 'done') { if (cdy) Sfx.from(p, 8).candyMoan(0.9); p.smoke = null; } // 2026-11-25: a Pirate's bar finished, the moan
      });
    }
  }

  // Taking things: open the container (a Stash takes longer), then one item every takeEvery s; items leave the container (R254)
  function lootStep(p, dt, ctx) {
    var L = P().loot, ref = p.lootRef, lim = CONFIG.loot.stackLimit;
    p.act = 'loot'; p.moving = 0;
    function done(skip) { if (skip) p.lootSkip[ref.id] = true; p.lootRef = null; p.lootDone = true; p.lootT = 0; p.lootOpened = false; }
    if (ref.kind === 'drop') {
      p.lootT += dt; p.actProgress = clamp(p.lootT / 0.5, 0, 1);
      if (p.lootT < 0.5) return;
      if (Loot.drops().indexOf(ref.ref) < 0) { p.lunge = null; return done(true); }
      var dropIt = ref.ref.item;
      if (PirateLoot.takeOne(p.inv, [dropIt], lim)) { var stuck = ref.ref.stuck; Loot.pick(ref.ref); if (stuck) Sfx.from(p, 15).shivPull(); else Sfx.from(p, 15).pickup(); done(false); } else done(true);
      p.lunge = null; tryErratic(p, dropIt); // R557: after lunging at a loose Epic or Prime item (taken or not), one roll for that item
      return;
    }
    var b = ref.ref;
    if (Loot.all().indexOf(b) < 0 || b === env.openBox) return done(false);
    p.yaw = faceTo(p, b.def.x, b.def.z, dt, 10);
    p.lootT += dt;
    if (!p.lootOpened) {
      var ot = PirateLoot.openTime(L, Loot.info(b), b.opened);
      p.actProgress = ot > 0 ? clamp(p.lootT / ot, 0, 1) : 1;
      if (p.lootT >= ot) {
        p.lootOpened = true; p.lootT = 0; if (!b.opened) { Loot.markOpened(b); Sfx.from({ x: b.def.x, z: b.def.z }, 20).boxOpen(b); }
        // 2026-11-20 (Laurent, R918): a Pirate that opens a Pirate Stash had a Stash Key: one goes in its gear if it carries none
        if (P().stashKeyOnLoot && b.def.type === 'stash' && !hasStashKey(p)) { var sk0 = LootRules.stashKeyItem(CONFIG.loot); if (InvRules.autoAdd(p.gear, sk0, lim) === false && InvRules.findSpot(p.inv, sk0)) InvRules.autoAdd(p.inv, sk0, lim); }
      }
      return;
    }
    p.actProgress = clamp(p.lootT / L.takeEvery, 0, 1);
    if (p.lootT < L.takeEvery) return;
    p.lootT = 0;
    var it = PirateLoot.takeOne(p.inv, b.items, lim);
    if (it) { Loot.removeItem(b, it); Sfx.from({ x: b.def.x, z: b.def.z }, 20).rummage(b); if (!b.items.length) done(true); if (tryErratic(p, it)) done(false); } // R557: into its grid from a container
    else done(true); // nothing more fits or is left
  }

  // ---------------------------------------------------------------- the frame
  // ctx: { t, player, boxes, solids, passable, seen, blockers, onNoise(kind, radius, at), hurtPlayer(dmg, pirate, part), lamps, flashLevel,
  //        flares, fires, openBox, powerOn }
  function update(dt, ctx) {
    // 2026-11-24 performance (Asclepius, 11 Pirates: 3 fps, their light and sight rays read every box of the map): ctx.sightNear(ax, az, bx, bz)
    // gives the boxes without glass near a line from box grids (the game's sightBoxes); without it, the whole list without glass, as before
    env.ctx = ctx; env.solids = ctx.solids; env.boxes = ctx.boxes; env.sightNear = ctx.sightNear || null;
    env.sight = env.sightNear ? null : typeof Glass !== 'undefined' ? Glass.clearOf(ctx.boxes) : ctx.boxes; env.openBox = ctx.openBox || null; env.t = ctx.t;
    // 2026-11-20 (speed-up): ctx.solids is a new list each frame (the map's boxes, then the doors and the glass), but the boxes never
    // move (doors switch active, broken glass drops out). The walls, the props to walk round and three grids for nearby lookups
    // are built again only when the list changes (its length or its ends), not every frame.
    var SL = ctx.solids, MV = P().move;
    if (env.gridN !== SL.length || env.gridA !== SL[0] || env.gridZ !== SL[SL.length - 1] || env.wallsOn !== MV.wallsInLine) {
      env.gridN = SL.length; env.gridA = SL[0]; env.gridZ = SL[SL.length - 1]; env.wallsOn = MV.wallsInLine;
      env.walls = MV.wallsInLine === false ? [] : SL.filter(function (b) { return b.mat === 'wall' && b.active === undefined && !b.lip && (typeof b.top !== 'number' || b.top > 0.2); });
      env.obst = ctx.solids.filter(function (b) { return b.mat !== 'wall' && b.active === undefined && typeof b.top === 'number' && b.top - (b.base || 0) > 0.2 && !b.aiFree && !b.stepUp && (!b.part || Math.max(b.maxX - b.minX, b.maxZ - b.minZ) <= 4); }); // 2026-11-28: the 4 m limit only for shuttle pieces (a 5 m planter on Asclepius's mezzanine was left out and Rogues walked into it: 61 planters, 19 stall rows, 5 blocks there); height over its own base (a prop in a sunk room: a 1.2 m cover pile in Asclepius's flooded Washroom, 1 m down, tops out at 0.2 and was left out, so Rogues walked into it); S5: not the shuttle's ramp and bay floor (walked on); 2026-11-20: nor a stair step (stepUp: walked up; The RIG's Office stairs stopped every Pirate at the bottom)
      env.grid = PropRules.boxGrid(SL, 2, 400); env.obstGrid = PropRules.boxGrid(env.obst, 2, 400); env.wallGrid = PropRules.boxGrid(env.walls, 2, 400);
    }
    indexDoors();
    // 2026-11-17 (R558): the moment the power goes off, who is locked in; power back on: nobody is. F2 (v1.67): per floor
    if (!env.powerWas || typeof env.powerWas !== 'object') env.powerWas = {};
    LevelGraph.floorList(LEVEL).forEach(function (fl) {
      var pw = ctx.powerAt ? ctx.powerAt(LevelGraph.floorShift(LEVEL, fl)) : ctx.powerOn !== false;
      if (env.powerWas[fl] === true && !pw) lockInStart(ctx, fl);
      if (pw) list.forEach(function (p) { if (LevelGraph.floorOf(LEVEL, p.x) === fl) p.lock = null; });
      env.powerWas[fl] = pw;
    });
    buildLight(ctx);
    flashes.forEach(function (f) { f.t -= dt; });
    pressStep(dt, ctx); // 2026-11-29 (P11): the threat level
    if (!ctx.noSpawn) spawnStep(dt, ctx);
    // A squad always has a leader: the first of its living members
    var seenSq = {};
    list.forEach(function (p) { if (p.squad && !seenSq[p.squad]) { var m = list.filter(function (q) { return q.squad === p.squad; }); if (!m.some(function (q) { return q.leader; })) m[0].leader = true; seenSq[p.squad] = 1; } });
    blindStep(dt, ctx);
    squadRoles(dt, ctx); // 2026-11-29 (P2, P3): who suppresses, who goes round
    list.slice().forEach(function (p) { if (p.mode !== 'dead') updatePirate(p, dt, ctx); });
    radioBlips(); radioRun(); // 2026-11-24: walkie-talkies
    list.forEach(function (p) { if (p.squad && p.mode === 'alerted' && squads[p.squad]) squads[p.squad].seen = env.t; });
    // Effects
    tracers.forEach(function (tr) { if (tr.t > 0) { tr.t -= dt; if (tr.t <= 0) tr.line.visible = false; } });
    sparks.forEach(function (sp) {
      if (sp.t <= 0) return;
      sp.t -= dt; sp.vy -= 9 * dt; var m = sp.mesh;
      m.position.x += sp.vx * dt; m.position.y = Math.max(0.02, m.position.y + sp.vy * dt); m.position.z += sp.vz * dt;
      if (sp.t <= 0) m.visible = false;
    });
    var fl = null; list.forEach(function (p) { if (p.flashT > 0 && (!fl || p.flashT > fl.flashT)) fl = p; });
    if (fl) { var mp = muzzlePos(fl); muzzleLight.position.copy(mp); muzzleLight.intensity = CONFIG.gunFeel.pirateFlash.light * Math.min(1, fl.flashT / P().light.muzzle.time); } else muzzleLight.intensity = 0;
    if (corpses.some(function (c) { return c.ttl != null; })) corpses = corpses.filter(function (c) { // The Circle: bodies taken away after bot.corpseTime s
      if (c.ttl == null || (c.ttl -= dt) > 0) return true;
      scene.remove(c.model); if (c.box) Loot.removeBox(c.box); return false;
    });
    poseAll(dt, ctx);
    flashlightLights(ctx);
    if (showDebug) debugDraw(ctx);
  }

  // 2026-11-20 (A1, pirate-look-build-plan.md): the point a Pirate looks at (world, y = height), or null (its idle glances only).
  // During a spot reaction: where you were when it spoke. A fight: its target (you: your chest; where it last saw you once it lost
  // sight), or while its meter fills on it; investigating, searching or hunting: the last noise, for look.noiseLook s. Not at a container, a door, smoking or climbing.
  function lookPoint(p, ctx) {
    var L = P().look, pl = ctx.player;
    if (p.spotT != null && p.spotT < L.spot.time && p.spotAt) return p.spotAt;
    if (p.mode === 'dead' || p.act || p.smoke || p.climb) return null;
    if (p.lrSpared && (p.lrStopT > 0 || p.lrSees)) return { x: pl.x, y: Player.eyeHeight(pl) - L.chest, z: pl.z }; // 2026-11-28: acknowledging your low ready
    if (p.target && (p.mode === 'alerted' || (p.meter > 0.05 && p.loseT < 1))) { // fighting it, or still noticing it (not a stale target)
      var a = actorByKey(p.target);
      if (a === pl) return p.loseT < 0.3 || !p.lastSeen ? { x: pl.x, y: Player.eyeHeight(pl) - L.chest, z: pl.z } : { x: p.lastSeen.x, y: Player.eyeHeight(pl) - L.chest, z: p.lastSeen.z };
      if (a && a.hp > 0) return list.indexOf(a) >= 0 ? { x: a.x, y: eyeY(a) - 0.5, z: a.z } : { x: a.x, y: (a.y || 0) + 0.3, z: a.z };
    }
    if ((p.mode === 'investigate' || p.mode === 'search' || p.mode === 'hunt') && p.noisePos && p.noiseT < L.noiseLook) return { x: p.noisePos.x, y: eyeY(p), z: p.noisePos.z };
    return null;
  }

  // 2026-11-30: its reload for PirateAnim (opts.reload: s into it, its length; a shell-by-shell reload per shell). Drawn for the guns in PirateAnim.DEFAULTS.handle.reload
  function reloadAnim(p) {
    var w = p.w, wd = p.wd; if (!w || !wd || !(w.reloading > 0)) return null;
    var len = wd.reloadMode === 'shell' ? wd.shellTime : wd.reloadTime; if (!(len > 0)) return null;
    return { t: Math.max(0, len - w.reloading), len: len };
  }
  function poseAll(dt, ctx) {
    var C = P(), t = (clockT += dt);
    list.forEach(function (p) {
      var m = p.model; m.position.set(p.x, p.y || 0, p.z); m.rotation.y = p.yaw; // F3: p.y off the floor while climbing a shaft
      var T = C.types[p.type];
      var body = m.userData.body; if (body) body.scale.y = 1 - 0.38 * p.crouchAmt - ((C.tactics.coverCrouch || {}).extraSquash || 0) * (p.lowAmt || 0); // 2026-11-19: lower behind cover
      p.animSteps = false;
      if (m.userData.anim && modelOn()) {
        var cw = (T.crouched && !p.cb) || p.erratic === 'cower' || coverLow(p), lowNow = coverLow(p); // 2026-11-19: crouched behind cover, not the aim pose
        // 2026-11-20 cover moves (R942, R943): drop into cover, a look only, stand up to fire over low cover
        var CMv = C.tactics.coverMoves || {}, inCover = p.tactic === 'cover' && p.mode === 'alerted' && p.cover && p.moving < 0.2;
        var covSt = entryLook(p) && p.moving < 0.2 ? 'coverPeek' : !inCover ? null : p.sub === 'look' && p.lookIn ? 'coverPeek' : p.sub === 'peek' && p.cover.over && !p.peekIn ? 'coverRise' : lowNow || p.sub === 'return' || p.sub === 'move' || (p.sub === 'peek' && !p.peekIn) ? 'coverDuck' : null; // move's last tick / return / a peek's first tick: no aim-pose flash between walking and the duck
        var st = p.mode === 'dead' ? 'dead' : p.hurtT > 0 ? 'hit' : p.swingT > 0 ? 'melee' : p.fireAnimT > 0 ? 'fire' : p.act === 'cutDoor' ? 'cutDoor' : p.act === 'pryDoor' ? 'pryDoor' : p.act === 'openDoor' ? 'openDoor' : p.act === 'loot' ? 'loot'
          : covSt ? covSt
          : p.mode === 'alerted' && p.moving < 0.2 && p.target && !lowNow ? 'aim' : p.moving > 0.2 ? (p.gait === 'sprint' ? 'sprint' : (cw || p.gait === 'crouch') ? 'crouchWalk' : 'walk') : cw ? 'crouchIdle' : 'idle';
        var peekEye = null, lean = 0;
        if (st === 'coverPeek' && entryLook(p)) { var EL = p.ov.e.lookAt; lean = Math.max(-1, Math.min(1, EL.dx * Math.cos(p.yaw) - EL.dz * Math.sin(p.yaw))); } // 2026-11-29: the doorway lean
        else if (st === 'coverPeek' && p.coverLook === 'over' && p.cover.top != null) peekEye = p.cover.top - (p.y || 0) + (CMv.lookClear || 0.1); // its eyes just over the top
        else if (st === 'coverPeek' && p.cover.look) lean = Math.max(-1, Math.min(1, p.cover.look.dx * Math.cos(p.yaw) - p.cover.look.dz * Math.sin(p.yaw))); // + = its left
        var prog = st === 'melee' ? 1 - p.swingT / C.contact.swingTime : st === 'coverRise' ? Math.min(1, p.subT / (CMv.rise || 0.3)) : p.actProgress;
        // 2026-11-20 (A1): head, torso and aim follow what it looks at; (A2) the spot reaction; (V2) the goggles show its alert
        var LK = C.look, spotOn = p.spotT != null && p.spotT < LK.spot.time, lp = LK.on ? lookPoint(p, ctx) : null;
        var la = lp ? PirateLook.angles(LK, p.x, eyeY(p), p.z, p.yaw, lp.x, lp.y, lp.z) : { yaw: 0, pitch: 0 }, lr = spotOn ? LK.snapRate : LK.rate;
        p.lookYawS = PirateLook.ease(p.lookYawS || 0, la.yaw, lr, dt); p.aimPitchS = PirateLook.ease(p.aimPitchS || 0, la.pitch, lr, dt);
        if (p.spotT != null) p.spotT += dt;
        if (LK.glow && LK.glow.on) {
          if (p.flareT != null) p.flareT += dt;
          var calm = isMerc(p) && mercCalm(p) && p.erratic !== 'rampage', gl = PirateLook.glow(LK.glow, calm ? p.voiceMeter : p.meter, !calm && p.mode === 'alerted', p.flareT);
          p.glowS = p.flareT != null && p.flareT < LK.glow.flareTime || p.glowS == null ? gl : PirateLook.ease(p.glowS, gl, LK.glow.rate, dt);
          PirateModel.setGlow(m, p.glowS);
        }
        var AKr = ((CONFIG.trust.lowReady || {}).ack || {}).rate || 6; // 2026-11-28: the low-ready acknowledgement, eased
        p.lrAckK = PirateLook.ease(p.lrAckK || 0, p.lrSpared && p.lrAckT > 0 ? 1 : 0, AKr, dt);
        p.animSteps = st === 'walk' || st === 'crouchWalk' || st === 'sprint'; // 2026-11-28: else the timer gives its steps (updatePirate)
        var ev = PirateAnim.animate(m, st, t, dt, { lowAck: p.lrAckK, overLean: st === 'coverPeek' && p.coverLook === 'over' ? p.lookLean || 0 : 0, speed: p.moving, aimPitch: p.aimPitchS, lookYaw: p.lookYawS, spot: spotOn ? { t: p.spotT, kind: p.spotKind } : null, fireRate: C.shooting.fireRate[p.weaponId] || 0.3, progress: prog, shotAgo: p.lastShotAt != null ? env.t - p.lastShotAt : null, reload: reloadAnim(p), cigLift: SmokeRules.pirateHand(p.smoke, CONFIG.smoking.candy && CONFIG.smoking.candy.pirateHand), peekEye: peekEye, lean: lean }) || [];
        if (p.smoke || m.userData.cig) Smoking.pirateView(m, p.mode === 'dead' ? null : p.smoke, dt); // R430: the cigarette at its lips
        ev.forEach(function (e) {
          if (e.type === 'footstep') footstep(p, ctx);
          else if (e.type === 'cutSpark') spark(p.x + Math.sin(p.yaw) * 0.8, 1.1, p.z + Math.cos(p.yaw) * 0.8);
          // 'shot': the game fires from its own timer (fireAt); 'deathThud': see die()
        });
      }
      if (p.marker) { p.marker.visible = showDebug; p.marker.position.set(p.x, 2.2 + Math.sin(t * 3) * 0.05, p.z); p.marker.material = basic(STATE_COL[p.mode] || 0xffffff); }
    });
    // Dead Pirates fall over (PirateAnim 'dead') for a few seconds, then stay where they landed
    corpses.forEach(function (c) {
      if (c.fallT == null || c.fallT < 0 || c.fallT > C.deathAnimTime) return;
      c.fallT += dt;
      if (c.turn) { var tk = Math.min(1, c.fallT / C.deathTurnTime); c.model.rotation.y = c.yaw0 + c.turn * tk * tk * (3 - 2 * tk); } // 2026-11-18: turning away from the hit as it falls
      (PirateAnim.animate(c.model, 'dead', t, dt, { speed: 0, aimPitch: 0, lookYaw: 0, fireRate: 0, front: c.front }) || []).forEach(function (e) {
        if (e.type === 'deathThud') Sfx.from(c.p, 25).thunk(); // TODO: a Pirate death sound
      });
    });
  }

  // Pirate flashlights light the world: the nearest ones to the player get a real spot light (CONFIG.pirates.flashlightPool); the rest still count in detection
  function flashlightLights(ctx) {
    var F = CONFIG.look.flashlight, pl = ctx.player, lit = list.filter(function (p) { return p.flashlight; });
    lit.sort(function (a, b) { return dist2(a.x, a.z, pl.x, pl.z) - dist2(b.x, b.z, pl.x, pl.z); });
    spots.forEach(function (sl, i) {
      var p = lit[i];
      if (!p) { sl.intensity = 0; return; }
      var lp = p.model.userData.lamp, pos = new THREE.Vector3(), fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
      if (lp) { p.model.updateMatrixWorld(true); lp.getWorldPosition(pos); } else pos.set(p.x + fx * 0.3, 1.2, p.z + fz * 0.3);
      sl.position.copy(pos); sl.target.position.set(pos.x + fx * 10, 0.2, pos.z + fz * 10); sl.target.updateMatrixWorld();
      sl.intensity = F.intensity * P().flashlightIntensity; sl.distance = F.distance; sl.angle = F.angle * (F.glow || 1); // glow: soft edge, drawn light only
    });
  }

  // ---------------------------------------------------------------- debug overlay
  function label(p) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 80;
    var tex = new THREE.CanvasTexture(cv), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(2.4, 0.75, 1); sp.renderOrder = 999; sp.userData = { cv: cv, tex: tex };
    return sp;
  }
  function debugDraw(ctx) {
    var C = P(), D = C.detect;
    list.forEach(function (p) {
      if (!p.label) { p.label = label(p); scene.add(p.label); }
      p.label.visible = true; p.label.position.set(p.x, C.debug.labelHeight, p.z);
      var txt = p.cb ? botLabel(p) : p.type.toUpperCase() + (isMerc(p) ? ' ' + moodOf(p) : '') + (p.squad ? (p.leader ? ' (lead)' : ' (sq)') : '') + '|' + p.mode + (p.gait ? ' ' + p.gait : '') + '|meter ' + p.meter.toFixed(2) + ' light ' + p.light.toFixed(2) + '|hp ' + Math.round(p.hp) + ' ' + (p.target || '-');
      if (txt !== p.dbgKey) {
        p.dbgKey = txt; var cx = p.label.userData.cv.getContext('2d'), parts = txt.split('|');
        cx.clearRect(0, 0, 256, 80); cx.fillStyle = 'rgba(0,0,0,0.6)'; cx.fillRect(0, 0, 256, 80);
        cx.font = 'bold 18px monospace'; cx.fillStyle = '#' + ('000000' + (STATE_COL[p.mode] || 0xffffff).toString(16)).slice(-6);
        parts.forEach(function (s, i) { cx.fillText(s, 6, 22 + i * 24); });
        cx.fillStyle = '#ff3030'; cx.fillRect(6, 72, Math.max(0, 244 * p.meter), 6);
        p.label.userData.tex.needsUpdate = true;
      }
      // Sight cone on the floor
      if (!p.cone) {
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 3), 3));
        p.cone = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: 0xffd040 })); p.cone.frustumCulled = false; scene.add(p.cone);
      }
      var half = D.coneHalfDeg * Math.PI / 180, a = p.cone.geometry.attributes.position, len = Math.min(C.debug.coneLength, D.sightRange);
      a.setXYZ(0, p.x, 0.06, p.z);
      for (var i = 0; i <= 24; i++) { var ang = p.yaw - half + (2 * half) * i / 24; a.setXYZ(i + 1, p.x + Math.sin(ang) * len, 0.06, p.z + Math.cos(ang) * len); }
      a.needsUpdate = true; p.cone.visible = true; p.cone.material.color.setHex(p.meter >= 1 ? 0xff3030 : 0xffd040);
      // Path: to the steer point, then the goal
      if (!p.pathLine) {
        var g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
        p.pathLine = new THREE.Line(g2, new THREE.LineBasicMaterial({ color: 0x40ff80 })); p.pathLine.frustumCulled = false; scene.add(p.pathLine);
      }
      var pa = p.pathLine.geometry.attributes.position, sp = p.steerPt && !p.steerPt.fail ? p.steerPt : null, gl = p.goal || { x: p.x, z: p.z };
      pa.setXYZ(0, p.x, 0.1, p.z); pa.setXYZ(1, sp ? sp.x : gl.x, 0.1, sp ? sp.z : gl.z); pa.setXYZ(2, gl.x, 0.1, gl.z); pa.needsUpdate = true; p.pathLine.visible = true;
      if (p.cb) botTargetLine(p);
    });
  }
  function setDebug(on) {
    showDebug = !!on;
    list.forEach(function (p) { if (p.label) p.label.visible = showDebug; if (p.cone) p.cone.visible = showDebug; if (p.pathLine) p.pathLine.visible = showDebug; if (p.marker) p.marker.visible = showDebug; if (p.tgtLine) p.tgtLine.visible = false; });
  }

  function info(t) {
    var C = P(), units = PirateSpawn.units(C, list);
    return 'pirates ' + list.length + ' (units ' + units + '/' + C.maxAlive + ')' + (C.test ? ' TEST' : '') + '  next in ' + (spawnSt ? Math.max(0, spawnSt.next - t).toFixed(0) : '-') + ' s' +
      '\nlast   ' + (lastSpawn || '-') + '\nspawned ' + stats.spawned + '  killed ' + stats.deaths;
  }
  function state() {
    return list.map(function (p) {
      return { smart: smartType(p) ? { ov: p.ov ? p.ov.kind + (p.ov.ph ? ':' + p.ov.ph : '') + (p.ov.in ? ':in' : '') : null, coverWall: p.cover ? !!p.cover.wall : null, roll: p.lastRoll || null, approaching: p.approachT != null && p.approachT < 5, entries: p.entries || 0, waits: p.waits || 0, ambushes: p.ambushes || 0, warnPending: p.warnShotT != null, react: +(p.reactNeed || 0).toFixed(2) } : null,
        id: p.id, type: p.type, mode: p.mode, gait: p.gait, mood: moodOf(p), grudge: !!p.grudge, lowReady: p.lrSt ? p.lrSt.phase || 'watch' : null, lowAck: +(p.lrAckK || 0).toFixed(2), rPhase: p.rPhase || null, armourHp: p.armourHp, weapon: p.weaponId, crouchHold: !!p.crouchHold, tactic: p.tactic || null, sub: p.sub || null, coverLow: coverLow(p), coverLook: p.coverLook || null, lookIn: !!p.lookIn, lookAmt: +(p.lookAmt || 0).toFixed(2), coverOver: p.cover ? !!p.cover.over : null, coverAt: p.cover ? p.cover.stand : null, truce: +(p.truceT || 0).toFixed(1), smoking: p.smoke ? p.smoke.state : null, cigs: carried(p).filter(function (it) { return it.item === 'cigarette'; }).reduce(function (n, it) { return n + it.count; }, 0), x: +p.x.toFixed(2), z: +p.z.toFixed(2), space: p.space, hp: Math.round(p.hp), meter: +p.meter.toFixed(2), light: +p.light.toFixed(2),
        target: p.target, goal: p.goal ? { x: +p.goal.x.toFixed(1), z: +p.goal.z.toFixed(1) } : null, squad: p.squad, leader: p.leader, weapon: p.weaponId, mag: p.w.mag, flashlight: p.flashlight,
        loot: InvRules.usedCells(p.inv) + '/' + p.inv.cols * p.inv.rows, items: carried(p).map(function (o) { return o.kind + ':' + (o.weapon || o.family || o.unique || o.item || o.cat); }), act: p.act, wantFire: p.wantFire, hunting: p.hunting, tactic: p.tactic, sub: p.sub, retreat: p.retreat,
        erratic: p.erratic || null, lock: p.lock ? { phase: p.lock.phase, t: +p.lock.t.toFixed(1), door: p.lock.door ? p.lock.door.id : null } : null, entryDoor: p.entryDoor || null, space: p.space,
        patrol: p.patrol ? p.patrol.ids.join(' ') + ' @' + p.patrol.i : null, guard: !!(P().types[p.type] || {}).guard, // 2026-11-26 guards
        rGoal: p.rGoal ? (p.rGoal.kind === 'stash' ? 'stash:' + p.rGoal.spot.id : 'zone:' + p.rGoal.room.id) : null, // 2026-11-20 the Rogue's trip
        rDone: p.rDone ? { spots: Object.keys(p.rDone.spots), rooms: Object.keys(p.rDone.rooms) } : null, doorKey: p.doorKey ? (p.doorKey.unique || 'L' + p.doorKey.level) : null };
    });
  }

  Object.keys(pick).forEach(function (k) { pick[k] = timed('pick.' + k, pick[k]); }); updatePirate = timed('updatePirate', updatePirate); buildView = timed('buildView', buildView); separate = timed('separate', separate); weaponStep = timed('weaponStep', weaponStep); lungeStep = timed('lungeStep', lungeStep); rogueWatch = timed('rogueWatch', rogueWatch); moveToward = timed('moveToward', moveToward); // 2026-11-20 debug timing (off unless Pirates.prof(true))
  return {
    plated: function (p, part) { return !!(p && p.armourHp > 0 && !(part === 'head' && CONFIG.armour.headshotsIgnore)); }, // 2026-11-18: would this hit land on its plate (sparks, no blood)
    shiftIn: shiftIn, followRide: followRide, // F4
    lightAt: function (x, z) { return +lightAt(x, z).toFixed(3); }, // 2026-11-28 debug (shot-out lamps): the light a Pirate sees at (x, z), as of the last update
    spotting: function () { return list.some(function (p) { return p.meter >= 1 && p.target === 'player'; }); }, // 2026-11-22: a Pirate has you spotted (stands you up from a seat, R1293)
    // 2026-11-28 debug: Pirate i (default 0) turns to you with a full meter, as if it just spotted you: Pirates.spotTest()
    spotTest: function (i) { var p = list[i || 0], pl = env.ctx && env.ctx.player; if (!p || !pl) return null; p.yaw = Math.atan2(pl.x - p.x, pl.z - p.z); p.meter = 1; p.target = 'player'; p.lastSeen = { x: pl.x, z: pl.z }; p.loseT = 0; return p.id; },
    init: init, reset: reset, clear: clearAlive, clearAll: clearAll, update: update, hear: hear, hit: hit, targets: targets, flash: flash,
    // 2026-11-20 debug: play line key (CONFIG.pirates.voice.lines) from Pirate i (or 3 m in front of you with no Pirate): Pirates.say('heyYou')
    // 2026-11-23 debug: play a next-door noise ('drop' | 'bump' | 'reload') from Pirate i, or 6 m in front of you: Pirates.nearbyTest('drop')
    nearbyTest: function (kind, i) { var pl = env.ctx && env.ctx.player, q = list[i || 0] || (pl ? { x: pl.x - Math.sin(pl.yaw || 0) * 6, z: pl.z - Math.cos(pl.yaw || 0) * 6 } : null); if (!q) return null; var at = { x: q.x, z: q.z, spaces: q.space ? [q.space] : undefined }, R = P().nearby.range; if (kind === 'bump') Sfx.from(at, R).bump(1); else if (kind === 'mutter') { var N2 = P().nearby, f2 = N2.mutter.files[0]; Sfx.from(at, R).pirateVoice(f2, N2.mutter.style, 1, PirateNearby.clip((N2.mutter.clips || {})[f2], N2.mutter.maxLen, Math.random)); } else if (kind === 'reload') Sfx.from(at, R).reloadAway('ballistic', P().nearby.reloadGap); else Sfx.from(at, R).clatter(1); return kind || 'drop'; },
    // 2026-11-24 debug: walkies. Pirates.radioTest('blip') plays the Rogue blip from every Rogue (or every Pirate with no Rogue);
    // 'call': Pirate i (default 0) calls you in to the others as if it spotted you (any map). Pirates.radioStats() -> counts
    radioTest: function (kind, i) {
      var R = P().radio; if (!R) return null;
      if (kind === 'call') { var p = list[i || 0]; if (!p || !env.ctx) return null; var g = radioG.last; radioG.last = null; var keep = R.callout.maps; R.callout.maps = [MapPick.current()]; p.radioSt = {}; radioStep(p, 0, env.ctx, null, true); R.callout.maps = keep; if (radioG.last == null) radioG.last = g; return stats.lastRadio || null; }
      var rs = list.filter(function (q) { return q.mode !== 'dead' && PirateBrain.isRogue(P(), q.type); }); if (!rs.length) rs = list.filter(function (q) { return q.mode !== 'dead'; });
      var ds = PirateRadio.delays(rs.length, R.blips.spread, Math.random); rs.forEach(function (q, j) { radioLater(env.t + ds[j], function () { radioSound(q, 'blip'); }); }); return rs.length;
    },
    radioStats: function () { return { counts: stats.radio || {}, last: stats.lastRadio || null, next: radioG.next, queued: radioQ.length }; },
    nearbyStats: function () { return { counts: stats.nearby || {}, last: stats.lastNearby || null }; },
    say: function (key, i) { var L = P().voice.lines[key]; if (!L) return Object.keys(P().voice.lines); var pl = env.ctx && env.ctx.player, q = list[i || 0] || (pl ? { x: pl.x - Math.sin(pl.yaw || 0) * 3, z: pl.z - Math.cos(pl.yaw || 0) * 3, type: 'test' } : null); if (q) say(q, { key: key, text: L.text, file: L.file, style: L.style }); return L.text + ' (' + L.style + ', ' + L.file + ')'; },
    stun: function (p, t) { if (p && p.hp > 0) p.stunT = Math.max(p.stunT || 0, t); },
    // 2026-11-29 Nail Gun (R2007 "Stun creatures, slow Pirates"): speed x factor for t s; a new hit restarts it, never adds up
    slow: function (p, t, factor) { if (p && p.hp > 0) { p.nailSlowT = Math.max(p.nailSlowT || 0, t); p.nailSlowF = factor; } }, // 2026-11-17 Shock Rounds (a new hit restarts, never adds up)
    // 2026-11-20 debug: what the local walk sees for Pirate i heading to (tx, tz): the first prop in the way, the grid path, solids near
    prof: function (on) { if (on === true) PROF = {}; else if (on === false) PROF = null; var o = {}; for (var k in PROF || {}) o[k] = [+PROF[k][0].toFixed(1), PROF[k][1], +PROF[k][2].toFixed(1)]; return o; },
    // 2026-11-24 debug: the ambush room pick with fastLookups on and off, from n random spots (a Pirate's room centre, a threat in another)
    roomPickCheck: function (n) {
      var S = LEVEL.spaces.filter(function (s) { return s.kind !== 'airlock' && s.kind !== 'elevator'; }), C = P(), was = C.fastLookups, bad = 0, found = 0, tf = 0, ts = 0, ex = [];
      if (!env.obst) return null;
      for (var i = 0; i < (n || 20); i++) {
        var a = S[Math.floor(Math.random() * S.length)], b = S[Math.floor(Math.random() * S.length)], ca = SpaceShape.centre(a), cb = SpaceShape.centre(b);
        var p = { x: ca.x, z: ca.z, space: a.id }, thr = { x: cb.x, z: cb.z };
        C.fastLookups = true; var t0 = performance.now(), f = chooseRoom(p, thr); tf += performance.now() - t0;
        C.fastLookups = false; t0 = performance.now(); var s = chooseRoom(p, thr); ts += performance.now() - t0;
        if (f !== s) { bad++; if (ex.length < 3) ex.push([a.id, b.id, f, s]); } if (s) found++;
      }
      C.fastLookups = was;
      return { picks: n || 20, found: found, differ: bad, fastMs: +(tf / (n || 20)).toFixed(2), slowMs: +(ts / (n || 20)).toFixed(2), examples: ex };
    },
    navProbe: function (i, tx, tz) {
      var p = list[i || 0]; if (!p) return null;
      var r = P().radius, fy = p.y || 0, keep = p.gpath; p.gpath = null;
      var way = gridWay(p, tx, tz), G = p.gpath; p.gpath = keep;
      var bl = firstBlocker(p.x, p.z, tx, tz, r + 0.05);
      var near = env.solids.filter(function (b) { return b.maxX > Math.min(p.x, tx) - 3 && b.minX < Math.max(p.x, tx) + 3 && b.maxZ > Math.min(p.z, tz) - 3 && b.minZ < Math.max(p.z, tz) + 3 && PropRules.blocks(b, fy, 0.05, true); })
        .map(function (b) { return [+b.minX.toFixed(2), +b.maxX.toFixed(2), +b.minZ.toFixed(2), +b.maxZ.toFixed(2), +(b.minY || 0).toFixed(2), +(b.maxY || b.top || 0).toFixed(2), b.mat || b.kind || '']; });
      return { at: [p.x, p.z], way: way, pts: G ? G.pts.length : null, path: G ? G.pts.map(function (q) { return [+q.x.toFixed(2), +q.z.toFixed(2)]; }) : null, blocker: bl ? [bl.minX, bl.maxX, bl.minZ, bl.maxZ] : null, near: near };
    },
    circleSpawn: circleSpawn, circleBots: function () { return list.filter(function (p) { return p.cb; }); }, // 2026-11-30 The Circle C2
    tip: tip, // D8 (2026-11-27): the Intensity Director's tip-offs
    spawn: spawn, spawnNow: spawnNow, squadState: function () { return squads; }, setDebug: setDebug, info: info, state: state,
    // R353: every trap reacts to Pirates. One body per living Pirate for Hazards.update: { x, z, r, crouch (0/1), speed, top (head height), at (noise origin) }
    trapBodies: function () {
      var C = P();
      return list.filter(function (p) { return p.hp > 0; }).map(function (p) {
        var T = C.types[p.type], crouch = (T.crouched && !p.cb) || p.gait === 'crouch' || p.erratic === 'cower' || p.crouchHold || coverLow(p) ? 1 : 0;
        return { x: p.x, z: p.z, r: p.radius || C.radius, crouch: crouch, speed: p.moving || 0, top: eyeY(p) + 0.2, at: { x: p.x, z: p.z, spaces: [p.space], pirate: p } };
      });
    },
    actors: function () { return list; }, all: function () { return list; }, corpses: function () { return corpses; },
    blockers: function () { return list.map(function (p) { return { x: p.x, z: p.z, r: p.radius }; }); },
    spawnState: function () { return spawnSt; }, stats: function () { return stats; },
    // 2026-11-29 (P1 to P6, P10, P11): the pressure state; setThreat(v) sets the threat level (checks)
    pressure: function () { if (!press) return null; return { threat: +press.threat.level.toFixed(3), stats: press.stats, slots: Object.keys(press.slots).filter(function (k) { return env.t - press.slots[k] <= ((PRc() || {}).cap || {}).hold; }).length,
      pushes: list.reduce(function (n, p) { return n + (p.pushes || 0); }, 0), squads: Object.keys(squads).map(function (k) { var q = squads[k]; return { id: k, pincer: q.pincerId, sup: q.supId, nextPincer: q.nextPincer != null ? +(q.nextPincer - env.t).toFixed(1) : null, supNext: q.supNext != null ? +(q.supNext - env.t).toFixed(1) : null, roles: q.rolesDbg || null }; }) }; },
    // 2026-11-29 (P2 check): Pirate i fires `n` suppressing shots at where you stand (aimY over that floor); returns the hits and damage on you
    suppressTest: function (i, n) {
      var p = list[i || 0], ctx = env.ctx, pl = ctx && ctx.player, PR = PRc(); if (!p || !pl || !PR) return null;
      var h0 = stats.shotHits || 0, d0 = stats.dmgToYou || 0, fired = 0, pt = suppressPoint(p, pl);
      p.yaw = Math.atan2(pl.x - p.x, pl.z - p.z);
      for (var k = 0; k < (n || 10); k++) { p.w.cooldown = 0; p.w.reloading = 0; if (p.w.mag <= 0) p.w.mag = 99; if (fireAt(p, pt, 0, ctx, { loose: true })) fired++; }
      return { fired: fired, hits: (stats.shotHits || 0) - h0, dmg: +((stats.dmgToYou || 0) - d0).toFixed(1), weapon: p.weaponId, eye: +Player.eyeHeight(pl).toFixed(2), aimY: +pt.y.toFixed(2) };
    },
    setThreat: function (v) { if (press) press.threat.level = Math.max(0, Math.min(1, +v || 0)); return press && press.threat.level; },
    // 2026-11-18 tests: what a standing Pirate at (x, z) facing yaw sees of you: 'body', 'head' (leaned out) or null
    seesPlayerFrom: function (x, z, yaw) { return env.ctx ? seePlayer({ x: x, z: z, yaw: yaw, y: 0, crouchAmt: 0 }, env.ctx.player) : null; },
    sightClear: function (ax, ay, az, bx, by, bz) { return sightClear(ax, ay, az, bx, by, bz); }, // 2026-11-19 debug and checks: a clear 3D line through the props and walls
    isWeaponNoise: function (kind) { return !!WEAPON_NOISE[kind]; },
    // Debug / tests: force the next spawn due now
    spawnDueNow: function () { if (spawnSt) spawnSt.next = 0; },
    // Debug / tests (2026-11-17): make a Pirate erratic now ('rampage' | 'flee' | 'cower'; null = rolled from its type)
    makeErratic: function (p, kind) { if (p && p.hp > 0) setErratic(p, kind || PirateBrain.erraticKind(P(), p.type, Math.random)); return p && p.erratic; }
  };
})();
