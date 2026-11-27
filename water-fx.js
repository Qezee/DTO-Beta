// Floating trash and ripples on shallow water (2026-11-20, Laurent):
//   "Add trash floating in shallow water when set in administration or residential sectors"
//   "Add ripples to the water when player, a pirate, or a creature moves through it"
// Look only: nothing here blocks, hides, makes noise or changes what anyone knows. Numbers: CONFIG.hazards.flood.trash and
// .ripples; placement and ring maths in rules/water-fx.js (tested).
//
// Drawing cost: one InstancedMesh per trash kind for the whole map (6 draw calls) and one for every ripple (1 draw call), made
// only when the map has water that needs them. They skip the camera's culling (their pieces move), so room culling always
// draws them; pieces far from you are not updated.
//
//   WaterFx.init(scene, level, solids)   once per level, after Hazards.init (uses Hazards.floods())
//   WaterFx.reset()                      a new run: trash back where it was placed, no rings
//   WaterFx.update(dt, t, movers, player) movers: [{ key, sub, x, z, y, size, ripple }] bodies to follow (feet y; size 1 = a person;
//                                        ripple { every, minSpeed }: its own ring spacing, else CONFIG's)
//   WaterFx.state()                      debug: { trash, floods, rings }
var WaterFx = (function () {
  var scene = null, pieces = [], floodsT = [], meshes = {}, ringMesh = null, rings = [], ringNext = 0, trails = new Map(), seen = 0;
  var M4 = null, Q = null, E = null, S = null, P = null, C = null;
  function F() { return CONFIG.hazards.flood; }
  function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function hashId(id) { var h = 11; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 2147483647; return h || 1; }

  // ---- Trash models (placeholders, CLAUDE): baked lying on the water, centred on the waterline ----
  // y0: how high the piece's origin sits above the surface (negative = partly under)
  function jitter(g, amt, seed) { // crumple: the same corner always moves the same way, so faces stay joined
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed) * 43758.5453; h -= Math.floor(h);
      var k = 1 + (h - 0.5) * amt; p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals(); return g;
  }
  function models() {
    var out = {};
    // A sheet of paper, soaked and bent a little
    var paper = new THREE.PlaneGeometry(0.21, 0.28, 2, 2); paper.rotateX(-Math.PI / 2);
    var pp = paper.attributes.position; for (var i = 0; i < pp.count; i++) pp.setY(i, 0.012 * Math.abs(pp.getX(i)) / 0.105 * (pp.getZ(i) > 0 ? 1 : 0.4));
    paper.computeVertexNormals(); out.paper = { geo: paper, y0: 0.002, shine: false };
    // A food wrapper: a flat crumpled packet
    out.wrapper = { geo: jitter(new THREE.BoxGeometry(0.14, 0.014, 0.09, 2, 1, 2), 0.25, 3), y0: 0.0, shine: true };
    // A drinks can on its side, half under
    var can = new THREE.CylinderGeometry(0.033, 0.033, 0.12, 8); can.rotateZ(Math.PI / 2); out.can = { geo: can, y0: -0.012, shine: true };
    // A polymer bottle on its side (body, shoulder, neck)
    var bottle = new THREE.LatheGeometry([new THREE.Vector2(0.001, -0.1), new THREE.Vector2(0.034, -0.098), new THREE.Vector2(0.036, 0.03),
      new THREE.Vector2(0.03, 0.06), new THREE.Vector2(0.013, 0.08), new THREE.Vector2(0.013, 0.105), new THREE.Vector2(0.001, 0.106)], 7);
    bottle.rotateZ(Math.PI / 2); out.bottle = { geo: bottle, y0: 0.006, shine: true };
    // A polymer cup on its side
    var cup = new THREE.CylinderGeometry(0.045, 0.032, 0.1, 8, 1, true); cup.rotateZ(Math.PI / 2); out.cup = { geo: cup, y0: 0.008, shine: false, two: true };
    // A crumpled ball of paper
    out.ball = { geo: jitter(new THREE.IcosahedronGeometry(0.045, 0), 0.45, 7), y0: 0.012, shine: false };
    return out;
  }

  function init(sc, level, solids) {
    clear();
    scene = sc;
    if (!M4) { M4 = new THREE.Matrix4(); Q = new THREE.Quaternion(); E = new THREE.Euler(0, 0, 0, 'YXZ'); S = new THREE.Vector3(1, 1, 1); P = new THREE.Vector3(); C = new THREE.Color(); }
    var floods = (typeof Hazards !== 'undefined' && Hazards.floods) ? Hazards.floods() : [];
    if (!floods.length) return;
    grid = PropRules.boxGrid((solids || []).filter(function (b) { return !b.hole; }), 2, 400); // walls and props never move
    var T = F().trash, R = F().ripples;
    // Trash: in each flood whose room is in a Sector that gets it
    floods.forEach(function (f) {
      var sp = LevelGraph.spaceAt(level, f.x, f.z) || (level.spaces || []).filter(function (s) { return s.id === f.space || s.splitOf === f.space; })[0];
      if (!WaterFxRules.trashFor(T, sp, f.parts, level.spaces)) return; // its Sector, or a corridor beside such a room (R957)
      var surf = f.depth, rnd = rng(hashId(f.id) + 101);
      var free = function (x, z) { return !blockedNear(x, z, T.wallGap, surf); }; // a wall or a box sticking out of the water
      var list = WaterFxRules.place(T, f, rnd, free);
      var ft = { f: f, cx: f.x, cz: f.z, from: pieces.length, n: list.length };
      list.forEach(function (q) {
        var cols = T.colours[q.kind], col = cols[Math.floor(rnd() * cols.length)], dim = 1 - rnd() * T.grime;
        pieces.push({ kind: q.kind, f: f, surf: surf, x0: q.x, z0: q.z, yaw0: rnd() * Math.PI * 2, x: q.x, z: q.z, yaw: 0, vx: 0, vz: 0, spin: 0, kick: 0,
          ph: rnd() * Math.PI * 2, rate: T.bobRate[0] + rnd() * (T.bobRate[1] - T.bobRate[0]), wph: rnd() * Math.PI * 2, col: col, dim: dim, idx: -1 });
      });
      floodsT.push(ft);
    });
    if (pieces.length) {
      var md = models(), byKind = {};
      pieces.forEach(function (p) { (byKind[p.kind] = byKind[p.kind] || []).push(p); });
      Object.keys(byKind).forEach(function (k) {
        var m = md[k], list = byKind[k];
        var mat = m.shine ? new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x555555, shininess: 40, side: m.two ? THREE.DoubleSide : THREE.FrontSide })
          : new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
        var im = new THREE.InstancedMesh(m.geo, mat, list.length);
        im.frustumCulled = false; im.name = 'waterTrash-' + k; im.userData.waterFx = true;
        list.forEach(function (p, i) { p.idx = i; p.mesh = im; p.y0 = m.y0; C.setHex(p.col).multiplyScalar(p.dim); im.setColorAt(i, C); });
        im.instanceColor.needsUpdate = true;
        meshes[k] = im; scene.add(im);
      });
      pieces.forEach(function (p) { p.yaw = p.yaw0; write(p, 0); });
      Object.keys(meshes).forEach(function (k) { meshes[k].instanceMatrix.needsUpdate = true; });
    }
    // Ripples: one ring per instance, added light (so a faded ring adds nothing), lit (so the dark hides it)
    if (R.on) {
      var g = new THREE.RingGeometry(1 - R.width, 1, 36); g.rotateX(-Math.PI / 2);
      var rm = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      ringMesh = new THREE.InstancedMesh(g, rm, R.max);
      ringMesh.frustumCulled = false; ringMesh.renderOrder = 2; ringMesh.name = 'waterRipples'; ringMesh.userData.waterFx = true;
      C.setRGB(0, 0, 0); M4.makeScale(0, 0, 0);
      for (var i = 0; i < R.max; i++) { ringMesh.setMatrixAt(i, M4); ringMesh.setColorAt(i, C); rings.push({ t: -1, x: 0, y: 0, z: 0, s: 1 }); }
      ringMesh.instanceMatrix.needsUpdate = true; ringMesh.instanceColor.needsUpdate = true;
      scene.add(ringMesh);
    }
  }

  function clear() {
    Object.keys(meshes).forEach(function (k) { var m = meshes[k]; if (scene) scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); });
    if (ringMesh) { if (scene) scene.remove(ringMesh); ringMesh.geometry.dispose(); ringMesh.material.dispose(); ringMesh.dispose(); }
    meshes = {}; ringMesh = null; grid = null; pieces = []; floodsT = []; rings = []; ringNext = 0; trails = new Map();
  }

  function reset() {
    pieces.forEach(function (p) { p.x = p.x0; p.z = p.z0; p.yaw = p.yaw0; p.vx = p.vz = p.spin = p.kick = 0; write(p, 0); });
    Object.keys(meshes).forEach(function (k) { meshes[k].instanceMatrix.needsUpdate = true; });
    rings.forEach(function (r) { r.t = -1; });
    if (ringMesh) { M4.makeScale(0, 0, 0); for (var i = 0; i < rings.length; i++) ringMesh.setMatrixAt(i, M4); ringMesh.instanceMatrix.needsUpdate = true; }
    trails = new Map();
  }

  function write(p, t) {
    var T = F().trash, w = Math.PI * 2 * p.rate * t + p.ph, amp = 1 + p.kick * 3;
    E.set(Math.sin(w * 0.9 + p.wph) * T.tilt * amp, p.yaw, Math.cos(w * 0.7) * T.tilt * amp);
    Q.setFromEuler(E); P.set(p.x, p.surf + p.y0 + Math.sin(w) * T.bob * amp, p.z);
    M4.compose(P, Q, S); p.mesh.setMatrixAt(p.idx, M4);
  }

  // A wall or a box sticking out of the water (top above the surface) within r of (x, z)
  var grid = null, near = [];
  function blockedNear(x, z, r, surf) {
    if (!grid) return false;
    return PropRules.blockedAt(PropRules.boxesNear(grid, x - r, z - r, x + r, z + r, near), x, z, r, surf - 0.05, 0.02);
  }
  // A piece may float at (x, z): inside its water, off dry floor, not into a wall or prop
  function canFloat(p, x, z) {
    var f = p.f;
    if (!HazardRules.floodAt([f], x, z, f.floorY || 0)) return false;
    return !blockedNear(x, z, 0.06, p.surf);
  }

  function spawnRing(x, y, z, size) {
    var r = rings[ringNext]; ringNext = (ringNext + 1) % rings.length;
    r.t = 0; r.x = x; r.y = y + 0.006; r.z = z; r.s = size;
  }

  function update(dt, t, movers, player) {
    if (!scene || (!pieces.length && !ringMesh)) return;
    var Fl = F(), T = Fl.trash, R = Fl.ripples, floods = Hazards.floods();
    // Bodies in the water: rings along their trails, and their push on trash
    var wet = [];
    seen++;
    (movers || []).forEach(function (m) {
      var fl = HazardRules.floodAt(floods, m.x, m.z, m.y);
      var byKey = trails.get(m.key); if (!byKey) { byKey = {}; trails.set(m.key, byKey); }
      var tr = byKey[m.sub || 0];
      if (!fl) { if (tr) delete byKey[m.sub || 0]; return; }
      if (!tr) { tr = byKey[m.sub || 0] = { x: m.x, z: m.z, d: R.every, seen: seen }; }
      var lx = tr.x, lz = tr.z, sp = dt > 0 ? Math.sqrt((m.x - lx) * (m.x - lx) + (m.z - lz) * (m.z - lz)) / dt : 0;
      tr.seen = seen;
      if (ringMesh && WaterFxRules.trail(tr, m.x, m.z, dt, m.ripple || R)) spawnRing(m.x, fl.depth, m.z, m.size || 1); // m.ripple: a body's own spacing (Mothmaggots, 2026-11-22)
      if (sp > 0.05 && sp < 20) wet.push({ x: m.x, z: m.z, sp: sp, P: { radius: T.push.radius * (m.size || 1), strength: T.push.strength, maxSpeed: T.push.maxSpeed } });
    });
    if (seen % 120 === 0) trails.forEach(function (v, k) { var any = false; Object.keys(v).forEach(function (s) { if (seen - v[s].seen > 60) delete v[s]; else any = true; }); if (!any) trails.delete(k); });

    // Trash: only the water near you moves
    if (pieces.length) {
      var near2 = T.near * T.near, dirty = {};
      floodsT.forEach(function (ft) {
        var f = ft.f, far = true;
        (f.parts || []).forEach(function (r) { var dx = Math.max(r.x0 - player.x, 0, player.x - r.x1), dz = Math.max(r.z0 - player.z, 0, player.z - r.z1); if (dx * dx + dz * dz < near2) far = false; });
        if (far) return;
        for (var i = ft.from; i < ft.from + ft.n; i++) {
          var p = pieces[i];
          var w = t * 0.13 + p.wph, ax = Math.cos(w) * T.drift, az = Math.sin(w * 1.3) * T.drift; // slow wander
          for (var j = 0; j < wet.length; j++) {
            var b = wet[j], dx = p.x - b.x, dz = p.z - b.z;
            if (dx * dx + dz * dz >= b.P.radius * b.P.radius) continue;
            var dv = WaterFxRules.push(b.P, dx, dz, b.sp);
            if (dv.vx || dv.vz) { p.vx += dv.vx * dt; p.vz += dv.vz * dt; p.kick = Math.min(1, p.kick + Math.sqrt(dv.vx * dv.vx + dv.vz * dv.vz) * dt * 2); p.spin += (dv.vx * (p.z - b.z) - dv.vz * (p.x - b.x) > 0 ? 1 : -1) * T.push.spin * dt * Math.min(1, b.sp); }
          }
          var k = Math.exp(-T.damp * dt);
          p.vx = p.vx * k; p.vz = p.vz * k; p.spin *= k; p.kick *= Math.exp(-dt * 1.5);
          var nx = p.x + (p.vx + ax) * dt, nz = p.z + (p.vz + az) * dt;
          if (canFloat(p, nx, nz)) { p.x = nx; p.z = nz; }
          else if (canFloat(p, nx, p.z)) { p.x = nx; p.vz = -p.vz * 0.3; }
          else if (canFloat(p, p.x, nz)) { p.z = nz; p.vx = -p.vx * 0.3; }
          else { p.vx = -p.vx * 0.3; p.vz = -p.vz * 0.3; }
          p.yaw += p.spin * dt;
          write(p, t); dirty[p.kind] = true;
        }
      });
      Object.keys(dirty).forEach(function (k) { meshes[k].instanceMatrix.needsUpdate = true; });
    }

    // Rings
    if (ringMesh) {
      var any = false, col = R.colour;
      for (var n = 0; n < rings.length; n++) {
        var r = rings[n]; if (r.t < 0) continue;
        r.t += dt; any = true;
        if (r.t >= R.life) { r.t = -1; M4.makeScale(0, 0, 0); ringMesh.setMatrixAt(n, M4); C.setRGB(0, 0, 0); ringMesh.setColorAt(n, C); continue; }
        var g = WaterFxRules.ring(R, r.t / R.life), rad = g.r * r.s;
        M4.makeScale(rad, 1, rad); M4.setPosition(r.x, r.y, r.z); ringMesh.setMatrixAt(n, M4);
        C.setHex(col).multiplyScalar(g.a * R.strength); ringMesh.setColorAt(n, C);
      }
      if (any) { ringMesh.instanceMatrix.needsUpdate = true; ringMesh.instanceColor.needsUpdate = true; }
    }
  }

  function state() {
    var byKind = {}; pieces.forEach(function (p) { byKind[p.kind] = (byKind[p.kind] || 0) + 1; });
    return { trash: pieces.length, kinds: byKind, floods: floodsT.map(function (ft) { return { id: ft.f.id, n: ft.n }; }),
      rings: rings.filter(function (r) { return r.t >= 0; }).length,
      moved: pieces.filter(function (p) { return Math.abs(p.x - p.x0) + Math.abs(p.z - p.z0) > 0.05; }).length };
  }

  return { init: init, reset: reset, update: update, state: state, pieces: function () { return pieces; } };
})();
