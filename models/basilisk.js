// The Basilisk (2026-11-29, Laurent's first picture: a heavy sci-fi gun, a rear pistol grip with a red guard bar, a long open body of
// frame rails, pistons and cables, and a big round drum shroud at the front glowing orange inside). An Uncommon semi-auto shotgun that fires
// fire pellets and loads Fuel Cells (CONFIG.weapons.basilisk). The Fuel Cell (the item's look, at its own size) is its magazine: it lies under
// the body in front of the grip, where the picture has its lower canister, its valve toward the player as on the Vulcan-4 [CLAUDE: place].
// Built as an original take on the picture's shapes, not a copy of it.
// Same rules as t00b.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip outline, so
// the right hand uses P9Model.grip().right). Bore y 0.05 (the shroud's axis). Sight line y TOP: the shroud is tall, so the rear notch stands on
// a post at the back of the top rail and the front post on the shroud's top bracket.
// Pivots: mag (the Fuel Cell), trigger, muzzle (the shroud's face).
//   A  "Picture": dark gunmetal, chrome bands, red marks, orange glow. In game until Laurent picks.
//   B  "Worn steel": the same gun in scuffed grey steel.
var BasiliskModel = (function () {
  var K = WeaponKit, PI = Math.PI, Y = 0.05, TOP = 0.158, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var SR = 0.078, SZ0 = -0.31, SL = 0.15;  // the shroud's radius, back face and length
  var CELL = { r: 0.035, len: 0.15 };     // the Fuel Cell at the item's own size (Vulcan-4 look A)
  var CZ = -0.165, CY = Y - 0.072;        // the cell's centre
  var LOOKS = {
    A: { body: 'basiliskGun', kind: 'steel', chrome: 'basiliskChrome', dark: 'basiliskDark', red: 'basiliskRed', glow: 'basiliskGlow' },
    B: { body: 'basiliskWorn', kind: 'steel', chrome: 'basiliskChrome', dark: 'basiliskDark', red: 'basiliskRed', glow: 'basiliskGlow' }
  };
  var OPTIONS = {
    A: { name: 'A. Picture', note: 'Laurent\'s first picture: a rear pistol grip with a red guard bar, a long open body of frame rails, two pistons and cables, a big round drum shroud at the front with a chrome band, bolted brackets and glowing orange fins in its face; the Fuel Cell under the body is the magazine.' },
    B: { name: 'B. Worn steel', note: 'The same gun in scuffed grey steel.' }
  };
  function both(fn) { fn(1); fn(-1); }
  function rod(b, pv, kind, col, a, c, r, sides) {
    var d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    var g = K.cyl(r, len, sides || 6), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    var e = new THREE.Euler().setFromQuaternion(q);
    b.add(pv, kind, col, g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
  }
  function torus(R, r, rs, ts) { var g = new THREE.TorusGeometry(R, r, rs || 4, ts || 20); g = g.toNonIndexed(); g.userData.round = true; return g; }

  function make(name, look) {
    var L = LOOKS[look] || LOOKS.A, b = K.builder(), B = L.body, BK = L.kind, i;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', L.dark, K.profile(TRIG, 0.006, 0.001));

    // ---- Rear block over the grip: a dark box with a ribbed side panel and a small stencil plate ----
    b.add('root', BK, B, K.box(0.044, 0.06, 0.12, 0.006), [0, 0.03, -0.01]);
    both(function (s) {
      for (i = 0; i < 4; i++) b.add('root', 'polymer', 'carbHole', K.box(0.0008, 0.03, 0.008), [s * 0.0222, 0.03, 0.02 - i * 0.02], null, { noWear: true });
      b.add('root', 'paint', 'stencil', K.box(0.0008, 0.008, 0.026), [s * 0.0223, 0.052, -0.05], null, { noWear: true });
    });
    b.add('root', BK, B, K.box(0.036, 0.024, 0.04, 0.008), [0, 0.03, 0.065]);                               // the rounded back cap

    // ---- The open body: two frame rails each side from the rear block to the shroud, a centre spine with a red band, two pistons ----
    var BZ0 = -0.07, BZ1 = SZ0;
    both(function (s) {
      rod(b, 'root', BK, B, [s * 0.026, 0.07, BZ0], [s * 0.04, 0.1, BZ1 + 0.01], 0.006, 6);                // the upper rail
      rod(b, 'root', BK, B, [s * 0.022, 0.0, BZ0], [s * 0.03, -0.01, BZ1 + 0.01], 0.006, 6);               // the lower rail
      rod(b, 'root', 'steel', L.chrome, [s * 0.024, 0.035, BZ0 - 0.04], [s * 0.032, 0.04, BZ1 + 0.02], 0.009, 10); // the piston
      b.add('root', 'paint', L.red, K.cyl(0.0105, 0.012, 10), [s * 0.0272, 0.037, -0.17]);              // its red band
      b.add('root', 'steel', L.dark, K.cyl(0.012, 0.03, 10), [s * 0.025, 0.035, -0.135]);                 // its cylinder sleeve
    });
    b.add('root', BK, B, K.cyl(0.016, BZ0 - BZ1, 12), [0, Y, (BZ0 + BZ1) / 2]);                           // the centre spine
    b.add('root', 'paint', L.red, K.cyl(0.0175, 0.014, 12), [0, Y, -0.12]);
    b.add('root', 'steel', L.chrome, K.cyl(0.018, 0.03, 12), [0, Y, -0.22]);
    for (i = 0; i < 6; i++) b.add('root', 'polymer', L.dark, K.box(0.036, 0.004, 0.006), [0, Y + 0.017, -0.1 - i * 0.03]); // ribs over the spine
    // the cables over the top: two loose runs from the rear block to the shroud's top bracket
    [[0.008, 0x1a1a1c], [-0.008, 'basiliskCable']].forEach(function (c, k) {
      var x = c[0], pts = [[x, 0.064, -0.05], [x * 1.4, 0.095 + k * 0.006, -0.14], [x * 1.2, 0.11, -0.24], [x, 0.122, SZ0 + 0.01]];
      for (i = 0; i < pts.length - 1; i++) rod(b, 'root', 'polymer', c[1], pts[i], pts[i + 1], 0.0035, 5);
    });

    // ---- Top rail along the body; the rear sight post on its back, up to the sight line ----
    b.add('root', 'steel', L.dark, K.box(0.016, 0.006, 0.22, 0.001), [0, 0.112, -0.17]);
    rod(b, 'root', 'steel', L.dark, [0, 0.064, -0.05], [0, 0.112, -0.07], 0.005, 6);                       // its rear leg
    b.add('root', 'steel', L.dark, K.box(0.02, TOP - 0.006 - 0.112, 0.012, 0.002), [0, (TOP - 0.006 + 0.112) / 2, -0.075]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.006, 0.01, 0.006, 0.0008), [s * 0.0065, TOP - 0.004, -0.075]); });

    // ---- The shroud: a big dark drum, a chrome band at its back with raised studs, a dark ring at the front, bolted brackets on top and
    // each side, and in its face a ring of glowing orange fins round a dark hub with the bore ----
    var SC = SZ0 - SL / 2, SF = SZ0 - SL;
    b.add('root', BK, B, K.cyl(SR, SL, 28), [0, Y, SC]);
    b.add('root', 'steel', L.chrome, K.cyl(SR + 0.004, 0.04, 28), [0, Y, SZ0 - 0.02]);                     // the chrome band
    for (i = 0; i < 14; i++) { var a = i / 14 * 2 * PI; b.add('root', 'steel', L.chrome, K.box(0.008, 0.004, 0.026, 0.001), [Math.cos(a) * (SR + 0.006), Y + Math.sin(a) * (SR + 0.006), SZ0 - 0.02], [0, 0, a - PI / 2]); }
    b.add('root', 'steel', L.dark, K.cyl(SR + 0.003, 0.012, 28), [0, Y, SF + 0.006]);                      // the front ring
    b.add('root', 'steel', L.chrome, torus(SR - 0.004, 0.003, 4, 28), [0, Y, SF - 0.001]);                  // its chrome lip
    b.add('root', 'polymer', L.dark, K.cyl(SR - 0.008, 0.004, 28), [0, Y, SF - 0.001]);                     // the dark face, set inside the lip
    for (i = 0; i < 18; i++) { var fa = i / 18 * 2 * PI; b.add('root', 'ember', L.glow, K.box(0.006, 0.03, 0.01, 0.001), [Math.cos(fa) * 0.05, Y + Math.sin(fa) * 0.05, SF - 0.004], [0, 0, fa - PI / 2], { noWear: true }); }
    b.add('root', 'paint', L.red, torus(0.068, 0.002, 3, 28), [0, Y, SF - 0.004]);                         // a thin red ring round the fins
    b.add('root', 'steel', L.dark, K.cyl(0.024, 0.014, 16), [0, Y, SF - 0.006]);                            // the hub
    b.add('root', 'polymer', 'carbHole', K.cyl(0.011, 0.002, 12), [0, Y, SF - 0.0135], null, { noWear: true }); // the bore
    // brackets: a bolted chrome plate on each side, and the top bracket that carries the front sight
    both(function (s) {
      b.add('root', 'steel', L.chrome, K.box(0.006, 0.05, 0.06, 0.002), [s * (SR + 0.006), Y, SZ0 - 0.035]);
      [-0.012, 0.012].forEach(function (dy) { b.add('root', 'steel', L.dark, K.cyl(0.0055, 0.003, 8), [s * (SR + 0.01), Y + dy, SZ0 - 0.035], SIDE); });
      b.add('root', 'paint', 'stencil', K.box(0.0008, 0.008, 0.05), [s * (SR + 0.0005), Y + 0.045, SC - 0.02], [-s * 0.6, 0, 0], { noWear: true });
    });
    b.add('root', 'steel', L.chrome, K.box(0.03, 0.02, 0.05, 0.003), [0, Y + SR + 0.008, SZ0 - 0.03]);
    var FZ = SZ0 - 0.045;
    b.add('root', 'steel', L.dark, K.box(0.012, TOP - 0.008 - (Y + SR + 0.018), 0.012, 0.002), [0, (TOP - 0.008 + Y + SR + 0.018) / 2, FZ]);
    b.add('root', 'steel', L.dark, K.box(0.003, 0.01, 0.003, 0.0005), [0, TOP - 0.004, FZ]);
    b.pivot('muzzle', 'root', [0, Y, SF - 0.016]);

    // ---- The Fuel Cell magazine under the body (Vulcan-4 look A: olive bottle, buff band, brass valve and orange wheel toward the player),
    // held by a socket at its valve end and a strap round the dome end ----
    b.pivot('mag', 'root', [0, CY, CZ]);
    var R = CELL.r, CL = CELL.len;
    b.add('mag', 'paint', 'od', K.cyl(R, CL, 14), [0, 0, 0]);
    b.add('mag', 'paint', 'od', K.cyl(R, 0.02, 14, R * 0.45), [0, 0, CL / 2 + 0.01], [PI, 0, 0]);
    b.add('mag', 'paint', 'od', K.cyl(R * 0.98, 0.012, 14, R * 0.7), [0, 0, -CL / 2 - 0.006]);
    b.add('mag', 'steel', 'brass', K.cyl(0.008, 0.024, 8), [0, 0, CL / 2 + 0.03]);
    b.add('mag', 'paint', 'lysSafety', K.cyl(0.013, 0.006, 10), [0, 0, CL / 2 + 0.045]);
    b.add('mag', 'paint', 'stencil', K.cyl(R * 1.02, 0.03, 14), [0, 0, -CL * 0.2], null, { noWear: true });
    b.add('root', 'steel', L.dark, K.cyl(0.018, 0.02, 12), [0, CY, CZ + CL / 2 + 0.05]);                    // the socket the valve plugs into
    b.add('root', 'steel', L.dark, K.box(0.02, CY + 0.018 - 0.0, 0.016, 0.002), [0, (CY + 0.018) / 2 - 0.004, CZ + CL / 2 + 0.05]); // its hanger
    b.add('root', 'steel', L.dark, K.cyl(R + 0.003, 0.012, 14), [0, CY, CZ - CL / 2 + 0.02]);              // the strap round the dome end
    rod(b, 'root', 'steel', L.dark, [0, CY + R, CZ - CL / 2 + 0.02], [0, -0.008, CZ - CL / 2 + 0.03], 0.004, 6); // and its hanger

    // ---- Trigger guard: the picture's red bar, from the grip's foot forward and up to the body ----
    rod(b, 'root', 'paint', L.red, [0, -0.1, 0.0], [0, -0.042, -0.06], 0.0055, 8);
    rod(b, 'root', 'paint', L.red, [0, -0.042, -0.06], [0, -0.004, -0.066], 0.0055, 8);
    b.add('root', 'steel', L.dark, K.box(0.014, 0.012, 0.03, 0.002), [0, -0.002, -0.05]);                  // the trigger housing

    // ---- Pistol grip: dark, with rows of square pads ----
    b.add('root', 'polymer', L.dark, K.profile(GRIP, 0.034, 0.008));
    for (i = 0; i < 4; i++) both(function (s) { for (var j = 0; j < 2; j++) b.add('root', 'polymer', 'basiliskPad', K.box(0.002, 0.012, 0.01, 0.001), [s * 0.0172, -0.025 - i * 0.02, 0.026 + i * 0.006 + j * 0.014], [-0.28, 0, 0], { noWear: true }); });

    var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // the left hand round the Fuel Cell, a little behind its middle, as on the Vulcan-4
  function grip() { var Lh = PirateKit.leftHand(CY, CELL.r, CZ + 0.01); Lh.elbow = [-0.3, -0.45, 0.1]; return { right: P9Model.grip().right, left: Lh }; }
  return { options: OPTIONS, make: function (id) { return make('basilisk-' + (LOOKS[id] ? id : 'A'), id); }, grip: grip, sightLine: TOP, bore: Y, cell: { y: CY, z: CZ, r: CELL.r, len: CELL.len } };
})();
