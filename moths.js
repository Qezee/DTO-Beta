// Moths in the game (milestone M3, 2026-11-17). Design: brief v1.45 section 4, Moths (R528 to R561); plan
// ../moth-build-plan.md. Brain: rules/moth.js (MothRules). Model: models/moth-model.js. Motion: anim/moth-anim.js.
// Numbers: CONFIG.moths.rules (R) and CONFIG.moths.rules.game (G).
//
// Each Moth: a brain (MothRules state), a position, a wall spot it rests on or flies to, and a model.
//   resting    on its wall spot (MothAnim.onWall), pose 'rest'
//   wandering / returning / fleeing   flying to a wall spot (open doorways only), pose 'fly'
//   drawn      flying to its light's hover point, pose 'fly'
//   swarming   chasing its hover point (in your beam, round a flare or lamp), pose 'swarm', facing the light
//   eaten      snatched by a Centipede: held in its jaws (Centipedes poses it), gone when the snatch ends; dead: a burst of dust, gone (no loot)
// Wall spots: along every wall of each Moth zone space (BluuPrints tick box, space.moth), not in doorways, one Moth a spot.
// What the game passes each frame (ctx): player, view (unit look direction), passable, seen(x, y, z), los(ax..bz), noSpawn.
var Moths = (function () {
  var V3 = THREE.Vector3;
  var scene = null, list = [], nextId = 1, mats = null, spots = null, spawner = null, started = false, env = null, debugOn = false;
  var bursts = [], stats = { spawned: 0, killed: 0, eaten: 0, swatted: 0 };
  function R() { return CONFIG.moths.rules; }
  function G() { return CONFIG.moths.rules.game; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function WT() { return CONFIG.level.wallThickness + 0.01; }   // walls are drawn this far inside a space's bounds: the wall's face

  function init(sc) { scene = sc; }

  // 2026-11-24 performance: one Moth built as make() builds it, in the scene for the run start's warm-up only (game.js
  // creatureProbes): its shaders (every light and shadow variant) and textures are ready before the first one shows or is lit.
  // Built once and kept, so its shaders stay. CONFIG.look.warmCreatures.
  var probe = null;
  function warmProbes(on, at) {
    if (!on) { if (probe && probe.parent) probe.parent.remove(probe); return 0; }
    if (!scene) return 0;
    if (!probe) { if (!mats) mats = MothModel.mats(); probe = MothModel.make(CONFIG.moths.model.look, { mats: mats, headDetail: G().headDetail, lite: G().lite }); probe.userData.warmProbe = true; }
    probe.visible = true; probe.position.set(at ? at.x : 0, at ? at.y || 0 : 0, at ? at.z : 0); scene.add(probe);
    return 1;
  }
  function reset() { clear(); spots = null; spawner = MothRules.spawnCreate(R()); started = false; stats = { spawned: 0, killed: 0, eaten: 0, swatted: 0 }; }
  function removeModel(m) {
    if (m.model.parent) m.model.parent.remove(m.model);
    m.model.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });   // the materials are shared
    if (m.spot && m.spot.taken === m.id) m.spot.taken = null;
  }
  function clear() { list.forEach(removeModel); list = []; bursts.forEach(function (b) { b.update(99); }); bursts = []; if (spots) spots.forEach(function (s) { s.taken = null; }); }

  // ---- The level ----
  function spaceAt(x, z) { return LevelGraph.spaceAt(LEVEL, x, z); }
  function spaceById(id) { for (var i = 0; i < LEVEL.spaces.length; i++) if (LEVEL.spaces[i].id === id) return LEVEL.spaces[i]; return null; }
  function zoneOf(sp) { return sp ? (sp.group || sp.splitOf || sp.id) : null; }
  function doorW(d) { return d.w || CONFIG.doors.width; }
  function doorTop(d) { var a = spaceById(d.a), b = spaceById(d.b), h = Math.min(a ? a.h : 99, b ? b.h : 99); return d.seam ? h : Math.min(d.h || CONFIG.doors.height, h); }
  // A doorway near (x, z) within reach of its plane (and its width + pad), or null
  function nearDoor(x, z, reach, pad) {
    for (var i = 0; i < LEVEL.doors.length; i++) {
      var d = LEVEL.doors[i]; if (!d.a || !d.b) continue;
      var along = d.axis === 'x' ? x - d.x : z - d.z, lat = d.axis === 'x' ? z - d.z : x - d.x;
      if (Math.abs(along) <= reach && Math.abs(lat) <= doorW(d) / 2 + (pad || 0)) return d;
    }
    return null;
  }
  // Wall spots of every Moth zone space: { x, y, z, nx, nz (into the room), space, zone, taken }
  function zoneSpots() {
    if (spots) return spots;
    spots = [];
    var Gc = G(), st = Gc.spotStep, out = 0.15;
    LEVEL.spaces.forEach(function (sp) {
      if (!sp.moth) return;
      var fy = -(sp.sink || 0), top = Math.min(fy + Gc.spotHeight[1], sp.h - 0.3), lo = Math.min(fy + Gc.spotHeight[0], top); // 2026-11-20: heights from a sunk room's floor
      SpaceShape.edges(sp).forEach(function (e) { // 2026-11-18: every wall of the outline, slanted ones too
        var nx = e.nx, nz = e.nz, ux = (e.bx - e.ax) / e.len, uz = (e.bz - e.az) / e.len;
        for (var a = 0.6; a <= e.len - 0.6 + 1e-6; a += st) {
          var x = e.ax + ux * a, z = e.az + uz * a;
          if (spaceAt(x - nx * out, z - nz * out)) continue;                // a seam to another piece, not a wall
          if (nearDoor(x, z, 0.3, 0.4)) continue;                           // a doorway
          spots.push({ x: x + nx * WT(), y: lo + Math.random() * (top - lo), z: z + nz * WT(), nx: nx, nz: nz, space: sp.id, zone: zoneOf(sp), taken: null });
        }
      });
    });
    return spots;
  }

  // ---- Making one ----
  function make(at, state, zone) {
    if (!mats) mats = MothModel.mats();
    var model = MothModel.make(CONFIG.moths.model.look, { mats: mats, headDetail: G().headDetail, lite: G().lite });
    model.userData.hostile = true; scene.add(model); // 2026-11-21: Apex Sight outline
    var s = MothRules.create(R(), Math.random, zone);
    var m = { id: 'm' + (nextId++), s: s, model: model, pos: new V3(at.x, at.y, at.z), vel: new V3(), seed: Math.random() * 10, t: Math.random() * 10,
      spot: null, goal: null, route: null, routeT: 0, sightT: Math.random() * G().sightEvery, lights: [], retryT: 0, prev: s.state, hit: false,
      light: null, space: (spaceAt(at.x, at.z) || {}).id || null };
    if (state && state !== 'resting') { s.state = state; m.prev = state; }
    list.push(m); stats.spawned++;
    return m;
  }
  function takeSpot(m, spot) {
    if (m.spot && m.spot.taken === m.id) m.spot.taken = null;
    m.spot = spot || null; if (spot) spot.taken = m.id;
  }
  function restAt(m, spot) {
    takeSpot(m, spot); m.pos.set(spot.x, spot.y, spot.z); m.space = spot.space;
  }
  // New Moth resting on a free spot
  function spawnOn(spot) { var m = make(spot, 'resting', spot.zone); restAt(m, spot); pose(m, 0); return m; }

  // ---- Choosing a wall ----
  function reachable(m, sp) {
    var here = spaceAt(m.pos.x, m.pos.z) || spaceById(m.space);
    return !!here && NavRules.route(LEVEL, here.id, sp.space, env ? env.passable : null) !== null;
  }
  // kind: 'near' (the nearest free spot of its zone), 'random' (another free spot of its zone), 'away' (far from p)
  function chooseSpot(m, kind, p) {
    var all = zoneSpots().filter(function (q) { return (!q.taken || q.taken === m.id) && q !== m.spot; });
    var own = all.filter(function (q) { return q.zone === m.s.zone; });
    var pool = own.filter(function (q) { return reachable(m, q); });
    if (!pool.length) pool = all.filter(function (q) { return reachable(m, q); });   // its zone is shut off: any Moth zone it can reach
    if (!pool.length) pool = wallsHere(m);                                          // none: a wall of the space it is in
    if (!pool.length) return null;
    if (kind === 'random') return pool[Math.floor(Math.random() * pool.length)];
    var best = null, bv = 0;
    pool.forEach(function (q) {
      var d = Math.hypot(q.x - m.pos.x, q.z - m.pos.z), v = kind === 'away' && p ? -Math.hypot(q.x - p.x, q.z - p.z) + 0.3 * d : d;
      if (!best || v < bv) { best = q; bv = v; }
    });
    return best;
  }
  // Spots on the walls of the space it is in (used when no Moth zone can be reached); made on the fly, not kept
  function wallsHere(m) {
    var sp = spaceAt(m.pos.x, m.pos.z) || spaceById(m.space); if (!sp) return [];
    var out = [], y = clamp(m.pos.y, 1.3 - (sp.sink || 0), sp.h - 0.3), ok = function (x, z, nx, nz) { if (!spaceAt(x - nx * 0.15, z - nz * 0.15) && !nearDoor(x, z, 0.3, 0.4)) out.push({ x: x + nx * WT(), y: y, z: z + nz * WT(), nx: nx, nz: nz, space: sp.id, zone: zoneOf(sp), taken: null, temp: true }); };
    SpaceShape.edges(sp).forEach(function (e) { // the nearest point of each wall, 0.6 m from its ends (2026-11-18: slanted walls too)
      if (e.len < 1.2) return;
      var ux = (e.bx - e.ax) / e.len, uz = (e.bz - e.az) / e.len, a = clamp((m.pos.x - e.ax) * ux + (m.pos.z - e.az) * uz, 0.6, e.len - 0.6);
      ok(e.ax + ux * a, e.az + uz * a, e.nx, e.nz);
    });
    return out;
  }

  // Where it flies to before it lands on a spot: just off the wall (flying keeps G.wallMargin from walls)
  var landV = new V3();
  function landing(spot) { var mg = G().wallMargin; return landV.set(spot.x + spot.nx * mg, spot.y, spot.z + spot.nz * mg); }
  // ---- Flying ----
  // Toward goal { x, y, z } at speed v, through open doorways only. Returns the distance left (Infinity: no way there)
  function fly(m, dt, goal, v) {
    var Gc = G(), here = spaceAt(m.pos.x, m.pos.z) || spaceById(m.space), there = spaceAt(goal.x, goal.z) || (goal.space && spaceById(goal.space));
    if (!here || !there) return Infinity;
    m.space = here.id;
    m.routeT -= dt;
    if (!m.route || m.routeT <= 0 || m.routeTo !== there.id || m.routeFrom !== here.id) {
      m.route = NavRules.route(LEVEL, here.id, there.id, env.passable); m.routeT = 0.5; m.routeTo = there.id; m.routeFrom = here.id;
    }
    if (m.route === null) return Infinity;
    var wx = goal.x, wy = goal.y, wz = goal.z, door = m.route[0] || null;
    if (door) {
      var other = door.a === here.id ? door.b : door.a;
      var along = door.axis === 'x' ? m.pos.x - door.x : m.pos.z - door.z, lat = door.axis === 'x' ? m.pos.z - door.z : m.pos.x - door.x;
      var through = Math.abs(along) < 0.5 && Math.abs(lat) < doorW(door) / 2 - 0.15;
      var tp = NavRules.doorSidePoint(LEVEL, door, through ? other : here.id, 0.6);
      wx = tp.x; wz = tp.z; wy = Math.min(clamp(goal.y, Gc.cruiseY[0], Gc.cruiseY[1]), doorTop(door) - 0.35);
    }
    var dx = wx - m.pos.x, dy = wy - m.pos.y, dz = wz - m.pos.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    var stp = Math.min(v * dt, d);
    if (d > 1e-6) {
      var ux = dx / d, uy = dy / d, uz = dz / d;
      // 2026-11-23 (Laurent): it weaves instead of flying a straight line (rules.weave), so Moths on the same way spread apart
      var W = R().weave;
      if (W && d > 0.05) {
        var fade = clamp(d / W.fadeIn, 0, 1), sd = m.seed || 0, f1 = W.hz[0] + (W.hz[1] - W.hz[0]) * ((sd * 0.37) % 1), f2 = W.hz[0] + (W.hz[1] - W.hz[0]) * ((sd * 0.71 + 0.5) % 1);
        var ws = fade * W.side * (0.7 * Math.sin(2 * Math.PI * f1 * m.t + sd * 5.3) + 0.3 * Math.sin(2 * Math.PI * f2 * 2.3 * m.t + sd)), wu = fade * W.up * Math.sin(2 * Math.PI * f2 * m.t + sd * 2.9);
        var hl = Math.sqrt(ux * ux + uz * uz), sx = hl > 1e-4 ? -uz / hl : 1, sz = hl > 1e-4 ? ux / hl : 0;   // sideways, level
        ux += sx * ws; uz += sz * ws; uy += wu;
        var ul = Math.sqrt(ux * ux + uy * uy + uz * uz); ux /= ul; uy /= ul; uz /= ul;
      }
      m.vel.set(ux * v, uy * v, uz * v); m.pos.x += ux * stp; m.pos.y += uy * stp; m.pos.z += uz * stp;
    }
    keepIn(m);
    return door ? d + 1 : d;
  }
  // Off the walls, the floor and the ceiling (not while in a doorway)
  function keepIn(m) {
    var sp = spaceAt(m.pos.x, m.pos.z) || spaceById(m.space); if (!sp) return;
    var mg = WT() + G().wallMargin, dr = nearDoor(m.pos.x, m.pos.z, 0.8, -0.1);
    if (!dr) { var cq = SpaceShape.clamp(sp, m.pos.x, m.pos.z, mg); m.pos.x = cq.x; m.pos.z = cq.z; }
    var top = dr ? doorTop(dr) - 0.2 : sp.h - 0.15;
    m.pos.y = clamp(m.pos.y, 0.3, top);
  }
  // Astropods: keep at least R.podClear away (they go round, R542)
  function avoidPods(m) {
    if (typeof Astropods === 'undefined') return;
    var C0 = R();
    Astropods.all().forEach(function (p) {
      if (!(p.hp > 0)) return;
      var py = 0.4 * (p.body || p.size || 1), dx = m.pos.x - p.x, dy = m.pos.y - py, dz = m.pos.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (!MothRules.tooNearPod(C0, d) || d < 1e-4) return;
      var push = C0.podClear - d; m.pos.x += dx / d * push; m.pos.y += Math.max(0, dy / d * push); m.pos.z += dz / d * push;
    });
  }

  // ---- What it sees: lights and fires ----
  function lightsFor(m, ctx) {
    var C0 = R(), out = [], pl = ctx.player, p = m.pos;
    // Resting: look from a little off the wall (from the wall's surface the line of sight starts inside the wall's box)
    if (m.s.state === 'resting' && m.spot) p = { x: m.spot.x + m.spot.nx * 0.25, y: m.spot.y, z: m.spot.z + m.spot.nz * 0.25 };
    function add(id, kind, x, y, z, extra) {
      var dx = x - p.x, dy = y - p.y, dz = z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > C0.sightRange) return;
      var L = { id: id, kind: kind, dist: d, clear: ctx.los(p.x, p.y, p.z, x, y, z), x: x, y: y, z: z };
      for (var k in extra) L[k] = extra[k];
      out.push(L);
    }
    // Your flashlight (Night Vision shows no beam: never listed, R560)
    var bm = Look.beam();
    if (bm.level > 0 && pl.hp > 0) {
      var ey = Player.eyeHeight(pl), V = ctx.view, fl = Math.hypot(V.x, V.z) || 1;
      add('player', 'player', pl.x, ey, pl.z, { fx: V.x / fl, fz: V.z / fl, half: Math.min(1.2, CONFIG.look.flashlight.angle * (bm.width || 1)) });
    }
    // 2026-11-20 (R935, R937): your PER4M pulls calm ones within its range, through walls (R934)
    (ctx.smoke || []).forEach(function (f) {
      if (f.type !== 'pull' || f.who !== 'player') return;
      var ey = Player.eyeHeight(pl), d = Math.hypot(pl.x - p.x, ey - p.y, pl.z - p.z);
      if (d <= f.r) out.push({ id: 'smoke:player', kind: 'smoke', dist: d, clear: true, range: f.r, x: pl.x, y: ey, z: pl.z });
    });
    // Lit ship lamps (Moth zone lamps never are, R559)
    Look.lamps().forEach(function (l) { if (l.on && l.level > 0) add('lamp:' + l.id, 'lamp', l.x, l.y - 0.15, l.z); });
    // Flares (a flare stuck on an Astropod moves with it)
    (Weapons.flares() || []).forEach(function (f, i) { add('flare:' + i + ':' + Math.round(f.x * 10) + ':' + Math.round(f.z * 10), 'flare', f.x, f.onPod ? 0.6 : 0.3, f.z); });
    // Pirates' flashlights
    if (typeof Pirates !== 'undefined') Pirates.all().forEach(function (q) {
      if (!q.flashlight || !(q.hp > 0) || q.mode === 'dead') return;
      add('pirate:' + q.id, 'pirate', q.x, 1.45, q.z, { fx: Math.sin(q.yaw), fz: Math.cos(q.yaw), half: CONFIG.look.flashlight.angle, pirate: q });
    });
    return out;
  }
  // 2026-11-20 (R937): the centre of the cigarette smoke circle it is in, with a clear line from the smoke (R934), or null
  function smokeRepelFor(m, ctx) {
    var F = CONFIG.smoking && CONFIG.smoking.field; if (!F || !ctx.smoke || !ctx.smoke.length) return null;
    var p = m.s.state === 'resting' && m.spot ? { x: m.spot.x + m.spot.nx * 0.25, y: m.spot.y, z: m.spot.z + m.spot.nz * 0.25 } : m.pos;
    var f = SmokeRules.repelAt(ctx.smoke, p.x, p.z, 0, F.wallsBlock && ctx.los ? function (q) { return ctx.los(q.x, q.y, q.z, p.x, p.y, p.z); } : null);
    return f ? { x: f.x, z: f.z } : null;
  }
  // Open flames: fire patches, the Torch's flame (yours and a Pirate's); distance from the Moth to the flame's edge
  function firesFor(m, ctx) {
    var out = [], p = m.pos, Gc = G();
    (Weapons.fireZones() || []).forEach(function (f, i) { out.push({ id: 'fire:' + Math.round(f.x * 10) + ':' + Math.round(f.z * 10), dist: Math.max(0, Math.hypot(p.x - f.x, p.y - (f.y || 0), p.z - f.z) - f.r), x: f.x, z: f.z }); });
    var pl = ctx.player;
    if (Weapons.flaming && Weapons.flaming()) {
      var fx = pl.x + ctx.view.x * Gc.torchFlame, fz = pl.z + ctx.view.z * Gc.torchFlame;
      out.push({ id: 'torch:player', dist: Math.hypot(p.x - fx, p.z - fz), x: fx, z: fz });
    }
    if (typeof Pirates !== 'undefined') Pirates.all().forEach(function (q) {
      if (q.weaponId !== 'torchPirate' || !(q.hp > 0) || !(q.fireAnimT > 0)) return;
      var qx = q.x + Math.sin(q.yaw) * Gc.torchFlame, qz = q.z + Math.cos(q.yaw) * Gc.torchFlame;
      out.push({ id: 'torch:' + q.id, dist: Math.hypot(p.x - qx, p.z - qz), x: qx, z: qz });
    });
    return out;
  }
  // Within reach of a Centipede's head while it is up on a ceiling or wall and not already eating one (R549).
  // Returns that Centipede (the nearest) or null; it then plays the snatch (Centipedes.snatch) and holds the Moth.
  function centipedeNear(m) {
    if (typeof Centipedes === 'undefined') return null;
    var C0 = R(), cl = Centipedes.list(), best = null, bd = Infinity;
    for (var i = 0; i < cl.length; i++) {
      var c = cl[i]; if (!Centipedes.canSnatch(c)) continue;
      var d = c.model.userData.head.position.distanceTo(m.pos);
      if (MothRules.inReach(C0, d, true) && d < bd) { best = c; bd = d; }
    }
    return best;
  }

  // ---- One frame ----
  function update(dt, ctx) {
    env = ctx;
    var C0 = R(), Gc = G(), pl = ctx.player;
    if (!scene) return;
    // Run start: 4 to 6 on the walls of each Moth zone (R535)
    if (!started) {
      started = true;
      var byZone = {};
      zoneSpots().forEach(function (q) { (byZone[q.zone] = byZone[q.zone] || []).push(q); });
      Object.keys(byZone).forEach(function (z) {
        var free = byZone[z].slice(), n = Math.min(free.length, MothRules.startCount(C0, Math.random));
        for (var k = 0; k < n && list.length < C0.spawn.cap; k++) spawnOn(free.splice(Math.floor(Math.random() * free.length), 1)[0]);
      });
    }
    // About one more a minute, up to 12 alive, on a wall out of your sight at least 10 m away (R535)
    if (!ctx.noSpawn && MothRules.spawnStep(C0, spawner, dt, alive())) {
      var cand = zoneSpots().filter(function (q) { return !q.taken; }).map(function (q) { return { x: q.x, z: q.z, zone: q.zone, visible: !!(ctx.seen && ctx.seen(q.x, q.y, q.z)), spot: q }; });
      var pick = MothRules.pickSpot(C0, cand, pl.x, pl.z, Math.random);
      if (pick) { spawnOn(pick.spot); if (debugOn) console.log('[moth] respawn in ' + pick.zone); }
    }
    for (var i = list.length - 1; i >= 0; i--) {
      var m = list[i];
      m.t += dt;
      // Held in a Centipede's jaws (the Centipede poses it): gone once the snatch is over
      if (m.heldBy) { if (!m.heldBy.snatch || m.heldBy.snatch.moth !== m) { removeModel(m); list.splice(i, 1); } continue; }
      m.sightT -= dt;
      if (m.sightT <= 0) { m.sightT = Gc.sightEvery; m.lights = lightsFor(m, ctx); }
      else m.lights.forEach(function (L) { if (L.kind === 'smoke') { L.x = pl.x; L.z = pl.z; L.y = Player.eyeHeight(pl); } L.dist = Math.hypot(L.x - m.pos.x, L.y - m.pos.y, L.z - m.pos.z); if (L.kind === 'player') { L.x = pl.x; L.z = pl.z; var V = ctx.view, fl = Math.hypot(V.x, V.z) || 1; L.fx = V.x / fl; L.fz = V.z / fl; } });
      var onWall = !!(m.spot && (m.s.state === 'returning' || m.s.state === 'wandering') && m.pos.distanceTo(landing(m.spot)) < Gc.reachSpot);
      var cn = centipedeNear(m);
      var inp = { lights: m.lights, fires: firesFor(m, ctx), centipedeNear: !!cn, onWall: onWall, smokeRepel: smokeRepelFor(m, ctx) }; // 2026-11-20 the smoke field
      var ev = MothRules.step(m.s, C0, dt, inp, Math.random);
      if (m.s.state !== m.prev) { enter(m, m.s.state, ev, inp); m.prev = m.s.state; }
      if (m.s.state === 'eaten') {
        stats.eaten++; m.s.swarmingPlayer = false; m.s.swarmingPirate = null;
        if (m.spot && m.spot.taken === m.id) m.spot.taken = null;
        if (cn && Centipedes.snatch(cn, m)) { m.heldBy = cn; m.flapN = null; if (debugOn) console.log('[moth ' + m.id + '] snatched by ' + cn.id); }
        else { removeModel(m); list.splice(i, 1); }
        continue;
      }
      move(m, dt, ctx);
      pose(m, dt, ctx);
      flap(m, dt);
    }
    flapBudget = Math.max(0, flapBudget - dt * G().sound.maxFlapsPerSec);
    pirateSwats(dt);
    bursts = bursts.filter(function (b) { return b.update(dt); });
  }
  function alive() { return list.length; }
  function enter(m, st, ev, inp) {
    m.fb = null; m.face = false; m.close = 0; m.wig = 0; if (st !== 'swarming') m.entry = null;   // the face cycle starts over (2026-11-21)
    if (st === 'swarming') m.fv = m.vel.clone();   // carries on its flight in smoothly
    if (debugOn) console.log('[moth ' + m.id + '] ' + m.prev + ' -> ' + st + (m.s.light ? ' (' + m.s.light.id + ')' : ''));
    if (st === 'resting') { if (m.spot) restAt(m, m.spot); return; }
    if (m.prev === 'resting') m.pos.addScaledVector(new V3(m.spot ? m.spot.nx : 0, 0, m.spot ? m.spot.nz : 0), 0.12); // off the wall
    if (st === 'drawn' || st === 'swarming') { takeSpot(m, null); return; }
    if (st === 'returning') takeSpot(m, chooseSpot(m, 'near'));
    else if (st === 'wandering') takeSpot(m, ev.some(function (e) { return e.away; }) && inp.smokeRepel ? chooseSpot(m, 'away', inp.smokeRepel) : chooseSpot(m, 'random')); // away: from the smoke (2026-11-20)
    else if (st === 'fleeing') { var f = null; inp.fires.forEach(function (q) { if (!f || q.dist < f.dist) f = q; }); takeSpot(m, chooseSpot(m, 'away', f)); }
    m.retryT = G().retry;
  }
  function move(m, dt, ctx) {
    var C0 = R(), Gc = G(), st = m.s.state;
    m.face = false;
    if (st === 'resting') { m.vel.set(0, 0, 0); return; }
    if (st === 'returning' || st === 'wandering' || st === 'fleeing') {
      if (!m.spot) { m.retryT -= dt; if (m.retryT <= 0) { m.retryT = Gc.retry; takeSpot(m, chooseSpot(m, st === 'wandering' ? 'random' : 'near')); } return; }
      var v = st === 'fleeing' ? C0.dartSpeed : st === 'wandering' ? C0.wander.speed : C0.speed;
      if (fly(m, dt, landing(m.spot), v) === Infinity) { takeSpot(m, null); m.retryT = Gc.retry; }
    } else if (st === 'drawn' || st === 'swarming') {
      var L = findLight(m); if (!L) return;
      m.light = L;
      var hp = MothRules.hoverPoint(C0, m.s, L);
      // smoke (a PER4M, 2026-11-20): kept in your room too, like your flashlight's swarm
      if (L.kind === 'player' || L.kind === 'smoke') { var sp = spaceAt(ctx.player.x, ctx.player.z); if (sp) { var mg = WT() + Gc.wallMargin + 0.1; var cq = SpaceShape.clamp(sp, hp.x, hp.z, mg); hp.x = cq.x; hp.z = cq.z; hp.y = clamp(hp.y, 0.5 - (sp.sink || 0), sp.h - 0.2); } }
      if (st === 'drawn') fly(m, dt, L.kind === 'player' && Gc.face && Gc.face.on ? entryPoint(m, ctx) : hp, C0.dartSpeed);   // 2026-11-21: comes in from out of view
      else if (L.kind === 'player' && Gc.face && Gc.face.on) faceMove(m, dt, ctx, L);   // 2026-11-21: in your face, then panic
      else {
        // Keep up as you turn: chase the hover spot hard, flitting round it (R537); never closer than 1 m to you (R541)
        var j = MothAnim.hover(m.t, m.seed); hp.x += j.x; hp.y += j.y; hp.z += j.z;
        var k = 1 - Math.exp(-Gc.follow * dt), dx = (hp.x - m.pos.x) * k, dy = (hp.y - m.pos.y) * k, dz = (hp.z - m.pos.z) * k, d = Math.sqrt(dx * dx + dy * dy + dz * dz), cap = Gc.followMax * dt;
        if (d > cap) { dx *= cap / d; dy *= cap / d; dz *= cap / d; }
        m.pos.x += dx; m.pos.y += dy; m.pos.z += dz; m.vel.set(dx / Math.max(dt, 1e-4), dy / Math.max(dt, 1e-4), dz / Math.max(dt, 1e-4));
        keepIn(m);
        if (L.kind === 'player') {
          var ey = Player.eyeHeight(ctx.player), ex = m.pos.x - ctx.player.x, ez = m.pos.z - ctx.player.z, eyd = m.pos.y - ey, ed = Math.sqrt(ex * ex + eyd * eyd + ez * ez);
          if (ed < C0.hover.player.min && ed > 1e-4) { var sc = C0.hover.player.min / ed; m.pos.x = ctx.player.x + ex * sc; m.pos.y = ey + eyd * sc; m.pos.z = ctx.player.z + ez * sc; }
        }
      }
    }
    avoidPods(m);
    apart(m, dt);
  }
  // 2026-11-23 (Laurent): flying Moths keep a little room between them (rules.apart), sliding off gently instead of passing through
  function apart(m, dt) {
    var A = R().apart; if (!A || m.s.state === 'resting') return;
    var mx = 0, my = 0, mz = 0, n = 0;
    for (var i = 0; i < list.length; i++) {
      var o = list[i]; if (o === m || o.heldBy || o.s.state === 'resting') continue;
      var dx = m.pos.x - o.pos.x, dy = m.pos.y - o.pos.y, dz = m.pos.z - o.pos.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= A.clear * A.clear) continue;
      var d = Math.sqrt(d2); if (d < 1e-4) { dx = Math.sin(m.seed * 9 + i); dz = Math.cos(m.seed * 9 + i); dy = 0; d = 1; }
      var w = (A.clear - Math.min(d, A.clear)) / A.clear; mx += dx / d * w; my += dy / d * w; mz += dz / d * w; n++;
    }
    if (!n) return;
    var l = Math.sqrt(mx * mx + my * my + mz * mz); if (l < 1e-6) return;
    var step = A.speed * dt * Math.min(1, l);
    m.pos.x += mx / l * step; m.pos.y += my / l * step; m.pos.z += mz / l * step;
    keepIn(m);
    if (m.fb) m.fb.copy(m.pos);   // in your face: its steered body follows the slide
  }
  // ---- 2026-11-21 (Laurent, second pass): in from out of view, hover in your face, off out of view (rules.game.face) ----
  // Phases (m.fz.mode): 'in' flying to its spot in front of your face (it starts out of view: 'drawn' brings it to an
  // off-view point first, see entryPoint), 'hover' there for hoverTime with a soft side to side sway, 'out' flying to a
  // random point out of your view, 'away' resting there for awayTime, then 'in' again. Smooth: it steers a velocity.
  function rr(a) { return a[0] + Math.random() * (a[1] - a[0]); }
  var fV = new V3(), rV = new V3(), uV = new V3(), tgt = new V3(), want = new V3();
  function viewBasis(ctx) {
    fV.set(ctx.view.x, ctx.view.y || 0, ctx.view.z); if (fV.lengthSq() < 1e-8) fV.set(0, 0, -1); fV.normalize();
    rV.set(-fV.z, 0, fV.x); if (rV.lengthSq() < 1e-8) rV.set(1, 0, 0); rV.normalize();
    uV.crossVectors(rV, fV).normalize();
  }
  // A random off-view direction for this Moth: angle a off your view line, b round it (sides and above, never the floor)
  function pickOff(F) {
    var b = Math.random() < 0.7 ? (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.2 : Math.PI / 2 + (Math.random() - 0.5) * 1.4;
    return { a: rr(F.offAngle) * Math.PI / 180, b: b, d: rr(F.offDist) };
  }
  // That direction as a point now (follows your view), kept in your room
  function offPoint(o, ctx, out) {
    var pl = ctx.player, ey = Player.eyeHeight(pl), ca = Math.cos(o.a), sa = Math.sin(o.a), cb = Math.cos(o.b), sb = Math.sin(o.b);
    out.set(pl.x, ey, pl.z).addScaledVector(fV, ca * o.d).addScaledVector(rV, sa * cb * o.d).addScaledVector(uV, sa * sb * o.d);
    var sp = spaceAt(pl.x, pl.z);
    if (sp) { var cq = SpaceShape.clamp(sp, out.x, out.z, WT() + G().wallMargin); out.x = cq.x; out.z = cq.z; out.y = clamp(out.y, 0.5 - (sp.sink || 0), sp.h - 0.25); }
    return out;
  }
  // While 'drawn' by your flashlight: where it flies to first (out of view, beside or above you), not up the beam
  function entryPoint(m, ctx) {
    if (!m.entry) m.entry = pickOff(G().face);
    viewBasis(ctx);
    return offPoint(m.entry, ctx, new V3());
  }
  function steerTo(m, dt, p, cap, F) {
    var dx = p.x - m.fb.x, dy = p.y - m.fb.y, dz = p.z - m.fb.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), v = Math.min(cap, d * F.arrive);
    if (d > 1e-5) want.set(dx / d * v, dy / d * v, dz / d * v); else want.set(0, 0, 0);
    m.fv.lerp(want, 1 - Math.exp(-F.steer * dt));
    m.fb.addScaledVector(m.fv, dt);
    return d;
  }
  function faceMove(m, dt, ctx, L) {
    var F = G().face, FA = CONFIG.moths.anim.face, pl = ctx.player, ey = Player.eyeHeight(pl), s = m.s;
    viewBasis(ctx);
    if (!m.fb) {
      m.fb = m.pos.clone(); m.fv = m.fv || new V3(); m.fz = { mode: 'in', t: 0, off: null }; m.close = m.close || 0;
      // Already in your view when it starts (it came from in front of you): it slips out of view first, then comes in
      var qx = m.pos.x - pl.x, qy = m.pos.y - ey, qz = m.pos.z - pl.z, ql = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1;
      if ((qx * fV.x + qy * fV.y + qz * fV.z) / ql > Math.cos(F.inView * Math.PI / 180)) { m.fz.mode = 'out'; m.fz.off = pickOff(F); }
    }
    var z = m.fz; z.t -= dt;
    if (z.mode === 'in' || z.mode === 'hover') {
      // Its spot in front of your face, in the beam, with a soft side to side sway once it hovers
      var off = F.spread * (L.half || 0.5), d = F.near;
      tgt.set(pl.x, ey, pl.z).addScaledVector(fV, d).addScaledVector(rV, Math.tan(s.side * off) * d).addScaledVector(uV, Math.tan(s.up * off) * d);
      if (z.mode === 'hover') {
        var w = 2 * Math.PI * F.swayHz * m.t + m.seed * 3;
        tgt.addScaledVector(rV, F.sway * (0.75 * Math.sin(w) + 0.25 * Math.sin(w * 1.73 + 1.1))).addScaledVector(uV, F.bob * Math.sin(w * 1.4 + m.seed));
      }
      var dd = steerTo(m, dt, tgt, z.mode === 'in' ? F.speed : F.hoverSpeed, F);
      if (z.mode === 'in' && dd < 0.12) { z.mode = 'hover'; z.t = rr(F.hoverTime); }
      else if (z.mode === 'hover' && z.t <= 0) { z.mode = 'out'; z.off = pickOff(F); }
    } else {
      offPoint(z.off, ctx, tgt);
      var de = steerTo(m, dt, tgt, F.speed, F);
      if (z.mode === 'out' && de < 0.3) { z.mode = 'away'; z.t = rr(F.awayTime); }
      else if (z.mode === 'away' && z.t <= 0) z.mode = 'in';
    }
    // Never inside your head
    var ex = m.fb.x - pl.x, eyd = m.fb.y - ey, ez = m.fb.z - pl.z, ed = Math.sqrt(ex * ex + eyd * eyd + ez * ez);
    if (ed < F.min) { if (ed < 1e-4) { ex = fV.x; eyd = fV.y; ez = fV.z; ed = 1; } var sc = F.min / ed; m.fb.set(pl.x + ex * sc, ey + eyd * sc, pl.z + ez * sc); ed = F.min; }
    m.pos.copy(m.fb); keepIn(m); m.fb.copy(m.pos);
    // Closeness (0 at 1.5 m, 1 at face.near) sets the wing speed; it banks into its sideways drift
    var cl = clamp((FA.far - ed) / Math.max(0.01, FA.far - F.near), 0, 1);
    m.close += (cl - m.close) * (1 - Math.exp(-5 * dt));
    var side = m.fv.dot(rV);
    m.wig += (clamp(side / Math.max(0.1, F.hoverSpeed * 0.5), -1, 1) - (m.wig || 0)) * (1 - Math.exp(-6 * dt));
    m.vel.copy(m.fv);
    m.face = true;
  }
  function findLight(m) { var id = m.s.light && m.s.light.id; for (var i = 0; i < m.lights.length; i++) if (m.lights[i].id === id) return m.lights[i]; return m.light && m.light.id === id ? m.light : null; }

  // ---- Drawing ----
  var tmpA = new V3(), tmpB = new V3(), tmpN = new V3();
  // Wing cycles counted here, so the beat can speed up at your face without the wings jumping (2026-11-21)
  var poseO = { cyc: 0, amp: null };
  function wingStep(m, dt) {
    var A = CONFIG.moths.anim, st = m.s.state, f = st === 'swarming' && m.light ? A.swarmBeat : A.flyBeat, amp = null;
    if (m.face) {
      var FA = A.face, c = m.close || 0;
      f = A.swarmBeat + (FA.beatNear - A.swarmBeat) * c;
      amp = A.swarmAmp + (FA.ampNear - A.swarmAmp) * c;
    }
    if (m.wingCyc == null) m.wingCyc = f * m.t;
    m.wingCyc += f * (dt || 0); m.beat = f;
    poseO.cyc = m.wingCyc; poseO.amp = amp;
    return poseO;
  }
  function pose(m, dt) {
    var st = m.s.state, mdl = m.model, o = wingStep(m, dt);
    if (st === 'resting' && m.spot) {
      MothAnim.pose(mdl, 'rest', m.t, m.seed);
      MothAnim.onWall(mdl, tmpA.set(m.spot.x, m.spot.y, m.spot.z), tmpN.set(m.spot.nx, 0, m.spot.nz));
      return;
    }
    // 2026-11-21: coming in or flying off it flies (faces where it goes); in your face it hangs facing the light
    var flying = m.face && m.fz && m.fz.mode !== 'hover' && m.vel.lengthSq() > 0.6 * 0.6;
    if (st === 'swarming' && m.light && !flying) {
      MothAnim.pose(mdl, 'swarm', m.t, m.seed, o);
      mdl.position.copy(m.pos);
      MothAnim.face(mdl, m.pos, tmpB.set(m.light.x, 0, m.light.z));
      if (m.face) mdl.rotateZ(-CONFIG.moths.anim.face.roll * (m.wig || 0));   // banks into its side to side drift
      return;
    }
    MothAnim.pose(mdl, 'fly', m.t, m.seed, o);
    mdl.position.copy(m.pos);
    if (m.vel.x * m.vel.x + m.vel.z * m.vel.z > 1e-4) MothAnim.face(mdl, m.pos, tmpB.set(m.pos.x + m.vel.x, 0, m.pos.z + m.vel.z));
  }

  // ---- M4 sound (R538, R540): the wing flap, one per beat, on the downstroke of the drawn wings ----
  // MothAnim beats the wings with sin(2 pi f t + seed * 1.7): the downstroke is fastest where that crosses zero going
  // down, so a flap plays each time f t + seed * 1.7 / (2 pi) - 0.5 passes a whole number. Heard by you only: it goes to
  // Sfx alone, never to the Astropods' hearing. flapBudget: the voice cap (CONFIG.moths.rules.game.sound.maxFlapsPerSec).
  var flapBudget = 0, heard = { mothFlap: 0, skipped: 0 };
  function flap(m, dt) {
    var st = m.s.state, S = G().sound;
    m.flapGap = (m.flapGap || 0) - dt;
    if (st === 'resting' || st === 'dead' || st === 'eaten') { m.flapN = null; return; }
    var A = CONFIG.moths.anim, f = m.beat || (st === 'swarming' && m.light ? A.swarmBeat : A.flyBeat);
    var n = Math.floor((m.wingCyc != null ? m.wingCyc : f * m.t) + (m.seed || 0) * 1.7 / (2 * Math.PI) - 0.5);
    if (m.flapN === n) return;
    var first = m.flapN == null; m.flapN = n;
    if (first || m.flapGap > 0 || typeof Sfx === 'undefined' || !env || !env.player) return;
    m.flapGap = S.minGap;
    var pl = env.player, p = m.model.position, ey = Player.eyeHeight(pl);
    if (Math.hypot(p.x - pl.x, p.y - ey, p.z - pl.z) > S.flapRange) return;
    if (flapBudget >= S.maxFlapsPerSec * 0.25) { heard.skipped++; return; }   // a leaky bucket a quarter second deep
    flapBudget += 1; heard.mothFlap++;
    Sfx.from({ x: p.x, z: p.z }, S.flapRange).mothFlap(1, f);
  }

  // ---- Hits: any hit kills (R539) ----
  function kill(m, how) {
    var ev = [];
    if (!MothRules.kill(m.s, ev, how)) return false;
    bursts.push(MothAnim.dust(scene, m.model.position.clone(), m.model.userData.dust, m.model.userData.wingspan)); // R545: dust, no loot (R544)
    removeModel(m);
    var i = list.indexOf(m); if (i >= 0) list.splice(i, 1);
    stats.killed++;
    if (debugOn) console.log('[moth ' + m.id + '] killed (' + how + ')');
    return true;
  }
  function bodyAt(m) { return m.heldBy ? FAR : m.s.state === 'resting' ? m.model.position : m.pos; }   // a Moth in a Centipede's jaws can't be hit
  var FAR = { x: 1e6, y: 1e6, z: 1e6 };
  // A round (or the flame stream, or a thrown item's path) from o along unit d for dist m: every Moth on it dies, it flies on (R551)
  function ray(o, d, dist, how) {
    var ps = list.map(bodyAt), hits = MothRules.rayHits(R(), o, d, dist, ps), dead = hits.map(function (i) { return list[i]; });
    dead.forEach(function (m) { kill(m, how || 'round'); });
    return dead.length;
  }
  // A thrown item's step from a to b
  function segment(a, b, how) {
    var dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return L < 1e-6 ? 0 : ray(a, { x: dx / L, y: dy / L, z: dz / L }, L, how || 'thrown');
  }
  // A melee swing: from o, centred on yaw, reach m, arc degrees (R539: one swing can kill several)
  function swing(o, yaw, reach, arcDeg) {
    var ps = list.map(bodyAt), hits = MothRules.swingHits(R(), o, yaw, reach, arcDeg, ps), dead = hits.map(function (i) { return list[i]; });
    dead.forEach(function (m) { kill(m, 'melee'); });
    return dead.length;
  }
  // Pirates swat the Moths swarming them, one about every 1.2 s, and keep fighting (R550, R561)
  function pirateSwats(dt) {
    if (typeof Pirates === 'undefined') return;
    var C0 = R();
    Pirates.all().forEach(function (q) {
      if (!(q.hp > 0)) return;
      var near = list.filter(function (m) { return m.s.swarmingPirate === 'pirate:' + q.id; }), dists = near.map(function (m) { return Math.hypot(m.pos.x - q.x, m.pos.y - 1.45, m.pos.z - q.z); });
      var n = dists.filter(function (d) { return d <= C0.pirateSwat.range; }).length;
      q._mothSwat = q._mothSwat || MothRules.swatCreate();
      if (!MothRules.swatStep(C0, q._mothSwat, dt, n)) return;
      var k = MothRules.swatPick(C0, dists); if (k < 0) return;
      if (!(q.swingT > 0)) q.swingT = CONFIG.pirates.contact.swingTime;   // the gun-butt shove pose
      if (kill(near[k], 'swat')) stats.swatted++;
    });
  }

  // ---- What the game reads ----
  function swarmingPlayer() { return MothRules.countSwarming(list.map(function (m) { return m.s; })); }
  function drain() { return MothRules.drain(R(), swarmingPlayer()); }
  function state() {
    return list.map(function (m) {
      return { id: m.id, state: m.s.state, zone: m.s.zone, light: m.s.light ? m.s.light.id : null, x: +m.pos.x.toFixed(2), y: +m.pos.y.toFixed(2), z: +m.pos.z.toFixed(2),
        spot: m.spot ? [+m.spot.x.toFixed(2), +m.spot.y.toFixed(2), +m.spot.z.toFixed(2)] : null,
        face: m.face ? m.fz.mode : null, close: m.face ? +m.close.toFixed(2) : null, beat: m.beat ? +m.beat.toFixed(1) : null };
    });
  }
  function info() {
    var z = zoneSpots().length, by = {};
    list.forEach(function (m) { by[m.s.state] = (by[m.s.state] || 0) + 1; });
    return 'Moths ' + list.length + '/' + R().spawn.cap + '  ' + Object.keys(by).map(function (k) { return k + ' ' + by[k]; }).join(', ') +
      '  drain x' + drain().toFixed(1) + '  next in ' + Math.max(0, spawner ? spawner.t : 0).toFixed(0) + ' s  wall spots ' + z + (z ? '' : ' (no Moth zones on this map)') +
      '  killed ' + stats.killed + ' eaten ' + stats.eaten + ' swatted ' + stats.swatted;
  }
  // Debug: n Moths 3 to 5 m ahead of you, flying (your light draws them; without one they look for a wall)
  function spawnSwarm(pl, n) {
    n = n || G().swarmDebug;
    var fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), sp0 = spaceAt(pl.x, pl.z), made = [];
    for (var i = 0; i < n; i++) {
      var d = 3 + Math.random() * 2, x = pl.x + fx * d + (Math.random() - 0.5) * 1.5, z = pl.z + fz * d + (Math.random() - 0.5) * 1.5;
      if (!spaceAt(x, z)) { x = pl.x + fx; z = pl.z + fz; }
      var sp = spaceAt(x, z) || sp0, zone = zoneOf(sp);
      var nearest = zoneSpots()[0]; if (!sp || !sp.moth) zone = nearest ? nearest.zone : zone;
      var m = make({ x: x, y: 1.6 + Math.random() * 0.4, z: z }, 'returning', zone);
      m.retryT = 0; made.push(m);
    }
    started = true;
    return made;
  }

  return { warmProbes: warmProbes, init: init, reset: reset, clear: clear, update: update, ray: ray, segment: segment, swing: swing, kill: kill,
    swarmingPlayer: swarmingPlayer, drain: drain, state: state, info: info, spawnSwarm: spawnSwarm, zoneSpots: zoneSpots,
    list: function () { return list; }, stats: function () { return stats; }, heard: function () { return heard; }, setDebug: function (on) { debugOn = on; },
    spawnDueNow: function () { if (spawner) spawner.t = 0; } };
})();
