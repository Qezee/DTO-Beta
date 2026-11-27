// Centipede model (milestone C1, 2026-11-17). Design: brief v1.24 section 4 (R487 to R513); references
// look/centipede-refs/ A to E; plan centipede-build-plan.md. Numbers in CONFIG.centipedes.model.
//
// CentipedeModel.make(look, { size: 'twice' | 'big', mats }) -> THREE.Group
//   Built at 'twice' (about 6.7 m nose to tail), scaled by CONFIG.centipedes.model.sizes[size].
//   Rest pose: lying along z on y = 0, head toward +z (head pivot at z = 0), back toward +y.
//   Rigid skinning: one SkinnedMesh per material (about 8 draw calls), every part bound to exactly one bone.
//   Bones (root.userData):
//     segs[k]  { bone, d }   k = 0 tail .. N-1 front; d = rest distance behind the head pivot (metres, scaled).
//                            Direct children of the rig, so CentipedeAnim can lay them on any path (floor, wall, ceiling).
//     head                   also a direct child of the rig; fangs, scythes and antennae hang from it.
//     legs[]   { hip, knee, side, k }   hip is a child of its segment, knee of the hip.
//     scythes[] { shoulder, elbow, side }, fangs[] { bone, side }, antennae[] { a1, a2, a3, side }.
//   Every bone has zero rotation at rest.
// Shared by all looks: dark grey plates (R506), D's cluster of small dull eyes (R507), B's scythe forearms folded under
// the head plus D's curved fangs (R508), spiked back ridges tallest behind the head and long swept-back antennae (R510).
// Looks (R511), differing mainly in head and spikes:
//   A Ridgeback (E, A): one tall spike down the middle of each plate, a crown of spikes on the head's rear rim.
//   B Hooded    (D, A): a long hood over the face with brow plates, a keeled back with paired spikes.
//   C Horned    (A, E): a broad head with two forward horns, plates with flared edges ending in side spikes.
var CentipedeModel = (function () {
  var D = {
    segs: 21,          // trunk segments, one leg pair each
    segLen: 0.285,     // m per segment
    W: 0.33,           // m: largest half width of a plate
    yc: 0.40,          // m: body centre height above the surface at rest
    sides: 8,          // edges across a plate
    limb: 4,           // edges round a leg
    overlap: 0.5,      // fraction of a segment each plate reaches back over the next
    headScale: 1.25    // the head and everything on it, scaled about the neck (D's heavy head)
  };
  var KEYS = ['carapace', 'under', 'flesh', 'leg', 'mandible', 'antenna', 'spike', 'eye'];
  var OPTIONS = [
    { id: 'A', name: 'Ridgeback', refs: 'E, A, D' },
    { id: 'B', name: 'Hooded', refs: 'D, A' },
    { id: 'C', name: 'Horned', refs: 'A, E, D' }
  ];

  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  function cl(x, a, b) { return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, x)); }
  function sm(x) { x = cl(x); return x * x * (3 - 2 * x); }

  // ---- Geometry helpers (same conventions as astropod-model.js: flat triangles with UVs, outward by an inside point) ----
  function Acc() { this.p = []; this.u = []; }
  Acc.prototype.tri = function (a, b, c, ua, ub, uc, inside) {
    var n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    var m = new THREE.Vector3().add(a).add(b).add(c).multiplyScalar(1 / 3);
    var ins = typeof inside === 'function' ? inside(m) : inside;
    if (ins && n.dot(m.sub(ins)) < 0) { var t = b; b = c; c = t; var tu = ub; ub = uc; uc = tu; }
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };
  Acc.prototype.quad = function (a, b, c, d, ua, ub, uc, ud, inside) { this.tri(a, b, c, ua, ub, uc, inside); this.tri(a, c, d, ua, uc, ud, inside); };
  Acc.prototype.geo = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeVertexNormals();
    return g;
  };
  function prim(g) { var n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('normal'); n.computeVertexNormals(); return n; }
  function shell(rings) {
    var A = new Acc(), R = rings.length, n = rings[0].length - 1, c = new THREE.Vector3(), cnt = 0;
    rings.forEach(function (r) { r.forEach(function (p) { c.add(p); cnt++; }); });
    c.multiplyScalar(1 / cnt);
    for (var r = 0; r < R - 1; r++) for (var i = 0; i < n; i++) {
      var v0 = r / (R - 1), v1 = (r + 1) / (R - 1);
      A.quad(rings[r][i], rings[r][i + 1], rings[r + 1][i + 1], rings[r + 1][i], [i / n, v0], [(i + 1) / n, v0], [(i + 1) / n, v1], [i / n, v1], c);
    }
    [0, R - 1].forEach(function (r) {
      var ring = rings[r], m = new THREE.Vector3();
      ring.forEach(function (p) { m.add(p); }); m.multiplyScalar(1 / ring.length);
      for (var i = 0; i < n; i++) A.tri(m, ring[i], ring[i + 1], [0.5, 0.5], [i / n, 0], [(i + 1) / n, 0], c);
      A.tri(m, ring[n], ring[0], [0.5, 0.5], [1, 0], [0, 0], c);
    });
    for (var r2 = 0; r2 < R - 1; r2++) {
      var va = r2 / (R - 1), vb = (r2 + 1) / (R - 1);
      A.quad(rings[r2][0], rings[r2][n], rings[r2 + 1][n], rings[r2 + 1][0], [0, va], [1, va], [1, vb], [0, vb], c);
    }
    return A.geo();
  }
  function limb(a, b, r0, r1, sides) {
    var A = new Acc(), d = new THREE.Vector3().subVectors(b, a), len = d.length();
    d.normalize();
    var ref = Math.abs(d.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
    var p = new THREE.Vector3().crossVectors(d, ref).normalize(), q = new THREE.Vector3().crossVectors(d, p);
    function ringAt(o, r) {
      var out = [];
      for (var i = 0; i <= sides; i++) { var t = i / sides * Math.PI * 2; out.push(o.clone().addScaledVector(p, Math.cos(t) * r).addScaledVector(q, Math.sin(t) * r)); }
      return out;
    }
    var inside = function (m) { var t = cl(new THREE.Vector3().subVectors(m, a).dot(d) / len); return a.clone().addScaledVector(d, t * len); };
    var ra = ringAt(a, r0);
    if (r1 <= 0) {
      for (var i = 0; i < sides; i++) A.tri(ra[i], ra[i + 1], b, [i / sides, 0], [(i + 1) / sides, 0], [(i + 0.5) / sides, 1], inside);
    } else {
      var rb = ringAt(b, r1);
      for (var j = 0; j < sides; j++) A.quad(ra[j], ra[j + 1], rb[j + 1], rb[j], [j / sides, 0], [(j + 1) / sides, 0], [(j + 1) / sides, 1], [j / sides, 1], inside);
    }
    return A.geo();
  }
  function chain(pts, radii, sides) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) out.push(limb(pts[i], pts[i + 1], radii[i], radii[i + 1], sides));
    return out;
  }
  function spike(base, dir, len, r, sides) { return limb(base, base.clone().addScaledVector(dir.clone().normalize(), len), r, 0, sides || 4); }
  function knob(c, r) { var g = prim(new THREE.OctahedronGeometry(r, 0)); g.translate(c.x, c.y, c.z); return g; }
  function blob(c, r, sc, detail) { var g = prim(new THREE.IcosahedronGeometry(r, detail)); g.scale(sc[0], sc[1], sc[2]); g.translate(c.x, c.y, c.z); return g; }
  function box(c, sx, sy, sz) { var g = prim(new THREE.BoxGeometry(sx, sy, sz)); g.translate(c.x, c.y, c.z); return g; }

  // Body along the trunk: t = 0 at the tail end, 1 at the neck
  function bodyAt(t) {
    var w = D.W * (0.5 + 0.5 * sm(t / 0.32)) * (1 - 0.1 * sm((t - 0.82) / 0.18));
    return { w: w, h: 0.6 * w + 0.025, yc: D.yc - 0.1 * (1 - sm(t / 0.25)) };
  }
  // Cross-section point at angle a (0 = right edge .. PI = left edge) for a look
  function prof(look, a, b) {
    var s = Math.sin(a), c = Math.cos(a), e = 1 - s;
    var x = c * b.w * (1 + 0.16 * e * e), y = s * b.h - 0.35 * b.h * Math.pow(e, 1.4);
    if (look === 'B') y += 0.045 * Math.max(0, 1 - Math.abs(c) * 3.2);   // keel
    if (look === 'C') x *= 1 + 0.12 * e * e * e;                        // flared edges
    return [x, y];
  }

  // ---- Materials: the Astropod skin's painted detail, recoloured (R506); placeholders without it ----
  // col (optional): colours by key in place of the Centipede's (the hatchling's pale ones, CONFIG.eggClusters.hatchling.colours)
  // lift (optional, 0..1): the part's own colour x this as emissive, so a pale body still reads pale in the dark (hatchlings,
  // CONFIG.eggClusters.hatchling.lift); the eye never gets it
  function mats(col, lift) {
    var C = CONFIG.centipedes.model, out = {}, ownCol = !!col, TR = C.terror;
    col = col || C.colours;
    var base = (typeof AstropodSkin !== 'undefined' && AstropodSkin.mats) ? AstropodSkin.mats(C.skin, 1.2) : null;
    KEYS.forEach(function (k) {
      var m = base && base[k];
      if (!m) m = new THREE.MeshPhongMaterial({ flatShading: true, shininess: 18, specular: 0x222222, emissive: 0x000000 });
      m = m.clone();
      m.color.setHex(col[k]);
      if (k === 'eye') { m.map = null; m.specularMap = null; m.bumpMap = null; m.shininess = 30; m.specular = new THREE.Color(0x141414); } // dull (R507)
      else if (lift) m.emissive = new THREE.Color(col[k]).multiplyScalar(lift);
      // 2026-11-21 (Laurent: "a bit more terrifying"): wet chitin on the Centipede only (not Leeches or hatchlings)
      if (!ownCol && TR && TR.on && TR.wet && TR.wet[k]) { m.shininess = TR.wet[k][0]; m.specular = new THREE.Color(TR.wet[k][1]); }
      if (!ownCol && TR && TR.on && TR.colours && TR.colours[k] != null) m.color.setHex(TR.colours[k]);
      m.name = 'centipede-' + k;
      out[k] = m;
    });
    return out;
  }

  // opts.variant 'leech' (2026-11-17, CONFIG.leeches.model): fewer segments, its own sizes, and long scythes held out in
  // front of the head like the water bug in look/leech-refs (opts.scythe picks the length). Everything else is shared.
  // opts.variant 'hatchling' (2026-11-19, CONFIG.eggClusters.hatchling): the tiny Centipede from an Egg Cluster, the
  // first growth stage (R839): fewer segments and its own sizes, the Centipede's folded scythes.
  function variantCfg(v) {
    if (v === 'leech' && CONFIG.leeches) return CONFIG.leeches.model;
    if (v === 'hatchling' && CONFIG.eggClusters) return CONFIG.eggClusters.hatchling;
    return null;
  }
  function make(look, opts) {
    opts = opts || {};
    var VC = variantCfg(opts.variant), LV = opts.variant === 'leech' ? VC : null;
    if (VC && !look) look = VC.look;
    look = look === 'B' || look === 'C' ? look : 'A';
    var C = CONFIG.centipedes.model, K = VC ? (VC.sizes[opts.size] || VC.sizes[VC.size]) : (C.sizes[opts.size] || C.sizes[C.size] || 1);
    var SL = LV ? (LV.scythes[opts.scythe] || LV.scythes[LV.scythe] || 1) : 1;
    var M = opts.mats || mats(VC && VC.colours, VC && VC.lift), N = VC ? VC.segs : D.segs, n = D.sides, L = D.segLen;
    // 2026-11-21 (Laurent): the Centipede "a bit more terrifying" (CONFIG.centipedes.model.terror); Leeches and hatchlings unchanged
    var TR = !VC && C.terror && C.terror.on ? C.terror : null, SPK = TR ? TR.spikes : 1, FG = TR ? TR.fangs : 1;
    var root = new THREE.Group(); root.name = (VC ? opts.variant + '-' : 'centipede-') + look;
    var rig = new THREE.Group(); rig.name = 'rig'; root.add(rig);
    var bones = [], parts = [], legsOut = [];
    function bone(name, parent, wp) {
      var b = new THREE.Bone(); b.name = name; b.userData._wp = wp.clone(); b.userData._i = bones.length;
      bones.push(b); (parent || rig).add(b); return b;
    }
    function add(b, key, geo) { if (Array.isArray(geo)) geo.forEach(function (g) { add(b, key, g); }); else parts.push({ bone: b, key: key, geo: geo }); }
    function zSeg(k) { return -0.05 - (N - 1 - k + 0.5) * L; }   // segment centre
    function tSeg(k) { return (k + 0.5) / N; }

    // ---- Trunk ----
    var segs = [], iTop = Math.round(n / 2);
    for (var k = 0; k < N; k++) {
      var zc = zSeg(k), t = tSeg(k), b = bodyAt(t), z0 = zc - L / 2, z1 = zc + L / 2, ov = L * D.overlap;
      var sb = bone('seg' + k, rig, V(0, D.yc, zc));
      segs.push({ bone: sb, d: -zc * K, k: k });
      var ringAt = function (zz, sc, dy) {
        var bb = bodyAt(cl(t + (zz - zc) / (N * L))), pts = [];
        for (var i = 0; i <= n; i++) { var xy = prof(look, i / n * Math.PI, bb); pts.push(V(xy[0] * sc, bb.yc + xy[1] * sc + dy, zz)); }
        return pts;
      };
      var rings = [ringAt(z0 - ov, 1.07, 0.03), ringAt(zc, 1.0, 0), ringAt(z1, 0.9, -0.025)];
      if (k === 0) rings.unshift(ringAt(z0 - ov - L * 0.45, 0.45, -0.05)); // rounded tail end
      add(sb, 'carapace', shell(rings));
      add(sb, 'under', box(V(0, b.yc - 0.35 * b.h, zc), b.w * 1.3, 0.12, L * 1.02));
      // Back spikes, tallest behind the head (R510)
      var g = 0.25 + 0.75 * sm((t - 0.05) / 0.95), r = rings[k === 0 ? 2 : 1];
      if (look === 'A') {
        add(sb, 'spike', spike(r[iTop], V(0, 1, -0.55), (0.05 + 0.26 * g) * SPK, 0.045));
        [2, n - 2].forEach(function (i) { add(sb, 'spike', spike(r[i], V(r[i].x > 0 ? 0.6 : -0.6, 1, -0.5), (0.03 + 0.05 * g) * SPK, 0.03)); });
      } else if (look === 'B') {
        [iTop - 1, iTop + 1].forEach(function (i) { add(sb, 'spike', spike(r[i], V(r[i].x > 0 ? 0.4 : -0.4, 1, -0.6), (0.04 + 0.17 * g) * SPK, 0.035)); });
      } else {
        [0, n].forEach(function (i) { add(sb, 'spike', spike(r[i], V(r[i].x > 0 ? 1 : -1, 0.15, -0.45), (0.05 + 0.16 * g) * SPK, 0.035)); });
        add(sb, 'spike', spike(r[iTop], V(0, 1, -0.6), (0.03 + 0.09 * g) * SPK, 0.035));
      }
      // Legs: one pair, hip -> knee (arched above the body side) -> claw on the surface
      var fan = (t - 0.5) * 0.36;
      [-1, 1].forEach(function (s) {
        var H = V(s * b.w * 0.85, b.yc - 0.1, zc), Kn = V(s * (b.w + 0.3), b.yc + 0.2, zc + 0.03 + fan * 0.3);
        var Ft = V(s * (b.w + 0.66), 0, zc + fan), mid = Kn.clone().lerp(Ft, 0.5).add(V(s * 0.06, 0.04, 0));
        var hip = bone('hip' + k + (s < 0 ? 'R' : 'L'), sb, H), knee = bone('knee' + k + (s < 0 ? 'R' : 'L'), hip, Kn);
        add(hip, 'leg', limb(H, Kn, 0.045, 0.036, D.limb));
        add(knee, 'under', knob(Kn, 0.036));  // lighter joint
        add(knee, 'leg', chain([Kn, mid, Ft], [0.036, 0.026, 0], D.limb));
        if (TR && TR.barbs) { // a hooked barb on the knee and one halfway down to the claw, pointing back
          add(knee, 'spike', spike(Kn.clone().add(V(0, 0.02, 0)), V(s * 0.35, 0.9, -0.5), TR.barbs, 0.018, 3));
          add(knee, 'spike', spike(mid, V(s * 0.7, 0.4, -0.6), TR.barbs * 0.7, 0.013, 3));
        }
        legsOut.push({ hip: hip, knee: knee, side: s, k: k });
      });
    }

    // ---- Head (bone at z = 0): an Astropod-like face (ref A): shield, fleshy face, a ring of teeth in the maw ----
    var hb = bodyAt(1), hy = hb.yc;
    var head = bone('head', rig, V(0, D.yc, 0));
    function headShell(defs) {
      return shell(defs.map(function (d) {
        var pts = [];
        for (var i = 0; i <= n; i++) { var xy = prof(look, i / n * Math.PI, { w: d[1], h: d[2] }); pts.push(V(xy[0], hy + d[3] + xy[1], d[0])); }
        return pts;
      }));
    }
    if (look === 'A') add(head, 'carapace', headShell([[-0.06, 0.29, 0.19, 0.02], [0.2, 0.27, 0.17, 0], [0.42, 0.2, 0.1, -0.08]]));
    else if (look === 'B') add(head, 'carapace', headShell([[-0.06, 0.27, 0.2, 0.03], [0.22, 0.25, 0.19, 0.03], [0.46, 0.22, 0.11, 0.02], [0.54, 0.17, 0.05, -0.01]]));
    else add(head, 'carapace', headShell([[-0.06, 0.33, 0.2, 0.02], [0.16, 0.32, 0.18, 0], [0.38, 0.24, 0.1, -0.09]]));
    var fz = look === 'B' ? 0.4 : 0.36;
    add(head, 'flesh', blob(V(0, hy - 0.09, fz), 0.16, [1.05, 0.78, 0.6], 1));
    var mc = V(0, hy - 0.11, fz + 0.12), rx = 0.11, ry = 0.075;
    var nT = TR ? TR.teeth : 10, tL = TR ? TR.toothLen : 0.06;
    for (var q = 0; q < nT; q++) {
      var ang = q / nT * Math.PI * 2, p = V(mc.x + Math.cos(ang) * rx, mc.y + Math.sin(ang) * ry, mc.z);
      add(head, 'spike', spike(p, V(-Math.cos(ang), -Math.sin(ang), 0.9), tL * (q % 2 ? 0.7 : 1), 0.022, 3));
    }
    // Eyes: D's cluster of small dull eyes on the front of the shield (R507)
    var eyeZ = look === 'B' ? 0.5 : look === 'C' ? 0.33 : 0.37;
    [[0.06, 0.1, 0], [0.13, 0.07, -0.03], [0.09, 0.15, -0.05]].forEach(function (e) {
      [-1, 1].forEach(function (s) { add(head, 'eye', knob(V(s * e[0], hy + e[1] - (look === 'B' ? 0.1 : 0), eyeZ + e[2]), 0.026)); });
    });
    // Look features
    if (look === 'A') { // crown of spikes on the shield's rear rim (E)
      for (var c5 = 0; c5 < 5; c5++) { var xx = (c5 - 2) * 0.1; add(head, 'spike', spike(V(xx, hy + 0.17 - Math.abs(xx) * 0.3, -0.02), V(xx * 1.6, 0.8, -1), 0.1 + 0.08 * (1 - Math.abs(c5 - 2) / 2), 0.035)); }
    } else if (look === 'B') { // brow plates over the eyes, pointing forward
      [-1, 1].forEach(function (s) { add(head, 'spike', spike(V(s * 0.14, hy + 0.13, 0.36), V(s * 0.3, 0.1, 1), 0.2, 0.05)); });
    } else { // two forward horns (A)
      [-1, 1].forEach(function (s) { add(head, 'spike', chain([V(s * 0.17, hy + 0.1, 0.24), V(s * 0.25, hy + 0.22, 0.44), V(s * 0.2, hy + 0.22, 0.66)], [0.05, 0.035, 0], 5)); });
    }
    // Fangs (D): curved, hooking down and in, each on a hinge bone
    var fangs = [-1, 1].map(function (s) {
      var h = V(s * 0.13, hy - 0.12, fz + 0.06), fb = bone('fang' + (s < 0 ? 'R' : 'L'), head, h);
      add(fb, 'mandible', chain([h, h.clone().add(V(s * 0.08, -0.03, 0.12).multiplyScalar(FG)), h.clone().add(V(s * 0.06, -0.15, 0.22).multiplyScalar(FG)), h.clone().add(V(-s * 0.04, -0.25, 0.2).multiplyScalar(FG))], [0.045, 0.038, 0.026, 0], 5));
      return { bone: fb, side: s };
    });
    // Scythe forearms (B), folded under the head at rest: upper arm forward, the blade folded back under it
    var scythes = [-1, 1].map(function (s) {
      if (LV) return leechScythe(s);
      var Sh = V(s * 0.2, hy - 0.14, 0.08), El = V(s * 0.32, hy - 0.17, 0.56);
      var sh = bone('scythe' + (s < 0 ? 'R' : 'L'), head, Sh), el = bone('scytheElbow' + (s < 0 ? 'R' : 'L'), sh, El);
      add(sh, 'leg', limb(Sh, El, 0.07, 0.06, 5));
      add(el, 'under', knob(El, 0.07));
      var bl = [El, El.clone().add(V(s * 0.03, -0.15, -0.14)), El.clone().add(V(-s * 0.05, -0.22, -0.4)), El.clone().add(V(-s * 0.16, -0.15, -0.6))];
      add(el, 'mandible', chain(bl, [0.065, 0.055, 0.036, 0], 5));
      for (var sr = 1; sr <= 3; sr++) { var bp = bl[1].clone().lerp(bl[3], sr / 4); add(el, 'spike', spike(bp, V(-s * 0.4, 1, 0.2), 0.05, 0.015, 3)); }
      return { shoulder: sh, elbow: el, side: s };
    });
    // Leech scythes (ref look/leech-refs/A): a thick upper arm reaching forward and out from under the face, then a long
    // blade carrying on forward and hooking in at the tip, a row of teeth on its inner edge. Held out in front at rest.
    function leechScythe(s) {
      var Sh = V(s * 0.17, hy - 0.12, 0.3), El = Sh.clone().add(V(s * 0.2, 0.07, 0.5).multiplyScalar(SL));
      var sh = bone('scythe' + (s < 0 ? 'R' : 'L'), head, Sh), el = bone('scytheElbow' + (s < 0 ? 'R' : 'L'), sh, El);
      add(sh, 'leg', chain([Sh, Sh.clone().lerp(El, 0.5).add(V(s * 0.02, 0.02, 0)), El], [0.06, 0.075, 0.055], 5)); // swollen like the bug's
      add(el, 'under', knob(El, 0.06));
      var bl = [El, El.clone().add(V(s * 0.03, 0.0, 0.3).multiplyScalar(SL)), El.clone().add(V(-s * 0.05, -0.04, 0.52).multiplyScalar(SL)),
        El.clone().add(V(-s * 0.2, -0.09, 0.6).multiplyScalar(SL))];
      add(el, 'mandible', chain(bl, [0.05, 0.042, 0.03, 0], 5));
      for (var sr = 1; sr <= 4; sr++) { var bp = bl[0].clone().lerp(bl[2], sr / 5); add(el, 'spike', spike(bp, V(-s, 0.1, 0.35), 0.045, 0.013, 3)); }
      return { shoulder: sh, elbow: el, side: s };
    }
    // Antennae (D): long, swept back over the body; three bones each
    var antennae = [-1, 1].map(function (s) {
      var p0 = V(s * 0.1, hy + 0.12, (look === 'B' ? 0.44 : 0.38)), p1 = p0.clone().add(V(s * 0.12, 0.2, 0.22)),
        p2 = p1.clone().add(V(s * 0.3, 0.18, -0.15)), p3 = p2.clone().add(V(s * 0.38, 0.02, -0.72)), p4 = p3.clone().add(V(s * 0.25, -0.1, -0.62));
      var a1 = bone('antenna' + (s < 0 ? 'R' : 'L') + '1', head, p0), a2 = bone('antenna' + (s < 0 ? 'R' : 'L') + '2', a1, p1), a3 = bone('antenna' + (s < 0 ? 'R' : 'L') + '3', a2, p2);
      add(a1, 'antenna', limb(p0, p1, 0.024, 0.018, 4));
      add(a2, 'antenna', limb(p1, p2, 0.018, 0.012, 4));
      add(a3, 'antenna', chain([p2, p3, p4], [0.012, 0.007, 0], 4));
      return { a1: a1, a2: a2, a3: a3, side: s };
    });

    // ---- Bigger head: scale the head's parts and the bones under it about the neck ----
    var HS = D.headScale, neck = V(0, 0.1, 0), inHead = new Set(); // about a point low on the neck, so jaws and scythes stay above the floor
    head.traverse(function (o) { if (o.isBone) inHead.add(o); });
    inHead.forEach(function (b) { if (b !== head) b.userData._wp.sub(neck).multiplyScalar(HS).add(neck); });
    parts.forEach(function (pt) { if (inHead.has(pt.bone)) { pt.geo.translate(-neck.x, -neck.y, -neck.z); pt.geo.scale(HS, HS, HS); pt.geo.translate(neck.x, neck.y, neck.z); } });

    // ---- Scale to the size, set bone rest positions (local), bind one skinned mesh per material ----
    bones.forEach(function (b) {
      var wp = b.userData._wp.multiplyScalar(K), pw = b.parent.isBone ? b.parent.userData._wp : V(0, 0, 0);
      // parents are made before children, so the parent's _wp is already scaled
      b.position.copy(wp).sub(pw);
    });
    var byKey = {};
    parts.forEach(function (pt) {
      if (K !== 1) pt.geo.scale(K, K, K);
      var cnt = pt.geo.attributes.position.count, si = new Uint16Array(cnt * 4), sw = new Float32Array(cnt * 4);
      for (var v = 0; v < cnt; v++) { si[v * 4] = pt.bone.userData._i; sw[v * 4] = 1; }
      pt.geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      pt.geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      (byKey[pt.key] = byKey[pt.key] || []).push(pt.geo);
    });
    root.updateMatrixWorld(true);
    var skeleton = new THREE.Skeleton(bones), meshes = {}, tris = 0;
    KEYS.forEach(function (key) {
      if (!byKey[key]) return;
      var geo = mergeAll(byKey[key]);
      var mesh = new THREE.SkinnedMesh(geo, M[key]);
      mesh.name = key; mesh.userData.part = key; mesh.frustumCulled = false; mesh.castShadow = true;
      root.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(skeleton);
      meshes[key] = mesh; tris += geo.attributes.position.count / 3;
    });
    bones.forEach(function (b) { delete b.userData._wp; });

    root.userData = {
      look: look, variant: VC ? opts.variant : 'centipede', scythe: LV ? (opts.scythe || LV.scythe) : null,
      size: opts.size || (VC ? VC.size : C.size), scale: K, rig: rig, skeleton: skeleton, meshes: meshes,
      segs: segs, head: head, legs: legsOut, fangs: fangs, scythes: scythes, antennae: antennae,
      length: (0.62 * D.headScale + N * L + 0.05) * K,    // nose to tail end, metres
      segLen: L * K, bodyWidth: 2 * D.W * K, yc: D.yc * K,
      tris: tris, draws: Object.keys(meshes).length, bones: bones.length
    };
    return root;
  }

  function mergeAll(geos) {
    var out = new THREE.BufferGeometry();
    ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].forEach(function (nm) {
      var g0 = geos[0].attributes[nm], total = 0, off = 0;
      geos.forEach(function (g) { total += g.attributes[nm].array.length; });
      var arr = nm === 'skinIndex' ? new Uint16Array(total) : new Float32Array(total);
      geos.forEach(function (g) { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; });
      out.setAttribute(nm, nm === 'skinIndex' ? new THREE.Uint16BufferAttribute(arr, 4) : new THREE.BufferAttribute(arr, g0.itemSize));
    });
    return out;
  }

  return { make: make, options: OPTIONS, keys: KEYS, mats: mats, DEFAULTS: D };
})();
