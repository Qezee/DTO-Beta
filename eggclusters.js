// Egg Clusters in the game (milestone E3, 2026-11-19). Design: brief v2.14 section 4, Centipedes, Egg Clusters
// (R829 to R854); plan ../egg-cluster-build-plan.md. Rules: rules/eggcluster.js (EggClusterRules). Models:
// models/egg-cluster-model.js (clusters), CentipedeModel variant 'hatchling' (tiny Centipedes), posed with
// CentipedeAnim (the body follows the head's trail, like the Leech and the Centipede). Numbers: CONFIG.eggClusters
// (rules, game).
//
// Clusters are placed at random at the start of each run, 1 to 3 in each Centipede zone (BluuPrints tick box), on the
// floor and the ceiling. A hatchling's surface: 'floor' (or over a prop), 'wall' (seg, y), 'ceiling', 'air' (dropping off
// a ceiling onto its target), or clinging on a body (drawn at its cling spot, CONFIG.eggClusters.game.spots).
//
// EggClusters.update(dt, ctx)  ctx: { player, pirates: [pirate objects], los(ax, ay, az, bx, by, bz), passable(doorId),
//                                     solids, fires, hurtPirate(p, dmg) -> killed, noSpawn }
// EggClusters.targets()         hit spheres for guns, melee, thrown items and blasts ({ id, egg | hatch, spheres })
// EggClusters.hit(t, dmg, part, kind, src, by) -> killed (a hatchling; a cluster bursts or burns and returns false)
// EggClusters.onPlayer(), playerBite(dt, armourLevel), speedMul(), chasingPlayer()
var EggClusters = (function () {
  var V3 = THREE.Vector3, SR = SurfaceRules, R = EggClusterRules;
  var scene = null, clusters = [], list = [], nextC = 1, nextH = 1, placed = false, cmats = null, hmats = null;
  var segs = null, zones = null, env = null, debugOn = false, markersOn = false, lastEv = [], losT = 0, seenCache = {};
  var stats = { placed: 0, burst: 0, burnt: 0, eaten: 0, hatched: 0, killed: 0 };
  var heard = {}, crawlWin = 0, crawlLeft = 0, biteWin = 0, biteLeft = 0; // E4 sounds: cues played, voice budgets
  function EC() { return CONFIG.eggClusters; }
  function G() { return CONFIG.eggClusters.game; }
  function P() { return CONFIG.eggClusters.rules; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd() { return Math.random(); }
  function log(m) { if (debugOn) console.log('[eggs] ' + m); }
  // ---- E4 sounds (CONFIG.eggClusters.game.sound; recipes and picks CONFIG.audio.foley.egg*) ----
  function S() { return G().sound; }
  // A cue at { x, z }, faded over range and muffled through closed doors (Sfx.from); skipped past its range. -> played
  function cue(name, at, range, v) {
    if (typeof Sfx === 'undefined' || !Sfx[name] || !env || !env.player || !at) return false;
    if (Math.hypot(at.x - env.player.x, at.z - env.player.z) > range) return false;
    heard[name] = (heard[name] || 0) + 1;
    Sfx.from({ x: at.x, z: at.z }, range)[name](v == null ? 1 : v);
    return true;
  }
  // Leg ripples while it rushes or wanders, bites while it clings; at most crawlMax / biteMax started per window
  function sounds(e, dt, moved, all) {
    var s = e.s, Sd = S();
    if (s.state === 'cling') {
      e.biteT = (e.biteT == null ? Math.random() * Sd.biteEvery : e.biteT) - dt;
      if (e.biteT <= 0 && biteLeft > 0) { e.biteT = Sd.biteEvery * (0.9 + Math.random() * 0.2); if (cue('eggBite', bodyByKey(all, s.target) || s, Sd.biteRange)) biteLeft--; }
      return;
    }
    e.biteT = null;
    if (!moved || !e.model.visible || s.state === 'hatch') return;
    e.crawlT = (e.crawlT || 0) - dt;
    if (e.crawlT <= 0 && crawlLeft > 0) {
      e.crawlT = Sd.crawlEvery * (s.state === 'wander' ? Sd.crawlWander : 1) * (0.9 + Math.random() * 0.2);
      if (cue('eggCrawl', s, Sd.crawlRange)) crawlLeft--;
    }
  }
  // The faint tick near each whole cluster (plan), one every tickEvery s
  function ticks(dt) {
    var Sd = S(); if (!Sd.tick) return;
    clusters.forEach(function (cl) {
      if (cl.state !== 'whole') return;
      cl.tickT = (cl.tickT == null ? Math.random() * Sd.tickEvery[1] : cl.tickT) - dt;
      if (cl.tickT <= 0) { cl.tickT = Sd.tickEvery[0] + Math.random() * (Sd.tickEvery[1] - Sd.tickEvery[0]); cue('eggTick', cl, Sd.tickRange); }
    });
  }

  function init(sc) { scene = sc; }
  function clear() {
    clusters.forEach(function (c) { if (c.model && c.model.parent) c.model.parent.remove(c.model); if (c.marker && c.marker.parent) c.marker.parent.remove(c.marker); });
    list.forEach(function (e) { if (e.model.parent) e.model.parent.remove(e.model); });
    clusters = []; list = [];
  }
  function reset() { clear(); placed = false; segs = null; zones = null; nextC = 1; nextH = 1; seenCache = {}; stats = { placed: 0, burst: 0, burnt: 0, eaten: 0, hatched: 0, killed: 0 }; heard = {}; }
  function enabled() { return G().on && !(typeof location !== 'undefined' && /[?&]eggs=0/.test(location.search)); }

  // ---- The level ----
  function spaceAt(x, z) { return LevelGraph.spaceAt(LEVEL, x, z); }
  function zoneOf(sp) { return sp ? (sp.group || sp.splitOf || sp.id) : null; }
  function ceilAt(x, z) { var c = LevelGraph.ceilAt(LEVEL, x, z); return c == null ? 3 : c; }
  function wallSegs() {
    if (!segs) segs = SR.wallSegments(LEVEL, { thickness: CONFIG.level.wallThickness, doorWidth: CONFIG.doors.width, standoff: 0, minLength: 0.4 });
    return segs;
  }
  function solids() { return (env && env.solids) || []; }
  function groundAt(x, z) { return SR.groundAt(solids(), x, z, 2.5, LevelGraph.standAt(LEVEL, x, z)); }
  // The spaces of each Centipede zone (pieces of a shaped room together)
  function zoneList() {
    if (zones) return zones;
    var by = {}; zones = [];
    LEVEL.spaces.forEach(function (sp) {
      if (!sp.centipede) return;
      var k = zoneOf(sp); if (!by[k]) { by[k] = { id: k, spaces: [] }; zones.push(by[k]); }
      by[k].spaces.push(sp);
    });
    return zones;
  }
  function doorsOf(sp) { return LEVEL.doors.filter(function (d) { return d.a === sp.id || d.b === sp.id; }); }
  function segDist(ax, az, bx, bz, x, z) {
    var dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0;
    return Math.hypot(ax + dx * t - x, az + dz * t - z);
  }
  // The walking lane (R836 A): near a line from a door to another door, or to the room's middle
  function inLane(sp, x, z) {
    var ds = doorsOf(sp), c = SpaceShape.centre(sp), w = G().lane;
    for (var i = 0; i < ds.length; i++) {
      if (segDist(ds[i].x, ds[i].z, c.x, c.z, x, z) < w) return true;
      for (var j = i + 1; j < ds.length; j++) if (segDist(ds[i].x, ds[i].z, ds[j].x, ds[j].z, x, z) < w) return true;
    }
    return false;
  }
  // A random spot in a zone for a floor or ceiling cluster (EggClusterRules.placeZone asks for these)
  function zoneSpot(zone, place, rand) {
    var area = 0; zone.spaces.forEach(function (sp) { area += SpaceShape.area(sp); });
    var r = rand() * area, sp = zone.spaces[0];
    for (var i = 0; i < zone.spaces.length; i++) { r -= SpaceShape.area(zone.spaces[i]); if (r <= 0) { sp = zone.spaces[i]; break; } }
    var m = G().margin, x = sp.x0 + m + (sp.x1 - sp.x0 - 2 * m) * rand(), z = sp.z0 + m + (sp.z1 - sp.z0 - 2 * m) * rand();
    if (!SpaceShape.inside(sp, x, z, m) || spaceAt(x, z) !== sp) return null;
    var base = LevelGraph.floorAt(LEVEL, x, z), stand = LevelGraph.standAt(LEVEL, x, z), top = groundAt(x, z);
    var spot = { x: x, z: z, lane: inLane(sp, x, z), space: sp.id };
    var starts = (LEVEL.playerStarts || []).concat(LEVEL.playerStart ? [LEVEL.playerStart] : []);
    for (var s0 = 0; s0 < starts.length; s0++) if (Math.hypot(starts[s0].x - x, starts[s0].z - z) < G().startGap) return null;
    if (place === 'floor') {
      if (stand > base + 0.05) return null; // not on a raised floor or step
      if (nearSolid(x, z, base + 0.05)) return null;
      spot.y = base;
    } else {
      spot.y = ceilAt(x, z);
      if (nearSolid(x, z, spot.y - 0.1)) return null; // R874: not over a wall that reaches the ceiling
      spot.overTop = Math.max(stand, top) >= base + G().standTop; // a ledge or crate top under it
    }
    return spot;
  }
  // R874: a solid (wall, prop) within solidGap of (x, z) whose top is above `above` (no top: full height)
  function nearSolid(x, z, above) {
    var gap = G().solidGap;
    for (var k = 0; k < solids().length; k++) { var b = solids()[k]; if (b.active !== false && x > b.minX - gap && x < b.maxX + gap && z > b.minZ - gap && z < b.maxZ + gap && (b.top === undefined || b.top > above)) return true; }
    return false;
  }
  function placeAll() {
    placed = true;
    if (!enabled()) return;
    var doors = LEVEL.doors.map(function (d) { return { x: d.x, z: d.z }; });
    zoneList().forEach(function (zone) {
      var got = R.placeZone(EC(), zone.id, nextC, rnd, { doors: doors, placed: clusters, spot: function (place, rand) { return zoneSpot(zone, place, rand); } });
      got.forEach(function (cl) { addCluster(cl); });
    });
    log(clusters.length + ' clusters in ' + zoneList().length + ' Centipede zones');
  }
  function addCluster(cl) {
    nextC = Math.max(nextC, cl.id + 1);
    clusters.push(cl); stats.placed++;
    cl.seed = Math.floor(rnd() * 1e9);
    cl.floorY = LevelGraph.floorAt(LEVEL, cl.x, cl.z);
    buildCluster(cl);
    if (markersOn) addMarker(cl);
    return cl;
  }
  function buildCluster(cl) {
    if (!cmats) cmats = EggClusterModel.mats();
    if (cl.model && cl.model.parent) cl.model.parent.remove(cl.model);
    var m = EggClusterModel.make(EC().cluster.look, { place: cl.place, state: cl.state, seed: cl.seed, mats: cmats });
    m.position.set(cl.x, cl.y, cl.z); m.rotation.y = (cl.seed % 628) / 100;
    m.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.userData.noBatch = true; } });
    cl.model = m; if (scene) scene.add(m);
  }
  function addMarker(cl) {
    var M = G().marker, h = M.h, geo = new THREE.CylinderGeometry(0.03, 0.03, h, 6);
    var mat = new THREE.MeshBasicMaterial({ color: M.colour, depthTest: false, transparent: true, opacity: 0.8 });
    var mk = new THREE.Mesh(geo, mat); mk.renderOrder = 999; mk.frustumCulled = false;
    mk.position.set(cl.x, (cl.place === 'ceiling' ? cl.y - h / 2 : cl.y + h / 2), cl.z);
    cl.marker = mk; if (scene) scene.add(mk);
  }
  function setMarkers(on) {
    markersOn = !!on;
    clusters.forEach(function (cl) {
      if (cl.state === 'eaten') return; // gone (2026-11-20)
      if (markersOn && !cl.marker) addMarker(cl);
      if (cl.marker) cl.marker.visible = markersOn;
      if (cl.marker) cl.marker.material.color.setHex(cl.state === 'whole' ? G().marker.colour : 0x666666);
    });
  }

  // ---- Bodies: you and Pirates ----
  function bodies(ctx) {
    var out = [], pl = ctx.player, H = G();
    if (pl && pl.hp > 0) {
      var eye = Player.eyeHeight(pl);
      out.push({ key: 'player', kind: 'player', x: pl.x, z: pl.z, r: H.bodyR, feetY: pl.y || 0, headY: eye + H.headAbove, eye: eye, alive: true,
        fx: -Math.sin(pl.yaw), fz: -Math.cos(pl.yaw), ref: pl });
    }
    (ctx.pirates || []).forEach(function (p) {
      if (!(p.hp > 0)) return;
      var k = p.crouchAmt != null ? 1 - 0.375 * p.crouchAmt : 1, y = p.y || 0;
      out.push({ key: 'pirate' + p.id, kind: 'pirate', x: p.x, z: p.z, r: H.bodyR, feetY: y, headY: y + H.pirateHead * k, eye: y + 1.5 * k, alive: true,
        fx: Math.sin(p.yaw || 0), fz: Math.cos(p.yaw || 0), ref: p, pirate: true });
    });
    return out;
  }
  function bodyByKey(all, key) { for (var i = 0; i < all.length; i++) if (all[i].key === key) return all[i]; return null; }

  // ---- Hatchlings ----
  function hatchFrom(cl, res) {
    if (!hmats) hmats = CentipedeModel.mats(EC().hatchling.colours, EC().hatchling.lift);
    var made = R.hatch(EC(), cl, res, nextH);
    nextH += made.length;
    made.forEach(function (s, i) {
      var model = CentipedeModel.make(null, { variant: 'hatchling', size: EC().hatchling.size, mats: hmats });
      model.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.userData.noBatch = true; } });
      model.visible = false;
      var a = (cl.seed % 100) / 100 * Math.PI * 2 + i * 2 * Math.PI / made.length;
      var e = { id: s.id, s: s, model: model, zone: cl.zone, cluster: cl.id, surf: cl.place === 'ceiling' ? 'ceiling' : 'floor', seg: null,
        y: cl.y, vy: 0, heading: a, trail: [], dist: 0, spheres: [], deadT: 0, goal: null, last: null };
      s.heading = a;
      if (scene) scene.add(model);
      list.push(e); stats.hatched++;
    });
    return made;
  }
  // The head's frame on its surface: { p, f (forward), u (away from the surface) }
  function headFrame(e) {
    var s = e.s, off = G().wallOff, sh = Math.sin(e.heading), ch = Math.cos(e.heading);
    if (e.surf === 'wall') {
      var q = SR.inwardPoint(e.seg, SR.uOf(e.seg, s.x, s.z), off), b = SR.basis('wall', e.heading, 0, e.seg);
      return { p: new V3(q.x, e.y, q.z), f: new V3(b.fwd[0], b.fwd[1], b.fwd[2]), u: new V3(b.up[0], b.up[1], b.up[2]) };
    }
    if (e.surf === 'ceiling') return { p: new V3(s.x, e.y - off, s.z), f: new V3(sh, 0, ch), u: new V3(0, -1, 0) };
    return { p: new V3(s.x, e.y + off, s.z), f: new V3(sh, 0, ch), u: new V3(0, 1, 0) };
  }
  // A straight trail behind the head (on hatching, after letting go or landing)
  function straightTrail(e) {
    var h = headFrame(e), L = e.model.userData.length + 0.1;
    e.trail = [];
    for (var d = 0; d <= L + 1e-6; d += 0.02) e.trail.push({ p: h.p.clone().addScaledVector(h.f, -d), f: h.f.clone(), u: h.u.clone() });
  }
  function pushTrail(e) {
    var h = headFrame(e), t = e.trail, top = t[0];
    if (top && top.p.distanceTo(h.p) < 0.015) { top.f.copy(h.f); top.u.copy(h.u); return; }
    t.unshift(h);
    var len = 0, keep = e.model.userData.length + 0.15;
    for (var i = 1; i < t.length; i++) { len += t[i].p.distanceTo(t[i - 1].p); if (len > keep) { t.length = i + 1; break; } }
  }

  // ---- Moving (the rules' ctx.move) ----
  // Floor: a straight step, sliding along walls; it passes between spaces only through a passable doorway
  function canStep(ax, az, bx, bz) {
    var sb = spaceAt(bx, bz); if (!sb) return false;
    var sa = spaceAt(ax, az); if (!sa || sa === sb) return true;
    for (var i = 0; i < LEVEL.doors.length; i++) {
      var d = LEVEL.doors[i];
      if (!((d.a === sa.id && d.b === sb.id) || (d.a === sb.id && d.b === sa.id))) continue;
      if (Math.hypot(d.x - bx, d.z - bz) > (d.w || CONFIG.doors.width) / 2 + 0.4) continue;
      if (!env || !env.passable || env.passable(d.id)) return true;
    }
    return false;
  }
  function planeMove(e, tx, tz, dist, ceiling) {
    var s = e.s, dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
    if (d < 1e-4) return true;
    var k = Math.min(1, dist / d), nx = s.x + dx * k, nz = s.z + dz * k, sp0 = spaceAt(s.x, s.z);
    var ok = ceiling ? function (x, z) { var q = spaceAt(x, z); return q && sp0 && zoneOf(q) === zoneOf(sp0); } : function (x, z) { return canStep(s.x, s.z, x, z); }; // ceiling: across the pieces of one shaped room
    if (ok(nx, nz)) { s.x = nx; s.z = nz; }
    else if (ok(nx, s.z)) s.x = nx;
    else if (ok(s.x, nz)) s.z = nz;
    else return false;
    e.heading = s.heading = Math.atan2(dx, dz);
    if (ceiling) e.y = ceilAt(s.x, s.z); else e.y = groundAt(s.x, s.z);
    return true;
  }
  // On a wall: toward (u, y) in the wall's own coordinates
  function wallMove(e, gu, gy, dist) {
    var s = e.s, seg = e.seg, u = SR.uOf(seg, s.x, s.z), m = 0.15;
    gu = clamp(gu, seg.from + m, seg.to - m); gy = clamp(gy, 0.05, seg.h - 0.05);
    var du = gu - u, dy = gy - e.y, d = Math.hypot(du, dy);
    if (d < 1e-4) return true;
    var k = Math.min(1, dist / d), p = SR.planOf(seg, u + du * k);
    s.x = p.x; s.z = p.z; e.y += dy * k;
    e.heading = Math.atan2(du, dy);
    return true;
  }
  function toWall(e, seg, fromCeiling) {
    var s = e.s, u = clamp(SR.uOf(seg, s.x, s.z), seg.from + 0.15, seg.to - 0.15), p = SR.planOf(seg, u);
    e.surf = 'wall'; e.seg = seg; s.x = p.x; s.z = p.z;
    e.y = fromCeiling ? seg.h - 0.08 : groundAt(p.x, p.z) + 0.08;
    e.heading = fromCeiling ? Math.PI : 0;
  }
  function offWall(e, to) {
    var s = e.s, seg = e.seg, q = SR.inwardPoint(seg, SR.uOf(seg, s.x, s.z), 0.1), n = SR.normal(seg);
    s.x = q.x; s.z = q.z; e.surf = to; e.seg = null;
    e.y = to === 'ceiling' ? ceilAt(q.x, q.z) : groundAt(q.x, q.z);
    e.heading = s.heading = Math.atan2(n[0], n[2]);
  }
  // The wall foot (or top) to head for on the way to another surface
  function wayTo(e, g) {
    var sp = spaceAt(e.s.x, e.s.z), seg = g.surf === 'wall' && g.seg.space === (sp && sp.id) ? g.seg : sp ? SR.nearestSegment(wallSegs(), sp.id, g.x, g.z, 0.2) : null;
    if (!seg) return null;
    var u = clamp(g.surf === 'wall' ? g.u : SR.uOf(seg, g.x, g.z), seg.from + 0.2, seg.to - 0.2);
    return { seg: seg, foot: SR.inwardPoint(seg, u, 0.06) };
  }
  function wanderMove(e, dist) {
    var g = e.goal; if (!g) return false;
    var spd = dist * (e.surf === 'floor' ? 1 : G().climbSpeed);
    if (e.surf === 'wall') {
      if (g.surf === 'wall' && g.seg === e.seg) return wallMove(e, g.u, g.y, spd);
      var up = g.surf === 'ceiling', u = SR.uOf(e.seg, e.s.x, e.s.z), endY = up ? e.seg.h - 0.08 : groundAt(e.s.x, e.s.z) + 0.08;
      if (Math.abs(e.y - endY) < 0.02) { offWall(e, up ? 'ceiling' : 'floor'); return true; }
      return wallMove(e, u, endY, spd);
    }
    if (e.surf === g.surf) return planeMove(e, g.x, g.z, spd, e.surf === 'ceiling');
    var here = spaceAt(e.s.x, e.s.z);
    if (e.surf === 'floor' && g.surf === 'wall' && (!here || g.seg.space !== here.id)) { // a wall in another piece or room: walk to its foot first
      var gf = SR.inwardPoint(g.seg, g.u, 0.06);
      if (Math.hypot(gf.x - e.s.x, gf.z - e.s.z) < 0.08) { toWall(e, g.seg, false); return true; }
      return planeMove(e, gf.x, gf.z, spd, false);
    }
    var w = wayTo(e, g); if (!w) return false;
    if (Math.hypot(w.foot.x - e.s.x, w.foot.z - e.s.z) < 0.08) { toWall(e, w.seg, e.surf === 'ceiling'); return true; }
    return planeMove(e, w.foot.x, w.foot.z, spd, e.surf === 'ceiling');
  }
  function rushMove(e, tx, tz, dist) {
    if (e.surf === 'air') return true;
    if (e.surf === 'ceiling') { e.surf = 'air'; e.vy = 0; log('hatchling ' + e.id + ' drops'); return true; } // drops onto its target
    if (e.surf === 'wall') {
      var gy = groundAt(e.s.x, e.s.z) + 0.08;
      if (e.y - gy < 0.02) { offWall(e, 'floor'); return true; }
      return wallMove(e, SR.uOf(e.seg, e.s.x, e.s.z), gy, dist * G().climbSpeed);
    }
    return planeMove(e, tx, tz, dist, false);
  }
  function arrived(e) {
    var g = e.goal, s = e.s; if (!g) return true;
    if (g.surf !== e.surf) return false;
    if (g.surf === 'wall') return g.seg === e.seg && Math.abs(SR.uOf(g.seg, s.x, s.z) - g.u) < 0.2 && Math.abs(e.y - g.y) < 0.2;
    return Math.hypot(g.x - s.x, g.z - s.z) < 0.2;
  }
  // A wander goal in its zone on the floor, a wall or the ceiling (R834)
  function wanderGoal(e, rand) {
    var zone = null; zoneList().forEach(function (z) { if (z.id === e.zone) zone = z; });
    var sp = zone ? zone.spaces[Math.floor(rand() * zone.spaces.length) % zone.spaces.length] : spaceAt(e.s.x, e.s.z);
    if (!sp) return null;
    var x = sp.x0 + 0.5 + (sp.x1 - sp.x0 - 1) * rand(), z = sp.z0 + 0.5 + (sp.z1 - sp.z0 - 1) * rand();
    if (!SpaceShape.inside(sp, x, z, 0.4)) { var c = SpaceShape.centre(sp); x = c.x; z = c.z; }
    var W = G().wander, r = rand(), surf = r < W.floor ? 'floor' : r < W.floor + W.wall ? 'wall' : 'ceiling';
    var g = { surf: surf, x: x, z: z };
    if (surf === 'wall') {
      var seg = SR.nearestSegment(wallSegs(), sp.id, x, z, 0.3);
      if (!seg) { g.surf = 'floor'; }
      else { g.seg = seg; g.u = clamp(SR.uOf(seg, x, z), seg.from + 0.3, seg.to - 0.3); g.y = 0.4 + (seg.h - 0.8) * rand(); var p = SR.planOf(seg, g.u); g.x = p.x; g.z = p.z; }
    }
    e.goal = g;
    return { x: g.x, z: g.z };
  }

  // ---- Update ----
  function update(dt, ctx) {
    env = ctx;
    if (!placed && LEVEL && LEVEL.spaces) placeAll();
    var all = bodies(ctx), C0 = EC();
    lastEv = [];
    crawlWin -= dt; if (crawlWin <= 0) { crawlWin = S().crawlEvery; crawlLeft = S().crawlMax; }
    biteWin -= dt; if (biteWin <= 0) { biteWin = S().biteEvery; biteLeft = S().biteMax; }
    ticks(dt);
    // Touches (R829, R831): you and Pirates on floor clusters, a head bump on ceiling ones
    clusters.forEach(function (cl) {
      if (cl.state !== 'whole') return;
      for (var i = 0; i < all.length; i++) if (R.touches(C0, cl, all[i])) { burstCluster(cl, all[i].key, all[i].kind, 'touch'); break; }
    });
    // Fire burns whole clusters (R830)
    (ctx.fires || []).forEach(function (f) {
      clusters.forEach(function (cl) { if (cl.state === 'whole' && Math.hypot(cl.x - f.x, cl.z - f.z) < f.r + 0.25 && Math.abs(cl.y - (f.y || 0)) < 1.2) burnCluster(cl, 'fire patch'); });
    });
    // Hatchlings: sight, the rules step, then the body (falls, trail, pose)
    losT -= dt; var doLos = losT <= 0; if (doLos) losT = G().losEvery;
    var rctx = { bodies: all, all: list.map(function (e) { return e.s; }), rand: rnd,
      sees: function (s, b) { return !!seenCache[s.id + ':' + b.key]; } };
    list.forEach(function (e) {
      var s = e.s;
      if (s.state === 'dead') { e.deadT += dt; return; }
      if (doLos) all.forEach(function (b) {
        var hp = e.last ? e.last.head : { x: s.x, y: e.y, z: s.z }, d = Math.hypot(b.x - s.x, b.z - s.z);
        seenCache[s.id + ':' + b.key] = s.state === 'cling' && s.target === b.key ? true : d <= G().sight && (!ctx.los || ctx.los(hp.x, hp.y + 0.05, hp.z, b.x, b.eye, b.z));
      });
      var ev = [], px = s.x, pz = s.z, py = e.y, st0 = s.state;
      rctx.move = function (h, tx, tz, dist) { return h.state === 'rush' ? rushMove(e, tx, tz, dist) : wanderMove(e, dist); };
      rctx.wander = function (h, rand) { return wanderGoal(e, rand); };
      rctx.arrived = function () { return arrived(e); };
      R.step(C0, s, dt, rctx, ev);
      if (e.surf === 'air') fall(e, dt);
      if (st0 === 'cling' && s.state !== 'cling') { e.surf = 'floor'; e.y = groundAt(s.x, s.z); e.seg = null; straightTrail(e); }
      if (s.state !== 'wander') e.goal = null;
      ev.forEach(function (x) { onEvent(e, x); });
      var mv = Math.hypot(s.x - px, s.z - pz) + Math.abs(e.y - py);
      e.dist += mv;
      sounds(e, dt, mv > 0.001, all);
      // fire patches burn them (R842)
      if (s.state !== 'cling' && e.surf === 'floor' && inFire(e, ctx)) { if (R.damage(s, G().fireDps * dt)) die(e, 'fire'); }
    });
    // You and Pirates with hatchlings on them
    (ctx.pirates || []).forEach(function (p) {
      var key = 'pirate' + p.id, on = R.clinging(list.map(function (e) { return e.s; }), key);
      p.eggMul = R.speedMul(C0, on.length);
      if (!on.length) { p.eggSwat = null; return; }
      if (ctx.hurtPirate && p.hp > 0) ctx.hurtPirate(p, R.dps(C0, on.length) * dt);
      p.eggSwat = p.eggSwat || R.swatCreate();
      if (R.swatStep(C0, p.eggSwat, dt, on.length) && p.hp > 0) { // R844: a swat with melee kills one
        var hs = R.swatPick(list.map(function (e) { return e.s; }), key), he = entOf(hs);
        if (he && R.damage(hs, hs.hp)) die(he, 'Pirate swat');
      }
    });
    list.forEach(function (e) { pose(e, dt, all); });
    list = list.filter(function (e) { if (e.s.state === 'dead' && e.deadT > G().corpseTime) { if (e.model.parent) e.model.parent.remove(e.model); return false; } return true; });
  }
  function entOf(s) { for (var i = 0; i < list.length; i++) if (list[i].s === s) return list[i]; return null; }
  function fall(e, dt) {
    var s = e.s, g = groundAt(s.x, s.z);
    e.vy -= G().dropGravity * dt; e.y += e.vy * dt;
    if (e.y <= g) { e.y = g; e.vy = 0; e.surf = 'floor'; straightTrail(e); log('hatchling ' + e.id + ' lands'); }
  }
  function inFire(e, ctx) {
    var f = ctx.fires || [], s = e.s;
    for (var i = 0; i < f.length; i++) if (Math.hypot(s.x - f[i].x, s.z - f[i].z) < f[i].r + 0.1 && Math.abs(e.y - (f[i].y || 0)) < 0.6) return true;
    return false;
  }
  function onEvent(e, x) {
    lastEv.push(x);
    if (x.type === 'out') { e.model.visible = true; straightTrail(e); }
    if (x.type === 'cling') { cue('eggGrab', bodyByKey(bodies(env), x.prey) || e.s, S().grabRange); e.biteT = 0.25 + Math.random() * 0.3; } // the first bite just after the grab
    log('hatchling ' + e.id + ' ' + x.type + (x.prey ? ' ' + x.prey : '') + (x.target ? ' at ' + x.target : '') + (x.why ? ' (' + x.why + ')' : '') + (x.spot != null ? ' spot ' + x.spot : ''));
  }
  // Dead: off a wall, a ceiling or a body it falls to the floor
  function die(e, why) {
    stats.killed++; e.deadT = 0;
    cue('eggDie', e.last && e.last.head ? e.last.head : e.s, S().dieRange);
    if (e.last && e.last.head) { e.s.x = e.last.head.x; e.s.z = e.last.head.z; e.y = e.last.head.y; }
    if (e.y > groundAt(e.s.x, e.s.z) + 0.05) { e.surf = 'air'; e.vy = 0; e.seg = null; straightTrail(e); }
    log('hatchling ' + e.id + ' dead (' + why + ')');
  }

  // ---- Clusters bursting and burning ----
  function burstCluster(cl, by, byKind, how) {
    var res = R.burst(EC(), cl, by, byKind, rnd); if (!res) return null;
    stats.burst++; buildCluster(cl); setMarkers(markersOn);
    cue('eggBurst', cl, S().burstRange);
    var made = hatchFrom(cl, res);
    log('cluster ' + cl.id + ' (' + cl.place + ') burst by ' + (by || 'nobody') + ' (' + how + '): ' + made.length + ' hatch');
    lastEv.push({ type: 'burst', id: cl.id, by: res.by, n: made.length });
    return made;
  }
  function burnCluster(cl, how) {
    if (!R.burn(cl)) return false;
    stats.burnt++; buildCluster(cl); setMarkers(markersOn);
    cue('eggBurn', cl, S().burnRange);
    log('cluster ' + cl.id + ' burnt (' + how + ')');
    return true;
  }

  // Eaten by an Astropod (2026-11-20, Laurent): gone at once, nothing hatches, no burst sound (its crunch is the Astropod's)
  function eatCluster(cl, byKey, byKind) {
    if (!R.eaten(EC(), cl, byKind || 'astropod')) return false;
    stats.eaten = (stats.eaten || 0) + 1;
    if (cl.model && cl.model.parent) cl.model.parent.remove(cl.model);
    cl.model = null;
    if (cl.marker) { if (cl.marker.parent) cl.marker.parent.remove(cl.marker); cl.marker = null; }
    log('cluster ' + cl.id + ' (' + cl.place + ') eaten by ' + (byKey || 'an Astropod'));
    lastEv.push({ type: 'eaten', id: cl.id, by: byKey || null });
    return true;
  }
  // Whole clusters with their centre point (for Astropods meeting them)
  function eatable() {
    var h = EC().cluster.height * 0.5, out = [];
    clusters.forEach(function (cl) { if (cl.state === 'whole') out.push({ cl: cl, x: cl.x, y: cl.place === 'ceiling' ? cl.y - h : cl.y + h, z: cl.z }); });
    return out;
  }

  // ---- Posing ----
  var tmp = new V3();
  function pose(e, dt, all) {
    var s = e.s, m = e.model, t = (e.animT = (e.animT || 0) + dt);
    if (!m.visible) return;
    if (s.state === 'dead') {
      if (e.surf === 'air') { fall(e, dt); if (e.surf === 'air') straightTrail(e); }
      if (e.trail.length > 1) CentipedeAnim.place(m, sampler(e.trail), pathLen(e.trail));
      CentipedeAnim.limbs(m, { t: 0, still: 1, scythe: 0, fang: 0 });
      return;
    }
    if (s.state === 'cling') {
      var b = bodyByKey(all, s.target);
      if (b) {
        var sp = G().spots[(s.spot || 0) % G().spots.length], a = sp.a * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        var dx = b.fx * ca + (-b.fz) * sa, dz = b.fz * ca + b.fx * sa, wob = 0.25 * Math.sin(t * 3 + s.id);
        var head = new V3(b.x + dx * sp.r, b.feetY + sp.y, b.z + dz * sp.r), up = new V3(-dz * wob, 1, dx * wob).normalize(), out = new V3(dx, 0, dz);
        var L = m.userData.length + 0.1, fr = [];
        for (var d = L; d >= 0; d -= 0.03) fr.push({ p: head.clone().addScaledVector(up, -d), f: up.clone(), u: out.clone() });
        fr.push({ p: head.clone(), f: up.clone(), u: out.clone() });
        var path = CentipedeAnim.sampler(fr);
        CentipedeAnim.place(m, path, path.len);
        CentipedeAnim.limbs(m, { t: t, still: 0.6, dist: t * 0.3, scythe: 0.6 + 0.4 * Math.abs(Math.sin(t * 7 + s.id)), fang: 0.8 });
        e.trail = fr.slice().reverse(); e.last = { head: { x: head.x, y: head.y, z: head.z } };
        return;
      }
    }
    if (s.state === 'hatch') return;
    pushTrail(e);
    var tr = e.trail; if (tr.length < 2) straightTrail(e);
    CentipedeAnim.place(m, sampler(e.trail), pathLen(e.trail));
    var moving = s.state === 'rush' || (s.state === 'wander' && !(s.waitT > 0));
    CentipedeAnim.limbs(m, { t: t, dist: e.dist * 1.6, still: moving ? 0 : 1, scythe: s.state === 'rush' ? 0.5 : 0.15, fang: s.state === 'rush' ? 0.5 : 0.2 });
    var hp = m.userData.head.position; e.last = { head: { x: hp.x, y: hp.y, z: hp.z } };
  }
  // CentipedeAnim.sampler wants frames tail first; the trail is newest (head) first
  function sampler(trail) { var fr = []; for (var i = trail.length - 1; i >= 0; i--) fr.push(trail[i]); return CentipedeAnim.sampler(fr); }
  function pathLen(trail) { var L = 0; for (var i = 1; i < trail.length; i++) L += trail[i].p.distanceTo(trail[i - 1].p); return L; }

  // ---- Combat ----
  function targets() {
    var out = [], H = G();
    clusters.forEach(function (cl) {
      if (cl.state !== 'whole') return;
      var h = EC().cluster.height * 0.5, y = cl.place === 'ceiling' ? cl.y - h : cl.y + h;
      cl.spheres = cl.spheres || [{ x: 0, y: 0, z: 0, r: H.clusterHitR, part: 'body' }];
      cl.spheres[0].x = cl.x; cl.spheres[0].y = y; cl.spheres[0].z = cl.z;
      out.push({ id: 'egg' + cl.id, egg: cl, spheres: cl.spheres });
    });
    list.forEach(function (e) {
      if (e.s.state === 'dead' || e.s.state === 'hatch' || !e.model.visible) return;
      var U = e.model.userData, sp = e.spheres; sp.length = 0;
      sp.push({ x: U.head.position.x, y: U.head.position.y, z: U.head.position.z, r: H.hitR * 1.2, part: 'head' });
      [2, 5, 8].forEach(function (k) { var sg = U.segs[Math.min(k, U.segs.length - 1)]; if (sg) { var p = sg.bone.position; sp.push({ x: p.x, y: p.y, z: p.z, r: H.hitR, part: 'body' }); } });
      out.push({ id: 'hatch' + e.id, hatch: e, spheres: sp });
    });
    return out;
  }
  function isFire(kind, src) { return kind === 'burn' || kind === 'burnWall' || kind === 'stream' || !!(src && (src.family === 'fuel' || src.burns)); }
  function isShock(kind, src) { return kind === 'zap' || kind === 'shock' || kind === 'chain' || !!(src && (src.waterShock || src.family === 'arc' || src.arc)); }
  function clusterKind(kind, src) {
    if (isFire(kind, src)) return 'fire';
    if (kind === 'melee' || kind === 'smash' || kind === 'cleave' || kind === 'sweep') return 'melee';
    if (kind === 'blast') return 'blast';
    return 'shot';
  }
  // A hit on a target from targets(). by: who did it ({ key, kind }; default you)
  function hit(t, dmg, part, kind, src, by) {
    by = by || { key: 'player', kind: 'player' };
    if (t.egg) {
      var ck = clusterKind(kind, src);
      if (ck === 'fire') burnCluster(t.egg, kind);
      else if (R.canSetOff(EC(), by.kind)) burstCluster(t.egg, by.key, by.kind, ck); // 2026-11-20: only you and Pirates (never a Centipede)
      return false;
    }
    var e = t.hatch; if (!e || e.s.state === 'dead') return false;
    var s = e.s, fire = isFire(kind, src), shock = isShock(kind, src);
    if (shock && s.state === 'cling') { // R842: an Arc shot hurts every one on that body; all let go
      var killed = false;
      R.arcTargets(list.map(function (q) { return q.s; }), s.target).forEach(function (o) {
        var oe = entOf(o); if (!oe) return;
        if (R.damage(o, dmg)) { die(oe, 'Arc'); if (o === s) killed = true; }
        else R.letGo(EC(), o, 'shock');
      });
      return killed;
    }
    if (R.damage(s, dmg)) { die(e, kind); return true; }
    if (s.state === 'cling' && (fire || shock) && R.letsGoOn(EC(), fire ? 'fire' : 'shock')) { R.letGo(EC(), s, fire ? 'fire' : 'shock'); log('hatchling ' + e.id + ' lets go (' + (fire ? 'fire' : 'shock') + ')'); }
    return false;
  }

  // ---- What the game reads ----
  function clingList(key) { return R.clinging(list.map(function (e) { return e.s; }), key); }
  function onPlayer() { return clingList('player').length; }
  function speedMul() { return R.speedMul(EC(), onPlayer()); }
  function playerBite(dt, armourLevel) { var n = onPlayer(); return n ? R.biteDamage(EC(), n, dt, armourLevel, CONFIG.penetration.belowFactor) : 0; }
  function chasingPlayer() { return R.chasing(list.map(function (e) { return e.s; }), 'player'); } // R837: the Director counts them like tiny Astropods

  // ---- Debug ----
  // A ceiling cluster ahead of you (ceiling only since 2026-11-20; it was a floor one and a ceiling one)
  function placeInFront(player, dist) {
    var fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), out = [];
    for (var d = dist || 2.5; d >= 1.0; d -= 0.25) {
      var x = player.x + fx * d, z = player.z + fz * d, sp = spaceAt(x, z);
      if (!sp || !canStep(player.x, player.z, x, z) || (env && env.los && !env.los(player.x, Player.eyeHeight(player), player.z, x, 0.3, z))) continue;
      if (nearSolid(x, z, ceilAt(x, z) - 0.1)) continue; // R874: not inside a wall (the sight test above allows 0.3 m)
      out.push(addCluster(R.clusterCreate(EC(), nextC, 'ceiling', x, z, ceilAt(x, z), zoneOf(sp))));
      break;
    }
    return out;
  }
  // Burst the nearest whole cluster (by you)
  function burstNearest(player) {
    var best = null, bd = 1e9;
    clusters.forEach(function (cl) { if (cl.state !== 'whole') return; var d = Math.hypot(cl.x - player.x, cl.z - player.z); if (d < bd) { bd = d; best = cl; } });
    return best ? burstCluster(best, 'player', 'player', 'debug') : null;
  }
  // A hatchling straight onto you
  function putOnYou(player) {
    var sp = spaceAt(player.x, player.z), cl = { id: 0, place: 'floor', x: player.x, z: player.z, y: player.y || 0, zone: zoneOf(sp), seed: Math.floor(rnd() * 1e9) };
    var made = hatchFrom(cl, { n: 1, by: 'player' }), e = list[list.length - 1], s = e.s;
    s.state = 'cling'; s.t = 0; s.spot = R.nextSpot(list.map(function (q) { return q.s; }), 'player', s.id); s.delay = 0;
    e.model.visible = true; straightTrail(e);
    return made[0];
  }
  function clearHatchlings() { list.forEach(function (e) { if (e.model.parent) e.model.parent.remove(e.model); }); list = []; }
  function removeAll() { clear(); placed = true; }
  function state() {
    return {
      clusters: clusters.map(function (c) { return { id: c.id, place: c.place, state: c.state, zone: c.zone, x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2), by: c.by }; }),
      hatchlings: list.map(function (e) { return { id: e.id, state: e.s.state, surf: e.surf, hp: e.s.hp, target: e.s.target, spot: e.s.spot, x: +e.s.x.toFixed(2), y: +e.y.toFixed(2), z: +e.s.z.toFixed(2) }; }),
      onYou: onPlayer(), speedMul: +speedMul().toFixed(3), zones: zoneList().map(function (z) { return z.id; }), stats: stats, events: lastEv, heard: heard
    };
  }
  function info() {
    if (!clusters.length && !list.length) return '';
    var whole = clusters.filter(function (c) { return c.state === 'whole'; }).length, alive = list.filter(function (e) { return e.s.state !== 'dead'; });
    return 'egg clusters ' + whole + '/' + clusters.length + ' whole  tiny Centipedes ' + alive.length +
      (alive.length ? '  [' + alive.map(function (e) { return e.id + ' ' + e.s.state + ' ' + e.surf + (e.s.target ? ' ' + e.s.target : '') + ' ' + Math.round(e.s.hp) + 'hp'; }).join(', ') + ']' : '') +
      (onPlayer() ? '  ON YOU ' + onPlayer() + ' (speed x' + speedMul().toFixed(2) + ')' : '');
  }

  return { init: init, reset: reset, clear: clear, update: update, targets: targets, hit: hit,
    onPlayer: onPlayer, speedMul: speedMul, playerBite: playerBite, chasingPlayer: chasingPlayer,
    placeInFront: placeInFront, burstNearest: burstNearest, putOnYou: putOnYou, removeAll: removeAll, clearHatchlings: clearHatchlings,
    setDebug: function (on) { debugOn = !!on; }, setMarkers: setMarkers, state: state, info: info,
    clusters: function () { return clusters; }, all: function () { return list; }, eatable: eatable, eat: eatCluster };
})();
