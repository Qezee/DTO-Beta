// Cutting Torch (config id 'torch'): three look options for Laurent to pick from (3D Assets, Round 38, 2026-11-10).
// Laurent: "industrial pragmatism style", branded "LysCo" in white corporate font. Shapes and colours are
// Claude's proposals (LysCo set placeholders in CONFIG.weaponModels.colours).
//
// TorchModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin: top of the pistol grip (the P-9's grip outline), so both hands use the P-9's grip poses.
// Named pivots (userData.parts):
//   tank     the fuel bottle or cartridge; comes off on a reload
//   pilot    the small glowing flame at the tip (emissive 'ember'; Animation can flicker it)
//   trigger, muzzle (empty: where the flame starts)
var TorchModel = (function () {
  var K = WeaponKit, PK = PirateKit, LK = LysKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Service torch', note: 'Picked in R153, replaced by D on 2026-11-11. A slate LysCo body with a mixing valve and knob on the right, a straight steel neck with a heat shield and a copper tip; one safety orange fuel bottle under the neck, its own LysCo mark on the side.' },
    B: { name: 'B. Twin bottle', note: 'Oxy-fuel style: two slim bottles (orange and slate) strapped along the top, hoses to a mixing block with two knobs, a long neck that bends down at the tip. LysCo on the strap plate and the body.' },
    C: { name: 'C. Cartridge', note: 'A boxy one-piece housing; a fuel cartridge slides up into the grip like a magazine (orange base plate), a square vented shroud and a wide guard cup round the tip. A large LysCo on each side of the housing.' },
    D: { name: 'D. Bottle torch', note: 'In the game (2026-11-11). From Laurent\'s reference (2026-11-11), smaller: a safety orange fuel bottle riding on top at the back (dark end cap, two straps, LysCo along its side), a regulator and knob at its neck, a carry handle arching from the regulator to a long steel shroud, a toothed muzzle with the copper tip inside, a rail under the shroud, a side box on the left, hoses. Held in both hands: the left hand under the shroud.' },
    P: { name: 'P. Pirate torch', note: '2026-11-13 (the Pirate Cutting Torch): D\'s shape in the Space Pirates\' look: filthy oxblood receiver, scorched steel shroud, a rusty salvage bottle with a hazard band, red hands instead of LysCo, a hand-wheel valve, a cord-wrapped shroud, weld beads and a bone charm.' }
  };
  var Y = 0.032; // bore height

  function common(b, o) {
    PK.lower(b, { grip: o.grip || ['polymer', 'polymer'], guard: ['steel', o.guard || 'lysBody'] });
    b.pivot('tank', 'root', o.tank);
    b.pivot('pilot', 'root', o.pilot);
    b.pivot('muzzle', 'root', [0, o.boreY || Y, o.muzzleZ]);
    b.add('pilot', 'ember', 'ember', K.cyl(0.0035, 0.008, 6), [0, 0, 0]);
    b.add('pilot', 'ember', 'ember', K.cyl(0.003, 0.012, 5, 0), [0, 0, -0.01]); // small blue-hot tongue (colour: ember placeholder)
  }
  function tip(b, z, r) { // copper tip on the neck, pointing -z from z
    b.add('root', 'steel', 'copper', K.cyl(r, 0.024, 8, r * 0.6), [0, Y, z - 0.012]);
    b.add('root', 'polymer', 'polymer', K.cyl(r * 0.45, 0.002, 6), [0, Y, z - 0.0245], null, { noWear: true });
  }

  // ---- A. Service torch ----
  function optionA() {
    var b = K.builder();
    common(b, { muzzleZ: -0.29, tank: [0, -0.024, -0.155], pilot: [0, Y - 0.012, -0.272] });
    b.add('root', 'paint', 'lysBody', K.box(0.038, 0.05, 0.13, 0.004), [0, 0.026, -0.025]);
    [1, -1].forEach(function (s) { LK.mark(b, 'root', s, 0.019, 0.03, -0.025, 0.017); });
    b.add('root', 'paint', 'lysSafety', K.box(0.0392, 0.007, 0.13, 0.001), [0, 0.004, -0.025], null, { noWear: true }); // orange line low on the body
    b.add('root', 'steel', 'steel', K.box(0.03, 0.03, 0.03, 0.003), [0, Y, -0.104]);           // mixing valve
    LK.knob(b, 'root', 0.012, [0.022, Y, -0.104], 1);
    b.add('root', 'steel', 'steel', K.cyl(0.0075, 0.13, 8), [0, Y, -0.184]);                    // neck
    b.add('root', 'steel', 'steel', K.cyl(0.024, 0.004, 10), [0, Y, -0.17]);                    // heat shield disc
    b.add('root', 'steel', 'steel', K.cyl(0.009, 0.012, 8), [0, Y, -0.172]);
    tip(b, -0.249, 0.0095);
    b.add('root', 'steel', 'steel', K.cyl(0.0022, 0.05, 5), [0, Y - 0.012, -0.24]);            // pilot feed
    // Fuel bottle under the neck: orange, steel shoulder and valve, LysCo on its side
    b.add('tank', 'paint', 'lysSafety', K.cyl(0.021, 0.11, 10), [0, 0, 0]);
    b.add('tank', 'paint', 'lysSafety', K.cyl(0.021, 0.014, 10, 0.012), [0, 0, -0.062]);
    b.add('tank', 'steel', 'steel', K.cyl(0.0175, 0.01, 10), [0, 0, 0.06]);
    b.add('tank', 'steel', 'steel', K.cyl(0.006, 0.022, 6), [0, 0.018, 0.045], [PI / 2, 0, 0]); // feed up into the body
    b.add('tank', 'paint', 'lysBody', K.cyl(0.0213, 0.006, 10), [0, 0, 0.035], null, { noWear: true });
    LK.mark(b, 'tank', 1, 0.021, 0, -0.012, 0.011, 0, true);   // on the orange bottle: the all-white logo
    LK.mark(b, 'tank', -1, 0.021, 0, -0.012, 0.011, 0, true);
    return finish(b, 'torch-A');
  }

  // ---- B. Twin bottle ----
  function optionB() {
    var b = K.builder();
    common(b, { muzzleZ: -0.315, tank: [0, 0.064, -0.03], pilot: [0, Y - 0.032, -0.297], boreY: Y - 0.03 });
    b.add('root', 'paint', 'lysBody', K.box(0.036, 0.046, 0.11, 0.004), [0, 0.024, -0.02]);
    LK.mark(b, 'root', 1, 0.018, 0.026, -0.022, 0.015);
    LK.mark(b, 'root', -1, 0.018, 0.026, -0.022, 0.015);
    // Mixing block with a knob each side
    b.add('root', 'steel', 'steel', K.box(0.034, 0.034, 0.036, 0.003), [0, Y + 0.004, -0.092]);
    LK.knob(b, 'root', 0.011, [0.024, Y + 0.004, -0.092], 1);
    LK.knob(b, 'root', 0.011, [-0.024, Y + 0.004, -0.092], -1);
    // Long neck, then a 30 degree bend down to the tip
    b.add('root', 'steel', 'steel', K.cyl(0.0065, 0.15, 8), [0, Y + 0.004, -0.185]);
    b.add('root', 'steel', 'steel', K.cyl(0.0085, 0.014, 8), [0, Y + 0.004, -0.26]);
    var a = -0.52, L = 0.05, zc = -0.26 - Math.cos(a) * L / 2, yc = Y + 0.004 + Math.sin(a) * L / 2;
    b.add('root', 'steel', 'steel', K.cyl(0.0065, L, 8), [0, yc, zc], [a, 0, 0]);
    var tz = -0.26 - Math.cos(a) * L, ty = Y + 0.004 + Math.sin(a) * L;
    b.add('root', 'steel', 'copper', K.cyl(0.0085, 0.022, 8, 0.005), [0, ty + Math.sin(a) * 0.011, tz - Math.cos(a) * 0.011], [a, 0, 0]);
    // Twin bottles on top: orange and slate, a steel strap plate with LysCo, hoses forward to the block
    [[1, 'lysSafety'], [-1, 'lysBody']].forEach(function (q) {
      var x = q[0] * 0.0145;
      b.add('tank', 'paint', q[1], K.cyl(0.0135, 0.15, 10), [x, 0, 0]);
      b.add('tank', 'paint', q[1], K.cyl(0.0135, 0.012, 10, 0.008), [x, 0, -0.081]);
      b.add('tank', 'steel', 'steel', K.cyl(0.011, 0.01, 10), [x, 0, 0.08]);
      PK.hose(b, 'tank', [[x, 0, -0.088], [x * 1.3, -0.006, -0.1], [x * 0.8, -0.03, -0.072]], 0.0035);
    });
    b.add('tank', 'steel', 'steel', K.box(0.06, 0.006, 0.03, 0.002), [0, -0.012, 0.01]);   // strap saddle
    b.add('tank', 'steel', 'steel', K.box(0.06, 0.03, 0.012, 0.002), [0, 0.0, -0.045], null);
    b.add('tank', 'steel', 'steel', K.box(0.0615, 0.03, 0.012, 0.002), [0, 0.0, 0.045], null);
    b.add('tank', 'paint', 'lysBody', K.box(0.003, 0.02, 0.05, 0.001), [0.03, -0.005, 0.0]);  // plate on the right
    LK.mark(b, 'tank', 1, 0.0315, -0.005, 0.0, 0.012);
    return finish(b, 'torch-B');
  }

  // ---- C. Cartridge ----
  function optionC() {
    var b = K.builder(), i;
    common(b, { muzzleZ: -0.3, tank: [0, -0.05, 0.0], pilot: [0.012, Y - 0.006, -0.268], guard: 'lysSafety' });
    // One-piece housing: body and a square shroud forward
    b.add('root', 'paint', 'lysBody', K.box(0.044, 0.058, 0.16, 0.005), [0, 0.03, -0.04]);
    [1, -1].forEach(function (s) { LK.mark(b, 'root', s, 0.022, 0.034, -0.045, 0.024); });
    b.add('root', 'paint', 'lysSafety', K.box(0.0445, 0.008, 0.02, 0.001), [0, 0.054, 0.032], null, { noWear: true }); // orange cap at the back
    b.add('root', 'paint', 'lysBody', K.box(0.034, 0.034, 0.08, 0.003), [0, Y, -0.16]);
    [1, -1].forEach(function (s) { LK.vents(b, 'root', s, 0.017, Y, [-0.135, -0.15, -0.165, -0.18], 0.006, 0.02); });
    b.add('root', 'steel', 'steel', K.cyl(0.007, 0.06, 8), [0, Y, -0.225]);
    b.add('root', 'steel', 'steel', K.cyl(0.013, 0.03, 10, 0.03), [0, Y, -0.262]);           // guard cup flaring forward
    b.add('root', 'polymer', 'polymer', K.cyl(0.028, 0.002, 10), [0, Y, -0.277], null, { noWear: true });
    tip(b, -0.255, 0.0075);
    for (i = 0; i < 2; i++) b.add('root', 'steel', 'steel', K.cyl(0.0025, 0.006, 6), [0.023, 0.044 - i * 0.022, -0.09], [0, PI / 2, 0]); // housing screws
    // Fuel cartridge: hidden in the grip, its orange base plate shows under the grip
    b.add('tank', 'steel', 'steel', K.box(0.024, 0.09, 0.04, 0.002), [0, 0.0, 0.025], [0.3, 0, 0]);
    b.add('tank', 'paint', 'lysSafety', K.box(0.036, 0.012, 0.056, 0.003), [0, -0.058, 0.044], [0.3, 0, 0]);
    LK.mark(b, 'tank', 1, 0.018, -0.058, 0.044, 0.0085, -0.3, true); // orange plate: all-white logo
    return finish(b, 'torch-C');
  }

  // ---- D. Bottle torch (Laurent's reference, smaller) ----
  function tube(b, kind, colour, pts, r) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    var g = new THREE.TubeGeometry(curve, 8, r, 6, false).toNonIndexed(); g.userData.round = true;
    b.add('root', kind, colour, g);
  }
  // pir (2026-11-13, the Pirate Cutting Torch, config id 'torchPirate'): the same parts and pivots as D, in the Space
  // Pirates' look (Bulkhead / Furnace: filthy oxblood, scorched steel, rusty salvage, the red hand) instead of LysCo.
  // Laurent asked for "visually different"; the look is Claude's proposal (decisions.md).
  function optionD(pir) {
    var b = K.builder(), D = 0.03, i;  // D: shroud axis height
    // Materials: [kind, colour] for each role; LysCo for D, the Pirates' for P
    var M = pir ? { body: ['filthy', 'oxblood'], band: ['rusty', 'hazard'], steel: ['scorch', 'soot'], dark: ['scorch', 'soot'], bottle: ['rusty', 'scrap'], cap: ['filthy', 'darkRed'], tip: ['steel', 'brass'], grip: ['cloth', 'wrap'], guard: 'soot' }
                : { body: ['paint', 'lysBody'], band: ['paint', 'lysSafety'], steel: ['steel', 'steel'], dark: ['steel', 'soot'], bottle: ['paint', 'lysSafety'], cap: ['paint', 'black'], tip: ['steel', 'copper'], grip: ['polymer', 'polymer'] };
    function add(pv, role, geo, pos, rot, o) { b.add(pv, M[role][0], M[role][1], geo, pos, rot, o); }
    common(b, { muzzleZ: -0.38, boreY: D, tank: [0, 0.1, 0.02], pilot: [0, D - 0.017, -0.366], guard: M.guard, grip: M.grip });
    // Receiver: runs from behind the grip to the shroud
    add('root', 'body', K.box(0.04, 0.054, 0.22, 0.004), [0, 0.026, -0.035]);
    add('root', 'body', K.box(0.034, 0.03, 0.04, 0.004), [0, 0.03, 0.09]);            // rear stub
    if (pir) { PK.hand(b, 'root', 1, 0.02, 0.03, -0.05, 0.034, 0.15); PK.smear(b, 'root', -1, 0.02, 0.024, -0.02, 0.06, -0.2); }
    else LK.mark(b, 'root', 1, 0.02, 0.028, -0.05, 0.016);
    add('root', 'band', K.box(0.0405, 0.006, 0.22, 0.001), [0, 0.004, -0.035], null, { noWear: true });
    if (pir) PK.valve(b, 'root', 0.011, [0.024, 0.03, -0.125]); else LK.knob(b, 'root', 0.011, [0.022, 0.03, -0.125], 1); // feed knob, front right
    // Side box on the left, angled out and down
    add('root', 'steel', K.box(0.012, 0.028, 0.11, 0.002), [-0.034, 0.008, -0.07], [-0.3, -0.28, 0]);
    // Shroud, bands, toothed muzzle, tip inside, rail underneath
    add('root', 'steel', K.cyl(0.024, 0.2, 10), [0, D, -0.245]);
    [-0.16, -0.33].forEach(function (z) { add('root', 'dark', K.cyl(0.0252, 0.007, 10), [0, D, z]); });
    add('root', 'steel', K.cyl(0.013, 0.03, 8), [0, D, -0.36]);
    for (i = 0; i < 6; i++) { var a = i * PI / 3;
      add('root', 'steel', K.box(0.0055, 0.0055, 0.01), [Math.cos(a) * 0.012, D + Math.sin(a) * 0.012, -0.378], [0, 0, a]);
    }
    add('root', 'tip', K.cyl(0.0075, 0.012, 8, 0.005), [0, D, -0.37]);
    add('root', 'dark', K.box(0.012, 0.006, 0.13, 0.001), [0, D - 0.027, -0.26]);
    for (i = 0; i < 6; i++) add('root', 'dark', K.box(0.013, 0.003, 0.004), [0, D - 0.031, -0.205 - i * 0.022]);
    // Regulator at the bottle neck, pipe down into the receiver, knob; carry handle to the shroud
    add('root', 'steel', K.box(0.024, 0.022, 0.026, 0.003), [0, 0.1, -0.112]);
    add('root', 'steel', K.cyl(0.006, 0.05, 6), [0, 0.072, -0.118], [PI / 2, 0, 0]);
    LK.knob(b, 'root', 0.009, [0.016, 0.1, -0.112], 1);
    tube(b, M.dark[0], M.dark[1], [[0, 0.103, -0.125], [0, 0.112, -0.16], [0, 0.098, -0.2], [0, 0.07, -0.222], [0, 0.054, -0.228]], 0.0055);
    PK.hose(b, 'root', [[0.012, 0.09, -0.1], [0.026, 0.07, -0.09], [0.022, 0.052, -0.07]], 0.0035);
    PK.hose(b, 'root', [[0.018, 0.075, 0.11], [0.03, 0.055, 0.12], [0.022, 0.04, 0.1]], 0.0038);
    // Fuel bottle (comes off on a reload): body, shoulder and neck forward, dark end cap, two straps, saddle
    add('root', 'steel', K.box(0.03, 0.012, 0.14, 0.002), [0, 0.06, 0.02]);               // saddle
    add('tank', 'bottle', K.cyl(0.034, 0.15, 12), [0, 0, 0.0]);
    add('tank', 'bottle', K.cyl(0.034, 0.035, 12, 0.012), [0, 0, -0.0925]);
    add('tank', 'steel', K.cyl(0.009, 0.02, 8), [0, 0, -0.12]);
    add('tank', 'cap', K.cyl(0.0345, 0.04, 12), [0, 0, 0.09]);
    add('tank', 'cap', K.cyl(0.03, 0.006, 12), [0, 0, 0.113]);
    [-0.046, 0.046].forEach(function (z) { add('tank', 'dark', K.cyl(0.0355, 0.01, 12), [0, 0, z], null, { noWear: true }); });
    if (!pir) { [1, -1].forEach(function (s) { LK.mark(b, 'tank', s, 0.0345, 0.006, 0.0, 0.016, 0, M.bottle[1] === 'lysSafety'); }); } // all-white logo on an orange bottle
    else {
      // Salvage: an old hazard band round the bottle, the red hand on both sides, a cord-wrapped shroud,
      // a weld bead each side where the shroud meets the receiver, and a bone charm hanging off the regulator
      b.add('tank', 'rusty', 'hazard', K.cyl(0.0348, 0.018, 12), [0, 0, -0.06], null, { noWear: true });
      [1, -1].forEach(function (s) { PK.hand(b, 'tank', s, 0.0345, 0.004, 0.012, 0.04, s * 0.25); });
      b.add('root', 'cloth', 'wrap', K.cyl(0.0262, 0.05, 10), [0, D, -0.205]); // cord wrap (PirateKit.wrap without its three turns: triangle budget)
      PK.weld(b, 'root', [0.019, 0.006, -0.145], 0.03, [0, 0, PI / 2]);
      PK.weld(b, 'root', [-0.019, 0.006, -0.145], 0.03, [0, 0, PI / 2]);
      b.pivot('charm', 'root', [-0.012, 0.09, -0.112]);
      PK.charm(b, 'charm', 0.03, 'tooth');
    }
    return finish(b, pir ? 'torch-P' : 'torch-D');
  }

  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }
  // D is held like a long gun: P-9 right hand, left hand under the shroud
  function grip(id) { return id === 'D' || id === 'P' ? { right: P9Model.grip().right, left: Object.assign(PK.leftHand(0.03, 0.024, -0.19), { elbow: [-0.25, -0.5, 0.12] }) } : P9Model.grip(); }
  var made = { A: optionA, B: optionB, C: optionC, D: function () { return optionD(false); }, P: function () { return optionD(true); } };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
