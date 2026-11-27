// Larva models (V1, 2026-11-22). Design: brief section 4 "Larvae" (v2.85, v2.86): Astropod Larvae, "small lice-shaped
// insects" crawling on walls, floors and ceilings; Mothmaggots, the Moth's larva in shallow water, "a bit wider body plan
// with some larger mandibles". 3 to 5 cm long (R1208). Three looks each for Laurent to pick (R1221); shape numbers in
// CONFIG.larvae.model.shapes, colours in CONFIG.larvae.model.colours.
//
// LarvaModel.geometry(kind, look, legPhase) -> THREE.BufferGeometry   kind 'larva' | 'maggot', legPhase 0 or 1
//   Built 1 m long and meant to be scaled to the length (so one geometry serves every size in an InstancedMesh).
//   Rest pose: head toward +z, back toward +y, feet on y = 0, origin on the floor under the middle of the body.
//   Vertex colours (body, belly, leg, jaw, eye), one material, flat shaded: one draw call per kind in the game.
//   The two leg phases are the two frames of the crawl (legs swung forward and back in alternate tripods).
// LarvaModel.make(kind, look, { length, legPhase }) -> THREE.Mesh   (viewer use; userData.tris)
// LarvaModel.material(kind) -> the kind's shared MeshStandardMaterial (vertexColors; the Larva has a silver sheen)
var LarvaModel = (function () {
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  function options(kind) {
    var sh = CONFIG.larvae.model.shapes[kind];
    return Object.keys(sh).map(function (k) { return { id: k, name: sh[k].name }; });
  }

  function prim(g) { var n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('normal'); if (n.attributes.uv) n.deleteAttribute('uv'); return n; }
  function blob(c, r, sc, detail) { var g = prim(new THREE.IcosahedronGeometry(r, detail || 0)); g.scale(sc[0], sc[1], sc[2]); g.translate(c.x, c.y, c.z); return g; }
  function rod(a, b, r0, r1, sides, open) {
    var d = new THREE.Vector3().subVectors(b, a), len = d.length();
    var g = prim(new THREE.CylinderGeometry(Math.max(r1, 0.0001), r0, len, sides || 3, 1, !!open));
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    g.translate(a.x, a.y, a.z);
    return g;
  }
  // Body: a loft of elliptical rings along z, flat belly, domed back. prof(t) -> { w, h } with t 0 tail .. 1 nose.
  function loftBody(segs, sides, prof, belly, ridge) {
    var rings = [], pos = [];
    for (var i = 0; i <= segs; i++) {
      var t = i / segs, p = prof(t), z = -0.5 + t, ring = [];
      for (var j = 0; j <= sides; j++) {
        var a = j / sides * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
        var y = s >= 0 ? s * p.h : s * p.h * belly;          // flatter underside
        var rr = 1 + (ridge || 0) * Math.max(0, Math.cos((i % 2) * Math.PI)) * 0.06; // every other ring a touch proud (segments)
        ring.push(V(c * p.w * rr, p.h * belly + y * rr, z));
      }
      rings.push(ring);
    }
    function q(a, b, c) { pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
    for (var r = 0; r < segs; r++) for (var k = 0; k < sides; k++) {
      var A = rings[r][k], B = rings[r][k + 1], C = rings[r + 1][k + 1], D = rings[r + 1][k];
      q(A, B, C); q(A, C, D);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
  }
  function paint(g, hex) {
    var col = new THREE.Color(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g;
  }
  function merge(list) {
    var total = 0; list.forEach(function (g) { total += g.attributes.position.count; });
    var P = new Float32Array(total * 3), C = new Float32Array(total * 3), o = 0;
    list.forEach(function (g) { P.set(g.attributes.position.array, o * 3); C.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('color', new THREE.BufferAttribute(C, 3));
    out.computeVertexNormals(); out.computeBoundingBox(); out.computeBoundingSphere();
    return out;
  }

  // Six legs (or stubs): hips along the body side, a knee up and out, the foot on the floor. phase swings alternate tripods.
  function legs(S, prof, phase, hex, out) {
    var L = S.legs; if (!L || !L.pairs) return;
    for (var i = 0; i < L.pairs; i++) {
      var t = L.from + (L.to - L.from) * (L.pairs === 1 ? 0.5 : i / (L.pairs - 1));
      var p = prof(t), z = -0.5 + t;
      [-1, 1].forEach(function (side) {
        var swing = ((i + (side > 0 ? 1 : 0)) % 2 === phase ? 1 : -1) * L.swing;
        var hip = V(side * p.w * 0.85, p.h * S.belly * 0.9, z);
        var knee = V(side * (p.w + L.reach * 0.55), p.h * S.belly + L.lift, z + swing * 0.5 + L.rake * 0.5);
        var foot = V(side * (p.w + L.reach), 0, z + swing + L.rake);
        out.push(paint(rod(hip, knee, L.thick, L.thick * 0.8, 3), hex));
        out.push(paint(rod(knee, foot, L.thick * 0.8, L.thick * 0.25, 3), hex));
      });
    }
  }

  // ---- Shielded Mothmaggots (looks D to F, Laurent 2026-11-23, R1364: after the reference sheet he sent) ----
  // A flat domed head shield (one or several stacked plates), a thin segmented tail ending in a bristle tuft, optional
  // forward horns, rim hairs, legs out from under the shield, one dark eye on top. The two leg frames also swing the tail
  // a little to each side, so a gliding one wiggles. Shapes in CONFIG.larvae.model.shapes.maggot (shield, horns, tail ...).
  function bump(d, w) { return Math.exp(-(d / w) * (d / w)); }
  function wrapPi(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function outlineFn(sh) {
    return function (th) { // th: 0 = front (+z), +pi/2 = +x side
      var a = wrapPi(th), rear = wrapPi(a - Math.PI);
      if (sh.outline === 'crescent') return 1 - sh.notch * bump(a, 0.6) + 0.08 * bump(Math.abs(a) - 2.3, 0.5);
      if (sh.outline === 'wing') return (1 - 0.25 * bump(a, 0.9)) + (sh.points || 0) * bump(Math.abs(a) - 2.2, 0.28) - (sh.notch || 0) * bump(rear, 0.55);
      return 1 - (sh.notch || 0) * bump(rear, 0.35); // disc
    };
  }
  function shieldGeo(sh, zc, rx, rz, y0, col, spotList) {
    var R = 4, Sd = 22, o = outlineFn(sh), pts = [], pos = [], cols = [];
    var cS = new THREE.Color(col.shield), cM = new THREE.Color(col.shieldMid), cP = new THREE.Color(col.spot), tmp = new THREE.Color();
    for (var i = 0; i <= R; i++) {
      var rho = i / R, ring = [];
      for (var j = 0; j <= Sd; j++) {
        var th = j / Sd * Math.PI * 2, k = rho * o(th), x = Math.sin(th) * rx * k, z = zc + Math.cos(th) * rz * k;
        ring.push({ p: V(x, y0 + sh.dome * (1 - rho * rho), z), u: Math.sin(th) * k, v: Math.cos(th) * k, rho: rho });
      }
      pts.push(ring);
    }
    function colourOf(q) {
      tmp.copy(cS).lerp(cM, Math.max(0, 1 - q.rho * 1.3) * 0.8);
      (spotList || []).forEach(function (sp) { [-1, 1].forEach(function (sd) { var du = q.u - sd * sp[0], dv = q.v - sp[1], d = Math.sqrt(du * du + dv * dv); if (d < 0.22) tmp.lerp(cP, 0.85 * (1 - d / 0.22)); }); });
      if (q.rho > 0.9) tmp.multiplyScalar(0.85); // a darker rim line
      return tmp;
    }
    function tri(a, b, c) { [a, b, c].forEach(function (q) { pos.push(q.p.x, q.p.y, q.p.z); var cc = colourOf(q); cols.push(cc.r, cc.g, cc.b); }); }
    for (var r = 0; r < R; r++) for (var j2 = 0; j2 < Sd; j2++) {
      var A = pts[r][j2], B = pts[r + 1][j2], C = pts[r + 1][j2 + 1], D = pts[r][j2 + 1];
      tri(A, B, C); if (r > 0) tri(A, C, D);
    }
    // flat underside
    var mid = { p: V(0, y0, zc), u: 0, v: 0, rho: 1 };
    for (var j3 = 0; j3 < Sd; j3++) { var e0 = pts[R][j3], e1 = pts[R][j3 + 1]; tri(mid, { p: e1.p, u: 0, v: 0, rho: 1 }, { p: e0.p, u: 0, v: 0, rho: 1 }); }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    return { geo: g, rim: function (th) { var k = o(th); return V(Math.sin(th) * rx * k, y0 + 0.003, zc + Math.cos(th) * rz * k); } };
  }
  function bez(a, b, c, t) { var u = 1 - t; return V(u * u * a.x + 2 * u * t * b.x + t * t * c.x, u * u * a.y + 2 * u * t * b.y + t * t * c.y, u * u * a.z + 2 * u * t * b.z + t * t * c.z); }
  function buildShielded(S, col, phase) {
    var parts = [], sh = S.shield, zc = 0.5 - sh.at, y0 = 0.045, plates = sh.plates || 1, wig = phase ? 1 : -1, first = null;
    for (var pi = plates - 1; pi >= 0; pi--) { // back plates first (lower), the front plate on top
      var sg = shieldGeo(sh, zc - pi * (sh.plateStep || 0), sh.rx * (1 - pi * (sh.plateShrink || 0)), sh.rz, y0 - pi * 0.008, col, sh.spots);
      parts.push(sg.geo); if (pi === 0) first = sg;
    }
    var rearZ = zc - (plates - 1) * (sh.plateStep || 0) - sh.rz * 0.6;
    // Tail: a row of segments to z = -0.5, swung a little to one side per leg frame (the glide's wiggle)
    var T = S.tail, n = T.segs, segL = (rearZ + 0.5) / n, tip = null;
    for (var i = 0; i < n; i++) {
      var t = (i + 0.5) / n, w = T.w0 + (T.w1 - T.w0) * t, z = rearZ - segL * (i + 0.5), x = wig * 0.05 * t * t;
      var c = new THREE.Color(col.tail).lerp(new THREE.Color(col.tailTip), t * t);
      parts.push(paint(blob(V(x, y0 + 0.012, z), w, [1, 0.6, Math.max(0.5, segL * 0.62 / w)], 0), c.getHex()));
      if (T.spines) [-1, 1].forEach(function (s) { parts.push(paint(rod(V(x + s * w * 0.8, y0 + 0.015, z), V(x + s * (w + T.spines), y0 + 0.02, z - T.spines * 0.8), 0.008, 0.001, 3, true), col.tailTip)); });
      tip = V(x, y0 + 0.012, z - segL * 0.5);
    }
    // Bristle tuft at the tail's end
    var B = S.bristles;
    for (var b = 0; b < B.n; b++) {
      var a = (b / (B.n - 1) - 0.5) * B.spread + wig * 0.1, L = B.len * (0.8 + 0.2 * Math.cos(b * 1.7));
      parts.push(paint(rod(tip, V(tip.x + Math.sin(a) * L, tip.y + L * 0.12, tip.z - Math.cos(a) * L), 0.006, 0.0008, 3, true), col.tailTip));
    }
    // Rim hairs, pointing out from the front shield's edge (none across a crescent's front notch)
    var Rm = S.rim;
    if (Rm && Rm.n) for (var h = 0; h < Rm.n; h++) {
      var th = (h + 0.5) / Rm.n * Math.PI * 2;
      if (sh.outline === 'crescent' && Math.abs(wrapPi(th)) < 0.6) continue;
      var p0 = first.rim(th), dir = V(Math.sin(th) / sh.rx, 0, Math.cos(th) / sh.rz).normalize();
      parts.push(paint(rod(p0, V(p0.x + dir.x * Rm.len, p0.y + Rm.len * 0.15, p0.z + dir.z * Rm.len - Rm.len * 0.3), 0.004, 0.0006, 3, true), col.hair));
    }
    // Horns: from the front corners, out and forward, curling in at the tips
    if (S.horns) [-1, 1].forEach(function (s) {
      var Hn = S.horns, p0 = first.rim(s * 0.95), p1 = V(p0.x + s * Hn.spread, p0.y + 0.02, p0.z + Hn.len * 0.45), p2 = V(p0.x * (1 - Hn.curl * 0.5), p0.y + 0.03, p0.z + Hn.len); // tips bend back in: a crescent opening forward
      for (var k = 0; k < 5; k++) {
        var aP = bez(p0, p1, p2, k / 5), bP = bez(p0, p1, p2, (k + 1) / 5);
        parts.push(paint(rod(aP, bP, Hn.thick * (1 - k / 5) + 0.002, Hn.thick * (1 - (k + 1) / 5) + 0.001, 4), col.horn));
      }
    });
    // Eye: one dark bead on top, toward the front
    parts.push(paint(blob(V(0, y0 + sh.dome * 0.85, zc + sh.rz * (sh.outline === 'crescent' ? 0.05 : 0.35)), 0.022, [1, 0.6, 1], 0), col.eye));
    // Legs: out from under the shield, alternate tripods per frame
    var Lg = S.legs;
    for (var li = 0; li < Lg.pairs; li++) {
      var lt = Lg.pairs === 1 ? 0.5 : li / (Lg.pairs - 1), lz = zc + sh.rz * (0.35 - lt * 0.9);
      [-1, 1].forEach(function (s) {
        var sw = ((li + (s > 0 ? 1 : 0)) % 2 === phase ? 1 : -1) * Lg.swing;
        var hip = V(s * sh.rx * 0.25, y0 - 0.002, lz), knee = V(s * (sh.rx * 0.85 + Lg.reach * 0.35), y0 + 0.02, lz + sw * 0.5 - 0.01);
        var foot = V(s * (sh.rx * 0.9 + Lg.reach), 0, lz + sw - 0.04 - lt * 0.06);
        parts.push(paint(rod(hip, knee, Lg.thick, Lg.thick * 0.8, 3), col.leg));
        parts.push(paint(rod(knee, foot, Lg.thick * 0.8, Lg.thick * 0.25, 3), col.leg));
      });
    }
    return merge(parts);
  }

  function build(kind, look, phase) {
    var M = CONFIG.larvae.model, S = M.shapes[kind][look] || M.shapes[kind][Object.keys(M.shapes[kind])[0]];
    var col = M.colours[kind], parts = [];
    if (S.shield) return buildShielded(S, col, phase || 0);
    var prof = function (t) {
      // width: widest at S.widest, tapering to S.tail and S.nose; height follows width x S.dome
      var w = t < S.widest ? S.tail + (1 - S.tail) * Math.sin(t / S.widest * Math.PI / 2)
                           : S.nose + (1 - S.nose) * Math.cos((t - S.widest) / (1 - S.widest) * Math.PI / 2);
      w = Math.max(0.02, w) * S.width / 2;
      return { w: w, h: w * S.dome };
    };
    var body = loftBody(S.segs, 8, prof, S.belly, S.ridge);
    // two-tone: back colour above the side line, belly below
    var pa = body.attributes.position, n = pa.count, c = new Float32Array(n * 3), top = new THREE.Color(col.body), bot = new THREE.Color(col.belly);
    for (var i = 0; i < n; i++) { var y = pa.getY(i), z = pa.getZ(i), pr = prof(z + 0.5), k = y > pr.h * S.belly * 1.05 ? top : bot; c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
    body.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(body);
    // Head: a small blob at the nose
    var nose = prof(1 - 0.02), hz = 0.5 + S.head.r * 0.4;
    parts.push(paint(blob(V(0, nose.h * S.belly + S.head.r * 0.45, hz), S.head.r, [S.head.wide, 0.7, 1], 0), col.body));
    // Eyes
    [-1, 1].forEach(function (s) { parts.push(paint(blob(V(s * S.head.r * S.head.wide * 0.6, nose.h * S.belly + S.head.r * 0.75, hz + S.head.r * 0.45), S.head.r * 0.22, [1, 1, 1], 0), col.eye)); });
    // Mandibles (the Mothmaggot's are bigger): a hooked pair curving in
    if (S.jaw) [-1, 1].forEach(function (s) {
      var base = V(s * S.head.r * 0.45, nose.h * S.belly + S.head.r * 0.2, hz + S.head.r * 0.6);
      var mid = V(s * (S.head.r * 0.45 + S.jaw.spread), base.y - S.jaw.len * 0.1, base.z + S.jaw.len * 0.6);
      var tip = V(s * S.head.r * (0.45 - S.jaw.hook), base.y - S.jaw.len * 0.15, base.z + S.jaw.len);
      parts.push(paint(rod(base, mid, S.jaw.thick, S.jaw.thick * 0.7, 3), col.jaw));
      parts.push(paint(rod(mid, tip, S.jaw.thick * 0.7, 0.002, 3), col.jaw));
    });
    // Antennae
    if (S.antennae) [-1, 1].forEach(function (s) {
      var a = V(s * S.head.r * 0.5, nose.h * S.belly + S.head.r * 0.9, hz + S.head.r * 0.3);
      var mid = V(s * (S.head.r * 0.5 + S.antennae * 0.2), a.y + S.antennae * 0.12, a.z + S.antennae * 0.5); parts.push(paint(rod(a, mid, 0.007, 0.004, 3), col.leg)); parts.push(paint(rod(mid, V(s * (S.head.r * 0.5 + S.antennae * 0.5), a.y + S.antennae * 0.08, a.z + S.antennae), 0.004, 0.0015, 3), col.leg));
    });
    // Side spines (look options): short points off the rim of every other segment
    if (S.spines) for (var sI = 1; sI < S.segs; sI += 2) {
      var tt = sI / S.segs, pp = prof(tt);
      [-1, 1].forEach(function (s) { parts.push(paint(rod(V(s * pp.w * 0.95, pp.h * S.belly, -0.5 + tt), V(s * (pp.w + S.spines), pp.h * S.belly * 0.8, -0.5 + tt - S.spines * 0.4), 0.012, 0.001, 3), col.body)); });
    }
    // Tail filaments (silverfish): one straight back, two splayed out, thin and tapering
    if (S.cerci) {
      var tq = prof(0.02), base0 = V(0, tq.h * S.belly * 1.1, -0.5);
      [-1, 0, 1].forEach(function (s) {
        var ang = s * S.cerci.spread / 2, L = S.cerci.len * (s ? 0.9 : 1);
        parts.push(paint(rod(base0, V(Math.sin(ang) * L, base0.y + L * 0.06, -0.5 - Math.cos(ang) * L), 0.008, 0.0015, 3), col.leg));
      });
    }
    // Tail hooks (Mothmaggot look option)
    if (S.tailHooks) [-1, 1].forEach(function (s) {
      var tp = prof(0.02);
      parts.push(paint(rod(V(s * tp.w * 0.6, tp.h * S.belly, -0.5), V(s * (tp.w + S.tailHooks * 0.4), tp.h * S.belly * 0.6, -0.5 - S.tailHooks), 0.01, 0.002, 3), col.jaw));
    });
    legs(S, prof, phase || 0, col.leg, parts);
    return merge(parts);
  }

  var cache = {};
  function geometry(kind, look, legPhase) {
    var k = kind + '|' + look + '|' + (legPhase || 0);
    return cache[k] || (cache[k] = build(kind, look, legPhase || 0));
  }
  var mats = {};
  function material(kind) {
    kind = kind || 'larva';
    var F = (CONFIG.larvae.model.finish || {})[kind] || { roughness: CONFIG.larvae.model.roughness, metalness: 0 };
    return mats[kind] || (mats[kind] = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: F.roughness, metalness: F.metalness, name: 'larva-' + kind,
      side: kind === 'maggot' ? THREE.DoubleSide : THREE.FrontSide })); // the thin shields of looks D to F are seen from both sides
  }
  function make(kind, look, opts) {
    opts = opts || {};
    var g = geometry(kind, look, opts.legPhase), m = new THREE.Mesh(g, opts.material || material(kind));
    var L = opts.length || CONFIG.larvae[kind === 'maggot' ? 'maggots' : 'larvae'].length[1];
    m.scale.setScalar(L); m.castShadow = true;
    m.userData = { kind: kind, look: look, tris: g.attributes.position.count / 3, length: L };
    return m;
  }
  function clear() { Object.keys(cache).forEach(function (k) { cache[k].dispose(); }); cache = {}; }
  return { geometry: geometry, make: make, material: material, options: options, clear: clear };
})();
