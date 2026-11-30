// The Strix (2026-11-29, Laurent's picture: a grey AK-style carbine with a skeleton folding stock, a long curved tan magazine, a slotted
// black handguard under a long top rail, a vertical foregrip and a short barrel with a flash hider). An Epic semi-automatic shotgun that
// loads Shells from a 12-shell magazine (CONFIG.weapons.strix). An original take on the picture's shapes, not a copy of a real gun.
// From the picture: a boxy grey receiver with a rounded dust cover, the charging handle and a long safety lever on the right; a black
// pistol grip; a trigger guard; the magazine in front of the guard, long and curving forward (here fat enough for 12 shells); a black
// handguard with rows of slots; a top rail from the receiver's front to the handguard's end (iron sights on it); a vertical foregrip under
// the handguard; a short barrel and a slotted flash hider; a grey skeleton stock folded out, with a rubber butt pad.
// Same rules as raptor.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip outline,
// so the right hand uses P9Model.grip().right). Bore y Y. Sight line y TOP (rear and front flip sights on the rail).
// Pivots: mag (the magazine), slide (the charging handle, right side), stock, trigger, muzzle.
//   A  "Picture": grey steel receiver and stock, black handguard and grip, tan magazine. In game if it ever goes in, until Laurent picks.
//   B  "Black": the same gun with a black receiver and stock, the tan magazine kept.
//   C  "Green" (Laurent's second picture, 2026-11-29: "using this colour scheme and working on the textures of the mag and the handguard"):
//      dark olive receiver, black skeleton stock, olive grip and foregrip, bright green moulded magazine with raised rims round a recessed
//      side and a column of grip notches; olive handguard with side ribs, a lower panel with slanted grooves and a chin, a dark front block
//      with a grid of square holes, the foregrip under it.
//   D  "Green, ribbed": C's colours with other textures: anti-slip ribs across the magazine's sides; the handguard with long vent slots.
//   E  "Checker" and F "Seafoam" (Laurent's third and fourth pictures, colour variations on C's shape).
//   F is the Strix's look (Laurent 2026-11-29, "F Seafoam"); A to E stay in the viewer.
// No built-in stock or foregrip since 2026-11-29 (Laurent): the Stock and Grip slots take the existing attachments.
var StrixModel = (function () {
  var K = WeaponKit, PI = Math.PI, Y = 0.056, TOP = 0.132, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]]; // the P-9's outline (raptor.js)
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var RZ0 = 0.035, RZ1 = -0.26;         // the receiver's back and front
  var HZ1 = -0.52;                      // the handguard's front
  var RAIL0 = -0.14, RAIL1 = -0.51, RAILY = 0.1, RAILT = 0.114; // the top rail: back, front, bottom, top
  var MZ = -0.627;                      // the flash hider's front
  var MGZ = -0.18;                      // the magazine pivot (its top, middle of the magwell)
  var FGZ = -0.4, FGY = 0.014;          // the Grip slot mount (A, B: the bottom rail); C to F: under the front block, L.fgz
  // the magazine's side outline (z, y) from its pivot: the back edge down, then the front edge up; it curves forward
  var MBACK = [[0.05, 0.004], [0.05, -0.08], [0.04, -0.16], [0.02, -0.23], [-0.008, -0.29]];
  var MFRONT = [[-0.05, 0.004], [-0.052, -0.07], [-0.065, -0.145], [-0.085, -0.21], [-0.108, -0.262]];
  var LOOKS = {
    A: { body: 'strixGrey', grip: 'strixDark', guard: 'strixBlack', mag: 'strixTan', dark: 'strixDark', rubber: 'strixRubber' },
    B: { body: 'strixBodyBlack', grip: 'strixDark', guard: 'strixBlack', mag: 'strixTan', dark: 'strixDark', rubber: 'strixRubber' },
    C: { style: 'C', body: 'strixOlive', bodyKind: 'paint', stock: 'strixStockBlack', grip: 'strixGreen', guard: 'strixGreen', guardKind: 'plastic', block: 'strixOlive',
      mag: 'strixMagGreen', magFace: 'strixMagFace', magKind: 'plastic', magDeep: 'strixMagDeep', dark: 'strixDark', rubber: 'strixRubber', fore: 'strixGreen', rail: 'strixOlive', fgz: -0.465 },
    D: { style: 'D', body: 'strixOlive', bodyKind: 'paint', stock: 'strixStockBlack', grip: 'strixGreen', guard: 'strixGreen', guardKind: 'plastic', block: 'strixOlive',
      mag: 'strixMagGreen', magFace: 'strixMagFace', magKind: 'plastic', magDeep: 'strixMagDeep', dark: 'strixDark', rubber: 'strixRubber', fore: 'strixGreen', rail: 'strixOlive', fgz: -0.465 },
    // E, F (2026-11-29, Laurent's third and fourth pictures, colour variations; C's shape and textures)
    E: { style: 'C', body: 'strixCheckBlack', bodyKind: 'steel', grip: 'strixBakelite', gripKind: 'bakelite', guard: 'strixCheckBlack', guardKind: 'paint', block: 'strixCheckBlack',
      blockKind: 'steel', checker: 'strixCheckWhite', mag: 'strixCheckRim', magFace: 'strixCheckBlack', magKind: 'steel', magDeep: 'strixShellRed', floor: 'strixShellRed',
      dark: 'strixDark', rubber: 'strixRubber', rail: 'strixCheckBlack', accent: 'strixBrass', tg: 'strixBrass', fgz: -0.465 },
    F: { style: 'C', body: 'strixSeafoam', bodyKind: 'paint', grip: 'strixRubberBlack', guard: 'strixSeafoam', guardKind: 'paint', block: 'strixGunmetal', blockKind: 'steel',
      mag: 'strixGunmetal', rimKind: 'steel', magFace: 'strixSeafoam', magKind: 'paint', magDeep: 'strixStencil', dark: 'strixDark', rubber: 'strixRubber', rail: 'strixGunmetal',
      accent: 'strixGunmetal', tg: 'strixCopper', fgz: -0.465 }
  };
  var OPTIONS = {
    A: { name: 'A. Picture', note: 'Laurent\'s picture as a shotgun: a grey receiver with a rounded dust cover, a black slotted handguard under a long top rail with flip sights, a short barrel with a slotted flash hider, a stock socket on the receiver\'s back, and a long curved tan magazine fat enough for 12 shells.' },
    B: { name: 'B. Black', note: 'The same gun with a black receiver; the tan magazine kept.' },
    C: { name: 'C. Green', note: 'Laurent\'s second picture\'s colours: dark olive receiver, olive grip, a bright green moulded magazine with raised rims round a recessed side and a column of grip notches at its back, an olive handguard with side ribs, a lower panel with slanted grooves and a chin, and a dark front block with a grid of square holes.' },
    E: { name: 'E. Checker', note: 'Colours from Laurent\'s third picture on C\'s shape: worn black steel, a black and white checkered band on the handguard, brass rivets, charging handle and trigger guard, a red-brown bakelite grip, a black steel magazine with red notches and a red floor lip like shell caps.' },
    F: { name: 'F. Seafoam', note: 'Colours from Laurent\'s fourth picture on C\'s shape: chipped seafoam paint on the receiver, handguard and magazine, dark gunmetal rail, front block and magazine rims, orange stencil marks in the grooves and notches, a copper trigger guard, a black rubber grip.' },
    D: { name: 'D. Green, ribbed', note: 'C\'s colours with other textures: anti-slip ribs across the magazine\'s sides, and an olive handguard with long vent slots and a ribbed top edge over the dark front block.' }
  };
  function both(fn) { fn(1); fn(-1); }
  function rod(b, pv, kind, col, a, c, r, sides) {
    var d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length();
    var g = K.cyl(r, len, sides || 6), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    var e = new THREE.Euler().setFromQuaternion(q);
    b.add(pv, kind, col, g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], [e.x, e.y, e.z]);
  }

  // a box along the segment p0 -> p1 in the side view (points [z, y]), w across x, t thick; off moves it along the segment's normal
  function seg(b, pv, kind, col, p0, p1, w, t, off, extra, opts) {
    var dz = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dz, dy), nz = -dy / len, ny = dz / len;
    b.add(pv, kind, col, K.box(w, t, len + (extra || 0), Math.min(0.0015, t / 3)),
      [0, (p0[1] + p1[1]) / 2 + ny * (off || 0), (p0[0] + p1[0]) / 2 + nz * (off || 0)], [Math.atan2(-dy, dz), 0, 0], opts);
  }
  function lerp2(a, c, t) { return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; }

  // ---- C, D: the moulded green magazine. A thinner core between raised rims along the back and front edges and round the floor, so
  // each side reads as a recessed panel (the picture's outline). C: a column of grip notches near the top of the back rim and a lighter
  // strip down the front; D: anti-slip ribs across the sides from the back rim to the front rim, a window line along the back. ----
  function magazine(b, L) {
    var MK = L.magKind, RK = L.rimKind || MK, i, n = MBACK.length;
    b.add('mag', MK, L.magFace, K.profile(MBACK.concat(MFRONT.slice().reverse()), 0.034, 0.003));        // the recessed core
    for (i = 0; i < n - 1; i++) {
      seg(b, 'mag', RK, L.mag, MBACK[i], MBACK[i + 1], 0.044, 0.012, -0.004, 0.008);                       // the back rim
      seg(b, 'mag', RK, L.mag, MFRONT[i], MFRONT[i + 1], 0.044, 0.012, 0.004, 0.008);                      // the front rim
    }
    seg(b, 'mag', RK, L.floor || L.mag, MBACK[n - 1], MFRONT[n - 1], 0.046, 0.014, 0.004, 0.012);            // the floor lip
    seg(b, 'mag', RK, L.mag, MBACK[0], MFRONT[0], 0.044, 0.01, 0.004, 0.004);                                 // the feed lips' collar
    if (L.style === 'C') {
      for (i = 0; i < 6; i++) {                                                                               // grip notches near the back rim
        var p = lerp2(MBACK[0], MBACK[1], 0.18 + i * 0.13), q = lerp2(MBACK[0], MBACK[1], 0.18 + i * 0.13 + 0.07);
        seg(b, 'mag', MK, L.magDeep, [p[0] - 0.014, p[1]], [q[0] - 0.014, q[1]], 0.0395, 0.009, 0, 0, { noWear: true });
      }
      for (i = 0; i < n - 1; i++) seg(b, 'mag', MK, L.magDeep, MFRONT[i], MFRONT[i + 1], 0.0375, 0.003, -0.011, 0.004, { noWear: true }); // a groove inside the front rim
    } else {
      for (i = 0; i < 9; i++) {                                                                               // ribs across, back rim to front rim
        var t = 0.1 + i * 0.1, k = Math.min(n - 2, Math.floor(t * (n - 1))), f = t * (n - 1) - k;
        var a = lerp2(MBACK[k], MBACK[k + 1], f), c = lerp2(MFRONT[k], MFRONT[k + 1], f);
        seg(b, 'mag', MK, L.magDeep, [a[0] - 0.008, a[1]], [c[0] + 0.008, c[1]], 0.0385, 0.005, 0, 0, { noWear: true });
      }
      for (i = 0; i < n - 1; i++) seg(b, 'mag', MK, L.magDeep, MBACK[i], MBACK[i + 1], 0.0375, 0.002, -0.011, 0.004, { noWear: true }); // the window line
    }
  }

  // ---- C, D: the green handguard over a dark front block. C: side ribs along the upper half, a raised lower panel with two slanted
  // grooves, a chin down at the back; D: long vent slots, a ribbed top edge. The front block (both): a grid of square holes each side. ----
  function handguard(b, L, HZ0) {
    var GK = L.guardKind, BZ0 = -0.43, BKK = L.blockKind || 'paint', i, r, GL = HZ0 - BZ0, GC = (HZ0 + BZ0) / 2, FL = BZ0 - HZ1, FC = (BZ0 + HZ1) / 2;
    b.add('root', GK, L.guard, K.box(0.05, 0.082, GL, 0.005), [0, 0.059, GC]);
    b.add('root', BKK, L.block, K.box(0.056, 0.088, FL, 0.006), [0, 0.057, FC]);                          // the dark front block
    both(function (s) {
      for (i = 0; i < 4; i++) for (r = 0; r < 3; r++) b.add('root', 'paint', 'carbHole', K.box(0.0008, 0.011, 0.012), [s * 0.0282, 0.08 - r * 0.02, BZ0 - 0.016 - i * 0.019], null, { noWear: true });
    });
    b.add('root', 'paint', 'carbHole', K.box(0.03, 0.03, 0.0008), [0, 0.04, HZ1 - 0.0005], null, { noWear: true }); // the front face's port
    b.add('root', 'steel', L.dark, K.box(0.026, 0.008, FL - 0.01, 0.0015), [0, 0.01, FC]);                     // a short rail under the block for the grip
    if (L.style === 'C') {
      both(function (s) {
        for (i = 0; i < 10; i++) b.add('root', GK, L.guard, K.box(0.0035, 0.02, 0.006, 0.001), [s * 0.0258, 0.084, HZ0 - 0.012 - i * 0.0165]); // side ribs
        b.add('root', GK, L.guard, K.box(0.004, 0.03, GL - 0.03, 0.0015), [s * 0.026, 0.038, GC - 0.004]);      // the raised lower panel
        if (L.checker) {                                                                                        // E: a checkered band on it
          for (i = 0; i < 10; i++) for (r = 0; r < 2; r++) if ((i + r) % 2 === 0) b.add('root', 'paint', L.checker, K.box(0.0008, 0.0135, 0.0135), [s * 0.0282, 0.0305 + r * 0.015, -0.284 - i * 0.0135], null, { noWear: true });
        } else [0.02, 0.07].forEach(function (dz) {                                                             // two slanted grooves on it
          b.add('root', GK, L.magDeep, K.box(0.0008, 0.026, 0.004), [s * 0.0282, 0.038, HZ0 - 0.035 - dz], [-0.5, 0, 0], { noWear: true });
        });
      });
      b.add('root', GK, L.guard, K.profile([[HZ0, 0.02], [HZ0, -0.004], [HZ0 - 0.05, -0.004], [HZ0 - 0.095, 0.02]], 0.044, 0.003)); // the chin
    } else {
      both(function (s) {
        for (r = 0; r < 2; r++) b.add('root', GK, 'carbHole', K.box(0.0008, 0.009, GL - 0.04), [s * 0.0252, 0.074 - r * 0.026, GC], null, { noWear: true }); // long vent slots
        b.add('root', GK, L.guard, K.box(0.004, 0.006, GL - 0.02, 0.001), [s * 0.0262, 0.05, GC]);              // a ridge between them
      });
      for (i = 0; i < 12; i++) b.add('root', GK, L.guard, K.box(0.052, 0.004, 0.005, 0.001), [0, 0.1, HZ0 - 0.01 - i * 0.0135]); // the ribbed top edge
      b.add('root', GK, L.guard, K.box(0.026, 0.008, GL - 0.02, 0.0015), [0, 0.016, GC]);                     // a bottom rail
    }
  }

  function make(name, look) {
    var L = LOOKS[look] || LOOKS.A, b = K.builder(), i, ST = L.style, BK = L.bodyKind || 'steel', SC = L.stock || L.body, FG = L.fgz || FGZ;
    b.pivot('trigger', 'root', [0, -0.006, -0.05]);
    b.add('trigger', 'steel', L.dark, K.profile(TRIG, 0.006, 0.001));

    // ---- Receiver: a grey box, a rounded dust cover on top, rivets, the ejection port, charging handle and safety lever on the right ----
    var RL = RZ0 - RZ1, RC = (RZ0 + RZ1) / 2;
    b.add('root', BK, L.body, K.box(0.044, 0.07, RL, 0.003), [0, 0.035, RC]);
    var DZ0 = RZ0 - 0.01, DZ1 = -0.2;                                                                       // the dust cover's back and front
    b.add('root', BK, L.body, K.box(0.042, 0.03, DZ0 - DZ1, 0.012), [0, 0.072, (DZ0 + DZ1) / 2]);
    for (i = 0; i < 4; i++) b.add('root', 'steel', L.body, K.box(0.043, 0.003, 0.004, 0.001), [0, 0.088, DZ0 - 0.015 - i * 0.008]); // grip ribs at its back
    b.add('root', 'steel', L.dark, K.box(0.0008, 0.016, 0.07), [0.0222, 0.058, -0.12], null, { noWear: true });    // the ejection port
    b.pivot('slide', 'root', [0.022, 0.062, -0.175]);                                                       // the charging handle
    var AC = L.accent || L.dark;
    b.add('slide', 'steel', L.dark, K.box(0.006, 0.008, 0.016, 0.002), [0.003, 0, 0]);
    b.add('slide', 'steel', AC, K.cyl(0.0055, 0.016, 8), [0.012, 0, 0], SIDE);
    b.add('root', 'steel', L.body, K.box(0.003, 0.012, 0.11, 0.001), [0.0235, 0.048, -0.085], [0.06, 0, 0]);   // the long safety lever
    b.add('root', 'steel', L.accent || L.body, K.box(0.004, 0.02, 0.012, 0.001), [0.0238, 0.04, -0.03]);     // its finger tab
    both(function (s) {
      [[0.012, -0.015], [0.012, -0.235], [0.03, -0.25], [0.012, 0.02], [0.05, 0.02]].forEach(function (p) {
        b.add('root', 'steel', AC, K.cyl(0.0028, 0.0015, 8), [s * 0.0225, p[0], p[1]], SIDE);                  // rivets
      });
    });
    // the magwell's lips and the mag catch behind it
    b.add('root', 'steel', L.dark, K.box(0.048, 0.008, 0.106, 0.002), [0, -0.002, MGZ]);
    b.add('root', 'steel', L.dark, K.box(0.02, 0.022, 0.008, 0.002), [0, -0.012, MGZ + 0.058]);

    // ---- Trigger guard: a flat loop from the grip's front to the magwell ----
    var TG = L.tg || L.dark;
    b.add('root', 'steel', TG, K.box(0.012, 0.004, 0.072, 0.0015), [0, -0.036, -0.075]);
    rod(b, 'root', 'steel', TG, [0, -0.036, -0.11], [0, -0.004, -0.122], 0.0035, 6);
    rod(b, 'root', 'steel', TG, [0, -0.036, -0.04], [0, -0.02, -0.012], 0.003, 6);

    // ---- Pistol grip (black polymer) with stipple pads ----
    var GPK = L.gripKind || 'polymer';
    b.add('root', GPK, L.grip, K.profile(GRIP, 0.032, 0.007));
    for (i = 0; i < 4; i++) both(function (s) { b.add('root', GPK, L.grip, K.box(0.0012, 0.004, 0.026), [s * 0.0163, -0.03 - i * 0.018, 0.032 + i * 0.006], [-0.28, 0, 0], { noWear: true }); });

    // ---- The magazine (tan polymer): long, curving forward, ribbed sides, a floor plate ----
    b.pivot('mag', 'root', [0, -0.002, MGZ]);
    if (ST) magazine(b, L); else {
    b.add('mag', 'polymer', L.mag, K.profile(MBACK.concat(MFRONT.slice().reverse()), 0.042, 0.004));
    for (i = 1; i < MBACK.length; i++) {
      var bk = MBACK[i], fr = MFRONT[i], ang = Math.atan2(fr[1] - bk[1], -(fr[0] - bk[0]));
      var ln = Math.hypot(fr[0] - bk[0], fr[1] - bk[1]) - 0.012;
      b.add('mag', 'polymer', L.mag, K.box(0.0445, 0.005, ln, 0.0015), [0, (bk[1] + fr[1]) / 2 + (i === MBACK.length - 1 ? 0.004 : 0), (bk[0] + fr[0]) / 2], [ang, 0, 0]);
    }
    var lb = MBACK[MBACK.length - 1], lf = MFRONT[MFRONT.length - 1], fa = Math.atan2(lf[1] - lb[1], -(lf[0] - lb[0]));
    var fn = [Math.sin(fa), -Math.cos(fa)];                                                                // down, out of the bottom edge
    b.add('mag', 'polymer', L.mag, K.box(0.046, 0.01, Math.hypot(lf[0] - lb[0], lf[1] - lb[1]) + 0.006, 0.003),
      [0, (lb[1] + lf[1]) / 2 + fn[1] * 0.004, (lb[0] + lf[0]) / 2 - fn[0] * 0.004], [fa, 0, 0]);           // the floor plate
    }

    // ---- Handguard (black): a box with rows of slots, a bottom rail ----
    var HZ0 = RZ1 + 0.002, HL = HZ0 - HZ1, HC = (HZ0 + HZ1) / 2;
    if (ST) handguard(b, L, HZ0); else {
    b.add('root', 'polymer', L.guard, K.box(0.05, 0.082, HL, 0.006), [0, 0.059, HC]);
    both(function (s) {
      for (i = 0; i < 6; i++) for (var r = 0; r < 2; r++) b.add('root', 'polymer', 'carbHole', K.box(0.0008, 0.012, 0.026), [s * 0.0252, 0.075 - r * 0.026, HZ0 - 0.028 - i * 0.04], null, { noWear: true });
      b.add('root', 'polymer', L.guard, K.box(0.006, 0.012, HL - 0.04, 0.0015), [s * 0.0275, 0.088, HC]);     // side rail strips, upper
    });
    b.add('root', 'polymer', L.guard, K.box(0.024, 0.008, HL - 0.03, 0.0015), [0, 0.016, HC]);              // the bottom rail
    for (i = 0; i < 18; i++) b.add('root', 'polymer', L.guard, K.box(0.026, 0.003, 0.005), [0, 0.0105, HZ0 - 0.02 - i * 0.0135]);
    }

    // ---- The top rail: from over the receiver's front to the handguard's end, a riser block over the dust cover, teeth ----
    var TL = RAIL0 - RAIL1, TC = (RAIL0 + RAIL1) / 2, RC = L.rail || L.guard, RK = L.rail ? 'paint' : 'polymer';
    b.add('root', RK, RC, K.box(0.026, RAILT - RAILY - 0.004, TL, 0.0015), [0, (RAILY + RAILT - 0.004) / 2, TC]);
    for (i = 0; i < 36; i++) b.add('root', RK, RC, K.box(0.026, 0.004, 0.005), [0, RAILT - 0.002, RAIL0 - 0.006 - i * 0.0102]);
    b.add('root', 'steel', L.dark, K.box(0.03, RAILY - 0.08, 0.05, 0.002), [0, (RAILY + 0.08) / 2, RAIL0 - 0.03]); // the riser onto the receiver
    // flip sights: the rear on the rail's back, the front post at its end
    var SZ0 = RAIL0 - 0.012, SZ1 = RAIL1 + 0.012;
    b.add('root', 'steel', L.dark, K.box(0.024, 0.008, 0.022, 0.002), [0, RAILT + 0.004, SZ0]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.006, TOP - RAILT - 0.004, 0.008, 0.001), [s * 0.0065, (TOP + RAILT + 0.004) / 2 - 0.002, SZ0]); });
    b.add('root', 'steel', L.dark, K.box(0.022, 0.008, 0.02, 0.002), [0, RAILT + 0.004, SZ1]);
    b.add('root', 'steel', L.dark, K.box(0.004, TOP - RAILT - 0.004, 0.004, 0.0006), [0, (TOP + RAILT + 0.004) / 2 - 0.002, SZ1]);
    both(function (s) { b.add('root', 'steel', L.dark, K.box(0.003, TOP - RAILT - 0.002, 0.008, 0.0006), [s * 0.009, (TOP + RAILT + 0.006) / 2 - 0.002, SZ1]); }); // its ears

    // ---- Barrel and flash hider ----
    var BZ0 = HZ1 + 0.01, FZ0 = MZ + 0.042;
    b.add('root', 'steel', L.dark, K.cyl(0.0135, BZ0 - FZ0, 14), [0, Y, (BZ0 + FZ0) / 2]);
    b.add('root', 'steel', L.dark, K.cyl(0.018, 0.042, 14), [0, Y, MZ + 0.021]);
    for (i = 0; i < 4; i++) {
      var a = i * PI / 2 + PI / 4;
      b.add('root', 'steel', 'carbHole', K.box(0.004, 0.0008, 0.024), [Math.cos(a) * 0.018, Y + Math.sin(a) * 0.018, MZ + 0.016], [0, 0, a + PI / 2], { noWear: true });
    }
    b.add('root', 'polymer', 'carbHole', K.cyl(0.0105, 0.002, 12), [0, Y, MZ - 0.0005], null, { noWear: true }); // the bore
    b.pivot('muzzle', 'root', [0, Y, MZ - 0.004]);

    // ---- No built-in stock or foregrip (Laurent 2026-11-29: "remove the base stock and the base grip, but player can equip one of the
    // currently existing attachments"): an end plate on the receiver's back with the stock socket (the Stock slot's mount), a sling loop.
    // The Grip slot's mount is the bottom rail (A, B) or the rail under the front block (C to F). ----
    b.add('root', BK, L.body, K.box(0.046, 0.074, 0.01, 0.003), [0, 0.035, RZ0 + 0.004]);                    // the end plate
    b.add('root', 'steel', L.dark, K.box(0.026, 0.03, 0.012, 0.003), [0, 0.04, RZ0 + 0.014]);                // the stock socket
    b.add('root', 'polymer', 'carbHole', K.box(0.014, 0.014, 0.0008), [0, 0.04, RZ0 + 0.0205], null, { noWear: true });
    both(function (s) { b.add('root', 'steel', L.dark, K.cyl(0.0035, 0.002, 8), [s * 0.0135, 0.04, RZ0 + 0.0205], null, { noWear: true }); });
    rod(b, 'root', 'steel', L.dark, [0, 0.004, RZ0 + 0.006], [0, -0.006, RZ0 + 0.02], 0.0025, 6);             // the sling loop
    rod(b, 'root', 'steel', L.dark, [0, -0.006, RZ0 + 0.02], [0, 0.01, RZ0 + 0.026], 0.0025, 6);

    var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle;
    return g;
  }

  // the left hand round the handguard (PirateKit.leftHand, as the Raptor's); a Grip attachment moves it onto the grip (the viewers, the game)
  function grip() { var Lh = PirateKit.leftHand(0.052, 0.033, -0.39); Lh.elbow = [-0.4, -0.3, 0.02]; return { right: P9Model.grip().right, left: Lh }; }
  return { options: OPTIONS, make: function (id) { return make('strix-' + (LOOKS[id] ? id : 'A'), id); }, grip: grip, sightLine: TOP, bore: Y };
})();
