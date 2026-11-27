// Military Carbine (config id 'carbine', in-game name MILITARY CARBINE (R148)): three look options for Laurent
// to pick from (3D Assets, 2026-11-10). Code models.
// Laurent (R145): it shares the Whisper's colour scheme (olive drab, black painted steel, buff) and has round
// vent holes. Each option also carries the Whisper A's buff issue band on the handguard and magazine base.
//
// CarbineModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin: top of the pistol grip (the P-9's grip outline), so the right hand uses the P-9's grip pose.
// Named pivots (userData.parts): slide (the charging handle; moves +z on a shot), mag (drops -y on a reload;
// it rests at y = -0.05 like the pistols), trigger, muzzle (empty: muzzle flash point).
// CarbineModel.grip(id) -> { right, left }: right hand on the pistol grip, left hand under the handguard.
var CarbineModel = (function () {
  var K = WeaponKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Issue rifle', note: 'Straight classic carbine: olive lower and stock, black upper with a rail, eight-sided handguard with round vent holes, two lightening holes in the stock, slotted muzzle brake.' },
    B: { name: 'B. Tube rifle', note: 'Round receiver tube like the Whisper A, round handguard with a row of vent holes, curved magazine, skeleton rod stock, prong flash hider.' },
    C: { name: 'C. Bullpup', note: 'Compact: the magazine sits behind the grip inside one olive body, short eight-sided handguard with vent holes, carry rail on top, holes in the butt.' },
    // R373 (Weapon Overhaul, 2026-11-16): "look and feel more like an AK-47"
    K: { name: 'K. Bakelite AK', note: 'AK style: stamped black receiver with the big charging handle on the right, brown bakelite stock, pistol grip and two-piece handguard, gas tube over the barrel, curved steel magazine, slant muzzle brake, front sight post on its block.' },
    L: { name: 'L. Olive AK', note: 'The same AK body in the Military set: olive drab polymer stock, grip and ribbed handguard, a buff issue band on the handguard and magazine base, a short rail on the gas tube.' }
  };
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];

  // An eight-sided tube along z with flats on the sides, top and bottom; a = apothem (centre to a flat)
  function oct(a, len) { return K.cyl(a / Math.cos(PI / 8), len, 8); }
  var OCT = [0, 0, PI / 8];
  // Round holes on both side flats at x = +-x (dark discs), one per z
  function holes(b, pivot, x, y, zs, r) {
    zs.forEach(function (z) { [1, -1].forEach(function (sx) {
      b.add(pivot, 'polymer', 'black', K.cyl(r, 0.002, 8), [sx * (x - 0.0005), y, z], [0, PI / 2, 0], { noWear: true });
    }); });
  }
  function band(b, pivot, geoFn, y, z, rot) { // the issue band: one wide and one thin buff stripe, front first
    b.add(pivot, 'paint', 'stencil', geoFn(0.012), [0, y, z], rot, { noWear: true });
    b.add(pivot, 'paint', 'stencil', geoFn(0.004), [0, y, z + 0.016], rot, { noWear: true });
  }

  function common(b, o) {
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('mag', 'root', [0, -0.05, o.magZ]);
    b.pivot('muzzle', 'root', [0, o.boreY, o.muzzleZ]);
    b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
    b.add('root', 'polymer', 'black', K.profile(GRIP, 0.03, 0.003));
    b.add('root', 'paint', 'od', K.box(0.012, 0.007, 0.06, 0.0015), [0, -0.036, -0.036]);
    b.add('root', 'paint', 'od', K.box(0.012, 0.036, 0.008, 0.0015), [0, -0.02, -0.066]);
  }
  // Box magazine in the mag pivot: straight top hidden in the well, lower part bent forward by 'bend'
  function magazine(b, bend, tilt) {
    // Rx(a) turns 'down' (0, -1, 0) into (0, -cos a, -sin a): each part hangs from the end of the one above
    function down(a, d) { return [-Math.cos(a) * d, -Math.sin(a) * d]; }
    var u = bend + tilt, d1 = down(tilt, 0.0375 - 0.003), d2 = down(u, 0.03);
    var y1 = 0.04 + d1[0], z1 = d1[1], y2 = y1 + d2[0], z2 = z1 + d2[1], d3 = down(u, 0.032);
    b.add('mag', 'steel', 'black', K.box(0.024, 0.075, 0.042, 0.002), [0, 0.04, 0], [tilt, 0, 0]);
    b.add('mag', 'steel', 'black', K.box(0.024, 0.06, 0.042, 0.002), [0, y2, z2], [u, 0, 0]);
    var yb = y2 + d3[0], zb = z2 + d3[1], d4 = down(u, -0.0045);
    b.add('mag', 'paint', 'od', K.box(0.03, 0.008, 0.048, 0.002), [0, yb, zb], [u, 0, 0]);
    b.add('mag', 'paint', 'stencil', K.box(0.0305, 0.003, 0.049, 0.0006), [0, yb + d4[0], zb + d4[1]], [u, 0, 0], { noWear: true });
  }
  function sightsAndKnob(b, o) { // rear ears and front post (sight line at about o.top), right-side charging knob
    var rb = o.rearBase || o.top - 0.021, rh = o.top - 0.013 - rb; // rear block from the rail up to the ears
    b.add('root', 'steel', 'black', K.box(0.018, rh, 0.012, 0.0015), [0, rb + rh / 2, o.rearZ]);
    b.add('root', 'steel', 'black', K.box(0.005, 0.014, 0.008, 0.001), [0.0055, o.top - 0.007, o.rearZ]);
    b.add('root', 'steel', 'black', K.box(0.005, 0.014, 0.008, 0.001), [-0.0055, o.top - 0.007, o.rearZ]);
    b.add('root', 'steel', 'black', K.box(0.012, o.top - 0.007 - o.frontBase, 0.014, 0.0015), [0, (o.top - 0.007 + o.frontBase) / 2, o.frontZ]);
    b.add('root', 'steel', 'black', K.box(0.003, 0.008, 0.003, 0.0005), [0, o.top - 0.003, o.frontZ]);
    b.add('root', 'polymer', 'black', K.box(0.002, 0.006, 0.05), [o.knobX - 0.006, o.knobY, o.knobZ + 0.01]); // slot
    b.add('slide', 'steel', 'steel', K.cyl(0.0035, 0.012, 6), [o.knobX, o.knobY, o.knobZ - 0.01], [0, PI / 2, 0]);
    b.add('slide', 'steel', 'steel', K.cyl(0.006, 0.007, 8), [o.knobX + 0.008, o.knobY, o.knobZ - 0.01], [0, PI / 2, 0]);
  }
  function rail(b, y, z, len) {
    b.add('root', 'steel', 'black', K.box(0.016, 0.006, len, 0.001), [0, y, z]);
    for (var i = 0, n = Math.floor(len / 0.022); i < n; i++) b.add('root', 'polymer', 'black', K.box(0.0165, 0.0015, 0.004), [0, y + 0.0025, z + len / 2 - 0.012 - i * 0.022]);
  }
  function bore(b, y, z) { b.add('root', 'polymer', 'black', K.cyl(0.004, 0.003, 8), [0, y, z], null, { noWear: true }); }

  // ---- A. Issue rifle ----
  function optionA() {
    var b = K.builder(), Y = 0.045, HY = 0.04, A = 0.022;
    b.pivot('slide', 'root', [0, 0, 0]);
    common(b, { boreY: Y, muzzleZ: -0.55, magZ: -0.1 });
    b.add('root', 'paint', 'od', K.box(0.03, 0.032, 0.21, 0.002), [0, 0.014, -0.05]);       // lower receiver
    b.add('root', 'paint', 'black', K.box(0.034, 0.03, 0.225, 0.003), [0, 0.045, -0.055]);  // upper receiver
    rail(b, 0.063, -0.055, 0.21);
    b.add('root', 'polymer', 'black', K.box(0.002, 0.012, 0.035), [0.0171, 0.046, 0.0]);    // ejection port
    b.add('root', 'paint', 'od', K.box(0.034, 0.03, 0.05, 0.002), [0, -0.012, -0.1]);      // magazine well
    magazine(b, 0.22, 0);
    sightsAndKnob(b, { top: 0.112, rearZ: 0.03, rearBase: 0.065, frontZ: -0.37, frontBase: 0.06, knobX: 0.023, knobY: 0.05, knobZ: -0.065 });
    // Handguard: eight-sided, olive, a row of vent holes each side, the issue band at the front
    b.add('root', 'paint', 'od', oct(A, 0.22), [0, HY, -0.278], OCT);
    holes(b, 'root', A, HY, [-0.195, -0.231, -0.267, -0.303, -0.339], 0.0052);
    band(b, 'root', function (l) { return oct(A + 0.0004, l); }, HY, -0.376, OCT);
    // Barrel and slotted muzzle brake
    b.add('root', 'steel', 'black', K.cyl(0.0075, 0.13, 8), [0, Y, -0.45]);
    b.add('root', 'steel', 'black', K.cyl(0.0115, 0.035, 8), [0, Y, -0.53]);
    b.add('root', 'polymer', 'black', K.box(0.0235, 0.004, 0.006), [0, Y + 0.004, -0.522]);
    b.add('root', 'polymer', 'black', K.box(0.0235, 0.004, 0.006), [0, Y + 0.004, -0.536]);
    bore(b, Y, -0.549);
    // Fixed stock with two lightening holes, black butt pad
    b.add('root', 'paint', 'od', K.profile([[0.30, -0.065], [0.30, 0.04], [0.285, 0.048], [0.075, 0.05], [0.058, 0.058], [0.058, 0.004], [0.10, 0.004], [0.24, -0.065]], 0.034, 0.002));
    holes(b, 'root', 0.017, 0.028, [0.14, 0.19], 0.009);
    b.add('root', 'polymer', 'black', K.box(0.036, 0.12, 0.012, 0.002), [0, -0.007, 0.306]);
    return finish(b, 'carbine-A');
  }

  // ---- B. Tube rifle ----
  function optionB() {
    var b = K.builder(), Y = 0.045, HY = 0.043, R = 0.025, i;
    b.pivot('slide', 'root', [0, 0, 0]);
    common(b, { boreY: Y, muzzleZ: -0.546, magZ: -0.1 });
    b.add('root', 'paint', 'od', K.box(0.03, 0.032, 0.19, 0.002), [0, 0.014, -0.045]);
    b.add('root', 'paint', 'black', K.cyl(0.02, 0.24, 12), [0, Y, -0.055]);                 // receiver tube
    b.add('root', 'steel', 'steel', K.cyl(0.021, 0.01, 12), [0, Y, 0.07]);                  // rear cap
    rail(b, 0.068, -0.06, 0.16);
    b.add('root', 'paint', 'od', K.box(0.032, 0.034, 0.05, 0.002), [0, -0.012, -0.1]);
    magazine(b, 0.42, 0.05);
    sightsAndKnob(b, { top: 0.089, rearZ: 0.035, frontZ: -0.372, frontBase: 0.065, knobX: 0.026, knobY: Y, knobZ: -0.03 });
    // Round handguard (flats turned to the sides) with a row of vent holes, issue band
    var rot = [0, 0, PI / 12], ap = R * Math.cos(PI / 12);
    b.add('root', 'paint', 'od', K.cyl(R, 0.21, 12), [0, HY, -0.28], rot);
    holes(b, 'root', ap, HY, [-0.2, -0.23, -0.26, -0.29, -0.32], 0.0055);
    band(b, 'root', function (l) { return K.cyl(R + 0.0006, l, 12); }, HY, -0.37, rot);
    // Barrel, six-sided flash hider
    b.add('root', 'steel', 'black', K.cyl(0.0075, 0.12, 8), [0, Y, -0.445]);
    b.add('root', 'steel', 'black', K.cyl(0.011, 0.04, 6), [0, Y, -0.525]);
    for (i = 0; i < 3; i++) b.add('root', 'polymer', 'black', K.box(0.003, 0.0225, 0.02), [0, Y, -0.533], [0, 0, i * PI / 3]);
    bore(b, Y, -0.5455);
    // Skeleton stock: two rods and an olive butt plate with a black pad
    b.add('root', 'steel', 'black', K.cyl(0.006, 0.24, 8), [0, Y, 0.19]);
    b.add('root', 'steel', 'black', K.cyl(0.006, 0.25, 8), [0, -0.0125, 0.1825], [0.347, 0, 0]);
    b.add('root', 'paint', 'od', K.box(0.034, 0.12, 0.016, 0.003), [0, -0.005, 0.31]);
    b.add('root', 'polymer', 'black', K.box(0.036, 0.122, 0.006, 0.001), [0, -0.005, 0.32]);
    return finish(b, 'carbine-B');
  }

  // ---- C. Bullpup ----
  function optionC() {
    var b = K.builder(), Y = 0.042, A = 0.021;
    b.pivot('slide', 'root', [0, 0, 0]);
    common(b, { boreY: Y, muzzleZ: -0.462, magZ: 0.15 });
    // One olive body from the handguard to the butt; the magazine comes out behind the grip
    b.add('root', 'paint', 'od', K.profile([[0.32, -0.07], [0.32, 0.055], [0.30, 0.07], [-0.17, 0.07], [-0.2, 0.05], [-0.2, 0.014], [-0.07, 0.0], [0.075, 0.0], [0.085, -0.03], [0.24, -0.03]], 0.04, 0.003));
    rail(b, 0.073, -0.04, 0.24);
    sightsAndKnob(b, { top: 0.094, rearZ: 0.06, frontZ: -0.16, frontBase: 0.074, knobX: 0.026, knobY: 0.055, knobZ: -0.12 });
    b.add('root', 'polymer', 'black', K.box(0.002, 0.012, 0.035), [0.0201, 0.04, 0.17]);   // ejection port, behind the grip
    holes(b, 'root', 0.02, 0.022, [0.25, 0.285], 0.008);                                   // holes in the butt
    b.add('root', 'polymer', 'black', K.box(0.042, 0.13, 0.012, 0.002), [0, -0.008, 0.326]);
    magazine(b, 0.0, -0.12);
    // Short eight-sided handguard with vent holes and the issue band; black collar where it meets the body
    b.add('root', 'steel', 'black', oct(A + 0.002, 0.01), [0, Y, -0.205], OCT);
    b.add('root', 'paint', 'od', oct(A, 0.13), [0, Y, -0.265], OCT);
    holes(b, 'root', A, Y, [-0.228, -0.258, -0.288], 0.005);
    band(b, 'root', function (l) { return oct(A + 0.0004, l); }, Y, -0.322, OCT);
    b.add('root', 'steel', 'black', K.cyl(0.0075, 0.1, 8), [0, Y, -0.38]);
    b.add('root', 'steel', 'black', K.cyl(0.011, 0.03, 8), [0, Y, -0.445]);
    b.add('root', 'polymer', 'black', K.box(0.0225, 0.004, 0.006), [0, Y + 0.004, -0.445]);
    bore(b, Y, -0.4605);
    return finish(b, 'carbine-C');
  }

  // ---- R373: AK style. Bore at y = 0.045; sight line at 0.112 like option A, so the Carbine's aim pose still fits.
  // furn: [kind, colour] of the stock, grip and handguard ----
  function ak(o) {
    var b = K.builder(), Y = 0.045, F = o.furn, i;
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('mag', 'root', [0, -0.05, -0.105]);
    b.pivot('muzzle', 'root', [0, Y, -0.6]);
    b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
    // Stamped receiver: one long box, a dust cover with a ribbed top, the selector lever on the right
    b.add('root', 'steel', 'black', K.box(0.034, 0.05, 0.25, 0.003), [0, 0.03, -0.075]);
    b.add('root', 'steel', 'black', K.profile([[0.05, 0.055], [0.05, 0.062], [0.03, 0.068], [-0.17, 0.068], [-0.17, 0.055]], 0.03, 0.003));
    for (i = 0; i < 4; i++) b.add('root', 'steel', 'black', K.box(0.031, 0.003, 0.004), [0, 0.069, -0.02 - i * 0.04]);
    b.add('root', 'steel', 'steel', K.box(0.003, 0.008, 0.07, 0.001), [0.0185, 0.042, -0.035], [0.12, 0, 0]); // selector lever
    b.add('root', 'polymer', 'black', K.box(0.002, 0.012, 0.05), [0.0171, 0.044, -0.06]); // ejection port
    for (i = 0; i < 4; i++) b.add('root', 'steel', 'black', K.cyl(0.0022, 0.0345, 6), [0, 0.014 + (i % 2) * 0.02, 0.02 - Math.floor(i / 2) * 0.17], [0, Math.PI / 2, 0]); // rivets
    // Charging handle (the 'slide' pivot: snaps back on each shot) on the right side
    b.add('slide', 'steel', 'steel', K.box(0.006, 0.006, 0.03, 0.001), [0.019, 0.05, -0.115]);
    b.add('slide', 'steel', 'steel', K.cyl(0.006, 0.014, 8), [0.026, 0.05, -0.13], [0, Math.PI / 2, 0]);
    // Rear sight on the receiver, front post on its block at the muzzle (the sight line at 0.112)
    b.add('root', 'steel', 'black', K.box(0.02, 0.03, 0.05, 0.002), [0, 0.083, -0.17]);
    b.add('root', 'steel', 'black', K.box(0.005, 0.014, 0.01, 0.001), [0.0055, 0.105, -0.155]);
    b.add('root', 'steel', 'black', K.box(0.005, 0.014, 0.01, 0.001), [-0.0055, 0.105, -0.155]);
    b.add('root', 'steel', 'black', K.box(0.016, 0.03, 0.03, 0.002), [0, 0.065, -0.53]);
    b.add('root', 'steel', 'black', K.box(0.012, 0.036, 0.012, 0.001), [0, 0.094, -0.53]);
    b.add('root', 'steel', 'black', K.box(0.003, 0.01, 0.003, 0.0005), [0, 0.109, -0.53]);
    // Gas tube over the barrel, handguard round both
    b.add('root', 'steel', 'black', K.cyl(0.011, 0.31, 10), [0, 0.072, -0.36]);
    b.add('root', 'steel', 'black', K.box(0.02, 0.025, 0.02, 0.002), [0, 0.06, -0.52]); // gas block
    if (o.rail) { b.add('root', 'steel', 'black', K.box(0.016, 0.006, 0.12, 0.001), [0, 0.086, -0.29]); for (i = 0; i < 5; i++) b.add('root', 'polymer', 'black', K.box(0.0165, 0.0015, 0.004), [0, 0.0885, -0.24 - i * 0.022]); }
    else b.add('root', F[0], F[1], K.box(0.03, 0.016, 0.16, 0.006), [0, 0.078, -0.29]); // upper handguard over the gas tube
    b.add('root', F[0], F[1], K.profile([[-0.2, 0.06], [-0.2, 0.014], [-0.215, 0.006], [-0.37, 0.006], [-0.385, 0.016], [-0.385, 0.06]], 0.042, 0.006));
    if (o.ribs) for (i = 0; i < 5; i++) b.add('root', 'polymer', 'black', K.box(0.0425, 0.004, 0.006), [0, 0.03, -0.235 - i * 0.03], null, { noWear: true });
    if (o.band) band(b, 'root', function (l) { return K.box(0.0428, 0.0545, l, 0.006); }, 0.033, -0.38, null);
    // Barrel and slant brake
    b.add('root', 'steel', 'black', K.cyl(0.008, 0.21, 8), [0, Y, -0.47]);
    b.add('root', 'steel', 'black', K.cyl(0.0115, 0.05, 8), [0, Y, -0.575]);
    b.add('root', 'steel', 'black', K.box(0.024, 0.012, 0.03, 0.001), [0, Y + 0.008, -0.585], [0.35, 0, 0]); // the slant
    bore(b, Y, -0.6);
    // Pistol grip (the P-9's outline, so the right hand fits) and a deep trigger guard
    b.add('root', F[0], F[1], K.profile([[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]], 0.03, 0.004));
    b.add('root', 'steel', 'black', K.box(0.012, 0.006, 0.07, 0.0015), [0, -0.038, -0.045]);
    b.add('root', 'steel', 'black', K.box(0.012, 0.04, 0.008, 0.0015), [0, -0.02, -0.08]);
    // Stock: a dropped butt, a black steel butt plate
    // Stock: slim at the wrist, dropping to a taller butt; a black steel butt plate
    b.pivot('stock', 'root', [0, 0, 0]); // 2026-11-21: its own pivot, so a Stock attachment can replace it (hidden by AttachModels.mountOn)
    b.add('stock', F[0], F[1], K.profile([[0.05, 0.012], [0.05, 0.052], [0.08, 0.05], [0.325, 0.012], [0.325, -0.092], [0.29, -0.092], [0.12, -0.012], [0.09, 0.006]], 0.034, 0.004));
    b.add('stock', 'steel', 'black', K.box(0.036, 0.108, 0.01, 0.002), [0, -0.04, 0.33]);
    // Banana magazine: four steel sections, each bent further forward, ribbed, with a base plate
    var ang = 0.05, my = 0.06, mz = 0.0;
    for (i = 0; i < 4; i++) {
      var ln = i ? 0.045 : 0.05, cy = my - Math.cos(ang) * ln / 2, cz = mz - Math.sin(ang) * ln / 2;
      b.add('mag', 'steel', 'black', K.box(0.024, ln + 0.002, 0.044, 0.002), [0, cy, cz], [ang, 0, 0]);
      b.add('mag', 'steel', 'black', K.box(0.0255, 0.004, 0.03, 0.001), [0, cy, cz - Math.cos(ang) * 0.004], [ang, 0, 0]); // the rib
      my -= Math.cos(ang) * ln; mz -= Math.sin(ang) * ln; ang += 0.17;
    }
    b.add('mag', 'steel', 'black', K.box(0.028, 0.008, 0.05, 0.002), [0, my - 0.002, mz], [ang - 0.17, 0, 0]); // base plate
    if (o.band) b.add('mag', 'paint', 'stencil', K.box(0.0285, 0.003, 0.051, 0.0006), [0, my - 0.006, mz], [ang - 0.17, 0, 0], { noWear: true });
    return finish(b, o.name);
  }
  function optionK() { return ak({ name: 'carbine-K', furn: ['bakelite', 'akWood'] /* 2026-11-17: no wood in space (Laurent) */ }); }
  function optionL() { return ak({ name: 'carbine-L', furn: ['paint', 'od'], ribs: true, band: true, rail: true }); }

  function finish(b, name) {
    var g = b.build(name);
    g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // Left hand under the handguard: palm below and left, fingers up the right side, thumb along the left.
  // y, a: the handguard's centre height and half width; z: where the index finger sits.
  function leftHand(y, a, z) {
    return {
      grip: { top: [0, y, z], down: [0, 0, 1], along: true, fw: [0, 1, 0], hx: a, hf: a, r: a * 0.5 },
      rows: [0, 0.019, 0.037, 0.054], knuckleSide: 1, walk: 1, knuckleBack: a + 0.009 + 0.012, palm: [0.35, 1, 0],
      thumb: [[-0.03, y - 0.006, z + 0.035], [-0.031, y + 0.002, z + 0.006], [-0.027, y + 0.01, z - 0.018]], thumbUp: [-1, 0.3, 0],
      elbow: [-0.42, -0.3, z + 0.4]
    };
  }
  var LEFT = { A: leftHand(0.04, 0.022, -0.33), B: leftHand(0.043, 0.024, -0.33), C: leftHand(0.042, 0.021, -0.305),
    K: leftHand(0.033, 0.021, -0.31), L: leftHand(0.033, 0.021, -0.31) }; // R373: under the AK's lower handguard
  function grip(id) { return { right: P9Model.grip().right, left: LEFT[id] || LEFT.A }; }

  var made = { A: optionA, B: optionB, C: optionC, K: optionK, L: optionL };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
