// Arc Pistol (config id 'arc', ARC PISTOL, Plasma Charge family): three look options for Laurent to pick from
// (3D Assets, Round 41, 2026-11-11). Laurent: "Sci-fi looking pistol". Shapes are Claude's proposals within that;
// colours are placeholders in CONFIG.weaponModels.colours (sciWhite, sciDark, plasma, wire).
//
// ArcModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin: top of the grip (the P-9's grip outline), so both hands use P9Model.grip(). Bore axis at y = 0.028.
// Named pivots (userData.parts):
//   mag      the power cell: since 2026-11-21 the full-size Plasma Charge cell (as in the Plasma Repeater and Coil Rifle), loaded
//            from below into a well in front of the trigger guard (broom-handle pistol layout); it drops straight down on a reload
//   trigger, muzzle (empty: flash point)
//   Plasma parts use the emissive 'plasma' texture; the game makes them flare on a shot (CONFIG.weaponModels.motion.plasmaFlash).
var ArcModel = (function () {
  var K = WeaponKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Sleek', note: 'A smooth off-white shell over a dark frame, a glowing plasma strip down each side, a rounded nose with a dark emitter ring and a glowing core. The power cell in the grip has a glowing window.' },
    B: { name: 'B. Spark gap', note: 'Picked (R162). A dark frame with a round capacitor tube on top, two copper prongs out front with a glowing spark between them, copper windings at the back of the tube, vent slots.' },
    C: { name: 'C. Ring emitter', note: 'A chunky off-white body with a short barrel through three glowing rings (like the old box viewmodel), cooling fins on top, a dark grip.' }
  };
  var Y = 0.028;
  var WELL = [0, -0.009, -0.095], CELL = { r: 0.017, h: 0.068 }; // 2026-11-21: the cell's well (top, root space) and the cell's size
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];

  function common(b, o) {
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('mag', 'root', WELL); // the top of the cell's well, under the frame in front of the trigger guard
    b.pivot('muzzle', 'root', [0, Y, o.muzzleZ]);
    b.add('trigger', 'steel', 'steel', K.profile([[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]], 0.006, 0.001));
    b.add('root', o.gripKind || 'polymer', o.grip || 'sciDark', K.profile(GRIP, 0.031, 0.003));
    // Trigger guard: one smooth loop
    b.add('root', o.guardKind || 'paint', o.guard || 'sciDark', K.box(0.011, 0.006, 0.058, 0.0018), [0, -0.034, -0.036]);
    b.add('root', o.guardKind || 'paint', o.guard || 'sciDark', K.box(0.011, 0.03, 0.007, 0.0018), [0, -0.021, -0.066], [0.15, 0, 0]);
    // Power cell (2026-11-21, Laurent: "rework the Arc Pistol's visual so that it can be used with the Plasma Charge in its actual
    // size"): the Plasma Charge cell at the Plasma Repeater's and Coil Rifle's size (r 1.7 cm, 6.8 cm; too wide for the grip), standing
    // in a well in front of the trigger guard, terminal up into the frame, its glowing window just under the well's collar.
    // The well: a dark block under the frame front, a collar round the cell's top, a release latch on the collar's front.
    b.add('root', 'steel', 'sciDark', K.box(0.03, 0.01, 0.046, 0.002), [0, WELL[1] + 0.003, WELL[2]]);
    b.add('root', 'steel', 'sciDark', K.cyl(CELL.r + 0.0035, 0.012, 14), [0, WELL[1] - 0.007, WELL[2]], [PI / 2, 0, 0]);
    b.add('root', 'steel', 'steel', K.box(0.008, 0.007, 0.005, 0.001), [0, WELL[1] - 0.007, WELL[2] - CELL.r - 0.005]);
    K.plasmaCell(b, 'mag', [0, 0.004 - CELL.h / 2, 0], CELL.r, CELL.h);
  }
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }
  function sights(b, kind, colour, frontZ, rearZ, top) { // low rear notch and front post, sight line at 'top'
    b.add('root', kind, colour, K.box(0.004, 0.006, 0.007, 0.001), [0, top - 0.003, frontZ]);
    [1, -1].forEach(function (s) { b.add('root', kind, colour, K.box(0.0065, 0.007, 0.008, 0.001), [s * 0.0068, top - 0.0035, rearZ]); });
    b.add('root', 'plasma', 'plasma', K.box(0.0016, 0.0016, 0.0016), [0, top - 0.0012, frontZ - 0.0036], null, { noWear: true }); // glowing dot
  }

  // ---- A. Sleek ----
  function optionA() {
    var b = K.builder(), W = 'plastic', S = 'sciWhite';
    common(b, { muzzleZ: -0.178 });
    // Upper shell: long smooth body, sloped back, rounded nose (a fat cylinder cap at the front)
    b.add('root', W, S, K.profile([[0.042, 0.012], [0.042, 0.034], [0.026, 0.05], [-0.13, 0.05], [-0.155, 0.044], [-0.155, 0.012]], 0.03, 0.004));
    b.add('root', W, S, K.cyl(0.019, 0.02, 12), [0, Y + 0.002, -0.16]);
    b.add('root', 'steel', 'sciDark', K.cyl(0.013, 0.006, 12, 0.012), [0, Y + 0.002, -0.172]); // emitter ring
    b.add('root', 'plasma', 'plasma', K.cyl(0.0075, 0.004, 10), [0, Y + 0.002, -0.1745], null, { noWear: true }); // glowing core
    // Dark frame under the shell
    b.add('root', 'paint', 'sciDark', K.profile([[0.044, -0.002], [0.044, 0.013], [-0.14, 0.013], [-0.14, -0.006], [-0.072, -0.012], [-0.012, -0.012]], 0.026, 0.002));
    // Glowing strip down each side, in a dark recess
    [1, -1].forEach(function (s) {
      b.add('root', 'steel', 'sciDark', K.box(0.0012, 0.008, 0.13), [s * 0.0152, 0.033, -0.06], null, { noWear: true });
      b.add('root', 'plasma', 'plasma', K.box(0.0012, 0.003, 0.12), [s * 0.0158, 0.033, -0.06], null, { noWear: true });
    });
    sights(b, 'steel', 'sciDark', -0.13, 0.03, 0.056);
    return finish(b, 'arc-A');
  }

  // ---- B. Spark gap ----
  function optionB() {
    var b = K.builder(), D = 'sciDark', i;
    common(b, { muzzleZ: -0.19, gripKind: 'polymer', grip: 'sciDark', guardKind: 'steel', guard: 'sciDark', cellBase: 'sciWhite' });
    // Frame body (dark painted metal) with vent slots each side
    b.add('root', 'paint', D, K.profile([[0.042, -0.002], [0.042, 0.03], [0.034, 0.036], [-0.11, 0.036], [-0.12, 0.026], [-0.12, -0.006], [-0.072, -0.012], [-0.012, -0.012]], 0.028, 0.0025));
    for (i = 0; i < 4; i++) [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.012, 0.004), [s * 0.0142, 0.016, -0.03 - i * 0.012], null, { noWear: true }); });
    // Capacitor tube on top: off-white, copper windings at the back, a glowing band through a slot
    b.add('root', 'plastic', 'sciWhite', K.cyl(0.014, 0.13, 12), [0, 0.048, -0.045]);
    b.add('root', 'winding', 'wire', K.cyl(0.0152, 0.03, 12), [0, 0.048, 0.0]);
    b.add('root', 'steel', 'steel', K.cyl(0.0155, 0.004, 12), [0, 0.048, 0.017]);
    b.add('root', 'plasma', 'plasma', K.box(0.0302, 0.004, 0.05), [0, 0.048, -0.07], null, { noWear: true });
    // Two copper prongs out front (above and below the bore) with the spark between them
    [1, -1].forEach(function (s) {
      b.add('root', 'steel', 'wire', K.box(0.006, 0.005, 0.06, 0.001), [0, Y + s * 0.013, -0.15]);
      b.add('root', 'steel', 'wire', K.box(0.006, 0.008, 0.006, 0.001), [0, Y + s * 0.0105, -0.178]); // tips turned in
    });
    b.add('root', 'plasma', 'plasma', K.box(0.003, 0.013, 0.003), [0, Y, -0.178], [0, 0, 0.25], { noWear: true }); // the spark
    b.add('root', 'steel', 'sciDark', K.cyl(0.006, 0.02, 8), [0, Y, -0.13]); // insulator post between the prongs
    // Sights on the tube
    sights(b, 'steel', D, -0.105, 0.012, 0.068);
    return finish(b, 'arc-B');
  }

  // ---- C. Ring emitter ----
  function optionC() {
    var b = K.builder(), W = 'plastic', S = 'sciWhite', i;
    common(b, { muzzleZ: -0.2 });
    // Chunky body
    b.add('root', W, S, K.profile([[0.044, -0.002], [0.044, 0.042], [0.03, 0.052], [-0.085, 0.052], [-0.095, 0.042], [-0.095, -0.004], [-0.072, -0.012], [-0.012, -0.012]], 0.034, 0.004));
    // Barrel through three glowing rings, each in a dark collar
    b.add('root', 'steel', 'sciDark', K.cyl(0.0085, 0.11, 10), [0, Y, -0.145]);
    for (i = 0; i < 3; i++) {
      var z = -0.11 - i * 0.03;
      b.add('root', 'steel', 'sciDark', K.cyl(0.02, 0.008, 12), [0, Y, z]);
      b.add('root', 'plasma', 'plasma', K.cyl(0.0205, 0.0035, 12), [0, Y, z], null, { noWear: true });
    }
    b.add('root', 'steel', 'sciDark', K.cyl(0.011, 0.01, 10, 0.012), [0, Y, -0.195]);
    b.add('root', 'plasma', 'plasma', K.cyl(0.006, 0.003, 8), [0, Y, -0.2005], null, { noWear: true });
    // Cooling fins on top, a glowing window on each side
    for (i = 0; i < 5; i++) b.add('root', 'steel', 'sciDark', K.box(0.026, 0.006, 0.003), [0, 0.055, -0.07 + i * 0.012]);
    [1, -1].forEach(function (s) { b.add('root', 'plasma', 'plasma', K.box(0.0012, 0.01, 0.03), [s * 0.0172, 0.03, -0.045], null, { noWear: true }); });
    sights(b, 'steel', 'sciDark', -0.08, 0.035, 0.064);
    return finish(b, 'arc-C');
  }

  function grip() { return P9Model.grip(); }
  var made = { A: optionA, B: optionB, C: optionC };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
