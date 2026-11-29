// The Raptor (2026-11-29, Laurent's second picture: a compact integrally suppressed marksman rifle with a ribbed receiver cover, a box
// magazine and a skeleton thumbhole stock). An Epic Light Rounds gun that fires two bullets at once from two barrels (CONFIG.weapons.raptor).
// From the picture: a long round suppressor tube (here two, side by side [FIXED: Laurent 2026-11-29, "Side by side"]) with a sight post at
// the muzzle; a short tapered nose under the barrels into the receiver; a boxy receiver with a raised ribbed cover and a rear sight block on
// its front; a box magazine under it; a trigger and a slim guard; a skeleton thumbhole stock with a ribbed butt pad. The picture's wood is
// brown bakelite (no wood, memory rule). The tubes are only a look: the gun is loud [FIXED: "Look only, loud"].
// Same rules as t00b.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip outline, so
// the right hand uses P9Model.grip().right). Bore y 0.05 (the tubes' centres). Sight line y TOP (rear notch and front post).
// Pivots: mag (the box magazine), slide (the charging handle, right side), stock, trigger, muzzle (between the two tubes).
//   A  "Picture": black steel and polymer, brown bakelite stock and grip. In game until Laurent picks.
//   B  "All black": the same gun with black polymer furniture.
var RaptorModel = (function () {
  var K = WeaponKit, PI = Math.PI, Y = 0.05, TR = 0.017, TX = 0.0185, TOP = 0.108, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var RZ0 = 0.03, RZ1 = -0.2;           // the receiver's back and front
  var MZ = -0.64;                       // the tubes' front end
  var LOOKS = {
    A: { furn: 'raptorBrown', furnKind: 'bakelite', metal: 'raptorBlack', dark: 'raptorDark', rubber: 'raptorRubber' },
    B: { furn: 'raptorPolyBlack', furnKind: 'polymer', metal: 'raptorBlack', dark: 'raptorDark', rubber: 'raptorRubber' }
  };
  var OPTIONS = {
    A: { name: 'A. Picture', note: 'Laurent\'s second picture with a second barrel: two suppressor tubes side by side with a sight post at the muzzle, a tapered nose into a boxy receiver with a raised ribbed cover and a rear sight block, a box magazine, a slim trigger guard, and a skeleton thumbhole stock with a ribbed butt pad. The picture\'s wood is brown bakelite.' },
    B: { name: 'B. All black', note: 'The same gun with black polymer furniture.' }
  };
  function both(fn) { fn(1); fn(-1); }
  function rod(b, pv, kind, col, a, c, r, sides) {
    var d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    var g = K.cyl(r, len, sides || 6), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    var e = new THREE.Euler().setFromQuaternion(q);
    b.add(pv, kind, col, g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
  }

  function make(name, look) {
    var L = LOOKS[look] || LOOKS.A, b = K.builder(), F = L.furn, FK = L.furnKind, i;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', L.dark, K.profile(TRIG, 0.006, 0.001));

    // ---- Receiver: a box from the grip forward, a raised cover with five ribs on top, a rear sight block on the cover's front ----
    var RL = RZ0 - RZ1, RC = (RZ0 + RZ1) / 2;
    b.add('root', 'polymer', L.metal, K.box(0.044, 0.078, RL, 0.004), [0, 0.035, RC]);
    var CZ0 = RZ0 - 0.005, CZ1 = -0.15, CL = CZ0 - CZ1;                                                    // the cover's back and front
    b.add('root', 'polymer', L.metal, K.box(0.046, 0.022, CL, 0.006), [0, 0.083, (CZ0 + CZ1) / 2]);
    for (i = 0; i < 5; i++) b.add('root', 'polymer', L.metal, K.box(0.047, 0.006, 0.008, 0.002), [0, 0.095, CZ0 - 0.02 - i * (CL - 0.03) / 4]);
    both(function (s) { for (i = 0; i < 5; i++) b.add('root', 'polymer', 'carbHole', K.box(0.0008, 0.012, 0.016), [s * 0.0234, 0.083, CZ0 - 0.03 - i * 0.034], null, { noWear: true }); });
    // the rear sight block on the receiver's front top, with a notch at the sight line
    b.add('root', 'steel', L.dark, K.box(0.024, TOP - 0.006 - 0.074, 0.03, 0.002), [0, (TOP - 0.006 + 0.074) / 2, CZ1 - 0.018]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.006, 0.01, 0.008, 0.0008), [s * 0.0065, TOP - 0.004, CZ1 - 0.02]); });
    b.add('root', 'steel', L.dark, K.box(0.03, 0.006, 0.05, 0.001), [0, 0.077, CZ1 - 0.02]);                // its base
    // the charging handle on the right (slide pivot), the safety lever and a pin
    b.pivot('slide', 'root', [0.024, 0.06, -0.07]);
    b.add('slide', 'steel', L.dark, K.box(0.008, 0.008, 0.02, 0.002), [0.004, 0, 0]);
    b.add('slide', 'steel', L.dark, K.cyl(0.005, 0.014, 8), [0.012, 0, 0.004], SIDE);
    b.add('root', 'steel', L.dark, K.box(0.0035, 0.01, 0.05, 0.001), [0.0235, 0.022, -0.02], [0.18, 0, 0]);   // the safety lever
    both(function (s) { b.add('root', 'steel', L.dark, K.cyl(0.0035, 0.0015, 8), [s * 0.0225, 0.01, -0.13], SIDE); });

    // ---- The nose: tapers down from the receiver's front under the tubes ----
    var NOSE = [[RZ1 + 0.002, 0.074], [RZ1 + 0.002, -0.004], [RZ1 - 0.07, Y - 0.012], [RZ1 - 0.09, Y - 0.012], [RZ1 - 0.09, 0.074]];
    b.add('root', 'polymer', L.metal, K.profile(NOSE, 0.05, 0.004));

    // ---- Two suppressor tubes side by side, from the nose to the muzzle; a joint band near the back, a web between them, dark end caps ----
    var TZ0 = RZ1 - 0.06, TL = TZ0 - MZ, TC = (TZ0 + MZ) / 2;
    both(function (s) {
      var x = s * TX;
      b.add('root', 'polymer', L.metal, K.cyl(TR, TL, 16), [x, Y, TC]);
      b.add('root', 'steel', L.dark, K.cyl(TR + 0.0015, 0.012, 16), [x, Y, TZ0 - 0.04]);                    // the joint band
      b.add('root', 'steel', L.dark, K.cyl(TR + 0.001, 0.02, 16, TR - 0.001), [x, Y, MZ + 0.01]);            // the end cap
      b.add('root', 'polymer', 'carbHole', K.cyl(0.0045, 0.002, 10), [x, Y, MZ - 0.0005], null, { noWear: true }); // the bore
    });
    b.add('root', 'polymer', L.metal, K.box(0.014, 0.02, TL - 0.02), [0, Y, TC]);                            // the web between the tubes
    [-0.1, -0.24, -0.38].forEach(function (z) { b.add('root', 'steel', L.dark, K.box(2 * (TX + TR) + 0.002, 0.008, 0.01, 0.002), [0, Y + TR - 0.002, z]); }); // straps over the pair
    // the front sight post on the muzzle, between the tubes, up to the sight line
    var FZ = MZ + 0.03;
    b.add('root', 'steel', L.dark, K.box(0.016, TOP - 0.008 - (Y + TR - 0.003), 0.016, 0.002), [0, (TOP - 0.008 + Y + TR - 0.003) / 2, FZ]);
    b.add('root', 'steel', L.dark, K.box(0.003, 0.01, 0.003, 0.0005), [0, TOP - 0.004, FZ]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.003, 0.012, 0.006, 0.0006), [s * 0.008, TOP - 0.006, FZ]); }); // its ears
    b.pivot('muzzle', 'root', [0, Y, MZ - 0.004]);

    // ---- Box magazine under the receiver, a little forward of the guard ----
    var MGZ = -0.13;
    b.pivot('mag', 'root', [0, -0.004, MGZ]);
    b.add('mag', 'polymer', L.dark, K.box(0.026, 0.07, 0.05, 0.003), [0, -0.035, 0], [0.06, 0, 0]);
    for (i = 0; i < 3; i++) both(function (s) { b.add('mag', 'polymer', L.metal, K.box(0.001, 0.05, 0.004), [s * 0.0135, -0.035, -0.015 + i * 0.015], [0.06, 0, 0], { noWear: true }); });
    b.add('mag', 'polymer', L.metal, K.box(0.03, 0.008, 0.056, 0.002), [0, -0.072, -0.003]);                // the floor plate
    b.add('root', 'steel', L.dark, K.box(0.03, 0.008, 0.058, 0.002), [0, -0.004, MGZ]);                     // the magwell lip

    // ---- Trigger guard: a slim bar from the grip's front forward and up to the receiver ----
    b.add('root', 'steel', L.dark, K.box(0.01, 0.005, 0.052, 0.002), [0, -0.038, -0.036]);
    rod(b, 'root', 'steel', L.dark, [0, -0.038, -0.062], [0, -0.004, -0.074], 0.0035, 6);
    b.add('root', 'steel', L.dark, K.box(0.012, 0.012, 0.03, 0.002), [0, 0.0, -0.06]);                     // the trigger housing under the receiver

    // ---- Pistol grip (bakelite): the front of the thumbhole stock ----
    b.add('root', FK, F, K.profile(GRIP, 0.032, 0.007));
    for (i = 0; i < 4; i++) both(function (s) { b.add('root', FK, F, K.box(0.0012, 0.004, 0.026), [s * 0.0163, -0.03 - i * 0.018, 0.032 + i * 0.006], [-0.28, 0, 0]); });

    // ---- Skeleton thumbhole stock: a comb bar from the receiver's back to the butt, a lower bar from the grip's heel, a front strut;
    // a ribbed rubber butt pad ----
    b.pivot('stock', 'root', [0, 0, 0]);
    var BZ = 0.33, BT = 0.068, BB = -0.068;                                                                // the butt's back, top and bottom
    b.add('stock', FK, F, K.box(0.032, 0.03, BZ - RZ0 + 0.004, 0.006), [0, 0.052, (RZ0 + BZ) / 2]);        // the comb bar (top of the thumbhole)
    b.add('stock', FK, F, K.box(0.034, BT - BB, 0.05, 0.008), [0, (BT + BB) / 2, BZ - 0.022]);             // the butt upright
    rod(b, 'stock', FK, F, [0, -0.096, 0.066], [0, BB + 0.012, BZ - 0.04], 0.011, 8);                        // the lower bar from the grip's heel
    b.add('stock', FK, F, K.box(0.028, 0.118, 0.026, 0.006), [0, -0.018, 0.19]);                            // the strut between the comb and the lower bar
    b.add('stock', 'polymer', L.rubber, K.box(0.036, BT - BB + 0.004, 0.012, 0.004), [0, (BT + BB) / 2, BZ + 0.008]); // the pad
    for (i = 0; i < 6; i++) b.add('stock', 'polymer', L.rubber, K.box(0.038, 0.004, 0.014, 0.001), [0, BB + 0.012 + i * 0.022, BZ + 0.01]);
    both(function (s) { b.add('stock', 'steel', L.dark, K.cyl(0.004, 0.0015, 8), [s * 0.0172, 0.0, BZ - 0.03], SIDE); }); // the sling swivel stud

    var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // the left hand under the two tubes, a little in front of the nose (PirateKit.leftHand: a hand round a cylinder along z)
  function grip() { var Lh = PirateKit.leftHand(Y, TX + TR, RZ1 - 0.17); Lh.elbow = [-0.4, -0.3, 0.05]; return { right: P9Model.grip().right, left: Lh }; }
  return { options: OPTIONS, make: function (id) { return make('raptor-' + (LOOKS[id] ? id : 'A'), id); }, grip: grip, sightLine: TOP, bore: Y, tubes: TX };
})();
