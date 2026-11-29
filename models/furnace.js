// Furnace (config id 'furnace'): three look options for Laurent to pick from (3D Assets, Round 37, 2026-11-10).
// Laurent: a Space Pirate tool; the pirates' theme is scavenger, fire and occult. Shapes, marks and colours
// are Claude's proposals (placeholders in CONFIG.weaponModels.colours, sigils are abstract placeholder marks).
//
// FurnaceModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin: top of the pistol grip (the P-9's grip outline), so the right hand uses the P-9's grip pose.
// Named pivots (userData.parts):
//   tank    the fuel tank; comes off on a reload (the Furnace reloads a whole tank, 3.5 s)
//   pilot   the glowing pilot light at the nozzle (emissive 'ember'; Animation can flicker it)
//   trigger, muzzle (empty: where the flame cone starts), charm (hanging charm or chain; Animation can swing it)
// FurnaceModel.grip(id) -> { right, left }: right hand on the pistol grip, left hand under a cord-wrapped section.
var FurnaceModel = (function () {
  var K = WeaponKit, PK = PirateKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Boiler', note: 'Picked (R150); the red hand (R152) on the receiver and the tank plate. A salvaged pressure canister is the stock and the tank, strapped with bone bands and a scrap label plate with a wheel sigil, a hose and hand valve on top; the pipe runs forward through a vented scorched shroud to a flared nozzle with the pilot light under it.' },
    B: { name: 'B. Censer', note: 'Occult first: the nozzle burns inside a brass cage like a censer, the pilot glowing in the cage, a chain and bone tag hanging below; twin slim tanks strapped under the body, an oxblood receiver with the eye sigil, a bone end cap, no stock.' },
    D: { name: 'D. Siege cannon', note: 'From Laurent\'s picture (2026-11-28): a battered gunmetal flame cannon with a fat banded drum barrel, a rimmed face round a glowing orange disc, a plated receiver, an open bolted frame stock with safety-orange ends, the Fuel Cell bottle standing cap up in a well under the receiver (the reload tank), pipes and brackets over the drum and a carry bar under the drum.' },
    C: { name: 'C. Forge maw', note: 'Fire first: a wide six-sided maw ringed with scrap teeth, the pilot glowing inside it, square heat fins along the pipe, a tank riding high on the left with a crown sigil plate, a red hand wheel on the receiver, a welded rod stock.' }
  };
  function oct(a, len) { return K.cyl(a / Math.cos(PI / 8), len, 8); }
  var OCT = [0, 0, PI / 8];

  function common(b, o) {
    PK.lower(b, o);
    b.pivot('tank', 'root', o.tank);
    b.pivot('pilot', 'root', o.pilot);
    b.pivot('muzzle', 'root', [0, o.boreY, o.muzzleZ]);
    b.add('pilot', 'ember', 'ember', K.cyl(0.0062, 0.012, 6), [0, 0, 0]);
    b.add('pilot', 'ember', 'ember', K.cyl(0.005, 0.016, 5, 0), [0, 0, -0.014]); // a small flame tongue
  }
  function tankBody(b, r, len, cap, colour) { // a cylinder along z in the tank pivot with tapered end caps
    b.add('tank', 'rusty', colour, K.cyl(r, len, 10), [0, 0, 0]);
    b.add('tank', 'rusty', colour, K.cyl(r, cap, 10, r * 0.68), [0, 0, -len / 2 - cap / 2]);
    b.add('tank', 'rusty', colour, K.cyl(r * 0.68, cap, 10, r), [0, 0, len / 2 + cap / 2]);
  }

  // ---- A. Boiler ----
  function optionA() {
    var b = K.builder(), Y = 0.04;
    common(b, { boreY: Y, muzzleZ: -0.51, tank: [0, 0.03, 0.2], pilot: [0, 0.004, -0.5] });
    b.add('root', 'rusty', 'scrap', K.box(0.044, 0.058, 0.12, 0.003), [0, 0.027, -0.02]);
    PK.bolts(b, 'root', 1, 0.022, [[0.048, 0.025], [0.006, 0.025], [0.048, -0.065], [0.006, -0.065]]);
    PK.hand(b, 'root', 1, 0.022, 0.027, -0.02, 0.046, 0.1);
    b.add('root', 'steel', 'soot', K.cyl(0.018, 0.34, 10), [0, Y, -0.25]);
    PK.wrap(b, 'root', 0.022, 0.11, [0, Y, -0.17]);
    PK.clamp(b, 'root', 0.018, [0, Y, -0.24]);
    b.add('root', 'scorch', 'soot', oct(0.03, 0.15), [0, Y, -0.37], OCT);
    PK.holes(b, 'root', 0.03, Y, [-0.32, -0.35, -0.38, -0.41], 0.0065);
    b.add('root', 'scorch', 'soot', K.cyl(0.02, 0.06, 10, 0.034), [0, Y, -0.475]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.03, 0.002, 10), [0, Y, -0.5045], null, { noWear: true });
    b.add('root', 'steel', 'steel', K.cyl(0.004, 0.13, 6), [0, 0.004, -0.43]);           // pilot feed
    b.add('root', 'steel', 'steel', K.box(0.006, 0.008, 0.006), [0, 0.009, -0.33]);      // feed brackets under the shroud
    b.add('root', 'steel', 'steel', K.box(0.006, 0.008, 0.006), [0, 0.009, -0.42]);
    // Neck and coupling to the canister
    b.add('root', 'steel', 'steel', K.cyl(0.014, 0.05, 8), [0, 0.03, 0.06]);
    b.add('root', 'steel', 'brass', K.cyl(0.017, 0.012, 8), [0, 0.03, 0.075]);
    PK.hose(b, 'root', [[0.032, 0.07, 0.15], [0.05, 0.1, 0.05], [0.036, 0.08, -0.05], [0.016, 0.05, -0.1]], 0.0065);
    // Canister: oxblood, two bone bands, label plate with the wheel sigil, valve on top, rubber butt
    tankBody(b, 0.048, 0.18, 0.022, 'oxblood');
    b.add('tank', 'paint', 'bone', K.cyl(0.0486, 0.007, 10), [0, 0, -0.065], null, { noWear: true });
    b.add('tank', 'paint', 'bone', K.cyl(0.0486, 0.007, 10), [0, 0, 0.065], null, { noWear: true });
    b.add('tank', 'rusty', 'scrap', K.box(0.003, 0.042, 0.07, 0.001), [0.047, 0, 0]);
    PK.hand(b, 'tank', 1, 0.0485, 0, 0, 0.038, -0.15);
    PK.valve(b, 'tank', 0.015, [0, 0.062, -0.075], [0, 0, PI / 2]);
    b.add('tank', 'steel', 'steel', K.cyl(0.004, 0.016, 6), [0, 0.052, -0.075], [PI / 2, 0, 0]);
    b.add('tank', 'polymer', 'polymer', K.cyl(0.034, 0.012, 10), [0, 0, 0.12]);
    return finish(b, 'furnace-A');
  }

  // ---- B. Censer ----
  function optionB() {
    var b = K.builder(), Y = 0.04, i;
    common(b, { boreY: Y, muzzleZ: -0.52, tank: [0, -0.045, -0.18], pilot: [0, Y - 0.017, -0.475], grip: ['polymer', 'polymer'], guard: ['steel', 'brass'] });
    b.add('root', 'rusty', 'oxblood', K.box(0.042, 0.06, 0.15, 0.003), [0, 0.028, -0.04]);
    [1, -1].forEach(function (s) { PK.sigil(b, 'root', 'bone', s, 0.021, 0.03, -0.035, 0.015, 'eye'); });
    b.add('root', 'bone', 'bone', K.cyl(0.017, 0.022, 8), [0, 0.033, 0.045]);           // bone end cap
    b.add('root', 'steel', 'brass', K.cyl(0.018, 0.005, 8), [0, 0.033, 0.034]);
    b.add('root', 'steel', 'soot', K.cyl(0.017, 0.3, 10), [0, Y, -0.26]);
    PK.wrap(b, 'root', 0.021, 0.08, [0, Y, -0.345]);
    // Brass censer cage round the nozzle
    b.add('root', 'scorch', 'soot', K.cyl(0.012, 0.09, 8, 0.016), [0, Y, -0.455]);
    b.add('root', 'steel', 'brass', K.cyl(0.031, 0.01, 10), [0, Y, -0.415]);
    b.add('root', 'steel', 'brass', K.cyl(0.031, 0.01, 10), [0, Y, -0.515]);
    for (i = 0; i < 6; i++) { var a = i * PI / 3 + PI / 6;
      b.add('root', 'steel', 'brass', K.box(0.004, 0.004, 0.092), [Math.cos(a) * 0.028, Y + Math.sin(a) * 0.028, -0.465], [0, 0, a]);
    }
    // Twin tanks under the body, brass straps, a bracket and feed
    b.add('root', 'rusty', 'scrap', K.box(0.02, 0.025, 0.1, 0.002), [0, -0.012, -0.18]);
    b.add('root', 'steel', 'steel', K.cyl(0.006, 0.03, 6), [0, -0.01, -0.105], [PI / 2, 0, 0]);
    [1, -1].forEach(function (s) {
      b.add('tank', 'rusty', 'oxblood', K.cyl(0.022, 0.2, 10), [s * 0.024, 0, 0]);
      b.add('tank', 'rusty', 'oxblood', K.cyl(0.022, 0.015, 10, 0.014), [s * 0.024, 0, -0.1075]);
      b.add('tank', 'rusty', 'oxblood', K.cyl(0.014, 0.015, 10, 0.022), [s * 0.024, 0, 0.1075]);
    });
    b.add('tank', 'steel', 'brass', K.box(0.096, 0.047, 0.008, 0.003), [0, 0, -0.06]);
    b.add('tank', 'steel', 'brass', K.box(0.096, 0.047, 0.008, 0.003), [0, 0, 0.06]);
    // Chain and bone tag under the cage's front ring
    b.pivot('charm', 'root', [0, Y - 0.031, -0.515]);
    for (i = 0; i < 3; i++) {
      var t = new THREE.TorusGeometry(0.0042, 0.0012, 3, 6).toNonIndexed(); t.rotateZ(PI / 2); t.userData.round = true;
      b.add('charm', 'steel', 'brass', t, [0, -0.004 - i * 0.0065, 0], [0, i % 2 ? PI / 2 : 0, 0]);
    }
    b.add('charm', 'bone', 'bone', K.box(0.012, 0.02, 0.0035, 0.0012), [0, -0.033, 0]);
    return finish(b, 'furnace-B');
  }

  // ---- C. Forge maw ----
  function optionC() {
    var b = K.builder(), Y = 0.04, i;
    common(b, { boreY: Y, muzzleZ: -0.51, tank: [-0.03, 0.088, -0.12], pilot: [0.024, Y - 0.006, -0.488] });
    b.add('root', 'rusty', 'scrap', K.box(0.046, 0.062, 0.16, 0.003), [0, 0.029, -0.04]);
    PK.valve(b, 'root', 0.02, [0.029, 0.03, -0.05]);
    PK.bolts(b, 'root', -1, 0.023, [[0.05, 0.02], [0.008, 0.02], [0.05, -0.1], [0.008, -0.1]]);
    b.add('root', 'steel', 'soot', K.cyl(0.019, 0.3, 10), [0, Y, -0.27]);
    PK.wrap(b, 'root', 0.022, 0.1, [0, Y, -0.19]);
    for (i = 0; i < 4; i++) b.add('root', 'scorch', 'soot', K.box(0.064, 0.064, 0.003, 0.0008), [0, Y, -0.29 - i * 0.03]);
    b.add('root', 'steel', 'steel', K.cyl(0.004, 0.12, 6), [0.024, Y - 0.006, -0.43]);   // pilot feed along the right
    // The maw: six-sided flare with scrap teeth round the rim
    b.add('root', 'scorch', 'soot', K.cyl(0.022, 0.08, 6, 0.047), [0, Y, -0.46], [0, 0, PI / 6]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.042, 0.002, 6), [0, Y, -0.497], [0, 0, PI / 6], { noWear: true });
    for (i = 0; i < 6; i++) { var a = i * PI / 3;
      b.add('root', 'rusty', 'scrap', K.cyl(0.0055, 0.022, 4, 0), [Math.cos(a) * 0.036, Y + Math.sin(a) * 0.036, -0.508], [Math.sin(a) * 0.35, -Math.cos(a) * 0.35, 0]);
    }
    // Tank high on the left: brackets, hose, bone bands, crown sigil plate
    b.add('root', 'rusty', 'scrap', K.box(0.012, 0.03, 0.014, 0.002), [-0.02, 0.064, -0.06]);
    b.add('root', 'rusty', 'scrap', K.box(0.012, 0.03, 0.014, 0.002), [-0.02, 0.064, -0.18]);
    PK.hose(b, 'root', [[-0.03, 0.088, -0.25], [-0.03, 0.075, -0.272], [-0.012, 0.056, -0.262]], 0.0055);
    tankBody(b, 0.03, 0.2, 0.016, 'oxblood');
    b.add('tank', 'paint', 'bone', K.cyl(0.0305, 0.006, 10), [0, 0, -0.07], null, { noWear: true });
    b.add('tank', 'paint', 'bone', K.cyl(0.0305, 0.006, 10), [0, 0, 0.07], null, { noWear: true });
    b.add('tank', 'rusty', 'scrap', K.box(0.003, 0.03, 0.06, 0.001), [-0.0295, 0, 0]);
    PK.sigil(b, 'tank', 'bone', -1, 0.031, 0, 0, 0.009, 'crown');
    // Welded rod stock with a scrap plate butt
    b.add('root', 'steel', 'soot', K.cyl(0.006, 0.25, 8), [0, 0.048, 0.16]);
    b.add('root', 'steel', 'soot', K.cyl(0.006, 0.27, 8), [0, -0.02, 0.15], [0.37, 0, 0]);
    PK.weld(b, 'root', [0, -0.07, 0.272], 0.02, [0, 0, PI / 2]);
    b.add('root', 'rusty', 'scrap', K.box(0.036, 0.14, 0.012, 0.003), [0, -0.012, 0.285]);
    return finish(b, 'furnace-C');
  }


  // A round rod between two points [x, y, z]
  function rod(b, pv, kind, col, a, c, r, sides) {
    var d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    var e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()));
    b.add(pv, kind, col, K.cyl(r, len, sides || 6), [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
  }

  // ---- D. Siege cannon (Laurent's picture, 2026-11-28) ----
  // A battered gunmetal flame cannon: a fat banded drum barrel ending in a rimmed face with a glowing orange disc, a
  // heavy plated receiver, an open bolted frame stock with safety-orange ends, the Fuel Cell bottle standing under the
  // receiver, cap up, (the tank, it comes off on a reload), pipes and brackets over the drum, a carry bar under the drum for the left hand.
  function optionD() {
    var b = K.builder(), Y = 0.05, i, DK = 'sciDark', S = [1, -1];
    PK.lower(b, { grip: ['polymer', 'polymer'], guard: ['steel', DK] });
    b.pivot('tank', 'root', [0, -0.098, -0.14]);
    b.pivot('pilot', 'root', [0, Y, -0.521]);
    b.pivot('muzzle', 'root', [0, Y, -0.56]);
    b.add('pilot', 'ember', 'ember', K.cyl(0.03, 0.005, 14), [0, 0, 0], null, { noWear: true });     // the glowing face
    b.add('pilot', 'ember', 'ember', K.cyl(0.012, 0.01, 8), [0, 0, -0.006], null, { noWear: true });  // its hot core
    // Receiver: a heavy angled block, scrap armour plates bolted on each side (no pirate hand, Laurent 2026-11-28)
    b.add('root', 'steel', DK, K.profile([[-0.1, 0.1], [0.12, 0.095], [0.14, 0.03], [0.12, -0.008], [-0.03, -0.008], [-0.1, 0.01]], 0.056, 0.004));
    S.forEach(function (s) {
      b.add('root', 'rusty', 'scrap', K.profile([[-0.07, 0.08], [0.09, 0.076], [0.1, 0.035], [0.07, 0.004], [-0.02, 0.004], [-0.07, 0.025]], 0.003, 0.0008), [s * 0.0295, 0, 0]);
      PK.bolts(b, 'root', s, 0.0315, [[0.06, 0.07], [0.012, 0.07], [0.06, -0.05], [0.012, -0.015]]);
    });
    b.add('root', 'steel', DK, K.box(0.03, 0.01, 0.05, 0.002), [0, 0.1, 0.02]);                      // top block
    // Drum barrel: a fat body with four steel bands, a rimmed face
    b.add('root', 'steel', DK, K.cyl(0.05, 0.4, 14), [0, Y, -0.3]);
    for (i = 0; i < 4; i++) b.add('root', 'steel', 'steel', K.cyl(0.056, 0.014, 14), [0, Y, -0.2 - i * 0.085]);
    for (i = 0; i < 3; i++) b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.03, 0.04), [0.0508, Y, -0.245 - i * 0.085], null, { noWear: true }); // dark panels
    b.add('root', 'steel', 'steel', K.cyl(0.058, 0.028, 14), [0, Y, -0.505]);
    b.add('root', 'scorch', 'soot', K.cyl(0.044, 0.006, 14), [0, Y, -0.516]);                           // scorched face ring round the glow
    // Pipes over the drum on brackets, a feed pipe along the left side
    S.forEach(function (s) { rod(b, 'root', 'steel', 'steel', [s * 0.02, 0.113, -0.46], [s * 0.02, 0.113, -0.14], 0.0045, 6); });
    [-0.43, -0.31, -0.2].forEach(function (z) { b.add('root', 'steel', DK, K.box(0.05, 0.008, 0.01, 0.001), [0, 0.108, z]); });
    rod(b, 'root', 'steel', 'steel', [-0.058, Y, -0.46], [-0.058, Y, -0.2], 0.005, 6);
    // Carry bar under the drum (the left hand), on two mounts, with a plate behind it
    rod(b, 'root', 'steel', 'steel', [0, -0.014, -0.46], [0, -0.014, -0.2], 0.0085, 8);
    [-0.44, -0.22].forEach(function (z) { b.add('root', 'steel', DK, K.box(0.014, 0.02, 0.014, 0.002), [0, -0.003, z]); });
    b.add('root', 'steel', DK, K.box(0.036, 0.006, 0.18, 0.002), [0, 0.0, -0.33]);
    // Fuel Cell (the tank): the Fuel Cell item's look (ammo B, the pressure bottle: olive paint, brass valve, orange wheel, buff band),
    // standing in a well under the receiver, cap on top; a reload drops it out of the bottom and a new one goes in from below
    var R = 0.035, len = 0.11, UPR = [PI / 2, 0, 0];
    b.add('tank', 'paint', 'od', K.cyl(R, len, 10), [0, 0, 0], UPR);
    b.add('tank', 'paint', 'od', K.cyl(R, 0.02, 10, R * 0.45), [0, len / 2 + 0.01, 0], [-PI / 2, 0, 0]);
    b.add('tank', 'paint', 'od', K.cyl(R * 0.98, 0.012, 10, R * 0.7), [0, -len / 2 - 0.006, 0], UPR);
    b.add('tank', 'steel', 'brass', K.cyl(0.008, 0.024, 8), [0, len / 2 + 0.032, 0], UPR);
    b.add('tank', 'paint', 'lysSafety', K.cyl(0.013, 0.006, 8), [0, len / 2 + 0.047, 0], UPR);
    b.add('tank', 'paint', 'stencil', K.cyl(R * 1.02, 0.03, 10), [0, -0.025, 0], UPR, { noWear: true });
    // The well: a dark sleeve under the receiver with a collar at its mouth
    b.add('root', 'steel', DK, K.box(0.08, 0.034, 0.08, 0.004), [0, -0.03, -0.14]);
    b.add('root', 'steel', 'steel', K.cyl(0.042, 0.008, 12), [0, -0.0475, -0.14], UPR);
    // Open bolted frame stock: two sides of rod, a butt plate with safety-orange ends
    S.forEach(function (s) {
      var x = s * 0.016;
      rod(b, 'root', 'steel', DK, [x, 0.07, 0.12], [x, 0.07, 0.3], 0.0065, 6);
      rod(b, 'root', 'steel', DK, [x, -0.005, 0.12], [x, -0.065, 0.3], 0.0065, 6);
      rod(b, 'root', 'steel', DK, [x, 0.07, 0.17], [x, -0.01, 0.255], 0.005, 6);
      b.add('root', 'steel', 'steel', K.cyl(0.011, 0.012, 8), [x, 0.07, 0.12], [0, PI / 2, 0]);
    });
    b.add('root', 'steel', DK, K.box(0.044, 0.16, 0.012, 0.003), [0, 0.0, 0.31]);
    b.add('root', 'paint', 'lysSafety', K.box(0.0448, 0.03, 0.0124, 0.002), [0, 0.07, 0.31]);
    b.add('root', 'paint', 'lysSafety', K.box(0.0448, 0.03, 0.0124, 0.002), [0, -0.07, 0.31]);
    var g = finish(b, 'furnace-D');
    return g;
  }

  function finish(b, name) {
    var g = b.build(name);
    g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  var LEFT = { A: PK.leftHand(0.04, 0.022, -0.195), B: PK.leftHand(0.04, 0.021, -0.365), C: PK.leftHand(0.04, 0.022, -0.215), D: PK.leftHand(-0.014, 0.016, -0.33) };
  function grip(id) { return { right: P9Model.grip().right, left: LEFT[id] || LEFT.A }; }

  var made = { A: optionA, B: optionB, C: optionC, D: optionD };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
