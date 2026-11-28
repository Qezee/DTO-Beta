// 2026-11-28 (Laurent): "Make the animation of an exploding Mangler more obvious ... Maybe red blood goes everywhere".
// A Mangler's death blast (game.js manglerBlast): a quick red flash, red flesh chunks and pale plate shards that bounce on the
// floor, a red spray, and blood droplets that leave splats where they land (floor, walls, props, ceiling). The splats stay a
// while, then shrink away. Numbers: CONFIG.astropods.mangler.burst.
//
//   GoreBurst.init(scene)
//   GoreBurst.burst(at, size, opts)   at {x,y,z}; size the Mangler's size; opts { floorY, ceilY, cast(o, d, dist) -> { dist, box } }
//   GoreBurst.update(dt)              every frame
//   GoreBurst.clear()                 a new run / map
//   GoreBurst.warmProbes(on, at)      the run start's shader warm-up (game.js creatureProbes)
//   GoreBurst.stats()                 { bursts, splats } for checks
var GoreBurst = (function () {
  var scene = null, bursts = [], shared = null, probe = null;
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  var Z = V(0, 0, 1);
  function B() { return CONFIG.astropods.mangler.burst; }

  function parts() {
    if (shared) return shared;
    var b = B();
    shared = {
      chunkGeo: new THREE.IcosahedronGeometry(1, 0),
      dropGeo: new THREE.IcosahedronGeometry(1, 0),
      splatGeo: blobGeo(),
      flashGeo: new THREE.IcosahedronGeometry(1, 2),
      // white base: each instance carries its own colour (flesh red, plate pale, blood shades)
      chunkMat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, flatShading: true }),
      dropMat: new THREE.MeshStandardMaterial({ color: b.blood, emissive: b.bloodGlow, roughness: 0.2, metalness: 0 }),
      splatMat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0, side: THREE.DoubleSide,
        transparent: true, opacity: b.splat.opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      flashMat: new THREE.MeshBasicMaterial({ color: b.flash.colour, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending })
    };
    return shared;
  }
  // a ragged blob (a circle with uneven edges), so the splats don't read as discs
  function blobGeo() {
    var n = 18, pos = [0, 0, 0], idx = [], seed = 7;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, k = 0.7 + r() * 0.45 + (i % 5 === 0 ? 0.25 : 0); pos.push(Math.cos(a) * k, Math.sin(a) * k, 0); }
    for (var j = 0; j < n; j++) idx.push(0, 1 + j, 1 + (j + 1) % n);
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  function mistMat(K) { var b = B(); return new THREE.PointsMaterial({ color: b.mist.colour, size: b.mist.size * K, transparent: true, opacity: b.mist.opacity, depthWrite: false }); }
  function inst(geo, mat, n, coloured) {
    var m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
    if (coloured) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3);
    return m;
  }
  function shade(hex, j, rnd) { var c = new THREE.Color(hex), k = 1 - j + rnd() * j * 2; return c.multiplyScalar(k); }

  function init(s) { scene = s; }

  // The surface a ray from the blast centre meets first: its point and normal (an axis face of the box it hit)
  function faceOf(o, d, hit) {
    var p = V(o.x + d.x * hit.dist, o.y + d.y * hit.dist, o.z + d.z * hit.dist), b = hit.box, n = V(-d.x, 0, -d.z);
    if (b && typeof b.minX === 'number') {
      var best = Infinity, f = [[Math.abs(p.x - b.minX), V(-1, 0, 0)], [Math.abs(p.x - b.maxX), V(1, 0, 0)],
        [Math.abs(p.z - b.minZ), V(0, 0, -1)], [Math.abs(p.z - b.maxZ), V(0, 0, 1)]];
      if (typeof b.maxY === 'number') f.push([Math.abs(p.y - b.maxY), V(0, 1, 0)]);
      f.forEach(function (e) { if (e[0] < best) { best = e[0]; n = e[1]; } });
    }
    if (n.lengthSq() < 1e-6) n.set(0, 1, 0);
    return { p: p, n: n.normalize() };
  }

  function burst(at, size, opts) {
    if (!scene) return null;
    opts = opts || {};
    var b = B(), S = parts(), rnd = Math.random, K = Math.max(0.5, size || 1), sK = Math.sqrt(K);
    var fy = typeof opts.floorY === 'number' ? opts.floorY : at.y - 0.6, cy = typeof opts.ceilY === 'number' ? opts.ceilY : fy + 3;
    var o = V(at.x, at.y, at.z), g = new THREE.Group(); g.userData.gore = true;
    var dummy = new THREE.Object3D(), q = new THREE.Quaternion(), tmp = V(0, 0, 0), age = 0;

    // Splats: one mesh for this burst, filled as blood lands; a pool under the blast at once
    var maxSplats = b.drops + b.chunks.flesh + b.pool.count + 2;
    var splats = inst(S.splatGeo, S.splatMat, maxSplats, true), sp = [], ns = 0;
    splats.count = 0; g.add(splats);
    function splat(p, n, r, stretch, dir) {
      if (ns >= maxSplats) return;
      q.setFromUnitVectors(Z, n);
      var spin = new THREE.Quaternion().setFromAxisAngle(Z, dir != null ? dir : rnd() * Math.PI * 2);
      q.multiply(spin);
      var lift = 0.004 + (ns % 7) * 0.0012; // keeps overlapping splats from flickering
      sp.push({ p: p.clone().addScaledVector(n, lift), q: q.clone(), sx: r * stretch, sy: r, born: age });
      splats.setColorAt(ns, shade(b.blood, b.splat.shadeVar, rnd));
      ns++; splats.count = ns; splats.instanceColor.needsUpdate = true;
    }
    // the pool: a few overlapping blobs on the floor under it
    for (var pi = 0; pi < b.pool.count; pi++) {
      var a0 = rnd() * Math.PI * 2, r0 = rnd() * b.pool.spread * K;
      splat(V(o.x + Math.cos(a0) * r0, fy, o.z + Math.sin(a0) * r0), V(0, 1, 0), (b.pool.size[0] + rnd() * (b.pool.size[1] - b.pool.size[0])) * K, 1 + rnd() * 0.5);
    }

    // Chunks: red flesh and pale plate shards, out and up, bouncing on the floor
    var nf = b.chunks.flesh, np = b.chunks.plate, nc = nf + np, chunks = inst(S.chunkGeo, S.chunkMat, nc, true), C = [];
    for (var i = 0; i < nc; i++) {
      var plate = i >= nf, dir = V(rnd() - 0.5, 0.25 + rnd() * 0.9, rnd() - 0.5).normalize();
      var spd = (b.chunks.speed[0] + rnd() * (b.chunks.speed[1] - b.chunks.speed[0])) * sK;
      var r = (plate ? b.chunks.plateSize : b.chunks.size), rr = (r[0] + rnd() * (r[1] - r[0])) * K;
      C.push({ p: o.clone().add(V((rnd() - 0.5) * 0.4 * K, (rnd() - 0.3) * 0.3 * K, (rnd() - 0.5) * 0.4 * K)), v: dir.multiplyScalar(spd), r: rr,
        flat: plate ? 0.3 : 0.7 + rnd() * 0.5, spin: V(rnd(), rnd(), rnd()).multiplyScalar(14), rot: V(rnd() * 6, rnd() * 6, rnd() * 6),
        die: b.chunks.life * (0.6 + rnd() * 0.4), landed: plate, wall: wallDist(dir) });
      chunks.setColorAt(i, shade(plate ? b.plate : b.flesh, 0.15, rnd));
    }
    chunks.instanceColor.needsUpdate = true; g.add(chunks);

    // Droplets: fast, small; each one leaves a splat where it lands
    var nd = b.drops, drops = inst(S.dropGeo, S.dropMat, nd, false), D = [];
    for (var j = 0; j < nd; j++) {
      var dd = V(rnd() - 0.5, (rnd() - 0.25) * 1.3, rnd() - 0.5).normalize(), ds = (b.dropSpeed[0] + rnd() * (b.dropSpeed[1] - b.dropSpeed[0])) * sK;
      D.push({ p: o.clone(), v: dd.clone().multiplyScalar(ds), r: (b.dropSize[0] + rnd() * (b.dropSize[1] - b.dropSize[0])) * K, done: false, wall: wallDist(dd) });
    }
    g.add(drops);
    // where a droplet or chunk flying straight out would meet a wall or a prop (one ray each, at the start)
    function wallDist(d) {
      if (!opts.cast) return null;
      var h = Math.hypot(d.x, d.z); if (h < 0.05) return null;
      var dir = { x: d.x / h, y: 0, z: d.z / h }, hit = opts.cast({ x: o.x, y: o.y, z: o.z }, dir, b.reach);
      return hit && hit.dist < b.reach ? { d: hit.dist, face: faceOf(o, dir, hit) } : null;
    }

    // Mist and the flash
    var nm = b.mist.count, mpos = new Float32Array(nm * 3), mv = [];
    for (var m = 0; m < nm; m++) {
      mv.push(V(rnd() - 0.5, rnd() * 0.8 - 0.15, rnd() - 0.5).normalize().multiplyScalar((1.2 + rnd() * b.mist.speed) * sK));
      mpos[m * 3] = o.x; mpos[m * 3 + 1] = o.y; mpos[m * 3 + 2] = o.z;
    }
    var mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
    var mm = mistMat(K), mist = new THREE.Points(mg, mm); mist.frustumCulled = false; g.add(mist);
    var fm = S.flashMat.clone(), flash = new THREE.Mesh(S.flashGeo, fm); flash.position.copy(o); flash.scale.setScalar(0.01); g.add(flash);

    scene.add(g);
    var H = b.splat.hold, F = b.splat.fade, flying = true;

    function hidden(mesh, i) { dummy.position.set(0, -9999, 0); dummy.scale.setScalar(0.0001); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }
    function horiz(p) { return Math.hypot(p.x - o.x, p.z - o.z); }

    var rec = {
      update: function (dt) {
        age += dt;
        if (flying) {
          var anyFly = false;
          // flash
          var fk = Math.min(1, age / b.flash.time);
          flash.visible = fk < 1; flash.scale.setScalar(Math.max(0.01, b.flash.size * K * Math.pow(fk, 0.5))); fm.opacity = 1 - fk;
          // chunks
          for (var i = 0; i < nc; i++) {
            var c = C[i];
            if (age >= c.die) { hidden(chunks, i); continue; }
            anyFly = true;
            c.v.y -= b.gravity * dt; c.v.multiplyScalar(Math.pow(b.drag, dt)); c.p.addScaledVector(c.v, dt);
            if (c.wall && horiz(c.p) >= c.wall.d) { // it hits a wall: drops down it
              tmp.set(c.p.x - o.x, 0, c.p.z - o.z).setLength(c.wall.d - c.r); c.p.x = o.x + tmp.x; c.p.z = o.z + tmp.z;
              c.v.x *= -0.15; c.v.z *= -0.15; c.wall = null;
              if (!c.landed) { c.landed = true; splat(V(c.p.x, c.p.y, c.p.z), c.wallN || V(0, 1, 0), c.r * 2.2, 1.6); }
            }
            if (c.p.y > cy - c.r) { c.p.y = cy - c.r; c.v.y = -Math.abs(c.v.y) * 0.2; }
            if (c.p.y < fy + c.r * 0.5) {
              if (!c.landed) { c.landed = true; splat(V(c.p.x, fy, c.p.z), V(0, 1, 0), c.r * 2.6, 1 + Math.hypot(c.v.x, c.v.z) * 0.15, Math.atan2(c.v.z, c.v.x)); }
              c.p.y = fy + c.r * 0.5; c.v.y = -c.v.y * b.bounce; c.v.x *= 0.55; c.v.z *= 0.55; c.spin.multiplyScalar(0.5);
            }
            c.rot.addScaledVector(c.spin, dt);
            var life = Math.max(0, 1 - Math.max(0, age - c.die * 0.7) / (c.die * 0.3));
            dummy.position.copy(c.p); dummy.rotation.set(c.rot.x, c.rot.y, c.rot.z);
            dummy.scale.set(c.r * life, c.r * life * c.flat, c.r * life); dummy.updateMatrix(); chunks.setMatrixAt(i, dummy.matrix);
          }
          chunks.instanceMatrix.needsUpdate = true;
          // droplets
          for (var j = 0; j < nd; j++) {
            var d = D[j];
            if (d.done) continue;
            anyFly = true;
            d.v.y -= b.gravity * dt; d.v.multiplyScalar(Math.pow(b.drag, dt)); d.p.addScaledVector(d.v, dt);
            var sz = d.r * (b.splat.size[0] + rnd() * (b.splat.size[1] - b.splat.size[0]));
            if (d.wall && horiz(d.p) >= d.wall.d) { // on a wall or a prop's side: a streak running down it
              var w = d.wall.face, at = V(d.p.x, Math.max(fy + 0.02, Math.min(cy - 0.02, d.p.y)), d.p.z);
              tmp.set(at.x - o.x, 0, at.z - o.z).setLength(d.wall.d); at.x = o.x + tmp.x; at.z = o.z + tmp.z;
              splat(at, w.n, sz, 1.8, w.n.y > 0.5 ? null : Math.PI / 2); d.done = true; hidden(drops, j); continue;
            }
            if (d.p.y >= cy) { splat(V(d.p.x, cy, d.p.z), V(0, -1, 0), sz, 1.2); d.done = true; hidden(drops, j); continue; }
            if (d.p.y <= fy) { splat(V(d.p.x, fy, d.p.z), V(0, 1, 0), sz, 1 + Math.hypot(d.v.x, d.v.z) * 0.12, Math.atan2(d.v.z, d.v.x)); d.done = true; hidden(drops, j); continue; }
            dummy.position.copy(d.p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(d.r); dummy.updateMatrix(); drops.setMatrixAt(j, dummy.matrix);
          }
          drops.instanceMatrix.needsUpdate = true;
          // mist
          for (var m = 0; m < nm; m++) {
            var v = mv[m]; v.multiplyScalar(Math.pow(0.04, dt)); v.y -= 1.4 * dt;
            mpos[m * 3] += v.x * dt; mpos[m * 3 + 1] = Math.max(fy + 0.02, mpos[m * 3 + 1] + v.y * dt); mpos[m * 3 + 2] += v.z * dt;
          }
          mg.attributes.position.needsUpdate = true;
          mm.opacity = b.mist.opacity * Math.max(0, 1 - age / b.mist.life);
          if (!anyFly && age > b.mist.life && age > b.flash.time) { // the flying part is over: only the splats stay
            flying = false; g.remove(chunks); g.remove(drops); g.remove(mist); g.remove(flash);
            chunks.dispose(); drops.dispose(); mg.dispose(); mm.dispose(); fm.dispose();
          }
        }
        // splats: grow in over a moment, hold, then shrink away
        for (var s = 0; s < ns; s++) {
          var e = sp[s], t = age - e.born, k = Math.min(1, t / b.splat.grow), out = Math.max(0, 1 - Math.max(0, age - H) / F);
          dummy.position.copy(e.p); dummy.quaternion.copy(e.q); dummy.scale.set(Math.max(1e-4, e.sx * k * out), Math.max(1e-4, e.sy * k * out), 1);
          dummy.updateMatrix(); splats.setMatrixAt(s, dummy.matrix);
        }
        splats.instanceMatrix.needsUpdate = true;
        if (age >= H + F) { this.dispose(); return false; }
        return true;
      },
      dispose: function () {
        if (g.parent) g.parent.remove(g);
        if (flying) { chunks.dispose(); drops.dispose(); mg.dispose(); mm.dispose(); fm.dispose(); }
        splats.dispose(); flying = false;
      },
      splats: function () { return ns; }
    };
    // the chunks' walls carry their normals (wallDist ran before rec existed)
    C.forEach(function (c) { if (c.wall) c.wallN = c.wall.face.n; });
    bursts.push(rec);
    while (bursts.length > b.keep) bursts.shift().dispose(); // the oldest blood goes first
    return rec;
  }

  function update(dt) { if (bursts.length) bursts = bursts.filter(function (r) { return r.update(dt); }); }
  function clear() { bursts.forEach(function (r) { r.dispose(); }); bursts = []; }

  function warmProbes(on, at) {
    if (!on) { if (probe && probe.parent) probe.parent.remove(probe); return 0; }
    if (!scene) return 0;
    if (!probe) {
      var S = parts(), g = new THREE.Group(), pg = new THREE.BufferGeometry();
      [inst(S.chunkGeo, S.chunkMat, 1, true), inst(S.dropGeo, S.dropMat, 1, false), inst(S.splatGeo, S.splatMat, 1, true)].forEach(function (m) {
        m.setMatrixAt(0, new THREE.Matrix4().makeScale(0.05, 0.05, 0.05)); g.add(m);
      });
      var fl = new THREE.Mesh(S.flashGeo, S.flashMat); fl.scale.setScalar(0.05); g.add(fl);
      pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
      var pts = new THREE.Points(pg, mistMat(1)); pts.frustumCulled = false; g.add(pts);
      g.traverse(function (o) { o.frustumCulled = false; }); g.userData.warmProbe = true; probe = g;
    }
    probe.position.set(at ? at.x : 0, at ? at.y || 0 : 0, at ? at.z : 0); scene.add(probe);
    return 1;
  }

  function stats() { var n = 0; bursts.forEach(function (r) { n += r.splats(); }); return { bursts: bursts.length, splats: n }; }

  return { init: init, burst: burst, update: update, clear: clear, warmProbes: warmProbes, stats: stats };
})();
