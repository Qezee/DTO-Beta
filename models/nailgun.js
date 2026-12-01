// The Nail Gun (2026-11-29, Laurent's picture: an orange pneumatic nailer with a dark head, a black rubber grip, an air hose and a knob
// valve on top). A Common gun that loads Nail Racks (strips of 20 glued nails). The picture's round coil drum is gone: a straight strip
// magazine runs at a slant from under the nose back to the foot of the grip (R2005 "Straight strip mag"); the nail strip is the part a
// reload slides out and in (pivot 'mag', along the magazine).
// From the picture: an orange cylinder housing along the bore with two grey steel bands and a dark inset label on each side; a dark
// head in front with an orange depth knob on top and a square safety yoke round the nose; a black rubber pistol grip with an orange
// foot; a steel air fitting at the grip's foot and a steel hose curving back and up to a black knob valve on the housing's back.
// Same rules as t00b.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip outline,
// so the right hand uses P9Model.grip().right). Bore y Y (where the nail leaves the nose). Sight line y TOP (rear notch and front post).
// Pivots: trigger, mag (the nail strip), muzzle.
//   A "Site orange": the picture's colours. In game.
var NailGunModel = (function () {
  var K = WeaponKit, PI = Math.PI, Y = 0.044, HR = 0.042, TOP = 0.104;
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var HZ0 = 0.075, HZ1 = -0.12;           // the orange housing's back and front
  var NZ0 = HZ1, NZ1 = -0.215;            // the dark head
  var MZ = -0.262;                        // the nose tip
  // the magazine: from under the nose (A) back and down to the grip's foot (B)
  var MA = [0, Y - 0.03, -0.2], MB = [0, -0.088, -0.012];
  var LOOKS = { A: { body: 'nailOrange', dark: 'nailDark', rubber: 'nailRubber', grey: 'nailGrey', nail: 'nailSteel' } };
  var OPTIONS = { A: { name: 'A. Site orange', note: 'Laurent\'s picture: an orange pneumatic nailer. Orange housing with two steel bands and a dark label, a dark head with an orange depth knob and a square safety yoke round the nose, a rubber grip, a steel air hose from the grip\'s foot up to a black knob valve. A straight strip magazine slants from the nose back to the grip\'s foot (R2005), the nail strip showing through its side slot.' } };

  function both(fn) { fn(1); fn(-1); }
  function torus(R, r, rs, ts, arc) { var g = new THREE.TorusGeometry(R, r, rs || 4, ts || 12, arc); g = g.toNonIndexed(); g.userData.round = true; return g; }
  function rod(b, pv, kind, col, a, c, r, sides) {
    var d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    var g = K.cyl(r, len, sides || 6), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    var e = new THREE.Euler().setFromQuaternion(q);
    b.add(pv, kind, col, g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
  }
  function tube(pts, r, segs) { // a bent hose through the points
    var c = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    var g = new THREE.TubeGeometry(c, segs || 18, r, 6, false); g = g.toNonIndexed(); g.userData.round = true; return g;
  }

  function make(name, look) {
    var L = LOOKS[look] || LOOKS.A, b = K.builder(), i;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', L.dark, K.profile(TRIG, 0.006, 0.001));

    // ---- Housing: an orange cylinder along the bore, dark end caps, two grey bands, a dark inset label each side ----
    var hl = HZ0 - HZ1, hz = (HZ0 + HZ1) / 2;
    b.add('root', 'plastic', L.body, K.cyl(HR, hl, 18), [0, Y, hz]);
    b.add('root', 'plastic', L.body, K.box(0.05, 0.03, hl * 0.86, 0.008), [0, Y - HR + 0.012, hz - 0.01]);   // the belly into the grip
    b.add('root', 'polymer', L.dark, K.cyl(HR + 0.002, 0.012, 18), [0, Y, HZ0 + 0.004]);                   // back cap
    b.add('root', 'polymer', L.dark, K.cyl(HR * 0.7, 0.006, 14), [0, Y, HZ0 + 0.012]);
    [0.045, -0.085].forEach(function (z) { b.add('root', 'steel', L.grey, K.cyl(HR + 0.0025, 0.006, 18), [0, Y, z]); });
    both(function (s) {
      b.add('root', 'polymer', L.dark, K.box(0.003, 0.03, 0.08, 0.003), [s * (HR - 0.0005), Y + 0.004, -0.02]); // the label
      b.add('root', 'steel', L.grey, K.cyl(0.0035, 0.004, 8), [s * (HR + 0.001), Y - 0.016, 0.02], [0, PI / 2, 0]); // a screw
    });
    // the valve on top of the back: a brass stem and a black knob
    b.add('root', 'steel', 'brass', K.cyl(0.006, 0.026, 8), [0, Y + HR + 0.01, HZ0 - 0.014], [PI / 2, 0, 0]);
    b.add('root', 'polymer', L.rubber, K.cyl(0.014, 0.014, 12), [0, Y + HR + 0.027, HZ0 - 0.014], [PI / 2, 0, 0]);
    b.add('root', 'steel', L.grey, K.box(0.012, 0.01, 0.02, 0.002), [0, Y + HR + 0.002, HZ0 - 0.014]);       // its clamp
    // the rear sight on the back cap's top
    b.add('root', 'steel', L.dark, K.box(0.016, TOP - (Y + HR) + 0.004, 0.008, 0.001), [0, (TOP + Y + HR) / 2 - 0.004, HZ0 - 0.04]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.004, 0.008, 0.008, 0.0005), [s * 0.005, TOP, HZ0 - 0.04]); });

    // ---- Head: dark, in front of the housing; an orange depth knob on top; the nose and its square safety yoke ----
    var nl = NZ0 - NZ1, nz = (NZ0 + NZ1) / 2;
    b.add('root', 'polymer', L.dark, K.box(0.062, 0.07, nl, 0.008), [0, Y + 0.004, nz]);
    b.add('root', 'polymer', L.dark, K.box(0.05, 0.05, 0.02, 0.006), [0, Y + 0.004, NZ0 + 0.004]);           // the step into the housing
    both(function (s) {
      for (i = 0; i < 3; i++) b.add('root', 'steel', L.grey, K.cyl(0.005, 0.004, 8), [s * 0.0315, Y + 0.022 - i * 0.02, nz + 0.02 - (i % 2) * 0.03], [0, PI / 2, 0]); // bolts
      b.add('root', 'polymer', L.dark, K.box(0.006, 0.05, 0.03, 0.002), [s * 0.033, Y - 0.004, nz - 0.01]);      // side ribs
    });
    b.add('root', 'plastic', L.body, K.cyl(0.011, 0.014, 12), [0, Y + 0.046, nz + 0.015], [PI / 2, 0, 0]);   // the depth knob
    for (i = 0; i < 6; i++) { var ka = i / 6 * 2 * PI; b.add('root', 'plastic', L.body, K.box(0.004, 0.012, 0.004), [Math.cos(ka) * 0.0115, Y + 0.046, nz + 0.015 + Math.sin(ka) * 0.0115], [0, -ka, 0]); }
    // the nose: a short steel snout and the square yoke (four bars) round it
    b.add('root', 'steel', L.grey, K.cyl(0.011, MZ - NZ1 < 0 ? NZ1 - MZ : 0.04, 10), [0, Y, (NZ1 + MZ) / 2]);
    var yz = MZ + 0.006, yw = 0.048, yh = 0.046, yt = 0.007;
    b.add('root', 'polymer', L.dark, K.box(yw, yt, yt, 0.001), [0, Y + yh / 2, yz]);
    b.add('root', 'polymer', L.dark, K.box(yw, yt, yt, 0.001), [0, Y - yh / 2, yz]);
    both(function (s) {
      b.add('root', 'polymer', L.dark, K.box(yt, yh + yt, yt, 0.001), [s * yw / 2, Y, yz]);
      b.add('root', 'polymer', L.dark, K.box(yt * 0.8, yt * 0.8, NZ1 - yz, 0.001), [s * yw / 2, Y - yh / 2 + 0.004, (NZ1 + yz) / 2]); // the yoke's arms back into the head
    });
    // the front sight post on the head's top
    b.add('root', 'steel', L.dark, K.box(0.004, TOP - (Y + 0.039), 0.006, 0.0005), [0, (TOP + Y + 0.039) / 2, NZ1 + 0.012]);
    b.add('root', 'plastic', L.body, K.box(0.004, 0.004, 0.004, 0.0005), [0, TOP - 0.002, NZ1 + 0.012], null, { noWear: true });
    b.pivot('muzzle', 'root', [0, Y, MZ - 0.004]);

    // ---- Grip: black rubber, ribbed, an orange foot; the trigger in front ----
    b.add('root', 'polymer', L.rubber, K.profile(GRIP, 0.034, 0.008));
    for (i = 0; i < 4; i++) both(function (s) { b.add('root', 'polymer', L.dark, K.box(0.0016, 0.004, 0.03), [s * 0.0172, -0.03 - i * 0.018, 0.032 + i * 0.006], [-0.28, 0, 0], { noWear: true }); });
    b.add('root', 'plastic', L.body, K.box(0.04, 0.016, 0.06, 0.005), [0, -0.104, 0.048], [-0.05, 0, 0]);       // the orange foot
    // the air fitting at the foot and the hose: down, back and up behind the grip to the valve
    b.add('root', 'steel', 'brass', K.cyl(0.007, 0.022, 8), [0, -0.12, 0.062], [PI / 2, 0, 0]);
    b.add('root', 'steel', L.grey, K.cyl(0.0085, 0.008, 8), [0, -0.132, 0.062], [PI / 2, 0, 0]);
    b.add('root', 'steel', L.grey, tube([[0, -0.134, 0.062], [0, -0.15, 0.085], [0.006, -0.1, 0.125], [0.008, 0.0, 0.132], [0.006, 0.08, 0.11], [0, Y + HR + 0.012, HZ0 + 0.004]], 0.0045, 22));

    // ---- Magazine: a straight dark channel from under the nose to the grip's foot, an orange pusher at its back end, a side slot
    // showing the nail strip (pivot 'mag'; it slides out back along the channel on a reload) ----
    var ax = new THREE.Vector3(MB[0] - MA[0], MB[1] - MA[1], MB[2] - MA[2]), ml = ax.length(), mc = [(MA[0] + MB[0]) / 2, (MA[1] + MB[1]) / 2, (MA[2] + MB[2]) / 2];
    var tilt = Math.atan2(-(MB[1] - MA[1]), MB[2] - MA[2]); // the channel's slant (about x)
    b.add('root', 'polymer', L.dark, K.box(0.006, 0.04, ml, 0.002), [0.009, mc[1], mc[2]], [tilt, 0, 0]);   // right wall
    b.add('root', 'polymer', L.dark, K.box(0.006, 0.012, ml, 0.002), [-0.009, mc[1] + 0.014 * Math.cos(tilt), mc[2] + 0.014 * Math.sin(tilt)], [tilt, 0, 0]); // left wall, low: the slot over it
    b.add('root', 'polymer', L.dark, K.box(0.006, 0.012, ml, 0.002), [-0.009, mc[1] - 0.014 * Math.cos(tilt), mc[2] - 0.014 * Math.sin(tilt)], [tilt, 0, 0]);
    b.add('root', 'polymer', L.dark, K.box(0.024, 0.006, ml, 0.002), [0, mc[1] - 0.022 * Math.cos(tilt), mc[2] - 0.022 * Math.sin(tilt)], [tilt, 0, 0]); // floor
    b.add('root', 'plastic', L.body, K.box(0.026, 0.03, 0.018, 0.004), [0, MB[1] + 0.006, MB[2] + 0.006], [tilt, 0, 0]); // the pusher
    b.add('root', 'steel', L.grey, K.box(0.03, 0.008, 0.024, 0.002), [0, MB[1] - 0.012, MB[2] + 0.004]);                 // bracket to the grip's foot
    // the nail strip: a galvanised sheet with the nails as ridges, standing across the channel (heads up, points down)
    b.pivot('mag', 'root', mc);
    b.add('mag', 'steel', L.nail, K.box(0.006, 0.03, ml * 0.9, 0.001), [0, 0, 0], [tilt, 0, 0], { noWear: true });
    for (i = 0; i < 10; i++) {
      var f = -0.42 + i * 0.093, px = MA[2] - mc[2] + (MB[2] - MA[2]) * (f + 0.5), py = MA[1] - mc[1] + (MB[1] - MA[1]) * (f + 0.5);
      b.add('mag', 'steel', L.nail, K.box(0.0075, 0.034, 0.0018), [0, py, px], [tilt, 0, 0], { noWear: true });
    }

    var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // a pistol hold: the P-9's two hands (the grip outline is the P-9's), the left cupping the right [CLAUDE]
  function grip() { var g = P9Model.grip(); return { right: g.right, left: g.left }; }
  return { options: OPTIONS, make: function (id) { return make('nailGun-' + (LOOKS[id] ? id : 'A'), id); }, grip: grip, sightLine: TOP, bore: Y, magAxis: [0, MB[1] - MA[1], MB[2] - MA[2]] };
})();
