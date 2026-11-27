// Moth model (M1, third design 2026-11-17). Design: brief section 4 "Moths" (v1.37); references look/moth-refs/.
// Laurent picked the Grave moth (ref E) and asked for "a bit of a lighter charcoal gray", "an inverted teardrop shaped
// body type", "a chitinous exterior and exoskeleton as opposed to a wasp or ant-like body type", and "wider, like big moth
// wings that flap at a less frequent rate". Kept from the Grave moth: spiked crown, pale glowing eyes, big hooked
// Astropod-style mandibles, long spiked legs with hooked feet, mandibles and legs reaching when swarming, rest on walls.
// Shape numbers per design loop in CONFIG.moths.model.shapes (L1, L2); colours in CONFIG.moths.model.colours.
//
// MothModel.make(look, { wingspan, mats }) -> THREE.Group      look = a key of CONFIG.moths.model.shapes
//   Built at BUILT_SPAN wingspan, scaled to opts.wingspan (or CONFIG.moths.model.wingspan).
//   Rest pose: level, head toward +z, back toward +y, wings spread flat, legs half spread; origin at the thorax.
//   Body: one teardrop, round at the head end, tapering to a point at the tail, made of overlapping chitin plates
//   (each plate's back rim stands proud of the next plate, like shingles), a keel down the back, darker belly plates.
//   Rigid skinning: one SkinnedMesh per material (8 draw calls), every part bound to one bone; bones at rest unrotated.
//   Bones (root.userData): body, head, mandibles[] { bone, side } (rotation.y = side * a opens), abdomen, abdomen2
//   (tail curl), wings { FL, HL, FR, HR } (flap rotation.z, +s lifts; sweep back rotation.y = s * a),
//   legs[] { hip, knee, foot, side, pair, rest: { f, t, s } } (MothAnim aims each segment by direction).
var MothModel = (function () {
  var BUILT_SPAN = 0.29;
  var KEYS = ['carapace', 'under', 'leg', 'mandible', 'eye', 'wing', 'vein', 'spike'];
  var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
  function options() {
    var sh = CONFIG.moths.model.shapes;
    return Object.keys(sh).map(function (k) { return { id: k, name: sh[k].name }; });
  }

  function prim(g) { var n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('normal'); if (n.attributes.uv) n.deleteAttribute('uv'); n.computeVertexNormals(); return n; }
  var lite = false;   // Moth M3: the game's trimmed build (opts.lite): one detail level less on blobs, rods with fewer sides and no end caps
  function blob(c, r, sc, detail) { var g = prim(new THREE.IcosahedronGeometry(r, lite ? Math.max(0, (detail || 0) - 1) : detail || 0)); g.scale(sc[0], sc[1], sc[2]); g.translate(c.x, c.y, c.z); return g; }
  function rod(a, b, r0, r1, sides) {
    var d = new THREE.Vector3().subVectors(b, a), len = d.length();
    var g = prim(new THREE.CylinderGeometry(Math.max(r1, 0.00001), r0, len, lite ? Math.max(3, (sides || 4) - 1) : sides || 4, 1, lite));
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    g.translate(a.x, a.y, a.z);
    return g;
  }
  function chain(pts, radii, sides) { var out = []; for (var i = 0; i < pts.length - 1; i++) out.push(rod(pts[i], pts[i + 1], radii[i], radii[i + 1], sides)); return out; }
  function spike(base, dir, len, r) { return rod(base, base.clone().addScaledVector(dir.clone().normalize(), len), r, 0, 3); }
  function tri(a, b, c) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z], 3));
    g.computeVertexNormals(); return g;
  }
  function strip(a, b, w0, w1) {
    var d = new THREE.Vector3().subVectors(b, a).normalize(), side = new THREE.Vector3().crossVectors(d, V(0, 1, 0)).normalize();
    var a1 = a.clone().addScaledVector(side, w0 / 2), a2 = a.clone().addScaledVector(side, -w0 / 2);
    var b1 = b.clone().addScaledVector(side, w1 / 2), b2 = b.clone().addScaledVector(side, -w1 / 2);
    return [tri(a1, b1, b2), tri(a1, b2, a2)];
  }
  // A strip of quads between rings (each ring an array of points); facing outward from 'axisAt(z)'
  function loft(rings, closed) {
    var pos = [], R = rings.length, n = rings[0].length;
    function q(a, b, c) { pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
    for (var r = 0; r < R - 1; r++) for (var i = 0; i < (closed ? n : n - 1); i++) {
      var j = (i + 1) % n, a = rings[r][i], b = rings[r][j], c = rings[r + 1][j], d = rings[r + 1][i];
      q(a, c, b); q(a, d, c);
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  }

  function mats() {
    var col = CONFIG.moths.model.colours, out = {};
    KEYS.forEach(function (k) {
      // R547: "opaque, cutting the light and not being shiny, as if they were slightly fuzzy": fully rough (no highlights),
      // fully opaque, and a soft sheen that lightens the edges like fine hairs (MeshPhysicalMaterial sheen)
      var F = CONFIG.moths.model.fuzz;
      var m = new THREE.MeshPhysicalMaterial({ flatShading: true, roughness: 1, metalness: 0,
        sheen: F.sheen, sheenRoughness: F.sheenRoughness, sheenColor: new THREE.Color(F.sheenColour) });
      if (k === 'wing') { m.color.setHex(0xffffff); m.vertexColors = true; }
      else m.color.setHex(col[k]);
      if (k === 'wing' || k === 'vein' || k === 'carapace' || k === 'under') m.side = THREE.DoubleSide; // open plate rims
      if (k === 'eye') m.sheen = F.sheen * 0.5;   // the eyes a touch less fuzzy than the shell, still matte (no glow, R552)
      m.name = 'moth-' + k;
      out[k] = m;
    });
    return out;
  }

  // Broad moth wings (u outward from the hinge, v forward), metres at the built span; 'chord' widens them per shape
  var FORE = [[0, 0.012], [0.03, 0.024], [0.06, 0.036], [0.09, 0.044], [0.115, 0.046], [0.13, 0.038], [0.128, 0.02],
    [0.11, 0.0], [0.08, -0.016], [0.05, -0.026], [0.02, -0.024], [0, -0.01]];
  var HIND = [[0, 0.004], [0.03, 0.002], [0.06, -0.006], [0.085, -0.022], [0.092, -0.042], [0.08, -0.062], [0.055, -0.072],
    [0.03, -0.066], [0.012, -0.045], [0, -0.02]];
  var FORE_VEINS = [2, 3, 4, 5, 6, 7, 8, 9], HIND_VEINS = [2, 3, 4, 5, 6, 7];
  // Loop 3: rounded moth wings as drawn (round tips, the hind wings lower with a notch between)
  var FORE_R = [[0, 0.01], [0.03, 0.03], [0.065, 0.05], [0.1, 0.06], [0.122, 0.055], [0.132, 0.038], [0.126, 0.018],
    [0.1, 0.002], [0.065, -0.008], [0.035, -0.012], [0.012, -0.01], [0, -0.004]];
  var HIND_R = [[0, 0.002], [0.03, -0.004], [0.06, -0.014], [0.082, -0.028], [0.09, -0.046], [0.078, -0.06], [0.054, -0.064],
    [0.03, -0.056], [0.012, -0.038], [0, -0.016]];

  function wing(outline, veins, s, col, chord, scallop) {
    outline = outline.map(function (p) { return [p[0], p[1] * chord]; });
    var c0 = [0.004, (outline[0][1] + outline[outline.length - 1][1]) / 2], maxR = 0;
    outline.forEach(function (p) { maxR = Math.max(maxR, Math.hypot(p[0] - c0[0], p[1] - c0[1])); });
    var pos = [], cols = [], dark = new THREE.Color(col.wing), lit = new THREE.Color(col.wingLight), edgeC = new THREE.Color(col.vein);
    function colAt(p, rim) { var r = Math.hypot(p[0] - c0[0], p[1] - c0[1]) / maxR, c = dark.clone().lerp(lit, Math.sin(Math.min(1, r) * Math.PI) * 0.85); if (rim) c.lerp(edgeC, 0.5); return c; }
    var n = outline.length, mid = outline.map(function (p) { return [c0[0] + (p[0] - c0[0]) * 0.7, c0[1] + (p[1] - c0[1]) * 0.7]; });
    function P(p) { return V(s * p[0], 0, p[1]); }
    function push(p, rim) { var q = P(p), c = colAt(p, rim); pos.push(q.x, q.y, q.z); cols.push(c.r, c.g, c.b); }
    for (var i = 0; i < n; i++) {
      var j = (i + 1) % n;
      push(c0); push(mid[i]); push(mid[j]);
      push(mid[i]); push(outline[i], true); push(outline[j], true);
      push(mid[i]); push(outline[j], true); push(mid[j]);
      // scalloped trailing edge: a small notch between outline points on the back half (ragged old moth wings)
      if (scallop && i > n / 2 - 1 && i < n - 1) {
        var m2 = [(outline[i][0] + outline[j][0]) / 2, (outline[i][1] + outline[j][1]) / 2], cen = [c0[0], c0[1]];
        var inw = [m2[0] + (cen[0] - m2[0]) * scallop, m2[1] + (cen[1] - m2[1]) * scallop];
        // darken the notch by laying a vein-coloured triangle over it
        var a3 = P(outline[i]), b3 = P(outline[j]), c3 = P(inw); a3.y = b3.y = c3.y = 0.0003;
        pos.push(a3.x, a3.y, a3.z, c3.x, c3.y, c3.z, b3.x, b3.y, b3.z); var e = edgeC; cols.push(e.r, e.g, e.b, e.r, e.g, e.b, e.r, e.g, e.b);
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    var vs = [];
    [0.0004, -0.0004].forEach(function (dy) {
      var o = V(0, dy, 0), base = P(c0).add(o);
      veins.forEach(function (ix) { vs = vs.concat(strip(base, P(outline[ix]).add(o), 0.0016, 0.0006)); });
      for (var k = 0; k < 5; k++) vs = vs.concat(strip(P(outline[k]).add(o), P(outline[k + 1]).add(o), 0.0024, 0.0018)); // leading edge
      vs = vs.concat(strip(P(mid[2]).add(o), P(mid[n - 3]).add(o), 0.0011, 0.0011));                                      // cross vein
    });
    return { skin: g, veins: vs };
  }

  function make(look, opts) {
    opts = opts || {};
    lite = !!opts.lite;
    var C = CONFIG.moths.model, shapes = C.shapes;
    look = shapes[look] ? look : C.look;
    var S = shapes[look], col = C.colours, K = (opts.wingspan || C.wingspan) / BUILT_SPAN;
    var M = opts.mats || mats();
    var root = new THREE.Group(); root.name = 'moth-' + look;
    var rig = new THREE.Group(); rig.name = 'rig'; root.add(rig);
    var bones = [], parts = [];
    function bone(name, parent, wp) { var b = new THREE.Bone(); b.name = name; b.userData._wp = wp.clone(); b.userData._i = bones.length; bones.push(b); (parent || rig).add(b); return b; }
    function add(b, key, geos) { (Array.isArray(geos) ? geos : [geos]).forEach(function (g) { parts.push({ bone: b, key: key, g: g }); }); }

    var bodyB, abB, ab2B, head, mandibles, wingAt = null, legAt = null;
    if (S.plan === 'drawn2') {
      // ---- Loop 4: Laurent's drawing as he meant it (R554): the top segment is the HEAD, split by two concave lines into
      // a middle strip and two big eyes that follow the head's shape, like a mantis; the second segment is a wider band,
      // the THORAX; below it the ridged abdomen rings to a blunt end. No spikes (R555). ----
      var Th = S.thorax, Hc2 = V(0, S.headDrop, S.headZ), Hr2 = S.head;
      bodyB = bone('body', null, V(0, 0, 0));
      // thorax band: a wide rounded band with a raised rim at its back edge
      add(bodyB, 'carapace', blob(V(0, 0, 0), 1, [Th[0], Th[1], Th[2]], 2));
      var trim = [];
      for (var ta = 0; ta <= 16; ta++) { var aa = ta / 16 * Math.PI * 2; trim.push(V(Math.cos(aa) * Th[0] * 0.98, Math.sin(aa) * Th[1] * 0.98, -Th[2] * 0.42)); }
      add(bodyB, 'carapace', chain(trim, trim.map(function () { return S.rim; }), 4));
      add(bodyB, 'under', blob(V(0, 0, -Th[2] * 0.75), 1, [Th[0] * 0.85, Th[1] * 0.85, Th[2] * 0.4], 0)); // the groove to the first ring
      // abdomen rings, starting behind the thorax
      var nR = S.rings.length, zR0 = -Th[2] * 0.95 - S.ringStep * 0.5;
      abB = bone('abdomen', bodyB, V(0, 0, zR0 - S.ringStep * 0.5)); ab2B = bone('abdomen2', abB, V(0, -0.002, zR0 - S.ringStep * 2.5));
      S.rings.forEach(function (w, i) {
        var z = zR0 - i * S.ringStep, b = i < 1 ? bodyB : (i < 3 ? abB : ab2B), last = i === nR - 1;
        var c = V(0, -0.0012 * i, z - (last ? S.ringStep * 0.3 : 0));
        add(b, 'carapace', blob(c, 1, [w, w * S.ringDepth, last ? S.ringStep * 1.2 : S.ringStep * 0.75], 1));
        add(b, 'under', blob(c.clone().add(V(0, 0, -S.ringStep * 0.45)), 1, [w * 0.9, w * S.ringDepth * 0.9, S.ringStep * 0.6], 0));
      });
      // ---- Head: one dome; the part above the dipping lower edge is split by the two seams into a middle strip and the eyes ----
      head = bone('head', bodyB, V(0, 0.002, Th[2] * 0.7));
      var dome2 = prim(new THREE.IcosahedronGeometry(1, opts.headDetail != null ? opts.headDetail : 3)), P2 = dome2.attributes.position.array, strip2 = [], eyes2 = [], face2 = [];
      function upper(x, y, z) { var front = Math.max(0, z); return y > -0.1 - S.helmetDip * front * Math.pow(1 - Math.min(1, Math.abs(x) * 1.15), 1.5) - (z < 0 ? 0.3 : 0); }
      function seamAt(y, z) { return S.seamX - S.seamBow * Math.max(0, 1 - Math.abs(y)) * 0.5; }   // concave: the lines bow in toward the middle
      for (var ti2 = 0; ti2 < P2.length; ti2 += 9) {
        var cx2 = (P2[ti2] + P2[ti2 + 3] + P2[ti2 + 6]) / 3, cy2 = (P2[ti2 + 1] + P2[ti2 + 4] + P2[ti2 + 7]) / 3, cz2 = (P2[ti2 + 2] + P2[ti2 + 5] + P2[ti2 + 8]) / 3;
        var dst = !upper(cx2, cy2, cz2) ? face2 : (Math.abs(cx2) > seamAt(cy2, cz2) ? eyes2 : strip2);
        for (var q2 = 0; q2 < 9; q2++) dst.push(P2[ti2 + q2]);
      }
      [[strip2, 'carapace', 1.0], [eyes2, 'eye', S.eyeBulge], [face2, 'under', 0.97]].forEach(function (e) {
        if (!e[0].length) return;
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(e[0], 3));
        g.scale(Hr2[0] * e[2], Hr2[1] * e[2], Hr2[2] * e[2]); g.translate(Hc2.x, Hc2.y, Hc2.z); g.computeVertexNormals();
        add(head, e[1], g);
      });
      // the two seams (dark grooves) and a rim along the dipping lower edge
      function onDome(nx, ny, nz, k) { return V(Hc2.x + nx * Hr2[0] * k, Hc2.y + ny * Hr2[1] * k, Hc2.z + nz * Hr2[2] * k); }
      [-1, 1].forEach(function (sd) {
        var pts = [];
        for (var k = 0; k <= 12; k++) {
          var ph = -1.2 + 2.6 * k / 12, cy = Math.cos(ph), cz = Math.sin(ph);
          var nx = sd * seamAt(cy, cz), rr = Math.sqrt(Math.max(0, 1 - nx * nx)), ny = cy * rr, nz = cz * rr;
          if (!upper(nx, ny, nz)) { if (pts.length) break; else continue; }
          pts.push(onDome(nx, ny, nz, S.eyeBulge + 0.01));
        }
        if (pts.length > 1) add(head, 'mandible', chain(pts, pts.map(function () { return 0.0014; }), 3));
      });
      var rim2 = [];
      for (var rx2 = -0.94; rx2 <= 0.941; rx2 += 0.094) {
        var lo2 = -1, hi2 = 1;
        for (var it2 = 0; it2 < 18; it2++) { var my2 = (lo2 + hi2) / 2, mz2 = Math.sqrt(Math.max(0, 1 - rx2 * rx2 - my2 * my2)); if (upper(rx2, my2, mz2)) hi2 = my2; else lo2 = my2; }
        rim2.push(onDome(rx2, hi2, Math.sqrt(Math.max(0, 1 - rx2 * rx2 - hi2 * hi2)), S.eyeBulge + 0.01));
      }
      add(head, 'carapace', chain(rim2, rim2.map(function () { return S.rim * 0.8; }), 4));
      // mandibles at the dark spots: at the head's lower corners where it meets the thorax, reaching forward and in
      mandibles = [-1, 1].map(function (sd) {
        var n = V(sd * S.mandAt[0], S.mandAt[1], S.mandAt[2]).normalize(), h = onDome(n.x, n.y, n.z, 1);
        var mb = bone('mandible' + (sd < 0 ? 'R' : 'L'), head, h), m = S.mand;
        add(mb, 'mandible', blob(h, S.socket, [1, 1, 0.8], 1));
        var pts = [h, h.clone().add(V(sd * 0.006 * m, -0.002 * m, 0.010 * m)), h.clone().add(V(sd * 0.005 * m, -0.006 * m, 0.020 * m)), h.clone().add(V(0, -0.009 * m, 0.026 * m)), h.clone().add(V(-sd * 0.007 * m, -0.010 * m, 0.025 * m))];
        add(mb, 'mandible', chain(pts, [0.0048, 0.0042, 0.0032, 0.002, 0], 5));
        add(mb, 'spike', spike(pts[1].clone().lerp(pts[2], 0.5), V(-sd, -0.3, 0.2), 0.005, 0.0014));   // inner teeth (jaw teeth, not body spikes)
        add(mb, 'spike', spike(pts[2].clone().lerp(pts[3], 0.4), V(-sd, -0.2, -0.2), 0.004, 0.0012));
        return { bone: mb, side: sd };
      });
      wingAt = function (sd) { return { F: V(sd * Th[0] * 0.6, Th[1] * 0.75, Th[2] * 0.25), H: V(sd * Th[0] * 0.55, Th[1] * 0.6, -Th[2] * 0.35) }; };
      legAt = function (sd, k) { return V(sd * Th[0] * 0.4, -Th[1] * 0.8, Th[2] * (0.5 - 0.55 * k)); };
    } else if (S.plan === 'drawn') {
      // ---- Loop 3: Laurent's drawing (look/moth-refs/G-laurent-sketch.webp). A big domed head, wider than the abdomen,
      // sits straight on a short abdomen of stacked rounded rings narrowing to a blunt end; no thorax waist, no sting ----
      var Hc = V(0, S.headDrop, S.headZ), Hr = S.head;                   // head centre, radii [x, y, z]
      bodyB = bone('body', null, V(0, 0, 0));
      var nB = S.rings.length, zs = 0;
      abB = bone('abdomen', bodyB, V(0, -0.002, -S.ringStep * 1.5)); ab2B = bone('abdomen2', abB, V(0, -0.004, -S.ringStep * 3.5));
      S.rings.forEach(function (w, i) {
        var z = S.ringTop - i * S.ringStep, b = i < 2 ? bodyB : (i < 4 ? abB : ab2B), last = i === nB - 1;
        var c = V(0, -0.0015 * i * i * 0.3, z - (last ? S.ringStep * 0.35 : 0));
        // a ring of chitin: a squashed rounded band; the last one longer and round (the blunt end)
        add(b, 'carapace', blob(c, 1, [w, w * S.ringDepth, last ? S.ringStep * 1.25 : S.ringStep * 0.78], 1));
        add(b, 'under', blob(c.clone().add(V(0, 0, -S.ringStep * 0.45)), 1, [w * 0.9, w * S.ringDepth * 0.9, S.ringStep * 0.6], 0)); // darker groove under each ring's rim
      });
      // ---- Head ----
      head = bone('head', bodyB, V(0, 0.002, S.ringTop + S.ringStep * 0.4));
      add(head, 'under', blob(Hc, 1, [Hr[0] * 0.97, Hr[1] * 0.97, Hr[2] * 0.97], 2));   // the face (under the helmet)
      // the snout: the face narrows to a rounded muzzle under the helmet's point (as drawn)
      add(head, 'under', blob(Hc.clone().add(V(0, -Hr[1] * 0.42, Hr[2] * 0.5)), 1, [Hr[0] * 0.62, Hr[1] * 0.5, Hr[2] * 0.55], 1));
      // the helmet: the dome over the top and sides, its lower edge dipping to a point over the middle of the face
      var dome = prim(new THREE.IcosahedronGeometry(1, 2)), P = dome.attributes.position.array, keep = [];
      function onHelmet(x, y, z) { var front = Math.max(0, z); return y > -0.12 - S.helmetDip * front * Math.pow(1 - Math.min(1, Math.abs(x) * 1.15), 1.5) - (z < 0 ? 0.25 : 0); }
      for (var ti = 0; ti < P.length; ti += 9) {
        var cx = (P[ti] + P[ti + 3] + P[ti + 6]) / 3, cy = (P[ti + 1] + P[ti + 4] + P[ti + 7]) / 3, cz = (P[ti + 2] + P[ti + 5] + P[ti + 8]) / 3;
        if (onHelmet(cx, cy, cz)) for (var q = 0; q < 9; q++) keep.push(P[ti + q]);
      }
      var helm = new THREE.BufferGeometry(); helm.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
      var HS = S.helmetOver || 1.05;
      helm.scale(Hr[0] * HS, Hr[1] * HS, Hr[2] * HS); helm.translate(Hc.x, Hc.y, Hc.z); helm.computeVertexNormals();
      add(head, 'carapace', helm);
      // a raised rim along the helmet's front edge, so the dip to a point over the face reads (as drawn)
      var rimPts = [];
      for (var rx = -0.94; rx <= 0.941; rx += 0.094) {
        var lo = -1, hi = 1;
        for (var it = 0; it < 18; it++) { var my = (lo + hi) / 2, mz = Math.sqrt(Math.max(0, 1 - rx * rx - my * my)); if (onHelmet(rx, my, mz)) hi = my; else lo = my; }
        var ez = Math.sqrt(Math.max(0, 1 - rx * rx - hi * hi));
        rimPts.push(V(Hc.x + rx * Hr[0] * (HS + 0.02), Hc.y + hi * Hr[1] * (HS + 0.02), Hc.z + ez * Hr[2] * (HS + 0.02)));
      }
      add(head, 'carapace', chain(rimPts, rimPts.map(function () { return S.rim || 0.0022; }), 4));
      // the two seams on the helmet (the drawn lines), from the back of the dome to its front edge
      [-1, 1].forEach(function (sd) {
        var pts = [];
        for (var k = 0; k <= 8; k++) {
          var ph = -0.5 + 1.75 * k / 8, nx = sd * S.seamX, ny = Math.cos(ph) * Math.sqrt(1 - nx * nx), nz = Math.sin(ph) * Math.sqrt(1 - nx * nx);
          if (!onHelmet(nx, ny, nz)) break;
          pts.push(V(Hc.x + nx * Hr[0] * 1.07, Hc.y + ny * Hr[1] * 1.07, Hc.z + nz * Hr[2] * 1.07));
        }
        if (pts.length > 1) add(head, 'mandible', chain(pts, pts.map(function () { return 0.0011; }), 3));
      });
      // the mandibles at the dark spots: the sides of the face under the helmet's corners, with a dark socket
      mandibles = [-1, 1].map(function (sd) {
        var n = V(sd * S.mandAt[0], S.mandAt[1], S.mandAt[2]).normalize(), h = V(Hc.x + n.x * Hr[0], Hc.y + n.y * Hr[1], Hc.z + n.z * Hr[2]);
        var mb = bone('mandible' + (sd < 0 ? 'R' : 'L'), head, h), m = S.mand;
        add(mb, 'mandible', blob(h, S.socket, [1, 1, 0.8], 1));
        var pts = [h, h.clone().add(V(sd * 0.006 * m, -0.002 * m, 0.010 * m)), h.clone().add(V(sd * 0.005 * m, -0.006 * m, 0.020 * m)), h.clone().add(V(0, -0.009 * m, 0.026 * m)), h.clone().add(V(-sd * 0.007 * m, -0.010 * m, 0.025 * m))];
        add(mb, 'mandible', chain(pts, [0.0048, 0.0042, 0.0032, 0.002, 0], 5));
        add(mb, 'spike', spike(pts[1].clone().lerp(pts[2], 0.5), V(-sd, -0.3, 0.2), 0.005, 0.0014));
        add(mb, 'spike', spike(pts[2].clone().lerp(pts[3], 0.4), V(-sd, -0.2, -0.2), 0.004, 0.0012));
        return { bone: mb, side: sd };
      });
      var w0 = S.rings[0];
      wingAt = function (sd) { return { F: V(sd * w0 * 0.7, w0 * S.ringDepth * 0.75, S.ringTop - S.ringStep * 0.2), H: V(sd * w0 * 0.65, w0 * S.ringDepth * 0.6, S.ringTop - S.ringStep * 1.0) }; };
      legAt = function (sd, k) { return V(sd * w0 * 0.42, -w0 * S.ringDepth * 0.75, S.ringTop - S.ringStep * (0.1 + 0.85 * k)); };
    } else {
    // ---- The teardrop body: radius along u (0 = round front, 1 = tail point) ----
    var zF = S.front, zT = S.front - S.length, Rw = S.width, Rh = S.height, rf = S.round;
    function rad(u) {
      if (u < rf) { var k = (rf - u) / rf; return Math.sqrt(Math.max(0, 1 - k * k)) * 0.92 + 0.08; }
      return Math.pow(Math.max(0, 1 - (u - rf) / (1 - rf)), S.taper);
    }
    function zAt(u) { return zF - u * S.length; }
    function yAt(u) { return -S.droop * u * u; }            // the tail sags a little at rest
    // Cross-section: flattened belly, a keel along the back, a flange where back plates meet belly plates
    function ring(u, scale, a0, a1, nA) {
      var out = [], r = rad(u) * scale, z = zAt(u), y0 = yAt(u);
      for (var i = 0; i <= nA; i++) {
        var a = a0 + (a1 - a0) * i / nA, c = Math.cos(a), sn = Math.sin(a);
        var keel = S.keel * Math.exp(-Math.pow((a - Math.PI / 2) / 0.28, 2));
        var flange = S.flange * Math.exp(-Math.pow(Math.min(Math.abs(a), Math.abs(a - Math.PI), Math.abs(a + Math.PI)) / 0.22, 2));
        var x = c * Rw * r * (1 + flange), y = sn * Rh * r * (sn < 0 ? S.belly : 1) + keel * Rh * r;
        out.push(V(x, y0 + y, z));
      }
      return out;
    }
    var N = S.plates; bodyB = bone('body', null, V(0, 0, 0));
    var uAb = (N >= 6 ? 3 : 2) / N, uAb2 = (N - 2) / N;
    abB = bone('abdomen', bodyB, V(0, yAt(uAb), zAt(uAb))); ab2B = bone('abdomen2', abB, V(0, yAt(uAb2), zAt(uAb2)));
    var plateRims = [];
    for (var p = 0; p < N; p++) {
      var u0 = p / N, u1 = Math.min(1, (p + 1) / N + S.overlap / N), b = u0 >= uAb2 ? ab2B : (u0 >= uAb ? abB : bodyB);
      var steps = 3, back = [], belly = [];
      for (var st = 0; st <= steps; st++) {
        var u = u0 + (u1 - u0) * st / steps, sc = 1 - S.tuck + (S.tuck + S.lip) * Math.pow(st / steps, 1.6); // tucked under at the front, proud at the back rim
        back.push(ring(u, sc, -0.12, Math.PI + 0.12, 10));
        belly.push(ring(u, sc * 0.985, Math.PI + 0.12, 2 * Math.PI - 0.12, 6));
      }
      if (u1 >= 0.999) { var tipZ = zAt(1), tipY = yAt(1); back[steps] = back[steps].map(function () { return V(0, tipY, tipZ); }); belly[steps] = belly[steps].map(function () { return V(0, tipY, tipZ); }); }
      add(b, 'carapace', loft(back)); add(b, 'under', loft(belly));
      plateRims.push({ u: u1, b: b, sc: 1 + S.lip });
      // a raised rim along each plate's back edge, a lighter ridge so the plates read as separate pieces of chitin
      if (S.rimRidge && u1 < 0.97) { var rim = ring(u1, 1 + S.lip + 0.02, -0.1, Math.PI + 0.1, 9); add(b, 'spike', chain(rim, rim.map(function () { return S.rimRidge; }), 3)); }
      // spikes on the keel (the Grave moth's spiked back) and short spines on the rims' sides
      if (p < S.keelSpikes && u1 < 0.95) { var rr = ring(u1, 1 + S.lip, Math.PI / 2, Math.PI / 2, 1)[0]; add(b, 'spike', spike(rr, V(0, 1, -0.55), S.spikeLen * (1 - p * 0.12), 0.0018)); }
      if (S.sideSpines && p > 0 && u1 < 0.9) [0, Math.PI].forEach(function (a) { var e = ring(u1, 1 + S.lip, a, a, 1)[0]; add(b, 'spike', spike(e, V(Math.cos(a), 0.15, -0.8), 0.0045, 0.0012)); });
    }
    // the front cap: a collar plate closing the round end behind the head
    add(bodyB, 'carapace', blob(V(0, 0.002, zF - 0.002), Rw * 0.6, [1, Rh / Rw, 0.5], 1));
    // the tail sting
    var tip = V(0, yAt(1), zAt(1));
    add(ab2B, 'spike', rod(tip.clone().add(V(0, 0, 0.004)), tip.clone().add(V(0, -0.002, -S.sting)), 0.0022, 0, 4));

    // ---- Head: an armoured capsule with a helmet plate, crown of spikes, pale eyes, big mandibles ----
    var HP = V(0, 0.002, zF), hz = zF + S.headR * 0.9; head = bone('head', bodyB, HP);
    add(head, 'under', blob(V(0, -0.001, hz), S.headR, [1.15, 0.95, 1.0], 1));
    // helmet: a shell over the top of the head reaching back over the neck (chitin)
    var hel = [];
    for (var hi = 0; hi <= 4; hi++) {
      var t = hi / 4, z = hz + S.headR * (1.05 - 2.0 * t), rr2 = S.headR * (1.2 + 0.15 * Math.sin(t * Math.PI)) * Math.sqrt(Math.max(0.15, 1 - Math.pow(1 - 2 * Math.min(t, 0.5) * 1.0, 2) * 0.7));
      var rg = [];
      for (var ai = 0; ai <= 8; ai++) { var a = -0.25 + (Math.PI + 0.5) * ai / 8; rg.push(V(Math.cos(a) * rr2 * 1.05, 0.002 + Math.sin(a) * rr2 * 0.92, z)); }
      hel.push(rg);
    }
    add(head, 'carapace', loft(hel));
    var er = S.headR * 0.36;
    [-1, 1].forEach(function (s) { add(head, 'eye', blob(V(s * S.headR * 0.78, S.headR * 0.32, hz + S.headR * 0.55), er, [0.8, 1.0, 1.0], 1)); });
    [-2, -1, 0, 1, 2].forEach(function (k) {   // crown (Grave moth, E)
      add(head, 'spike', spike(V(k * S.headR * 0.3, S.headR * (1.15 - Math.abs(k) * 0.12), hz - S.headR * 0.2), V(k * 0.4, 1, -(S.crownBack === undefined ? 0.55 : S.crownBack)), S.crown * (1 - Math.abs(k) * 0.15), 0.0022));
    });
    mandibles = [-1, 1].map(function (s) {
      var h = V(s * S.headR * 0.55, -S.headR * 0.45, hz + S.headR * 0.8), mb = bone('mandible' + (s < 0 ? 'R' : 'L'), head, h), m = S.mand;
      var pts = [h, h.clone().add(V(s * 0.007 * m, 0.0, 0.010 * m)), h.clone().add(V(s * 0.0085 * m, -0.003 * m, 0.021 * m)), h.clone().add(V(s * 0.0045 * m, -0.007 * m, 0.029 * m)), h.clone().add(V(-s * 0.003 * m, -0.009 * m, 0.0295 * m))];
      add(mb, 'mandible', chain(pts, [0.0038, 0.0034, 0.0026, 0.0016, 0], 5));
      add(mb, 'spike', spike(pts[1].clone().lerp(pts[2], 0.5), V(-s, -0.3, 0.2), 0.0045, 0.0012));
      add(mb, 'spike', spike(pts[2].clone().lerp(pts[3], 0.4), V(-s, -0.2, -0.2), 0.0035, 0.001));
      return { bone: mb, side: s };
    });
    }

    // ---- Wings: broad moth wings, solid and dark, hinged high on the round front ----
    var wingBones = {};
    [['L', 1], ['R', -1]].forEach(function (w) {
      var s = w[1], wa = wingAt ? wingAt(s) : null;
      var FP = wa ? wa.F : V(s * Rw * 0.55, Rh * 0.75, zF - S.length * 0.12), HPw = wa ? wa.H : V(s * Rw * 0.5, Rh * 0.62, zF - S.length * 0.2);
      var fw = bone('wingF' + w[0], bodyB, FP), hw = bone('wingH' + w[0], bodyB, HPw);
      var round = S.wingShape === 'round';
      var f = wing(round ? FORE_R : FORE, FORE_VEINS, s, col, S.chord, S.scallop), h = wing(round ? HIND_R : HIND, HIND_VEINS, s, col, S.chord, S.scallop);
      f.skin.translate(FP.x, FP.y, FP.z); f.veins.forEach(function (g) { g.translate(FP.x, FP.y, FP.z); });
      h.skin.translate(HPw.x, HPw.y - 0.0012, HPw.z); h.veins.forEach(function (g) { g.translate(HPw.x, HPw.y - 0.0012, HPw.z); });
      add(fw, 'wing', f.skin); add(fw, 'vein', f.veins); add(hw, 'wing', h.skin); add(hw, 'vein', h.veins);
      wingBones['F' + w[0]] = fw; wingBones['H' + w[0]] = hw;
    });

    // ---- Legs: long, thin, spiked, hooked feet (Grave moth), from under the round front ----
    var legs = [];
    [1, 0, -1].forEach(function (fz, k) {
      [-1, 1].forEach(function (s) {
        var Cx = legAt ? legAt(s, k) : V(s * Rw * 0.4, -Rh * S.belly * 0.7, zF - S.length * (0.08 + 0.09 * k)), fat = S.legFat || 1;
        var fd = V(s * 0.8, -0.45, fz * 0.35).normalize(), td = V(s * 0.25, -0.95, fz * 0.15).normalize(), sd = V(-s * 0.35, -0.8, 0.3).normalize();
        var Lf = 0.038 * S.legLen * (k === 0 ? 0.9 : 1), Lt = 0.045 * S.legLen * (k === 0 ? 0.9 : 1);
        var Kn = Cx.clone().addScaledVector(fd, Lf), An = Kn.clone().addScaledVector(td, Lt), nm = (s < 0 ? 'R' : 'L') + (k + 1);
        var hip = bone('leg' + nm, bodyB, Cx), knee = bone('knee' + nm, hip, Kn), foot = bone('foot' + nm, knee, An);
        add(hip, 'leg', rod(Cx, Kn, 0.0026 * fat, 0.002 * fat, 5));
        add(knee, 'under', blob(Kn, 0.0024 * fat, [1, 1, 1], 0));
        add(knee, 'leg', rod(Kn, An, 0.0019 * fat, 0.0012 * fat, 5));
        [0.35, 0.7].forEach(function (q) { add(knee, 'spike', spike(Kn.clone().lerp(An, q), V(s * 0.8, 0.2, -0.5), 0.0045, 0.0009)); });
        var T1 = An.clone().addScaledVector(sd, 0.012 * S.legLen), hook = sd.clone().add(V(-s * 0.4, -0.3, 0.6)).normalize();
        add(foot, 'leg', chain([An, T1, T1.clone().addScaledVector(hook, 0.009 * S.legLen)], [0.0012 * fat, 0.0009 * fat, 0], 3));
        legs.push({ hip: hip, knee: knee, foot: foot, side: s, pair: k, rest: { f: fd, t: td, s: sd } });
      });
    });

    // ---- Scale, bone rest positions, one skinned mesh per material ----
    parts.forEach(function (pt) { if (K !== 1) pt.g.scale(K, K, K); });
    bones.forEach(function (b) {
      var wp = b.userData._wp.multiplyScalar(K), pw = b.parent.isBone ? b.parent.userData._wp : V(0, 0, 0);
      b.position.copy(wp).sub(pw);
    });
    var byKey = {};
    parts.forEach(function (pt) {
      var cnt = pt.g.attributes.position.count, si = new Uint16Array(cnt * 4), sw = new Float32Array(cnt * 4);
      for (var v = 0; v < cnt; v++) { si[v * 4] = pt.bone.userData._i; sw[v * 4] = 1; }
      pt.g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      pt.g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      (byKey[pt.key] = byKey[pt.key] || []).push(pt.g);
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
    lite = false;

    root.userData = {
      look: look, scale: K, wingspan: BUILT_SPAN * K, length: (S.plan === 'drawn2' ? (S.headZ + S.head[2] + S.thorax[2] + S.rings.length * S.ringStep) : S.plan === 'drawn' ? (S.headZ + S.head[2] + S.rings.length * S.ringStep) : (S.length + S.headR * 2 + 0.03 * S.mand + S.sting)) * K,
      skeleton: skeleton, meshes: meshes, mats: M, body: bodyB, head: head, abdomen: abB, abdomen2: ab2B,
      mandibles: mandibles, wings: wingBones, legs: legs, bones: bones,
      tris: tris, draws: Object.keys(meshes).length, dust: col.dust
    };
    return root;
  }

  function mergeAll(geos) {
    var out = new THREE.BufferGeometry(), hasCol = !!geos[0].attributes.color;
    ['position', 'normal', 'skinIndex', 'skinWeight'].concat(hasCol ? ['color'] : []).forEach(function (nm) {
      var g0 = geos[0].attributes[nm], total = 0, off = 0;
      geos.forEach(function (g) { total += g.attributes[nm].array.length; });
      var arr = nm === 'skinIndex' ? new Uint16Array(total) : new Float32Array(total);
      geos.forEach(function (g) { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; });
      out.setAttribute(nm, nm === 'skinIndex' ? new THREE.Uint16BufferAttribute(arr, 4) : new THREE.BufferAttribute(arr, g0.itemSize));
    });
    return out;
  }

  return { make: make, mats: mats, options: options, keys: KEYS, BUILT_SPAN: BUILT_SPAN };
})();
