// Military Carbine redesign (2026-11-21, Laurent: "Redesign the Military Carbine ... make two different versions"). Code models,
// at the Coil Rifle look G standard (memory: weapon-model-quality-benchmark). Adds options M and N to CarbineModel; the game
// keeps look X until Laurent picks one (CONFIG.weaponModels.views.carbine.option).
// Laurent's brief: the number one gun players build on, so it should be fun to hang attachments on (long top rail, side rail,
// clear muzzle, stock and magazine); not all black (the Gremlin), not grey (the Kestrel), not full tan; black with tasteful
// tan elements is fine (his picture 2). References: 1 a modern AK (skeleton handguard, rifle-style stock, polymer magazine),
// 2 a black rifle with cream furniture and small teal parts, 3 a boxy sci-fi carbine with a triangle stock.
//
//   M  "Black and Tan": the modern AK of picture 1. Black stamped receiver and skeleton handguard, one long top rail from the
//      rear sight to the gas block, a side rail on the left, a prong flash hider; tan pistol grip, rifle-style stock with a
//      window, magazine and handstop (picture 2's contrast, in tan).
//   N  "Midnight and Bone": the boxy carbine of picture 3 in picture 2's colours. Black-navy body with bone panels, banded
//      upper with bolts, a full-length top rail, a grilled front block, a squared compensator; bone triangle stock, magazine
//      and trigger guard; small teal parts (selector, bolt catch, compensator ring).
//
// Same rules as carbine.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip
// outline, so the right hand uses P9Model.grip().right). Bore y 0.045, sight line y 0.112 (the Carbine's aim pose fits both).
// Pivots: slide (charging handle), mag (pivot at [0, -0.05, -0.105] like look L, so the reload fits), stock (a Stock
// attachment hides it), trigger, muzzle.
(function () {
  if (typeof CarbineModel === 'undefined') return;
  var K = WeaponKit, PI = Math.PI, Y = 0.045, TOP = 0.112, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var HOLE = 'carbHole';

  function round(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
  function torus(R, r, rs, ts) { return round(new THREE.TorusGeometry(R, r, rs || 4, ts || 12)); }
  function both(fn) { fn(1); fn(-1); }
  // A side silhouette with a hole (a window in a stock), points [z, y], extruded across x, centred (Coil G's holeProfile)
  function holeProfile(pts, hole, width, ch, more) {
    var s = new THREE.Shape();
    pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    [hole].concat(more || []).forEach(function (hl) {
      var h = new THREE.Path();
      hl.forEach(function (p, i) { if (i) h.lineTo(p[0], p[1]); else h.moveTo(p[0], p[1]); });
      s.holes.push(h);
    });
    var g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * ch, bevelEnabled: ch > 0, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: 1 });
    g.translate(0, 0, -(width - 2 * ch) / 2);
    g = g.index ? g.toNonIndexed() : g;
    var pos = g.attributes.position, i;
    for (i = 0; i < pos.count; i++) { var x = pos.getX(i); pos.setXYZ(i, pos.getZ(i), pos.getY(i), x); }
    for (i = 0; i < pos.count; i += 3) {
      var ax = pos.getX(i + 1), ay = pos.getY(i + 1), az = pos.getZ(i + 1);
      pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)); pos.setXYZ(i + 2, ax, ay, az);
    }
    return g;
  }
  // A side silhouette with several see-through holes (each [z, y] list), extruded across x, centred
  function holes(pts, list, width, ch) {
    var g = holeProfile(pts, list[0], width, ch, list.slice(1));
    return g;
  }
  // A flat dark shape on a side face (a cut-out read as a hole): outline [z, y], x = the face (both sides)
  function cut(b, pv, x, pts) { both(function (s) { b.add(pv, 'polymer', HOLE, K.profile(pts, 0.0008, 0), [s * (x + 0.0003), 0, 0], null, { noWear: true }); }); }
  function slot(b, pv, x, y, z, h, d) { both(function (s) { b.add(pv, 'polymer', HOLE, K.box(0.0008, h, d), [s * (x + 0.0003), y, z], null, { noWear: true }); }); }
  function screw(b, pv, x, y, z, r, col) { both(function (s) { b.add(pv, 'steel', col || 'steel', K.cyl(r || 0.0021, 0.0014, 6), [s * (x + 0.0006), y, z], SIDE); }); }
  // A ribbed top rail from z0 (back) to z1 (front), its base at y; teeth every 'step'
  function rail(b, pv, kind, col, y, z0, z1, w, step) {
    var len = z0 - z1, n = Math.floor(len / step);
    b.add(pv, kind, col, K.box(w, 0.006, len, 0.0008), [0, y + 0.003, (z0 + z1) / 2]);
    for (var i = 0; i < n; i++) b.add(pv, kind, col, K.box(w + 0.003, 0.0028, step * 0.45), [0, y + 0.0062, z0 - step * 0.5 - i * step]);
  }
  // A short rail on the left side face (x = the face), centred at y, from z0 to z1
  function sideRail(b, pv, kind, col, x, y, z0, z1) {
    var len = z0 - z1, n = Math.floor(len / 0.012);
    b.add(pv, kind, col, K.box(0.005, 0.016, len, 0.0008), [-(x + 0.0025), y, (z0 + z1) / 2]);
    for (var i = 0; i < n; i++) b.add(pv, kind, col, K.box(0.0026, 0.019, 0.0055), [-(x + 0.0055), y, z0 - 0.006 - i * 0.012]);
  }
  // Grip texture: raised pads both sides of the P-9 grip outline (it leans back: z grows as y drops)
  function gripPads(b, kind, col) {
    for (var r = 0; r < 4; r++) for (var c = 0; c < 2; c++) {
      var y = -0.03 - r * 0.018, z = 0.016 + c * 0.017 + (-y) * 0.36;
      both(function (s) { b.add('root', kind, col, K.box(0.0016, 0.012, 0.011), [s * 0.0153, y, z], [-0.28, 0, 0]); });
    }
  }
  // Curved box magazine in the mag pivot: four sections, each bent 'step' further forward (look L's curve with a0 0.05,
  // step 0.17). rib(i, centre, angle) adds a section's details. Returns the base point and angle.
  function curvedMag(b, kind, col, a0, step, rib) {
    var ang = a0, my = 0.06, mz = 0;
    for (var i = 0; i < 4; i++) {
      var ln = i ? 0.045 : 0.05, cy = my - Math.cos(ang) * ln / 2, cz = mz - Math.sin(ang) * ln / 2;
      b.add('mag', kind, col, K.box(0.024, ln + 0.002, 0.044, 0.0025), [0, cy, cz], [ang, 0, 0]);
      if (rib) rib(i, [cy, cz], ang);
      my -= Math.cos(ang) * ln; mz -= Math.sin(ang) * ln; ang += step;
    }
    return { y: my, z: mz, ang: ang - step };
  }
  function lower(b, gripKind, gripCol, guardKind, guardCol) {
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', 'steel', K.profile(TRIG, 0.006, 0.001));
    b.add('root', gripKind, gripCol, K.profile(GRIP, 0.03, 0.004));
    b.add('root', guardKind, guardCol, K.box(0.012, 0.006, 0.07, 0.0015), [0, -0.038, -0.045]);
    b.add('root', guardKind, guardCol, K.box(0.012, 0.04, 0.008, 0.0015), [0, -0.02, -0.08]);
  }
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }

  // =====================================================================================================
  // M. Black and Tan (picture 1's modern AK; picture 2's contrast in tan)
  // Receiver 0.034 wide (z 0.05 to -0.2, y 0.005 to 0.055); top cover to 0.068; one rail from z 0.045 to -0.385 (top 0.075);
  // handguard 0.046 wide (z -0.2 to -0.385, y 0.008 to 0.068); gas block and front sight at z -0.4; flash hider to z -0.6.
  function optionM() {
    var b = K.builder(), Bk = 'carbBlack', Tn = 'carbTan', i;
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', [0, -0.05, -0.105]);
    b.pivot('muzzle', 'root', [0, Y, -0.6]);
    lower(b, 'plastic', Tn, 'steel', Bk);
    b.add('root', 'plastic', Tn, K.box(0.026, 0.008, 0.03, 0.002), [0, -0.105, 0.048], [-0.05, 0, 0]);     // grip base cap
    // Stamped receiver: the box, a pressed magwell dimple, rivets, the trunnion, the ejection port
    b.add('root', 'steel', Bk, K.box(0.034, 0.05, 0.25, 0.003), [0, 0.03, -0.075]);
    b.add('root', 'steel', Bk, K.box(0.0352, 0.016, 0.06, 0.003), [0, 0.016, -0.09]);                    // the dimple's raised rim
    slot(b, 'root', 0.0176, 0.016, -0.09, 0.008, 0.046);
    [[0.02, 0.02], [0.02, -0.15], [0.034, -0.16], [0.014, -0.17], [0.034, 0.03], [0.012, -0.03]].forEach(function (p) { screw(b, 'root', 0.017, p[0], p[1], 0.0022, Bk); });
    slot(b, 'root', 0.017, 0.03, -0.185, 0.034, 0.0008);                                                    // trunnion seam
    slot(b, 'root', 0.017, 0.007, -0.075, 0.0008, 0.24);                                                     // lower seam
    b.add('root', 'polymer', HOLE, K.box(0.0015, 0.012, 0.05), [0.0175, 0.044, -0.06], null, { noWear: true }); // ejection port (right)
    // The AK side-mount dovetail on the left (steel), its two bolts
    b.add('root', 'steel', 'steel', K.box(0.004, 0.012, 0.11, 0.001), [-0.0189, 0.036, -0.085]);
    b.add('root', 'steel', Bk, K.box(0.002, 0.005, 0.1), [-0.0211, 0.036, -0.085], null, { noWear: true });
    [-0.045, -0.125].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.0028, 0.002, 6), [-0.0218, 0.036, z], SIDE); });
    // Railed top cover (dust cover), its rear lug and the long rail on top
    b.add('root', 'steel', Bk, K.profile([[0.052, 0.055], [0.052, 0.068], [-0.2, 0.068], [-0.2, 0.055]], 0.03, 0.003));
    b.add('root', 'steel', Bk, K.box(0.024, 0.01, 0.014, 0.002), [0, 0.06, 0.054]);
    rail(b, 'root', 'steel', Bk, 0.068, 0.045, -0.385, 0.017, 0.016);
    // Extended safety lever (right) with its finger shelf, the selector marks
    b.add('root', 'steel', Bk, K.box(0.003, 0.009, 0.08, 0.001), [0.0185, 0.043, -0.04], [0.1, 0, 0]);
    b.add('root', 'steel', Bk, K.box(0.008, 0.004, 0.012, 0.001), [0.022, 0.034, -0.004]);
    for (i = 0; i < 3; i++) b.add('root', 'paint', Tn, K.box(0.0006, 0.0015, 0.004), [0.0175, 0.052, -0.004 - i * 0.012], null, { noWear: true });
    // Charging handle (right; snaps back on each shot)
    b.add('slide', 'steel', 'steel', K.box(0.006, 0.006, 0.03, 0.001), [0.019, 0.05, -0.115]);
    b.add('slide', 'steel', Bk, K.cyl(0.0065, 0.016, 8), [0.027, 0.05, -0.13], SIDE);
    // Skeleton handguard: one moulded piece with see-through windows (the barrel and gas tube show inside), M-LOK slots on
    // the lower band, a side rail on the left front, a tan ladder cover on the left rear, a tan handstop under the front
    var win = [], wz = -0.212;
    for (i = 0; i < 5; i++) { // alternating triangles, then the bottom row of slots, all in one hole list (holeProfile takes one hole: chained below)
      var up = i % 2 === 0, z0 = wz - i * 0.03;
      win.push(up ? [[z0, 0.03], [z0 - 0.026, 0.03], [z0 - 0.013, 0.058]] : [[z0 + 0.002, 0.058], [z0 - 0.011, 0.032], [z0 - 0.024, 0.058]]);
    }
    var hgOut = [[-0.2, 0.068], [-0.2, 0.004], [-0.366, 0.004], [-0.388, 0.02], [-0.388, 0.068]];
    b.add('root', 'plastic', 'carbBlack2', holes(hgOut, win, 0.046, 0.003));
    b.add('root', 'steel', 'steel', K.box(0.049, 0.066, 0.006, 0.002), [0, 0.036, -0.203]);              // steel collar at the trunnion
    b.add('root', 'steel', Bk, K.cyl(0.0085, 0.19, 8), [0, 0.06, -0.3]);                                 // gas tube (seen in the windows)
    [-0.33, -0.36].forEach(function (z) { slot(b, 'root', 0.023, 0.016, z, 0.007, 0.024); });            // M-LOK slots (right; the left ones under the rail)
    [-0.232, -0.262, -0.292].forEach(function (z) { slot(b, 'root', 0.023, 0.016, z, 0.007, 0.024); });
    both(function (s) { b.add('root', 'polymer', HOLE, K.box(0.03, 0.0008, 0.024), [0, 0.0037, -0.24 - (s + 1) * 0.03], null, { noWear: true }); }); // under the guard
    sideRail(b, 'root', 'steel', Bk, 0.023, 0.022, -0.3, -0.372);
    b.add('root', 'plastic', Tn, K.box(0.004, 0.02, 0.078, 0.0012), [-0.025, 0.017, -0.255]);               // tan ladder cover
    for (i = 0; i < 6; i++) b.add('root', 'plastic', Tn, K.box(0.0016, 0.022, 0.004), [-0.0272, 0.017, -0.222 - i * 0.013]);
    b.add('root', 'plastic', Tn, K.profile([[-0.352, 0.006], [-0.378, 0.006], [-0.378, -0.006], [-0.364, -0.016]], 0.03, 0.002)); // handstop
    screw(b, 'root', 0.023, 0.062, -0.212, 0.0022, 'steel'); screw(b, 'root', 0.023, 0.062, -0.378, 0.0022, 'steel');
    // Gas block and the AK front sight on it: base, hooded post (the sight line at 0.112)
    b.add('root', 'steel', Bk, K.box(0.024, 0.05, 0.03, 0.003), [0, 0.05, -0.402]);
    b.add('root', 'steel', Bk, K.box(0.014, 0.02, 0.014, 0.002), [0, 0.085, -0.405]);
    both(function (s) { b.add('root', 'steel', Bk, K.box(0.003, 0.022, 0.012, 0.0008), [s * 0.0085, 0.1, -0.405]); });
    b.add('root', 'steel', Bk, K.box(0.003, 0.018, 0.003, 0.0005), [0, TOP - 0.009, -0.405]);
    b.add('root', 'steel', 'steel', K.cyl(0.003, 0.03, 6), [0, 0.065, -0.402], SIDE);                    // cross pin
    // Barrel, thread collar, prong flash hider
    b.add('root', 'steel', Bk, K.cyl(0.0095, 0.345, 8), [0, Y, -0.3725]);
    b.add('root', 'steel', 'steel', K.cyl(0.0115, 0.008, 10), [0, Y, -0.548]);
    b.add('root', 'steel', Bk, K.cyl(0.0135, 0.05, 10), [0, Y, -0.575]);
    b.add('root', 'steel', Bk, K.cyl(0.0145, 0.01, 10), [0, Y, -0.555]);
    for (i = 0; i < 3; i++) b.add('root', 'polymer', HOLE, K.box(0.0276, 0.0026, 0.03), [0, Y, -0.584], [0, 0, i * PI / 3], { noWear: true });
    b.add('root', 'polymer', HOLE, K.cyl(0.0062, 0.003, 8), [0, Y, -0.6], null, { noWear: true });
    // Rear sight: a folding aperture on the rail's back end (the sight line at 0.112)
    b.add('root', 'steel', Bk, K.box(0.02, 0.012, 0.016, 0.002), [0, 0.081, 0.034]);
    both(function (s) { b.add('root', 'steel', Bk, K.box(0.004, 0.022, 0.008, 0.001), [s * 0.0065, 0.098, 0.034]); });
    b.add('root', 'steel', Bk, K.box(0.016, 0.003, 0.004), [0, 0.087, 0.034]);
    // Magazine: tan polymer, the AK curve (look L's numbers, so the Mag mounts match), waffle panels, a black base plate
    var mb = curvedMag(b, 'plastic', Tn, 0.05, 0.17, function (i, c, a) {
      b.add('mag', 'plastic', Tn, K.box(0.0255, 0.004, 0.03, 0.001), [0, c[0], c[1] - Math.cos(a) * 0.004], [a, 0, 0]);   // front spine
      if (i < 2) return;
      [-0.009, 0.009].forEach(function (d) { both(function (s) {
        b.add('mag', 'plastic', Tn, K.box(0.0012, 0.014, 0.014, 0.0004), [s * 0.0124, c[0] + Math.sin(a) * d, c[1] - Math.cos(a) * d], [a, 0, 0]);
      }); });
    });
    b.add('mag', 'plastic', Bk, K.box(0.028, 0.008, 0.05, 0.002), [0, mb.y - 0.002, mb.z], [mb.ang, 0, 0]);
    // Stock (its own pivot: a Stock attachment hides it): adapter, castle nut, buffer tube, tan stock with a window,
    // a black rubber butt pad, a QD socket
    b.pivot('stock', 'root', [0, 0, 0]);
    b.add('stock', 'steel', Bk, K.box(0.03, 0.048, 0.034, 0.003), [0, 0.03, 0.067]);
    b.add('stock', 'steel', Bk, K.cyl(0.0175, 0.008, 10), [0, 0.03, 0.088]);
    for (i = 0; i < 4; i++) b.add('stock', 'steel', Bk, K.box(0.004, 0.004, 0.009), [Math.cos(i * PI / 2 + PI / 4) * 0.017, 0.03 + Math.sin(i * PI / 2 + PI / 4) * 0.017, 0.088]);
    b.add('stock', 'steel', Bk, K.cyl(0.0145, 0.2, 10), [0, 0.03, 0.19]);
    b.add('stock', 'plastic', Tn, holeProfile(
      [[0.165, 0.05], [0.165, 0.012], [0.2, 0.0], [0.285, -0.06], [0.3, -0.088], [0.335, -0.088], [0.335, 0.05], [0.315, 0.054], [0.2, 0.054]],
      [[0.225, 0.008], [0.305, 0.008], [0.314, -0.002], [0.314, -0.062], [0.302, -0.068]], 0.036, 0.004));
    b.add('stock', 'plastic', Tn, K.box(0.012, 0.012, 0.03, 0.002), [0, 0.006, 0.18]);                    // adjustment latch housing
    b.add('stock', 'steel', Bk, K.box(0.006, 0.006, 0.02, 0.001), [0, -0.002, 0.18]);                    // its lever
    b.add('stock', 'polymer', 'polymer', K.box(0.038, 0.144, 0.014, 0.004), [0, -0.017, 0.342]);
    for (i = 0; i < 5; i++) b.add('stock', 'polymer', 'polymer', K.box(0.0385, 0.002, 0.0145), [0, -0.075 + i * 0.026, 0.342], null, { noWear: true });
    b.add('stock', 'steel', Bk, K.cyl(0.006, 0.0386, 8), [0, -0.07, 0.312], SIDE);                         // QD sling socket
    both(function (s) { b.add('stock', 'polymer', HOLE, K.cyl(0.0034, 0.0006, 8), [s * 0.0196, -0.07, 0.312], SIDE, { noWear: true }); });
    return finish(b, 'carbine-M');
  }

  // =====================================================================================================
  // N. Midnight and Bone (picture 3's boxy carbine; picture 2's colours)
  // Lower 0.036 wide (z 0.06 to -0.17); bone upper 0.042 wide (z 0.06 to -0.29, y 0.03 to 0.086); navy front block 0.046 wide
  // (z -0.17 to -0.445, y 0 to 0.086); one rail z 0.05 to -0.435 (top 0.093); compensator to z -0.562.
  function optionN() {
    var b = K.builder(), Nv = 'carbNavy', Bn = 'carbBone', Tl = 'carbTeal', i;
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', [0, -0.05, -0.105]);
    b.pivot('muzzle', 'root', [0, Y, -0.562]);
    lower(b, 'polymer', Nv, 'plastic', Bn);
    gripPads(b, 'polymer', Nv);
    b.add('root', 'plastic', Bn, K.box(0.006, 0.07, 0.012, 0.002), [0, -0.05, 0.062], [-0.36, 0, 0]);   // bone back strap
    // Lower receiver with its flared magwell
    b.add('root', 'plastic', Nv, K.profile([[0.06, 0.032], [0.06, 0.0], [0.03, -0.004], [-0.07, -0.004], [-0.075, -0.03], [-0.138, -0.03], [-0.142, -0.004], [-0.17, 0.004], [-0.17, 0.032]], 0.036, 0.003));
    b.add('root', 'plastic', Nv, K.box(0.04, 0.006, 0.07, 0.002), [0, -0.029, -0.106]);                  // magwell lip
    b.add('root', 'steel', Tl, K.box(0.004, 0.012, 0.01, 0.001), [-0.0195, 0.012, -0.06]);               // bolt catch (left)
    screw(b, 'root', 0.018, 0.016, 0.03, 0.0022, Nv); screw(b, 'root', 0.018, 0.016, -0.15, 0.0022, Nv);
    // Selector (both sides, teal), its marks
    both(function (s) { b.add('root', 'steel', Tl, K.box(0.003, 0.005, 0.02, 0.001), [s * 0.0195, 0.018, 0.012], [-0.5, 0, 0]); });
    both(function (s) { b.add('root', 'steel', Tl, K.cyl(0.004, 0.003, 8), [s * 0.019, 0.018, 0.005], SIDE); });
    // Bone upper: a long box with a chamfered front top, a dark channel along each side, navy bands with bolts
    b.add('root', 'plastic', Bn, K.profile([[0.06, 0.086], [0.06, 0.032], [-0.29, 0.032], [-0.29, 0.076], [-0.28, 0.086]], 0.042, 0.003));
    slot(b, 'root', 0.021, 0.074, -0.1, 0.005, 0.3);
    b.add('root', 'plastic', Nv, K.box(0.044, 0.058, 0.008, 0.002), [0, 0.06, 0.062]);                  // navy end plate (dark under the rear sight when aiming)
    slot(b, 'root', 0.021, 0.04, 0.03, 0.0008, 0.05);
    [-0.15, -0.222].forEach(function (z) {
      b.add('root', 'plastic', Nv, K.box(0.0465, 0.058, 0.02, 0.002), [0, 0.058, z]);
      screw(b, 'root', 0.0233, 0.074, z, 0.0026, 'steel'); screw(b, 'root', 0.0233, 0.042, z, 0.0026, 'steel');
    });
    // A raised navy panel along the upper's lower side (picture 3's dark band), screws, a seam above it
    b.add('root', 'plastic', Nv, K.box(0.0455, 0.018, 0.16, 0.002), [0, 0.042, -0.01]);
    [0.06, -0.08].forEach(function (z) { screw(b, 'root', 0.0228, 0.042, z, 0.0022, 'steel'); });
    for (i = 0; i < 5; i++) slot(b, 'root', 0.0228, 0.042, 0.035 - i * 0.022, 0.009, 0.004);
    slot(b, 'root', 0.021, 0.058, -0.075, 0.0008, 0.13);
    b.add('root', 'polymer', HOLE, K.box(0.0015, 0.014, 0.046), [0.021, 0.05, -0.02], null, { noWear: true }); // ejection port (right)
    b.add('root', 'plastic', Nv, K.box(0.003, 0.004, 0.05), [0.0225, 0.0415, -0.02]);                    // port cover hinge
    // Charging handle (right, a lever at the upper's front; snaps back on each shot)
    b.add('slide', 'plastic', Nv, K.box(0.006, 0.01, 0.034, 0.002), [0.024, 0.06, -0.1]);
    b.add('slide', 'steel', 'steel', K.box(0.012, 0.012, 0.008, 0.002), [0.03, 0.062, -0.118]);
    // Navy handguard under the upper (the left hand holds it): vent slots, a QD socket
    b.add('root', 'plastic', Nv, K.box(0.044, 0.034, 0.12, 0.003), [0, 0.016, -0.23]);
    for (i = 0; i < 4; i++) slot(b, 'root', 0.022, 0.014, -0.19 - i * 0.025, 0.014, 0.008);
    // Front block: navy, chamfered nose, a grille each side, a bone top panel, a side rail on the left
    b.add('root', 'plastic', Nv, K.profile([[-0.29, 0.088], [-0.29, 0.0], [-0.42, 0.0], [-0.445, 0.02], [-0.445, 0.074], [-0.432, 0.088]], 0.046, 0.003));
    b.add('root', 'plastic', Bn, K.box(0.048, 0.012, 0.09, 0.002), [0, 0.075, -0.34]);
    slot(b, 'root', 0.023, 0.03, -0.395, 0.034, 0.05);
    both(function (s) { for (var k = 0; k < 4; k++) b.add('root', 'steel', 'steel', K.box(0.0014, 0.0022, 0.048), [s * 0.0236, 0.018 + k * 0.008, -0.395], null, { noWear: true }); });
    sideRail(b, 'root', 'steel', Nv, 0.023, 0.04, -0.3, -0.36);
    screw(b, 'root', 0.023, 0.012, -0.3, 0.0024, 'steel'); screw(b, 'root', 0.023, 0.012, -0.43, 0.0024, 'steel');
    // The full-length rail (upper and front block), rear and front sights on it (the sight line at 0.112)
    rail(b, 'root', 'steel', Nv, 0.086, 0.05, -0.435, 0.018, 0.016);
    b.add('root', 'steel', Nv, K.box(0.02, 0.008, 0.016, 0.002), [0, 0.097, 0.04]);
    both(function (s) { b.add('root', 'steel', Nv, K.box(0.004, 0.016, 0.008, 0.001), [s * 0.0065, 0.104, 0.04]); });
    b.add('root', 'steel', Nv, K.box(0.016, 0.008, 0.016, 0.002), [0, 0.097, -0.425]);
    both(function (s) { b.add('root', 'steel', Nv, K.box(0.003, 0.016, 0.01, 0.0008), [s * 0.0075, 0.104, -0.425]); });
    b.add('root', 'steel', Nv, K.box(0.003, 0.014, 0.003, 0.0005), [0, TOP - 0.007, -0.425]);
    // Barrel stub and the squared compensator: ports, a teal ring at its back
    b.add('root', 'steel', Nv, K.cyl(0.009, 0.04, 8), [0, Y, -0.46]);
    b.add('root', 'steel', Tl, K.cyl(0.0112, 0.005, 10), [0, Y, -0.48]);
    b.add('root', 'steel', Nv, K.box(0.029, 0.029, 0.08, 0.003), [0, Y, -0.522]);
    b.add('root', 'steel', 'steel', K.box(0.031, 0.031, 0.005, 0.0012), [0, Y, -0.485]);
    both(function (s) { [-0.5, -0.518, -0.536, -0.552].forEach(function (z) { b.add('root', 'polymer', HOLE, K.box(0.0008, 0.016, 0.008), [s * 0.0148, Y, z], null, { noWear: true }); }); });
    [-0.505, -0.525, -0.545].forEach(function (z) { b.add('root', 'polymer', HOLE, K.box(0.012, 0.0008, 0.01), [0, Y + 0.0148, z], null, { noWear: true }); });
    b.add('root', 'polymer', HOLE, K.cyl(0.0065, 0.003, 8), [0, Y, -0.5615], null, { noWear: true });
    // Magazine: bone, a gentler curve, moulded ribs, a navy base plate
    var mb = curvedMag(b, 'plastic', Bn, 0.03, 0.1, function (i, c, a) {
      if (i === 0) return;
      [-0.012, 0.008].forEach(function (d) { b.add('mag', 'plastic', Bn, K.box(0.0262, 0.0035, 0.046, 0.0008), [0, c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d], [a, 0, 0]); });
    });
    b.add('mag', 'plastic', Nv, K.box(0.028, 0.008, 0.05, 0.002), [0, mb.y - 0.002, mb.z], [mb.ang, 0, 0]);
    // Triangle stock (its own pivot: a Stock attachment hides it): bone, a big triangle window and a slot, black rubber
    // cheek strip and butt pad
    b.pivot('stock', 'root', [0, 0, 0]);
    b.add('stock', 'plastic', Bn, holeProfile(
      [[0.06, 0.058], [0.06, 0.0], [0.09, -0.012], [0.29, -0.088], [0.334, -0.088], [0.334, 0.05], [0.1, 0.056]],
      [[0.125, 0.03], [0.3, 0.03], [0.3, -0.055]], 0.034, 0.004));
    slot(b, 'stock', 0.017, -0.058, 0.235, 0.004, 0.06);
    b.add('stock', 'polymer', 'polymer', K.box(0.032, 0.005, 0.27, 0.002), [0, 0.0555, 0.198], [-0.022, 0, 0]);
    b.add('stock', 'polymer', 'polymer', K.box(0.036, 0.148, 0.016, 0.004), [0, -0.017, 0.342]);
    for (i = 0; i < 5; i++) b.add('stock', 'polymer', 'polymer', K.box(0.0365, 0.002, 0.0165), [0, -0.075 + i * 0.026, 0.342], null, { noWear: true });
    screw(b, 'stock', 0.017, 0.044, 0.075, 0.0024, 'steel'); screw(b, 'stock', 0.017, 0.006, 0.075, 0.0024, 'steel');
    return finish(b, 'carbine-N');
  }

  // =====================================================================================================
  // P and Q: a regular AK (2026-11-21, Laurent: "I like the colour scheme of Carbine M, but let's make it look even more like a
  // regular AK. make a version with the colour scheme on the last picture. in either case, no wood"). His pictures 1 to 5: a
  // classic AK (stamped receiver, arched dust cover, rear sight leaf on the front trunnion, upper handguard over the gas tube,
  // ribbed lower handguard with a retaining band, gas block and front sight base with a hooded post, cleaning rod, muzzle
  // brake, curved ribbed magazine, fixed stock with a groove); picture 6's colours: black body, light grey dust cover and
  // handguards, black grip, magazine and stock. Look L's measurements (bore, sight line, magazine curve, handguard, stock),
  // so the hands, reload and attachment mounts are look L's.
  // c: { body, dust, hg, grip, mag, magBase, stock } each [kind, colour]
  function regularAK(name, c) {
    var b = K.builder(), Bk = 'carbBlack', i;
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', [0, -0.05, -0.105]);
    b.pivot('muzzle', 'root', [0, Y, -0.6]);
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', 'steel', K.profile(TRIG, 0.006, 0.001));
    function add(pv, k, geo, p, r, o) { b.add(pv, k[0], k[1], geo, p || null, r || null, o); }
    // ---- Stamped receiver: the box, trunnion blocks, rivets, the magwell dimple, trigger pins ----
    add('root', c.body, K.box(0.044, 0.052, 0.25, 0.004), [0, 0.029, -0.075]);
    add('root', c.body, K.box(0.0456, 0.044, 0.03, 0.003), [0, 0.031, -0.186]);                 // front trunnion
    add('root', c.body, K.box(0.0456, 0.036, 0.026, 0.003), [0, 0.026, 0.036]);                 // rear trunnion
    [[0.042, -0.176], [0.02, -0.176], [0.031, -0.196], [0.036, 0.03], [0.016, 0.03], [0.026, 0.044], [0.012, -0.12], [0.012, -0.085]].forEach(function (p) { screw(b, 'root', 0.0228, p[0], p[1], 0.0021, Bk); });
    slot(b, 'root', 0.022, 0.043, -0.103, 0.01, 0.036);                                          // magwell dimple
    [-0.032, -0.008].forEach(function (z) { screw(b, 'root', 0.022, 0.018, z, 0.0024, 'steel'); }); // trigger and hammer pins
    slot(b, 'root', 0.022, 0.006, -0.075, 0.0008, 0.24);
    // the side dovetail (left), as on the AK-74: an optic mount for the side
    add('root', c.body, K.box(0.004, 0.013, 0.1, 0.001), [-0.0239, 0.036, -0.07]);
    b.add('root', 'polymer', HOLE, K.box(0.0008, 0.005, 0.094), [-0.0262, 0.036, -0.07], null, { noWear: true });
    // ---- Dust cover: arched, a narrowing rear end, the recoil spring button, cross ribs ----
    add('root', c.dust, K.cyl(0.0216, 0.205, 14), [0, 0.056, -0.0675]);
    add('root', c.dust, K.cyl(0.019, 0.016, 14, 0.0216), [0, 0.056, 0.043]);
    b.add('root', 'steel', 'steel', K.cyl(0.0055, 0.008, 8), [0, 0.06, 0.054]);
    for (i = 0; i < 3; i++) add('root', c.dust, K.box(0.034, 0.003, 0.005, 0.001), [0, 0.0765, 0.026 - i * 0.011]);
    // ---- Safety lever (right, long, with a finger tab), charging handle on the bolt carrier ----
    add('root', c.body, K.box(0.003, 0.011, 0.088, 0.001), [0.0236, 0.044, -0.04], [0.1, 0, 0]);
    add('root', c.body, K.box(0.007, 0.004, 0.012, 0.001), [0.026, 0.036, 0.004]);
    b.add('slide', 'steel', 'steel', K.box(0.006, 0.007, 0.042, 0.001), [0.024, 0.047, -0.11]);
    b.add('slide', 'steel', 'steel', K.cyl(0.0075, 0.016, 8), [0.032, 0.047, -0.132], SIDE);
    b.add('root', 'polymer', HOLE, K.box(0.0015, 0.013, 0.054), [0.0225, 0.044, -0.065], null, { noWear: true }); // ejection port
    // ---- Rear sight on the front trunnion: a sloped block, the leaf and its slider, the notch (top at 0.112) ----
    // its own pivot 'rearSight' (2026-11-22, Laurent): the GDS, Hoverdot and Apex mount here and hide it (CONFIG.attachments.mounts.carbine P, Q)
    b.pivot('rearSight', 'root', [0, 0, 0]);
    add('rearSight', c.body, K.profile([[-0.145, 0.058], [-0.145, 0.07], [-0.162, 0.089], [-0.202, 0.091], [-0.202, 0.058]], 0.032, 0.003));
    add('rearSight', c.body, K.box(0.02, 0.004, 0.052, 0.001), [0, 0.094, -0.168], [-0.06, 0, 0]);
    add('rearSight', c.body, K.box(0.026, 0.008, 0.01, 0.0015), [0, 0.096, -0.18]);
    both(function (s) { add('rearSight', c.body, K.box(0.005, 0.014, 0.008, 0.001), [s * 0.0055, 0.105, -0.147]); });
    // ---- Gas tube, upper handguard over it (vents, two ridges), the tube lock lever (right) ----
    add('root', c.body, K.cyl(0.0125, 0.31, 10), [0, 0.072, -0.36]);
    add('root', c.hg, K.box(0.04, 0.03, 0.158, 0.01), [0, 0.075, -0.282]);
    both(function (s) { add('root', c.hg, K.box(0.003, 0.003, 0.14), [s * 0.0095, 0.0905, -0.282]); });
    for (i = 0; i < 3; i++) slot(b, 'root', 0.02, 0.074, -0.24 - i * 0.032, 0.007, 0.018);
    [-0.375, -0.39].forEach(function (z) { slot(b, 'root', 0.0125, 0.072, z, 0.005, 0.005); });   // gas tube vents
    add('root', c.body, K.box(0.006, 0.01, 0.014, 0.001), [0.0175, 0.066, -0.206]);
    // ---- Lower handguard: ribbed, a palm lip at the front, a retaining band, the retainer lever (right) ----
    add('root', c.hg, K.profile([[-0.2, 0.06], [-0.2, 0.014], [-0.215, 0.006], [-0.36, 0.006], [-0.37, 0.0], [-0.385, 0.004], [-0.385, 0.06]], 0.05, 0.006));
    [0.022, 0.04].forEach(function (y) { add('root', c.hg, K.box(0.0516, 0.004, 0.13, 0.0012), [0, y, -0.288]); });
    add('root', c.body, K.box(0.0526, 0.062, 0.008, 0.002), [0, 0.033, -0.389]);
    add('root', c.body, K.box(0.0526, 0.058, 0.006, 0.002), [0, 0.033, -0.203]);
    add('root', c.body, K.box(0.004, 0.008, 0.02, 0.001), [0.0275, 0.03, -0.203]);
    // ---- Barrel, cleaning rod, gas block with its sling loop, front sight base and hooded post, bayonet lug ----
    add('root', c.body, K.cyl(0.0095, 0.175, 8), [0, Y, -0.4725]);
    b.add('root', 'steel', 'steel', K.cyl(0.0024, 0.15, 6), [0, 0.029, -0.462]);
    b.add('root', 'steel', 'steel', K.cyl(0.0034, 0.008, 6), [0, 0.029, -0.536]);
    add('root', c.body, K.box(0.03, 0.044, 0.026, 0.003), [0, 0.061, -0.512]);
    var lp = torus(0.0065, 0.0013, 4, 8); lp.rotateY(PI / 2); b.add('root', 'steel', Bk, lp, [-0.017, 0.05, -0.512]);
    add('root', c.body, K.profile([[-0.526, 0.034], [-0.526, 0.074], [-0.534, 0.09], [-0.548, 0.09], [-0.551, 0.034]], 0.022, 0.002));
    both(function (s) { add('root', c.body, K.box(0.0028, 0.022, 0.012, 0.0006), [s * 0.0092, 0.1, -0.541]); });
    add('root', c.body, K.box(0.003, 0.02, 0.003, 0.0005), [0, 0.102, -0.541]);
    add('root', c.body, K.box(0.01, 0.01, 0.026, 0.001), [0, 0.028, -0.539]);
    // ---- AK-74 style brake: collar, side windows, front port and a slant cut ----
    b.add('root', 'steel', 'steel', K.cyl(0.0112, 0.006, 10), [0, Y, -0.553]);
    add('root', c.body, K.cyl(0.0145, 0.048, 10), [0, Y, -0.58]);
    both(function (s) { b.add('root', 'polymer', HOLE, K.box(0.0008, 0.009, 0.012), [s * 0.0146, Y, -0.572], null, { noWear: true }); });
    b.add('root', 'polymer', HOLE, K.box(0.008, 0.0008, 0.016), [0, Y + 0.0146, -0.585], null, { noWear: true });
    b.add('root', 'polymer', HOLE, K.box(0.016, 0.0008, 0.01), [0, Y - 0.0146, -0.59], null, { noWear: true });
    b.add('root', 'polymer', HOLE, K.cyl(0.0058, 0.003, 8), [0, Y, -0.6045], null, { noWear: true });
    // ---- Pistol grip (the P-9 outline, for the right hand), its base screw; trigger guard, mag release paddle ----
    add('root', c.grip, K.profile(GRIP, 0.033, 0.005));
    b.add('root', 'steel', 'steel', K.cyl(0.003, 0.004, 6), [0, -0.105, 0.047], [PI / 2, 0, 0]);
    add('root', c.body, K.box(0.015, 0.007, 0.072, 0.002), [0, -0.038, -0.046]);
    add('root', c.body, K.box(0.015, 0.038, 0.009, 0.002), [0, -0.02, -0.08]);
    add('root', c.body, K.box(0.014, 0.004, 0.02, 0.001), [0, -0.008, -0.084], [-0.5, 0, 0]);
    // ---- Magazine: look L's curve (so the Mag mounts match), a front spine, two side ribs a section, a base plate ----
    var mb = curvedMag(b, c.mag[0], c.mag[1], 0.05, 0.17, function (i, p, a) {
      add('mag', c.mag, K.box(0.0256, 0.004, 0.03, 0.001), [0, p[0], p[1] - Math.cos(a) * 0.004], [a, 0, 0]);
      if (i === 0) return;
      [-0.014, 0.012].forEach(function (d) { add('mag', c.mag, K.box(0.0262, 0.04, 0.003, 0.0006), [0, p[0] + Math.sin(a) * d, p[1] - Math.cos(a) * d], [a, 0, 0]); });
    });
    add('mag', c.magBase, K.box(0.028, 0.008, 0.05, 0.002), [0, mb.y - 0.002, mb.z], [mb.ang, 0, 0]);
    // ---- Fixed stock (its own pivot: a Stock attachment hides it): look L's outline, the long side groove, a rubber butt
    // pad with ridges, a sling loop at the front, tang screws ----
    b.pivot('stock', 'root', [0, 0, 0]);
    add('stock', c.stock, K.profile([[0.05, 0.012], [0.05, 0.052], [0.08, 0.05], [0.325, 0.012], [0.325, -0.092], [0.29, -0.092], [0.12, -0.012], [0.09, 0.006]], 0.042, 0.005));
    both(function (s) { b.add('stock', 'polymer', HOLE, K.box(0.0008, 0.009, 0.16), [s * 0.0213, -0.004, 0.205], [0.3, 0, 0], { noWear: true }); });
    b.add('stock', 'polymer', 'polymer', K.box(0.044, 0.11, 0.012, 0.003), [0, -0.04, 0.331]);
    for (i = 0; i < 4; i++) b.add('stock', 'polymer', 'polymer', K.box(0.0445, 0.002, 0.0125), [0, -0.078 + i * 0.024, 0.331], null, { noWear: true });
    var sl = torus(0.008, 0.0016, 4, 8); sl.rotateY(PI / 2); b.add('stock', 'steel', Bk, sl, [-0.023, 0.04, 0.072]);
    b.add('stock', 'steel', Bk, K.box(0.004, 0.008, 0.012, 0.001), [-0.0215, 0.034, 0.072]);
    screw(b, 'stock', 0.021, 0.03, 0.066, 0.0024, 'steel'); screw(b, 'stock', 0.021, 0.008, 0.07, 0.0024, 'steel');
    return finish(b, name);
  }
  function optionP() {
    var T = ['plastic', 'carbTan'];
    return regularAK('carbine-P', { body: ['steel', 'carbBlack'], dust: ['steel', 'carbBlack'], hg: T, grip: T, mag: T, magBase: ['plastic', 'carbBlack'], stock: T });
  }
  function optionQ() {
    var G = ['plastic', 'carbSilver'], D = ['plastic', 'carbBlack2'];
    return regularAK('carbine-Q', { body: ['steel', 'carbBlack'], dust: G, hg: G, grip: D, mag: ['plastic', 'carbSmoke'], magBase: D, stock: D });
  }

  // ---- Left hands: under each handguard (y, half width, z of the index finger), as carbine.js's leftHand ----
  function leftHand(y, a, z) {
    return {
      grip: { top: [0, y, z], down: [0, 0, 1], along: true, fw: [0, 1, 0], hx: a, hf: a, r: a * 0.5 },
      rows: [0, 0.019, 0.037, 0.054], knuckleSide: 1, walk: 1, knuckleBack: a + 0.009 + 0.012, palm: [0.35, 1, 0],
      thumb: [[-0.03, y - 0.006, z + 0.035], [-0.031, y + 0.002, z + 0.006], [-0.027, y + 0.01, z - 0.018]], thumbUp: [-1, 0.3, 0],
      elbow: [-0.42, -0.3, z + 0.4]
    };
  }
  var LEFT = { M: leftHand(0.037, 0.023, -0.31), N: leftHand(0.027, 0.022, -0.25), P: leftHand(0.033, 0.025, -0.31), Q: leftHand(0.033, 0.025, -0.31) };
  var M = CarbineModel, mk = M.make, gr = M.grip;
  M.options.M = { name: 'M. Black and Tan', note: 'From Laurent\'s picture 1 (a modern AK) with picture 2\'s contrast in tan: black stamped receiver and skeleton handguard with triangle cut-outs, one long top rail from the rear sight to the gas block, a side rail on the left, M-LOK slots, the AK front sight, a prong flash hider; tan pistol grip, rifle-style stock with a window on a buffer tube, magazine, ladder cover and handstop.' };
  M.options.N = { name: 'N. Midnight and Bone', note: 'From Laurent\'s picture 3 (a boxy sci-fi carbine) in picture 2\'s colours: a black-navy body with a bone upper wrapped in bolted navy bands, a full-length top rail, a grilled front block with a bone top panel and a side rail, a squared ported compensator; bone triangle stock, ribbed magazine, trigger guard and back strap; small teal selector, bolt catch and compensator ring.' };
  M.options.P = { name: 'P. Classic AK, black and tan', note: 'Laurent\'s pictures 1 to 5 (a regular AK) in Carbine M\'s colours, no wood: black stamped receiver with rivets, magwell dimple and a side dovetail, arched black dust cover, rear sight leaf on the trunnion, the long safety lever and charging handle; tan upper and ribbed lower handguards, grip, ribbed magazine and fixed stock with its side groove; black gas block, hooded front sight, cleaning rod and AK-74 style brake.' };
  M.options.Q = { name: 'Q. Classic AK, two-tone', note: 'The same regular AK in the colours of Laurent\'s picture 6: black receiver, gas block, sights and brake; light grey dust cover and both handguards; black grip, stock and a smoke-black magazine.' };
  M.make = function (id) { return id === 'M' ? optionM() : id === 'N' ? optionN() : id === 'P' ? optionP() : id === 'Q' ? optionQ() : mk(id); };
  M.grip = function (id) { return LEFT[id] ? { right: P9Model.grip().right, left: LEFT[id] } : gr(id); };
})();
