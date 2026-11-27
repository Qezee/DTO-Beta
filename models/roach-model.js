// Roach model (R1, 2026-11-17). Design: brief section 4 "Roaches" (v1.66): "a mix between a trilobite and a beetle, all
// black. About the size of a 0.8x astropod" (R615: 2.25 m). Shape numbers per look in CONFIG.roaches.model.shapes,
// colours and finishes (glossy or matte) in CONFIG.roaches.model.
//
// RoachModel.make(look, { length, finish, mats }) -> THREE.Group      look = a key of CONFIG.roaches.model.shapes
//   Built at BUILT_LEN, scaled to opts.length (or CONFIG.roaches.model.length).
//   Rest pose: head toward +z, back toward +y, feet on y = 0, origin on the floor under the middle of the body.
//   Shell: one loft from tail to nose, cut into plates (each plate's back rim stands proud of the next, like shingles),
//   with optional trilobite lobes, a beetle seam, flared plate corners and spines off the head shield. Six legs.
//   Rigid skinning: one SkinnedMesh per material (4 draw calls), every part bound to one bone; bones at rest unrotated.
//   root.userData: body (bone), head (bone), bodyRest (its rest position), topAbove (m from the body bone up to the top
//   of the shell: the body bone's height when lying on its back), antennae[] { bones[], side },
//   legs[] { hip, knee, foot, side, pair, fz, hipP, ankle, a, b, rest: { f, t, s } } (RoachAnim solves them),
//   dims { length, width, height }, tris, draws.
var RoachModel = (function () {
  var BUILT_LEN = 2.25;
  var KEYS = ['shell', 'under', 'leg', 'eye'];
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  function options() {
    var sh = CONFIG.roaches.model.shapes;
    return Object.keys(sh).map(function (k) { return { id: k, name: sh[k].name }; });
  }

  function prim(g) { var n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('normal'); if (n.attributes.uv) n.deleteAttribute('uv'); n.computeVertexNormals(); return n; }
  function blob(c, r, sc, detail) { var g = prim(new THREE.IcosahedronGeometry(r, detail || 0)); g.scale(sc[0], sc[1], sc[2]); g.translate(c.x, c.y, c.z); return g; }
  function rod(a, b, r0, r1, sides) {
    var d = new THREE.Vector3().subVectors(b, a), len = d.length();
    var g = prim(new THREE.CylinderGeometry(Math.max(r1, 0.0001), r0, len, sides || 5, 1, false));
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    g.translate(a.x, a.y, a.z);
    return g;
  }
  function chain(pts, radii, sides) { var out = []; for (var i = 0; i < pts.length - 1; i++) out.push(rod(pts[i], pts[i + 1], radii[i], radii[i + 1], sides)); return out; }
  function spike(base, dir, len, r) { return rod(base, base.clone().addScaledVector(dir.clone().normalize(), len), r, 0, 4); }
  function loft(rings) {
    var pos = [], R = rings.length, n = rings[0].length;
    function q(a, b, c) { pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
    for (var r = 0; r < R - 1; r++) for (var i = 0; i < n - 1; i++) {
      var a = rings[r][i], b = rings[r][i + 1], c = rings[r + 1][i + 1], d = rings[r + 1][i];
      q(a, c, b); q(a, d, c);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  }

  function mats(finish) {
    var R = CONFIG.roaches.model, col = R.colours, F = R.finishes[finish || R.finish] || R.finishes.glossy, out = {};
    KEYS.forEach(function (k) {
      var m = new THREE.MeshPhysicalMaterial({ flatShading: true, metalness: 0, color: col[k],
        roughness: k === 'eye' ? Math.min(F.roughness, 0.25) : k === 'under' ? Math.min(1, F.roughness + 0.2) : F.roughness,
        clearcoat: k === 'eye' ? 1 : k === 'under' ? F.clearcoat * 0.4 : F.clearcoat, clearcoatRoughness: F.clearcoatRoughness });
      if (k === 'shell' || k === 'under') m.side = THREE.DoubleSide; // thin shell edge seen from below
      m.name = 'roach-' + k;
      out[k] = m;
    });
    return out;
  }

  // Superellipse falloff: 1 in the middle, 0 at e = +-1
  function sup(e, n) { return Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(e)), n)), 1 / n); }
  function smooth(a, b, x) { var k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }

  function make(look, opts) {
    opts = opts || {};
    var RC = CONFIG.roaches.model, S = RC.shapes[look] || RC.shapes[RC.look];
    look = RC.shapes[look] ? look : RC.look;
    var L = BUILT_LEN, K = (opts.length || RC.length) / BUILT_LEN, M = opts.mats || mats(opts.finish);
    var yb = RC.clearance, rim = RC.rim, Wm = S.width / 2;
    var zTail = -L / 2, zFront = L / 2 - S.headOut, Lb = zFront - zTail;

    var root = new THREE.Group(); root.name = 'roach';
    var bones = [], parts = [];
    function bone(name, parent, wp) { var b = new THREE.Bone(); b.name = name; b.userData._wp = wp.clone(); b.userData._i = bones.length; bones.push(b); parent.add(b); return b; }
    function add(b, key, g, noSize) { (Array.isArray(g) ? g : [g]).forEach(function (x) { parts.push({ g: x, bone: b, key: key, noSize: noSize }); }); }

    // ---- Plates from nose (t = 1) to tail (t = 0): head shield, body plates, tail plates ----
    var plates = [], tH = 1 - S.head, tT = S.tail;
    plates.push({ f: 1, b: tH, kind: 'head' });
    for (var i = 0; i < Math.max(1, S.ribs); i++) {
      var f0 = tH - (tH - tT) * i / Math.max(1, S.ribs), b0 = tH - (tH - tT) * (i + 1) / Math.max(1, S.ribs);
      plates.push({ f: f0, b: b0, kind: S.ribs ? 'rib' : 'smooth' });
    }
    for (var j = 0; j < S.tailRibs; j++) plates.push({ f: tT * (1 - j / S.tailRibs), b: tT * (1 - (j + 1) / S.tailRibs), kind: j === S.tailRibs - 1 ? 'tailEnd' : 'tailRib' });
    function plateAt(t) { for (var p = 0; p < plates.length; p++) if (t <= plates[p].f && t >= plates[p].b) return plates[p]; return plates[plates.length - 1]; }
    // rib: 0 at a plate's front edge, rising to 1 at its back rim
    function ribOf(t) {
      if (S.smooth) return { r: 0, d: 0, w: 0 };
      var p = plateAt(t), s = (p.f - t) / Math.max(1e-6, p.f - p.b);
      if (p.kind === 'rib' || p.kind === 'tailRib') return { r: Math.pow(s, 1.5), d: p.kind === 'rib' ? S.ribDepth : S.ribDepth * 0.6, w: p.kind === 'rib' ? S.serrate : S.serrate * 0.5 };
      if (p.kind === 'head') return { r: smooth(0.75, 1, s), d: Math.max(S.ribDepth, 0.06), w: 0 };
      return { r: 0, d: 0, w: 0 };
    }
    // Stations: cosine-spaced (dense at the ends) plus a pair at every plate boundary for the shingle step
    var ts = [], N = 30, EPS = 0.004;
    for (var k = 0; k <= N; k++) ts.push(0.5 - 0.5 * Math.cos(Math.PI * k / N));
    if (!S.smooth) plates.forEach(function (p) { if (p.b > 0.01 && p.b < 0.99) { ts.push(p.b + EPS, p.b - EPS); } });
    ts.sort(function (a, b) { return a - b; });
    ts = ts.filter(function (t, i) { return i === 0 || t - ts[i - 1] > 0.0015; });

    function Wat(t) { var e = 2 * t - 1; return Wm * sup(e, e > 0 ? S.nFront : S.nBack); }
    function Hat(t) { return S.height * sup(2 * t - 1, S.hExp); }
    // Top cross-section: u = -1..1 across (x = W u)
    var US = [];
    for (var q = 0; q <= 16; q++) US.push(Math.cos(Math.PI * q / 16));
    [0.035, -0.035, 0.28, -0.28, 0.34, -0.34, 0.4, -0.4].forEach(function (u) { US.push(u); });
    US.sort(function (a, b) { return b - a; });
    var UB = [1, 0.75, 0.45, 0.15, -0.15, -0.45, -0.75, -1];
    function profile(u) {
      var au = Math.abs(u), dome = sup(u, S.domeExp);
      var lobe = S.lobes * (0.18 * Math.exp(-Math.pow(u / 0.2, 2)) - 0.22 * Math.exp(-Math.pow((au - 0.34) / 0.06, 2)));
      var seam = -S.seam * 0.07 * Math.exp(-Math.pow(u / 0.04, 2));
      return Math.max(0, dome * (1 + lobe) + seam * dome);
    }
    var top = [], bel = [], info = [];
    ts.forEach(function (t) {
      var z = zTail + Lb * t, rb = ribOf(t);
      var W = Wat(t) * (1 + rb.w * Math.pow(rb.r, 3)), H = Hat(t) * (1 + rb.d * (rb.r - 0.5)), hs = sup(2 * t - 1, S.hExp);
      var edgeTop = yb + S.lip * hs + rim * Math.min(1, hs * 4), cTop = yb + Math.max(H, S.lip * hs + rim);
      var Hloc = Math.max(0.002, cTop - edgeTop);
      top.push(US.map(function (u) { return V(W * u, edgeTop + Hloc * profile(u), z); }));
      bel.push(UB.map(function (u) { return V(W * u * 0.995, yb + (edgeTop - yb) * Math.pow(Math.abs(u), 2.2), z); }));
      info.push({ t: t, z: z, W: W, edgeTop: edgeTop, cTop: cTop });
    });
    function at(t) { // interpolated outline numbers at t
      for (var i = 1; i < info.length; i++) if (info[i].t >= t) {
        var a = info[i - 1], b = info[i], k = (t - a.t) / Math.max(1e-6, b.t - a.t);
        return { z: a.z + (b.z - a.z) * k, W: a.W + (b.W - a.W) * k, edgeTop: a.edgeTop + (b.edgeTop - a.edgeTop) * k, cTop: a.cTop + (b.cTop - a.cTop) * k };
      }
      return info[info.length - 1];
    }
    function topAt(t, u) { var a = at(t); return a.edgeTop + Math.max(0.002, a.cTop - a.edgeTop) * profile(u); }

    var yBody = yb + 0.1;
    var bodyB = bone('body', root, V(0, yBody, 0));
    add(bodyB, 'shell', loft(top));
    add(bodyB, 'under', loft(bel));

    // Genal spines off the back corners of the head shield, pointing back
    if (S.genal > 0) [-1, 1].forEach(function (s) {
      var a = at(tH + 0.012), base = V(s * a.W * 0.97, a.edgeTop - 0.004, a.z);
      add(bodyB, 'shell', spike(base, V(s * 0.75, -0.04, -1), S.genal, 0.04));
    });
    // Eyes: crescents on the head shield (trilobite) or on the sides of the head (beetle)
    var headZ = S.headOut > 0 ? zFront + S.headOut * 0.45 : zFront - 0.12;
    var headB = bone('head', bodyB, V(0, yb + 0.08, S.headOut > 0 ? zFront + 0.02 : zFront - 0.18));
    if (S.eyes === 'shield') [-1, 1].forEach(function (s) {
      var te = 1 - S.head * 0.42, a = at(te), u = 0.46;
      add(bodyB, 'eye', blob(V(s * a.W * u, topAt(te, u) + 0.008, a.z), 0.055, [0.75, 0.55, 1.25], 1));
    });
    if (S.headOut > 0) {
      add(headB, 'shell', blob(V(0, yb + 0.12, headZ), 0.19, [1.05, 0.62, 0.72], 1));
      [-1, 1].forEach(function (s) { add(headB, 'eye', blob(V(s * 0.16, yb + 0.15, headZ + 0.02), 0.05, [0.6, 0.85, 1.1], 1)); });
    }
    // Mouthparts: a short pair of hooked mandibles under the front
    var mz = S.headOut > 0 ? headZ + 0.12 : zFront - 0.04;
    [-1, 1].forEach(function (s) {
      var h = V(s * 0.06, yb + 0.03, mz);
      add(headB, 'leg', chain([h, h.clone().add(V(s * 0.05, -0.01, 0.07)), h.clone().add(V(-s * 0.01, -0.02, 0.12))], [0.022, 0.016, 0], 4));
    });
    // Antennae: four bones each, from under the front edge, forward, out and up
    var antennae = [-1, 1].map(function (s) {
      var base = V(s * 0.08, yb + 0.07, S.headOut > 0 ? headZ + 0.1 : zFront - 0.06), dir = V(s * 0.42, 0.22, 1).normalize();
      var segs = 4, len = S.antenna / segs, pts = [base], bs = [];
      for (var i = 0; i < segs; i++) pts.push(pts[i].clone().addScaledVector(dir, len));
      var parent = headB;
      for (var i = 0; i < segs; i++) {
        var b = bone('antenna' + (s < 0 ? 'R' : 'L') + i, parent, pts[i]);
        add(b, 'leg', rod(pts[i], pts[i + 1], 0.014 - 0.0025 * i, 0.012 - 0.0025 * i - (i === segs - 1 ? 0.006 : 0), 4), true);
        bs.push(b); parent = b;
      }
      return { bones: bs, side: s };
    });

    // ---- Six legs: front angled forward, middle out, hind back; spiny shins, feet flat on the floor ----
    var legs = [], LT = [0.64, 0.5, 0.36], REACH = [0.26, 0.32, 0.36], TARS = [0.17, 0.2, 0.25], LEN = [0.9, 1, 1.18];
    [1, 0, -1].forEach(function (fz, kk) {
      [-1, 1].forEach(function (s) {
        var a = at(LT[kk]), lr = S.legReach * LEN[kk];
        var Hp = V(s * a.W * 0.26, yb + 0.02, a.z);
        var An = V(s * (a.W + REACH[kk] * lr), 0.03, a.z + fz * 0.34 * lr);
        var Kn = V(s * (a.W * 0.98 + 0.04), a.edgeTop - 0.02 + 0.06 * lr, a.z + fz * 0.12 * lr);
        var Toe = An.clone().add(V(s * 1, 0, fz * 0.9 - 0.15).normalize().multiplyScalar(TARS[kk] * lr)); Toe.y = 0.008;
        var nm = (s < 0 ? 'R' : 'L') + (kk + 1);
        var hip = bone('leg' + nm, bodyB, Hp), knee = bone('knee' + nm, hip, Kn), foot = bone('foot' + nm, knee, An);
        add(hip, 'leg', rod(Hp, Kn, 0.058, 0.044, 5));
        add(knee, 'leg', blob(Kn, 0.046, [1, 1, 1], 0));
        add(knee, 'leg', rod(Kn, An, 0.038, 0.024, 5));
        [0.3, 0.55, 0.8].forEach(function (f) { add(knee, 'leg', spike(Kn.clone().lerp(An, f), V(s * 0.7, 0.25, -0.5 - fz * 0.2), 0.06, 0.008)); });
        var mid = An.clone().lerp(Toe, 0.55); mid.y = 0.018;
        add(foot, 'leg', chain([An, mid, Toe], [0.018, 0.013, 0.004], 4));
        legs.push({ hip: hip, knee: knee, foot: foot, side: s, pair: kk, fz: fz,
          hipW: Hp, ankleW: An, kneeW: Kn, toeW: Toe });
      });
    });

    // ---- Scale, bone rest positions, one skinned mesh per material ----
    parts.forEach(function (pt) { if (K !== 1) pt.g.scale(K, K, K); });
    var bodyWp = bodyB.userData._wp.clone().multiplyScalar(K);
    bones.forEach(function (b) {
      var wp = b.userData._wp.multiplyScalar(K), pw = b.parent.isBone ? b.parent.userData._wp : V(0, 0, 0);
      b.position.copy(wp).sub(pw);
    });
    legs.forEach(function (l) { // body-space leg data for RoachAnim (scaled)
      var H = l.hipW.multiplyScalar(K).sub(bodyWp), Kn = l.kneeW.multiplyScalar(K).sub(bodyWp), A = l.ankleW.multiplyScalar(K).sub(bodyWp), T = l.toeW.multiplyScalar(K).sub(bodyWp);
      l.hipP = H; l.ankle = A; l.a = Kn.distanceTo(H); l.b = A.distanceTo(Kn);
      l.rest = { f: Kn.clone().sub(H).normalize(), t: A.clone().sub(Kn).normalize(), s: T.clone().sub(A).normalize() };
      l.tars = T.distanceTo(A);
      delete l.hipW; delete l.kneeW; delete l.ankleW; delete l.toeW;
    });
    var byKey = {}, box = new THREE.Box3(), body = new THREE.Box3(), shellTop = 0;
    parts.forEach(function (pt) {
      var cnt = pt.g.attributes.position.count, si = new Uint16Array(cnt * 4), sw = new Float32Array(cnt * 4);
      for (var v = 0; v < cnt; v++) { si[v * 4] = pt.bone.userData._i; sw[v * 4] = 1; }
      pt.g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      pt.g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      pt.g.computeBoundingBox(); box.union(pt.g.boundingBox); if (!pt.noSize) body.union(pt.g.boundingBox);
      if (pt.key === 'shell' && pt.bone === bodyB) shellTop = Math.max(shellTop, pt.g.boundingBox.max.y);
      (byKey[pt.key] = byKey[pt.key] || []).push(pt.g);
    });
    root.updateMatrixWorld(true);
    var skeleton = new THREE.Skeleton(bones), meshes = {}, tris = 0;
    KEYS.forEach(function (key) {
      if (!byKey[key]) return;
      var geo = mergeAll(byKey[key]);
      var mesh = new THREE.SkinnedMesh(geo, M[key]);
      mesh.name = key; mesh.userData.part = key; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = false; // no self-shadow acne on the plates
      root.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(skeleton);
      meshes[key] = mesh; tris += geo.attributes.position.count / 3;
    });
    bones.forEach(function (b) { delete b.userData._wp; });

    root.userData = {
      look: look, scale: K, skeleton: skeleton, meshes: meshes, mats: M, body: bodyB, head: headB,
      bodyRest: bodyB.position.clone(), topAbove: shellTop - bodyWp.y,
      antennae: antennae, legs: legs, bones: bones,
      dims: { length: body.max.z - body.min.z, withAntennae: box.max.z - box.min.z, width: box.max.x - box.min.x, height: box.max.y - box.min.y, shellWidth: S.width * K },
      tris: tris, draws: Object.keys(meshes).length
    };
    return root;
  }

  function mergeAll(geos) {
    var out = new THREE.BufferGeometry();
    ['position', 'normal', 'skinIndex', 'skinWeight'].forEach(function (nm) {
      var g0 = geos[0].attributes[nm], total = 0, off = 0;
      geos.forEach(function (g) { total += g.attributes[nm].array.length; });
      var arr = nm === 'skinIndex' ? new Uint16Array(total) : new Float32Array(total);
      geos.forEach(function (g) { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; });
      out.setAttribute(nm, nm === 'skinIndex' ? new THREE.Uint16BufferAttribute(arr, 4) : new THREE.BufferAttribute(arr, g0.itemSize));
    });
    return out;
  }

  return { make: make, mats: mats, options: options, keys: KEYS, BUILT_LEN: BUILT_LEN };
})();
