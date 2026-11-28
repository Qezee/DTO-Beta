// Roaches in the game (milestone R3, 2026-11-17). Design: brief section 4, Roaches (v1.66 to v1.69, R608 to R636; v2.23).
// Rules: rules/roach.js (RoachRules). Model: models/roach-model.js. Motion: anim/roach-anim.js. Numbers: CONFIG.roaches.
// Spawned once when the run starts (the map is loaded), one per free room corner, CONFIG.roaches.rules.count (10), never
// again; some in the top corner over a floor corner (rules.ceilChance). They hide tail into the corner.
// 2026-11-20 (Laurent, brief v2.23): seeing you does nothing, flashlight or not. A shot that passes near it and doesn't
// kill it (rules.missR) makes it bolt at once, same scuttle, same speed, to the farthest dark free corner of its room (or
// through a door into a room next door). It never goes through anything: its way is a path over the room's surfaces
// (floor, up and over props, up a corner wall, across the ceiling, down again), CONFIG.roaches.game.climb.
// Never attacks. Any hit that kills it: it swells and bursts into a blast of green particles and leaves a Roach Head.
//
// Roaches.reset()                    a new run: spawn them all (after LEVEL is loaded)
// Roaches.update(dt, ctx)            ctx: { player, los(ax, ay, az, bx, by, bz), fires: [{ x, z, r }], lamps: [{ x, z, on, level }],
//                                           passable(doorId), solids (the world's solid boxes: props to climb), inView }
// Roaches.shot(o, d, from)           a shot fired from o along d (unit) by someone at from { x, z }: Roaches it misses bolt
// Roaches.targets()                  hit spheres for guns, melee and grenades ({ id, roach, spheres })
// Roaches.hit(r, dmg, part, kind, src) -> killed
// Roaches.segment(a, b)              a thrown item flying from a to b kills the Roaches it passes [CLAUDE]
// Roaches.spawnInFront(player, dist), clear(), state(), info(), stats(), setDebug(on), paths() (debug: every path left)
var Roaches = (function () {
  var scene = null, list = [], mats = null, nextId = 1, corners = [], byId = {}, twinOf = {}, taken = {}, bursts = [], debugOn = false, env = null;
  var shots = [], climbCache = { src: null, list: [] };
  var st = { spawned: 0, killed: 0, bolts: 0, drops: 0, misses: 0 }, heard = { roachRun: 0, roachBurst: 0 }; // R4: cues played (for checks)
  function C() { return CONFIG.roaches; }
  function R() { return CONFIG.roaches.rules; }
  function G() { return CONFIG.roaches.game; }
  function K() { return CONFIG.roaches.game.climb; }
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var UP = { x: 0, y: 1, z: 0 }, DOWN = { x: 0, y: -1, z: 0 };
  function sc() { return C().model.length / 0.85; } // game numbers are for a 0.85 m Roach
  function log(r, msg) { if (debugOn) console.log('[roach ' + r.id + '] ' + msg); }

  function init(s) { scene = s; }
  // 2026-11-28: the death burst's shaders join the run start's warm-up (game.js creatureProbes), 30 m under the player
  var probe = null;
  function warmProbes(on, at) {
    if (!on) { if (probe && probe.parent) probe.parent.remove(probe); return 0; }
    if (!scene || !RoachAnim.warmGroup) return 0;
    if (!probe) {
      probe = RoachAnim.warmGroup();
      // and the dropped Roach Head (every Roach drops one): its glassy material compiled on the first kill (a 30 to 50 ms frame)
      var it = typeof LootRules !== 'undefined' && R().drop ? LootRules.pickItem(CONFIG.loot, 'bio:' + R().drop, 'common', Math.random) : null;
      var g = it && typeof ItemLook !== 'undefined' ? ItemLook.floor(it) : null;
      if (g) { g.traverse(function (o) { o.frustumCulled = false; }); probe.add(g); }
    }
    probe.position.set(at ? at.x : 0, at ? at.y || 0 : 0, at ? at.z : 0); scene.add(probe);
    return 1;
  }
  // R4 (2026-11-17): a sound at the Roach, heard by you within range (CONFIG.roaches.game.sound)
  function cue(r, name, range) {
    if (typeof Sfx === 'undefined' || !Sfx[name] || !env || !env.player) return;
    if (Math.hypot(r.x - env.player.x, r.z - env.player.z) > range) return;
    heard[name] = (heard[name] || 0) + 1;
    Sfx.from({ x: r.x, z: r.z }, range)[name](1);
  }
  function clear() {
    list.forEach(function (r) { if (scene) scene.remove(r.model); });
    list = []; taken = {}; shots = [];
  }
  function reset() {
    clear();
    bursts.forEach(function (b) { b.update(99); }); bursts = [];
    st = { spawned: 0, killed: 0, bolts: 0, drops: 0, misses: 0 }; heard = { roachRun: 0, roachBurst: 0 }; nextId = 1;
    if (typeof RoachRules === 'undefined' || typeof RoachModel === 'undefined') return;
    var floor = RoachRules.corners(LEVEL, R()), tops = RoachRules.ceilings(floor);
    corners = floor.concat(tops); byId = {}; twinOf = {};
    corners.forEach(function (c) { byId[c.id] = c; });
    tops.forEach(function (t) { twinOf[t.base] = t; twinOf[t.id] = byId[t.base]; });
    var picks = RoachRules.lift(RoachRules.pickSpawn(floor, R(), Math.random), twinOf, R(), Math.random);
    picks.forEach(function (c) { var p = spot(c); make(c, p.x, p.y, p.z, c.yaw, c.up ? DOWN : UP); });
  }

  // ---- Surfaces ----
  function floorY(x, z) { return typeof LevelGraph !== 'undefined' && LevelGraph.standAt ? LevelGraph.standAt(LEVEL, x, z) : 0; }
  function ceilY(x, z) {
    var c = typeof LevelGraph !== 'undefined' && LevelGraph.ceilAt ? LevelGraph.ceilAt(LEVEL, x, z) : null;
    return (c == null ? floorY(x, z) + 3 : c) - K().ceilGap;
  }
  function spot(c) { return { x: c.x, y: c.up ? ceilY(c.x, c.z) : floorY(c.x, c.z), z: c.z }; }
  // Props, containers and rails it climbs over: the world's solids, not a room's own walls or a sunk room's hole
  function climbables() {
    var src = env && env.solids;
    if (!src) return [];
    if (climbCache.src !== src) climbCache = { src: src, list: src.filter(function (b) { return !b.hole && !b.edge && !b.lip && !b.slant && typeof b.top === 'number'; }) };
    return climbCache.list;
  }
  function groundAt(x, z) {
    var g = floorY(x, z), P = K().pad, bs = climbables();
    for (var pass = 0; pass < 2; pass++) // twice: a crate on a crate
      for (var i = 0; i < bs.length; i++) {
        var b = bs[i];
        if (x > b.minX - P && x < b.maxX + P && z > b.minZ - P && z < b.maxZ + P && (b.base || 0) <= g + K().baseMax && b.top > g) g = b.top;
      }
    return g;
  }

  // ---- Paths: [{ x, y, z, n }], n the surface it walks on while heading to that point ----
  function norm(x, y, z) { var l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; }
  function half() { return K().half * sc(); }
  // A rise or drop of the surface at p (from h0 to h1), met heading u (ux, uz); s = 1 on the floor, -1 on the ceiling
  function edge(out, p, h0, h1, ux, uz, s) {
    var dh = h1 - h0, de = s * dh, hl = half(), g = K().gap, N = s > 0 ? UP : DOWN;
    if (Math.abs(de) <= K().ramp) { // a short slope
      var rr = 0.2;
      out.push({ x: p.x - ux * rr, y: h0, z: p.z - uz * rr, n: N });
      out.push({ x: p.x + ux * rr, y: h1, z: p.z + uz * rr, n: norm(-ux * dh * s, 2 * rr * s, -uz * dh * s) });
      return;
    }
    var m = Math.min(hl, Math.abs(dh) / 2);
    if (de > 0) { // up the face in front (its face looks back at us), over the top edge
      var fN = { x: -ux, y: 0, z: -uz };
      out.push({ x: p.x - ux * hl, y: h0, z: p.z - uz * hl, n: N });
      out.push({ x: p.x - ux * g, y: h0 + s * m, z: p.z - uz * g, n: fN });
      out.push({ x: p.x - ux * g, y: h1, z: p.z - uz * g, n: fN });
      out.push({ x: p.x + ux * hl * 0.6, y: h1, z: p.z + uz * hl * 0.6, n: N });
    } else { // over the edge and down the far face, onto the lower surface
      var bN = { x: ux, y: 0, z: uz };
      out.push({ x: p.x - ux * hl * 0.6, y: h0, z: p.z - uz * hl * 0.6, n: N });
      out.push({ x: p.x + ux * g, y: h0, z: p.z + uz * g, n: bN });
      out.push({ x: p.x + ux * g, y: h1 + s * m, z: p.z + uz * g, n: bN });
      out.push({ x: p.x + ux * hl, y: h1, z: p.z + uz * hl, n: N });
    }
  }
  // Lay a plan route (pts[0] = where it is) over the floor (props climbed) or the ceiling
  function drape(pts, mode) {
    var out = [], ceil = mode === 'ceil', s = ceil ? -1 : 1, N = ceil ? DOWN : UP, P = K().pad, bs = ceil ? [] : climbables();
    function hAt(x, z) { return ceil ? ceilY(x, z) : groundAt(x, z); }
    var prev = null;
    for (var i = 0; i + 1 < pts.length; i++) {
      var a = pts[i], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 1e-4) continue;
      var ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, ts = [0, 1], n = Math.max(1, Math.round(L / K().sample));
      for (var k = 1; k < n; k++) ts.push(k / n);
      bs.forEach(function (q) { // where this leg enters and leaves each prop (slab test on the plan)
        var t0 = 0, t1 = 1, ok = true;
        [[a.x, b.x - a.x, q.minX - P, q.maxX + P], [a.z, b.z - a.z, q.minZ - P, q.maxZ + P]].forEach(function (ax) {
          if (!ok) return;
          if (Math.abs(ax[1]) < 1e-9) { if (ax[0] <= ax[2] || ax[0] >= ax[3]) ok = false; return; }
          var u0 = (ax[2] - ax[0]) / ax[1], u1 = (ax[3] - ax[0]) / ax[1];
          if (u0 > u1) { var w = u0; u0 = u1; u1 = w; }
          t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); if (t0 > t1) ok = false;
        });
        if (ok) { if (t0 > 0) ts.push(t0); if (t1 < 1) ts.push(t1); }
      });
      ts.sort(function (x, y) { return x - y; });
      for (var j = 0; j + 1 < ts.length; j++) {
        if (ts[j + 1] - ts[j] < 1e-4) continue;
        var tm = (ts[j] + ts[j + 1]) / 2, h = hAt(a.x + (b.x - a.x) * tm, a.z + (b.z - a.z) * tm);
        if (prev === null) { prev = h; continue; }
        if (Math.abs(h - prev) > 0.01) { edge(out, { x: a.x + (b.x - a.x) * ts[j], z: a.z + (b.z - a.z) * ts[j] }, prev, h, ux, uz, s); prev = h; }
      }
      out.push({ x: b.x, y: prev, z: b.z, n: N });
    }
    return out;
  }
  // Up (or down) the wall in corner c: one of its two walls, the floor and ceiling heights at the corner
  function climbAt(c, up) {
    var ix = Math.sign(c.x - c.cx) || 1, iz = Math.sign(c.z - c.cz) || 1, W = K().wallIn + K().gap, hl = half();
    var onX = Math.random() < 0.5, wx = onX ? c.cx + ix * W : c.x, wz = onX ? c.z : c.cz + iz * W;
    var ux = onX ? -ix : 0, uz = onX ? 0 : -iz, fN = { x: -ux, y: 0, z: -uz }; // u: toward the wall; its face looks back
    var f = floorY(c.x, c.z), t = ceilY(c.x, c.z), m = Math.min(hl, (t - f) / 3);
    var foot = { x: wx - ux * hl, z: wz - uz * hl };
    var lo = [{ x: foot.x, y: f, z: foot.z, n: UP }, { x: wx, y: f + m, z: wz, n: fN }];
    var hi = [{ x: wx, y: t - m, z: wz, n: fN }, { x: foot.x, y: t, z: foot.z, n: DOWN }];
    if (up) return [{ x: c.x, y: f, z: c.z, n: UP }].concat(lo, hi, [{ x: c.x, y: t, z: c.z, n: DOWN }]);
    return [{ x: c.x, y: t, z: c.z, n: DOWN }, { x: foot.x, y: t, z: foot.z, n: DOWN }, { x: wx, y: t - m, z: wz, n: fN },
      { x: wx, y: f + m, z: wz, n: fN }, { x: foot.x, y: f, z: foot.z, n: UP }, { x: c.x, y: f, z: c.z, n: UP }];
  }

  // ---- Where it runs: doors of its room into a room next door, and the route on the plan ----
  function spaceById(id) { return (LEVEL.spaces || []).filter(function (s) { return s.id === id; })[0] || null; }
  function groupOf(spaceId) { var sp = spaceById(spaceId); return sp ? { group: sp.group || sp.id, kind: sp.kind } : null; }
  function spaceAt(x, z) { return typeof LevelGraph !== 'undefined' ? LevelGraph.spaceAt(LEVEL, x, z) : null; }
  // A door of its room into a room next door, or into a corridor (one space) whose other door opens into a room [CLAUDE]
  function exits(r) {
    var out = [], g = r.s.group, pass = env && env.passable, doors = LEVEL.doors || [];
    function open(d) { return !d.seam && d.a && d.b && (!pass || pass(d.id)); }
    doors.forEach(function (d) {
      if (!open(d)) return;
      var A = groupOf(d.a), B = groupOf(d.b); if (!A || !B) return;
      var otherId = A.group === g ? d.b : B.group === g ? d.a : null, other = otherId === d.b ? B : A;
      if (!otherId || other.group === g) return;
      if (R().kinds.indexOf(other.kind) >= 0) { out.push({ x: d.x, z: d.z, to: other.group, axis: d.axis }); return; }
      doors.forEach(function (d2) { // through the corridor to its other door
        if (d2 === d || !open(d2) || (d2.a !== otherId && d2.b !== otherId)) return;
        var far = groupOf(d2.a === otherId ? d2.b : d2.a);
        if (far && far.group !== g && R().kinds.indexOf(far.kind) >= 0) out.push({ x: d.x, z: d.z, to: far.group, axis: d.axis, next: { x: d2.x, z: d2.z, axis: d2.axis } });
      });
    });
    return out;
  }
  function markLit() {
    var lamps = (env && env.lamps || []).filter(function (l) { return l.on && l.level > 0; }), rr = G().litRange;
    corners.forEach(function (c) { c.lit = lamps.some(function (l) { return Math.hypot(l.x - c.x, l.z - c.z) < rr; }); });
  }
  // From a to b inside one room: straight in one piece, else through the open seams between a shaped room's pieces
  function inRoom(a, b) {
    var sa = spaceAt(a.x, a.z), sb = spaceAt(b.x, b.z);
    if (!sa || !sb || sa === sb) return [b];
    var seams = (LEVEL.doors || []).filter(function (d) { return d.seam && d.a && d.b; }), seen = {}, q = [{ id: sa.id, via: [] }];
    seen[sa.id] = true;
    while (q.length) {
      var cur = q.shift();
      if (cur.id === sb.id) return cur.via.concat([b]);
      seams.forEach(function (d) {
        var nx = d.a === cur.id ? d.b : d.b === cur.id ? d.a : null;
        if (nx && !seen[nx]) { seen[nx] = true; q.push({ id: nx, via: cur.via.concat([{ x: d.x, z: d.z }]) }); }
      });
    }
    return [b];
  }
  // Floor corner to floor corner in one room: along the walls (round the corner farther from the threat)
  function alongWalls(from, dest, threat, here) {
    if (!from || !dest || from.space !== dest.space) return inRoom(here, dest);
    if (Math.abs(from.cx - dest.cx) < 0.01 || Math.abs(from.cz - dest.cz) < 0.01) return [{ x: dest.x, z: dest.z }]; // same wall
    var sp = spaceById(from.space), ins = R().inset;
    var a = { x: dest.x, z: from.z }, b = { x: from.x, z: dest.z };
    if (sp) { a = { x: dest.cx === sp.x0 ? sp.x0 + ins : sp.x1 - ins, z: from.cz === sp.z0 ? sp.z0 + ins : sp.z1 - ins }; b = { x: from.cx === sp.x0 ? sp.x0 + ins : sp.x1 - ins, z: dest.cz === sp.z0 ? sp.z0 + ins : sp.z1 - ins }; }
    var th = threat || here, da = Math.hypot(a.x - th.x, a.z - th.z), db = Math.hypot(b.x - th.x, b.z - th.z);
    return [da >= db ? a : b, { x: dest.x, z: dest.z }];
  }
  function nearestCorner(r) {
    var best = null, bd = 1e9;
    corners.forEach(function (c) { if (c.up || c.group !== r.s.group) return; var d = Math.hypot(c.x - r.x, c.z - r.z); if (d < bd) { bd = d; best = c; } });
    return best;
  }
  function surfOf(n) { return !n ? 'floor' : n.y > 0.6 ? 'floor' : n.y < -0.6 ? 'ceil' : 'wall'; }
  // The whole run to target t: off the ceiling if it must, the floor route (props climbed), up to a top corner if that's where it goes
  function plan(r, t, threat) {
    var dest = byId[t.corner], here = { x: r.x, z: r.z }, out = [], own = r.s.corner ? byId[r.s.corner] : null;
    if (!dest) return [{ x: t.x, y: floorY(t.x, t.z), z: t.z, n: UP }];
    var destFloor = dest.up ? twinOf[dest.id] || dest : dest;
    if (r.surf === 'ceil') {
      if (!t.via && dest.up) return drape([here].concat(inRoom(here, dest)), 'ceil'); // across the ceiling
      var dc = own ? (own.up ? twinOf[own.id] || own : own) : nearestCorner(r); // down its own corner (or the nearest one)
      if (!dc) return [{ x: dest.x, y: spot(dest).y, z: dest.z, n: dest.up ? DOWN : UP }];
      if (Math.hypot(dc.x - r.x, dc.z - r.z) > 0.05) out = out.concat(drape([here].concat(inRoom(here, dc)), 'ceil'));
      out = out.concat(climbAt(dc, false).slice(1));
      here = { x: dc.x, z: dc.z }; own = dc;
    }
    if (!t.via && dest.up && own && !own.up && (Math.random() < K().upChance || own.id === destFloor.id)) { // up its own corner, across the ceiling
      out = out.concat(climbAt(own, true).slice(1));
      return out.concat(drape([{ x: own.x, z: own.z }].concat(inRoom(own, dest)), 'ceil'));
    }
    var pts;
    if (t.via) { // through the door (and the corridor beyond to its other door), then to the corner
      var s = G().doorStep;
      var through = function (d, from) {
        var ax = d.axis || (Math.abs(from.x - d.x) > Math.abs(from.z - d.z) ? 'x' : 'z');
        var mine = ax === 'x' ? Math.sign(from.x - d.x) || 1 : Math.sign(from.z - d.z) || 1;
        return ax === 'x' ? [{ x: d.x + mine * s, z: d.z }, { x: d.x - mine * s, z: d.z }] : [{ x: d.x, z: d.z + mine * s }, { x: d.x, z: d.z - mine * s }];
      };
      var ex = t.exit || { x: t.via.x, z: t.via.z }, door = through(ex, here);
      pts = inRoom(here, door[0]).concat([door[1]]);
      if (ex.next) { var d2 = through(ex.next, door[1]); pts = pts.concat([d2[0], d2[1]]); }
      pts = pts.concat(inRoom(pts[pts.length - 1], destFloor));
    } else pts = alongWalls(own && !own.up ? own : null, destFloor, threat, here);
    out = out.concat(drape([here].concat(pts), 'floor'));
    if (dest.up) out = out.concat(climbAt(destFloor, true).slice(1));
    return out;
  }
  function bolt(r, threat) {
    if (r.s.corner) taken[r.s.corner] = false;
    markLit();
    var th = threat || (env && env.player ? { x: env.player.x, z: env.player.z } : null);
    var mix = corners.slice(); // a top corner and the floor corner under it are as far: either may be picked
    for (var i = mix.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), w = mix[i]; mix[i] = mix[j]; mix[j] = w; }
    var t = RoachRules.refuge(R(), r.s, { x: r.x, z: r.z }, th, mix, taken, exits(r));
    if (t) { taken[t.corner] = true; r.s.target = t; r.path = plan(r, t, th); }
    else { // nowhere free to go: it stays in its corner
      r.path = [];
      if (r.s.corner) { taken[r.s.corner] = true; r.s.target = { corner: r.s.corner, group: r.s.group }; } else r.s.target = null;
    }
    st.bolts++;
    log(r, 'bolts to ' + (t ? t.corner + (t.via ? ' through a door' : '') : 'nowhere (stays)') + ', ' + r.path.length + ' points');
  }

  // ---- Orientation: its up along the surface normal, its nose along where it heads ----
  var _m = null, _q = null, _x = null, _y = null, _z = null;
  function aimQuat(n, f) {
    if (!_m) { _m = new THREE.Matrix4(); _q = new THREE.Quaternion(); _x = V(0, 0, 0); _y = V(0, 0, 0); _z = V(0, 0, 0); }
    _y.set(n.x, n.y, n.z).normalize();
    _z.set(f.x, f.y, f.z); _z.addScaledVector(_y, -_z.dot(_y));
    if (_z.lengthSq() < 1e-6) { _z.set(0, 0, 1).addScaledVector(_y, -_y.z); if (_z.lengthSq() < 1e-6) _z.set(1, 0, 0); }
    _z.normalize(); _x.crossVectors(_y, _z).normalize();
    _m.makeBasis(_x, _y, _z); return _q.setFromRotationMatrix(_m);
  }
  function make(corner, x, y, z, yaw, n) {
    if (!mats) mats = RoachModel.mats(C().model.finish);
    var model = RoachModel.make(C().model.look, { length: C().model.length, mats: mats });
    model.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
    model.position.set(x, y, z); model.quaternion.copy(aimQuat(n || UP, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }));
    model.userData.hostile = true; if (scene) scene.add(model); // 2026-11-21: Apex Sight outline
    var r = { id: nextId++, s: RoachRules.create(R(), corner), model: model, x: x, y: y, z: z, n: n || UP, surf: surfOf(n), path: [], dist: 0,
      dying: -1, spheres: [], seed: Math.random() * 7, face: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) } };
    if (corner) taken[corner.id] = true;
    list.push(r); st.spawned++;
    RoachAnim.pose(model, 'hide', 0, r.seed);
    return r;
  }
  function middle(r) { // its body's middle, a little off the surface it stands on
    var h = 0.13 * sc(); return { x: r.x + r.n.x * h, y: r.y + r.n.y * h, z: r.z + r.n.z * h };
  }

  // ---- Frame ----
  function update(dt, ctx) {
    env = ctx;
    bursts = bursts.filter(function (b) { return b.update(dt); });
    var p = ctx.player, Rr = R(), A = C().anim;
    // 2026-11-20: shots fired since the last frame (their hits are done): a Roach it missed bolts away from the shooter
    var fired = shots; shots = [];
    list.slice().forEach(function (r) {
      if (r.dying >= 0) { // swells, then the blast
        r.dying += dt;
        if (!RoachAnim.pose(r.model, 'die', r.dying, r.seed)) burst(r);
        return;
      }
      var scared = null;
      if (r.s.state === 'hiding') fired.forEach(function (sh) {
        if (scared) return;
        var c = middle(r);
        if (!RoachRules.nearMiss(Rr, sh.o, sh.d, c)) return;
        // The Roach is not behind a wall from where the shot passed it, and the shot got within G().missReach of passing it
        // (a round striking the wall or a drum beside it counts)
        var tc = (c.x - sh.o.x) * sh.d.x + (c.y - sh.o.y) * sh.d.y + (c.z - sh.o.z) * sh.d.z;
        var t = Math.max(0, tc - Rr.missR * 0.8), ta = Math.max(0, tc - G().missReach);
        var px = sh.o.x + sh.d.x * t, py = sh.o.y + sh.d.y * t, pz = sh.o.z + sh.d.z * t;
        var clear = !ctx.los || ctx.los(c.x, c.y, c.z, px, py, pz) && ctx.los(sh.o.x, sh.o.y, sh.o.z, sh.o.x + sh.d.x * ta, sh.o.y + sh.d.y * ta, sh.o.z + sh.d.z * ta);
        if (clear) { scared = sh.from || { x: sh.o.x, z: sh.o.z }; st.misses++; }
      });
      var fire = null;
      (ctx.fires || []).forEach(function (f) { var fd = Math.max(0, Math.hypot(f.x - r.x, f.z - r.z) - (f.r || 0)); if (!fire || fd < fire.dist) fire = { x: f.x, z: f.z, dist: fd }; });
      var arrived = r.s.state === 'bolting' && r.path.length === 0, aim = r.s.target;
      var ev = RoachRules.step(r.s, Rr, dt, { scared: scared, fire: fire, arrived: arrived, climbing: r.surf === 'wall' || Math.abs(r.n.y) < 0.95 });
      ev.forEach(function (e) {
        if (e.type === 'bolting') { if (e.missed) log(r, 'a shot missed it'); bolt(r, e.threat); }
        if (e.type === 'hiding') {
          if (e.stuck) { r.path = []; if (aim) taken[aim.corner] = false; log(r, 'stuck: hides where it is'); }
          else { var c = byId[r.s.corner]; if (c) { var sp = spot(c); r.x = sp.x; r.y = sp.y; r.z = sp.z; r.n = c.up ? DOWN : UP; r.face = { x: Math.sin(c.yaw), y: 0, z: Math.cos(c.yaw) }; } }
          r.surf = surfOf(r.n);
        }
      });
      // Run along the path, over whatever surface each leg is on
      var moved = 0;
      if (r.s.state === 'bolting' && r.path.length) {
        var step = A.runSpeed * dt;
        while (step > 1e-6 && r.path.length) {
          var w = r.path[0], dx = w.x - r.x, dy = w.y - r.y, dz = w.z - r.z, dd = Math.hypot(dx, dy, dz);
          r.n = w.n;
          if (dd > 1e-4) r.face = { x: dx / dd, y: dy / dd, z: dz / dd };
          if (dd <= step) { r.x = w.x; r.y = w.y; r.z = w.z; step -= dd; moved += dd; r.path.shift(); }
          else { r.x += dx / dd * step; r.y += dy / dd * step; r.z += dz / dd * step; moved += step; step = 0; }
        }
        r.surf = surfOf(r.n);
      }
      r.dist += moved;
      // 2026-11-25 (Laurent): the cricket chirp, every chirpEvery s, heard within chirpRange (3D)
      var SN = G().sound, ce = SN.chirpEvery;
      if (ce) {
        if (r.chirpT == null) r.chirpT = Math.random() * ce[1];
        r.chirpT -= dt;
        if (r.chirpT <= 0) {
          r.chirpT = ce[0] + Math.random() * (ce[1] - ce[0]);
          if (p && Math.hypot(r.x - p.x, (typeof p.y === 'number' ? r.y - p.y : 0), r.z - p.z) <= SN.chirpRange) cue(r, 'roachChirp', SN.chirpRange);
        }
      }
      if (moved > 0) { r.runT = (r.runT || 0) - dt; if (r.runT <= 0) { r.runT = G().sound.runEvery * (0.9 + Math.random() * 0.2); cue(r, 'roachRun', G().sound.runRange); } } else r.runT = 0; // R4: the scuttle
      r.model.quaternion.rotateTowards(aimQuat(r.n, r.face), G().turnRate * dt);
      r.model.position.set(r.x, r.y, r.z);
      if (ctx.inView) r.model.visible = ctx.inView(r.x, r.z, 1); // 2026-11-18: skinned parts are never culled, so skip far ones by hand
      var pose = r.s.state === 'bolting' ? 'run' : 'hide';
      RoachAnim.pose(r.model, pose, r.s.t + r.seed, r.seed, { dist: r.dist });
    });
  }
  function shot(o, d, from) {
    if (!list.length || !o || !d) return;
    shots.push({ o: { x: o.x, y: o.y, z: o.z }, d: { x: d.x, y: d.y, z: d.z }, from: from ? { x: from.x, z: from.z } : null });
  }

  // ---- Hits, death, the blast, the drop ----
  var _f = null, _u = null;
  function axes(r) { // its nose and its up, from the model's turn
    if (!_f) { _f = V(0, 0, 0); _u = V(0, 0, 0); }
    _f.set(0, 0, 1).applyQuaternion(r.model.quaternion); _u.set(0, 1, 0).applyQuaternion(r.model.quaternion);
    return { f: _f, u: _u };
  }
  function targets() {
    var out = [], k = sc(), rr = G().hitR * k;
    list.forEach(function (r) {
      if (r.dying >= 0 || r.s.state === 'dead') return;
      var a = axes(r), off = 0.2 * k, h = 0.13 * k, cx = r.x + a.u.x * h, cy = r.y + a.u.y * h, cz = r.z + a.u.z * h;
      r.spheres.length = 0;
      r.spheres.push({ x: cx + a.f.x * off, y: cy + a.f.y * off, z: cz + a.f.z * off, r: rr, part: 'body' }, { x: cx - a.f.x * off, y: cy - a.f.y * off, z: cz - a.f.z * off, r: rr, part: 'body' });
      out.push({ id: 'roach' + r.id, roach: r, spheres: r.spheres });
    });
    return out;
  }
  function hit(r, dmg, part, kind, src) {
    if (!r || r.dying >= 0 || r.s.state === 'dead') return false;
    var ev = RoachRules.hit(r.s, R(), dmg), dead = false;
    ev.forEach(function (e) {
      if (e.type === 'dead') { dead = true; die(r, e.drop); }
      if (e.type === 'bolting') bolt(r, env && env.player ? { x: env.player.x, z: env.player.z } : null);
    });
    log(r, dead ? 'killed (' + kind + ')' : 'hurt ' + dmg + ' (' + kind + '), ' + r.s.hp + ' HP left');
    return dead;
  }
  function die(r, drop) {
    r.dying = 0; r.drop = drop;
    if (r.s.corner) taken[r.s.corner] = false;
    if (r.s.target) taken[r.s.target.corner] = false;
    st.killed++;
  }
  function burst(r) {
    var U = r.model.userData, a = axes(r), hb = G().burstY * sc() + U.bodyRest.y, at = V(r.x + a.u.x * hb, r.y + a.u.y * hb, r.z + a.u.z * hb);
    cue(r, 'roachBurst', G().sound.burstRange); // R4
    if (scene) { bursts.push(RoachAnim.burst(scene, at, U.scale, floorY(r.x, r.z))); scene.remove(r.model); }
    list = list.filter(function (q) { return q !== r; });
    var d = r.drop;
    if (d && Math.random() < R().dropChance && typeof Loot !== 'undefined' && typeof LootRules !== 'undefined') {
      var it = LootRules.pickItem(CONFIG.loot, 'bio:' + d.id, 'common', Math.random);
      if (it) { Loot.drop(it, r.x, r.z); st.drops++; }
    }
  }
  function segment(a, b) {
    var rr = G().hitR * sc() + 0.05;
    list.slice().forEach(function (r) {
      if (r.dying >= 0) return;
      var c = middle(r), abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz || 1;
      var u = Math.max(0, Math.min(1, ((c.x - a.x) * abx + (c.y - a.y) * aby + (c.z - a.z) * abz) / l2));
      var dx = a.x + abx * u - c.x, dy = a.y + aby * u - c.y, dz = a.z + abz * u - c.z;
      if (dx * dx + dy * dy + dz * dz < rr * rr * 4) hit(r, R().hp, 'body', 'thrown', null);
    });
  }

  // ---- Debug and checks ----
  function spawnInFront(player, dist) {
    var dd = dist == null ? G().spawnFront : dist, fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), x = player.x + fx * dd, z = player.z + fz * dd;
    var r = make(null, x, floorY(x, z), z, Math.atan2(-fx, -fz), UP);
    var sp = spaceAt(r.x, r.z);
    if (sp) r.s.group = sp.group || sp.id;
    return r;
  }
  function state() { return list.map(function (r) { return { id: r.id, state: r.s.state, hp: r.s.hp, corner: r.s.corner, surf: r.surf, x: +r.x.toFixed(2), y: +r.y.toFixed(2), z: +r.z.toFixed(2), left: r.path.length, dying: r.dying >= 0 }; }); }
  function info() {
    var by = {}, up = 0; list.forEach(function (r) { by[r.s.state] = (by[r.s.state] || 0) + 1; if (r.surf === 'ceil') up++; });
    return 'ROACHES ' + list.length + ' (' + Object.keys(by).map(function (k) { return k + ' ' + by[k]; }).join(', ') + ', on the ceiling ' + up + ')  corners ' + corners.length + '  killed ' + st.killed;
  }
  return { warmProbes: warmProbes, init: init, reset: reset, clear: clear, update: update, shot: shot, targets: targets, hit: hit, segment: segment,
    spawnInFront: spawnInFront, state: state, info: info, stats: function () { return st; }, heard: function () { return heard; }, corners: function () { return corners; },
    setDebug: function (on) { debugOn = !!on; }, all: function () { return list; },
    paths: function () { return list.map(function (r) { return { id: r.id, path: r.path.map(function (w) { return { x: +w.x.toFixed(2), y: +w.y.toFixed(2), z: +w.z.toFixed(2), s: surfOf(w.n) }; }) }; }); },
    groundAt: function (x, z) { return groundAt(x, z); }, plan: function (r, cornerId) { var c = byId[cornerId]; return c ? plan(r, { corner: c.id, group: c.group, x: c.x, z: c.z }, null) : null; } };
})();
