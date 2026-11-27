// Flare Gun (config id 'flare', FLARE PISTOL): three look options for Laurent to pick from (3D Assets, Round 39, 2026-11-11).
// Laurent: "a classic small bright orange pistol". Shapes are Claude's proposals within that; colours are placeholders
// in CONFIG.weaponModels.colours (flareOrange, flareRed).
//
// FlareModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin: top of the grip (the P-9's grip outline), so both hands use P9Model.grip(). Bore axis at y = 0.03.
// Named pivots (userData.parts):
//   barrel   break-open; rotation.x < 0 folds the muzzle down. A and B hinge at the front of the lower frame; C (in the game)
//            hinges at the grip end under the breech (Round 47), so its barrel folds down forward and the breech faces up
//   round    the flare cartridge in the breech (brass rim, red case); inside the barrel pivot, seen when it opens
//   hammer   external hammer (A and B), cocks back on a shot
//   trigger, muzzle (empty: flash point, inside the barrel pivot)
var FlareModel = (function () {
  var K = WeaponKit, PK = PirateKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Marine', note: 'One-piece bright orange moulded plastic: a fat round barrel with a thick lip at the muzzle and a flat rib on top, a chunky frame with a latch on the left, a dark hammer.' },
    B: { name: 'B. Signal pistol', note: 'An older metal flare pistol painted bright orange (the paint chips to bare steel): a steel muzzle crown and hinge pin, a steel hammer, two bands round the barrel, dark grip panels.' },
    C: { name: 'C. Stubby', note: 'Picked (R157). A short, extra-fat barrel with a flared muzzle, a squared frame with no hammer showing, all bright orange plastic, a lanyard ring under the grip.' }
  };
  var Y = 0.03, HINGE = [0, 0.004, -0.07]; // bore height; the barrel's hinge pin (front of the frame, under the barrel)

  function common(b, o) {
    PK.lower(b, { grip: [o.kind, 'flareOrange'], guard: [o.kind, 'flareOrange'] });
    var H = o.hinge || HINGE; // Round 47: option C hinges at the grip end (under the breech) so the barrel folds down forward
    b.pivot('barrel', 'root', H);
    var by = Y - H[1], bz = 0.02 - H[2]; // bore height and breech face (abs z 0.02) in the barrel's space
    b.pivot('muzzle', 'barrel', [0, by, o.muzzleZ - H[2]]);
    b.pivot('round', 'barrel', [0, by, 0.02 - H[2]]);
    // Flare cartridge: brass rim at the breech face, red case running forward inside the barrel
    b.add('round', 'steel', 'brass', K.cyl(o.bore + 0.0022, 0.003, 10), [0, 0, -0.0012]);
    b.add('round', 'plastic', 'flareRed', K.cyl(o.bore, 0.05, 10), [0, 0, -0.028]);
    b.add('round', 'steel', 'steel', K.cyl(0.003, 0.001, 6), [0, 0, 0.0005], null, { noWear: true }); // primer
    // Bore: a dark disc just inside the muzzle
    b.add('barrel', 'polymer', 'polymer', K.cyl(o.bore, 0.003, 10), [0, by, o.muzzleZ - H[2] + 0.0005], null, { noWear: true });
    return { by: by, bz: bz };
  }
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }

  // ---- A. Marine (orange moulded plastic) ----
  function optionA() {
    var b = K.builder(), P = 'plastic', O = 'flareOrange', R = 0.0185, L = 0.15;
    var c = common(b, { kind: P, muzzleZ: -0.13, bore: 0.0135 });
    b.pivot('hammer', 'root', [0, 0.04, 0.046]);
    // Frame: standing breech over the grip, a lower tongue forward to the hinge
    b.add('root', P, O, K.box(0.034, 0.052, 0.03, 0.004), [0, 0.022, 0.035]);
    b.add('root', P, O, K.box(0.03, 0.02, 0.1, 0.003), [0, 0.0, -0.03]);                           // lower frame under the barrel, to the hinge
    b.add('root', 'steel', 'steel', K.cyl(0.0035, 0.032, 6), HINGE, [0, PI / 2, 0]);               // hinge pin
    b.add('root', P, O, K.box(0.004, 0.012, 0.018, 0.0015), [-0.018, 0.024, 0.03]);               // latch on the left
    // Barrel: fat tube, thick lip, flat rib on top with a low blade at the front
    b.add('barrel', P, O, K.cyl(R, L, 12), [0, c.by, c.bz - L / 2]);
    b.add('barrel', P, O, K.cyl(R + 0.0035, 0.016, 12), [0, c.by, c.bz - L + 0.008]);
    b.add('barrel', P, O, K.box(0.012, 0.005, L - 0.02, 0.0015), [0, c.by + R + 0.001, c.bz - L / 2 - 0.004]);
    b.add('barrel', P, O, K.box(0.004, 0.004, 0.012, 0.001), [0, c.by + R + 0.005, c.bz - L + 0.014]);
    b.add('barrel', P, O, K.box(0.018, 0.012, 0.024, 0.003), [0, 0.002, -0.004]);                 // hinge lug under the barrel
    // Dark hammer and trigger
    b.add('hammer', 'polymer', 'polymer', K.profile([[0.0, 0.0], [0.0, 0.018], [0.014, 0.024], [0.018, 0.019], [0.007, 0.0]], 0.01, 0.0012));
    return finish(b, 'flare-A');
  }

  // ---- B. Signal pistol (orange painted steel) ----
  function optionB() {
    var b = K.builder(), P = 'paint', O = 'flareOrange', R = 0.0175, L = 0.155;
    var c = common(b, { kind: P, muzzleZ: -0.137, bore: 0.0135 });
    b.pivot('hammer', 'root', [0, 0.04, 0.044]);
    b.add('root', P, O, K.box(0.032, 0.05, 0.028, 0.0025), [0, 0.022, 0.034]);
    b.add('root', P, O, K.box(0.028, 0.018, 0.1, 0.002), [0, 0.0, -0.03]);
    b.add('root', 'steel', 'steel', K.cyl(0.004, 0.031, 6), HINGE, [0, PI / 2, 0]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', 'steel', K.cyl(0.0032, 0.003, 6), [s * 0.016, 0.03, 0.034], [0, PI / 2, 0]); }); // frame screws
    // Barrel: painted tube, two raised bands, a bare steel crown
    b.add('barrel', P, O, K.cyl(R, L - 0.012, 12), [0, c.by, c.bz - (L - 0.012) / 2]);
    b.add('barrel', 'steel', 'steel', K.cyl(R + 0.0015, 0.012, 12, R - 0.001), [0, c.by, c.bz - L + 0.006]);
    [0.03, 0.1].forEach(function (z) { b.add('barrel', P, O, K.cyl(R + 0.002, 0.008, 12), [0, c.by, c.bz - z]); });
    b.add('barrel', 'steel', 'steel', K.box(0.005, 0.006, 0.008, 0.001), [0, c.by + R + 0.002, c.bz - L + 0.016]); // bead sight
    b.add('barrel', P, O, K.box(0.017, 0.012, 0.024, 0.002), [0, 0.002, -0.004]);
    b.add('hammer', 'steel', 'steel', K.profile([[0.0, 0.0], [0.0, 0.017], [0.013, 0.024], [0.017, 0.019], [0.006, 0.0]], 0.009, 0.001));
    // Dark grip panels on both sides of the painted grip
    [1, -1].forEach(function (s) {
      b.add('root', 'polymer', 'polymer', K.profile([[0.036, -0.012], [0.002, -0.012], [0.024, -0.094], [0.058, -0.092]], 0.004, 0.001), [s * 0.015, 0, 0]);
    });
    return finish(b, 'flare-B');
  }

  // ---- C. Stubby (short, extra fat, plastic) ----
  function optionC() {
    var b = K.builder(), P = 'plastic', O = 'flareOrange', R = 0.021, L = 0.11;
    var CH = [0, 0.006, 0.01], c = common(b, { kind: P, muzzleZ: -0.09, bore: 0.0155, hinge: CH });
    b.add('root', P, O, K.box(0.036, 0.058, 0.034, 0.003), [0, 0.024, 0.033]);                     // squared frame, hammer inside
    // Round 47: the block under the barrel folds down with it (barrel space = gun space minus the hinge)
    b.add('barrel', P, O, K.box(0.032, 0.02, 0.09, 0.003), [0, -0.002 - CH[1], -0.035 - CH[2]]);
    b.add('root', 'polymer', 'polymer', K.box(0.02, 0.006, 0.014, 0.0015), [0, 0.054, 0.04]);      // dark cocking button on top
    b.add('root', 'steel', 'steel', K.cyl(0.0035, 0.035, 6), CH, [0, PI / 2, 0]);                   // hinge pin at the grip end
    b.add('barrel', P, O, K.cyl(R, L - 0.02, 12), [0, c.by, c.bz - (L - 0.02) / 2]);
    b.add('barrel', P, O, K.cyl(R, 0.02, 12, R + 0.005), [0, c.by, c.bz - L + 0.01]);              // flared muzzle
    b.add('barrel', P, O, K.box(0.02, 0.01, 0.024, 0.003), [0, 0.0, -0.004]);                     // hinge lug
    // Lanyard ring under the grip
    b.add('root', 'steel', 'steel', new THREE.TorusGeometry(0.007, 0.0016, 4, 8).toNonIndexed(), [0, -0.112, 0.05], [0, PI / 2, 0]);
    return finish(b, 'flare-C');
  }

  function grip() { return P9Model.grip(); } // the P-9's grip outline and trigger, so its two-handed hold fits
  var made = { A: optionA, B: optionB, C: optionC };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
