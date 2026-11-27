// Crowbar (config id 'crowbar', melee; Laurent 2026-11-17): "a burgundy/brown rusted piece of metal with the iconic kinked ends".
// Shape details are Claude's within that brief. Colours: CONFIG.weaponModels.colours (crowbarRust = the burgundy bar,
// crowbarBrown = the browner rusted bends; bare steel only where the tips are worn).
//   A. Gooseneck (first pass, 2026-11-17 morning): straight pieces of hex bar joined end to end.
//   B. Forged bar (2026-11-17, "make model and animations for the Crowbar"): one continuous hex bar swept along the
//      centre line, so the gooseneck bends smoothly; the claw and the chisel are forged flat out of the bar; the rust
//      texture wraps round the bar and runs along it (A's texture showed as pale rings).
//   C. Blue bar (2026-11-17, Laurent's photo, replaces the burgundy/brown look): see optionC.
//
// CrowbarModel.make(id) -> THREE.Group, real size (1 unit = 1 m). Built upright like the game's melee weapons: the grip,
// where the right hand closes, is at the origin; the hook is up (+y) and curls back (+z); the chisel bends the same way.
// Named pivots (userData.parts): claw (the tip of the split claw: the end that goes into a door seam when prying),
// chisel (B: the tip of the flat end).
// CrowbarModel.grip(id) -> { right, left: null } (held in the right hand, like the game's melee weapons)
var CrowbarModel = (function () {
  var K = WeaponKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Gooseneck', note: 'First pass: straight pieces of hex bar, gooseneck hook with a split claw, bent chisel.' },
    B: { name: 'B. Forged bar', note: 'One continuous hex bar (60 cm): smooth gooseneck, claw and chisel forged flat, rust wrapping round the bar.' },
    C: { name: 'C. Blue bar (photo)', note: 'From Laurent\'s photo: blue enamel chipped to rust, a tight gooseneck worn to dark steel, a wide flat claw with a V notch, a short bent chisel.' }
  };
  var R = 0.0115;          // m: bar radius (a 23 mm hex bar)
  var TOP = 0.3, BOTTOM = -0.15, HOOK_R = 0.04, HOOK_TURN = 200 * PI / 180;

  // ---- Option A ----
  // A straight piece of bar from (y0, z0) heading at angle a (0 = up, + = toward +z); returns its end point
  function seg(b, kind, col, y0, z0, a, len, r) {
    var cy = y0 + Math.cos(a) * len / 2, cz = z0 + Math.sin(a) * len / 2;
    b.add('root', kind, col, K.cyl(r || R, len + 0.003, 6), [0, cy, cz], [PI / 2 + a, 0, 0]);
    return { y: y0 + Math.cos(a) * len, z: z0 + Math.sin(a) * len };
  }

  function optionA() {
    var b = K.builder();
    seg(b, 'rusty', 'crowbarRust', BOTTOM, 0, 0, TOP - BOTTOM);
    var N = 9, prev = { y: TOP, z: 0 };
    for (var i = 0; i < N; i++) {
      var t1 = HOOK_TURN * (i + 1) / N, mid = HOOK_TURN * (i + 0.5) / N;
      var p = { y: TOP + HOOK_R * Math.sin(t1), z: HOOK_R * (1 - Math.cos(t1)) };
      var len = Math.hypot(p.y - prev.y, p.z - prev.z);
      seg(b, 'rusty', i < 3 ? 'crowbarRust' : 'crowbarBrown', prev.y, prev.z, mid, len, R * (1 - 0.25 * i / N));
      prev = p;
    }
    var a = HOOK_TURN, cl = 0.042, cy = prev.y + Math.cos(a) * cl / 2, cz = prev.z + Math.sin(a) * cl / 2;
    [-1, 1].forEach(function (s) {
      b.add('root', 'rusty', 'crowbarBrown', K.box(0.0085, cl, 0.012, 0.002), [s * 0.0058, cy, cz], [a, 0, s * 0.08]);
      b.add('root', 'steel', 'steel', K.box(0.0075, 0.01, 0.004, 0.001), [s * 0.0068, prev.y + Math.cos(a) * (cl - 0.004), prev.z + Math.sin(a) * (cl - 0.004)], [a, 0, s * 0.08]);
    });
    b.pivot('claw', 'root', [0, prev.y + Math.cos(a) * cl, prev.z + Math.sin(a) * cl]);
    var ka = PI - 0.5, kink = seg(b, 'rusty', 'crowbarBrown', BOTTOM, 0, PI - 0.22, 0.02);
    kink = seg(b, 'rusty', 'crowbarBrown', kink.y, kink.z, ka, 0.04, R * 0.95);
    var ch = 0.045;
    b.add('root', 'rusty', 'crowbarBrown', K.box(0.024, ch, 0.008, 0.002), [0, kink.y + Math.cos(ka) * ch / 2, kink.z + Math.sin(ka) * ch / 2], [ka, 0, 0]);
    b.add('root', 'steel', 'steel', K.box(0.025, 0.008, 0.005, 0.001), [0, kink.y + Math.cos(ka) * (ch - 0.003), kink.z + Math.sin(ka) * (ch - 0.003)], [ka, 0, 0]);
    return b.build('crowbar-A');
  }

  // ---- Option B: a swept hex bar ----
  // B numbers (m, rad) [CLAUDE]: 60 cm overall like a real 24-inch wrecking bar
  var B = {
    top: 0.33, bottom: -0.13,   // the straight shaft, grip at 0
    hookR: 0.042, hookTurn: 205 * PI / 180, hookThin: 0.82, // gooseneck radius, how far it turns, bar radius at its end (x R)
    claw: { len: 0.042, curl: 0.35, split: 0.0045, splay: 0.0035, width: 0.0072, thick: [0.0085, 0.0016], steel: 0.008 },
    chisel: { bendR: 0.06, bend: 0.38, len: 0.05, width: [R, 0.0135], thick: [R, 0.0018], steel: 0.007 },
    brownFrom: 0.5              // share of the way round the hook where the burgundy has rusted brown (and the whole kinked bottom)
  };

  // Sweep a 6-sided ring along a centre line in the y-z plane (x across the bar).
  // pts: [{ y, z, rx, ry, x }] (rx: half width across x, ry: half thickness in the bend's plane; x: sideways offset).
  // Flat faces round the bar, smooth along it. UVs: u round the bar, v along it (uOff: where round the texture it starts).
  function sweep(pts, uOff, caps, twist) { // twist (C): u drifts by this many tiles per tile along the bar, so the texture never repeats in step // caps: [start, end] (default both); no cap where a piece carries on into another
    var T = CONFIG.weaponModels.texture, k = T.texelsPerMetre / T.size, n = pts.length, SIDES = 6;
    var pos = [], nor = [], uv = [], col = [], frames = [], s = 0;
    for (var i = 0; i < n; i++) {
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
      var ty = p1.y - p0.y, tz = p1.z - p0.z, tl = Math.hypot(ty, tz) || 1; ty /= tl; tz /= tl;
      if (i) s += Math.hypot(pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z);
      frames.push({ ty: ty, tz: tz, ny: tz, nz: -ty, v: s * k });
    }
    function ring(i, j) { // vertex j of ring i
      var p = pts[i], f = frames[i], a = (j % SIDES) * PI * 2 / SIDES, c = Math.cos(a) * p.rx, sn = Math.sin(a) * p.ry;
      return [c + (p.x || 0), p.y + f.ny * sn, p.z + f.nz * sn];
    }
    function tint() { return [1, 1, 1]; } // vertex colour: no edge wear on a forged bar
    function faceN(i, j) { // outward normal of face j at ring i
      var p = pts[i], f = frames[i], a0 = j * PI * 2 / SIDES, a1 = (j + 1) * PI * 2 / SIDES;
      var dx = p.rx * (Math.cos(a1) - Math.cos(a0)), dn = p.ry * (Math.sin(a1) - Math.sin(a0)), l = Math.hypot(dx, dn) || 1;
      var nx = dn / l, nn = -dx / l;
      return [nx, f.ny * nn, f.nz * nn];
    }
    function push(v, nm, u, vv, c) { pos.push(v[0], v[1], v[2]); nor.push(nm[0], nm[1], nm[2]); uv.push(u, vv); col.push(c[0], c[1], c[2]); }
    for (i = 0; i < n - 1; i++) {
      var c0 = tint(i), c1 = tint(i + 1);
      for (var j = 0; j < SIDES; j++) {
        var per0 = (pts[i].rx + pts[i].ry) * 2 * PI * k / SIDES, per1 = (pts[i + 1].rx + pts[i + 1].ry) * 2 * PI * k / SIDES; // face width in tiles (approx.)
        var a = ring(i, j), b = ring(i, j + 1), c = ring(i + 1, j + 1), d = ring(i + 1, j);
        var n0 = faceN(i, j), n1 = faceN(i + 1, j), u0 = uOff + j * per0 / 2, u1 = uOff + (j + 1) * per0 / 2;
        var v0 = frames[i].v, v1 = frames[i + 1].v, tw = twist || 0; u0 += v0 * tw; u1 += v0 * tw;
        var u2 = uOff + (j + 1) * per1 / 2 + v1 * tw, u3 = uOff + j * per1 / 2 + v1 * tw;
        // two triangles, wound so the face points out (a -> d -> c, a -> c -> b)
        push(a, n0, u0, v0, c0); push(d, n1, u3, v1, c1); push(c, n1, u2, v1, c1);
        push(a, n0, u0, v0, c0); push(c, n1, u2, v1, c1); push(b, n0, u1, v0, c0);
      }
    }
    [0, n - 1].filter(function (i, ci) { return !caps || caps[ci]; }).forEach(function (i) { // end caps (a fan), facing back along the bar at the start, forward at the end
      var f = frames[i], sg = i ? 1 : -1, nm = [0, f.ty * sg, f.tz * sg], ct = [pts[i].x || 0, pts[i].y, pts[i].z], c = tint(i);
      for (var j = 0; j < SIDES; j++) {
        var a = ring(i, j), b = ring(i, j + 1);
        if (sg > 0) { push(ct, nm, 0, 0, c); push(a, nm, a[0] * k, a[2] * k, c); push(b, nm, b[0] * k, b[2] * k, c); }
        else { push(ct, nm, 0, 0, c); push(b, nm, b[0] * k, b[2] * k, c); push(a, nm, a[0] * k, a[2] * k, c); }
      }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  function mergeGeos(geos) {
    var out = new THREE.BufferGeometry();
    ['position', 'normal', 'uv', 'color'].forEach(function (nm) {
      var size = geos[0].attributes[nm].itemSize, total = 0, off = 0;
      geos.forEach(function (g) { total += g.attributes[nm].array.length; });
      var arr = new Float32Array(total);
      geos.forEach(function (g) { arr.set(g.attributes[nm].array, off); off += g.attributes[nm].array.length; });
      out.setAttribute(nm, new THREE.BufferAttribute(arr, size));
    });
    return out;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

  function optionB() {
    var COL = CONFIG.weaponModels.colours, rust = [], brown = [], steel = [], i, t;
    // 1. The bar: chisel bend at the bottom, the shaft, the gooseneck. Built from the bottom bend up.
    var C = B.chisel, bar = [];
    // the bottom bend: an arc that turns the bar from pointing down to pointing down-and-toward +z
    var bendN = 5, bend = [], shaft = [], hookA = [], hookB = [];
    for (i = bendN; i >= 0; i--) { // the bottom bend, listed from its lower end up to the shaft (brown)
      t = C.bend * i / bendN;
      bend.push({ y: B.bottom - C.bendR * Math.sin(t), z: C.bendR * (1 - Math.cos(t)), rx: R, ry: R });
    }
    var shaftN = 8;
    for (i = 0; i <= shaftN; i++) shaft.push({ y: lerp(B.bottom, B.top, i / shaftN), z: 0, rx: R, ry: R });
    var hookN = 14, endR = R * B.hookThin, split = Math.round(hookN * B.brownFrom);
    for (i = 0; i <= hookN; i++) {
      t = i / hookN; var a = B.hookTurn * t, r = lerp(R, endR, t), hp = { y: B.top + B.hookR * Math.sin(a), z: B.hookR * (1 - Math.cos(a)), rx: r, ry: r };
      if (i <= split) hookA.push(hp);
      if (i >= split) hookB.push(hp);
    }
    // burgundy: the shaft and the first part of the hook (one sweep); brown: the bottom bend, the rest of the hook
    rust.push(sweep(shaft.concat(hookA.slice(1)), 0, [false, false]));
    brown.push(sweep(bend, 0.2, [false, false]));
    brown.push(sweep(hookB, 0.45, [false, true]));
    var bar = bend.concat(shaft.slice(1), hookA.slice(1), hookB.slice(1));
    // 2. The split claw: two prongs carrying on the hook's turn (curling a little more), forged flat and thin, splayed apart
    var end = bar[bar.length - 1], A0 = B.hookTurn, CL = B.claw, clawN = 6, tip = null;
    [-1, 1].forEach(function (sd, pi) {
      var prong = [], steelPart = [];
      for (var j = 0; j <= clawN; j++) {
        var u = j / clawN, d = CL.len * u;
        // integrate the curling direction (a short arc): position along the bent path
        var py = end.y + d * Math.cos(A0 + CL.curl * u * u / 3), pz = end.z + d * Math.sin(A0 + CL.curl * u * u / 3);
        var w = lerp(endR, CL.width, smooth(u * 2.5)), th = lerp(CL.thick[0], CL.thick[1], u);
        var x = sd * (lerp(0, CL.split, smooth(u * 3)) + CL.splay * u * u);
        var pt = { y: py, z: pz, rx: Math.min(w, lerp(endR, CL.width, 1)), ry: Math.min(th, endR), x: x };
        if (j === 0) { pt.rx = endR; pt.ry = endR; pt.x = 0; } // starts as the end of the bar, then splits
        if (d >= CL.len - CL.steel) steelPart.push(pt);
        if (d <= CL.len - CL.steel + 1e-6 || steelPart.length === 1) prong.push(pt);
        if (j === clawN && sd > 0) tip = { y: py, z: pz };
      }
      // the last few mm: worn bare steel (the prong goes on into the steel piece without a gap)
      if (steelPart.length && prong[prong.length - 1] !== steelPart[0]) prong.push(steelPart[0]);
      brown.push(sweep(prong, 0.3 + pi * 0.37, [false, steelPart.length < 2]));
      if (steelPart.length > 1) steel.push(sweep(steelPart, pi * 0.5, [false, true]));
    });
    // 3. The chisel: carries on from the bottom bend, flattening to a thin edge (thin in the bend's plane)
    var b0 = bar[0], ca = PI - C.bend, chisel = [], chSteel = [], chN = 6;
    for (i = 0; i <= chN; i++) {
      t = i / chN; var dd = C.len * t;
      var pt2 = { y: b0.y + Math.cos(ca) * dd, z: b0.z + Math.sin(ca) * dd, rx: lerp(C.width[0], C.width[1], smooth(t * 1.4)), ry: lerp(C.thick[0], C.thick[1], smooth(t)) };
      if (dd >= C.len - C.steel) chSteel.push(pt2);
      if (dd <= C.len - C.steel + 1e-6) chisel.push(pt2);
    }
    if (chSteel.length) chisel.push(chSteel[0]);
    // the chisel piece is listed tip-last; the bar's first ring is where it starts
    chisel[0] = { y: b0.y, z: b0.z, rx: R, ry: R };
    brown.push(sweep(chisel, 0.6, [false, chSteel.length < 2]));
    if (chSteel.length > 1) steel.push(sweep(chSteel, 0.1, [false, true]));
    // Build: one mesh per material, pivots at the business ends
    var root = new THREE.Group(); root.name = 'crowbar-B';
    root.add(new THREE.Mesh(mergeGeos(rust), K.material('rustbar', COL.crowbarRust)));
    root.add(new THREE.Mesh(mergeGeos(brown), K.material('rustbar', COL.crowbarBrown)));
    root.add(new THREE.Mesh(mergeGeos(steel), K.material('steel', COL.steel)));
    root.children[0].name = 'root:rusty'; root.children[1].name = 'root:rustyBrown'; root.children[2].name = 'root:steel';
    var claw = new THREE.Group(); claw.name = 'claw'; claw.position.set(0, tip.y, tip.z); root.add(claw);
    var last = chSteel.length ? chSteel[chSteel.length - 1] : chisel[chisel.length - 1];
    var chis = new THREE.Group(); chis.name = 'chisel'; chis.position.set(0, last.y, last.z); root.add(chis);
    root.userData.parts = { root: root, claw: claw, chisel: chis };
    return root;
  }

  // ---- Option C: Laurent's photo (2026-11-17): a blue-painted wrecking bar ----
  // A long thin hex bar in blue enamel chipped to rust; a tight gooseneck worn to dark steel ending in a wide flat claw
  // with a deep V notch, pointing back along the shaft; a short flat chisel bent the other way at the bottom. [CLAUDE] sizes:
  var CC = {
    R: 0.0105, top: 0.34, bottom: -0.2,       // m: bar radius (21 mm hex), the straight shaft (grip at 0)
    paintTo: 0.3,                             // the blue ends this high; above it, and round the hook, dark worn steel
    hookR: 0.033, hookTurn: PI,               // a tight U
    plate: { len: 0.024, width: 0.0155, thick: 0.0048 },          // the bar flattening into the claw
    prong: { len: 0.034, width: 0.0076, gap: [0.0006, 0.0075], thick: [0.0046, 0.0014], flare: 0.12, worn: 0.005 },
    chisel: { bendR: 0.03, bend: 0.45, len: 0.032, width: 0.0128, thick: 0.0022, worn: 0.005 }
  };
  function optionC() {
    var COL = CONFIG.weaponModels.colours, blue = [], dark = [], bare = [], i, t, R = CC.R, C = CC.chisel;
    // chisel bend (toward -z, away from the side the hook curls to), listed from its lower end up to the shaft
    var bend = [], shaft = [], top = [], hook = [];
    for (i = 5; i >= 0; i--) { t = C.bend * i / 5; bend.push({ y: CC.bottom - C.bendR * Math.sin(t), z: -C.bendR * (1 - Math.cos(t)), rx: R, ry: R }); }
    for (i = 0; i <= 10; i++) shaft.push({ y: lerp(CC.bottom, CC.paintTo, i / 10), z: 0, rx: R, ry: R });
    top.push(shaft[shaft.length - 1]); top.push({ y: CC.top, z: 0, rx: R, ry: R });
    for (i = 1; i <= 14; i++) { t = CC.hookTurn * i / 14; hook.push({ y: CC.top + CC.hookR * Math.sin(t), z: CC.hookR * (1 - Math.cos(t)), rx: R, ry: R }); }
    blue.push(sweep(bend.concat(shaft.slice(1)), 0, [false, false], 0.37));
    var hk = top.concat(hook);
    // the claw: flattens into a plate, heading back down along the shaft and flaring a little away from it (+z)
    var end = hk[hk.length - 1], P = CC.plate, plate = [], pN = 4, a0 = PI - 0.0;
    for (i = 1; i <= pN; i++) {
      t = i / pN; var d = P.len * t, aa = a0 - 0.04 * t;
      plate.push({ y: end.y + Math.cos(aa) * d, z: end.z + Math.sin(aa) * d, rx: lerp(R, P.width, smooth(t * 1.3)), ry: lerp(R, P.thick, smooth(t * 1.3)) });
    }
    dark.push(sweep(hk.concat(plate), 0.3, [false, false], 0.37));
    var pe = plate[plate.length - 1], PR = CC.prong, tip = null;
    [-1, 1].forEach(function (sd, pi) {
      var prong = [], worn = [], n = 6;
      for (var j = 0; j <= n; j++) {
        var u = j / n, d = PR.len * u, aa = a0 - 0.04 - PR.flare * u;
        var pt = { y: pe.y + Math.cos(aa) * d, z: pe.z + Math.sin(aa) * d, rx: PR.width, ry: lerp(PR.thick[0], PR.thick[1], u),
          x: sd * (PR.width + lerp(PR.gap[0], PR.gap[1], u) / 2) };
        if (j === 0) { pt.x = sd * PR.width * 0.98; } // starts under the plate's end: the notch closes at its root
        if (d >= PR.len - PR.worn) worn.push(pt);
        if (d <= PR.len - PR.worn + 1e-6) prong.push(pt);
        if (j === n) tip = { y: pt.y, z: pt.z };
      }
      prong.push(worn[0]);
      dark.push(sweep(prong, 0.2 + pi * 0.4, [true, false]));
      dark.push(sweep(worn, pi * 0.5, [false, true]));
    });
    // the chisel: carries on from the bend, flat and thin at the tip, the last few mm worn bright
    var b0 = bend[0], ca = PI + C.bend, ch = [], chW = [];
    for (i = 0; i <= 5; i++) {
      t = i / 5; var dd = C.len * t;
      var q = { y: b0.y + Math.cos(ca) * dd, z: b0.z + Math.sin(ca) * dd, rx: lerp(R, C.width, smooth(t * 1.5)), ry: lerp(R, C.thick, smooth(t)) };
      if (dd >= C.len - C.worn) chW.push(q);
      if (dd <= C.len - C.worn + 1e-6) ch.push(q);
    }
    ch.push(chW[0]);
    blue.push(sweep(ch, 0.6, [false, false], 0.37));
    bare.push(sweep(chW, 0.1, [false, true]));
    var root = new THREE.Group(); root.name = 'crowbar-C';
    [['bluebar', COL.crowbarBlue, blue], ['wornbar', COL.crowbarSteel, dark], ['steel', COL.steel, bare]].forEach(function (m) {
      var mesh = new THREE.Mesh(mergeGeos(m[2]), K.material(m[0], m[1])); mesh.name = 'root:' + m[0]; root.add(mesh);
    });
    var claw = new THREE.Group(); claw.name = 'claw'; claw.position.set(0, tip.y, tip.z); root.add(claw);
    var cl = chW[chW.length - 1], chis = new THREE.Group(); chis.name = 'chisel'; chis.position.set(0, cl.y, cl.z); root.add(chis);
    root.userData.parts = { root: root, claw: claw, chisel: chis };
    return root;
  }

  // Right hand round the thin hex bar (the Shiv's finger rows, the bar's thickness)
  var RIGHT = {
    grip: { top: [0, 0.03, 0], down: [0, -1, 0], hx: 0.0125, hf: 0.0125, r: 0.01 },
    rows: [-0.012, -0.031, -0.05, -0.067], side: 'right', knuckleBack: 0.027, palm: [-0.95, 0, -0.2],
    thumb: [[-0.012, 0.03, 0.019], [-0.027, 0.022, -0.004], [-0.012, 0.016, -0.025]], thumbUp: [-0.3, 1, 0],
    elbow: [0.1, -0.14, 0.36]
  };
  function gripSpec() { return { right: RIGHT, left: null }; }
  return { make: function (id) { return id === 'A' ? optionA() : id === 'B' ? optionB() : optionC(); }, grip: gripSpec, options: OPTIONS, B: B, C: CC };
})();
