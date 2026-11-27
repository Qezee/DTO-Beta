// Bulkhead 12 (config id 'bulkhead'): three look options for Laurent to pick from (3D Assets, Round 37, 2026-11-10).
// Laurent: a Space Pirate tool; the pirates' theme is scavenger, fire and occult. Shapes, marks and colours
// are Claude's proposals (placeholders in CONFIG.weaponModels.colours, sigils are abstract placeholder marks).
//
// BulkheadModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin: top of the pistol grip (the P-9's grip outline), so the right hand uses the P-9's grip pose.
// Named pivots (userData.parts):
//   pump    the forend; slides +z and back after each shot (left hand rides on it)
//   shell   one loose shell under the loading port (hidden; shown and pushed up +y on each shell of a reload)
//   trigger, muzzle (empty: muzzle flash point), charm (hanging charm; Animation can swing it)
// BulkheadModel.grip(id) -> { right, left }: right hand on the pistol grip, left hand under the pump.
var BulkheadModel = (function () {
  var K = WeaponKit, PK = PirateKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Pipe pump', note: 'Built from ship pipe: barrel and shell tube held by hose clamps, a bolted scrap-plate receiver with a painted eye sigil, a cord-wrapped pump, a red strut stock, a scorched bell muzzle and a bone tag hanging from the front clamp.' },
    B: { name: 'B. Hatch breaker', note: 'Picked (R149). Heavy: slabs of oxblood bulkhead door bolted on as the receiver, filthy, old hazard stripes and the pirates\' red hand (R152), old blood smeared on the pump, door, shroud and butt (R151), the barrel inside a scorched vented heat shroud, a ribbed square pump, a welded rod stock with a tooth charm.' },
    C: { name: 'C. Reliquary', note: 'Occult first: brass receiver with a crown sigil, bone grip and bone pump, red cord bound round the barrel, a wide brass bell muzzle, wax drips, a bone-white stock with two charms.' }
  };

  function shell(b) { // the loose shell (red hull, brass base) along z
    b.add('shell', 'rusty', 'oxblood', K.cyl(0.0095, 0.05, 8), [0, 0, 0.004]);
    b.add('shell', 'steel', 'brass', K.cyl(0.0102, 0.012, 8), [0, 0, 0.034]);
  }
  function common(b, o) {
    PK.lower(b, o);
    b.pivot('pump', 'root', [0, o.tubeY, o.pumpZ]);
    b.pivot('shell', 'root', [0, -0.03, -0.1]);
    b.pivot('muzzle', 'root', [0, o.boreY, o.muzzleZ]);
    b.add('root', 'polymer', 'polymer', K.box(0.026, 0.004, 0.06), [0, -0.0015, -0.1], null, { noWear: true }); // loading port
    shell(b);
  }
  function bore(b, y, z, r) { b.add('root', 'polymer', 'polymer', K.cyl(r || 0.009, 0.003, 10), [0, y, z], null, { noWear: true }); }

  // ---- A. Pipe pump ----
  function optionA() {
    var b = K.builder(), Y = 0.044, TY = 0.012;
    common(b, { boreY: Y, tubeY: TY, pumpZ: -0.24, muzzleZ: -0.565 });
    // Receiver: a slab of scrap plate, bolted, with the eye sigil on both sides
    b.add('root', 'rusty', 'scrap', K.box(0.042, 0.066, 0.21, 0.003), [0, 0.031, -0.025]);
    b.add('root', 'polymer', 'polymer', K.box(0.002, 0.014, 0.045), [0.0212, 0.046, -0.04]); // ejection port
    [1, -1].forEach(function (s) {
      PK.bolts(b, 'root', s, 0.021, [[0.056, 0.06], [0.006, 0.06], [0.056, -0.11], [0.006, -0.11]]);
      PK.sigil(b, 'root', 'bone', s, 0.021, 0.024, 0.02, 0.014, 'eye');
    });
    b.add('root', 'steel', 'soot', K.box(0.008, 0.006, 0.02), [0, 0.067, 0.06]);             // rear notch block
    PK.weld(b, 'root', [0, 0.057, -0.13], 0.036, [0, 0, PI / 2]);
    // Barrel, shell tube, clamps, scorched bell muzzle, brass bead
    b.add('root', 'steel', 'slide', K.cyl(0.012, 0.4, 10), [0, Y, -0.33]);
    b.add('root', 'scorch', 'soot', K.cyl(0.0122, 0.09, 10), [0, Y, -0.485]);
    b.add('root', 'scorch', 'soot', K.cyl(0.0125, 0.035, 10, 0.017), [0, Y, -0.545]);
    bore(b, Y, -0.5635, 0.0125);
    b.add('root', 'steel', 'brass', K.cyl(0.0025, 0.004, 6), [0, Y + 0.014, -0.52], [PI / 2, 0, 0]);
    b.add('root', 'steel', 'slide', K.cyl(0.011, 0.34, 10), [0, TY, -0.3]);
    b.add('root', 'steel', 'steel', K.cyl(0.012, 0.01, 10), [0, TY, -0.472]);
    b.add('root', 'steel', 'steel', K.box(0.03, 0.06, 0.012, 0.002), [0, 0.028, -0.455]);    // barrel-to-tube clamp
    PK.clamp(b, 'root', 0.012, [0, Y, -0.39]);
    // Pump: cord-wrapped tube with steel collars
    PK.wrap(b, 'pump', 0.021, 0.11, [0, 0, 0]);
    b.add('pump', 'steel', 'steel', K.cyl(0.0225, 0.008, 10), [0, 0, -0.06]);
    b.add('pump', 'steel', 'steel', K.cyl(0.0225, 0.008, 10), [0, 0, 0.06]);
    // Stock: a red strut with a lightening hole, rubber pad
    b.add('root', 'rusty', 'oxblood', K.profile([[0.32, -0.08], [0.32, 0.048], [0.30, 0.058], [0.09, 0.062], [0.075, 0.062], [0.075, 0.0], [0.11, -0.005], [0.26, -0.08]], 0.036, 0.002));
    PK.holes(b, 'root', 0.018, 0.012, [0.2], 0.017);
    b.add('root', 'polymer', 'polymer', K.box(0.038, 0.142, 0.012, 0.002), [0, -0.012, 0.326]);
    // Charm hanging from the front clamp (right side)
    b.pivot('charm', 'root', [0.018, 0.0, -0.455]);
    PK.charm(b, 'charm', 0.035, 'tag');
    return finish(b, 'bulkhead-A');
  }

  // ---- B. Hatch breaker ----
  function optionB() {
    var b = K.builder(), Y = 0.046, TY = 0.012, i;
    common(b, { boreY: Y, tubeY: TY, pumpZ: -0.235, muzzleZ: -0.555 });
    b.add('root', 'filthy', 'soot', K.box(0.04, 0.066, 0.2, 0.003), [0, 0.031, -0.02]);      // inner receiver
    // Bulkhead door slab bolted on each side (R151: oxblood, filthy): hazard stripes, the red hand (R152)
    [1, -1].forEach(function (s) {
      b.add('root', 'filthy', 'darkRed', K.box(0.006, 0.07, 0.17, 0.0015), [s * 0.023, 0.032, -0.03]);
      b.add('root', 'rusty', 'scrap', K.box(0.002, 0.06, 0.05, 0.0006), [s * 0.027, 0.032, 0.022]); // scrap patch so the hand reads on the red
      PK.hand(b, 'root', s, 0.028, 0.031, 0.022, 0.054, s * 0.12);
      for (i = 0; i < 4; i++) b.add('root', 'filthy', 'hazard', K.box(0.0008, 0.07, 0.012), [s * 0.0262, 0.032, -0.1 + i * 0.024], [PI / 4, 0, 0], { noWear: true, scale: [1, 0.72, 1] });
      PK.bolts(b, 'root', s, 0.026, [[0.061, 0.045], [0.003, 0.045], [0.061, -0.105], [0.003, -0.105], [0.061, -0.03], [0.003, -0.03]]);
    });
    PK.smear(b, 'root', -1, 0.026, 0.024, -0.075, 0.06, 0.25);   // old blood (R151), mostly on bare metal where it shows
    PK.smear(b, 'root', 'up', 0.063, -0.37, 0, 0.1, 0.18);
    PK.smear(b, 'root', 1, 0.017, Y - 0.002, -0.43, 0.085, 0.1);
    PK.smear(b, 'root', 'up', 0.064, 0.03, 0, 0.06, -0.4);
    b.add('root', 'steel', 'soot', K.box(0.012, 0.008, 0.03), [0, 0.068, 0.05]);
    // Heat shroud over the barrel: scorched, vented both sides
    b.add('root', 'steel', 'slide', K.cyl(0.012, 0.42, 8), [0, Y, -0.34]);
    b.add('root', 'scorch', 'soot', K.box(0.034, 0.034, 0.26, 0.003), [0, Y, -0.4]);
    PK.holes(b, 'root', 0.017, Y, [-0.31, -0.345, -0.38, -0.415, -0.45, -0.485], 0.0062);
    b.add('root', 'scorch', 'soot', K.box(0.03, 0.03, 0.02, 0.003), [0, Y, -0.542]);
    bore(b, Y, -0.5525, 0.0105);
    b.add('root', 'steel', 'steel', K.box(0.004, 0.008, 0.006), [0, Y + 0.021, -0.52]);
    b.add('root', 'steel', 'slide', K.cyl(0.011, 0.33, 10), [0, TY, -0.295]);
    b.add('root', 'steel', 'steel', K.box(0.028, 0.012, 0.012, 0.002), [0, TY + 0.012, -0.462]);
    // Square ribbed pump block
    b.add('pump', 'filthy', 'darkRed', K.box(0.044, 0.036, 0.12, 0.004), [0, -0.002, 0]);
    PK.smear(b, 'pump', 1, 0.022, 0.004, 0.005, 0.07, -0.15);
    for (i = 0; i < 5; i++) b.add('pump', 'steel', 'soot', K.box(0.046, 0.006, 0.006, 0.001), [0, -0.012, -0.044 + i * 0.022]);
    // Welded rod stock with a plate butt and a tooth charm
    b.pivot('stock', 'root', [0, 0, 0]); // 2026-11-21: its own pivot, so a Stock attachment can replace it
    b.add('stock', 'steel', 'soot', K.cyl(0.006, 0.25, 8), [0, 0.05, 0.2]);
    b.add('stock', 'steel', 'soot', K.cyl(0.006, 0.27, 8), [0, -0.016, 0.195], [0.37, 0, 0]);
    PK.weld(b, 'stock', [0, 0.05, 0.085], 0.02, [0, 0, PI / 2]);
    PK.weld(b, 'stock', [0, -0.065, 0.315], 0.02, [0, 0, PI / 2]);
    b.add('stock', 'filthy', 'darkRed', K.box(0.036, 0.15, 0.012, 0.003), [0, -0.012, 0.325]);
    PK.smear(b, 'stock', 1, 0.018, -0.03, 0.325, 0.07, -1.3);
    b.add('stock', 'filthy', 'hazard', K.box(0.0368, 0.02, 0.0124), [0, 0.03, 0.325], [PI / 4, 0, 0], { noWear: true, scale: [1, 0.7, 0.7] });
    b.pivot('charm', 'root', [0.004, 0.02, 0.24]);
    PK.charm(b, 'charm', 0.04, 'tooth');
    return finish(b, 'bulkhead-B');
  }

  // ---- C. Reliquary ----
  function optionC() {
    var b = K.builder(), Y = 0.044, TY = 0.012, i;
    common(b, { boreY: Y, tubeY: TY, pumpZ: -0.24, muzzleZ: -0.575, grip: ['bone', 'bone'], guard: ['steel', 'brass'] });
    b.add('root', 'steel', 'brass', K.box(0.04, 0.066, 0.2, 0.004), [0, 0.031, -0.025]);
    b.add('root', 'polymer', 'polymer', K.box(0.002, 0.013, 0.042), [0.0202, 0.047, -0.04]);
    [1, -1].forEach(function (s) { PK.sigil(b, 'root', 'oxblood', s, 0.02, 0.024, 0.02, 0.014, 'crown'); });
    // wax drips down the right side from the top edge
    [[0.03, 0.012], [-0.07, 0.02], [-0.095, 0.009]].forEach(function (d) {
      b.add('root', 'bone', 'bone', K.box(0.003, d[1], 0.006, 0.001), [0.0205, 0.064 - d[1] / 2, d[0]]);
      b.add('root', 'bone', 'bone', K.cyl(0.0035, 0.004, 6), [0.0205, 0.064 - d[1], d[0]], [PI / 2, 0, 0]);
    });
    // Barrel bound in red cord, wide brass bell muzzle
    b.add('root', 'steel', 'slide', K.cyl(0.012, 0.36, 10), [0, Y, -0.305]);
    PK.wrap(b, 'root', 0.0135, 0.06, [0, Y, -0.395]);
    b.add('root', 'steel', 'brass', K.cyl(0.0125, 0.03, 10), [0, Y, -0.495]);
    b.add('root', 'steel', 'brass', K.cyl(0.0135, 0.07, 10, 0.026), [0, Y, -0.54]);
    bore(b, Y, -0.5755, 0.022);
    b.add('root', 'steel', 'brass', K.cyl(0.003, 0.005, 6), [0, Y + 0.0155, -0.49], [PI / 2, 0, 0]);
    b.add('root', 'steel', 'slide', K.cyl(0.011, 0.32, 10), [0, TY, -0.29]);
    b.add('root', 'steel', 'brass', K.cyl(0.012, 0.012, 10), [0, TY, -0.454]);
    b.add('root', 'steel', 'brass', K.box(0.028, 0.056, 0.01, 0.002), [0, 0.028, -0.44]);
    // Bone pump with grooves
    b.add('pump', 'bone', 'bone', K.cyl(0.021, 0.12, 10), [0, 0, 0]);
    for (i = 0; i < 4; i++) b.add('pump', 'polymer', 'polymer', K.cyl(0.0213, 0.003, 10), [0, 0, -0.036 + i * 0.024], null, { noWear: true });
    // Bone-white stock, cord at the wrist, two charms
    b.add('root', 'bone', 'bone', K.profile([[0.32, -0.08], [0.32, 0.046], [0.30, 0.056], [0.09, 0.058], [0.075, 0.06], [0.075, 0.0], [0.11, -0.008], [0.26, -0.08]], 0.034, 0.003));
    b.add('root', 'cloth', 'wrap', K.box(0.0365, 0.05, 0.03, 0.004), [0, 0.03, 0.105]);
    b.add('root', 'polymer', 'polymer', K.box(0.036, 0.14, 0.012, 0.002), [0, -0.012, 0.326]);
    b.pivot('charm', 'root', [0.018, 0.012, 0.12]);
    PK.charm(b, 'charm', 0.03, 'tooth');
    b.pivot('charm2', 'charm', [-0.004, 0, 0.012]);
    PK.charm(b, 'charm2', 0.045, 'tag');
    return finish(b, 'bulkhead-C');
  }

  function finish(b, name) {
    var g = b.build(name);
    g.userData.muzzle = g.userData.parts.muzzle;
    g.userData.parts.shell.visible = false;
    return g;
  }

  var LEFT = { A: PK.leftHand(0.012, 0.021, -0.262), B: PK.leftHand(0.01, 0.022, -0.258), C: PK.leftHand(0.012, 0.021, -0.262) };
  function grip(id) { return { right: P9Model.grip().right, left: LEFT[id] || LEFT.A }; }

  var made = { A: optionA, B: optionB, C: optionC };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
