// New looks from Laurent's two reference pictures (3D Assets, 2026-11-29). Code models. Viewer only until Laurent picks:
// CONFIG.weaponModels.views is unchanged, so the game still shows P-9 R and Pulse Cannon C.
//
//   P-9 T, U, V  (picture 1: a chunky two-tone yellow and white revolver-pistol, grey end caps, a long front housing split
//                by an open slot with a rod in it, the cylinder high at the back, a dark brown grip). The P-9 is a magnum
//                revolver with a swing-out cylinder (2026-11-25), so these keep the revolver's moving parts exactly as
//                p9.js builds them (crane, cylinder, rod, ch0..5, case0..5, shell, hammer, trigger, muzzle; bore y 0.03,
//                cylinder axis y 0.018, sights up to y 0.056) and change only the body round them.
//   Pulse Cannon D, E, F  (picture 2: a sage-grey energy launcher, a big black-rimmed octagonal lens at the front, a black
//                side panel box, a top rail with a camera block and a folding sight, a cloth-wrapped front handle, a
//                black-padded stock, loose cables hanging from the stock). Same holds as look C: pistol grip at the
//                origin, sight line 0.096, the Plasma Charge under the receiver in front of the guard (pivot 'mag').
//
// Load after new-weapons-c.js (uses NewWeaponsC.vGrip) and before variation-x.js.
var RefLooks20261129 = (function () {
  var K = WeaponKit, PI = Math.PI, SIDE = [0, PI / 2, 0];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }
  function round(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
  var up = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), e = new THREE.Euler();
  function rotTo(d) { q.setFromUnitVectors(up, d.clone().normalize()); e.setFromQuaternion(q); return [e.x, e.y, e.z]; }
  function rod(b, pv, kind, col, a, c, r, sides, opts) {
    var A = new THREE.Vector3().fromArray(a), C = new THREE.Vector3().fromArray(c), d = C.clone().sub(A), mid = A.clone().add(C).multiplyScalar(0.5);
    b.add(pv, kind, col, K.cyl(r, d.length(), sides || 8), mid.toArray(), rotTo(d.clone().negate()), opts);
  }
  function bent(b, pv, kind, col, pts, r, segs) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    b.add(pv, kind, col, round(new THREE.TubeGeometry(curve, segs || 8, r, 4, false)));
  }
  // a profile cut to the y band [y0, y1] (a side outline [z, y] clipped top and bottom; convex outlines only)
  function band(pts, y0, y1) {
    function clip(p, keep, at) {
      var out = [];
      for (var i = 0; i < p.length; i++) {
        var a = p[i], c = p[(i + 1) % p.length], ka = keep(a), kc = keep(c);
        if (ka) out.push(a);
        if (ka !== kc) { var t = (at - a[1]) / (c[1] - a[1]); out.push([a[0] + (c[0] - a[0]) * t, at]); }
      }
      return out;
    }
    return clip(clip(pts, function (p) { return p[1] >= y0; }, y0), function (p) { return p[1] <= y1; }, y1);
  }

  // ======================================================== P-9 T, U, V
  // The revolver's moving parts, copied from p9.js revolver() so the reload and the shot animate the same way.
  var BY = 0.03, CY = 0.018, CR0 = 0.0205, HX = -0.012, HY = CY - 0.022;
  function drum(b, o) {
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('hammer', 'root', [0, 0.026, 0.036]);
    b.pivot('crane', 'root', [HX, HY, -0.029]);
    b.pivot('cylinder', 'crane', [-HX, CY - HY, 0]);
    b.pivot('rod', 'crane', [-HX, CY - HY, 0]);
    b.pivot('muzzle', 'root', [0, BY, o.muzzleZ]);
    b.pivot('shell', 'root', [-0.03, CY, 0.03]);
    for (var c = 0; c < 6; c++) {
      var ca = c * PI / 3 + PI / 2;
      b.pivot('ch' + c, 'cylinder', [0, 0, 0]);
      b.pivot('case' + c, 'cylinder', [Math.cos(ca) * 0.012, Math.sin(ca) * 0.012, 0.0002]);
    }
    b.add('trigger', 'steel', o.trig || 'steel', K.profile(TRIG, 0.006, 0.001));
    // Cylinder: the picture's big rounded light grey drum (bevelled ends), a groove round its middle, or flutes
    var CR = o.CR || CR0; // loop 2 (slender looks): a thinner cylinder, the chambers where they were
    b.add('cylinder', 'steel', o.drum, K.cyl(CR, 0.034, 14), [0, 0, 0]);
    b.add('cylinder', 'steel', o.drum, K.cyl(CR - 0.003, 0.004, 14, CR), [0, 0, -0.019]);
    b.add('cylinder', 'steel', o.drum, K.cyl(CR, 0.004, 14, CR - 0.003), [0, 0, 0.019]);
    if (o.drumGroove) b.add('cylinder', 'polymer', 'polymer', K.cyl(CR + 0.0004, 0.0018, 14), [0, 0, -0.004], null, { noWear: true });
    for (var i = 0; i < 6; i++) {
      var a = i * PI / 3 + PI / 2, cx = Math.cos(a) * 0.012, cy = Math.sin(a) * 0.012;
      b.add('cylinder', 'polymer', 'polymer', K.cyl(0.0045, 0.002, 8), [cx, cy, -0.0212], null, { noWear: true });
      b.add('ch' + i, 'steel', 'brass', K.cyl(0.0052, 0.002, 8), [cx, cy, 0.0212], null, { noWear: true });
      if (o.flutes) { var fa = a + PI / 6; b.add('cylinder', 'polymer', 'polymer', K.box(0.004, 0.003, 0.024), [Math.cos(fa) * (CR - 0.0008), Math.sin(fa) * (CR - 0.0008), -0.003], [0, 0, fa + PI / 2], { noWear: true }); }
    }
    // Crane arm and hinge barrel, ejector rod and star (as p9.js)
    var YL = Math.sqrt(HX * HX + (CY - HY) * (CY - HY)), YA = Math.atan2(CY - HY, -HX);
    b.add('crane', 'steel', o.metal, K.box(YL + 0.008, 0.009, 0.005, 0.0015), [-HX / 2, (CY - HY) / 2, -0.0235], [0, 0, YA]);
    b.add('crane', 'steel', o.metal, K.cyl(0.0032, 0.03, 8), [0, 0, -0.012]);
    b.add('rod', 'steel', 'steel', K.cyl(0.0024, 0.036, 6), [0, 0, -0.039]);
    b.add('rod', 'steel', o.metal, K.cyl(0.0034, 0.005, 8), [0, 0, -0.058]);
    b.add('rod', 'steel', 'steel', K.cyl(0.0085, 0.0015, 6), [0, 0, 0.0212]);
    // Hammer: a short spur in the end cap's grey
    b.add('hammer', 'steel', o.metal, K.profile([[0.0, 0.0], [0.0, 0.016], [0.01, 0.022], [0.018, 0.02], [0.014, 0.014], [0.007, 0.0]], 0.009, 0.001));
    // Loose round and spent cases (hidden until the reload shows them)
    b.add('shell', 'steel', 'brass', K.cyl(0.0048, 0.034, 8), [0, 0, 0.004]);
    b.add('shell', 'steel', 'brass', K.cyl(0.0056, 0.002, 8), [0, 0, 0.021]);
    b.add('shell', 'steel', 'slide', K.cyl(0.0045, 0.008, 8, 0.002), [0, 0, -0.016]);
    for (var k = 0; k < 6; k++) {
      b.add('case' + k, 'steel', 'brass', K.cyl(0.0048, 0.034, 8), [0, 0, 0.004]);
      b.add('case' + k, 'steel', 'brass', K.cyl(0.0056, 0.002, 8), [0, 0, 0.021]);
      b.add('case' + k, 'polymer', 'polymer', K.cyl(0.0036, 0.002, 8), [0, 0, -0.0125], null, { noWear: true });
    }
  }
  function drumDone(b, name) {
    var g = finish(b, name);
    g.userData.parts.shell.visible = false;
    for (var e2 = 0; e2 < 6; e2++) g.userData.parts['case' + e2].visible = false;
    g.userData.chambers = { n: 6, first: PI / 2, axisY: CY, r: 0.012 };
    return g;
  }

  // The body round the drum. o: muzzleZ, body (main colour), panel (second colour), cap (end caps, sights), metal, drum,
  // grip / gripKind, split (z where the panel colour starts on the top housing; its back edge slants down and forward),
  // slotRod ('rings' a guide rod with two collars, 'spring' a recoil spring), vents, tabs (grey tabs on the lower housing).
  function p9Body(o) {
    var b = K.builder(), W = 0.032, mz = o.muzzleZ, i;
    drum(b, o);
    var bk = o.bodyKind || 'plastic';
    // Rear frame round the cylinder window: tall rounded back over the hand, the window open both sides (the cylinder swings out left)
    b.add('root', bk, o.body, K.profile([[0.044, -0.004], [0.044, 0.03], [0.036, 0.044], [0.024, 0.049], [-0.006, 0.049], [-0.006, 0.0], [-0.052, 0.0], [-0.052, 0.049], [-0.06, 0.049], [-0.06, -0.012], [-0.004, -0.012]], W, 0.004));
    b.add('root', bk, o.body, K.box(W, 0.008, 0.06, 0.003), [0, 0.045, -0.029]); // top strap over the cylinder
    b.add('root', 'steel', 'steel', K.box(0.004, 0.007, 0.01, 0.001), [-0.0168, 0.012, 0.012]); // cylinder release latch (left side)
    // Rear cap: the grey block on the back top (the picture's hammer shroud), with the rear sight notch on it (top 0.056)
    b.add('root', 'steel', o.cap, K.box(0.026, 0.01, 0.022, 0.003), [0, 0.049, 0.03]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', o.cap, K.box(0.007, 0.006, 0.008, 0.001), [s * 0.0065, 0.053, 0.028]); });
    // Front housing, two parts with an open slot between them (y 0.006 to 0.019): the top one carries the barrel (bore 0.03),
    // the bottom one hides the ejector rod's tip and the frame's rails
    var fz0 = -0.054, fz1 = mz + 0.018, flen = fz0 - fz1, fmid = (fz0 + fz1) / 2;
    var topH = [[fz0, 0.019], [fz0, 0.049], [fz1 + 0.006, 0.049], [fz1, 0.045], [fz1, 0.019]];
    var lowH = [[fz0, -0.012], [fz0, 0.006], [fz1, 0.006], [fz1, -0.01], [fz1 + 0.012, -0.016], [-0.06, -0.016]];
    b.add('root', bk, o.body, K.profile(topH, W, 0.004));
    b.add('root', bk, o.body, K.profile(lowH, W, 0.004));
    // Second colour: the picture's white over the front, its back edge slanting down and forward across both parts
    if (o.split) {
      var sz = o.split, slope = 0.55; // z moves forward 0.55 m per m down
      var P2 = [[sz, 0.0495], [fz1 + 0.006, 0.0495], [fz1 - 0.0004, 0.045], [fz1 - 0.0004, -0.01], [fz1 + 0.012, -0.0165], [sz - (0.0495 + 0.0165) * slope, -0.0165]];
      b.add('root', bk, o.panel, K.profile(band(P2, 0.0185, 0.0495), W + 0.0012, 0.003), null, null, { noWear: !!o.panelClean });
      b.add('root', bk, o.panel, K.profile(band(P2, -0.0165, 0.0065), W + 0.0012, 0.003), null, null, { noWear: !!o.panelClean });
    }
    // Inside the slot: dark lining, the slot rod (and the cylinder's ejector rod behind it)
    b.add('root', 'polymer', 'polymer', K.box(W - 0.008, 0.013, flen - 0.004), [0, 0.0125, fmid]);
    if (o.slotRod === 'spring') {
      for (i = 0; i < 12; i++) b.add('root', 'steel', 'steel', K.cyl(0.0058, 0.0028, 8), [0, 0.0125, fz0 - 0.012 - i * (flen - 0.03) / 11], [0.12, 0, 0]);
      rod(b, 'root', 'steel', 'steel', [0, 0.0125, fz0 - 0.004], [0, 0.0125, fz1 + 0.004], 0.0022, 6);
    } else {
      rod(b, 'root', 'steel', 'steel', [0, 0.0125, fz0 - 0.004], [0, 0.0125, fz1 + 0.004], 0.0042, 8);
      [0.32, 0.62].forEach(function (t) { b.add('root', 'steel', o.cap, K.cyl(0.0068, 0.008, 10), [0, 0.0125, fz0 - t * flen]); });
      b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.002, 0.006), [0.0072, 0.0125, fz0 - 0.32 * flen], null, { noWear: true }); // the collar's arrow notch
    }
    // Grey end caps over the muzzle end of both parts (the picture's bumpers), the bore and the front sight on the top one
    b.add('root', 'steel', o.cap, K.box(W + 0.004, 0.034, 0.02, 0.005), [0, 0.033, mz + 0.01]);
    b.add('root', 'steel', o.cap, K.box(W + 0.004, 0.026, 0.02, 0.005), [0, -0.005, mz + 0.01]);
    b.add('root', 'steel', o.cap, K.box(W - 0.006, 0.016, 0.008, 0.002), [0, 0.0125, mz + 0.012]); // the slot's front stop
    b.add('root', 'polymer', 'polymer', K.cyl(0.0056, 0.003, 10), [0, BY, mz + 0.0005], null, { noWear: true });
    b.add('root', 'steel', 'steel', K.cyl(0.0078, 0.0015, 10), [0, BY, mz + 0.0012]);
    b.add('root', 'steel', o.cap, K.profile([[0.0, 0.0], [0.0, 0.006], [-0.006, 0.006], [-0.014, 0.0]], 0.005, 0.0005), [0, 0.05, mz + 0.016]); // front sight, top 0.056
    // Side detail: grey tabs on the lower part (the picture's three cooling tabs), screws, vents on the top
    if (o.tabs) for (i = 0; i < o.tabs; i++) [1, -1].forEach(function (s) { b.add('root', 'steel', o.cap, K.box(0.004, 0.009, 0.012, 0.0015), [s * (W / 2 + 0.0015), -0.004, fz0 - 0.022 - i * 0.03]); });
    [[0.034, 0.01], [-0.066, 0.034], [fz1 + 0.026, -0.006]].forEach(function (p) {
      [1, -1].forEach(function (s) { b.add('root', 'steel', 'steel', K.cyl(0.0022, 0.0012, 6), [s * (W / 2 + 0.0012), p[1], p[0]], SIDE); });
    });
    if (o.vents) for (i = 0; i < 3; i++) b.add('root', 'polymer', 'polymer', K.box(0.014, 0.0012, 0.009), [0, 0.0494, -0.08 - i * 0.016], null, { noWear: true });
    if (o.stripe) [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0016, 0.05), [s * (W / 2 + 0.0008), 0.04, fmid + 0.01], null, { noWear: true }); });
    // Trigger guard (body colour), round at the front
    b.add('root', bk, o.body, K.box(0.011, 0.006, 0.05, 0.002), [0, -0.036, -0.032]);
    b.add('root', bk, o.body, K.box(0.011, 0.028, 0.007, 0.002), [0, -0.022, -0.06], [0.3, 0, 0]);
    b.add('root', bk, o.body, K.box(0.011, 0.006, 0.012, 0.002), [0, -0.031, -0.002], [0.55, 0, 0]);
    // Grip: the picture's chunky dark grip with a palm swell and a flared butt; stippled panels each side
    var G = [[0.044, 0.0], [-0.008, 0.0], [-0.006, -0.016], [0.004, -0.05], [0.012, -0.094], [0.026, -0.114], [0.066, -0.112], [0.074, -0.098], [0.062, -0.05], [0.05, 0.0]];
    b.add('root', o.gripKind, o.grip, K.profile(G, 0.034, 0.005));
    b.add('root', o.gripKind, o.grip, K.profile([[0.012, -0.09], [0.026, -0.12], [0.07, -0.118], [0.076, -0.102]], 0.036, 0.004)); // the flared butt
    [1, -1].forEach(function (s) { b.add('root', 'polymer', o.gripPanel || 'polymer', K.profile([[0.04, -0.016], [0.012, -0.016], [0.018, -0.07], [0.028, -0.096], [0.056, -0.094], [0.054, -0.05]], 0.002, 0.0005), [s * 0.0172, 0, 0]); });
    if (o.grooves) for (i = 0; i < 3; i++) b.add('root', o.gripKind, o.grip, K.box(0.035, 0.005, 0.014, 0.002), [0, -0.03 - i * 0.022, 0.0 + i * 0.004 - 0.006]);
    b.add('root', bk, o.body, K.profile([[0.05, 0.004], [0.044, 0.004], [0.064, -0.09], [0.071, -0.09]], 0.024, 0.001)); // backstrap
    return drumDone(b, o.name);
  }
  var P9_LOOKS = {
    T: { name: 'T. Hazard', note: 'Picture 1 as drawn: yellow body, the white panel over the front slanting down across both housings, light grey end caps and rear block, an open slot with a guide rod and two grey collars, three grey tabs on the lower housing, a big rounded grey cylinder with a groove, a dark brown bakelite grip.',
      o: { name: 'p9-T', muzzleZ: -0.19, body: 'p9Yellow', panel: 'p9White', cap: 'p9Cap', metal: 'p9Cap', drum: 'p9Drum', drumGroove: true, grip: 'p9Grip', gripKind: 'bakelite', gripPanel: 'p9GripDark', split: -0.1, slotRod: 'rings', tabs: 3 } },
    U: { name: 'U. Courier', note: 'The colours turned round: a white body with the yellow panel over the front, a longer front housing with three vents on top and a thin seam line along each side, a fluted cylinder, a black rubber finger-groove grip.',
      o: { name: 'p9-U', muzzleZ: -0.205, body: 'p9White', panel: 'p9Yellow', cap: 'p9Cap', metal: 'p9Cap', drum: 'p9Drum', flutes: true, grip: 'pocketBrown', gripKind: 'polymer', grooves: true, split: -0.13, slotRod: 'rings', tabs: 2, vents: true, stripe: true } },
    V: { name: 'V. Yard worn', note: 'A shorter, worn work tool: chipped mustard paint all over (no white panel), dark steel end caps, a recoil spring showing in the slot, a plain dark cylinder, a dark brown bakelite grip.',
      o: { name: 'p9-V', muzzleZ: -0.175, bodyKind: 'paint', body: 'p9Mustard', cap: 'sciDark', metal: 'sciDark', drum: 'steel', drumGroove: true, grip: 'p9Grip', gripKind: 'bakelite', gripPanel: 'p9GripDark', slotRod: 'spring', tabs: 3 } }
  };

  // ======================================================== Pulse Cannon D, E, F
  // o: body, panel (the side box), dark, lens ('oct' | 'round' | 'louvre'), lensR, lensY, top ('rail' | 'handle'), wrap (front
  // handle wrap colour or null), cables ('hang' | 'taut'), cheek, stock ('skeleton' | 'solid')
  var FG = [0, -0.032, -0.3]; // front handle: top centre (the left hand closes round it)
  function cannon(o) {
    var b = K.builder(), W = 0.05, BY = o.lensY, i, D = o.dark, nose = -0.3, lz = -0.34, L = o.lensR;
    // Lower: trigger, grip (dark, ribbed), guard
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', 'steel', K.profile(TRIG, 0.006, 0.001));
    b.add('root', 'polymer', D, K.profile(GRIP, 0.034, 0.004));
    for (i = 0; i < 4; i++) b.add('root', 'polymer', D, K.box(0.0355, 0.004, 0.01, 0.001), [0, -0.028 - i * 0.019, 0.004 + i * 0.006 + 0.004], [0.3, 0, 0]);
    b.add('root', 'polymer', D, K.box(0.012, 0.006, 0.06, 0.002), [0, -0.035, -0.036]);
    b.add('root', 'polymer', D, K.box(0.012, 0.03, 0.007, 0.002), [0, -0.021, -0.066], [0.15, 0, 0]);
    b.pivot('mag', 'root', [0, -0.012, -0.13]);
    b.pivot('muzzle', 'root', [0, BY, lz - 0.05]);
    // Receiver: one long block from the stock join to the lens, its front lower corner cut back; a seam and screws
    b.add('root', o.bodyKind || 'plastic', o.body, K.profile([[0.08, -0.012], [0.08, 0.06], [0.07, 0.074], [-0.27, 0.074], [nose, 0.068], [nose, -0.004], [-0.29, -0.016], [-0.012, -0.016], [0.044, -0.006]], W, 0.005));
    [1, -1].forEach(function (s) {
      var x = s * (W / 2 + 0.0003);
      b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0014, 0.32), [x, 0.069, -0.11], null, { noWear: true });
      [[0.07, 0.006], [0.07, 0.062], [-0.272, 0.004], [-0.272, 0.06]].forEach(function (p) { b.add('root', 'steel', 'steel', K.cyl(0.0024, 0.0012, 6), [x + s * 0.0006, p[1], p[0]], SIDE); });
      // the side box: a dark plate standing out of the side, two panels on its top half, two dot grilles below, small marks
      var bx = s * (W / 2 + 0.003), z0 = -0.05, z1 = o.boxEnd;
      b.add('root', 'paint', o.panel, K.box(0.006, 0.062, z0 - z1, 0.002), [bx, 0.034, (z0 + z1) / 2]);
      [0.3, 0.62].forEach(function (t) { b.add('root', 'paint', o.panel, K.box(0.002, 0.024, (z0 - z1) * 0.28, 0.0006), [bx + s * 0.0035, 0.052, z0 - t * (z0 - z1)]); });
      for (var gx = 0; gx < 2; gx++) for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++)
        b.add('root', 'polymer', 'polymer', K.box(0.0008, 0.0026, 0.0026), [bx + s * 0.0031, 0.012 + r * 0.006, z0 - 0.02 - gx * (z0 - z1) * 0.5 - c * 0.006], null, { noWear: true });
      [0, 1, 2].forEach(function (k) { b.add('root', 'paint', 'p9Yellow', K.box(0.0008, 0.002, 0.002), [bx + s * 0.0031, 0.03, z0 - 0.04 - k * 0.03], null, { noWear: true }); });
      b.add('root', 'paint', o.mark || 'medCream', K.box(0.0008, 0.0035, (z0 - z1) * 0.5), [bx + s * 0.0031, 0.064, (z0 + z1) / 2], null, { noWear: true }); // the maker's name strip (no letters)
    });
    // Lens housing at the front: a dark rubber rim, the glowing emitter set back, glass over it, clamps each side
    // a hollow rim of n bars round the face (n 8: the octagon, flats top and bottom), depth d, centred at z
    function rim(n, R, t, d, z, flare) {
      for (var k = 0; k < n; k++) {
        var a = k * 2 * PI / n, ap = R * Math.cos(PI / n) - t / 2 + (flare || 0) / 2;
        b.add('root', 'polymer', D, K.box(2 * R * Math.sin(PI / n) + t * 0.9, t, d, 0.002), [Math.sin(a) * ap, BY + Math.cos(a) * ap, z], [0, 0, -a]);
      }
    }
    var round16 = o.lens === 'round', n = round16 ? 16 : 8, rot = round16 ? null : [0, 0, PI / 8];
    b.add('root', 'polymer', D, K.cyl(L, 0.07, n), [0, BY, lz + 0.01], rot);                     // the housing, its face at lz - 0.025
    b.add('root', 'plasma', 'plasma', K.cyl(L - 0.012, 0.003, n), [0, BY, lz - 0.0265], rot, { noWear: true });
    rim(n, L + 0.004, 0.012, 0.018, lz - 0.033);
    if (round16) rim(n, L + 0.01, 0.008, 0.026, lz - 0.054);                                    // the hood out front
    if (o.lens === 'louvre') for (i = 0; i < 5; i++) b.add('root', 'polymer', D, K.box(2 * L * 0.8 * (i === 0 || i === 4 ? 0.8 : 1), 0.004, 0.008), [0, BY - L * 0.62 + i * L * 0.31, lz - 0.032], [0.4, 0, 0]);
    else b.add('root', 'glass', 'glass', K.cyl(L - 0.006, 0.002, n), [0, BY, lz - 0.031], rot, { noWear: true });
    [1, -1].forEach(function (s) {
      [0.4, -0.4].forEach(function (f) {
        b.add('root', 'polymer', D, K.box(0.012, 0.016, 0.03, 0.003), [s * (L * 0.94), BY + f * L, lz + 0.01]);
        b.add('root', 'steel', 'steel', K.cyl(0.0032, 0.0014, 8), [s * (L * 0.94 + 0.0066), BY + f * L, lz + 0.01], SIDE);
      });
    });
    // Top: a ribbed rail or a carry handle; the rear sight (folding blade, notch top 0.096), the front post on a riser
    if (o.top === 'handle') {
      [0.04, -0.22].forEach(function (z) { b.add('root', o.bodyKind || 'plastic', o.body, K.box(0.012, 0.012, 0.016, 0.003), [0, 0.078, z]); });
      b.add('root', 'paint', D, K.box(0.016, 0.008, 0.28, 0.003), [0, 0.084, -0.09]); // the handle bar (top 0.088, the sights stand on it)
    } else {
      b.add('root', 'steel', D, K.box(0.02, 0.006, 0.32, 0.001), [0, 0.077, -0.1]);
      for (i = 0; i < 13; i++) b.add('root', 'steel', D, K.box(0.022, 0.0025, 0.008), [0, 0.0805, 0.05 - i * 0.025]);
    }
    var st = o.top === 'handle' ? 0.088 : 0.08;
    if (st < 0.088) {
      b.add('root', 'steel', D, K.box(0.026, 0.088 - st, 0.014, 0.001), [0, (st + 0.088) / 2, 0.04]);
      b.add('root', 'steel', D, K.box(0.012, 0.088 - st, 0.012, 0.001), [0, (st + 0.088) / 2, -0.245]);
    }
    [1, -1].forEach(function (s) { b.add('root', 'steel', D, K.box(0.007, 0.008, 0.008, 0.001), [s * 0.0068, 0.092, 0.04]); });
    b.add('root', 'steel', D, K.box(0.004, 0.008, 0.006, 0.001), [0, 0.092, -0.245]);
    b.add('root', 'plasma', 'plasma', K.box(0.0018, 0.0018, 0.0018), [0, 0.0947, -0.2486], null, { noWear: true });
    // The camera block on the front left top (the picture's small lens over the muzzle), clear of the sight line
    if (o.camera) {
      b.add('root', 'polymer', D, K.box(0.022, 0.022, 0.036, 0.003), [-0.03, 0.084, -0.272]);
      b.add('root', 'steel', 'steel', K.cyl(0.0075, 0.006, 10), [-0.03, 0.084, -0.292]);
      b.add('root', 'glass', 'glass', K.cyl(0.0058, 0.002, 10), [-0.03, 0.084, -0.2955], null, { noWear: true });
    }
    // Front handle under the lens housing: a short post from the body, the grip (wrapped in cloth, or plain rubber)
    b.add('root', o.bodyKind || 'plastic', o.body, K.box(0.03, 0.02, 0.034, 0.004), [FG[0], FG[1] + 0.022, FG[2]]);
    b.add('root', 'polymer', D, K.box(0.028, 0.074, 0.028, 0.006), [FG[0], FG[1] - 0.037, FG[2]]);
    if (o.wrap) for (i = 0; i < 6; i++) b.add('root', 'cloth', o.wrap, K.box(0.031, 0.0125, 0.031, 0.004), [FG[0], FG[1] - 0.009 - i * 0.0112, FG[2]], [0, 0, (i % 2 ? 0.035 : -0.035)]);
    b.add('root', 'polymer', D, K.box(0.032, 0.008, 0.032, 0.003), [FG[0], FG[1] - 0.078, FG[2]]);
    // Stock: skeleton (top and lower bars) or a solid sloped stock; a dark cheek pad and a ribbed butt pad
    if (o.stock === 'solid') {
      b.add('root', o.bodyKind || 'plastic', o.body, K.profile([[0.07, 0.054], [0.25, 0.046], [0.25, -0.07], [0.22, -0.074], [0.07, -0.04]], 0.042, 0.005));
    } else {
      b.add('root', o.bodyKind || 'plastic', o.body, K.profile([[0.07, 0.026], [0.07, 0.052], [0.25, 0.048], [0.25, 0.024]], 0.04, 0.004));
      b.add('root', o.bodyKind || 'plastic', o.body, K.profile([[0.05, -0.04], [0.068, -0.08], [0.24, -0.07], [0.235, -0.045]], 0.034, 0.004));
      b.add('root', o.bodyKind || 'plastic', o.body, K.profile([[0.22, 0.048], [0.26, 0.048], [0.26, -0.072], [0.235, -0.072], [0.22, -0.04]], 0.038, 0.003));
    }
    if (o.cheek) b.add('root', 'polymer', D, K.profile([[0.1, 0.048], [0.1, 0.056], [0.22, 0.052], [0.22, 0.044]], 0.044, 0.003));
    b.add('root', 'polymer', D, K.box(0.046, 0.13, 0.018, 0.004), [0, -0.012, 0.268]);
    for (i = 0; i < 5; i++) b.add('root', 'polymer', D, K.box(0.048, 0.004, 0.004), [0, -0.06 + i * 0.024, 0.278], null, { noWear: true });
    // Cables: two black cables out of the bottom of the stock, hanging in a loop below the gun with frayed copper ends,
    // or one taut taped bundle along the belly into the front handle's foot
    if (o.cables === 'taut') {
      bent(b, 'root', 'polymer', 'welderHose', [[0.0, -0.05, 0.22], [0.0, -0.1, 0.16], [0.0, -0.13, 0.0], [0.0, -0.13, -0.2], [0.0, -0.118, -0.29]], 0.0055, 12);
      [0.12, -0.05, -0.2].forEach(function (z) { b.add('root', 'cloth', 'shivTape', K.cyl(0.0075, 0.014, 8), [0, -0.13, z]); });
    } else {
      [[-0.006, 0], [0.008, 0.014]].forEach(function (c, k) {
        bent(b, 'root', 'polymer', 'welderHose', [[c[0], -0.06, 0.2], [c[0] - 0.01, -0.14, 0.17 - c[1]], [c[0] - 0.02, -0.2 - c[1], 0.02], [c[0] - 0.01, -0.17, -0.15], [c[0], -0.13 + c[1], -0.22 + k * 0.03]], 0.004 - k * 0.0008, 12);
        var tip = [c[0], -0.13 + c[1], -0.22 + k * 0.03];
        rod(b, 'root', 'steel', 'wire', tip, [tip[0], tip[1] + 0.008, tip[2] - 0.014], 0.0018, 4);
      });
      b.add('root', 'polymer', D, K.box(0.02, 0.016, 0.02, 0.003), [0, -0.056, 0.205]); // the stock's cable gland
    }
    // The Plasma Charge under the receiver in front of the guard (terminal up into the body)
    b.add('root', 'steel', D, K.cyl(0.021, 0.01, 14), [0, -0.019, -0.13], [PI / 2, 0, 0]);
    K.plasmaCell(b, 'mag', [0, -0.042, 0], 0.017, 0.068);
    return finish(b, o.name);
  }
  var PC_LOOKS = {
    D: { name: 'D. Lens cannon', note: 'Picture 2 as drawn: a sage-grey body, a black side box with two panels and dot grilles, a big octagonal black rubber rim round a glowing emitter behind glass, a ribbed top rail with a folding rear sight and a camera block at the front left, a cloth-wrapped front handle, a skeleton stock with a black cheek pad, two loose cables hanging from the stock with frayed copper ends.',
      o: { name: 'pulseCannon-D', body: 'pcSage', panel: 'pcBlack', dark: 'pcBlack', lens: 'oct', lensR: 0.064, lensY: 0.02, boxEnd: -0.24, top: 'rail', camera: true, wrap: 'pcWrap', cables: 'hang', cheek: true, stock: 'skeleton' } },
    E: { name: 'E. Hooded', note: 'A rounder emitter: a round rubber hood flaring forward round the glass, a gunmetal body with the side box in sage, a carry handle over the body with the sights on it, a plain rubber front handle, a solid stock, the cables hanging as in D.',
      o: { name: 'pulseCannon-E', body: 'pcGunmetal', panel: 'pcSage', dark: 'pcBlack', lens: 'round', lensR: 0.05, lensY: 0.024, boxEnd: -0.2, top: 'handle', camera: false, wrap: null, cables: 'hang', cheek: true, stock: 'solid', mark: 'p9Yellow' } },
    F: { name: 'F. Field louvre', note: 'A field-worn take: a pale khaki body with the black side box, the octagonal rim with dark louvre slats across the glow instead of glass, the rail and camera block of D, a tape-wrapped front handle, a skeleton stock with no cheek pad, one taut cable bundle taped along the belly into the front handle.',
      o: { name: 'pulseCannon-F', body: 'pcKhaki', panel: 'pcBlack', dark: 'pcBlack', lens: 'louvre', lensR: 0.064, lensY: 0.02, boxEnd: -0.24, top: 'rail', camera: true, wrap: 'shivTape', cables: 'taut', cheek: false, stock: 'skeleton' } }
  };
  function pcGrip() { return { right: P9Model.grip().right, left: NewWeaponsC.vGrip(FG, [-0.4, -0.34, 0.02]) }; }

  // ======================================================== Loop 2 (2026-11-29, Laurent: "more slender and vertical")
  // P-9 W, Y, Z: a narrow body (2.2 to 2.4 cm across, was 3.2), a thinner cylinder (radius 1.8 cm, was 2.05), the height
  // grown downward (the sights stay at 0.056 so the aim pose still lines up): a taller slot, a deep lower housing, a long
  // upright grip. o: as p9Body plus W, CR, low (bottom of the lower housing), slotLo, hook (the lower housing drops
  // further toward the muzzle), ribs (upright grooves on the lower housing), lowColour (the lower housing in its own colour)
  function p9Slim(o) {
    var b = K.builder(), W = o.W, mz = o.muzzleZ, low = o.low, sl = o.slotLo, bk = o.bodyKind || 'plastic', i;
    drum(b, o);
    b.add('root', bk, o.body, K.profile([[0.042, -0.006], [0.042, 0.034], [0.032, 0.049], [-0.006, 0.049], [-0.006, 0.0], [-0.052, 0.0], [-0.052, 0.049], [-0.06, 0.049], [-0.06, low + 0.006], [-0.054, low], [-0.044, low], [-0.03, -0.016], [-0.004, -0.016]], W, 0.0035));
    b.add('root', bk, o.body, K.box(W, 0.008, 0.06, 0.003), [0, 0.045, -0.029]);
    b.add('root', 'steel', 'steel', K.box(0.004, 0.007, 0.01, 0.001), [-(W / 2 + 0.001), 0.012, 0.014]);
    b.add('root', 'steel', o.cap, K.box(W - 0.004, 0.01, 0.022, 0.003), [0, 0.049, 0.03]);
    [1, -1].forEach(function (s2) { b.add('root', 'steel', o.cap, K.box(0.0055, 0.006, 0.008, 0.001), [s2 * 0.0062, 0.053, 0.028]); });
    var fz0 = -0.054, fz1 = mz + 0.018, flen = fz0 - fz1, fmid = (fz0 + fz1) / 2, drop = o.hook || 0;
    var topH = [[fz0, 0.019], [fz0, 0.049], [fz1 + 0.006, 0.049], [fz1, 0.045], [fz1, 0.019]];
    var lowH = [[fz0, low], [fz0, sl], [fz1, sl], [fz1, low - drop + 0.008], [fz1 + 0.01, low - drop], [fz1 + 0.04, low - drop], [fz0, low]];
    b.add('root', bk, o.body, K.profile(topH, W, 0.0035));
    b.add('root', bk, o.lowColour || o.body, K.profile(lowH, W, 0.0035));
    if (o.split) {
      var sz = o.split, slope = 0.5, H0 = 0.0495, L0 = low - drop - 0.0005;
      var P2 = [[sz, H0], [fz1 + 0.006, H0], [fz1 - 0.0004, 0.045], [fz1 - 0.0004, L0], [sz - (H0 - L0) * slope, L0]];
      b.add('root', bk, o.panel, K.profile(band(P2, 0.0185, H0), W + 0.0012, 0.003));
      b.add('root', bk, o.panel, K.profile(band(P2, L0, sl + 0.0005).filter(function (p2) { return true; }), W + 0.0012, 0.003));
    }
    // The slot: taller, a dark lining, a rod with collars (or a spring) on the cylinder's axis line
    var sy = (sl + 0.019) / 2, sh = 0.019 - sl;
    b.add('root', 'polymer', 'polymer', K.box(W - 0.006, sh, flen - 0.004), [0, sy, fmid]);
    if (o.slotRod === 'spring') {
      for (i = 0; i < 12; i++) b.add('root', 'steel', 'steel', K.cyl(0.0052, 0.0026, 8), [0, sy, fz0 - 0.012 - i * (flen - 0.03) / 11], [0.12, 0, 0]);
      rod(b, 'root', 'steel', 'steel', [0, sy, fz0 - 0.004], [0, sy, fz1 + 0.004], 0.002, 6);
    } else {
      rod(b, 'root', 'steel', 'steel', [0, sy, fz0 - 0.004], [0, sy, fz1 + 0.004], 0.0036, 8);
      [0.3, 0.6].forEach(function (t) { b.add('root', 'steel', o.cap, K.cyl(0.0058, 0.008, 10), [0, sy, fz0 - t * flen]); });
    }
    // End caps: one over the top housing, one over the lower housing down to its foot
    b.add('root', 'steel', o.cap, K.box(W + 0.004, 0.034, 0.02, 0.005), [0, 0.033, mz + 0.01]);
    var lb = low - drop, lt = sl;
    b.add('root', 'steel', o.cap, K.box(W + 0.004, lt - lb + 0.002, 0.02, 0.005), [0, (lt + lb) / 2, mz + 0.01]);
    b.add('root', 'steel', o.cap, K.box(W - 0.006, sh + 0.002, 0.008, 0.002), [0, sy, mz + 0.012]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.0056, 0.003, 10), [0, BY, mz + 0.0005], null, { noWear: true });
    b.add('root', 'steel', 'steel', K.cyl(0.0076, 0.0015, 10), [0, BY, mz + 0.0012]);
    b.add('root', 'steel', o.cap, K.profile([[0.0, 0.0], [0.0, 0.006], [-0.006, 0.006], [-0.014, 0.0]], 0.0045, 0.0005), [0, 0.05, mz + 0.016]);
    // Side detail: tabs (now tall and thin), upright ribs, screws, vents, a seam
    if (o.tabs) for (i = 0; i < o.tabs; i++) [1, -1].forEach(function (s2) { b.add('root', 'steel', o.cap, K.box(0.003, (sl - low) * 0.7, 0.007, 0.001), [s2 * (W / 2 + 0.0012), (sl + low) / 2, fz0 - 0.024 - i * 0.026]); });
    if (o.ribs) for (i = 0; i < 6; i++) [1, -1].forEach(function (s2) { b.add('root', 'polymer', 'polymer', K.box(0.0008, (sl - low) * 0.66, 0.0022), [s2 * (W / 2 + 0.0004), (sl + low) / 2, fz0 - 0.02 - i * 0.013], null, { noWear: true }); });
    [[0.034, 0.012], [-0.066, 0.034], [fz1 + 0.026, (sl + low) / 2]].forEach(function (p2) {
      [1, -1].forEach(function (s2) { b.add('root', 'steel', 'steel', K.cyl(0.0019, 0.0012, 6), [s2 * (W / 2 + 0.0012), p2[1], p2[0]], SIDE); });
    });
    if (o.vents) for (i = 0; i < 4; i++) b.add('root', 'polymer', 'polymer', K.box(W * 0.5, 0.0012, 0.007), [0, 0.0494, -0.078 - i * 0.014], null, { noWear: true });
    if (o.stripe) [1, -1].forEach(function (s2) { b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0016, flen * 0.6), [s2 * (W / 2 + 0.0008), 0.04, fmid + 0.01], null, { noWear: true }); });
    // Trigger guard: a narrow loop from the frame's foot
    b.add('root', bk, o.body, K.box(0.009, 0.005, 0.05, 0.002), [0, -0.038, -0.032]);
    b.add('root', bk, o.body, K.box(0.009, 0.026, 0.006, 0.002), [0, -0.026, -0.058], [0.2, 0, 0]);
    b.add('root', bk, o.body, K.box(0.009, 0.005, 0.012, 0.002), [0, -0.033, -0.002], [0.55, 0, 0]);
    // Grip: long and slim front to back (4.6 cm, was 5.6), the same rake as the hands expect, 13.4 cm deep
    var G = [[0.042, 0.0], [-0.004, 0.0], [-0.002, -0.018], [0.02, -0.112], [0.026, -0.126], [0.06, -0.126], [0.068, -0.114], [0.046, 0.0]];
    b.add('root', o.gripKind, o.grip, K.profile(G, o.gripW || 0.03, 0.004));
    [1, -1].forEach(function (s2) { b.add('root', 'polymer', o.gripPanel || 'polymer', K.profile([[0.038, -0.016], [0.004, -0.016], [0.02, -0.1], [0.056, -0.1]], 0.002, 0.0005), [s2 * ((o.gripW || 0.03) / 2 + 0.0002), 0, 0]); });
    if (o.grooves) for (i = 0; i < 3; i++) b.add('root', o.gripKind, o.grip, K.box((o.gripW || 0.03) + 0.001, 0.005, 0.012, 0.002), [0, -0.03 - i * 0.024, 0.004 + i * 0.005 - 0.006]);
    b.add('root', bk, o.body, K.profile([[0.046, 0.004], [0.042, 0.004], [0.064, -0.11], [0.069, -0.11]], 0.022, 0.001));
    return drumDone(b, o.name);
  }
  var P9_LOOKS2 = {
    W: { name: 'W. Slim Hazard', note: 'Loop 2 (slender, vertical) of T: the body 2.4 cm across, a thinner cylinder, a taller slot and a deep lower housing so the gun stands taller than it is wide, the white panel slanting across both housings, three tall thin grey tabs, a long upright brown grip.',
      o: { name: 'p9-W', W: 0.024, CR: 0.018, muzzleZ: -0.19, low: -0.03, slotLo: 0.001, body: 'p9Yellow', panel: 'p9White', cap: 'p9Cap', metal: 'p9Cap', drum: 'p9Drum', drumGroove: true, grip: 'p9Grip', gripKind: 'bakelite', gripPanel: 'p9GripDark', gripW: 0.03, split: -0.1, slotRod: 'rings', tabs: 3 } },
    Y: { name: 'Y. Tall Courier', note: 'Loop 2 of U: 2.2 cm across, white with the yellow front panel, the lower housing dropping deeper toward the muzzle like a keel, vents on top, a seam along each side, a fluted cylinder, a black rubber grip with finger grooves.',
      o: { name: 'p9-Y', W: 0.022, CR: 0.018, muzzleZ: -0.2, low: -0.03, hook: 0.012, slotLo: 0.002, body: 'p9White', panel: 'p9Yellow', cap: 'p9Cap', metal: 'p9Cap', drum: 'p9Drum', flutes: true, grip: 'pocketBrown', gripKind: 'polymer', gripW: 0.029, grooves: true, split: -0.135, slotRod: 'rings', vents: true, stripe: true } },
    Z: { name: 'Z. Spine', note: 'Loop 2, split top and bottom instead of front and back: a yellow top housing over a deep white lower housing with six upright grooves, 2.2 cm across, grey caps, a spring in the slot, a long upright brown grip.',
      o: { name: 'p9-Z', W: 0.022, CR: 0.018, muzzleZ: -0.185, low: -0.034, slotLo: 0.0, body: 'p9Yellow', lowColour: 'p9White', cap: 'p9Cap', metal: 'p9Cap', drum: 'p9Drum', drumGroove: true, grip: 'p9Grip', gripKind: 'bakelite', gripPanel: 'p9GripDark', gripW: 0.03, slotRod: 'spring', ribs: true } }
  };

  // Pulse Cannon G, H, I: a narrow body (3.0 to 3.6 cm across, was 5), deeper ahead of the guard (down to y -0.05), a tall
  // emitter (7 cm wide by 14 cm high; its top kept under the 0.096 sight line), tall narrow side panels, the front handle
  // under the deep belly, a tall narrow stock. o: W, low, lens ('oct' | 'rect' | 'oval'), rx, ry, lensY, louvre, hood,
  // body, panel, dark, wrap, cables, cheek, stock, mark
  function prism(pts, depth) {
    var sh = new THREE.Shape(); pts.forEach(function (p2, k) { if (k) sh.lineTo(p2[0], p2[1]); else sh.moveTo(p2[0], p2[1]); });
    var g = new THREE.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return g.toNonIndexed();
  }
  function lensPts(kind, rx, ry) {
    if (kind === 'oval') { var out = []; for (var k = 0; k < 16; k++) { var a = k / 16 * 2 * PI; out.push([Math.cos(a) * rx, Math.sin(a) * ry]); } return out; }
    var c = kind === 'rect' ? 0.008 : 0.02;
    return [[rx, -ry + c], [rx, ry - c], [rx - c, ry], [-rx + c, ry], [-rx, ry - c], [-rx, -ry + c], [-rx + c, -ry], [rx - c, -ry]];
  }
  var FG2 = [0, -0.064, -0.24];
  // 2026-11-29 (Laurent: "retexture the sides of the Pulse cannon", his dark sci-fi launcher picture): the side box in charcoal with
  // painted markings (WeaponKit DECAL pcSideBox), the receiver's side behind it marked too (pcSideRear), screws at the box's corners,
  // a connector block on top of the box with a red cable loop up to the body (the picture's red wires). The old sides:
  // CONFIG.weaponModels.pulseCannonSides 'plain'.
  function ref3Sides(b, s2, W, bx, z0, z1, h0, h1, low) {
    var bh = h1 - h0, face = bx + s2 * 0.0021, ry = [0, s2 * PI / 2, 0];
    b.add('root', 'paint', 'pcCharcoal', K.box(0.004, bh, z0 - z1, 0.0015), [bx, (h0 + h1) / 2, (z0 + z1) / 2]);
    b.add('root', 'decal:pcSideBox', 'pcStencil', K.decal(z0 - z1, bh), [face + s2 * 0.0002, (h0 + h1) / 2, (z0 + z1) / 2], ry);
    b.add('root', 'decal:pcSideRear', 'pcStencil', K.decal(0.164, 0.066), [s2 * (W / 2 + 0.0005), 0.035, -0.016], ry);
    // connector block on the box's top front corner, two red wires looping up and back into the body's top edge
    var cz = z0 - 0.022;
    b.add('root', 'polymer', 'pcBlack', K.box(0.008, 0.012, 0.018, 0.0015), [bx + s2 * 0.001, h1 - 0.004, cz]);
    [0, 1].forEach(function (k) {
      var x0 = bx + s2 * (0.003 + k * 0.0025), x1 = s2 * (W / 2 - 0.002);
      bent(b, 'root', 'polymer', 'cableRed', [[x0, h1 + 0.001, cz + 0.004 - k * 0.006], [x0 + s2 * 0.004, h1 + 0.012, cz + 0.02], [x1 + s2 * 0.006, 0.08, cz + 0.05 + k * 0.006], [x1, 0.072, cz + 0.07 + k * 0.006]], 0.0016, 8);
    });
    b.add('root', 'polymer', 'pcBlack', K.box(0.006, 0.008, 0.02, 0.0015), [s2 * (W / 2 + 0.001), 0.07, cz + 0.076]);
  }
  function cannonSlim(o) {
    var b = K.builder(), W = o.W, low = o.low, D = o.dark, nose = -0.29, lz = -0.335, LY = o.lensY, i, bk = o.bodyKind || 'plastic';
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', 'steel', K.profile(TRIG, 0.006, 0.001));
    b.add('root', 'polymer', D, K.profile(GRIP, 0.032, 0.004));
    for (i = 0; i < 4; i++) b.add('root', 'polymer', D, K.box(0.0335, 0.004, 0.01, 0.001), [0, -0.028 - i * 0.019, 0.008 + i * 0.006], [0.3, 0, 0]);
    b.add('root', 'polymer', D, K.box(0.011, 0.006, 0.058, 0.002), [0, -0.035, -0.036]);
    b.add('root', 'polymer', D, K.box(0.011, 0.03, 0.007, 0.002), [0, -0.021, -0.066], [0.15, 0, 0]);
    b.pivot('mag', 'root', [0, low, -0.15]);
    b.pivot('muzzle', 'root', [0, LY, lz - 0.05]);
    // Receiver: deep belly ahead of the guard
    b.add('root', bk, o.body, K.profile([[0.08, -0.012], [0.08, 0.06], [0.07, 0.074], [-0.26, 0.074], [nose, 0.066], [nose, low + 0.012], [nose + 0.012, low], [-0.09, low], [-0.074, -0.016], [-0.012, -0.016], [0.044, -0.006]], W, 0.004));
    [1, -1].forEach(function (s2) {
      var x = s2 * (W / 2 + 0.0003);
      b.add('root', 'polymer', 'polymer', K.box(0.0006, 0.0014, 0.32), [x, 0.069, -0.11], null, { noWear: true });
      [[0.07, 0.006], [0.07, 0.062], [nose + 0.018, low + 0.01], [nose + 0.018, 0.06]].forEach(function (p2) { b.add('root', 'steel', 'steel', K.cyl(0.0022, 0.0012, 6), [x + s2 * 0.0006, p2[1], p2[0]], SIDE); });
      // Side box: tall and narrow, three upright panels over a dot grille column
      var bx = s2 * (W / 2 + 0.002), z0 = -0.1, z1 = -0.245, h0 = low + 0.008, h1 = 0.066, bh = h1 - h0;
      if (o.sides === 'ref3' && (CONFIG.weaponModels.pulseCannonSides || 'ref3') === 'ref3') { ref3Sides(b, s2, W, bx, z0, z1, h0, h1, low); return; }
      b.add('root', 'paint', o.panel, K.box(0.004, bh, z0 - z1, 0.0015), [bx, (h0 + h1) / 2, (z0 + z1) / 2]);
      [0.2, 0.5, 0.8].forEach(function (t) { b.add('root', 'paint', o.panel, K.box(0.0016, bh * 0.5, (z0 - z1) * 0.2, 0.0005), [bx + s2 * 0.0026, h1 - bh * 0.3, z0 - t * (z0 - z1)]); });
      for (var r = 0; r < 4; r++) for (var c = 0; c < 6; c++)
        b.add('root', 'polymer', 'polymer', K.box(0.0008, 0.0024, 0.0024), [bx + s2 * 0.0021, h0 + 0.008 + r * 0.0055, z0 - 0.025 - c * 0.019], null, { noWear: true });
      b.add('root', 'paint', o.mark || 'medCream', K.box(0.0008, bh * 0.36, 0.004), [bx + s2 * 0.0021, h0 + bh * 0.48, z0 - 0.008], null, { noWear: true }); // an upright maker's strip (no letters)
      [0, 1, 2].forEach(function (k) { b.add('root', 'paint', 'p9Yellow', K.box(0.0008, 0.002, 0.002), [bx + s2 * 0.0021, h0 + 0.004, z0 - 0.04 - k * 0.03], null, { noWear: true }); });
    });
    // The tall emitter: a rubber housing, the glow set back, glass or louvre slats, a hollow rim, a hood on some
    var P = lensPts(o.lens, o.rx, o.ry), Pin = lensPts(o.lens, o.rx - 0.01, o.ry - 0.01);
    b.add('root', 'polymer', D, prism(P, 0.07), [0, LY, lz + 0.01]);
    b.add('root', 'plasma', 'plasma', prism(Pin, 0.003), [0, LY, lz - 0.0265], null, { noWear: true });
    function rimAt(pts, t, d, z) {
      for (var k = 0; k < pts.length; k++) {
        var a = pts[k], c2 = pts[(k + 1) % pts.length], dx = c2[0] - a[0], dy = c2[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
        // the bar sits just inside the edge (n points in for an anticlockwise outline)
        b.add('root', 'polymer', D, K.box(L + t * 0.8, t, d, 0.0015), [(a[0] + c2[0]) / 2 + nx * t / 2, LY + (a[1] + c2[1]) / 2 + ny * t / 2, z], [0, 0, Math.atan2(dy, dx)]);
      }
    }
    var Pr = lensPts(o.lens, o.rx + 0.004, o.ry + 0.004);
    rimAt(Pr, 0.011, 0.018, lz - 0.033);
    if (o.hood) rimAt(lensPts(o.lens, o.rx + 0.009, o.ry + 0.009), 0.007, 0.024, lz - 0.053);
    if (o.louvre) { var nS = 7; for (i = 0; i < nS; i++) { var yy = -o.ry + 0.016 + i * (2 * o.ry - 0.032) / (nS - 1); b.add('root', 'polymer', D, K.box(2 * o.rx - 0.012, 0.004, 0.008), [0, LY + yy, lz - 0.032], [0.4, 0, 0]); } }
    else b.add('root', 'glass', 'glass', prism(lensPts(o.lens, o.rx - 0.006, o.ry - 0.006), 0.002), [0, LY, lz - 0.031], null, { noWear: true });
    [1, -1].forEach(function (s2) { [0.5, -0.5].forEach(function (f) {
      b.add('root', 'polymer', D, K.box(0.01, 0.018, 0.03, 0.003), [s2 * (o.rx + 0.003), LY + f * o.ry, lz + 0.01]);
      b.add('root', 'steel', 'steel', K.cyl(0.003, 0.0014, 8), [s2 * (o.rx + 0.0085), LY + f * o.ry, lz + 0.01], SIDE);
    }); });
    // Top rail, sights at 0.096 (look C's aim pose), the camera block at the front left
    b.add('root', 'steel', D, K.box(0.018, 0.006, 0.32, 0.001), [0, 0.077, -0.1]);
    for (i = 0; i < 13; i++) b.add('root', 'steel', D, K.box(0.02, 0.0025, 0.008), [0, 0.0805, 0.05 - i * 0.025]);
    b.add('root', 'steel', D, K.box(0.022, 0.008, 0.014, 0.001), [0, 0.084, 0.04]);
    b.add('root', 'steel', D, K.box(0.01, 0.008, 0.012, 0.001), [0, 0.084, -0.245]);
    [1, -1].forEach(function (s2) { b.add('root', 'steel', D, K.box(0.0065, 0.008, 0.008, 0.001), [s2 * 0.0065, 0.092, 0.04]); });
    b.add('root', 'steel', D, K.box(0.004, 0.008, 0.006, 0.001), [0, 0.092, -0.245]);
    b.add('root', 'plasma', 'plasma', K.box(0.0018, 0.0018, 0.0018), [0, 0.0947, -0.2486], null, { noWear: true });
    if (o.camera) {
      b.add('root', 'polymer', D, K.box(0.016, 0.026, 0.032, 0.003), [-0.022, 0.084, -0.272]);
      b.add('root', 'steel', 'steel', K.cyl(0.0062, 0.006, 10), [-0.022, 0.086, -0.29]);
      b.add('root', 'glass', 'glass', K.cyl(0.0048, 0.002, 10), [-0.022, 0.086, -0.2935], null, { noWear: true });
    }
    // Front handle under the deep belly
    b.add('root', bk, o.body, K.box(W - 0.006, 0.014, 0.03, 0.004), [0, low - 0.005, FG2[2]]);
    b.add('root', 'polymer', D, K.box(0.026, 0.074, 0.026, 0.006), [0, FG2[1] - 0.037, FG2[2]]);
    if (o.wrap) for (i = 0; i < 6; i++) b.add('root', 'cloth', o.wrap, K.box(0.029, 0.0125, 0.029, 0.004), [0, FG2[1] - 0.009 - i * 0.0112, FG2[2]], [0, 0, (i % 2 ? 0.035 : -0.035)]);
    b.add('root', 'polymer', D, K.box(0.03, 0.008, 0.03, 0.003), [0, FG2[1] - 0.078, FG2[2]]);
    // Stock: tall and narrow (3 cm across); the butt 17 cm high
    if (o.stock === 'solid') b.add('root', bk, o.body, K.profile([[0.07, 0.054], [0.25, 0.05], [0.25, -0.1], [0.226, -0.106], [0.07, -0.04]], 0.03, 0.004));
    else {
      b.add('root', bk, o.body, K.profile([[0.07, 0.028], [0.07, 0.052], [0.25, 0.05], [0.25, 0.028]], 0.03, 0.004));
      b.add('root', bk, o.body, K.profile([[0.05, -0.04], [0.068, -0.08], [0.236, -0.1], [0.232, -0.072]], 0.026, 0.004));
      b.add('root', bk, o.body, K.profile([[0.224, 0.05], [0.26, 0.05], [0.26, -0.104], [0.236, -0.104], [0.224, -0.07]], 0.03, 0.003));
    }
    if (o.cheek) b.add('root', 'polymer', D, K.profile([[0.1, 0.05], [0.1, 0.057], [0.22, 0.054], [0.22, 0.046]], 0.034, 0.003));
    b.add('root', 'polymer', D, K.box(0.034, 0.164, 0.018, 0.004), [0, -0.028, 0.268]);
    for (i = 0; i < 6; i++) b.add('root', 'polymer', D, K.box(0.036, 0.004, 0.004), [0, -0.09 + i * 0.024, 0.278], null, { noWear: true });
    // Cables (as D and F)
    if (o.cables === 'taut') {
      bent(b, 'root', 'polymer', 'welderHose', [[0.0, -0.09, 0.22], [0.0, -0.13, 0.15], [0.0, -0.15, 0.0], [0.0, -0.15, -0.16], [0.0, FG2[1] - 0.08, FG2[2] + 0.01]], 0.005, 12);
      [0.1, -0.06].forEach(function (z) { b.add('root', 'cloth', 'shivTape', K.cyl(0.007, 0.014, 8), [0, -0.15, z]); });
    } else {
      [[-0.005, 0], [0.007, 0.014]].forEach(function (c, k) {
        bent(b, 'root', 'polymer', 'welderHose', [[c[0], -0.1, 0.2], [c[0] - 0.008, -0.17, 0.16 - c[1]], [c[0] - 0.016, -0.22 - c[1], 0.02], [c[0] - 0.008, -0.19, -0.12], [c[0], -0.15 + c[1], -0.18 + k * 0.03]], 0.0038 - k * 0.0008, 12);
        var tip = [c[0], -0.15 + c[1], -0.18 + k * 0.03];
        rod(b, 'root', 'steel', 'wire', tip, [tip[0], tip[1] + 0.008, tip[2] - 0.014], 0.0018, 4);
      });
      b.add('root', 'polymer', D, K.box(0.018, 0.016, 0.02, 0.003), [0, -0.096, 0.205]);
    }
    // The Plasma Charge hanging from the deep belly in front of the guard
    b.add('root', 'steel', D, K.cyl(0.019, 0.008, 14), [0, low - 0.003, -0.15], [PI / 2, 0, 0]);
    K.plasmaCell(b, 'mag', [0, -0.036, 0], 0.015, 0.064);
    return finish(b, o.name);
  }
  var PC_LOOKS2 = {
    G: { name: 'G. Tall lens', note: 'Loop 2 (slender, vertical) of D: the body 3.6 cm across and deeper ahead of the guard, a tall eight-sided emitter (8.4 by 14 cm), a tall narrow side box with three upright panels, the front handle under the belly in grey cloth, a tall narrow stock with the black cheek pad, the cables hanging from the stock.',
      o: { name: 'pulseCannon-G', W: 0.036, low: -0.05, lens: 'oct', rx: 0.042, ry: 0.07, lensY: 0.004, body: 'pcSage', panel: 'pcBlack', dark: 'pcBlack', camera: true, wrap: 'pcWrap', cables: 'hang', cheek: true, stock: 'skeleton' } },
    H: { name: 'H. Blade', note: 'Loop 2, the slimmest: 3 cm across, a gunmetal body with the side box in sage, a near-rectangular emitter (7 by 15 cm) behind seven louvre slats, a plain rubber front handle, a tall solid stock, one taut cable bundle under the belly.',
      o: { name: 'pulseCannon-H', sides: 'ref3', W: 0.03, low: -0.052, lens: 'rect', rx: 0.035, ry: 0.074, lensY: 0.0, louvre: true, body: 'pcGunmetal', panel: 'pcSage', dark: 'pcBlack', camera: true, wrap: null, cables: 'taut', cheek: true, stock: 'solid', mark: 'p9Yellow' } },
    I: { name: 'I. Pillar', note: 'Loop 2: a khaki body 3.4 cm across, a tall oval emitter (8 by 13.6 cm) with a rubber hood, the black side box, no camera, a tape-wrapped front handle, a skeleton stock with no cheek pad, the cables hanging.',
      o: { name: 'pulseCannon-I', W: 0.034, low: -0.048, lens: 'oval', rx: 0.04, ry: 0.068, lensY: 0.006, hood: true, body: 'pcKhaki', panel: 'pcBlack', dark: 'pcBlack', camera: false, wrap: 'shivTape', cables: 'hang', cheek: false, stock: 'skeleton' } }
  };
  function pcGrip2() { return { right: P9Model.grip().right, left: NewWeaponsC.vGrip(FG2, [-0.4, -0.38, 0.04]) }; }

  // Register the looks on the models (make(id) / grip(id) route the new letters here)
  function reg(M, looks, make, grip) {
    var mk = M.make, gr = M.grip;
    Object.keys(looks).forEach(function (id) { M.options[id] = { name: looks[id].name, note: looks[id].note }; });
    M.make = function (id) { return looks[id] ? make(looks[id].o) : mk(id); };
    M.grip = function (id) { return looks[id] && grip ? grip(id) : gr(id); };
  }
  reg(P9Model, P9_LOOKS, p9Body, null);
  reg(PulseCannonModel, PC_LOOKS, cannon, pcGrip);
  reg(P9Model, P9_LOOKS2, p9Slim, null);
  reg(PulseCannonModel, PC_LOOKS2, cannonSlim, pcGrip2);
  return { P9: P9_LOOKS, PulseCannon: PC_LOOKS, P9Loop2: P9_LOOKS2, PulseCannonLoop2: PC_LOOKS2 };
})();
