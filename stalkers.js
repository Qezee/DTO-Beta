// Stalkers in the game (2026-11-30, Moondocks; moondocks-blackouts-stalkers-build-plan.md B4). Rules: rules/stalker.js (StalkerRules,
// CONFIG.stalkers.rules). Model: models/stalker-model.js (look CONFIG.stalkers.look, a random two-tone each, R1799). Motion: anim/stalker-anim.js.
// Game numbers: CONFIG.stalkers.game. HP and armour: CONFIG.stalkers.hp / .armour (140, Armour 1 body and head, R2065).
//
// A pack of three comes out at the Mine Gate when a blackout cuts the power (Stalkers.blackout('cut'), R2045 A) and walks up the tunnel and
// the Incline (R2046). When the power is back (Stalkers.blackout('back')) every one burrows away. They walk routes through open doors and up
// stairs, burrow through walls, floors and ceilings (StalkerRules.burrowExit), climb walls and walk the ceiling while prowling (R1798),
// turn back from lights (the Moths' light list, R2052), bite you, Pirates and Astropods, and Pirates fire back (pirates.js).
//
// Stalkers.update(dt, ctx)  ctx: { player, view (look direction), los(ax, ay, az, bx, by, bz), passable(doorId), hurtPlayer(dmg, st), inView(x, z, r) }
// Stalkers.hear(kind, radius, at, maker)  a noise (game.js onNoise): maker 'player', a Pirate or an Astropod
// Stalkers.targets() / hit(st, dmg, part, kind, src, byActor) -> killed / aimPoint(st) / hunting() / all() / byId(id)
var Stalkers = (function () {
  var scene = null, list = [], packs = [], nextId = 1, debugOn = false, lastEv = [], heardN = {}, t = 0;
  var V1 = null, V2 = null, M4 = null, BX = null;
  function C() { return CONFIG.stalkers; }
  function R() { return CONFIG.stalkers.rules; }
  function G() { return CONFIG.stalkers.game; }
  function rnd(a, b) { return a + (b - a) * Math.random(); }
  function on() { return typeof LEVEL !== 'undefined' && !!LEVEL.blackouts; }
  function floorOf(x) { return LevelGraph.floorOf(LEVEL, x); }
  function shift(f) { return LevelGraph.floorShift(LEVEL, f); }
  function spaceAt(x, z) { return LevelGraph.spaceAt(LEVEL, x, z); }
  function spaceById(id) { return LevelGraph.byId(LEVEL)[id] || null; }
  function hyp(dx, dz) { return Math.sqrt(dx * dx + dz * dz); }

  function init(sc) { scene = sc; V1 = new THREE.Vector3(); V2 = new THREE.Vector3(); M4 = new THREE.Matrix4(); BX = new THREE.Vector3(); }
  function clear() { list.forEach(function (st) { if (scene && st.holder) scene.remove(st.holder); }); list = []; packs = []; }
  function reset() { clear(); nextId = 1; lastEv = []; heardN = {}; t = 0; }

  // ---- The model: the viewer's, with each part's meshes merged per material (113 meshes down to a few dozen draw calls) ----
  // Every mesh is moved up to the nearest part the motion turns (body, neck, head, plates, mandibles, forceps, tail joints, legs) and merged
  // there per material; the groups the motion never turns stay in place, empty, with their floor-guard points (StalkerAnim reads those)
  function mergeRigid(root) {
    var ud = root.userData, anim = [root];
    [ud.body, ud.neck, ud.head].forEach(function (o) { if (o) anim.push(o); });
    (ud.plates || []).forEach(function (p) { anim.push(p.g); }); (ud.mands || []).forEach(function (m) { anim.push(m.g); });
    (ud.forceps || []).forEach(function (f) { anim.push(f.g); }); (ud.abd || []).forEach(function (j) { anim.push(j); });
    (ud.legs || []).forEach(function (l) { anim.push(l.hip); anim.push(l.knee); });
    root.updateMatrixWorld(true);
    var groups = {}, inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
    root.traverse(function (m) {
      if (!m.isMesh || Array.isArray(m.material)) return;
      var anc = m.parent; while (anc && anim.indexOf(anc) < 0) anc = anc.parent;
      if (!anc) return;
      var k = anc.uuid + '|' + m.material.uuid;
      (groups[k] = groups[k] || { anc: anc, list: [] }).list.push(m);
    });
    Object.keys(groups).forEach(function (k) {
      var G0 = groups[k], g = G0.list; if (g.length < 2) return;
      inv.copy(G0.anc.matrixWorld).invert();
      var pos = [], nor = [];
      g.forEach(function (m) {
        rel.multiplyMatrices(inv, m.matrixWorld);
        var geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        geo.applyMatrix4(rel); if (!geo.attributes.normal) geo.computeVertexNormals();
        pos.push(geo.attributes.position.array); nor.push(geo.attributes.normal.array); geo.dispose();
      });
      var n = pos.reduce(function (s, a) { return s + a.length; }, 0), P = new Float32Array(n), N = new Float32Array(n), o = 0;
      pos.forEach(function (a, i) { P.set(a, o); N.set(nor[i], o); o += a.length; });
      var mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(P, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      mg.computeBoundingSphere();
      var mesh = new THREE.Mesh(mg, g[0].material); mesh.castShadow = g[0].castShadow; mesh.receiveShadow = g[0].receiveShadow;
      g.forEach(function (m) { m.parent.remove(m); m.geometry.dispose(); });
      G0.anc.add(mesh);
    });
    var c = 0; root.traverse(function (o) { if (o.isMesh) c++; }); return c;
  }

  function makeOne(pack, x, z, yaw) {
    var model = StalkerModel.make(C().look, { palette: 'random' });
    model.userData.drawMeshes = mergeRigid(model);
    var holder = new THREE.Group(); holder.add(model); holder.matrixAutoUpdate = false;
    if (scene) scene.add(holder);
    var id = nextId++, sp = spaceAt(x, z);
    var st = { id: id, kind: 'stalker', s: StalkerRules.create(id, C().hp), pack: pack, x: x, z: z, y: 0, yaw: yaw || 0, space: sp ? sp.id : null,
      holder: holder, model: model, surf: 'floor', climbT: rnd(G().climb.every[0], G().climb.every[1]), routeT: 0, route: null, routeTo: null,
      burrowT: 0, burrowTo: null, heard: {}, goal: null, pauseT: 0, attackT: 0, hurtT: 0, deadT: 0, stepT: 0, moveSpeed: 0, powerBack: false,
      trans: null, dig: null, emerge: null, retreatGoal: null, wallPt: null, look: 0, hp: C().hp };
    pack.ids.push(id); list.push(st);
    return st;
  }

  // A pack of three at the Mine Gate (or at `at`: { x, z }), the plan's start: arriving
  function spawnPack(at) {
    var sp = at ? spaceAt(at.x, at.z) : spaceById(G().spawnSpace);
    if (!sp) return [];
    var c = at || SpaceShape.centre(sp), pack = StalkerRules.createPack([]), out = [], A = spaceById(G().arriveSpace);
    var face = A ? Math.atan2(A.x0 - c.x, ((A.z0 + A.z1) / 2) - c.z) : 0;
    packs.push(pack);
    for (var i = 0; i < R().packSize; i++) {
      var a = i * 2.1, q = SpaceShape.clamp(sp, c.x + Math.cos(a) * G().spread * (i ? 1 : 0), c.z + Math.sin(a) * G().spread * (i ? 1 : 0), G().radius + 0.2);
      var st = makeOne(pack, q.x, q.z, face);
      if (at) { st.s.state = 'prowl'; st.s.arrived = true; } // put down by hand somewhere: already on its rounds
      out.push(st);
    }
    cue(out[0], 'howl', 0.6, G().sound.howlRange); // they announce themselves, far off (placeholder)
    return out;
  }
  // Debug: a pack prowling where you look, dist m ahead
  function spawnInFront(player, dist) {
    var d = dist || 8, x = player.x - Math.sin(player.yaw) * d, z = player.z - Math.cos(player.yaw) * d;
    if (!spaceAt(x, z)) { x = player.x; z = player.z; }
    return spawnPack({ x: x, z: z });
  }

  // The blackout's steps (game.js blackoutEvent): 'cut' brings a new pack (R2045 A), 'back' sends every Stalker away
  function blackout(ev) {
    if (!on()) return;
    if (ev === 'cut') spawnPack(null);
    if (ev === 'back') list.forEach(function (st) { st.powerBack = true; });
  }

  // ---- Noises: you, a Pirate or an Astropod; heard within the noise's radius by walking distance (doors do not stop it) ----
  // maker: 'player', a Pirate or an Astropod (null: nobody it could hunt, a door on its own)
  function hear(kind, radius, at, maker) {
    if (!list.length || !(radius > 0) || !at || !maker) return;
    var who = maker === 'player' ? { id: 'player', kind: 'player' } : maker.kind === 'pirate' ? { id: 'p' + maker.id, kind: 'pirate' } : { id: 'a' + maker.id, kind: 'astropod' };
    var from = spaceAt(at.x, at.z); if (!from) return;
    list.forEach(function (st) {
      if (st.s.state === 'dead' || st.s.state === 'gone' || !st.space) return;
      // quick check in each floor's own x (B5 2026-11-30: world x set floors 1,000 m apart, so a noise on another floor was never heard)
      if (hyp(at.x - shift(floorOf(at.x)) - (st.x - shift(floorOf(st.x))), at.z - st.z) > radius) return;
      var d = NavRules.pathDistance(LEVEL, { x: at.x, z: at.z, space: from.id }, { x: st.x, z: st.z, space: st.space }, null);
      if (d <= radius) st.heard[who.id] = true;
    });
  }

  // ---- What it senses this frame ----
  function preyList(st, ctx) {
    var out = [], pl = ctx.player, R0 = R(), G0 = G(), eyeY = G0.headY, ref = st.pack.prey || st.s.prey, ho = G0.headAhead * C().length;
    // distances from its head (its middle is headAhead of its length behind it): the bite reach is the jaws'
    function see(x, y, z, dist) { return dist <= R0.sight.lit && st.y < 0.5 && ctx.los(st.x, eyeY, st.z, x, y, z); }
    // you
    var dp = Math.max(0, hyp(pl.x - st.x, pl.z - st.z) - ho), lit = Look.beam().level > 0;
    out.push({ id: 'player', kind: 'player', dist: dp, lit: lit, alive: pl.hp > 0, heard: !!st.heard.player, seen: pl.hp > 0 && see(pl.x, Player.eyeHeight(pl) - 0.4, pl.z, dp), x: pl.x, z: pl.z });
    // Pirates
    if (typeof Pirates !== 'undefined') Pirates.all().forEach(function (q) {
      var key = 'p' + q.id, d = Math.max(0, hyp(q.x - st.x, q.z - st.z) - ho), mine = ref && ref.id === key;
      if (d > G0.preyNear && !mine && !st.heard[key]) return;
      var alive = q.hp > 0 && q.mode !== 'dead';
      out.push({ id: key, kind: 'pirate', dist: d, lit: !!q.flashlight, alive: alive, heard: !!st.heard[key], seen: alive && see(q.x, 1.2, q.z, d), x: q.x, z: q.z, ref: q });
    });
    // Astropods on the floor (one on a wall or ceiling is out of its reach) (R2056)
    if (typeof Astropods !== 'undefined' && R0.astropods) Astropods.all().forEach(function (p) {
      var key = 'a' + p.id, d = Math.max(0, hyp(p.x - st.x, p.z - st.z) - ho), mine = ref && ref.id === key;
      if (d > G0.preyNear && !mine) return;
      var alive = p.hp > 0 && p.mode !== 'dead' && (mine || Astropods.nearFloor(p));
      out.push({ id: key, kind: 'astropod', dist: d, lit: false, alive: alive, heard: !!st.heard[key], seen: alive && see(p.x, 0.4, p.z, d), x: p.x, z: p.z, ref: p });
    });
    return out;
  }
  // Every light this frame, once (positions, beams); per Stalker only the ones that reach it are tested with a sight line
  function gatherLights(ctx) {
    var out = [], pl = ctx.player, F = CONFIG.look.flashlight, GL = G().lights;
    var bm = Look.beam();
    if (bm.level > 0 && pl.hp > 0) {
      var V = ctx.view || { x: -Math.sin(pl.yaw), z: -Math.cos(pl.yaw) }, fl = hyp(V.x, V.z) || 1;
      out.push({ kind: 'player', x: pl.x, y: Player.eyeHeight(pl), z: pl.z, fx: V.x / fl, fz: V.z / fl, half: Math.min(1.2, F.angle * (bm.width || 1)), range: F.distance });
    }
    if (Weapons.flaming && Weapons.flaming()) {
      var V2d = ctx.view || { x: -Math.sin(pl.yaw), z: -Math.cos(pl.yaw) }, f2 = hyp(V2d.x, V2d.z) || 1, wk = Weapons.id && Weapons.id() === 'welder' ? 'welder' : 'torch';
      out.push({ kind: wk, x: pl.x, y: Player.eyeHeight(pl) - 0.3, z: pl.z, fx: V2d.x / f2, fz: V2d.z / f2, half: 0.5, range: GL.flame });
    }
    (Weapons.flares() || []).forEach(function (f) { out.push({ kind: 'flare', x: f.x, y: Math.max(0.3, f.y || 0.3), z: f.z, range: GL.flare }); });
    if (typeof LightSticks !== 'undefined') LightSticks.list().forEach(function (s) { out.push({ kind: 'lightstick', x: s.x, y: (s.y || 0) + 0.05, z: s.z, range: R().lights.lightstick }); });
    if (typeof Pirates !== 'undefined') Pirates.all().forEach(function (q) {
      if (!(q.hp > 0) || q.mode === 'dead') return;
      if (q.flashlight) out.push({ kind: 'pirate', x: q.x, y: 1.45, z: q.z, fx: Math.sin(q.yaw), fz: Math.cos(q.yaw), half: F.angle * 1.6, range: GL.pirateRange });
      if (q.flameT > 0) out.push({ kind: 'torch', x: q.x, y: 1.2, z: q.z, fx: Math.sin(q.yaw), fz: Math.cos(q.yaw), half: 0.5, range: GL.flame });
    });
    // Darksights, muzzle flashes and lamps are never listed: they never turn it back (R2052)
    return out;
  }
  function lightsOn(st, base, ctx) {
    var out = [], by = st.y > 0.5 ? st.y : 0.5, slack = G().lights.beamSlack;
    base.forEach(function (L) {
      var dx = st.x - L.x, dz = st.z - L.z, dy = by - L.y, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > (L.range || 30) + 1) return;
      var hits = true;
      if (L.fx !== undefined) { var hd = hyp(dx, dz) || 1e-3, cosA = (dx * L.fx + dz * L.fz) / hd; hits = Math.acos(Math.max(-1, Math.min(1, cosA))) <= L.half + slack + Math.atan2(G().radius, Math.max(0.5, hd)); }
      if (!hits) return;
      var clear = ctx.los(L.x, L.y, L.z, st.x, by, st.z);
      out.push({ kind: L.kind, dist: d, range: L.range, clear: clear, hits: true, x: L.x, z: L.z });
    });
    return out;
  }

  // ---- Walls ----
  // The point on its room's edge nearest to it, or along a direction: { x, z, nx, nz (out of the room), dist }
  function wallNearest(st) {
    var sp = spaceById(st.space); if (!sp) return null;
    var W = CONFIG.level.wallThickness / 2, c = [[st.x - sp.x0, -1, 0], [sp.x1 - st.x, 1, 0], [st.z - sp.z0, 0, -1], [sp.z1 - st.z, 0, 1]], b = c[0];
    c.forEach(function (q) { if (q[0] < b[0]) b = q; });
    var x = b[1] < 0 ? sp.x0 : b[1] > 0 ? sp.x1 : st.x, z = b[2] < 0 ? sp.z0 : b[2] > 0 ? sp.z1 : st.z;
    return { x: x - b[1] * W, z: z - b[2] * W, nx: b[1], nz: b[2], dist: Math.max(0, b[0] - W) };
  }
  // B5 2026-11-30: a wall with a room behind it first (the prey's room, else the room nearest the prey). The straight line alone left the
  // Workshop through its east wall by the corner, with no room behind, so the Stalker came back out in the Workshop and dug again for ever
  function wallToward(st, tx, tz) {
    var sp = spaceById(st.space); if (!sp) return null;
    var W = CONFIG.level.wallThickness / 2, B = R().burrow, tsp = spaceAt(tx, tz), best = null, m = 0.8;
    function cl(v, a, b) { return Math.max(a + m, Math.min(b - m, v)); }
    [[sp.x0, -1, 0], [sp.x1, 1, 0], [sp.z0, 0, -1], [sp.z1, 0, 1]].forEach(function (e) {
      var x = e[1] ? e[0] : cl(tx, sp.x0, sp.x1), z = e[1] ? cl(tz, sp.z0, sp.z1) : e[0];
      var bx = x + e[1] * B.through, bz = z + e[2] * B.through, bs = spaceAt(bx, bz);
      if (!bs || bs.id === sp.id || (B.noKinds || []).indexOf(bs.kind) >= 0) return;
      var score = hyp(bx - tx, bz - tz) + (tsp && bs.id === tsp.id ? 0 : 25) + 0.3 * hyp(x - st.x, z - st.z);
      if (!best || score < best.score) best = { x: x - e[1] * W, z: z - e[2] * W, nx: e[1], nz: e[2], dist: Math.max(0, hyp(x - st.x, z - st.z) - W), score: score };
    });
    return best || wallLine(st, tx, tz);
  }
  function wallLine(st, tx, tz) {
    var sp = spaceById(st.space); if (!sp) return null;
    var dx = tx - st.x, dz = tz - st.z, best = null, W = CONFIG.level.wallThickness / 2;
    [[sp.x0, -1, 0], [sp.x1, 1, 0], [sp.z0, 0, -1], [sp.z1, 0, 1]].forEach(function (e) {
      var k = e[1] ? (dx ? (e[0] - st.x) / dx : -1) : (dz ? (e[0] - st.z) / dz : -1);
      if (!(k > 0)) return;
      var x = st.x + dx * k, z = st.z + dz * k;
      if (e[1] && (z < sp.z0 - 0.01 || z > sp.z1 + 0.01)) return;
      if (e[2] && (x < sp.x0 - 0.01 || x > sp.x1 + 0.01)) return;
      var d = hyp(x - st.x, z - st.z);
      if (!best || d < best.dist) best = { x: x - e[1] * W, z: z - e[2] * W, nx: e[1], nz: e[2], dist: Math.max(0, d - W) };
    });
    return best;
  }
  // Stair holes and the gantry voids (R2054: no burrow comes out over one); lift cars are their own spaces (kind 'elevator')
  function holeAt(f, xl, z) {
    return (LEVEL.shafts || []).some(function (s) {
      var lo = s.lo; if (!lo) return false;
      var x = xl + shift(f) - (f === s.upper ? (s.dx || 0) : 0);
      return (f === s.lower || f === s.upper) && x > lo.x0 - 0.3 && x < lo.x1 + 0.3 && z > lo.z0 - 0.3 && z < lo.z1 + 0.3;
    });
  }
  function exitFor(st, why) {
    var f = floorOf(st.x), sh = shift(f), w;
    var geo = { spaceAt: function (fl, xl, z) { return spaceAt(xl + shift(fl), z); }, hole: holeAt,
      rectOf: function (id) { var s = spaceById(id); return s ? { x0: s.x0 - sh, x1: s.x1 - sh, z0: s.z0, z1: s.z1 } : null; } };
    var at;
    if (why === 'reach' && st.burrowTo) {
      w = st.burrowTo;
      at = w.dir ? { x: st.x - sh, z: st.z, floor: f, space: st.space, dir: w.dir } : { x: w.x - sh, z: w.z, floor: f, space: st.space, nx: w.nx, nz: w.nz };
    } else {
      w = st.wallPt || wallNearest(st);
      at = { x: (w ? w.x : st.x) - sh, z: w ? w.z : st.z, floor: f, space: st.space, nx: w ? w.nx : 1, nz: w ? w.nz : 0 };
    }
    var e = StalkerRules.burrowExit(R(), at, geo, Math.random() < 0.5 ? -1 : 1);
    e.wx = e.x + shift(e.floor);
    e.nx = at.nx || 0; e.nz = at.nz || 0;
    return e;
  }

  // ---- Routes: open doors and the stairs (the Incline, S1, S2); never the lift or the gantry voids ----
  var passFn = null;
  function passable(ctx) {
    if (passFn && passFn.ctx === ctx.passable) return passFn;
    passFn = function (id) { return ctx.passable(id); };
    passFn.ctx = ctx.passable;
    passFn.link = function (d) { return d.kind === 'shaft' && !d.downOnly && stairOf(d); };
    return passFn;
  }
  function stairOf(d) { var id = String(d.id).replace(/^shaft-/, ''); return (LEVEL.shafts || []).filter(function (s) { return s.id === id && s.stairs; })[0] || null; }
  var LINKS = { links: true };
  // Where to head for goal { x, z, space } this frame: { x, z, link } or null when no walking way exists
  function steerPoint(st, goal, ctx) {
    if (!st.space || !goal.space || st.space === goal.space) return { x: goal.x, z: goal.z };
    if (st.routeT <= 0 || st.routeTo !== goal.space || !st.route) {
      st.route = NavRules.route(LEVEL, st.space, goal.space, passable(ctx), LINKS); st.routeT = G().routeEvery; st.routeTo = goal.space;
    }
    var rt = st.route; if (!rt) return null;
    var d = null; for (var i = 0; i < rt.length; i++) { if (rt[i].a === st.space || rt[i].b === st.space) { d = rt[i]; break; } }
    if (!d) { st.route = null; return { x: goal.x, z: goal.z }; }
    if (d.kind === 'shaft') { var e = NavRules.linkEnd(d, st.space); return { x: e.x, z: e.z, link: d }; }
    var other = d.a === st.space ? d.b : d.a;
    var lat = d.axis === 'x' ? Math.abs(st.z - d.z) : Math.abs(st.x - d.x), along = d.axis === 'x' ? Math.abs(st.x - d.x) : Math.abs(st.z - d.z);
    var half = Math.max(0.5, (d.w || d.width || 2) / 2 - G().radius - 0.2); // anywhere across a wide doorway (the Mine Gate's is 10 m), not only its middle
    if (lat < half && along < 2.4) { var fx = d.axis === 'x' ? 0 : st.x - d.x, fz = d.axis === 'x' ? st.z - d.z : 0, far = NavRules.doorSidePoint(LEVEL, d, other, 2.0); return { x: far.x + fx, z: far.z + fz, door: d }; }
    var lo = Math.max(-half, Math.min(half, d.axis === 'x' ? st.z - d.z : st.x - d.x)), near = NavRules.doorSidePoint(LEVEL, d, st.space, 1.6);
    return { x: near.x + (d.axis === 'x' ? 0 : lo), z: near.z + (d.axis === 'x' ? lo : 0), door: d };
  }
  // Up or down a flight (or the Incline): along the stairs from its end to the other end, rising or sinking H, then on the other floor
  function startTransit(st, d) {
    var s = stairOf(d); if (!s) return false;
    var fromLower = (d.a === s.lowerSpace && st.space === d.a) || (d.b === s.lowerSpace && st.space === d.b);
    var e0 = NavRules.linkEnd(d, st.space), other = d.a === st.space ? d.b : d.a, e1 = NavRules.linkEnd(d, other);
    var dx = s.dx || (shift(s.upper) - shift(s.lower));
    var to = fromLower ? { x: e1.x - dx, z: e1.z } : { x: e1.x + dx, z: e1.z };
    st.trans = { t: 0, x0: e0.x, z0: e0.z, x1: to.x, z1: to.z, y1: fromLower ? s.H : -s.H, shift: fromLower ? dx : -dx, space: other,
      len: Math.max(1, hyp(to.x - e0.x, to.z - e0.z)) };
    st.yaw = Math.atan2(to.x - e0.x, to.z - e0.z); st.route = null;
    return true;
  }
  function transitStep(st, dt, speed) {
    var T = st.trans; T.t += dt * Math.max(speed, 1) / T.len;
    var k = Math.min(1, T.t);
    st.x = T.x0 + (T.x1 - T.x0) * k; st.z = T.z0 + (T.z1 - T.z0) * k; st.y = T.y1 * k;
    if (k >= 1) { st.x = T.x1 + T.shift; st.y = 0; st.space = T.space; st.trans = null; }
  }

  // ---- Moving ----
  function turnTo(st, tx, tz, dt) {
    var want = Math.atan2(tx - st.x, tz - st.z), d = want - st.yaw;
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    var m = G().turn * dt; st.yaw += Math.max(-m, Math.min(m, d));
    return Math.abs(d);
  }
  function openDoorNear(x, z, ctx) {
    var ds = LEVEL.doors; for (var i = 0; i < ds.length; i++) { var d = ds[i]; if (Math.abs(d.x - x) < 1.2 && Math.abs(d.z - z) < 1.2 && ctx.passable(d.id)) return true; }
    return false;
  }
  // Walk toward (gx, gz) at speed; keeps inside rooms and open doorways. Returns the distance left.
  function walk(st, gx, gz, speed, dt, ctx, keepRoom) {
    var dist = hyp(gx - st.x, gz - st.z);
    if (dist < 0.05 || speed <= 0) { st.moveSpeed = 0; return dist; }
    var off = turnTo(st, gx, gz, dt), v = speed * (off > 1.2 ? 0.25 : 1), step = Math.min(dist, v * dt);
    var nx = st.x + Math.sin(st.yaw) * step, nz = st.z + Math.cos(st.yaw) * step, ns = spaceAt(nx, nz);
    if (keepRoom) { var sp = spaceById(st.space); if (sp) { var q = SpaceShape.clamp(sp, nx, nz, G().radius); nx = q.x; nz = q.z; ns = sp; } }
    if (ns || openDoorNear(nx, nz, ctx)) { st.x = nx; st.z = nz; if (ns) st.space = ns.id; st.moveSpeed = step / dt; }
    else st.moveSpeed = 0;
    return dist - step;
  }
  function goTo(st, goal, speed, dt, ctx) {
    var p = steerPoint(st, goal, ctx);
    if (!p) return Infinity;
    if (p.link) { if (hyp(p.x - st.x, p.z - st.z) < 0.8 && startTransit(st, p.link)) return 1; }
    walk(st, p.x, p.z, speed, dt, ctx, false);
    return hyp(goal.x - st.x, goal.z - st.z) + (p.x !== goal.x || p.z !== goal.z ? 2 : 0);
  }
  function wanderGoal(st) {
    var f = floorOf(st.x), cands = LEVEL.spaces.filter(function (s) {
      return floorOf(s.x0 + 0.5) === f && s.kind !== 'airlock' && s.kind !== 'elevator' && s.id !== st.space;
    });
    var near = cands.filter(function (s) { var c = SpaceShape.centre(s); return hyp(c.x - st.x, c.z - st.z) < 35; });
    var pool = near.length ? near : cands; if (!pool.length) return null;
    var s = pool[Math.floor(Math.random() * pool.length)], c = SpaceShape.centre(s), q = SpaceShape.clamp(s, c.x + rnd(-2, 2), c.z + rnd(-2, 2), 1);
    return { x: q.x, z: q.z, space: s.id };
  }

  // Walls and ceilings while prowling (R1798): to the nearest wall, up it, along the ceiling, down a wall
  function climbStep(st, dt, ctx, speed) {
    var CL = G().climb, sp = spaceById(st.space), h = sp ? (sp.h || 4) : 4;
    if (st.surf === 'toWall') {
      var w = st.wallPt; if (!w) { st.surf = 'floor'; return false; }
      if (walk(st, w.x - w.nx * 0.35, w.z - w.nz * 0.35, speed, dt, ctx, true) < 0.15) { st.surf = 'up'; st.surfT = 0; st.wallN = { nx: -w.nx, nz: -w.nz }; st.x = w.x - w.nx * 0.05; st.z = w.z - w.nz * 0.05; }
      return true;
    }
    if (st.surf === 'up' || st.surf === 'down') {
      st.surfT += dt * CL.speed / Math.max(1, h); var k = Math.min(1, st.surfT);
      st.y = st.surf === 'up' ? h * k : h * (1 - k); st.moveSpeed = CL.speed;
      if (k >= 1) {
        if (st.surf === 'up') { st.surf = 'ceiling'; st.y = h; st.surfT = rnd(CL.ceiling[0], CL.ceiling[1]); var p = SpaceShape.clamp(sp, st.x + st.wallN.nx * 1.2, st.z + st.wallN.nz * 1.2, G().radius); st.x = p.x; st.z = p.z; st.goal = null; }
        else { st.surf = 'floor'; st.y = 0; st.climbT = rnd(CL.every[0], CL.every[1]); var p2 = SpaceShape.clamp(sp, st.x + st.wallN.nx * 1.0, st.z + st.wallN.nz * 1.0, G().radius); st.x = p2.x; st.z = p2.z; }
      }
      return true;
    }
    if (st.surf === 'ceiling') {
      st.y = h; st.surfT -= dt;
      if (!st.goal || st.goal.space !== st.space) { var q = SpaceShape.clamp(sp, st.x + rnd(-6, 6), st.z + rnd(-6, 6), G().radius); st.goal = { x: q.x, z: q.z, space: st.space }; }
      if (walk(st, st.goal.x, st.goal.z, speed, dt, ctx, true) < 0.3) st.goal = null;
      if (st.surfT <= 0) { var w2 = wallNearest(st); st.surf = 'toWallTop'; st.wallPt = w2; }
      return true;
    }
    if (st.surf === 'toWallTop') {
      var w3 = st.wallPt; st.y = h;
      if (!w3 || walk(st, w3.x - w3.nx * 0.35, w3.z - w3.nz * 0.35, speed, dt, ctx, true) < 0.15) { st.surf = 'down'; st.surfT = 0; st.wallN = w3 ? { nx: -w3.nx, nz: -w3.nz } : { nx: 1, nz: 0 }; if (w3) { st.x = w3.x - w3.nx * 0.05; st.z = w3.z - w3.nz * 0.05; } }
      return true;
    }
    if (st.surf === 'drop') {
      st.surfT += dt / G().climb.drop; st.y = Math.max(0, st.y * (1 - Math.min(1, st.surfT)));
      if (st.surfT >= 1) { st.surf = 'floor'; st.y = 0; st.climbT = rnd(CL.every[0], CL.every[1]); cue(st, 'emerge', 0.6); }
      return true;
    }
    return false;
  }

  // Its arrival is over once it stands on the Mine Entrance's floor (it came up the Incline or burrowed up)
  function arrivedAt(st) { var A = spaceById(G().arriveSpace); return !A || (!st.trans && floorOf(st.x) === floorOf(A.x0 + 0.5)); }

  // ---- One Stalker's frame ----
  function stepOne(st, dt, ctx, lightBase) {
    var s = st.s, R0 = R(), G0 = G();
    st.routeT -= dt; st.burrowT -= dt; st.attackT = Math.max(0, st.attackT - dt); st.hurtT = Math.max(0, st.hurtT - dt);
    if (s.state === 'dead') { st.deadT += dt; return; }
    var prey = preyList(st, ctx), lights = lightsOn(st, lightBase, ctx), ref = st.pack.prey || s.prey, tgt = null;
    for (var i = 0; i < prey.length; i++) if (ref && prey[i].id === ref.id) tgt = prey[i];
    // The wall it is heading for: toward its prey when that beats the walk (R2049), else the nearest
    if ((s.state === 'hunt' || s.state === 'bite') && tgt && st.burrowT <= 0) {
      st.burrowT = G0.burrowCheckEvery; st.burrowTo = null;
      var tf = floorOf(tgt.x), mf = floorOf(st.x), tsp = spaceAt(tgt.x, tgt.z);
      if (tsp && st.space) {
        var walkD = NavRules.pathDistance(LEVEL, { x: st.x, z: st.z, space: st.space }, { x: tgt.x, z: tgt.z, space: tsp.id }, passable(ctx));
        var spd = StalkerRules.speed(s, st.pack, R0);
        if (tf !== mf) { var horiz = hyp((tgt.x - shift(tf)) - (st.x - shift(mf)), tgt.z - st.z); if (StalkerRules.wantBurrow(R0, walkD, horiz + 5 * Math.abs(tf - mf), 0, spd)) st.burrowTo = { dir: tf > mf ? 'up' : 'down', dist: 0 }; }
        else if (tsp.id !== st.space) { var w = wallToward(st, tgt.x, tgt.z); if (w && StalkerRules.wantBurrow(R0, walkD, tgt.dist, w.dist, spd)) st.burrowTo = w; }
      }
    }
    if (s.state !== 'hunt' && s.state !== 'bite') st.burrowTo = null;
    var wall = st.burrowTo || wallNearest(st);
    if (s.state === 'prowl' || s.state === 'leave' || s.state === 'retreat') st.wallPt = wallNearest(st);
    var inp = { prey: prey, lights: lights, wallDist: st.surf !== 'floor' ? 99 : st.burrowTo && st.burrowTo.dir ? 0 : wall ? wall.dist : 99,
      burrowShorter: !!st.burrowTo, arrived: arrivedAt(st),
      powerBack: st.powerBack };
    // up on a wall or the ceiling: the rules see a wall far away; a howl, a hunt, a light, a hurt brings it down
    var ev = StalkerRules.step(s, st.pack, R0, dt, inp);
    st.heard = {};
    ev.forEach(function (e) { onEvent(st, e, ctx, prey, lights); });
    if (s.state !== 'prowl' && s.state !== 'arrive' && st.surf !== 'floor' && st.surf !== 'drop') { st.surf = 'drop'; st.surfT = 0; st.goal = null; }
    move(st, dt, ctx, tgt);
  }

  function onEvent(st, e, ctx, prey, lights) {
    lastEv.push({ id: st.id, type: e.type, t: +t.toFixed(2) }); if (lastEv.length > 60) lastEv.shift();
    heardN[e.type] = (heardN[e.type] || 0) + 1;
    if (debugOn) console.log('[stalker ' + st.id + '] ' + e.type, e);
    switch (e.type) {
      case 'howl': cue(st, 'howl', 1, G().sound.howlRange); break;
      case 'notice': cue(st, 'chitter', 0.7); break;
      case 'bite':
        st.attackT = G().attackShow; cue(st, 'bite', 1);
        var who = e.target, P = null;
        for (var i = 0; i < prey.length; i++) if (prey[i].id === who.id) P = prey[i];
        if (who.kind === 'player') { if (ctx.hurtPlayer) ctx.hurtPlayer(e.damage, st); }
        else if (who.kind === 'pirate' && P && P.ref) Pirates.hit(P.ref, e.damage, 'body', 'melee', { family: 'melee', penetration: 1, stalker: true }, st);
        else if (who.kind === 'astropod' && P && P.ref) { if (Astropods.damage(P.ref, e.damage, null, 'melee')) Sfx.from(P.ref).podDie(1); }
        break;
      case 'retreat': {
        var src = null; lights.forEach(function (L) { if (L.clear && (!src || L.dist < src.dist)) src = L; });
        var ax = src ? st.x - src.x : -Math.sin(st.yaw), az = src ? st.z - src.z : -Math.cos(st.yaw), al = hyp(ax, az) || 1, sp = spaceById(st.space);
        var gx = st.x + ax / al * R().retreat.backOff, gz = st.z + az / al * R().retreat.backOff;
        if (sp) { var q = SpaceShape.clamp(sp, gx, gz, G().radius); gx = q.x; gz = q.z; }
        st.retreatGoal = { x: gx, z: gz }; cue(st, 'chitter', 0.8); break;
      }
      case 'dig': {
        if (st.s.burrow && st.s.burrow.why !== 'leave') StalkerRules.setExit(st.s, exitFor(st, st.s.burrow.why));
        var w = st.s.burrow && st.s.burrow.why === 'reach' && st.burrowTo ? st.burrowTo : (st.wallPt || wallNearest(st));
        st.dig = { x: st.x, z: st.z, nx: w && !w.dir ? w.nx : 0, nz: w && !w.dir ? w.nz : 0, dir: w && w.dir ? w.dir : null };
        if (st.dig.nx || st.dig.nz) st.yaw = Math.atan2(st.dig.nx, st.dig.nz);
        cue(st, 'dig', 1); break;
      }
      case 'emerge': {
        var ex = e.exit; st.dig = null;
        if (ex) {
          st.x = ex.wx; st.z = ex.z; st.space = ex.space; st.y = 0; st.route = null;
          var dir = ex.kind === 'across' ? { x: ex.nx, z: ex.nz } : ex.kind === 'along' ? { x: -ex.nx, z: -ex.nz } : null;
          if (dir && (dir.x || dir.z)) st.yaw = Math.atan2(dir.x, dir.z);
          st.emerge = { kind: ex.kind, nx: dir ? dir.x : 0, nz: dir ? dir.z : 0 };
        }
        cue(st, 'emerge', 1); break;
      }
      case 'eat': cue(st, 'bite', 0.6); break;
      case 'gone': if (scene) scene.remove(st.holder); break;
    }
  }

  function move(st, dt, ctx, tgt) {
    var s = st.s, speed = StalkerRules.speed(s, st.pack, R()), G0 = G();
    st.moveSpeed = 0;
    if (st.trans) { transitStep(st, dt, speed || G0.climb.speed); st.moveSpeed = speed; return; }
    if (st.surf !== 'floor') { if (climbStep(st, dt, ctx, R().speed.prowl)) return; }
    switch (s.state) {
      case 'arrive': {
        var A = spaceById(G0.arriveSpace); if (!A) break;
        var c = SpaceShape.centre(A); goTo(st, { x: c.x, z: c.z, space: A.id }, speed, dt, ctx); break;
      }
      case 'prowl': {
        if (s.prowlT >= R().burrow.prowlEvery - 2 && st.wallPt) { walk(st, st.wallPt.x, st.wallPt.z, speed, dt, ctx, true); break; } // to a wall to change rooms (R2054)
        st.climbT -= dt;
        var spc = spaceById(st.space);
        if (st.climbT <= 0 && spc && (spc.h || 4) >= G0.climb.minHeight && st.surf === 'floor') { st.surf = 'toWall'; st.wallPt = wallNearest(st); break; }
        if (st.pauseT > 0) { st.pauseT -= dt; break; }
        if (!st.goal) st.goal = wanderGoal(st);
        if (!st.goal) break;
        var left = goTo(st, st.goal, speed, dt, ctx);
        if (left < 0.6 || left === Infinity) { st.goal = null; st.pauseT = rnd(G0.prowlPause[0], G0.prowlPause[1]); }
        break;
      }
      case 'hunt': case 'bite': {
        if (!tgt) break;
        if (st.burrowTo && !st.burrowTo.dir) { walk(st, st.burrowTo.x, st.burrowTo.z, speed, dt, ctx, true); break; }
        if (st.burrowTo && st.burrowTo.dir) break; // straight down or up where it stands
        if (s.state === 'bite') { turnTo(st, tgt.x, tgt.z, dt); if (tgt.dist > R().bite.reach * 0.7) walk(st, tgt.x, tgt.z, speed * 0.5, dt, ctx, false); break; }
        var tsp = spaceAt(tgt.x, tgt.z);
        if (tsp) { var r = goTo(st, { x: tgt.x, z: tgt.z, space: tsp.id }, speed, dt, ctx); if (r === Infinity) { var w = wallToward(st, tgt.x, tgt.z); if (w) { st.burrowTo = w; } } }
        break;
      }
      case 'retreat': {
        if (st.retreatGoal && walk(st, st.retreatGoal.x, st.retreatGoal.z, speed, dt, ctx, true) < 0.3) st.retreatGoal = null;
        break;
      }
      case 'leave': { var w2 = wallNearest(st); if (w2) walk(st, w2.x, w2.z, speed, dt, ctx, true); break; }
    }
  }

  // ---- Drawing ----
  function place(st, dt) {
    var h = st.holder, fwd = V1, up = V2, s = st.s, G0 = G(), L = C().length;
    var x = st.x, y = st.y, z = st.z;
    if (st.surf === 'up' || st.surf === 'down') { up.set(st.wallN.nx, 0, st.wallN.nz); fwd.set(0, st.surf === 'up' ? 1 : -1, 0); }
    else if (st.surf === 'ceiling' || st.surf === 'toWallTop') { up.set(0, -1, 0); fwd.set(Math.sin(st.yaw), 0, Math.cos(st.yaw)); }
    else { up.set(0, 1, 0); fwd.set(Math.sin(st.yaw), 0, Math.cos(st.yaw)); }
    // burrowing: into the wall (or the floor) while digging, out of it while coming out
    var B = s.burrow;
    if (s.state === 'burrow' && B) {
      var BC = R().burrow;
      if (B.phase === 'dig') { var kd = Math.min(1, B.t / BC.dig); if (st.dig && st.dig.dir) y -= kd * L * 0.4; else if (st.dig) { x += st.dig.nx * kd * L * 0.8; z += st.dig.nz * kd * L * 0.8; } }
      else if (B.phase === 'out') {
        var ko = 1 - Math.min(1, B.t / BC.out), E = st.emerge;
        if (E && (E.kind === 'above')) y -= ko * L * 0.4;
        else if (E && E.kind === 'below') y += ko * 3;
        else if (E) { x -= E.nx * ko * L * 0.8; z -= E.nz * ko * L * 0.8; }
      }
    }
    BX.crossVectors(up, fwd).normalize(); fwd.normalize(); up.normalize();
    M4.makeBasis(BX, up, fwd); M4.setPosition(x, y, z);
    h.matrix.copy(M4); h.matrixWorldNeedsUpdate = true;
    h.visible = s.state !== 'gone' && !(s.state === 'burrow' && B && B.phase === 'inside');
  }
  function poseOf(st) {
    var s = st.s, G0 = G(), R0 = R(), enr = StalkerRules.enraged(st.pack), mode = 'idle', k = 0, sp = st.moveSpeed || 0;
    switch (s.state) {
      case 'arrive': case 'prowl': mode = sp > 0.05 || st.surf !== 'floor' ? 'prowl' : 'idle'; break;
      case 'hunt': case 'leave': mode = enr ? 'enraged' : 'hunt'; break;
      case 'bite': mode = 'attack'; k = 1 - st.attackT / G0.attackShow; break;
      case 'howl': mode = 'howl'; k = Math.min(1, s.t / R0.howlTime); break;
      case 'retreat': mode = 'retreat'; sp = -sp; break;
      case 'eat': mode = 'attack'; k = (s.t * 0.8) % 1; break;
      case 'burrow': { var B = s.burrow; if (B && B.phase === 'out') { mode = 'emerge'; k = B.t / R0.burrow.out; } else { mode = 'burrow'; k = B ? (B.phase === 'dig' ? B.t / R0.burrow.dig : 1) : 1; } break; }
      case 'dead': mode = 'dead'; k = Math.min(1, st.deadT / G0.deathTime); break;
    }
    if (st.hurtT > 0 && s.state !== 'dead') { mode = 'hurt'; k = 1 - st.hurtT / G0.hurtShow; }
    return { t: t + st.id * 3.7, mode: mode, speed: sp, k: Math.max(0, Math.min(1, k)), enraged: enr && s.state !== 'dead', lookYaw: 0 };
  }

  function update(dt, ctx) {
    t += dt;
    if (!list.length) return;
    packs.forEach(function (pk) { StalkerRules.packStep(pk, dt); });
    var base = gatherLights(ctx);
    list.forEach(function (st) {
      if (st.s.state === 'gone') return;
      stepOne(st, dt, ctx, base);
      if (st.s.state === 'gone') return;
      place(st, dt);
      var vis = st.holder.visible && (!ctx.inView || ctx.inView(st.x, st.z, C().length));
      st.holder.visible = vis;
      if (vis) { var p = poseOf(st); p.dt = dt; StalkerAnim.pose(st.model, p); }
      // steps: a skitter now and then while it moves (placeholder)
      if (st.moveSpeed > 0.3 && st.s.state !== 'dead') { st.stepT -= dt * Math.min(2, st.moveSpeed / 1.3); if (st.stepT <= 0) { st.stepT = G().sound.stepEvery * 3; cue(st, 'step', Math.min(1, 0.35 + st.moveSpeed / 8)); } }
    });
    list = list.filter(function (st) { return st.s.state !== 'gone'; });
    spreadOut(ctx);
  }
  // Bodies apart: Stalkers on the floor of one room keep sep m between their middles, and their middles keep clear of you (push both ways
  // on each other, only them off you); kept inside their room
  function spreadOut(ctx) {
    var G0 = G(), sep = G0.sep, pl = ctx.player, me = G0.playerClear;
    list.forEach(function (a, i) {
      if (a.s.state === 'dead' || a.s.hidden || a.surf !== 'floor' || a.trans) return;
      for (var j = i + 1; j < list.length; j++) {
        var b = list[j]; if (b.s.state === 'dead' || b.s.hidden || b.surf !== 'floor' || b.trans || b.space !== a.space) continue;
        var dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz);
        if (d >= sep) continue;
        if (d < 1e-3) { dx = Math.sin(a.id); dz = Math.cos(a.id); d = 1; }
        var push = (sep - d) / 2; a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push;
        keepIn(a, ctx); keepIn(b, ctx);
      }
      var px = a.x - pl.x, pz = a.z - pl.z, pd = hyp(px, pz);
      if (pd < me && pl.hp > 0) { if (pd < 1e-3) { px = Math.sin(a.yaw); pz = Math.cos(a.yaw); pd = 1; } a.x = pl.x + px / pd * me; a.z = pl.z + pz / pd * me; keepIn(a, ctx); }
    });
  }
  // B5 2026-11-30: not while it stands in one of its room's open doorways; clamped there, two Stalkers side by side at sep m pushed
  // each other back off the Mine Gate's doorway every frame and never left the room
  function inDoorway(st, ctx) {
    var ds = LEVEL.doors, r = G().radius;
    for (var i = 0; i < ds.length; i++) {
      var d = ds[i]; if (d.a !== st.space && d.b !== st.space) continue;
      if (ctx && ctx.passable && !ctx.passable(d.id)) continue;
      var lat = d.axis === 'x' ? Math.abs(st.z - d.z) : Math.abs(st.x - d.x), along = d.axis === 'x' ? Math.abs(st.x - d.x) : Math.abs(st.z - d.z);
      if (along < r + 0.3 && lat < (d.w || d.width || 2) / 2) return true;
    }
    return false;
  }
  function keepIn(st, ctx) { if (inDoorway(st, ctx)) { var ns = spaceAt(st.x, st.z); if (ns) st.space = ns.id; return; } var sp = spaceById(st.space); if (sp) { var q = SpaceShape.clamp(sp, st.x, st.z, G().radius); st.x = q.x; st.z = q.z; } }

  // ---- Being hit ----
  function spheres(st) {
    var H = G().hit, L = C().length, hy = (st.model.userData.spec ? st.model.userData.spec.hipY : 0.14);
    st.holder.updateMatrixWorld(true);
    var out = [];
    function pt(zf, rf, part) { V1.set(0, hy * L + rf * L * 0.3, zf * L).applyMatrix4(st.holder.matrixWorld); out.push({ x: V1.x, y: V1.y, z: V1.z, r: rf * L, part: part }); }
    pt(H.head[0], H.head[1], 'head'); H.body.forEach(function (b) { pt(b[0], b[1], 'body'); });
    return out;
  }
  function hittable(st) { return st.s.state !== 'gone' && st.s.state !== 'dead' && !st.s.hidden; } // drawn or not (out of your view, a Pirate still hits it)
  function targets() {
    var out = [];
    list.forEach(function (st) { if (hittable(st)) out.push({ id: 'stalker' + st.id, stalker: st, spheres: (st.spheres = spheres(st)) }); });
    return out;
  }
  function aimPoint(st) { var sp = st.spheres || spheres(st); var b = sp[1] || sp[0]; return { x: b.x, y: b.y, z: b.z }; }
  // A hit: armour (Armour 1 body and head, R2065) by the weapon's penetration, then the rules (inside a wall nothing lands, R2054)
  function hit(st, dmg, part, kind, src, byActor) {
    if (!st || !hittable(st)) return false;
    var A = C().armour || { body: 0, head: 0 }, lvl = CombatRules.armourLevel({ body: A.body, head: A.head }, part, false, 0, CONFIG.armour.headshotsIgnore);
    if (!CombatRules.ignoresArmour(src)) dmg = CombatRules.armoured(dmg, CombatRules.penetration(src, CONFIG.penetration), lvl, CONFIG.penetration.belowFactor);
    var r = StalkerRules.hurt(st.s, st.pack, dmg, R()); st.hp = st.s.hp;
    if (!(r.damage > 0)) return false;
    st.hurtT = G().hurtShow;
    if (r.howl) cue(st, r.dead ? 'die' : 'hurtHowl', 1, r.dead ? G().sound.range : G().sound.howlRange);
    // a Pirate or you hurting it: the pack is enraged (R2051); the one shot turns on whoever shot it if it has no prey yet
    if (!r.dead && byActor && !st.pack.prey && (byActor.kind === 'pirate' || byActor === 'player')) st.pack.prey = byActor === 'player' ? { id: 'player', kind: 'player' } : { id: 'p' + byActor.id, kind: 'pirate' };
    if (r.dead) { st.deadT = 0; st.burrowTo = null; st.trans = null; if (st.surf !== 'floor') { st.surf = 'floor'; st.y = 0; } }
    return r.dead;
  }

  // ---- Sounds (gritty placeholders, picked by ear later) ----
  function cue(st, name, v, range) {
    heardN['snd:' + name] = (heardN['snd:' + name] || 0) + 1;
    if (typeof Sfx === 'undefined' || !Sfx.stalker) return;
    Sfx.from({ x: st.x, z: st.z }, range || G().sound.range).stalker(name, v == null ? 1 : v);
  }

  function hunting() { return list.some(function (st) { return st.pack.prey && st.pack.prey.kind === 'player' && (st.s.state === 'hunt' || st.s.state === 'bite' || st.s.state === 'howl'); }); }
  function enrage() { packs.forEach(function (pk) { pk.rageT = R().rage.time; }); }
  function byId(id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function state() {
    return list.map(function (st) {
      return { id: st.id, state: st.s.state, x: +st.x.toFixed(2), z: +st.z.toFixed(2), y: +st.y.toFixed(2), floor: floorOf(st.x), space: st.space, surf: st.surf, hp: +st.s.hp.toFixed(1),
        prey: st.pack.prey ? st.pack.prey.id : st.s.prey ? st.s.prey.id : null, biting: st.s.biting, enraged: StalkerRules.enraged(st.pack), hidden: st.s.hidden,
        burrow: st.s.burrow ? st.s.burrow.why + ':' + st.s.burrow.phase + (st.s.burrow.exit ? ':' + st.s.burrow.exit.kind + ':' + st.s.burrow.exit.space : '') : null,
        trans: !!st.trans, meshes: st.model.userData.drawMeshes };
    });
  }
  function info() {
    if (!list.length) return '';
    return 'Stalkers ' + list.length + ': ' + list.map(function (st) { return st.id + ' ' + st.s.state + (st.surf !== 'floor' ? '/' + st.surf : '') + ' ' + (st.space || '-'); }).join(', ');
  }

  return { init: init, reset: reset, clear: clear, update: update, blackout: blackout, hear: hear, spawnPack: spawnPack, spawnInFront: spawnInFront,
    targets: targets, hit: hit, aimPoint: aimPoint, hunting: hunting, enrage: enrage, all: function () { return list; }, byId: byId, state: state, info: info,
    events: function () { return lastEv; }, heard: function () { return heardN; }, setDebug: function (v) { debugOn = !!v; },
    exitFor: exitFor, mergeRigid: mergeRigid };
})();
