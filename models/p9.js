// P-9 Service Pistol: three look options for Laurent to pick from (3D Assets, 2026-11-10). Code models.
// P9Model.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin: top of the grip, under the slide, where the web of the hand sits. Bore axis at y = 0.028.
// Named pivots (userData.parts): slide (moves +z on a shot), mag (drops -y on a reload), trigger, muzzle
// (empty: muzzle flash point), hammer (option B only).
// P9Model.grip(id) -> { right, left } specs for Hands.grip. P9Model.options: labels for the viewer.
var P9Model = (function () {
  var K = WeaponKit;
  var OPTIONS = {
    A: { name: 'A. Service', note: 'Slab-sided slide, squared trigger guard, polymer grip, amber stripe along the frame.' },
    B: { name: 'B. Industrial', note: 'Boxy ship-crew tool: external hammer, vented top rib, ribbed grip, bolted frame.' },
    C: { name: 'C. Long slide', note: 'Longer slide with a ported block on the muzzle, rail underneath, finger-groove grip.' },
    // R372 (Weapon Overhaul, 2026-11-16): the P-9 becomes a magnum revolver loaded one round at a time through a gate
    R: { name: 'R. Magnum, heavy barrel', note: 'Six-shot magnum: a long barrel with a full underlug and a vented top rib, fluted cylinder, spur hammer, worn brown bakelite grip, swing-out cylinder (opens to the left, 2026-11-25).' },
    S: { name: 'S. Magnum, shrouded', note: 'Six-shot magnum: a squared barrel shroud with three ports at the muzzle, plain cylinder, bobbed hammer, rubber finger-groove grip, amber band on the frame.' }
  };

  // Grip outline shared by A and B: back line 17 degrees from vertical
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];

  function common(b, o) { // trigger and muzzle pivots, mag body (hidden inside the grip until it drops)
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('mag', 'root', [0, -0.05, 0.03]);
    b.pivot('muzzle', 'root', [0, 0.028, o.muzzleZ]);
    b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
    b.add('mag', 'steel', 'slide', K.box(0.022, 0.1, 0.034, 0.002), [0, -0.0, 0.005], [-0.29, 0, 0]);
  }

  function optionA() {
    var b = K.builder();
    b.pivot('slide', 'root', [0, 0, 0]);
    common(b, { muzzleZ: -0.168 });
    // Slide: slab sides, chamfered top edge, angled front
    b.add('slide', 'steel', 'slide', K.profile([[0.036, 0.012], [0.036, 0.040], [0.031, 0.045], [-0.150, 0.045], [-0.166, 0.036], [-0.166, 0.012]], 0.028, 0.0025));
    for (var i = 0; i < 6; i++) b.add('slide', 'steel', 'slide', K.box(0.0295, 0.022, 0.0022), [0, 0.03, 0.03 - i * 0.0048]); // rear grip serrations
    b.add('slide', 'polymer', 'polymer', K.box(0.002, 0.012, 0.032), [0.0136, 0.036, -0.032]); // ejection port
    b.add('slide', 'steel', 'steel', K.cyl(0.0068, 0.012, 8), [0, 0.028, -0.163]);           // barrel crown
    b.add('slide', 'polymer', 'polymer', K.cyl(0.0042, 0.003, 8), [0, 0.028, -0.1675], null, { noWear: true }); // bore
    b.add('slide', 'steel', 'polymer', K.box(0.004, 0.006, 0.007, 0.001), [0, 0.048, -0.152]); // front sight
    b.add('slide', 'steel', 'polymer', K.box(0.0075, 0.007, 0.008, 0.001), [0.0075, 0.048, 0.029]); // rear sight posts
    b.add('slide', 'steel', 'polymer', K.box(0.0075, 0.007, 0.008, 0.001), [-0.0075, 0.048, 0.029]);
    // Frame: dust cover and rails under the slide
    b.add('root', 'paint', 'frame', K.profile([[0.040, -0.002], [0.040, 0.012], [-0.150, 0.012], [-0.150, -0.008], [-0.072, -0.012], [-0.012, -0.012]], 0.026, 0.002));
    b.add('root', 'paint', 'accent', K.box(0.0275, 0.0045, 0.12, 0.0008), [0, 0.0055, -0.07]); // amber stripe
    // Squared trigger guard
    b.add('root', 'paint', 'frame', K.box(0.011, 0.006, 0.058, 0.0015), [0, -0.034, -0.036]);
    b.add('root', 'paint', 'frame', K.box(0.011, 0.028, 0.007, 0.0015), [0, -0.022, -0.066], [0.12, 0, 0]);
    b.add('root', 'paint', 'frame', K.box(0.011, 0.006, 0.01, 0.0015), [0, -0.031, -0.004], [0.5, 0, 0]);
    // Grip: polymer, with the frame's backstrap
    b.add('root', 'polymer', 'polymer', K.profile(GRIP, 0.031, 0.003));
    b.add('root', 'paint', 'frame', K.profile([[0.044, 0.004], [0.040, 0.004], [0.068, -0.098], [0.073, -0.098]], 0.024, 0.001));
    b.add('mag', 'paint', 'frame', K.box(0.033, 0.009, 0.054, 0.002), [0, -0.058, 0.019], [-0.07, 0, 0]); // magazine base
    b.add('root', 'steel', 'steel', K.box(0.003, 0.007, 0.016, 0.001), [-0.0145, 0.008, 0.005]); // slide stop lever
    return finish(b, 'p9-A');
  }

  function optionB() {
    var b = K.builder();
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('hammer', 'root', [0, 0.024, 0.04]);
    common(b, { muzzleZ: -0.162 });
    // Slide: tall box, flat face, vented rib on top
    b.add('slide', 'steel', 'slide', K.box(0.03, 0.034, 0.196, 0.003), [0, 0.029, -0.062]);
    b.add('slide', 'steel', 'slide', K.box(0.011, 0.006, 0.17, 0.0012), [0, 0.048, -0.066]);
    for (var i = 0; i < 5; i++) b.add('slide', 'polymer', 'polymer', K.box(0.0115, 0.0035, 0.012), [0, 0.0495, -0.13 + i * 0.026]); // vents
    for (i = 0; i < 4; i++) b.add('slide', 'steel', 'slide', K.box(0.0315, 0.024, 0.003), [0, 0.028, 0.023 - i * 0.007]); // serrations
    b.add('slide', 'polymer', 'polymer', K.box(0.002, 0.014, 0.036), [0.0146, 0.035, -0.03]); // ejection port
    b.add('slide', 'steel', 'steel', K.cyl(0.0075, 0.008, 6), [0, 0.028, -0.161]);
    b.add('slide', 'polymer', 'polymer', K.cyl(0.0045, 0.003, 6), [0, 0.028, -0.1645], null, { noWear: true });
    b.add('slide', 'steel', 'polymer', K.box(0.005, 0.006, 0.008, 0.001), [0, 0.053, -0.146]);
    b.add('slide', 'steel', 'polymer', K.box(0.024, 0.006, 0.006, 0.001), [0, 0.053, 0.02]);
    // External hammer (cocks back on the shot)
    b.add('hammer', 'steel', 'steel', K.profile([[0.0, 0.0], [0.0, 0.016], [0.012, 0.022], [0.016, 0.018], [0.006, 0.0]], 0.009, 0.001));
    // Frame: full dust cover with three rail ribs, bolts
    b.add('root', 'paint', 'frame', K.box(0.028, 0.026, 0.19, 0.0025), [0, -0.001, -0.056]);
    for (i = 0; i < 3; i++) b.add('root', 'paint', 'frame', K.box(0.02, 0.005, 0.012, 0.001), [0, -0.016, -0.1 - i * 0.018]);
    [[-0.02, 0.0], [0.03, 0.0], [-0.13, 0.002]].forEach(function (p) { b.add('root', 'steel', 'steel', K.cyl(0.0032, 0.0305, 6), [0, p[1], p[0]], [0, Math.PI / 2, 0]); });
    b.add('root', 'paint', 'accent', K.box(0.0285, 0.009, 0.02, 0.001), [0, 0.0, -0.138]); // amber band at the front
    // Squared guard with a flat front
    b.add('root', 'paint', 'frame', K.box(0.012, 0.007, 0.06, 0.0015), [0, -0.036, -0.036]);
    b.add('root', 'paint', 'frame', K.box(0.012, 0.03, 0.008, 0.0015), [0, -0.022, -0.066]);
    // Ribbed grip
    b.add('root', 'paint', 'frame', K.profile(GRIP, 0.029, 0.0025));
    for (i = 0; i < 6; i++) {
      var y = -0.02 - i * 0.0145, z = 0.002 + 0.3 * -y + 0.019;
      b.add('root', 'polymer', 'polymer', K.box(0.033, 0.006, 0.05, 0.0015), [0, y, z], [-0.04, 0, 0]);
    }
    b.add('mag', 'paint', 'accent', K.box(0.034, 0.01, 0.056, 0.002), [0, -0.058, 0.019], [-0.07, 0, 0]);
    return finish(b, 'p9-B');
  }

  function optionC() {
    var b = K.builder();
    b.pivot('slide', 'root', [0, 0, 0]);
    common(b, { muzzleZ: -0.232 });
    // Long slide with lightening cut on top
    b.add('slide', 'steel', 'slide', K.profile([[0.036, 0.012], [0.036, 0.041], [0.030, 0.046], [-0.186, 0.046], [-0.19, 0.04], [-0.19, 0.012]], 0.027, 0.0025));
    b.add('slide', 'polymer', 'polymer', K.box(0.012, 0.003, 0.07), [0, 0.0465, -0.1]);
    for (var i = 0; i < 7; i++) b.add('slide', 'steel', 'slide', K.box(0.0285, 0.02, 0.002), [0, 0.03, 0.03 - i * 0.0045], [0.35, 0, 0]); // slanted serrations
    b.add('slide', 'polymer', 'polymer', K.box(0.002, 0.012, 0.03), [0.0131, 0.036, -0.03]);
    // Ported block on the muzzle (fixed to the frame, does not move)
    b.add('root', 'paint', 'frame', K.box(0.03, 0.036, 0.042, 0.003), [0, 0.028, -0.21]);
    for (i = 0; i < 3; i++) b.add('root', 'polymer', 'polymer', K.box(0.012, 0.004, 0.006), [0, 0.0465, -0.198 - i * 0.011]);
    b.add('root', 'paint', 'accent', K.box(0.0305, 0.006, 0.042, 0.001), [0, 0.014, -0.21]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.0048, 0.003, 8), [0, 0.028, -0.2315], null, { noWear: true });
    b.add('slide', 'steel', 'accent', K.box(0.004, 0.006, 0.007, 0.001), [0, 0.049, -0.178]); // bright front sight
    b.add('slide', 'steel', 'polymer', K.box(0.026, 0.008, 0.01, 0.0015), [0, 0.049, 0.026]);
    // Frame with an under-rail
    b.add('root', 'paint', 'frame', K.profile([[0.040, -0.002], [0.040, 0.012], [-0.19, 0.012], [-0.19, -0.006], [-0.08, -0.012], [-0.012, -0.012]], 0.025, 0.002));
    b.add('root', 'paint', 'frame', K.box(0.02, 0.008, 0.09, 0.0015), [0, -0.012, -0.135]);
    for (i = 0; i < 5; i++) b.add('root', 'polymer', 'polymer', K.box(0.0205, 0.003, 0.004), [0, -0.0165, -0.1 - i * 0.016]);
    // Rounded guard
    b.add('root', 'paint', 'frame', K.box(0.011, 0.006, 0.05, 0.0015), [0, -0.035, -0.036]);
    b.add('root', 'paint', 'frame', K.box(0.011, 0.03, 0.007, 0.0015), [0, -0.02, -0.064], [0.35, 0, 0]);
    // Finger-groove grip, extended base
    b.add('root', 'polymer', 'polymer', K.profile([[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.0, -0.03], [-0.002, -0.042], [0.009, -0.058], [0.007, -0.07], [0.017, -0.085], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]], 0.031, 0.003));
    b.add('mag', 'paint', 'frame', K.box(0.034, 0.016, 0.058, 0.0025), [0, -0.061, 0.019], [-0.07, 0, 0]);
    b.add('mag', 'paint', 'accent', K.box(0.0345, 0.004, 0.058, 0.0008), [0, -0.068, 0.0195], [-0.07, 0, 0]);
    return finish(b, 'p9-C');
  }

  // ---- R372: magnum revolvers. Bore at y = 0.03 (the top chamber); cylinder axis 0.012 below it. Sights reach
  // y = 0.056 like the pistols, so the P-9's aim pose still lines them up. Pivots: crane (2026-11-25: swings the cylinder
  // out to the left for a reload), cylinder (inside the crane; turns a sixth per shot), rod (the ejector rod on the
  // cylinder's axis with the extractor star; slides back to push the cases out), case0..case5 (a spent case in each
  // chamber, shown only while ejecting), ch0..ch5 (the rim in each chamber; an empty chamber shows none), hammer, trigger,
  // muzzle, shell (one loose round, carried in by the left hand) ----
  function revolver(o) {
    var b = K.builder(), BY = 0.03, CY = 0.018, CR = 0.0205, PI = Math.PI;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('hammer', 'root', [0, 0.026, 0.036]);
    // 2026-11-25 (Laurent: "it should open more like this image", a swing-out cylinder): the crane hinges at the lower left of
    // the cylinder window, along the bore; turning it +z (anticlockwise seen from behind) swings the cylinder out to the left
    var HX = -0.012, HY = CY - 0.022;
    b.pivot('crane', 'root', [HX, HY, -0.029]);
    b.pivot('cylinder', 'crane', [-HX, CY - HY, 0]);
    b.pivot('rod', 'crane', [-HX, CY - HY, 0]);
    b.pivot('muzzle', 'root', [0, BY, o.muzzleZ]);
    b.pivot('shell', 'root', [-0.03, CY, 0.03]);
    for (var c = 0; c < 6; c++) {
      var ca = c * PI / 3 + PI / 2;
      b.pivot('ch' + c, 'cylinder', [0, 0, 0]);
      b.pivot('case' + c, 'cylinder', [Math.cos(ca) * 0.012, Math.sin(ca) * 0.012, 0.0002]); // seated: rim flush with the back face
    }
    b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
    // Frame: a solid side plate round the cylinder window, a top strap over it, the recoil shield behind it
    b.add('root', 'steel', o.frame, K.profile([[0.042, -0.004], [0.042, 0.03], [0.03, 0.046], [-0.006, 0.046], [-0.006, 0.0], [-0.052, 0.0], [-0.052, 0.046], [-0.062, 0.046], [-0.068, 0.034], [-0.068, -0.008], [-0.04, -0.012], [-0.004, -0.012]], 0.03, 0.0025));
    b.add('root', 'steel', o.frame, K.box(0.03, 0.008, 0.06, 0.002), [0, 0.044, -0.03]); // top strap
    b.add('root', 'steel', 'steel', K.box(0.004, 0.007, 0.01, 0.001), [-0.0158, 0.012, 0.012]); // cylinder release latch (left side, behind the window)
    if (o.band) b.add('root', 'paint', 'accent', K.box(0.0305, 0.006, 0.03, 0.001), [0, 0.0, 0.016], null, { noWear: true });
    // Cylinder: six chambers, flutes or plain
    b.add('cylinder', 'steel', 'steel', K.cyl(CR, 0.042, 12), [0, 0, 0]);
    for (var i = 0; i < 6; i++) {
      var a = i * PI / 3 + PI / 2, cx = Math.cos(a) * 0.012, cy = Math.sin(a) * 0.012;
      b.add('cylinder', 'polymer', 'polymer', K.cyl(0.0045, 0.002, 8), [cx, cy, -0.0212], null, { noWear: true }); // chamber mouths
      b.add('ch' + i, 'steel', 'brass', K.cyl(0.0052, 0.002, 8), [cx, cy, 0.0212], null, { noWear: true });        // rims of the rounds (one pivot each)
      if (o.flutes) { var fa = a + PI / 6; b.add('cylinder', 'polymer', 'polymer', K.box(0.004, 0.003, 0.026), [Math.cos(fa) * (CR - 0.0008), Math.sin(fa) * (CR - 0.0008), -0.004], [0, 0, fa + PI / 2], { noWear: true }); }
    }
    // Barrel
    var len = -0.054 - o.muzzleZ, mz = (-0.054 + o.muzzleZ) / 2;
    if (o.shroud) {
      b.add('root', 'steel', o.frame, K.box(0.026, 0.038, len, 0.004), [0, BY - 0.006, mz]);
      for (var p = 0; p < 3; p++) b.add('root', 'polymer', 'polymer', K.box(0.012, 0.004, 0.006), [0, BY + 0.0135, o.muzzleZ + 0.012 + p * 0.011], null, { noWear: true });
    } else {
      b.add('root', 'steel', 'slide', K.cyl(0.0105, len, 10), [0, BY, mz]);
      b.add('root', 'steel', 'slide', K.box(0.018, 0.022, len - 0.004, 0.003), [0, BY - 0.017, mz - 0.002]); // full underlug
      b.add('root', 'steel', 'slide', K.box(0.008, 0.006, len - 0.01, 0.001), [0, BY + 0.012, mz]);          // top rib
      for (var v = 0; v < 5; v++) b.add('root', 'polymer', 'polymer', K.box(0.0085, 0.0035, 0.006), [0, BY + 0.0128, -0.07 - v * (len - 0.03) / 5], null, { noWear: true });
    }
    b.add('root', 'polymer', 'polymer', K.cyl(0.0052, 0.003, 8), [0, BY, o.muzzleZ + 0.0005], null, { noWear: true }); // bore
    // Crane: the yoke arm across the cylinder's front face from the hinge to the axis, and the hinge barrel (inside the frame when shut)
    var YL = Math.sqrt(HX * HX + (CY - HY) * (CY - HY)), YA = Math.atan2(CY - HY, -HX);
    b.add('crane', 'steel', o.frame, K.box(YL + 0.008, 0.009, 0.005, 0.0015), [-HX / 2, (CY - HY) / 2, -0.0235], [0, 0, YA]);
    b.add('crane', 'steel', o.frame, K.cyl(0.0032, 0.03, 8), [0, 0, -0.012]);
    // Ejector rod on the cylinder's axis, out of its front (inside the underlug when shut), and the extractor star on its back face;
    // the rod slides +z as the hand punches it and lifts the cases out
    b.add('rod', 'steel', 'steel', K.cyl(0.0024, 0.036, 6), [0, 0, -0.039]);
    b.add('rod', 'steel', 'slide', K.cyl(0.0034, 0.005, 8), [0, 0, -0.058]);
    b.add('rod', 'steel', 'steel', K.cyl(0.0085, 0.0015, 6), [0, 0, 0.0212]);
    // Sights: a ramp at the muzzle, a notch at the back of the top strap (both reach y = 0.056)
    b.add('root', 'steel', o.sight || 'polymer', K.profile([[0.0, 0.0], [0.0, 0.012], [-0.006, 0.012], [-0.02, 0.0]], 0.004, 0.0005), [0, BY + 0.014, o.muzzleZ + 0.022]);
    b.add('root', 'steel', 'polymer', K.box(0.007, 0.008, 0.008, 0.001), [0.0065, 0.052, 0.024]);
    b.add('root', 'steel', 'polymer', K.box(0.007, 0.008, 0.008, 0.001), [-0.0065, 0.052, 0.024]);
    // Hammer (cocks back on the shot): a spur, or bobbed
    b.add('hammer', 'steel', 'steel', K.profile(o.bobbed ? [[0.0, 0.0], [0.0, 0.014], [0.008, 0.018], [0.012, 0.012], [0.006, 0.0]] : [[0.0, 0.0], [0.0, 0.018], [0.012, 0.026], [0.024, 0.026], [0.02, 0.018], [0.008, 0.0]], 0.008, 0.001));
    // Rounded trigger guard
    b.add('root', 'steel', o.frame, K.box(0.01, 0.006, 0.05, 0.0015), [0, -0.036, -0.032]);
    b.add('root', 'steel', o.frame, K.box(0.01, 0.028, 0.007, 0.0015), [0, -0.021, -0.06], [0.3, 0, 0]);
    b.add('root', 'steel', o.frame, K.box(0.01, 0.006, 0.012, 0.0015), [0, -0.031, -0.002], [0.55, 0, 0]);
    // Grip: bakelite or rubber (no wood, 2026-11-17), rounded at the butt (sized like the pistols' grip so the hands fit), steel backstrap
    var G = [[0.044, 0.0], [-0.008, 0.0], [-0.006, -0.016], [0.004, -0.05], [0.016, -0.096], [0.03, -0.11], [0.06, -0.108], [0.07, -0.096], [0.048, 0.0]];
    b.add('root', o.gripKind, o.grip, K.profile(G, 0.032, 0.004));
    if (o.grooves) for (var g = 0; g < 3; g++) b.add('root', o.gripKind, o.grip, K.box(0.033, 0.005, 0.014, 0.002), [0, -0.03 - g * 0.022, 0.0 + g * 0.004 - 0.004]);
    b.add('root', 'steel', o.frame, K.profile([[0.048, 0.004], [0.044, 0.004], [0.066, -0.094], [0.071, -0.094]], 0.022, 0.001));
    // The loose round for the reload (brass case, dark bullet nose), hidden until it is needed
    b.add('shell', 'steel', 'brass', K.cyl(0.0048, 0.034, 8), [0, 0, 0.004]);
    b.add('shell', 'steel', 'brass', K.cyl(0.0056, 0.002, 8), [0, 0, 0.021]);
    b.add('shell', 'steel', 'slide', K.cyl(0.0045, 0.008, 8, 0.002), [0, 0, -0.016]);
    // A spent case in each chamber (brass, a sooty open mouth, no bullet), shown only while the rod pushes them out
    for (var e = 0; e < 6; e++) {
      b.add('case' + e, 'steel', 'brass', K.cyl(0.0048, 0.034, 8), [0, 0, 0.004]);
      b.add('case' + e, 'steel', 'brass', K.cyl(0.0056, 0.002, 8), [0, 0, 0.021]);
      b.add('case' + e, 'polymer', 'polymer', K.cyl(0.0036, 0.002, 8), [0, 0, -0.0125], null, { noWear: true });
    }
    var gg = finish(b, o.name);
    gg.userData.parts.shell.visible = false;
    for (e = 0; e < 6; e++) gg.userData.parts['case' + e].visible = false;
    gg.userData.chambers = { n: 6, first: PI / 2, axisY: CY, r: 0.012 }; // chamber i sits at first + i * 60 degrees (cylinder rotation 0)
    return gg;
  }
  function optionR() { return revolver({ name: 'p9-R', muzzleZ: -0.205, frame: 'slide', grip: 'p9Wood', gripKind: 'bakelite' /* 2026-11-17: no wood */, flutes: true }); }
  function optionS() { return revolver({ name: 'p9-S', muzzleZ: -0.19, frame: 'frame', grip: 'polymer', gripKind: 'polymer', shroud: true, bobbed: true, grooves: true, band: true, sight: 'accent' }); }

  function finish(b, name) {
    var g = b.build(name);
    g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // Two-handed grip (Hands.grip): right hand round the grip with the index on the trigger and the thumb
  // along the left side of the frame; left hand wrapped over the right hand's fingers, thumb forward under it
  var GRIP_HANDS = {
    right: {
      grip: { top: [0, 0, 0.017], down: [0, -0.96, 0.28], hx: 0.0165, hf: 0.026, r: 0.006 },
      rows: [-0.018, -0.053, -0.071, -0.088], side: 'right', knuckleBack: 0.04, palm: [-0.95, 0, -0.2],
      fingers: { 0: [[0.013, -0.019, -0.008], [0.0, -0.021, -0.03], [-0.012, -0.022, -0.036]] },
      thumb: [[-0.006, 0.006, 0.05], [-0.026, 0.004, 0.02], [-0.027, 0.002, -0.006]], thumbUp: [-0.5, 1, 0],
      elbow: [0.16, -0.17, 0.32]
    },
    left: {
      grip: { top: [0, 0, 0.017], down: [0, -0.96, 0.28], hx: 0.0165, hf: 0.026, r: 0.006 },
      rows: [-0.05, -0.068, -0.085, -0.1], side: 'left', off: 0.017, knuckleBack: 0.04, palm: [0.97, 0, -0.05],
      thumb: [[-0.034, -0.016, 0.035], [-0.033, -0.012, 0.005], [-0.03, -0.01, -0.018]], thumbUp: [-0.7, 1, 0],
      elbow: [-0.2, -0.17, 0.28]
    }
  };
  GRIP_HANDS.right.fingers[0].up = [0.5, 1, 0];
  function grip() { return GRIP_HANDS; }

  var made = { A: optionA, B: optionB, C: optionC, R: optionR, S: optionS };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
