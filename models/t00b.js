// The T-00B (2026-11-29, Laurent's picture: a stubby yellow gun, "ROUND" by Roman Zhuravlyov). A Common High Caliber gun (Heavy Rounds),
// pumped (R1991): the studded sleeve on the barrel tube is the pump; a 5-round drum under and around the tube is the magazine (Laurent, R1995).
// From the picture: a long round barrel tube with a studded rubber sleeve, a band of open spring work in front of it and a front cap with a
// small grille and a lug; a thin action bar along the tube into the receiver; a big rounded box receiver with a raised T on each side, a
// grey metal chassis under it with a dark trigger group and an orange button; a round pistol grip ending in a steel cap with a glass lens;
// a spine tube over the grip to a black knurled ring; a round stock tube to a black ribbed butt pad with a D-loop under it.
// The picture's side scope is gone: a top rail on the receiver takes the Sight (R1992); iron sights on the rail's back and the front cap.
// Same rules as vulcan.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip outline,
// so the right hand uses P9Model.grip().right). Bore y 0.05 (the tube's centre; the barrel, spine and stock tubes share it). Sight line y TOP (rear notch and front post).
// Pivots: pump (the studded sleeve and the action bar; racks back after each shot, the left hand rides it), shell (the round pushed into
// the loading port under the receiver during a reload), stock, trigger, muzzle.
//   A  "Yard yellow": the picture's colours. In game (until Laurent picks).
//   A is moulded plastic (clean, no bare metal); B "Worn yellow": a deeper ochre in chipped paint.
var T00bModel = (function () {
  var K = WeaponKit, PI = Math.PI, Y = 0.05, TR = 0.027, TOP = 0.108, SIDE = [0, PI / 2, 0], UP = [PI / 2, 0, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var RZ0 = -0.035, RZ1 = -0.215;         // the receiver's back and front
  var DY = 0.03, DR = 0.05;               // the drum's axis and radius (2026-11-29, Laurent: "a large drum-like mag that slots itself under and around the tube"):
                                          // below the tube's axis, so the whole tube (y 0.023 to 0.077) runs through its upper part; top 0.08, bottom -0.02
  var PZ = -0.36, PL = 0.14;              // the pump sleeve's centre and length (back end -0.29: 7.5 cm of bare tube so it can rack back)
  var LOOKS = {
    A: { body: 'tobYellow', bodyKind: 'plastic', plastic: 'tobYellow', grey: 'tobGrey', dark: 'tobDark', rubber: 'tobRubber', drumMag: false },
    B: { body: 'tobOchre', bodyKind: 'paint', plastic: 'tobOchre', grey: 'tobGrey', dark: 'tobDark', rubber: 'tobRubber', drumMag: false }
  };
  // drumMag: the drum is the magazine, on its own 'mag' pivot (it drops off the tube, open side up), no loading port [Laurent 2026-11-29,
  // "Drum as the mag"]. false: the drum is fixed to the gun with a loading port under it, one round at a time [FIXED: Laurent 2026-12-03, "its
  // drum is actually a rotating cylinder like the P-9 which reloads one bullet at a time, not needing a mag", "Loading gate"]: both looks.
  // The cylinder turns inside, unseen (the drum stays closed, Laurent 2026-11-29)
  var OPTIONS = {
    A: { name: 'A. Yard yellow', note: 'Laurent\'s picture: a stubby yellow pump gun. Round barrel tube with a studded rubber sleeve (the pump), open spring work and a front cap with a grille and a lug, a thin action bar along the tube, a large drum round the tube as the receiver (grey rims, a raised T on each side), a dark trigger block and an orange slider behind it, a round pistol grip with a steel and glass end cap, a spine tube to a black knurled ring, a round stock with a black ribbed butt and a D-loop. The side scope is gone: a top rail takes the Sight.' },
    B: { name: 'B. Worn yellow', note: 'The same gun in a deeper ochre, chipped and grimy from yard work.' }
  };

  function both(fn) { fn(1); fn(-1); }
  // the drum's cross-section: a circle of radius R round the drum's axis with a channel open at the top for the tube (half-width w, round
  // under the tube), so it can come off downward; extruded along z, centred on 0
  function drumC(R, w, len) {
    var cy = Y - DY, ey = Math.sqrt(R * R - w * w), sh = new THREE.Shape();
    sh.moveTo(w, ey);
    sh.absarc(0, 0, R, Math.atan2(ey, w), Math.atan2(ey, -w) - 2 * PI, true); // round the outside, through the bottom
    sh.lineTo(-w, cy);
    sh.absarc(0, cy, w, PI, 2 * PI, false);                                     // under the tube
    sh.lineTo(w, ey);
    var g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 6 });
    g.translate(0, 0, -len / 2);
    g = g.toNonIndexed(); g.userData.round = true; return g;
  }
  // the drum circle's top segment above the chord y = c (round the drum's axis), extruded along z: the fixed cap over the channel
  function drumCap(R, c, len) {
    var a0 = Math.asin(Math.min(1, c / R)), sh = new THREE.Shape();
    sh.moveTo(Math.cos(a0) * R, c);
    sh.absarc(0, 0, R, a0, PI - a0, false);
    sh.lineTo(Math.cos(a0) * R, c);
    var g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -len / 2);
    g = g.toNonIndexed(); g.userData.round = true; return g;
  }
  function torus(R, r, rs, ts) { var g = new THREE.TorusGeometry(R, r, rs || 4, ts || 12); g = g.toNonIndexed(); g.userData.round = true; return g; }
  function rod(b, pv, kind, col, a, c, r, sides) {
    var d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    var g = K.cyl(r, len, sides || 6), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    var e = new THREE.Euler().setFromQuaternion(q);
    b.add(pv, kind, col, g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
  }

  function make(name, look) {
    var L = LOOKS[look] || LOOKS.A, b = K.builder(), BODY = L.body, BK = L.bodyKind, i, j;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', L.dark, K.profile(TRIG, 0.006, 0.001));

    // ---- Receiver: a large drum (2026-11-29, Laurent: "make it look like a large drum-like mag that slots itself under and around the tube,
    // keeping an overall cylindrical shape to the entire weapon"; was a deep box housing in a grey cradle). A body-colour drum along the
    // bore, its axis under the tube's, open on top in a channel the tube sits in (so as a magazine it can come off downward); grey rims and
    // dark flat faces at both ends, a hub plate low on each face, two grooves, a small raised T and a screw on each side. Collars round the
    // tube at its faces, and the rail on a saddle along the tube's top, stay on the gun. Look M: the drum on its own 'mag' pivot ----
    var DZ0 = -0.075, DL = DZ0 - RZ1, DZ = (DZ0 + RZ1) / 2, W = TR + 0.003, MAG = !!L.drumMag, DP = MAG ? 'mag' : 'root';
    if (MAG) b.pivot('mag', 'root', [0, DY, DZ]);
    function at(x, y, z) { return MAG ? [x, y - DY, z - DZ] : [x, y, z]; }
    b.add(DP, BK, BODY, drumC(DR, W, DL - 0.016), at(0, DY, DZ));
    both(function (s) {
      var ez = DZ + s * (DL / 2 - 0.004);
      b.add(DP, 'steel', L.grey, drumC(DR + 0.002, W, 0.008), at(0, DY, ez));                             // the rim
      b.add(DP, 'steel', L.dark, drumC(DR - 0.006, W + 0.002, 0.004), at(0, DY, ez + s * 0.004));         // the flat face inside it
      b.add(DP, 'steel', L.grey, K.cyl(0.015, 0.002, 14), at(0, DY - 0.024, ez + s * 0.0055));          // a hub plate low on the face
      b.add('root', 'steel', L.dark, K.cyl(TR + 0.004, 0.012, 16), [0, Y, ez + s * 0.008]);             // the collar round the tube (stays)
    });
    [-0.3, 0.3].forEach(function (f) { b.add(DP, 'polymer', L.rubber, drumC(DR + 0.0006, W, 0.003), at(0, DY, DZ + f * DL), null, { noWear: true }); }); // grooves
    // the cap: the top of the drum circle over the channel, fixed to the gun (part of the receiver), overlapping the drum's shoulders by 2 mm,
    // so nothing shows inside the drum from above; with its own rims, faces and grooves so the drum reads whole (2026-11-29, Laurent: "we
    // should'nt be able to see inside the drum from between the drum and the receiver")
    var CC = Math.sqrt(DR * DR - W * W) - 0.002;
    b.add('root', BK, BODY, drumCap(DR, CC, DL - 0.016), [0, DY, DZ]);
    both(function (s) {
      var ez = DZ + s * (DL / 2 - 0.004);
      b.add('root', 'steel', L.grey, drumCap(DR + 0.002, CC, 0.008), [0, DY, ez]);
      b.add('root', 'steel', L.dark, drumCap(DR - 0.006, CC, 0.004), [0, DY, ez + s * 0.004]);
    });
    [-0.3, 0.3].forEach(function (f) { b.add('root', 'polymer', L.rubber, drumCap(DR + 0.0006, CC, 0.003), [0, DY, DZ + f * DL], null, { noWear: true }); });
    both(function (s) {
      var sx = s * (Math.sqrt(DR * DR - 0.012 * 0.012) + 0.0005);
      b.add(DP, BK, BODY, K.box(0.004, 0.008, 0.05, 0.0015), at(sx, DY + 0.01, DZ), [0, 0, -s * 0.24]);  // the T's bar
      b.add(DP, BK, BODY, K.box(0.004, 0.026, 0.01, 0.0015), at(s * (DR + 0.0005), DY - 0.006, DZ));     // the T's stem
      b.add(DP, 'steel', L.grey, K.cyl(0.0026, 0.0014, 6), at(s * (DR + 0.0008), DY - 0.022, DZ + 0.05), SIDE); // a screw near the front
    });
    // ---- Top rail on a saddle along the tube's top; the rear notch on its back end ----
    var RT = DY + DR + 0.014, SL = RZ0 - RZ1 - 0.03, SZ = (RZ0 + RZ1) / 2;                                    // the rail's top; the saddle's length and centre
    b.add('root', BK, BODY, K.box(0.026, 0.01, SL, 0.003), [0, DY + DR + 0.001, SZ]);
    b.add('root', 'steel', L.dark, K.box(0.022, 0.006, SL, 0.001), [0, RT - 0.003, SZ]);
    for (i = 0; i < 9; i++) b.add('root', 'polymer', 'carbHole', K.box(0.0225, 0.0012, 0.004), [0, RT - 0.0008, RZ0 - 0.025 - i * 0.015], null, { noWear: true });
    b.add('root', 'steel', L.dark, K.box(0.022, TOP - 0.01 - RT, 0.012, 0.001), [0, (TOP - 0.01 + RT) / 2, RZ0 - 0.022]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.006, 0.01, 0.006, 0.0008), [s * 0.0065, TOP - 0.005, RZ0 - 0.022]); }); // the notch's ears

    // ---- Behind the drum: the receiver's rear body, a cylinder of the drum's size on its axis, so the drum butts flush against it (2026-11-29,
    // Laurent: "there shouldn't be a gap between the drum mag and the receiver"; was a narrow dark block under the tube). Its back is a dark
    // face with a grey rim where the spine tube leaves it; a screw and a vent slot each side, the orange slider in a track on the right, a dark
    // trigger housing strip under it. Fixed: the drum comes off in front of it ----
    var DB = DY - DR, RL = RZ0 - DZ0, RC = (DZ0 + RZ0) / 2;                                                // the drum's bottom; the rear body's length, centre
    b.add('root', BK, BODY, K.cyl(DR, RL, 22), [0, DY, RC]);
    b.add('root', 'steel', L.grey, K.cyl(DR + 0.002, 0.006, 22), [0, DY, RZ0 - 0.003]);                       // the back rim
    b.add('root', 'steel', L.dark, K.cyl(DR - 0.006, 0.003, 22), [0, DY, RZ0 + 0.0005]);                      // the back face
    b.add('root', 'steel', L.dark, K.cyl(TR + 0.004, 0.01, 16), [0, Y, RZ0 + 0.004]);                         // the collar round the spine
    both(function (s) {
      b.add('root', 'steel', L.grey, K.cyl(0.0035, 0.0014, 8), [s * (DR + 0.0004), DY + 0.012, RC + 0.008], SIDE);
      b.add('root', 'polymer', 'carbHole', K.box(0.0008, 0.004, 0.022), [s * (DR + 0.0002), DY - 0.014, RC], null, { noWear: true });
    });
    b.add('root', 'steel', L.dark, K.box(0.004, 0.014, 0.03, 0.001), [DR + 0.0008, DY, RC]);                 // the slider's track (right)
    b.add('root', 'paint', 'tobOrange', K.box(0.007, 0.01, 0.016, 0.002), [DR + 0.002, DY, RC - 0.004]);     // the orange slider
    b.add('root', 'steel', L.dark, K.box(0.032, 0.01, RL - 0.006, 0.003), [0, DB + 0.002, RC]);              // the trigger housing strip underneath
    if (!MAG) {
      b.add('root', 'polymer', 'carbHole', K.box(0.018, 0.0012, 0.04), [0, DB + 0.0005, -0.17], null, { noWear: true }); // the port, on the drum's underside
      b.add('root', 'steel', L.grey, K.box(0.024, 0.003, 0.05, 0.001), [0, DB + 0.001, -0.17]);
    }
    // the round pushed into the port while loading (shell pivot): a Heavy Round, brass case, copper tip, pointing forward
    if (!MAG) { // (look M loads the whole drum: no single round)
      b.pivot('shell', 'root', [0, DB - 0.012, -0.17]);
      b.add('shell', 'steel', 'brass', K.cyl(0.0055, 0.05, 8), [0, 0, 0]);
      b.add('shell', 'steel', 'copper', K.cyl(0.0048, 0.014, 8, 0.0018), [0, 0, -0.032]);
    }

    // ---- Trigger guard (body colour): a bar from the grip's front forward and up to the trigger block ----
    b.add('root', BK, BODY, K.box(0.012, 0.006, 0.05, 0.002), [0, -0.04, -0.035]);
    rod(b, 'root', BK, BODY, [0, -0.04, -0.06], [0, -0.024, -0.068], 0.005, 8);

    // ---- Spine tube over the grip, to the black knurled ring: on the barrel's axis and radius, so the gun reads as one long tube.
    // A neck (body colour) joins the grip's top to its underside ----
    b.add('root', BK, BODY, K.cyl(TR, 0.085 - RZ0, 16), [0, Y, (RZ0 + 0.085) / 2]);
    b.add('root', BK, BODY, K.box(0.034, Y - TR + 0.012, 0.042 - RZ0, 0.008), [0, (Y - TR + 0.012) / 2 - 0.004, (0.042 + RZ0) / 2]); // reaches forward to the drum's back face
    b.add('root', 'polymer', L.rubber, K.cyl(TR + 0.003, 0.022, 16), [0, Y, 0.096]);                     // the knurled ring
    for (i = 0; i < 12; i++) { var ka = i / 12 * 2 * PI; b.add('root', 'polymer', L.rubber, K.box(0.003, 0.003, 0.02), [Math.cos(ka) * (TR + 0.0035), Y + Math.sin(ka) * (TR + 0.0035), 0.096], [0, 0, ka]); }

    // ---- Pistol grip: round-backed, ribbed, a steel cap with a glass lens at its foot ----
    b.add('root', 'plastic', L.plastic, K.profile(GRIP, 0.034, 0.008));
    for (i = 0; i < 4; i++) both(function (s) { b.add('root', 'polymer', L.rubber, K.box(0.0016, 0.004, 0.03), [s * 0.0172, -0.03 - i * 0.018, 0.032 + i * 0.006], [-0.28, 0, 0], { noWear: true }); });
    var cap = [0, -0.108, 0.048], tilt = -0.28;
    b.add('root', 'steel', L.grey, K.cyl(0.02, 0.012, 14), cap, [PI / 2 + tilt, 0, 0]);
    b.add('root', 'glass', 0x7fb6d0, K.cyl(0.013, 0.004, 14), [0, -0.115, 0.05], [PI / 2 + tilt, 0, 0]);
    b.add('root', 'steel', L.dark, K.cyl(0.0145, 0.0015, 14), [0, -0.1135, 0.0497], [PI / 2 + tilt, 0, 0], { noWear: true });

    // ---- Barrel tube: a dark joint band at the receiver, bare tube, the studded pump sleeve, spring work, the front cap ----
    b.add('root', 'steel', L.dark, K.cyl(TR + 0.002, 0.014, 16), [0, Y, RZ1 - 0.007]);
    var tz0 = RZ1 - 0.014, tz1 = PZ - PL / 2 - 0.06;                                                    // bare tube to under the sleeve
    b.add('root', BK, BODY, K.cyl(TR - 0.003, tz0 - tz1, 16), [0, Y, (tz0 + tz1) / 2]);
    // the pump: a studded rubber sleeve (body colour), plain collars each end; the action bar along its right side into the receiver
    b.pivot('pump', 'root', [0, Y, PZ]);
    b.add('pump', 'plastic', L.plastic, K.cyl(TR + 0.004, PL, 16), [0, 0, 0]);
    both(function (s) { b.add('pump', 'plastic', L.plastic, K.cyl(TR + 0.006, 0.01, 16), [0, 0, s * (PL / 2 - 0.005)]); });
    for (j = 0; j < 5; j++) for (i = 0; i < 10; i++) {                                                // studs, staggered rows, round the sleeve (low boxes: budget)
      var sa = (i + (j % 2) * 0.5) / 10 * 2 * PI;
      b.add('pump', 'plastic', L.plastic, K.box(0.0055, 0.004, 0.0055), [Math.cos(sa) * (TR + 0.0055), Math.sin(sa) * (TR + 0.0055), -PL / 2 + 0.026 + j * 0.022], [0, 0, sa - PI / 2]);
    }
    b.add('pump', 'steel', L.grey, K.cyl(0.003, 0.17, 6), [TR * 0.72, TR * 0.72, PL / 2 + 0.06]);    // the action bar (runs back into the receiver)
    b.add('pump', BK, BODY, K.box(0.012, 0.012, 0.016, 0.002), [TR * 0.72, TR * 0.72, PL / 2 - 0.004]); // its clamp on the sleeve
    // spring work in front of the sleeve: a steel core, a coil of tilted rings, two body-colour straps across the gap
    var sz0 = PZ - PL / 2 - 0.004, sz1 = sz0 - 0.05;
    b.add('root', 'steel', L.grey, K.cyl(0.016, sz0 - sz1, 12), [0, Y, (sz0 + sz1) / 2]);
    for (i = 0; i < 5; i++) b.add('root', 'steel', 'steel', torus(0.021, 0.0028, 3, 12), [0, Y, sz1 + 0.006 + i * 0.0095], [0.18, 0, 0]);
    both(function (s) { b.add('root', BK, BODY, K.box(0.008, 0.01, sz0 - sz1 + 0.01), [s * 0.022, Y - 0.012, (sz0 + sz1) / 2]); });
    // the front cap: body colour, a grille on the top, a lug on the right, a dark face with the bore
    var cz0 = sz1, cl = 0.09, czc = cz0 - cl / 2, mz = cz0 - cl;
    b.add('root', BK, BODY, K.cyl(TR + 0.001, cl, 16), [0, Y, czc]);
    b.add('root', BK, BODY, K.cyl(TR + 0.003, 0.01, 16), [0, Y, cz0 - 0.005]);
    for (i = 0; i < 5; i++) b.add('root', 'polymer', 'carbHole', K.box(0.016, 0.0012, 0.003), [0, Y + TR + 0.0006, mz + 0.012 + i * 0.006], null, { noWear: true });
    b.add('root', BK, BODY, K.box(0.012, 0.014, 0.022, 0.003), [TR + 0.004, Y + 0.006, mz + 0.02]);    // the lug
    b.add('root', 'steel', L.dark, K.cyl(TR - 0.004, 0.003, 16), [0, Y, mz - 0.001]);
    b.add('root', 'polymer', 'carbHole', K.cyl(0.0075, 0.002, 10), [0, Y, mz - 0.003], null, { noWear: true });
    // the front sight on the cap: a small block and post up to the sight line
    b.add('root', 'steel', L.dark, K.box(0.012, TOP - 0.008 - (Y + TR - 0.002), 0.016, 0.002), [0, (TOP - 0.008 + Y + TR - 0.002) / 2, mz + 0.04]);
    b.add('root', 'steel', L.dark, K.box(0.003, 0.009, 0.003, 0.0005), [0, TOP - 0.0045, mz + 0.04]);
    b.pivot('muzzle', 'root', [0, Y, mz - 0.004]);

    // ---- Stock: a round tube to a black ribbed butt pad, a D-loop under it ----
    b.pivot('stock', 'root', [0, 0, 0]);
    var bz = 0.31;
    // the tube on the barrel's axis and radius (2026-11-29, Laurent: "the stock and the barrel's cylinders should be aligned so the weapon looks like one big tube")
    b.add('stock', 'plastic', L.plastic, K.cyl(TR, bz - 0.107, 16), [0, Y, (0.107 + bz) / 2]);
    var by = Y - 0.018;                                                                                   // the butt's centre: deeper below the tube
    b.add('stock', 'plastic', L.plastic, K.box(0.044, 0.09, 0.03, 0.01), [0, by, bz]);
    b.add('stock', 'polymer', L.rubber, K.box(0.046, 0.094, 0.014, 0.005), [0, by, bz + 0.021]);       // the pad
    for (i = 0; i < 5; i++) b.add('stock', 'polymer', L.rubber, K.box(0.048, 0.004, 0.016, 0.001), [0, by - 0.034 + i * 0.017, bz + 0.023]);
    rod(b, 'stock', 'plastic', L.plastic, [0, by - 0.04, bz - 0.01], [0, Y - 0.085, 0.2], 0.0065, 8);    // the D-loop: down and forward...
    rod(b, 'stock', 'plastic', L.plastic, [0, Y - 0.085, 0.2], [0, Y - TR - 0.01, 0.125], 0.0065, 8);    // ...and up to the tube
    rod(b, 'stock', 'steel', L.grey, [0, Y - TR - 0.01, 0.125], [0, Y - TR + 0.004, 0.115], 0.006, 8);  // its steel foot

    var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // the left hand round the pump sleeve (PirateKit.leftHand: a hand round a cylinder along z), a little behind its middle
  function grip() { return { right: P9Model.grip().right, left: PirateKit.leftHand(Y, TR + 0.005, PZ + 0.02) }; }
  return { options: OPTIONS, make: function (id) { return make('t00b-' + (LOOKS[id] ? id : 'A'), id); }, drum: { y: DY, r: DR }, grip: grip, sightLine: TOP, bore: Y };
})();
