// The Hydra (2026-11-21, Laurent's six reference pictures; 3D Assets). Code model, one look (R1124), at the Coil Rifle look G
// standard. Real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip outline,
// so the right hand uses P9Model.grip().right).
// From the reference: a heavy gunmetal gun with a big round muzzle in a light steel front shroud; a long round-topped
// housing with a slatted light plate, vents, a grille and a dial; a toothed rail and a bolted front block underneath; a
// vertical front grip; a riveted collar, then a round chamber with a warning panel and three little pipes on top; a domed
// rear capsule; brown braided hoses; a round canister each side over the grip with a radiation mark (it glows in the colour
// of the ammo type loaded: the 'plasma' parts, tinted by Weapons.glowTint); a black lower frame with the "caution" ammo
// module in front of the guard (the magazine, drops on a reload); a skeleton stock with a big flared butt.
// Pivots: mag, trigger, muzzle.
var HydraModel = (function () {
  var K = WeaponKit, PK = PirateKit, PI = Math.PI;
  var Y = 0.062, SL = 0.162;                  // bore height; sight line
  var SIDE = [0, PI / 2, 0], UP = [PI / 2, 0, 0];
  var B = 'hydraBody', P = 'hydraPlate', D = 'hydraBlack';
  var OPTIONS = { A: { name: 'A. Hydra', note: 'From Laurent\'s reference pictures: a heavy gunmetal gun with a big round muzzle in a light steel shroud, a slatted side plate, a toothed rail, a bolted front block and a vertical front grip; a riveted collar, a round chamber with a warning panel and pipes, a domed rear capsule and brown hoses; a round canister each side over the grip with a radiation mark that glows in the colour of the loaded ammo; the "caution" ammo module in front of the guard; a skeleton stock with a big flared butt.' } };

  function round(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
  function torus(R, r, rs, ts) { return round(new THREE.TorusGeometry(R, r, rs || 6, ts || 16)); }
  function bent(b, pivot, kind, colour, pts, r, segs, sides) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    b.add(pivot, kind, colour, round(new THREE.TubeGeometry(curve, Math.min(segs || 8, 7), r, sides || 5, false)));
  }
  function dome(r) { var g = new THREE.SphereGeometry(r, 14, 4, 0, 2 * PI, 0, PI / 2); g.rotateX(PI / 2); return round(g); } // half ball bulging to +z
  function both(fn) { [1, -1].forEach(fn); }
  function decal(b, pivot, name, colour, w, h, p, s) { b.add(pivot, 'decal:' + name, colour, K.decal(w, h), p, [0, s * PI / 2, 0]); } // on a side face (s = +1 right, -1 left)
  function disc(r, n) { var g = new THREE.CircleGeometry(r, n || 6); return round(g); } // a flat disc facing +z
  function stud(b, pivot, kind, colour, r, p, s) { b.add(pivot, kind, colour, disc(r, 6), p, [0, s * PI / 2, 0]); } // a flat rivet head on a side face
  // a flat dark slot (two triangles) on a side face: w along z, h along y, turned by tilt in the face's plane
  function slot(b, pivot, h, w, p, s, tilt) { b.add(pivot, 'polymer', D, round(new THREE.PlaneGeometry(w, h)), p, [tilt || 0, s * PI / 2, 0], { noWear: true }); }
  function rivet(b, x, y, z, s) { stud(b, 'root', 'steel', 'steel', 0.0026, [s * (x + 0.0004), y, z], s); }

  function make() {
    var b = K.builder(), i;
    PK.lower(b, { grip: ['polymer', D], guard: ['polymer', D] });
    for (var gi = 0; gi < 4; gi++) { var gu = 0.22 + gi * 0.19; b.add('root', 'plastic', D, K.box(0.032, 0.004, 0.01), [0, -0.014 - gu * 0.092, -0.008 + gu * 0.03 + 0.004], [-0.31, 0, 0]); }
    b.pivot('mag', 'root', [0, -0.026, -0.15]);
    b.pivot('muzzle', 'root', [0, Y, -0.597]);

    // ---- Front: light steel shroud round the big muzzle, rivets ----
    b.add('root', 'steel', P, K.profile([[-0.567, -0.004], [-0.567, 0.098], [-0.548, 0.124], [-0.468, 0.13], [-0.468, -0.004]], 0.066, 0.004));
    both(function (s) { [[0.112, -0.545], [0.112, -0.5], [0.02, -0.555], [0.06, -0.555], [0.112, -0.478]].forEach(function (q) { rivet(b, 0.0335, q[0], q[1], s); }); });
    b.add('root', 'steel', 'steel', K.cyl(0.036, 0.008, 14), [0, Y, -0.569]);                 // collar on the shroud face
    b.add('root', 'plastic', B, K.cyl(0.032, 0.03, 14), [0, Y, -0.582]);                         // the muzzle tube
    b.add('root', 'steel', 'steel', K.cyl(0.034, 0.006, 14), [0, Y, -0.594]);                  // its lip
    b.add('root', 'polymer', D, K.cyl(0.024, 0.004, 12), [0, Y, -0.5955], null, { noWear: true }); // the bore, dark
    b.add('root', 'plasma', 'plasma', K.cyl(0.011, 0.003, 12), [0, Y, -0.5935], null, { noWear: true }); // the glow deep inside
    b.add('root', 'steel', 'steel', torus(0.018, 0.0022, 3, 12), [0, Y, -0.594]);

    // ---- Housing: gunmetal, round top, a top pad and button ----
    b.add('root', 'plastic', B, K.profile([[-0.47, 0.004], [-0.47, 0.1], [-0.13, 0.1], [-0.115, 0.09], [-0.115, 0.004]], 0.058, 0.004));
    b.add('root', 'plastic', B, K.cyl(0.029, 0.34, 14), [0, 0.098, -0.296]);
    b.add('root', 'steel', P, K.box(0.026, 0.006, 0.11, 0.0025), [0, 0.127, -0.31]);
    b.add('root', 'steel', 'steel', K.cyl(0.007, 0.006, 10), [0, 0.13, -0.225], UP);
    both(function (s) {
      var x = s * 0.0298;
      // slatted light plate at the front, four slanted grooves
      b.add('root', 'steel', P, K.box(0.003, 0.046, 0.105, 0.001), [s * 0.0302, 0.052, -0.405]);
      for (i = 0; i < 4; i++) slot(b, 'root', 0.036, 0.005, [s * 0.0322, 0.052, -0.435 + i * 0.02], s, -s * 0.45);
      // vents along the round top, a grille and a dial
      for (i = 0; i < 8; i++) slot(b, 'root', 0.012, 0.0035, [s * 0.0298, 0.09, -0.33 + i * 0.012], s);
      slot(b, 'root', 0.014, 0.024, [s * 0.0298, 0.05, -0.28], s);
      for (i = 0; i < 3; i++) b.add('root', 'steel', 'galv', K.box(0.0016, 0.0018, 0.024), [s * 0.0302, 0.045 + i * 0.005, -0.28]);
      b.add('root', 'steel', 'steel', K.cyl(0.009, 0.005, 12), [s * 0.031, 0.05, -0.235], SIDE);
      b.add('root', 'plastic', B, K.cyl(0.004, 0.007, 8), [s * 0.033, 0.05, -0.235], SIDE);
      // brown capsule along the lower side, steel bands
      b.add('root', 'polymer', 'hydraHose', K.cyl(0.0075, 0.06, 8), [s * 0.031, 0.016, -0.16]);
      [-0.19, -0.13].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.0085, 0.006, 8), [s * 0.031, 0.016, z]); });
    });

    // ---- Underneath: toothed rail, bolted front block, the front grip ----
    b.add('root', 'plastic', D, K.box(0.044, 0.012, 0.25, 0.002), [0, 0.008, -0.34]);
    for (i = 0; i < 13; i++) b.add('root', 'plastic', D, K.box(0.052, 0.011, 0.0065), [0, 0.009, -0.455 + i * 0.019]);
    b.add('root', 'plastic', B, K.profile([[-0.567, -0.044], [-0.567, -0.004], [-0.43, -0.004], [-0.43, -0.044], [-0.55, -0.05]], 0.062, 0.004));
    b.add('root', 'steel', P, K.box(0.064, 0.012, 0.04, 0.003), [0, -0.042, -0.545]);
    both(function (s) {
      [-0.535, -0.508, -0.481].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.0058, 0.006, 6), [s * 0.033, -0.022, z], SIDE); });
      b.add('root', 'polymer', D, K.box(0.0012, 0.0035, 0.04), [s * 0.0315, -0.034, -0.46], null, { noWear: true });
    });
    b.add('root', 'polymer', D, K.box(0.03, 0.014, 0.034, 0.003), [0, -0.05, -0.4]);
    b.add('root', 'polymer', D, K.cyl(0.0135, 0.08, 12), [0, -0.095, -0.4], UP);
    b.add('root', 'polymer', 'polymer', K.cyl(0.0155, 0.014, 12, 0.014), [0, -0.139, -0.4], UP);
    for (i = 0; i < 4; i++) b.add('root', 'polymer', 'polymer', K.cyl(0.0142, 0.003, 10), [0, -0.068 - i * 0.015, -0.4], UP);

    // ---- Lower frame: black housing from the front block to the guard, the ammo module (the magazine) under it ----
    b.add('root', 'plastic', D, K.profile([[-0.43, 0.006], [-0.43, -0.04], [-0.4, -0.048], [-0.21, -0.052], [-0.2, -0.03], [-0.1, -0.03], [-0.09, -0.05], [-0.066, -0.044], [-0.06, -0.01], [-0.06, 0.006]], 0.054, 0.004));
    both(function (s) { decal(b, 'root', 'hazbolt', 'hydraOrange', 0.014, 0.013, [s * 0.0276, -0.02, -0.385], s); });
    // the module: black block, steel end plates, a glowing window strip (the type colour), the caution lettering
    b.add('mag', 'plastic', D, K.box(0.05, 0.04, 0.1, 0.004), [0, -0.012, 0]);
    [-0.047, 0.047].forEach(function (z) { b.add('mag', 'plastic', B, K.box(0.052, 0.042, 0.006, 0.0015), [0, -0.012, z]); });
    both(function (s) {
      b.add('mag', 'plasma', 'plasma', K.box(0.0012, 0.004, 0.07), [s * 0.0252, -0.025, 0], null, { noWear: true });
      decal(b, 'mag', 'caution', 'hydraOrange', 0.07, 0.0073, [s * 0.0254, -0.008, 0.0], s);
      [-0.03, 0.03].forEach(function (z) { stud(b, 'mag', 'steel', 'steel', 0.0032, [s * 0.0256, 0.002, z], s); });
    });

    // ---- Collar and chamber: riveted collar, round chamber with a warning panel, pipes on top ----
    b.add('root', 'plastic', B, K.cyl(0.05, 0.026, 14), [0, 0.068, -0.118]);
    [-0.128, -0.108].forEach(function (z) { b.add('root', 'steel', P, K.cyl(0.0515, 0.004, 14), [0, 0.068, z]); });
    for (i = 0; i < 8; i++) { var ra = i / 8 * 2 * PI + PI / 8; b.add('root', 'steel', 'steel', K.box(0.004, 0.004, 0.004), [Math.cos(ra) * 0.05, 0.068 + Math.sin(ra) * 0.05, -0.104], [0, 0, ra]); }
    b.add('root', 'plastic', B, K.cyl(0.045, 0.1, 14), [0, 0.07, -0.055]);
    b.add('root', 'plastic', D, K.box(0.052, 0.04, 0.14, 0.004), [0, 0.016, -0.04]);   // receiver block under the chamber, over the grip
    both(function (s) {
      b.add('root', 'plastic', B, K.box(0.006, 0.05, 0.058, 0.008), [s * 0.044, 0.072, -0.055]);
      b.add('root', 'steel', P, K.box(0.002, 0.04, 0.048, 0.006), [s * 0.0475, 0.072, -0.055]);
      decal(b, 'root', 'hazbolt', 'hydraYellow', 0.024, 0.022, [s * 0.0488, 0.073, -0.055], s);
      b.add('root', 'polymer', D, K.box(0.0012, 0.012, 0.006), [s * 0.0453, 0.04, -0.09], [0.6, 0, 0], { noWear: true });
      b.add('root', 'polymer', D, K.box(0.0012, 0.008, 0.006), [s * 0.0453, 0.035, -0.02], [-0.6, 0, 0], { noWear: true });
    });
    [-0.08, -0.06, -0.04].forEach(function (z) {
      b.add('root', 'steel', 'steel', K.cyl(0.0042, 0.018, 6), [0.012, 0.121, z], UP);
      b.add('root', 'plastic', B, K.cyl(0.0052, 0.004, 6), [0.012, 0.131, z], UP);
    });
    bent(b, 'root', 'steel', 'steel', [[0.012, 0.118, -0.098], [0.012, 0.136, -0.094], [0.012, 0.139, -0.06], [0.012, 0.136, -0.026], [0.012, 0.118, -0.022]], 0.0028, 10);
    bent(b, 'root', 'steel', 'hydraHose', [[-0.03, 0.1, -0.1], [-0.033, 0.116, -0.075], [-0.026, 0.116, -0.03], [-0.02, 0.112, 0.005]], 0.0045, 8);

    // ---- Rear capsule: a dome over the stock, ribs on top, a label ----
    b.add('root', 'steel', 'steel', K.cyl(0.043, 0.075, 14), [0, 0.064, 0.032]);
    b.add('root', 'steel', 'steel', dome(0.043), [0, 0.064, 0.0695]);
    for (i = 0; i < 3; i++) b.add('root', 'plastic', B, K.box(0.006, 0.008, 0.07), [-0.016 + i * 0.016, 0.105, 0.035]);
    b.add('root', 'plastic', B, K.cyl(0.046, 0.008, 14), [0, 0.066, -0.002]);
    both(function (s) { b.add('root', 'paint', 'lysWhite', K.box(0.0012, 0.006, 0.024), [s * 0.0432, 0.05, 0.03], null, { noWear: true }); });
    // brown braided hoses from the chamber under the capsule
    both(function (s) {
      bent(b, 'root', 'polymer', 'hydraHose', [[s * 0.03, 0.034, -0.02], [s * 0.046, 0.026, 0.02], [s * 0.044, 0.042, 0.07], [s * 0.032, 0.05, 0.1]], 0.0055, 10);
    });

    // ---- The canisters over the grip: a round can each side, a ring of holes, a glowing face with the radiation mark ----
    both(function (s) {
      var x0 = s * 0.026, CZ = 0.062, CY = 0.022;
      b.add('root', 'plastic', B, K.cyl(0.028, 0.03, 14), [x0 + s * 0.015, CY, CZ], SIDE);
      b.add('root', 'steel', 'steel', K.cyl(0.0295, 0.005, 14), [x0 + s * 0.0305, CY, CZ], SIDE);
      for (i = 0; i < 10; i++) { var ha = i / 10 * 2 * PI; stud(b, 'root', 'polymer', D, 0.0026, [x0 + s * 0.0334, CY + Math.cos(ha) * 0.021, CZ + Math.sin(ha) * 0.021], s); }
      b.add('root', 'plasma', 'plasma', K.cyl(0.014, 0.002, 12), [x0 + s * 0.0332, CY, CZ], SIDE, { noWear: true });
      decal(b, 'root', 'radiation', 'hydraYellow', 0.024, 0.024, [x0 + s * 0.0346, CY, CZ], s);
      // the black hose from the can's front into the body
      bent(b, 'root', 'polymer', D, [[x0 + s * 0.012, CY + 0.026, CZ - 0.016], [x0 + s * 0.024, CY + 0.03, CZ - 0.05], [x0 + s * 0.022, 0.03, -0.1], [x0 + s * 0.004, 0.022, -0.12]], 0.0042, 10);
      b.add('root', 'steel', 'steel', K.cyl(0.0058, 0.012, 8), [x0 + s * 0.006, 0.022, -0.118]);
    });

    // ---- Skeleton stock: two bars to a flared butt, brackets, a lower sweep from the grip (the thumbhole) ----
    b.add('root', 'plastic', D, K.box(0.03, 0.012, 0.2, 0.003), [0, 0.042, 0.17]);
    b.add('root', 'plastic', D, K.box(0.03, 0.01, 0.2, 0.003), [0, 0.012, 0.17]);
    [0.12, 0.2].forEach(function (z) {
      b.add('root', 'plastic', D, K.box(0.036, 0.048, 0.016, 0.003), [0, 0.027, z]);
      both(function (s) { stud(b, 'root', 'steel', 'steel', 0.0026, [s * 0.0182, 0.036, z], s); stud(b, 'root', 'steel', 'steel', 0.0026, [s * 0.0182, 0.018, z], s); });
    });
    b.add('root', 'plastic', D, K.profile([[0.04, -0.096], [0.062, -0.114], [0.27, -0.092], [0.27, -0.072], [0.075, -0.088], [0.06, -0.078]], 0.03, 0.003));
    b.add('root', 'plastic', D, K.profile([[0.135, -0.084], [0.168, -0.08], [0.172, 0.008], [0.15, 0.008]], 0.028, 0.003));
    b.add('root', 'plastic', D, K.profile([[0.245, -0.098], [0.285, -0.128], [0.345, -0.14], [0.326, -0.09], [0.306, -0.03], [0.302, 0.02], [0.318, 0.075], [0.345, 0.118], [0.305, 0.112], [0.27, 0.075], [0.252, 0.045], [0.245, 0.0]], 0.04, 0.004));
    both(function (s) {
      b.add('root', 'plastic', B, K.box(0.002, 0.1, 0.03, 0.008), [s * 0.0205, -0.005, 0.28]);
      b.add('root', 'steel', 'steel', torus(0.0065, 0.0014, 3, 8), [s * 0.022, 0.06, 0.29], SIDE);
      [[-0.06, 0.27], [0.045, 0.27], [-0.055, 0.305], [0.04, 0.305]].forEach(function (q) { stud(b, 'root', 'steel', 'steel', 0.0022, [s * 0.0204, q[0], q[1]], s); });
    });

    // ---- Sights: a ring at the back on the chamber, a post between ears on the shroud (line SL) ----
    b.add('root', 'plastic', B, K.box(0.006, SL - 0.007 - 0.112, 0.006), [0, (SL - 0.007 + 0.112) / 2, -0.012]);
    b.add('root', 'steel', 'steel', torus(0.007, 0.0018, 3, 10), [0, SL, -0.012]);
    b.add('root', 'plastic', B, K.box(0.022, 0.01, 0.018, 0.002), [0, 0.134, -0.52]);
    both(function (s) { b.add('root', 'plastic', B, K.box(0.003, 0.018, 0.012, 0.001), [s * 0.008, 0.146, -0.52]); });
    b.add('root', 'steel', 'steel', K.box(0.0028, SL - 0.137, 0.004), [0, (SL + 0.137) / 2, -0.52]);

    var g = b.build('hydra-A'); g.userData.muzzle = g.userData.parts.muzzle; return g;
  }

  function grip() { return { right: P9Model.grip().right, left: NewWeaponsC.vGrip([0, -0.057, -0.4], [-0.36, -0.36, 0.08]) }; }
  return { make: function () { return make(); }, grip: function () { return grip(); }, options: OPTIONS, SL: SL };
})();
