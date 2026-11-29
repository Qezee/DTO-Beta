// The Vulcan-4 (2026-11-29, Laurent's two reference pictures: a compact AK-style SMG with a long cylinder magazine under the barrel).
// A Rare Fuel Cell gun: full auto, a Fuel Cell is its magazine, orange tracer rounds that set Astropods alight (CONFIG.weapons.vulcan).
// From the pictures: a stamped AK receiver with an arched dust cover and a long safety lever, a rear sight block on the front trunnion,
// a long upper handguard with three oval vents, a front sight post in a hood, a short barrel with a slotted muzzle, a black pistol grip,
// a skeletal side-folding stock (shown open), and under it all the cylinder magazine with its rear tucked against the trigger guard.
// The magazine is the Fuel Cell item's look (ammo look B, the pressure bottle: olive paint, a buff band, the brass valve and orange
// wheel), lying along the bore with its valve end loaded toward the player (Laurent 2026-11-29). Everything else is blackened steel and black polymer, never wood (memory: no-wood).
//   A  "True size": the Fuel Cell at the item's own size (r 0.035, body 0.15): a short fat bottle. In game (Laurent 2026-11-29).
//   B  "Long cell": the Fuel Cell stretched to the reference's length (r 0.03, body 0.28), dome end under the front sight.
// Same rules as beluga.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip
// outline, so the right hand uses P9Model.grip().right). Bore y 0.045. Sight line y 0.097 (rear notch and front post).
// Pivots: slide (charging handle), mag (the Fuel Cell; a reload drops it straight down), stock, trigger, muzzle.
var VulcanModel = (function () {
  var K = WeaponKit, PI = Math.PI, Y = 0.045, TOP = 0.097, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var HOLE = 'carbHole', BK = 'vulcanBlack', GAUGE = 2.0; // GAUGE: rad either side of the dial's top the needle reaches (empty left, full right)
  // the Fuel Cell per look: radius, body length, the body's rear end (z)
  var CELL = { A: { r: 0.035, len: 0.15, rear: -0.128 }, B: { r: 0.03, len: 0.28, rear: -0.128 } }; // rear: the body's back end; the valve goes on behind it, into the socket
  var HG_BOTTOM = 0.028; // the handguard's underside: the cell's top touches it
  var OPTIONS = {
    A: { name: 'A. True size', note: 'Laurent\'s two pictures: a compact AK-style gun in blackened steel (stamped receiver, arched dust cover, rear sight block, a small fuel pressure gauge on the dust cover in place of the Carbines\' cross ribs, long upper handguard with three oval vents, hooded front post, slotted muzzle, black grip, skeletal folding stock open) with the Fuel Cell lying under the barrel as its magazine, at the item\'s own size (olive bottle, buff band, its valve end loaded toward the player, the brass valve and orange wheel in a socket in front of the trigger guard).' },
    B: { name: 'B. Long cell', note: 'The same gun with the Fuel Cell stretched to the pictures\' magazine length, its valve end under the front sight; a little slimmer.' }
  };

  function round(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
  function torus(R, r, rs, ts) { return round(new THREE.TorusGeometry(R, r, rs || 4, ts || 12)); }
  function both(fn) { fn(1); fn(-1); }
  function slot(b, pv, x, y, z, h, d) { both(function (s) { b.add(pv, 'polymer', HOLE, K.box(0.0008, h, d), [s * (x + 0.0003), y, z], null, { noWear: true }); }); }
  function screw(b, pv, x, y, z, r, col) { both(function (s) { b.add(pv, 'steel', col || 'steel', K.cyl(r || 0.0021, 0.0014, 6), [s * (x + 0.0006), y, z], SIDE); }); }
  function rod(b, pv, kind, col, a, c, r, sides) {
    var d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    var g = K.cyl(r, len, sides || 6), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    var e = new THREE.Euler().setFromQuaternion(q);
    b.add(pv, kind, col, g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
  }
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }

  // The Fuel Cell (item-models.js ammo look B) lying along z under the barrel in the 'mag' pivot (pivot at its centre). Its valve end
  // is loaded toward the player (2026-11-29, Laurent): the valve and wheel go into the socket in front of the trigger guard, the dome faces the muzzle
  function fuelCell(b, C) {
    var R = C.r, L = C.len;
    b.add('mag', 'paint', 'od', K.cyl(R, L, 14), [0, 0, 0]);
    b.add('mag', 'paint', 'od', K.cyl(R, 0.02, 14, R * 0.45), [0, 0, L / 2 + 0.01], [PI, 0, 0]);       // the shoulder, narrowing to the back
    b.add('mag', 'paint', 'od', K.cyl(R * 0.98, 0.012, 14, R * 0.7), [0, 0, -L / 2 - 0.006]);           // the dome, facing the muzzle
    b.add('mag', 'steel', 'brass', K.cyl(0.008, 0.024, 8), [0, 0, L / 2 + 0.03]);                       // the valve neck
    b.add('mag', 'paint', 'lysSafety', K.cyl(0.013, 0.006, 10), [0, 0, L / 2 + 0.045]);                 // the orange wheel, toward the player
    b.add('mag', 'steel', 'brass', K.cyl(0.003, 0.012, 6), [0, 0, L / 2 + 0.05]);                       // the wheel's spindle
    b.add('mag', 'paint', 'stencil', K.cyl(R * 1.02, 0.03, 14), [0, 0, -L * 0.2], null, { noWear: true }); // the buff band
    return { front: -L / 2 - 0.012, neck: L / 2 + 0.03 };
  }

  function make(name, look) {
    var b = K.builder(), C = CELL[look] || CELL.A, i;
    var cz = C.rear - C.len / 2, cy = HG_BOTTOM - C.r - 0.002; // the cell's centre
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', [0, cy, cz]);
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', 'steel', K.profile(TRIG, 0.006, 0.001));

    // ---- Stamped receiver: box, trunnions, rivets, trigger pins, side dovetail ----
    b.add('root', 'steel', BK, K.box(0.044, 0.052, 0.25, 0.004), [0, 0.029, -0.075]);
    b.add('root', 'steel', BK, K.box(0.0456, 0.044, 0.03, 0.003), [0, 0.031, -0.186]);
    b.add('root', 'steel', BK, K.box(0.0456, 0.036, 0.026, 0.003), [0, 0.026, 0.036]);
    [[0.042, -0.176], [0.02, -0.176], [0.031, -0.196], [0.036, 0.03], [0.016, 0.03], [0.026, 0.044]].forEach(function (p) { screw(b, 'root', 0.0228, p[0], p[1], 0.0021, BK); });
    [-0.032, -0.008].forEach(function (z) { screw(b, 'root', 0.022, 0.018, z, 0.0024, 'steel'); });
    slot(b, 'root', 0.022, 0.006, -0.075, 0.0008, 0.24);
    b.add('root', 'steel', BK, K.box(0.004, 0.013, 0.1, 0.001), [-0.0239, 0.036, -0.07]);
    // ---- Dust cover (arched), recoil spring button, ribs ----
    b.add('root', 'steel', BK, K.cyl(0.0216, 0.205, 14), [0, 0.056, -0.0675]);
    b.add('root', 'steel', BK, K.cyl(0.019, 0.016, 14, 0.0216), [0, 0.056, 0.043]);
    b.add('root', 'steel', 'steel', K.cyl(0.0055, 0.008, 8), [0, 0.06, 0.054]);
    // No cross ribs (the Military Carbine's, the Marine Carbine's and the Orca's): a small fuel pressure gauge sits on the cover's back end
    // instead (2026-11-29, Laurent: set it apart from the Carbines) [CLAUDE: what replaces them], low enough to stay under the sight line
    b.add('root', 'steel', BK, K.box(0.044, 0.006, 0.044, 0.002), [0, 0.0765, 0.018]);                    // its mount plate (2026-11-29, Laurent: "Make the dial bigger": 1.5x)
    b.add('root', 'steel', 'brass', K.cyl(0.019, 0.006, 18), [0, 0.0815, 0.018], [PI / 2, 0, 0]);       // the bezel
    b.add('root', 'paint', 'stencil', K.cyl(0.0165, 0.0012, 18), [0, 0.0848, 0.018], [PI / 2, 0, 0], { noWear: true }); // the dial face
    // the needle on its own pivot 'gauge' (turns about y): it shows the rounds left in the Fuel Cell (2026-11-29, Laurent: "make the gauge show
    // the ammo left"), weapons.js animateModel. Needle angle t: 0 points forward (the dial's top as you look down at it), - to the left;
    // empty at -GAUGE, full at +GAUGE (the pivot's rotation.y = -t). Ticks at the five quarters, the empty one orange. Dial r 0.0165 in a 0.019 brass bezel.
    b.pivot('gauge', 'root', [0, 0.0858, 0.018]);
    b.add('gauge', 'paint', BK, K.box(0.0018, 0.0008, 0.0135), [0, 0, -0.006], null, { noWear: true }); // the needle, dark (Laurent 2026-11-29: "with a dark needle")
    b.add('root', 'steel', 'steel', K.cyl(0.0024, 0.0016, 8), [0, 0.0862, 0.018], [PI / 2, 0, 0]);       // its pin
    for (i = 0; i < 5; i++) { var ga = -GAUGE + i * GAUGE / 2; b.add('root', i ? 'polymer' : 'paint', i ? HOLE : 'lysSafety', K.box(0.0012, 0.0006, 0.0042), [Math.sin(ga) * 0.0135, 0.0856, 0.018 - Math.cos(ga) * 0.0135], [0, -ga, 0], { noWear: true }); } // tick marks
    b.add('root', 'steel', 'brass', K.cyl(0.0022, 0.016, 6), [0.0205, 0.079, 0.018], [0, PI / 2, 0]);   // a feed line stub on the right
    // ---- Safety lever (right), charging handle, ejection port ----
    b.add('root', 'steel', BK, K.box(0.003, 0.011, 0.088, 0.001), [0.0236, 0.044, -0.04], [0.1, 0, 0]);
    b.add('root', 'steel', BK, K.box(0.007, 0.004, 0.012, 0.001), [0.026, 0.036, 0.004]);
    b.add('slide', 'steel', 'steel', K.box(0.006, 0.007, 0.042, 0.001), [0.024, 0.047, -0.11]);
    b.add('slide', 'steel', 'steel', K.cyl(0.0075, 0.016, 8), [0.032, 0.047, -0.132], SIDE);
    b.add('root', 'polymer', HOLE, K.box(0.0015, 0.013, 0.054), [0.0225, 0.044, -0.065], null, { noWear: true });

    // ---- Rear sight block on the front trunnion: a raised base, the leaf with its notch ----
    b.add('root', 'steel', BK, K.box(0.03, 0.02, 0.05, 0.003), [0, 0.068, -0.19]);
    b.add('root', 'steel', BK, K.box(0.026, 0.004, 0.04, 0.001), [0, 0.08, -0.188], [-0.06, 0, 0]);
    both(function (s) { b.add('root', 'steel', BK, K.box(0.008, 0.012, 0.004, 0.0006), [s * 0.007, TOP - 0.008, -0.17]); });

    // ---- Upper handguard: long, round-topped, three oval vents each side, a steel cap at each end ----
    var hz0 = -0.215, hz1 = -0.415, hl = hz0 - hz1, hzc = (hz0 + hz1) / 2;
    b.add('root', 'polymer', 'polymer', K.box(0.044, 0.034, hl, 0.006), [0, 0.045, hzc]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.022, hl, 14), [0, 0.06, hzc]);
    for (i = 0; i < 3; i++) both(function (s) { // the oval vents (a dark slot with rounded ends)
      var z = hz0 - 0.04 - i * 0.055;
      b.add('root', 'polymer', HOLE, K.box(0.0008, 0.012, 0.026), [s * 0.0225, 0.052, z], null, { noWear: true });
      [-0.013, 0.013].forEach(function (dz) { b.add('root', 'polymer', HOLE, K.cyl(0.006, 0.0008, 8), [s * 0.0225, 0.052, z + dz], SIDE, { noWear: true }); });
    });
    b.add('root', 'steel', BK, K.box(0.047, 0.05, 0.008, 0.002), [0, 0.05, hz0 - 0.002]);
    b.add('root', 'steel', BK, K.box(0.047, 0.05, 0.008, 0.002), [0, 0.05, hz1 + 0.002]);

    // ---- Front sight block, hooded post, short barrel, slotted muzzle ----
    var fz = hz1 - 0.022;
    b.add('root', 'steel', BK, K.box(0.026, 0.03, 0.03, 0.003), [0, 0.056, fz]);
    b.add('root', 'steel', BK, K.box(0.003, 0.016, 0.003, 0.0005), [0, TOP - 0.006, fz]);
    both(function (s) { b.add('root', 'steel', BK, K.box(0.0026, 0.016, 0.012, 0.0006), [s * 0.0085, TOP - 0.007, fz]); }); // the hood's ears
    b.add('root', 'steel', BK, K.cyl(0.009, 0.08, 10), [0, Y, fz - 0.04]);
    var mz = fz - 0.08;
    b.add('root', 'steel', BK, K.cyl(0.0125, 0.045, 10), [0, Y, mz - 0.02]);
    for (i = 0; i < 3; i++) both(function (s) { b.add('root', 'polymer', HOLE, K.box(0.0008, 0.016, 0.006), [s * 0.0125, Y, mz - 0.008 - i * 0.011], null, { noWear: true }); });
    b.add('root', 'polymer', HOLE, K.cyl(0.0058, 0.003, 8), [0, Y, mz - 0.0415], null, { noWear: true });
    b.pivot('muzzle', 'root', [0, Y, mz - 0.043]);

    // ---- The Fuel Cell magazine, the front hook under the front sight block and the rear catch ----
    var cell = fuelCell(b, C);
    var hookZ = Math.max(fz, cz + cell.front + 0.03); // the front strap over the dome end, never past the front sight
    b.add('root', 'steel', BK, K.box(0.03, HG_BOTTOM + 0.004 - (cy + C.r * 0.4), 0.012, 0.002), [0, (HG_BOTTOM + cy + C.r * 0.4) / 2 + 0.002, hookZ]);
    b.add('root', 'steel', BK, K.cyl(C.r + 0.003, 0.012, 14), [0, cy, hookZ]);       // the strap bands round the cell
    b.add('root', 'steel', BK, K.cyl(C.r + 0.003, 0.012, 14), [0, cy, C.rear - 0.018]);
    // the socket the valve end plugs into, hung under the receiver in front of the trigger guard; its release button underneath
    var nz = cz + cell.neck;
    b.add('root', 'steel', BK, K.cyl(0.017, 0.02, 12), [0, cy, nz]);
    b.add('root', 'steel', BK, K.box(0.024, 0.006 - (cy + 0.012), 0.024, 0.002), [0, (0.006 + cy + 0.012) / 2, nz]);
    b.add('root', 'steel', 'steel', K.box(0.008, 0.006, 0.012, 0.001), [0, cy - 0.019, nz]);

    // ---- Pistol grip (black polymer, the P-9 outline), trigger guard ----
    b.add('root', 'polymer', 'polymer', K.profile(GRIP, 0.033, 0.005));
    for (i = 0; i < 4; i++) both(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0016, 0.004, 0.03), [s * 0.0168, -0.03 - i * 0.018, 0.032 + i * 0.006], [-0.28, 0, 0]); });
    b.add('root', 'steel', 'steel', K.cyl(0.003, 0.004, 6), [0, -0.105, 0.047], [PI / 2, 0, 0]);
    b.add('root', 'steel', BK, K.box(0.015, 0.007, 0.06, 0.002), [0, -0.038, -0.04]);
    b.add('root', 'steel', BK, K.box(0.015, 0.038, 0.009, 0.002), [0, -0.02, -0.068]);

    // ---- Skeletal side-folding stock, open: top and bottom struts to a butt plate, a hinge block at the receiver ----
    b.pivot('stock', 'root', [0, 0, 0]);
    b.add('stock', 'steel', BK, K.box(0.03, 0.04, 0.024, 0.003), [0, 0.022, 0.06]);
    b.add('stock', 'steel', 'steel', K.cyl(0.006, 0.042, 8), [0.0, 0.022, 0.06], [PI / 2, 0, 0]); // the hinge pin
    rod(b, 'stock', 'steel', BK, [0, 0.036, 0.07], [0, 0.03, 0.31], 0.0075, 8);
    rod(b, 'stock', 'steel', BK, [0, 0.004, 0.07], [0, -0.072, 0.305], 0.0075, 8);
    b.add('stock', 'steel', BK, K.box(0.03, 0.12, 0.014, 0.003), [0, -0.02, 0.315], [-0.12, 0, 0]);
    b.add('stock', 'polymer', 'polymer', K.box(0.032, 0.116, 0.008, 0.003), [0, -0.021, 0.325], [-0.12, 0, 0]); // the rubber pad
    var sl = torus(0.008, 0.0016, 4, 8); sl.rotateY(PI / 2); b.add('stock', 'steel', 'steel', sl, [-0.017, 0.022, 0.06]);

    var g = finish(b, name);
    g.userData.parts.gauge.rotation.y = -GAUGE; // full (a dropped or racked gun shows a full cell)
    g.userData.gaugeSweep = GAUGE;
    return g;
  }

  var LOOKS = { A: function () { return make('vulcan-A', 'A'); }, B: function () { return make('vulcan-B', 'B'); } };
  // the left hand round the Fuel Cell, a little behind its middle (PirateKit.leftHand: a hand round a cylinder along z)
  function grip(id) {
    var C = CELL[id] || CELL.A, cy = HG_BOTTOM - C.r - 0.002, z = C.rear - C.len * 0.5;
    return { right: P9Model.grip().right, left: PirateKit.leftHand(cy, C.r, z) };
  }
  return { options: OPTIONS, make: function (id) { return (LOOKS[id] || LOOKS.A)(); }, grip: grip, sightLine: TOP, cell: CELL };
})();
