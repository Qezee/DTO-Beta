// Astropod model options (Round 43, Phase 2a, Agent M). Code contract: astropod-rework-plan.md section 7.
// AstropodModel.make(id, { size, mats }) -> THREE.Group, built at x1.0 dimensions (about 2.8 m long, 1.4 m wide,
// head toward +z, back toward +y, feet on y = 0 at rest); the caller scales the group by size. `size` only changes
// the features (R176): fewer segments, edges and plate points when small; more segments, ridges and spikes when big.
// Three original takes drawn from Laurent's references (sketches/astropod-ref-A..F.jpg). Blind: no eyes [FIXED: R10].
//   A Shieldback (refs C, B, F): wide shingled shield with flared, back-hooked side plates; big hooked mandibles.
//   B Stalker    (refs D, E, B): narrow keeled body raised high on long jointed legs, front lifted; toothed maw.
//   C Roller     (refs F, A, B): pill-bug dome of many narrow bands down to a low skirt; spiky short legs.
// Every part is grouped per pivot and material key and merged, so each Astropod is about 60 draw calls.
// Rest pose: every pivot has zero rotation, so an animator can set rotations directly.
var AstropodModel = (function () {
  var DEFAULTS = {
    segBands: [[0.8, 5], [0.95, 6], [1.08, 7], [1.16, 8], [99, 9]], // size below the limit -> dorsal segments (R176)
    sideBands: [[0.8, 6], [0.95, 7], [1.08, 8], [99, 10]],           // size below the limit -> edges across a plate
    limbSides: [[0.8, 5], [99, 6]],                                  // edges round a leg
    ruggedFrom: 1.0, ruggedTo: 1.2,   // spikes, ridges and spurs grow from 0 to full over this size range
    softFrom: 0.8, softTo: 0.3,       // tiny softening (rounder, no points, stub tail) grows over this range
    legPairs: 7,                      // isopods have 7 walking pairs; kept at every size
    frontJoint: 0.55,                 // spine joint used to rear up, as a fraction of the segments from the tail
    plateOverlap: 0.32,               // fraction of a segment length each plate reaches back over the one behind
    // Placeholder colours when no skin is passed (brown standard, R174)
    placeholder: { carapace: 0x6e4b31, under: 0x8c6c50, flesh: 0xc79583, leg: 0x553724, mandible: 0x3b2416, antenna: 0x5c4130, spike: 0xd6c4a2 }
  };
  var KEYS = ['carapace', 'under', 'flesh', 'leg', 'mandible', 'antenna', 'spike'];
  var OPTIONS = [
    { id: 'A', name: 'Shieldback', refs: 'C, B, F' },
    { id: 'B', name: 'Stalker', refs: 'D, E, B' },
    { id: 'C', name: 'Roller', refs: 'F, A, B' },
    // Round 43 hybrids (R180): B's head on A's plate look, beetle proportions, B's long jointed legs
    { id: 'D', name: 'Beetle, 7 leg pairs', refs: 'C, D, E, B' },
    { id: 'E', name: 'Beetle, 5 leg pairs', refs: 'C, D, E, B' },
    { id: 'F', name: 'Beetle, 3 leg pairs', refs: 'C, D, E, B' }
  ];

  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  function cl(x, a, b) { return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, x)); }
  function band(bands, s) { for (var i = 0; i < bands.length; i++) if (s < bands[i][0]) return bands[i][1]; return bands[bands.length - 1][1]; }
  function features(size) {
    var s = size || 1, D = DEFAULTS;
    return {
      size: s, tiny: s < 0.8,
      segs: band(D.segBands, s), sides: band(D.sideBands, s), limb: band(D.limbSides, s),
      rug: cl((s - D.ruggedFrom) / (D.ruggedTo - D.ruggedFrom)),
      soft: cl((D.softFrom - s) / (D.softFrom - D.softTo))
    };
  }

  // ---- Geometry accumulator: flat-shaded triangles with UVs, outward-facing by an inside point ----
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
    g.computeVertexNormals(); // non-indexed: flat normals (faceted)
    return g;
  };
  function prim(g) { var n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('normal'); n.computeVertexNormals(); return n; }
  function merge(geos) {
    var out = new THREE.BufferGeometry();
    ['position', 'normal', 'uv'].forEach(function (nm) {
      var size = geos[0].attributes[nm].itemSize, total = 0, off = 0;
      geos.forEach(function (g) { total += g.attributes[nm].array.length; });
      var arr = new Float32Array(total);
      geos.forEach(function (g) { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; });
      out.setAttribute(nm, new THREE.BufferAttribute(arr, size));
    });
    return out;
  }

  // Shell from rings of points (each ring runs side to side, same count): outer surface, end caps, flat bottom.
  // UV: u across (side to side), v front to back along the rings (0 = first ring, the rear edge).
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

  // Tapered prism from a (radius r0) to b (radius r1; 0 = a pointed tip). UV: u around, v along (0 = base).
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
  // A chain of tapered pieces through points; radii per point (the last 0 = a point). Returns geometries.
  function chain(pts, radii, sides) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) out.push(limb(pts[i], pts[i + 1], radii[i], radii[i + 1], sides));
    return out;
  }
  function spike(base, dir, len, r, sides) { return limb(base, base.clone().addScaledVector(dir.clone().normalize(), len), r, 0, sides || 4); }
  function knob(c, r) { var g = prim(new THREE.OctahedronGeometry(r, 0)); g.translate(c.x, c.y, c.z); return g; }
  function blob(c, r, sc, detail) { var g = prim(new THREE.IcosahedronGeometry(r, detail)); g.scale(sc[0], sc[1], sc[2]); g.translate(c.x, c.y, c.z); return g; }
  function box(c, sx, sy, sz) { var g = prim(new THREE.BoxGeometry(sx, sy, sz)); g.translate(c.x, c.y, c.z); return g; }

  // ---- Option shapes ----
  // Body along z: zTail .. zNeck. body(t) gives the half width w, arch height h and centre-line height yc at t
  // (0 = tail end, 1 = neck). prof(a) gives the cross-section point at angle a (0 = right side .. PI = left).
  var SHAPE = {
    A: {
      zTail: -1.25, zNeck: 0.95, segExtra: 0,
      body: function (t) { return { w: 0.44 + 0.27 * Math.sin(Math.PI * cl(0.08 + 0.86 * t)), h: 0.36 + 0.12 * Math.sin(Math.PI * t), yc: 0.44 }; },
      prof: function (a, b, F) {
        var s = Math.sin(a), c = Math.cos(a), e = 1 - s;
        var flare = 1 + (0.3 - 0.2 * F.soft) * e * e;
        return [c * b.w * flare, s * b.h - (0.26 - 0.12 * F.soft) * Math.pow(e, 1.4) + F.rug * 0.07 * Math.max(0, 1 - Math.abs(c) * 3)];
      }
    },
    B: {
      zTail: -1.2, zNeck: 0.92, segExtra: 0,
      body: function (t) {
        var k = cl((t - 0.5) / 0.5); k = k * k * (3 - 2 * k);
        return { w: 0.33 + 0.17 * Math.sin(Math.PI * cl(0.1 + 0.8 * t)), h: 0.28 + 0.08 * Math.sin(Math.PI * t), yc: 0.62 + 0.2 * k };
      },
      prof: function (a, b, F) {
        var s = Math.sin(a), c = Math.cos(a), e = 1 - s;
        return [c * b.w * (1 + 0.14 * e), b.h * Math.pow(s, 0.7) - 0.15 * e * e + (0.05 + 0.08 * F.rug) * (1 - F.soft) * Math.max(0, 1 - Math.abs(c) * 3.5)];
      }
    },
    C: {
      zTail: -1.3, zNeck: 0.95, segExtra: 2,
      body: function (t) { return { w: 0.5 + 0.24 * Math.sin(Math.PI * cl(0.05 + 0.9 * t)), h: 0.48 + 0.1 * Math.sin(Math.PI * t), yc: 0.36 }; },
      prof: function (a, b, F) {
        var s = Math.sin(a), c = Math.cos(a), e = 1 - s;
        return [c * b.w * (1.04 + 0.05 * e), s * b.h - (0.3 - 0.08 * F.soft) * Math.pow(e, 1.2 - 0.4 * F.soft)];
      }
    }
  };


  // Beetle hybrids: a compact tall oval (abdomen widest behind the middle), a long pronotum shield as the last
  // segment (hooding the head), raised stance with the front lifted. Plates, spikes: A's look. Head and legs: B's.
  function beetle(zTail, zNeck, pairs, lz0, lz1, fanK) {
    return {
      zTail: zTail, zNeck: zNeck, segExtra: -1, minSegs: 5, look: 'A', head: 'B', legs: 'B', tail: 'beetle',
      pronotum: 1.7, headScale: 1.35, legPairs: pairs, lz: [lz0, lz1], fanK: fanK,
      body: function (t) {
        var k = cl((t - 0.4) / 0.6); k = k * k * (3 - 2 * k); // front lift: the body tilts up toward the head
        return { w: 0.48 + 0.28 * Math.sin(Math.PI * cl(0.1 + 0.75 * t)) - 0.06 * k, h: 0.44 + 0.16 * Math.sin(Math.PI * cl(0.15 + 0.8 * t)), yc: 0.44 + 0.42 * k };
      },
      prof: function (a, b, F) { return SHAPE.A.prof(a, b, F); }
    };
  }
  SHAPE.D = beetle(-1.1, 0.8, 7, -0.72, 0.62, 1.15);
  SHAPE.E = beetle(-0.98, 0.78, 5, -0.5, 0.58, 1.35);
  SHAPE.F = beetle(-0.86, 0.76, 3, -0.12, 0.56, 1.7);

  // ---- Placeholder materials ----
  var PH = null;
  function placeholders() {
    if (PH) return PH;
    PH = {};
    KEYS.forEach(function (k) { PH[k] = new THREE.MeshPhongMaterial({ color: DEFAULTS.placeholder[k], flatShading: true, shininess: k === 'flesh' ? 40 : 18, specular: 0x222222 }); });
    return PH;
  }

  // ---- Build ----
  function make(id, opts) {
    opts = opts || {};
    id = SHAPE[id] ? id : 'A';
    if (opts.mangler && MANGLER[opts.mangler]) return makeGhoul(MANGLER[opts.mangler], opts); // 2026-11-22 Manglers
    var S = SHAPE[id], F = features(opts.size), mats = opts.mats || placeholders();
    var look = S.look || id, hd = S.head || id, lg = S.legs || id, tailId = S.tail || id;
    var N = Math.max(S.minSegs || 1, F.segs + S.segExtra), n = F.sides;
    // Segment boundaries: equal lengths, except a longer pronotum (last segment) on the beetles
    var wts = []; for (var wi = 0; wi < N; wi++) wts.push(wi === N - 1 && S.pronotum ? S.pronotum : 1);
    var wsum = wts.reduce(function (a, b) { return a + b; }, 0), ZB = [S.zTail];
    wts.forEach(function (wv) { ZB.push(ZB[ZB.length - 1] + (S.zNeck - S.zTail) * wv / wsum); });
    var L = (S.zNeck - S.zTail) / wsum; // length of a normal segment
    var root = new THREE.Group(); root.name = 'astropod-' + id;
    root.userData._wp = V(0, 0, 0);
    var parts = []; // { pivot, key, name, geo } in world (= model, at rest) coordinates
    function add(pivot, key, geo, name) { if (Array.isArray(geo)) geo.forEach(function (g) { add(pivot, key, g, name); }); else parts.push({ pivot: pivot, key: key, name: name || key, geo: geo }); }
    function attach(parent, child, wp) { child.position.copy(wp).sub(parent.userData._wp); child.userData._wp = wp.clone(); parent.add(child); return child; }
    function tAt(z) { return (z - S.zTail) / (S.zNeck - S.zTail); }

    // Spine: a nested chain from the tail (0) to the last segment; joint k at the rear edge of segment k
    var spine = [], parent = root;
    for (var k = 0; k < N; k++) {
      var zr = ZB[k], b0 = S.body(tAt(zr));
      var g = new THREE.Group(); g.name = 'spine' + k;
      attach(parent, g, V(0, b0.yc, zr));
      spine.push(g); parent = g;
    }

    // Dorsal plates (carapace) and belly (under), one plate per segment
    function ringPts(zz, sc, dy, pull) {
      var b = S.body(cl(tAt(zz), 0, 1)), pts = [];
      for (var i = 0; i <= n; i++) {
        var a = i / n * Math.PI, xy = S.prof(a, b, F);
        var p = V(xy[0] * sc, b.yc + xy[1] * sc + dy, zz);
        if (pull) pull(p, i, b);
        pts.push(p);
      }
      return pts;
    }
    var plates = [], topPts = [];
    var iTop = Math.round(n / 2);
    for (var k2 = 0; k2 < N; k2++) {
      var z0 = ZB[k2], z1 = ZB[k2 + 1], zm = (z0 + z1) / 2, ov = L * DEFAULTS.plateOverlap;
      var first = k2 === 0, pron = S.pronotum && k2 === N - 1;
      var rearPull = function (p, i, b) {
        if (look === 'A' && (i === 0 || i === n)) { p.z -= (0.2 * (1 - F.soft) + 0.12 * F.rug) * (first ? 0.6 : 1); p.x *= 1.06 + 0.1 * F.rug; p.y -= 0.04 * (1 - F.soft); }
        if (look === 'A' && i === iTop && !first) { p.y += 0.05 * (1 - F.soft); p.z -= 0.1 * (1 - F.soft); }
        if (look === 'B' && i === iTop) { p.y += (0.05 + 0.1 * F.rug) * (1 - F.soft); p.z -= 0.09 * (1 - F.soft); }
        if (look === 'C' && (i === 0 || i === n)) { p.z -= 0.07 * F.rug; }
      };
      var rings = [
        ringPts(z0 - ov, first ? 0.9 : 1.08, first ? -0.03 : 0.035, rearPull),
        ringPts(zm, 1.0, 0),
        ringPts(z1, 0.9, -0.03)
      ];
      if (pron) {
        var hood = function (p, i) { var e = 1 - Math.sin(i / n * Math.PI); p.z += 0.16 * e * e; p.y -= 0.12 * e; };
        rings = [ringPts(z0 - ov, 1.12, 0.06, rearPull), ringPts(z0 + (z1 - z0) * 0.45, 1.1, 0.08), ringPts(z1 - 0.06, 0.94, -0.05), ringPts(z1 + 0.06, 0.72, -0.2, hood)];
      }
      if (first) { // tail plate tapers to a rounded end (soft) or a short point
        rings.unshift(ringPts(z0 - ov - L * (0.35 - 0.15 * F.soft), 0.55 - 0.1 * F.soft, -0.08));
      }
      var pg = shell(rings);
      add(spine[k2], 'carapace', pg, 'plate' + k2);
      plates.push(k2);
      var bm = S.body(tAt(zm));
      topPts.push({ k: k2, z: zm, b: bm, ring: rings[first ? 2 : 1] });
      // Belly under the plate
      if (look !== 'C' || F.tiny) add(spine[k2], 'under', box(V(0, bm.yc - (look === 'B' ? 0.16 : 0.17), zm), bm.w * 1.25, 0.18, (z1 - z0) * 1.02));
      else add(spine[k2], 'under', box(V(0, bm.yc - 0.12, zm), bm.w * 1.5, 0.16, L * 1.02));
    }

    // Spikes and ridges on the plates (bigger ones, R176)
    if (F.rug > 0.02) topPts.forEach(function (tp) {
      var r = tp.ring, top = r[iTop], sp = spine[tp.k];
      if (look === 'A') {
        [Math.round(n * 0.3), Math.round(n * 0.7)].forEach(function (i) { add(sp, 'spike', spike(r[i], V(0, 1, -0.6), 0.05 + 0.13 * F.rug, 0.04, 4)); });
        [0, n].forEach(function (i) { var p = r[i]; add(sp, 'spike', spike(p, V(p.x > 0 ? 1 : -1, -0.2, -0.9), 0.06 + 0.16 * F.rug, 0.035, 4)); });
      } else if (look === 'B') {
        add(sp, 'spike', spike(top, V(0, 1, -0.7), 0.07 + 0.22 * F.rug, 0.05, 4));
        if (F.rug > 0.4) [1, n - 1].forEach(function (i) { add(sp, 'spike', spike(r[i], V(r[i].x > 0 ? 0.6 : -0.6, 0.6, -0.5), 0.05 + 0.08 * F.rug, 0.03, 4)); });
      } else {
        [iTop - 2, iTop, iTop + 2].forEach(function (i) { if (r[i]) add(sp, 'spike', spike(r[i], V(r[i].x * 0.5, 1, -0.4), 0.04 + 0.07 * F.rug, 0.035, 4)); });
        [0, n].forEach(function (i) { var p = r[i]; add(sp, 'spike', spike(p, V(p.x > 0 ? 0.6 : -0.6, 0.15, -1), 0.05 + 0.08 * F.rug, 0.03, 4)); });
      }
    });

    // Tail prongs (uropods) on the tail segment; stubs when tiny (Laurent: not fond of A's long tail)
    var tb = S.body(0), tz = S.zTail, tl = 1 - 0.6 * F.soft;
    [-1, 1].forEach(function (s) {
      var pts, rad;
      if (tailId === 'beetle') { pts = [V(s * 0.2, tb.yc - 0.16, tz + 0.06), V(s * 0.28, tb.yc - 0.22, tz - 0.16 * tl), V(s * 0.3, tb.yc - 0.26, tz - 0.24 * tl)]; rad = [0.06, 0.04, 0]; }
      else if (tailId === 'A') { pts = [V(s * 0.22, tb.yc - 0.12, tz + 0.05), V(s * 0.36, tb.yc - 0.18, tz - 0.3 * tl), V(s * 0.42, tb.yc - 0.2, tz - 0.48 * tl)]; rad = [0.07, 0.045, 0]; }
      else if (tailId === 'B') { pts = [V(s * 0.14, tb.yc - 0.08, tz + 0.05), V(s * 0.22, tb.yc + 0.02, tz - 0.4 * tl), V(s * 0.26, tb.yc + 0.16, tz - (0.7 + 0.2 * F.rug) * tl)]; rad = [0.06, 0.035, 0]; }
      else { pts = [V(s * 0.3, 0.14, tz - 0.05), V(s * 0.42, 0.08, tz - 0.22 * tl)]; rad = [0.06, 0]; }
      add(spine[0], 'leg', chain(pts, rad, F.limb));
    });

    // Legs: 7 pairs, two-bone chains hip -> knee -> foot (extra visual segments are rigid parts of the knee bone)
    var legs = [], P = S.legPairs || DEFAULTS.legPairs;
    var lz0 = S.lz ? S.lz[0] : { A: -0.95, B: -0.9, C: -0.95 }[id], lz1 = S.lz ? S.lz[1] : { A: 0.72, B: 0.66, C: 0.74 }[id];
    for (var j = 0; j < P; j++) {
      var u = j / (P - 1), hz = lz0 + (lz1 - lz0) * u, fan = (u - 0.5) * (S.fanK || 1), lb = S.body(tAt(hz));
      var seg = 0; while (seg < N - 1 && hz >= ZB[seg + 1]) seg++;
      [-1, 1].forEach(function (s) {
        var H, K, Fp, mids, rad;
        if (lg === 'A') {
          H = V(s * lb.w * 0.6, lb.yc - 0.14, hz);
          K = V(s * (lb.w * 1.25 + 0.2), lb.yc + 0.34 - 0.1 * F.soft, hz + fan * 0.25);
          Fp = V(s * (lb.w * 1.25 + 0.62), 0, hz + fan * 0.7);
          mids = [K.clone().lerp(Fp, 0.62).add(V(s * 0.05, 0.02, 0))];
          rad = [0.075, 0.06, 0.04, 0];
        } else if (lg === 'B') {
          var front = j === P - 1 ? 1 : 0;
          H = V(s * lb.w * 0.55, lb.yc - 0.12, hz);
          K = V(s * (lb.w * 1.1 + 0.34), lb.yc + 0.48 + 0.1 * front - 0.12 * F.soft, hz + fan * 0.45 + 0.1 * front);
          Fp = V(s * (lb.w * 1.1 + 0.95 - 0.15 * front), 0, hz + fan * 1.15 + 0.45 * front);
          mids = [K.clone().lerp(Fp, 0.38).add(V(s * 0.08, 0.06, 0)), K.clone().lerp(Fp, 0.78).add(V(s * 0.04, 0, 0))];
          rad = [0.06, 0.05, 0.04, 0.028, 0];
        } else {
          H = V(s * lb.w * 0.5, lb.yc - 0.15, hz);
          K = V(s * lb.w * 0.98, lb.yc - 0.08, hz + fan * 0.2);
          Fp = V(s * (lb.w * 1.05 + 0.26), 0, hz + fan * 0.6);
          mids = [K.clone().lerp(Fp, 0.55).add(V(s * 0.04, 0.03, 0))];
          rad = [0.07, 0.06, 0.045, 0];
        }
        var hip = new THREE.Group(); hip.name = 'hip' + j + (s < 0 ? 'R' : 'L');
        attach(spine[seg], hip, H);
        var knee = new THREE.Group(); knee.name = 'knee' + j + (s < 0 ? 'R' : 'L');
        attach(hip, knee, K);
        var foot = new THREE.Object3D(); foot.name = 'foot' + j + (s < 0 ? 'R' : 'L');
        attach(knee, foot, Fp);
        add(hip, 'leg', limb(H, K, rad[0], rad[1], F.limb));
        if (!F.tiny) add(knee, 'leg', knob(K, rad[1] * 1.35));
        var lower = [K].concat(mids).concat([Fp]);
        add(knee, 'leg', chain(lower, rad.slice(1), F.limb));
        // Spurs: C's spiky legs at every size above tiny (ref F); knee spurs on big ones
        if (lg === 'C' && !F.tiny) mids.concat([K.clone().lerp(mids[0], 0.5)]).forEach(function (m) { add(knee, 'spike', spike(m, V(s * 0.3, 1, 0.2), 0.05 + 0.05 * F.rug, 0.018, 3)); });
        if (F.rug > 0.02) {
          add(knee, 'spike', spike(K, V(s * 0.5, 1, -0.2), 0.05 + 0.1 * F.rug, 0.025, 4));
          if (lg === 'B') add(knee, 'spike', spike(mids[0], V(s * 0.6, 0.8, 0.1), 0.04 + 0.08 * F.rug, 0.02, 3));
        }
        legs.push({ hip: hip, knee: knee, foot: foot, side: s, index: j, segment: seg, upper: H.distanceTo(K), lower: K.distanceTo(Fp) });
      });
    }

    // Head: a Group at the neck joint, child of the last spine segment
    var nb = S.body(1), zN = S.zNeck, yc = nb.yc;
    var head = new THREE.Group(); head.name = 'head';
    attach(spine[N - 1], head, V(0, yc, zN));
    function headShell(defs) { // defs: [z, w, h, dy] per ring, profile of the option scaled to that ring
      var rings = defs.map(function (d) {
        var pts = [];
        for (var i = 0; i <= n; i++) { var a = i / n * Math.PI, xy = S.prof(a, { w: d[1], h: d[2], yc: 0 }, F); pts.push(V(xy[0], Math.max(0.05, yc + d[3] + xy[1]), d[0])); }
        return pts;
      });
      return shell(rings);
    }
    var face, mandHinge, mandPts, mandRad, antBase, antSegs, teeth = [];
    if (hd === 'A') {
      add(head, 'carapace', headShell([[zN - 0.08, 0.5, 0.3, 0], [zN + 0.18, 0.47, 0.27, -0.02], [zN + 0.38, 0.34, 0.15, -0.1]]), 'shield');
      face = blob(V(0, yc - 0.2, zN + 0.3), 0.25, [1.2, 0.62, 0.6], F.tiny ? 0 : 1);
      for (var q = 0; q < 4; q++) { var tx = (q - 1.5) * 0.06; teeth.push(spike(V(tx, yc - 0.27, zN + 0.42), V(0, -1, 0.5), 0.06, 0.025, 3)); }
      mandHinge = function (s) { return V(s * 0.17, yc - 0.2, zN + 0.38); };
      mandPts = function (s, h) { return [h, h.clone().add(V(s * 0.1, 0.0, 0.22)), h.clone().add(V(s * 0.11, -0.08, 0.42)), h.clone().add(V(s * 0.03, -0.17, 0.54)), h.clone().add(V(-s * 0.07, -0.21, 0.52))]; };
      mandRad = [0.075, 0.066, 0.05, 0.034, 0];
      antBase = function (s) { return V(s * 0.21, yc + 0.06, zN + 0.3); };
      antSegs = function (s) { return [V(s * 0.16, 0.12, 0.3), V(s * 0.2, 0.02, 0.38), V(s * 0.1, -0.18, 0.34)]; };
    } else if (hd === 'B') {
      add(head, 'carapace', headShell([[zN - 0.08, 0.34, 0.24, 0], [zN + 0.2, 0.31, 0.2, -0.05], [zN + 0.4, 0.24, 0.12, -0.13]]), 'shield');
      var mc = V(0, yc - 0.24, zN + 0.46), rx = 0.16, ry = 0.11, nt = F.tiny ? 6 : 10;
      face = blob(V(0, yc - 0.24, zN + 0.32), 0.2, [1.05, 0.8, 0.55], F.tiny ? 0 : 1);
      for (var q2 = 0; q2 < nt; q2++) {
        var ang = q2 / nt * Math.PI * 2, p = V(mc.x + Math.cos(ang) * rx, mc.y + Math.sin(ang) * ry, mc.z);
        teeth.push(spike(p, V(-Math.cos(ang), -Math.sin(ang), 0.9), 0.07 + 0.03 * F.rug, 0.025, 3));
      }
      add(head, 'flesh', limbRing(mc, rx * 1.15, ry * 1.2, 0.07, F.tiny ? 6 : 10));
      mandHinge = function (s) { return V(s * 0.2, yc - 0.24, zN + 0.4); };
      mandPts = function (s, h) { return [h, h.clone().add(V(s * 0.07, -0.1, 0.18)), h.clone().add(V(s * 0.02, -0.3, 0.3)), h.clone().add(V(-s * 0.12, -0.38, 0.26))]; };
      mandRad = [0.065, 0.05, 0.032, 0];
      antBase = function (s) { return V(s * 0.15, yc + 0.0, zN + 0.36); };
      antSegs = function (s) { return [V(s * 0.12, 0.2, 0.32), V(s * 0.26, 0.12, 0.5), V(s * 0.22, -0.1, 0.55)]; };
    } else {
      add(head, 'carapace', headShell([[zN - 0.08, 0.56, 0.36, 0], [zN + 0.14, 0.52, 0.28, -0.06], [zN + 0.3, 0.4, 0.12, -0.2]]), 'shield');
      face = blob(V(0, yc - 0.2, zN + 0.2), 0.24, [1.25, 0.55, 0.6], F.tiny ? 0 : 1);
      for (var q3 = 0; q3 < 2; q3++) { var s3 = q3 ? 1 : -1; teeth.push(spike(V(s3 * 0.2, yc - 0.24, zN + 0.3), V(s3 * 0.3, -0.5, 1), 0.12, 0.025, 3)); }
      mandHinge = function (s) { return V(s * 0.1, yc - 0.27, zN + 0.32); };
      mandPts = function (s, h) { return [h, h.clone().add(V(s * 0.06, -0.03, 0.14)), h.clone().add(V(s * 0.0, -0.05, 0.26))]; };
      mandRad = [0.05, 0.038, 0];
      antBase = function (s) { return V(s * 0.3, yc - 0.12, zN + 0.24); };
      antSegs = function (s) { return [V(s * 0.24, 0.12, 0.3), V(s * 0.3, 0.06, 0.42), V(s * 0.16, -0.12, 0.4)]; };
    }
    add(head, 'flesh', face, 'face');
    add(head, 'spike', teeth);
    // Mandibles: Groups at the jaw hinge; open at rest; rotation about y by closeSign * closeAngle shuts them
    var mandibles = [-1, 1].map(function (s) {
      var h = mandHinge(s), mg = new THREE.Group(); mg.name = 'mandible' + (s < 0 ? 'R' : 'L');
      attach(head, mg, h);
      var pts = mandPts(s, h);
      add(mg, 'mandible', chain(pts, mandRad, F.limb));
      var tip = pts[pts.length - 1].clone().sub(h), sign = -s, ang = 0;
      for (var it = 0; it < 120; it++) { var a2 = it / 100; var x = tip.x * Math.cos(sign * a2) + tip.z * Math.sin(sign * a2); if (s * (h.x + x) <= 0.015) break; ang = a2; }
      mg.userData = { side: s, closeAxis: 'y', closeSign: sign, closeAngle: ang, _wp: mg.userData._wp };
      return mg;
    });
    // Antennae: 3 jointed segments each
    var antennae = [-1, 1].map(function (s) {
      var bp = antBase(s), d = antSegs(s);
      var base = new THREE.Group(); base.name = 'antennaBase' + (s < 0 ? 'R' : 'L'); attach(head, base, bp);
      var p1 = bp.clone().add(d[0]), p2 = p1.clone().add(d[1]), p3 = p2.clone().add(d[2]);
      var seg2 = new THREE.Group(); attach(base, seg2, p1);
      var seg3 = new THREE.Group(); attach(seg2, seg3, p2);
      var as = Math.max(4, F.limb - 1), al = 1 - 0.25 * F.soft;
      if (al < 1) { p2 = p1.clone().add(d[1].clone().multiplyScalar(al)); p3 = p2.clone().add(d[2].clone().multiplyScalar(al)); seg3.position.copy(p2).sub(p1); seg3.userData._wp = p2; }
      add(base, 'antenna', limb(bp, p1, 0.028, 0.02, as));
      add(seg2, 'antenna', limb(p1, p2, 0.02, 0.013, as));
      add(seg3, 'antenna', limb(p2, p3, 0.013, 0, as));
      return { base: base, seg2: seg2, seg3: seg3, side: s };
    });

    // Bigger head on the beetles: scale the head's parts and its child pivots about the neck (no pivot scale)
    var hsc = S.headScale || 1;
    if (hsc !== 1) {
      var neck = head.userData._wp, inHead = new Set();
      head.traverse(function (o) { inHead.add(o); });
      head.traverse(function (o) { if (o !== head) { o.position.multiplyScalar(hsc); } });
      head.traverse(function (o) { if (o !== head) { var pw = o.parent.userData._wp; o.userData._wp = pw.clone().add(o.position); } });
      parts.forEach(function (pt) {
        if (!inHead.has(pt.pivot)) return;
        pt.geo.translate(-neck.x, -neck.y, -neck.z); pt.geo.scale(hsc, hsc, hsc); pt.geo.translate(neck.x, neck.y, neck.z);
      });
    }
    // Merge per (pivot, mesh name, material key) and move into each pivot's own space
    root.updateMatrixWorld(true);
    var buckets = new Map(), faceMesh = null, plateMeshes = [];
    parts.forEach(function (pt) {
      var key = pt.pivot.uuid + '|' + pt.name + '|' + pt.key;
      if (!buckets.has(key)) buckets.set(key, { pivot: pt.pivot, name: pt.name, key: pt.key, geos: [] });
      buckets.get(key).geos.push(pt.geo);
    });
    var tris = 0;
    buckets.forEach(function (bk) {
      var geo = bk.geos.length > 1 ? merge(bk.geos) : bk.geos[0], wp = bk.pivot.userData._wp, at = V(0, 0, 0);
      // The face mesh sits at its own centre, so face.getWorldPosition() is the headshot point
      if (bk.name === 'face') { geo.computeBoundingBox(); geo.boundingBox.getCenter(at); at.sub(wp); }
      geo.translate(-wp.x - at.x, -wp.y - at.y, -wp.z - at.z);
      geo.computeBoundingSphere();
      var mesh = new THREE.Mesh(geo, mats[bk.key] || placeholders()[bk.key]);
      mesh.position.copy(at);
      mesh.name = bk.name; mesh.userData.part = bk.key;
      bk.pivot.add(mesh);
      tris += geo.attributes.position.count / 3;
      if (bk.name === 'face') faceMesh = mesh;
      if (/^plate/.test(bk.name)) plateMeshes.push(mesh);
    });
    root.traverse(function (o) { if (o.userData && o.userData._wp) delete o.userData._wp; });

    var fj = Math.min(N - 1, Math.max(1, Math.round(N * DEFAULTS.frontJoint)));
    root.userData = {
      option: id, size: F.size, features: F,
      spine: spine, rear: spine[0], front: spine[fj], frontIndex: fj, head: head, face: faceMesh,
      mandibles: mandibles, antennae: antennae, legs: legs, plates: plateMeshes, rearAmt: 0, tris: tris
    };
    legAxes(root);
    return root;
  }
  // ---- Manglers (2026-11-22, brief v2.96, mangler-build-plan.md M1; R1267; Laurent 2026-11-22: "make all Manglers use
  // the ghoul shape, and make the growth progression mostly size-based with some slight variation as the Mangler grows") ----
  // make(base, { size, mangler: 'A' | 'B' | 'C' }) builds a Mangler at every size in this one form; the looks differ only in
  // the eyes (A two, B six, C four). Growth k (manglerGrow, CONFIG.astropods.mangler.look.growFrom..growTo) moves the
  // proportions a little with size; vary() adds a slight difference of its own to each Mangler, seeded by its rolled
  // size, a little more on bigger ones. Smaller ones are drawn with fewer edges (like the Astropods, R176).
  var MANGLER = { A: { name: 'Two eyes', eyes: 'pair' }, B: { name: 'Six eyes', eyes: 'cluster' }, C: { name: 'Four eyes', eyes: 'row' } };
  var MANGLER_OPTIONS = ['A', 'B', 'C'].map(function (k) { return { id: k, name: MANGLER[k].name }; });
  function manglerGrow(size) {
    var L = ML(), k = cl(((size || 1) - (L.growFrom != null ? L.growFrom : 0.3)) / ((L.growTo || 1.2) - (L.growFrom != null ? L.growFrom : 0.3)));
    return k * k * (3 - 2 * k);
  }
  // the ghoul form (R1267), after reference A
  // "an aberrant mix of human and insect DNA": a pale, glossy, plated dome over red flesh (red in every seam and along the
  // bones), the head hung low under the shoulders, a skull-plated toothed maw with drool, 4 limbs with elbows and knees
  // high like a crawling ghoul, and hands with fingers on all four. Smooth shaded (not faceted) for the fleshy look.
  // Same contract as make() (spine, head, face, mandibles, legs with axes; no antennae). k = how far past the switch it
  // has grown (CONFIG.astropods.mangler.look.ghoul.from .. growTo): a more arched back, longer arms and fingers.
  function ghoulCfg() {
    return (typeof CONFIG !== 'undefined' && CONFIG.astropods && CONFIG.astropods.mangler && CONFIG.astropods.mangler.look.ghoul) ||
      { skin: 0xd5dccd, bone: 0xcdd4c4, flesh: 0x7a1912, under: 0x8f3027, spec: 0x9aa896, shine: 70 };
  }
  var GTEX = null;
  function ghoulTexture() { // pale skin: faint grey-green mottling, thin red-brown stains and veins (drawn once)
    if (GTEX || typeof document === 'undefined') return GTEX;
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'), r = 12345;
    function rn() { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; }
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 260; i++) { x.fillStyle = 'rgba(110,125,105,' + (0.03 + 0.05 * rn()) + ')'; x.beginPath(); x.arc(rn() * 256, rn() * 256, 4 + 26 * rn(), 0, 7); x.fill(); }
    for (var j = 0; j < 30; j++) {
      x.strokeStyle = 'rgba(' + (120 + 40 * rn() | 0) + ',30,22,' + (0.15 + 0.25 * rn()) + ')'; x.lineWidth = 0.6 + 1.6 * rn();
      var px = rn() * 256, py = rn() * 256; x.beginPath(); x.moveTo(px, py);
      for (var q = 0; q < 5; q++) { px += (rn() - 0.5) * 30; py += 6 + 18 * rn(); x.lineTo(px, py); }
      x.stroke();
    }
    GTEX = new THREE.CanvasTexture(c); GTEX.wrapS = GTEX.wrapT = THREE.RepeatWrapping;
    return GTEX;
  }
  var GMATS = null;
  function ghoulMats() {
    if (GMATS) return GMATS;
    var G = ghoulCfg(), L = (typeof CONFIG !== 'undefined' && CONFIG.astropods.mangler.look) || {}, map = ghoulTexture();
    function m(col, shine, useMap, name) { return new THREE.MeshPhongMaterial({ color: col, specular: G.spec, shininess: shine, map: useMap ? map : null, name: 'mangler-ghoul-' + name }); }
    GMATS = {
      carapace: m(G.skin, G.shine, true, 'skin'), leg: m(G.bone, G.shine, true, 'bone'), mandible: m(G.bone, G.shine, true, 'jaw'),
      spike: m(G.bone, G.shine * 1.3, false, 'tips'), antenna: m(G.bone, G.shine, false, 'antenna'),
      flesh: m(G.flesh, 55, false, 'flesh'), under: m(G.under, 45, false, 'under'),
      eye: new THREE.MeshPhongMaterial({ color: L.eye || 0x0c120c, specular: L.eyeSpec || 0x9fd68a, shininess: L.eyeShine || 90, name: 'mangler-eye' })
    };
    return GMATS;
  }
  // Smooth pieces: an ellipsoid (rot: euler x, y, z), a tube from a to b (open; joints get spheres), a chain of tubes
  var GLOD = 1; // detail while a Mangler is built: fewer edges on small ones
  function sblob(c, r, sc, rot, seg) {
    var g = new THREE.SphereGeometry(1, Math.max(5, Math.round((seg ? seg[0] : 12) * GLOD)), Math.max(3, Math.round((seg ? seg[1] : 8) * GLOD))).toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromEuler(new THREE.Euler(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0)), V(r * sc[0], r * sc[1], r * sc[2])));
    return g;
  }
  function tube(a, b, r0, r1, sides) {
    var d = new THREE.Vector3().subVectors(b, a), len = d.length();
    var g = new THREE.CylinderGeometry(r1, r0, len, Math.max(4, Math.round((sides || 8) * GLOD)), 1, true).toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
    return g;
  }
  function schain(pts, radii, sides, joints) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) {
      out.push(tube(pts[i], pts[i + 1], radii[i], radii[i + 1], sides));
      if (joints !== false && i > 0 && radii[i] > 0) out.push(sblob(pts[i], radii[i] * 1.08, [1, 1, 1], null, [8, 6]));
    }
    return out;
  }

  function makeGhoul(M, opts) {
    var G = ghoulCfg(), size = opts.size || 1, F = features(size), LK = ML();
    var k = manglerGrow(size), mats = ghoulMats();
    GLOD = size < 0.6 ? 0.6 : size < 0.9 ? 0.8 : 1;
    // slight variation of its own: -1..1 per trait, seeded by the rolled size; up to vary (more on bigger ones)
    var vseed = Math.floor(size * 9973) >>> 0, VA = (LK.vary != null ? LK.vary : 0.07) * (0.5 + 0.5 * k);
    function vary(i) { var x = Math.sin(vseed * 12.9898 + i * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }
    function vf(i) { return 1 + VA * vary(i); }
    var N = 4, zT = -0.8, zN = 0.55, ZB = [];
    for (var b = 0; b <= N; b++) ZB.push(zT + (zN - zT) * b / N);
    var L = (zN - zT) / N;
    function tAt(z) { return cl((z - zT) / (zN - zT)); }
    function sm(x) { x = cl(x); return x * x * (3 - 2 * x); }
    // the spine line: a hunched back, highest behind the shoulders, dropping to a low neck
    var humpV = vf(1), neckV = vf(2), widthV = vf(3), armV = vf(4), legV = vf(5), fingerV = vf(6), mawV = vf(7);
    function yc(t) { return 0.8 + 0.1 * k + (0.22 + 0.1 * k) * humpV * Math.sin(Math.PI * (0.15 + 0.75 * t)) - (0.32 + 0.12 * k) * neckV * sm((t - 0.6) / 0.4); }
    function slope(t) { return Math.atan2(yc(Math.min(1, t + 0.05)) - yc(Math.max(0, t - 0.05)), (zN - zT) * 0.1); }
    var root = new THREE.Group(); root.name = 'mangler-ghoul';
    root.userData._wp = V(0, 0, 0);
    var parts = [];
    function add(pivot, key, geo, name) { if (Array.isArray(geo)) geo.forEach(function (g) { add(pivot, key, g, name); }); else parts.push({ pivot: pivot, key: key, name: name || key, geo: geo }); }
    function attach(parent, child, wp) { child.position.copy(wp).sub(parent.userData._wp); child.userData._wp = wp.clone(); parent.add(child); return child; }

    var spine = [], parent = root;
    for (var s0 = 0; s0 < N; s0++) {
      var gj = new THREE.Group(); gj.name = 'spine' + s0;
      attach(parent, gj, V(0, yc(tAt(ZB[s0])), ZB[s0]));
      spine.push(gj); parent = gj;
    }

    // Body: plated dome segments (pale), red flesh in the creases and underneath, bone ribs over the red flanks
    var plateNames = [];
    for (var sg = 0; sg < N; sg++) {
      var z0 = ZB[sg], z1 = ZB[sg + 1], zm = (z0 + z1) / 2, tm = tAt(zm), y = yc(tm), pitch = -slope(tm);
      var taper = [0.86, 1.0, 1.02, 0.9][sg] * vf(10 + sg), w = (0.6 + 0.08 * k) * taper * widthV, h = (0.4 + 0.06 * k) * taper;
      var sp = spine[sg];
      add(sp, 'carapace', sblob(V(0, y + 0.14, zm), 1, [w, h, L * 0.72], [pitch, 0, 0], [14, 9]), 'plate' + sg); plateNames.push('plate' + sg);
      [-1, 1].forEach(function (sd) { // lumpy side plates on top (ref A's overlapping plates)
        add(sp, 'carapace', sblob(V(sd * w * 0.46, y + 0.24, zm + 0.04), 1, [w * 0.36, h * 0.4, L * 0.48], [pitch, sd * 0.2, sd * -0.25], [8, 6]), 'plate' + sg);
      });
      add(sp, 'flesh', sblob(V(0, y + 0.1, z0 + 0.01), 1, [w * 0.93, h * 0.9, 0.14], [pitch, 0, 0], [10, 4]), 'seam');
      add(sp, 'under', sblob(V(0, y - 0.16, zm), 1, [w * 0.78, 0.3, L * 0.72], [pitch, 0, 0], [8, 5]), 'belly');
      [-1, 1].forEach(function (sd) { // two bone ribs a side over the red flank
        [-0.22, 0.22].forEach(function (dz) {
          var zz = zm + dz * L;
          add(sp, 'leg', schain([V(sd * w * 0.78, y + 0.02, zz), V(sd * w * 0.86, y - 0.16, zz + 0.02), V(sd * w * 0.62, y - 0.36, zz + 0.03)], [0.035, 0.03, 0.012], 5, false), 'ribs');
        });
      });
    }
    // rear cap and a short tail stub
    var yr = yc(0);
    add(spine[0], 'carapace', sblob(V(0, yr + 0.08, zT - 0.12), 1, [0.44, 0.32, 0.3], [0.3, 0, 0], [10, 6]), 'plate0');
    add(spine[0], 'under', sblob(V(0, yr - 0.12, zT - 0.06), 1, [0.34, 0.22, 0.26], null, [10, 7]), 'belly');
    // shoulders and haunches where the limbs come out
    var yS = yc(tAt(0.38)), yH = yc(tAt(-0.5));
    [-1, 1].forEach(function (sd) {
      add(spine[3], 'carapace', sblob(V(sd * 0.44, yS + 0.06, 0.36), 1, [0.28, 0.27, 0.3], [0, 0, sd * -0.4], [10, 6]), 'shoulder');
      add(spine[3], 'flesh', sblob(V(sd * 0.5, yS - 0.08, 0.34), 1, [0.2, 0.18, 0.22], null, [8, 6]), 'sinew');
      add(spine[0], 'carapace', sblob(V(sd * 0.42, yH + 0.04, -0.52), 1, [0.26, 0.26, 0.28], [0, 0, sd * -0.4], [10, 6]), 'haunch');
    });

    // Limbs: 2 pairs (j 0 the legs behind, j 1 the arms in front). Elbows and knees high and out, a wrist or ankle low,
    // and a hand on the floor. The hand is rigid with the forearm (on the knee pivot); its palm is the foot.
    var legs = [];
    for (var j = 0; j < 2; j++) {
      var front = j === 1, hz = front ? 0.38 : -0.5, seg = front ? 3 : 0, yy = front ? yS : yH;
      [-1, 1].forEach(function (s) {
        var H, K, W, Fp;
        if (front) {
          H = V(s * 0.46, yy - 0.06, hz);
          K = V(s * (1.0 + 0.15 * k) * armV, yy + 0.26 + 0.1 * k, 0.12);
          W = V(s * (0.84 + 0.1 * k), 0.2, (0.92 + 0.18 * k) * armV);
          Fp = V(s * (0.82 + 0.1 * k), 0, (1.04 + 0.2 * k) * armV);
        } else {
          H = V(s * 0.42, yy - 0.04, hz);
          K = V(s * (0.98 + 0.1 * k) * legV, yy + 0.32 + 0.1 * k, -0.74);
          W = V(s * (1.0 + 0.1 * k), 0.22, (-1.08 - 0.1 * k) * legV);
          Fp = V(s * (0.96 + 0.1 * k), 0, (-1.2 - 0.1 * k) * legV);
        }
        var hip = new THREE.Group(); hip.name = 'hip' + j + (s < 0 ? 'R' : 'L'); attach(spine[seg], hip, H);
        var knee = new THREE.Group(); knee.name = 'knee' + j + (s < 0 ? 'R' : 'L'); attach(hip, knee, K);
        var foot = new THREE.Object3D(); foot.name = 'foot' + j + (s < 0 ? 'R' : 'L'); attach(knee, foot, Fp);
        var mid = K.clone().lerp(W, 0.5).add(V(s * 0.05, 0.04, 0));
        var rU = 0.1 + 0.02 * k, rL = 0.08 + 0.015 * k;
        add(hip, 'leg', tube(H, K, rU, rU * 0.85, 8), 'limb');
        add(hip, 'flesh', tube(H.clone().add(V(0, -0.05, 0)), K.clone().add(V(-s * 0.03, -0.06, 0)), rU * 0.75, rU * 0.55, 8), 'muscle');
        add(knee, 'leg', sblob(K, rU * 1.15, [1, 1, 1], null, [8, 6]), 'elbow');
        add(knee, 'flesh', sblob(K.clone().add(V(0, -0.05, 0)), rU * 1.05, [1, 0.8, 1.2], null, [6, 4]), 'sinew');
        add(knee, 'leg', schain([K, mid, W], [rL, rL * 0.9, rL * 0.75], 8), 'limb');
        add(knee, 'flesh', tube(K.clone().add(V(-s * 0.04, -0.04, 0)), W.clone().add(V(-s * 0.03, 0.02, 0)), rL * 0.7, rL * 0.45, 8), 'muscle');
        add(knee, 'leg', sblob(W, rL * 0.95, [1, 1, 1], null, [6, 5]), 'wrist');
        // the hand: a palm on the floor and long jointed fingers curling down into claws
        var dir = new THREE.Vector3(Fp.x - H.x, 0, Fp.z - H.z).normalize();
        if (front) dir.lerp(V(0, 0, 1), 0.55).normalize(); else dir.lerp(V(0, 0, -1), 0.35).normalize();
        var side = new THREE.Vector3().crossVectors(V(0, 1, 0), dir).normalize(), up = V(0, 1, 0);
        var palm = Fp.clone().add(V(0, 0.05, 0));
        add(knee, 'leg', tube(W, palm, rL * 0.75, 0.06, 8), 'limb');
        add(knee, 'leg', sblob(palm.clone().addScaledVector(dir, 0.03), 1, [0.09, 0.045, 0.1], [0, Math.atan2(dir.x, dir.z), 0], [8, 5]), 'hand');
        var nf = 4, fl = (1 + 0.35 * k) * fingerV;
        for (var f = 0; f < nf + 1; f++) {
          var thumb = f === nf, ang = thumb ? -s * 1.1 : (f - (nf - 1) / 2) * 0.32, len = thumb ? 0.6 : (f === 1 || f === 2 ? 1 : 0.85);
          var fd = dir.clone().applyAxisAngle(up, ang);
          var base = palm.clone().addScaledVector(fd, 0.07).addScaledVector(side, thumb ? 0 : (f - (nf - 1) / 2) * 0.03);
          var k1 = base.clone().addScaledVector(fd, 0.13 * len * fl).addScaledVector(up, 0.05);
          var k2 = k1.clone().addScaledVector(fd, 0.11 * len * fl).addScaledVector(up, -0.01);
          var tip = k2.clone().addScaledVector(fd, 0.07 * len * fl).addScaledVector(up, -0.075);
          if (tip.y < 0.005) tip.y = 0.005;
          add(knee, 'leg', schain([base, k1, k2], [0.026, 0.022, 0.018], 5, false), 'fingers');
          add(knee, 'spike', tube(k2, tip, 0.018, 0, 5), 'claws');
        }
        legs.push({ hip: hip, knee: knee, foot: foot, side: s, index: j, segment: seg, upper: H.distanceTo(K), lower: K.distanceTo(Fp) });
      });
    }

    // Head: hung low at the neck; a skull plate and brow plates over a wide round maw ringed with teeth, drool,
    // two jaw bones (the mandibles) framing it with combs of small teeth, a red throat under it
    var y0 = yc(1), hz0 = zN;
    var head = new THREE.Group(); head.name = 'head'; attach(spine[N - 1], head, V(0, y0, hz0));
    add(head, 'carapace', sblob(V(0, y0 + 0.17, hz0 + 0.26), 1, [0.4, 0.22, 0.42], [0.4, 0, 0], [12, 8]), 'skull');
    [-1, 1].forEach(function (sd) { // brow plates hooding the upper corners of the maw
      add(head, 'carapace', sblob(V(sd * 0.21, y0 + 0.05, hz0 + 0.48), 1, [0.17, 0.12, 0.2], [0.55, sd * 0.35, sd * 0.3], [8, 6]), 'skull');
    });
    add(head, 'flesh', sblob(V(0, y0 - 0.22, hz0 + 0.14), 1, [0.24, 0.2, 0.22], null, [10, 7]), 'throat');
    var mc = V(0, y0 - 0.18, hz0 + 0.52), rx = (0.25 + 0.03 * k) * mawV, ry = (0.29 + 0.04 * k) * mawV;
    add(head, 'flesh', sblob(V(0, y0 - 0.18, hz0 + 0.42), 1, [0.29, 0.32, 0.16], null, [10, 7]), 'face');
    add(head, 'flesh', limbRing(mc, rx * 1.1, ry * 1.08, 0.08, 16), 'lips');
    var teeth = [], nt = Math.round((20 + 6 * k) * GLOD + 6 * (1 - GLOD)) + Math.round(2 * vary(8));
    for (var q = 0; q < nt; q++) {
      var an = q / nt * Math.PI * 2, p0 = V(mc.x + Math.cos(an) * rx, mc.y + Math.sin(an) * ry, mc.z);
      teeth.push(tube(p0, p0.clone().add(V(-Math.cos(an) * 0.14, -Math.sin(an) * 0.14, 0.04).multiplyScalar(1 + 0.3 * k)), 0.015, 0, 4));
    }
    add(head, 'spike', teeth, 'teeth');
    [-0.09, 0.02, 0.1].forEach(function (x, i) { // drool strands from the upper teeth
      var top = V(x, mc.y + ry * 0.5, mc.z + 0.02);
      add(head, 'spike', tube(top, top.clone().add(V(0, -(0.36 + 0.1 * i), 0.02)), 0.006, 0.003, 4), 'drool');
    });
    var eyes = [];
    if (M.eyes === 'pair') [-1, 1].forEach(function (sd) { eyes.push(sblob(V(sd * 0.11, y0 + 0.07, hz0 + 0.64), 0.042, [1, 0.75, 0.8], null, [8, 6])); });
    else if (M.eyes === 'cluster') [[-0.14, 0.06, 0.6], [-0.08, 0.12, 0.6], [-0.035, 0.06, 0.65], [0.035, 0.06, 0.65], [0.08, 0.12, 0.6], [0.14, 0.06, 0.6]].forEach(function (e, i) { eyes.push(sblob(V(e[0], y0 + e[1], hz0 + e[2]), i === 2 || i === 3 ? 0.026 : 0.022, [1, 1, 0.85], null, [6, 5])); });
    else [-0.18, -0.06, 0.06, 0.18].forEach(function (x) { eyes.push(sblob(V(x, y0 + 0.08 - 0.06 * Math.abs(x), hz0 + 0.64 - 0.12 * Math.abs(x)), 0.032, [1, 0.8, 0.85], null, [6, 5])); });
    add(head, 'eye', eyes, 'eyes');
    var mandibles = [-1, 1].map(function (sd) {
      var h = V(sd * 0.3, y0 - 0.02, hz0 + 0.32), mg2 = new THREE.Group(); mg2.name = 'mandible' + (sd < 0 ? 'R' : 'L');
      attach(head, mg2, h);
      var pts = [h, h.clone().add(V(sd * 0.09, -0.2, 0.14)), h.clone().add(V(sd * 0.02, -0.46, 0.26)), h.clone().add(V(-sd * 0.16, -0.56, 0.26))];
      add(mg2, 'mandible', schain(pts, [0.09, 0.075, 0.05, 0], 8, false), 'jaw');
      for (var c = 1; c <= 5; c++) { // a comb of small teeth along the inside of the jaw
        var pc = pts[1].clone().lerp(pts[2], c / 6);
        add(mg2, 'spike', tube(pc, pc.clone().add(V(-sd * 0.07, 0.01, 0.03)), 0.012, 0, 4), 'jawTeeth');
      }
      var tip = pts[pts.length - 1].clone().sub(h), sign = -sd, ang = 0;
      for (var it = 0; it < 80; it++) { var a2 = it / 100; var xx = tip.x * Math.cos(sign * a2) + tip.z * Math.sin(sign * a2); if (sd * (h.x + xx) <= 0.05) break; ang = a2; }
      mg2.userData = { side: sd, closeAxis: 'y', closeSign: sign, closeAngle: ang, _wp: mg2.userData._wp };
      return mg2;
    });

    // Merge per (pivot, mesh name, material key) into each pivot's own space (as make())
    root.updateMatrixWorld(true);
    var buckets = new Map(), faceMesh = null, plateMeshes = [], tris = 0;
    parts.forEach(function (pt) {
      var key = pt.pivot.uuid + '|' + pt.name + '|' + pt.key;
      if (!buckets.has(key)) buckets.set(key, { pivot: pt.pivot, name: pt.name, key: pt.key, geos: [] });
      buckets.get(key).geos.push(pt.geo);
    });
    buckets.forEach(function (bk) {
      var geo = bk.geos.length > 1 ? merge(bk.geos) : bk.geos[0], wp = bk.pivot.userData._wp, at = V(0, 0, 0);
      if (bk.name === 'face') { geo.computeBoundingBox(); geo.boundingBox.getCenter(at); at.sub(wp); }
      geo.translate(-wp.x - at.x, -wp.y - at.y, -wp.z - at.z);
      geo.computeBoundingSphere();
      var mesh = new THREE.Mesh(geo, mats[bk.key]);
      mesh.position.copy(at); mesh.name = bk.name; mesh.userData.part = bk.key;
      if (/^(hip|knee)/.test(bk.pivot.name)) mesh.userData.limb = true; // the floor guard treats it as leg
      bk.pivot.add(mesh);
      tris += geo.attributes.position.count / 3;
      if (bk.name === 'face') faceMesh = mesh;
      if (/^plate/.test(bk.name)) plateMeshes.push(mesh);
    });
    root.traverse(function (o) { if (o.userData && o.userData._wp) delete o.userData._wp; });
    root.userData = {
      option: 'mangler-ghoul', size: size, features: F,
      spine: spine, rear: spine[0], front: spine[2], frontIndex: 2, head: head, face: faceMesh,
      mandibles: mandibles, antennae: [], legs: legs, plates: plateMeshes, rearAmt: 0, tris: tris,
      mangler: { look: opts.mangler, grow: k, vary: [humpV, neckV, widthV, armV, legV, fingerV, mawV].map(function (x) { return +x.toFixed(3); }) }
    };
    GLOD = 1;
    legAxes(root);
    return root;
  }
  function ML() { return (typeof CONFIG !== 'undefined' && CONFIG.astropods && CONFIG.astropods.mangler) ? CONFIG.astropods.mangler.look : {}; }
  // The ghoul's own materials (any mats passed to make() are not used for a Mangler); kept for callers that ask for them
  function manglerMats() { return ghoulMats(); }

  // Joint axes and signs on every leg entry, measured on the rest pose so all options agree:
  //   knee:     rotation[kneeAxis] = kneeSign * a  (a > 0) bends the foot down and inward (toward the body)
  //   hip lift: rotation[hipLiftAxis] = hipLiftSign * a lifts the knee and foot up
  //   hip swing: rotation[hipSwingAxis] = hipSwingSign * a swings the foot forward (+z)
  // Hips and knees have zero rotation at rest, so these local axes are the model's x, y, z.
  function legAxes(root) {
    var u = root.userData, w = new THREE.Vector3();
    function footAfter(leg, grp, axis, ang) {
      grp.rotation[axis] = ang; root.updateMatrixWorld(true);
      leg.foot.getWorldPosition(w); var r = w.clone(); grp.rotation[axis] = 0; return r;
    }
    root.updateMatrixWorld(true);
    u.legs.forEach(function (l) {
      var f0 = l.foot.getWorldPosition(new THREE.Vector3());
      var k = footAfter(l, l.knee, 'z', 0.15);       // + about z: is the foot now lower and closer to the midline?
      var down = (f0.y - k.y) + (Math.abs(f0.x) - Math.abs(k.x));
      l.kneeAxis = 'z'; l.kneeSign = down > 0 ? 1 : -1;
      var h = footAfter(l, l.hip, 'z', 0.15);
      l.hipLiftAxis = 'z'; l.hipLiftSign = h.y > f0.y ? 1 : -1;
      var sw = footAfter(l, l.hip, 'y', 0.15);
      l.hipSwingAxis = 'y'; l.hipSwingSign = sw.z > f0.z ? 1 : -1;
    });
    root.updateMatrixWorld(true);
  }
  // A thick ring (lips round the maw) in the xy plane at c
  function limbRing(c, rx, ry, r, segs) {
    var geos = [];
    for (var i = 0; i < segs; i++) {
      var a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2;
      geos.push(limb(V(c.x + Math.cos(a0) * rx, c.y + Math.sin(a0) * ry, c.z - 0.02), V(c.x + Math.cos(a1) * rx, c.y + Math.sin(a1) * ry, c.z - 0.02), r * 0.6, r * 0.6, 4));
    }
    return merge(geos);
  }

  function applyMats(root, mats) { root.traverse(function (o) { if (o.isMesh && o.userData.part && mats[o.userData.part]) o.material = mats[o.userData.part]; }); }
  function tris(root) { var t = 0; root.traverse(function (o) { if (o.isMesh) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return t; }

  return { make: make, options: OPTIONS, keys: KEYS, features: features, applyMats: applyMats, tris: tris, DEFAULTS: DEFAULTS,
           manglerOptions: MANGLER_OPTIONS, manglerGrow: manglerGrow, manglerMats: manglerMats };
})();
