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
    D: { name: 'D. Combat shotgun', note: 'From Laurent\'s picture (2026-11-28): olive-black angular receiver with a deep rear housing and a stepped lower lobe, a fat vented barrel shroud on top, a steel block and thin magazine tube under it, an olive ribbed forend that racks, a black light cylinder at the front, a black pistol grip with rubber panels, a top rail with a notch and a post; no beige parts (Laurent, 2026-11-28).' },
    E: { name: 'E. Breacher', note: 'From Laurent\'s two pictures (2026-11-28): the black tactical pump gun (round barrel with a front sight, magazine tube with a knurled cap, a long slotted handguard that racks, a big oval loading port, a side shell holder, a flared pistol grip) built with the black sci-fi rifle\'s angular faceted receiver, diagonal panel lines, grey rear panel, small yellow chevrons, block sight on the rail and skeleton stock.' },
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


  // ---- D. Combat shotgun (Laurent's picture, 2026-11-28: the top of three combat shotgun renders) ----
  // Olive-black angular receiver and a deep rear housing with a stepped lower lobe (its own 'stock' pivot, so a Stock
  // attachment can replace it), a fat dark barrel shroud on top with a vented rib, a steel block under it, an olive ribbed
  // forend that racks (the pump) over a thin magazine tube, a black light cylinder at the front, a black pistol grip with
  // rubber panels (no beige parts, 2026-11-28), a rail with a rear notch and a front post.
  function optionD() {
    var b = K.builder(), i, OL = 'shotOlive', DK = 'sciDark', Y = 0.073;
    PK.lower(b, { grip: ['polymer', 'polymer'], guard: ['steel', DK] }); // 2026-11-28 (Laurent): no beige parts, the grip is black polymer
    b.add('root', 'steel', DK, K.box(0.014, 0.008, 0.1, 0.002), [0, -0.0425, -0.05]);                    // a longer, angular guard
    b.add('root', 'steel', DK, K.box(0.014, 0.04, 0.01, 0.002), [0, -0.024, -0.1]);
    b.pivot('pump', 'root', [0, 0, -0.32]);
    b.pivot('shell', 'root', [0, -0.03, -0.095]);
    b.pivot('muzzle', 'root', [0, Y, -0.548]);
    b.pivot('stock', 'root', [0, 0, 0]);
    shell(b);
    // Receiver (front half) and the black trigger housing under it with the loading port
    b.add('root', 'paint', OL, K.profile([[-0.085, 0.085], [-0.05, 0.085], [-0.04, 0.091], [0.052, 0.091], [0.052, -0.007], [-0.013, -0.007], [-0.085, 0.02]], 0.044, 0.003));
    b.add('root', 'steel', DK, K.profile([[-0.17, 0.004], [-0.013, 0.004], [-0.013, -0.03], [-0.17, -0.03], [-0.19, -0.012]], 0.036, 0.003));
    b.add('root', 'polymer', 'polymer', K.box(0.026, 0.004, 0.05), [0, -0.0305, -0.095], null, { noWear: true });
    b.add('root', 'polymer', 'polymer', K.box(0.002, 0.014, 0.045), [0.0221, 0.062, -0.03], null, { noWear: true }); // ejection port
    b.add('root', 'steel', 'steel', K.box(0.007, 0.006, 0.03, 0.001), [0.0255, 0.062, 0.012]);                       // charging handle
    [0.04, 0.075].forEach(function (y) { [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.0014, 0.11), [s * 0.0222, y, -0.02], null, { noWear: true }); }); }); // panel seams
    // Rail on top with cross ribs, rear notch ears, front post
    b.add('root', 'steel', DK, K.box(0.018, 0.004, 0.15, 0.001), [0, 0.093, -0.005]);
    for (i = 0; i < 6; i++) b.add('root', 'steel', DK, K.box(0.02, 0.0026, 0.007), [0, 0.0955, 0.055 - i * 0.026]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', DK, K.box(0.004, 0.014, 0.01, 0.001), [s * 0.008, 0.1, 0.025]); });
    b.add('root', 'steel', DK, K.box(0.003, 0.012, 0.006, 0.001), [0, 0.108, -0.5]);
    // Barrel shroud on top: a fat tube with a vented rib, two bands, a collar and a dark bore
    b.add('root', 'steel', DK, K.cyl(0.027, 0.48, 12), [0, Y, -0.31]);
    b.add('root', 'steel', DK, K.box(0.013, 0.004, 0.4, 0.001), [0, Y + 0.0285, -0.32]);
    for (i = 0; i < 6; i++) [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.007, 0.03), [s * 0.0272, Y + 0.008, -0.12 - i * 0.052], null, { noWear: true }); }); // side vents
    [-0.2, -0.4].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.0285, 0.008, 12), [0, Y, z]); });
    b.add('root', 'steel', 'steel', K.cyl(0.0292, 0.022, 12), [0, Y, -0.538]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.017, 0.003, 10), [0, Y, -0.5505], null, { noWear: true });
    // Steel block under the shroud (the forend slides under it), the thin magazine tube, the light cylinder
    b.add('root', 'steel', DK, K.box(0.04, 0.016, 0.21, 0.002), [0, 0.0385, -0.325]);
    b.add('root', 'steel', 'steel', K.cyl(0.0075, 0.17, 8), [0, 0.014, -0.15]);
    b.add('root', 'steel', DK, K.box(0.02, 0.03, 0.02, 0.002), [0, 0.012, -0.425]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.019, 0.07, 10), [0, -0.002, -0.458]);
    b.add('root', 'steel', 'steel', K.cyl(0.0205, 0.006, 10), [0, -0.002, -0.4]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.013, 0.003, 10), [0, -0.002, -0.4945], null, { noWear: true });
    // The olive forend (the pump; was tan until 2026-11-28, Laurent: no beige parts): flared, ribbed underneath, vent slots, a steel plate on top
    b.add('pump', 'paint', OL, K.profile([[-0.085, 0.03], [0.085, 0.03], [0.085, -0.02], [0.06, -0.04], [-0.07, -0.04], [-0.085, -0.015]], 0.046, 0.003));
    for (i = 0; i < 5; i++) b.add('pump', 'polymer', 'polymer', K.box(0.048, 0.003, 0.008, 0.001), [0, -0.0395, -0.05 + i * 0.024], null, { noWear: true });
    [1, -1].forEach(function (s) { for (i = 0; i < 3; i++) b.add('pump', 'polymer', 'polymer', K.box(0.0012, 0.008, 0.026), [s * 0.0232, 0.0, -0.03 + i * 0.04], null, { noWear: true }); });
    b.add('pump', 'steel', DK, K.box(0.036, 0.003, 0.05, 0.001), [0, 0.0315, -0.045]);
    b.add('pump', 'paint', OL, K.box(0.05, 0.012, 0.012, 0.002), [0, -0.034, -0.088]);                 // flared front lip
    PK.bolts(b, 'pump', 1, 0.0234, [[0.02, -0.07], [0.02, 0.0]]); PK.bolts(b, 'pump', -1, 0.0234, [[0.02, -0.07], [0.02, 0.0]]);
    // Rear housing (the 'stock' pivot): the deep angled block with a stepped lower lobe, a raised darker panel, vents, bolts
    b.add('stock', 'paint', OL, K.profile([[0.05, 0.091], [0.17, 0.086], [0.2, 0.074], [0.272, 0.07], [0.277, 0.033], [0.27, -0.007], [0.21, -0.013], [0.158, -0.043], [0.097, -0.043], [0.05, -0.007]], 0.048, 0.004));
    b.add('stock', 'steel', DK, K.profile([[0.1, 0.07], [0.22, 0.064], [0.255, 0.05], [0.255, 0.0], [0.2, -0.004], [0.1, 0.002]], 0.052, 0.002));
    [1, -1].forEach(function (s) { for (i = 0; i < 3; i++) b.add('stock', 'polymer', 'polymer', K.box(0.0012, 0.008, 0.03), [s * 0.0265, 0.045 - i * 0.017, 0.15 + i * 0.012], null, { noWear: true }); });
    [1, -1].forEach(function (s) { PK.bolts(b, 'stock', s, 0.026, [[0.062, 0.235], [0.002, 0.235], [-0.03, 0.12]]); });
    // Grip rubber panels
    [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.056, 0.022, 0.0005), [s * 0.0156, -0.058, 0.03], [0.29, 0, 0], { noWear: true }); });
    b.add('root', 'steel', 'steel', K.cyl(0.0215, 0.004, 10), [0, -0.002, -0.4955]);                            // light ring
    var g = finish(b, 'bulkhead-D');
    return g;
  }

  // ---- E. Breacher (Laurent's two pictures, 2026-11-28: a black tactical pump shotgun and a black sci-fi rifle) ----
  // From the pump gun: a round barrel with a front sight and the magazine tube under it with a knurled cap, a long
  // slotted handguard that racks (the pump), a big oval loading port, a side shell holder, a flared pistol grip.
  // From the sci-fi rifle: an angular faceted black receiver with diagonal panel lines, a grey rear panel, small
  // yellow chevrons, a rail with a block sight on top, a skeleton stock of straight bars (its own 'stock' pivot).
  function optionE() {
    var b = K.builder(), i, BK = 'black', DK = 'sciDark', GR = 'frame', Y = 0.062, TY = 0.02, S = [1, -1];
    PK.lower(b, { grip: ['polymer', 'polymer'], guard: ['steel', DK] });
    b.add('root', 'polymer', 'polymer', K.box(0.032, 0.008, 0.05, 0.002), [0, -0.104, 0.05], [-0.06, 0, 0]);    // flared grip foot
    [1, -1].forEach(function (s) { for (i = 0; i < 3; i++) b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.003, 0.018), [s * 0.0156, -0.03 - i * 0.012, 0.012 + i * 0.0035], [0.29, 0, 0], { noWear: true }); }); // grip ribs
    b.pivot('pump', 'root', [0, 0.034, -0.325]);
    b.pivot('shell', 'root', [0, -0.03, -0.095]);
    b.pivot('muzzle', 'root', [0, Y, -0.575]);
    b.pivot('stock', 'root', [0, 0, 0]);
    shell(b);
    // Receiver: an angular faceted block, chamfered nose and a raised spine; the black trigger housing under it
    b.add('root', 'plastic', BK, K.profile([[-0.13, 0.08], [-0.11, 0.096], [0.07, 0.096], [0.085, 0.082], [0.085, -0.007], [-0.012, -0.007], [-0.13, 0.012]], 0.046, 0.003));
    b.add('root', 'steel', DK, K.profile([[-0.15, 0.012], [-0.012, 0.012], [-0.012, -0.03], [-0.15, -0.03], [-0.165, -0.012]], 0.036, 0.003));
    b.add('root', 'polymer', 'polymer', K.box(0.026, 0.004, 0.05), [0, -0.0305, -0.095], null, { noWear: true }); // loading port
    S.forEach(function (s) {
      // the oval port (pump gun) and diagonal panel lines (sci-fi rifle)
      b.add('root', 'polymer', 'polymer', K.box(0.002, 0.024, 0.07), [s * 0.0231, 0.056, -0.05], null, { noWear: true });
      [[-0.115, 0.4], [0.0, -0.4], [0.035, 0.4]].forEach(function (q) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.0016, 0.1), [s * 0.0232, 0.05, q[0]], [q[1], 0, 0], { noWear: true }); });
      b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.0016, 0.2), [s * 0.0232, 0.017, -0.025], null, { noWear: true });
      b.add('root', 'paint', 'axeYellow', K.box(0.0012, 0.004, 0.006), [s * 0.0234, 0.084, -0.095], [0, 0, 0.5], { noWear: true });   // chevrons
      b.add('root', 'paint', 'axeYellow', K.box(0.0012, 0.004, 0.006), [s * 0.0234, 0.084, -0.086], [0, 0, 0.5], { noWear: true });
      PK.bolts(b, 'root', s, 0.023, [[0.003, 0.065], [0.003, -0.115]]);
    });
    // Side shell holder on the left (the pump gun's box): four shell bases showing
    b.add('root', 'steel', DK, K.box(0.012, 0.03, 0.06, 0.002), [-0.029, 0.03, -0.035]);
    for (i = 0; i < 4; i++) b.add('root', 'steel', 'brass', K.cyl(0.0042, 0.003, 6), [-0.0355, 0.03, -0.058 + i * 0.015], [0, PI / 2, 0]);
    // Rail on top with cross ribs, a block rear sight (the sci-fi rifle's) and a slot in it
    b.add('root', 'steel', DK, K.box(0.018, 0.005, 0.18, 0.001), [0, 0.0985, -0.02]);
    for (i = 0; i < 7; i++) b.add('root', 'steel', DK, K.box(0.02, 0.0026, 0.007), [0, 0.1015, 0.05 - i * 0.024]);
    b.add('root', 'steel', DK, K.box(0.022, 0.016, 0.03, 0.002), [0, 0.108, 0.055]);
    b.add('root', 'polymer', 'polymer', K.box(0.005, 0.009, 0.031), [0, 0.112, 0.055], null, { noWear: true });
    // Barrel with a front sight, the magazine tube with a knurled cap, a barrel clamp
    b.add('root', 'steel', BK, K.cyl(0.0135, 0.45, 12), [0, Y, -0.35]);
    b.add('root', 'steel', BK, K.cyl(0.0145, 0.016, 12), [0, Y, -0.567]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.0095, 0.003, 10), [0, Y, -0.5755], null, { noWear: true });
    b.add('root', 'steel', DK, K.box(0.004, 0.014, 0.012, 0.001), [0, Y + 0.019, -0.545]);
    b.add('root', 'steel', DK, K.box(0.012, 0.004, 0.02, 0.001), [0, Y + 0.0135, -0.545]);
    b.add('root', 'steel', BK, K.cyl(0.0125, 0.4, 10), [0, TY, -0.33]);
    b.add('root', 'steel', 'steel', K.cyl(0.0135, 0.026, 10), [0, TY, -0.543]);
    for (i = 0; i < 3; i++) b.add('root', 'polymer', 'polymer', K.cyl(0.0138, 0.003, 10), [0, TY, -0.534 - i * 0.008], null, { noWear: true }); // knurl rings
    b.add('root', 'steel', BK, K.box(0.03, 0.06, 0.016, 0.003), [0, 0.045, -0.5]);
    // The pump: a long slotted handguard (two rows of slots, round holes between), chamfered ends
    b.add('pump', 'plastic', BK, K.profile([[-0.1, 0.044], [-0.088, 0.056], [0.088, 0.056], [0.1, 0.044], [0.1, -0.03], [0.09, -0.042], [-0.09, -0.042], [-0.1, -0.03]], 0.05, 0.003)); // wraps the barrel
    S.forEach(function (s) {
      for (i = 0; i < 4; i++) {
        b.add('pump', 'polymer', 'polymer', K.box(0.0012, 0.012, 0.032), [s * 0.0251, 0.03, -0.065 + i * 0.043], null, { noWear: true });
        b.add('pump', 'polymer', 'polymer', K.box(0.0012, 0.012, 0.032), [s * 0.0251, 0.004, -0.075 + i * 0.043], null, { noWear: true });
      }
    });
    PK.holes(b, 'pump', 0.025, -0.024, [-0.087, -0.044, -0.001, 0.042], 0.003);
    for (i = 0; i < 6; i++) b.add('pump', 'polymer', 'polymer', K.box(0.044, 0.003, 0.007), [0, -0.0425, -0.06 + i * 0.024], null, { noWear: true }); // grip ribs underneath
    // Skeleton stock (the sci-fi rifle's): a grey rear panel, a straight top bar, a long diagonal bar, an angled butt with a toe
    b.add('stock', 'paint', GR, K.profile([[0.085, 0.09], [0.15, 0.085], [0.165, 0.06], [0.15, 0.02], [0.085, 0.01]], 0.042, 0.003));
    S.forEach(function (s) { b.add('stock', 'polymer', 'polymer', K.box(0.0012, 0.01, 0.04, 0.002), [s * 0.0212, 0.05, 0.12], null, { noWear: true }); });
    b.add('stock', 'paint', 'axeYellow', K.box(0.043, 0.004, 0.004), [0, 0.07, 0.1], null, { noWear: true });
    b.add('stock', 'plastic', BK, K.profile([[0.15, 0.084], [0.31, 0.074], [0.31, 0.058], [0.15, 0.062]], 0.03, 0.003));
    b.add('stock', 'plastic', BK, K.profile([[0.07, -0.012], [0.095, -0.012], [0.3, -0.085], [0.3, -0.06], [0.07, 0.008]], 0.03, 0.003));
    b.add('stock', 'plastic', BK, K.profile([[0.3, 0.078], [0.33, 0.082], [0.335, -0.1], [0.3, -0.105], [0.29, -0.09]], 0.038, 0.004));
    b.add('stock', 'polymer', 'polymer', K.box(0.04, 0.17, 0.008, 0.002), [0, -0.01, 0.336]);                          // butt pad
    b.add('stock', 'polymer', 'polymer', K.box(0.0012, 0.006, 0.018), [0.0196, 0.071, 0.24], null, { noWear: true });    // sling slot
    b.add('stock', 'polymer', 'polymer', K.box(0.0012, 0.006, 0.018), [-0.0196, 0.071, 0.24], null, { noWear: true });
    return finish(b, 'bulkhead-E');
  }

  function finish(b, name) {
    var g = b.build(name);
    g.userData.muzzle = g.userData.parts.muzzle;
    g.userData.parts.shell.visible = false;
    return g;
  }

  var LEFT = { A: PK.leftHand(0.012, 0.021, -0.262), B: PK.leftHand(0.01, 0.022, -0.258), C: PK.leftHand(0.012, 0.021, -0.262), D: PK.leftHand(0.01, 0.024, -0.343), E: handguardHand(0.04, 0.026, 0.05, -0.36) };
  // Look E's handguard is a tall box (0.052 wide, 0.1 high), not a round pump: the left hand holds it from below, palm
  // under it, fingers up the right side and just over the top edge, thumb along the left side, so the hand stays under
  // the sight line (2026-11-28, Laurent: "adjust the hands on the front"). cy: the handguard's centre height; hx, hf: half width, half height.
  function handguardHand(cy, hx, hf, z) {
    return {
      grip: { top: [0, cy, z], down: [0, 0, 1], along: true, fw: [0, 1, 0], hx: hx, hf: hf, r: 0.006 },
      rows: [0, 0.019, 0.037, 0.054], knuckleSide: 1, walk: 1, knuckleBack: hf + 0.009 + 0.034, palm: [0.35, 1, 0],
      thumb: [[-0.032, cy - 0.004, z + 0.035], [-0.033, cy + 0.006, z + 0.006], [-0.03, cy + 0.016, z - 0.018]], thumbUp: [-1, 0.3, 0],
      elbow: [-0.42, -0.3, z + 0.4]
    };
  }
  function grip(id) { return { right: P9Model.grip().right, left: LEFT[id] || LEFT.A }; }

  var made = { A: optionA, B: optionB, C: optionC, D: optionD, E: optionE };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
