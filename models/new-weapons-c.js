// The eight new weapons, look C (2026-11-21, Laurent's reference pictures and words; 3D Assets). Code models.
// Each one is added to its model in new-weapons.js as option 'C' (A and B stay in the weapon viewer); CONFIG.weaponModels.views
// puts C in the game. Same rules as new-weapons.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the
// pistol grip (the P-9's grip outline, so the right hand uses P9Model.grip().right).
//   Blaster C        "completely different model, get really creative with the shape while keeping it polished": the Halo, a
//                    graphite pistol whose emitter fires through an open ring held out front on two struts, a glass capacitor
//                    at the back, the full-size Plasma Charge in a well in front of the guard (the Arc's reload). Pivots: mag, trigger, muzzle.
//   Welder C         "works the same as the Cutting torch, but a completely different shape": a blue enamel welding gun with a
//                    swan-neck nozzle and ceramic cup, a finned body, a front grip, the cell leaning back in a socket on top
//                    (lifts out on a reload, the Torch's 'tank'). Pivots: tank, pilot, trigger, muzzle.
//   PulseCannon C    reference 1: a long off-white rifle, glowing blue panel lines, a ribbed coil in an open window, a
//                    skeleton stock, a dark toothed handguard, the cell under the receiver. Pivots: mag, trigger, muzzle.
//   PocketShotgun C  reference 2: off-white shroud with hexagon recesses over two stacked barrels with red muzzles, a dark
//                    drum at the breech, the shells showing in an open window; break-open as before. Pivots: barrel, round, trigger, muzzle.
//   Gremlin C        reference 3: a black PDW, long straight Mag-model magazine in front of the guard, red trigger, slotted
//                    shroud, a hook at the handguard's front, a closed skeleton stock. Pivots: slide, mag, trigger, muzzle.
//   Smg C            reference 4 without the silencer: sand and olive body, a front handle with a window, the Mag-model
//                    magazine loading into the pistol grip, red levers, a steel folding stock. Pivots: slide, mag, stock, trigger, muzzle.
//   SimplePistol C   reference 5, named Slate-1: a chunky dark slate housing over a lighter slide, a lower block with an
//                    orange-ringed port, an orange trigger, a ribbed grip with a white triangle. Pivots: slide, mag, trigger, muzzle.
//   Rifle C          reference 6 (a bolt action since 2026-11-21, R1117): a long rifle, black receiver and handguard with a top rail over a brown stock and forend
//                    (bakelite: nothing in the game is wood), orange levers, a gas tube under the barrel, a slotted brake.
//                    Pivots: slide, shell, stock, trigger, muzzle.
var NewWeaponsC = (function () {
  var K = WeaponKit, PI = Math.PI;
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }
  function torus(R, r, rs, ts) { var g = new THREE.TorusGeometry(R, r, rs || 6, ts || 18).toNonIndexed(); g.userData.round = true; return g; }
  var up = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), e = new THREE.Euler();
  function rotTo(d) { q.setFromUnitVectors(up, d.clone().normalize()); e.setFromQuaternion(q); return [e.x, e.y, e.z]; }
  // a rod (cylinder) from point a to point c; rc: radius at c (a cone) if given
  function rod(b, pivot, kind, colour, a, c, r, sides, rc, opts) {
    var A = new THREE.Vector3().fromArray(a), C = new THREE.Vector3().fromArray(c), d = C.clone().sub(A), mid = A.clone().add(C).multiplyScalar(0.5);
    b.add(pivot, kind, colour, K.cyl(r, d.length(), sides || 8, rc == null ? r : rc), mid.toArray(), rotTo(d.clone().negate()), opts);
  }
  // a hexagon disc lying flat on a side face (axis along x)
  function hex(r, t) { return K.cyl(r, t, 6); }
  var SIDE = [0, PI / 2, 0];
  // trigger, grip outline and a one-loop guard (the Arc's), in the colours given
  function lower(b, o) {
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', o.trig ? o.trig[0] : 'steel', o.trig ? o.trig[1] : 'steel', K.profile(TRIG, 0.006, 0.001));
    if (o.grip) b.add('root', o.grip[0], o.grip[1], K.profile(GRIP, o.gripW || 0.031, 0.003));
    b.add('root', o.guard[0], o.guard[1], K.box(0.011, 0.006, 0.058, 0.0018), [0, -0.034, -0.036]);
    b.add('root', o.guard[0], o.guard[1], K.box(0.011, 0.03, 0.007, 0.0018), [0, -0.021, -0.066], [0.15, 0, 0]);
  }
  // rear notch (two blocks) and front post, both tops at 'top'
  function sights(b, pivot, kind, colour, frontZ, rearZ, top, dot) {
    b.add(pivot, kind, colour, K.box(0.004, 0.008, 0.007, 0.001), [0, top - 0.004, frontZ]);
    [1, -1].forEach(function (s) { b.add(pivot, kind, colour, K.box(0.0065, 0.008, 0.008, 0.001), [s * 0.0068, top - 0.004, rearZ]); });
    if (dot) b.add(pivot, dot[0], dot[1], K.box(0.0018, 0.0018, 0.0018), [0, top - 0.0013, frontZ - 0.0036], null, { noWear: true });
  }
  function bore(b, pivot, p, r) { b.add(pivot, 'polymer', 'polymer', K.cyl(r, 0.003, 10), p, null, { noWear: true }); }
  // The left hand closed round a vertical front grip whose top centre is 'top' (gun space): AttachModels.leftGrip's hand, the elbow given
  function vGrip(top, elbow) {
    var base = P9Model.grip().left, ref = base.grip.top, dl = [top[0] - ref[0], top[1] - ref[1], top[2] - ref[2]], y = top[1];
    return { grip: { top: top, down: [0, -1, 0], hx: 0.0135, hf: 0.0135, r: 0.006 }, rows: [y - 0.012, y - 0.029, y - 0.046, y - 0.062], side: 'left', off: 0, knuckleBack: 0.02,
      palm: [0.97, 0, -0.05], thumb: base.thumb.map(function (p) { return [p[0] + dl[0], p[1] + dl[1], p[2] + dl[2]]; }), thumbUp: [-0.7, 1, 0], elbow: elbow };
  }
  // a vertical grip block, top centre at 'top', 0.072 m long (the Foregrip attachment's size), with finger grooves
  function gripBlock(b, pivot, top, kind, colour, groove) {
    b.add(pivot, kind, colour, K.box(0.026, 0.072, 0.026, 0.005), [top[0], top[1] - 0.036, top[2]]);
    if (groove) for (var i = 0; i < 3; i++) b.add(pivot, groove[0], groove[1], K.box(0.0275, 0.004, 0.0275, 0.001), [top[0], top[1] - 0.018 - i * 0.017, top[2]], null, { noWear: true });
  }
  function longGrip(y, a, z, elbow) { var L = PirateKit.leftHand(y, a, z); if (elbow) L.elbow = elbow; return { right: P9Model.grip().right, left: L }; }

  // ======================================================== Blaster C: the Halo
  function blaster() {
    var b = K.builder(), Y = 0.028, D = 'sciDark', WELL = [0, -0.009, -0.095], CR = 0.017, CH = 0.068, i, RZ = -0.186;
    lower(b, { grip: ['polymer', 'polymer'], guard: ['steel', D] });
    b.pivot('mag', 'root', WELL);
    b.pivot('muzzle', 'root', [0, Y, RZ - 0.004]);
    // Body: a graphite slab, its top rising to a crest over the hand and falling to the front
    b.add('root', 'steel', D, K.profile([[0.05, -0.002], [0.05, 0.03], [0.034, 0.05], [0.0, 0.056], [-0.07, 0.053], [-0.118, 0.042], [-0.128, 0.028], [-0.128, 0.004],
      [-0.115, -0.008], [-0.072, -0.012], [-0.012, -0.012]], 0.032, 0.004));
    // Off-white spine along the crest, copper cap at its back
    b.add('root', 'plastic', 'sciWhite', K.profile([[0.036, 0.05], [0.002, 0.062], [-0.09, 0.059], [-0.108, 0.05], [-0.07, 0.052], [0.0, 0.055]], 0.012, 0.0015));
    b.add('root', 'steel', 'copper', K.box(0.014, 0.008, 0.01, 0.002), [0, 0.054, 0.034], [0.35, 0, 0]);
    // Heat-sink fins down each side behind the ring, a glowing seam under them
    for (i = 0; i < 5; i++) [1, -1].forEach(function (s) { b.add('root', 'steel', 'steel', K.box(0.003, 0.024, 0.0035, 0.0006), [s * 0.0168, 0.03, -0.035 - i * 0.012]); });
    [1, -1].forEach(function (s) { b.add('root', 'plasma', 'plasma', K.box(0.0012, 0.0028, 0.11), [s * 0.0163, 0.012, -0.06], null, { noWear: true }); });
    // Emitter barrel out of the nose, two copper collars, a glowing core at its tip
    b.add('root', 'steel', D, K.cyl(0.0095, 0.05, 12, 0.0085), [0, Y, -0.15]);
    [-0.136, -0.158].forEach(function (z) { b.add('root', 'steel', 'copper', K.cyl(0.011, 0.005, 12), [0, Y, z]); });
    b.add('root', 'plasma', 'plasma', K.cyl(0.0062, 0.003, 10), [0, Y, -0.1755], null, { noWear: true });
    // The halo: an open steel ring out front on two struts, a glowing inner ring; the bolt fires through it
    b.add('root', 'steel', 'steel', torus(0.024, 0.0055, 6, 20), [0, Y, RZ]);
    b.add('root', 'plasma', 'plasma', torus(0.0185, 0.0018, 4, 20), [0, Y, RZ], null, { noWear: true });
    b.add('root', 'steel', D, K.profile([[-0.1, 0.038], [-0.1, 0.05], [-0.186, 0.056], [-0.186, 0.048]], 0.007, 0.001)); // top strut
    b.add('root', 'steel', D, K.profile([[-0.1, 0.004], [-0.1, 0.014], [-0.186, 0.008], [-0.186, 0.0]], 0.007, 0.001));  // bottom strut
    // Glass capacitor behind the crest, a glowing filament inside, steel caps
    b.add('root', 'glass', 'glass', K.cyl(0.011, 0.03, 12), [0, 0.032, 0.068]);
    b.add('root', 'plasma', 'plasma', K.cyl(0.0035, 0.026, 6), [0, 0.032, 0.068], null, { noWear: true });
    [0.052, 0.084].forEach(function (z) { b.add('root', 'steel', D, K.cyl(0.0125, 0.005, 12), [0, 0.032, z]); });
    // The Plasma Charge at full size in a well in front of the guard (the Arc's well): block, collar, latch, cell
    b.add('root', 'steel', D, K.box(0.03, 0.01, 0.046, 0.002), [0, WELL[1] + 0.003, WELL[2]]);
    b.add('root', 'steel', 'copper', K.cyl(CR + 0.0035, 0.012, 14), [0, WELL[1] - 0.007, WELL[2]], [PI / 2, 0, 0]);
    b.add('root', 'steel', 'steel', K.box(0.008, 0.007, 0.005, 0.001), [0, WELL[1] - 0.007, WELL[2] - CR - 0.005]);
    K.plasmaCell(b, 'mag', [0, 0.004 - CH / 2, 0], CR, CH);
    // Sights: a notch at the back of the spine, a post on top of the halo with a glowing dot (line 0.07)
    [1, -1].forEach(function (s) { b.add('root', 'steel', D, K.box(0.0065, 0.01, 0.008, 0.001), [s * 0.0068, 0.065, 0.012]); });
    b.add('root', 'steel', D, K.box(0.004, 0.012, 0.006, 0.001), [0, 0.064, RZ]);
    b.add('root', 'plasma', 'plasma', K.box(0.0018, 0.0018, 0.0018), [0, 0.0687, RZ - 0.0032], null, { noWear: true });
    return finish(b, 'blaster-C');
  }

  // ======================================================== Welder C: swan-neck welding gun
  // Cell lean: its top tips back by LEAN rad; the reload lifts it out along that axis (CONFIG.anim.viewmodel.reload.guns.welder)
  var WELD = { LEAN: 0.7, socket: [0, 0.064, 0.03] };
  function welder() {
    var b = K.builder(), B = 'welderBlue', i;
    lower(b, { grip: ['polymer', 'polymer'], guard: ['steel', 'black'] });
    var tip = [0, -0.006, -0.405];
    b.pivot('tank', 'root', WELD.socket);
    b.pivot('muzzle', 'root', tip);
    b.pivot('pilot', 'root', tip);
    // Body: a rounded blue enamel housing, black rubber bumpers on its corners
    b.add('root', 'paint', B, K.profile([[0.075, -0.004], [0.075, 0.048], [0.058, 0.064], [-0.11, 0.064], [-0.16, 0.046], [-0.16, 0.006], [-0.135, -0.012],
      [-0.012, -0.012], [0.044, -0.004]], 0.05, 0.006));
    [[0.07, 0.058], [0.07, 0.0]].forEach(function (p) { b.add('root', 'polymer', 'polymer', K.box(0.054, 0.014, 0.014, 0.004), [0, p[1], p[0]]); });
    b.add('root', 'polymer', 'polymer', K.box(0.054, 0.012, 0.03, 0.004), [0, 0.042, -0.152], [-0.4, 0, 0]);
    // Cooling fins across the top, front half
    for (i = 0; i < 6; i++) b.add('root', 'steel', 'steel', K.box(0.046, 0.011, 0.0035, 0.0008), [0, 0.069, -0.025 - i * 0.015]);
    // A white panel and a glowing gauge window on each side
    [1, -1].forEach(function (s) {
      b.add('root', 'plastic', 'sciWhite', K.box(0.0015, 0.03, 0.07, 0.0006), [s * 0.0252, 0.03, -0.075]);
      b.add('root', 'plasma', 'plasma', K.box(0.0012, 0.006, 0.04), [s * 0.026, 0.03, -0.075], null, { noWear: true });
    });
    // The neck: straight from the body's nose, copper windings, then bending down to the ceramic cup
    var n0 = [0, 0.026, -0.16], n1 = [0, 0.026, -0.31], n2 = [0, 0.004, -0.385];
    rod(b, 'root', 'steel', 'steel', n0, n1, 0.0085, 10);
    rod(b, 'root', 'steel', 'steel', n1, n2, 0.0085, 10);
    b.add('root', 'steel', 'steel', new THREE.SphereGeometry(0.0085, 10, 6).toNonIndexed(), n1);
    for (i = 0; i < 5; i++) b.add('root', 'winding', 'wire', K.cyl(0.011, 0.007, 10), [0, 0.026, -0.18 - i * 0.009]);
    b.add('root', 'steel', 'black', K.cyl(0.012, 0.012, 10), [0, 0.026, -0.168]);
    rod(b, 'root', 'porcelain', 'porcelain', n2, [0, -0.0035, -0.41], 0.012, 12, 0.0095); // the cup, narrowing to the tip
    // pilot glow (flickers: weapons.js P.pilot) at the cup's mouth
    b.add('pilot', 'plasma', 'plasma', K.cyl(0.0055, 0.003, 8), [0, 0.001, -0.001], null, { noWear: true });
    // Front grip under the nose, black rubber
    gripBlock(b, 'root', [0, -0.012, -0.118], 'polymer', 'polymer', ['steel', 'black']);
    // The socket on top at the back and the Plasma Charge leaning back in it (terminal down into the socket)
    b.add('root', 'steel', 'black', K.cyl(0.021, 0.014, 14), WELD.socket, [WELD.LEAN - PI / 2, 0, 0]);
    b.add('root', 'steel', 'steel', K.box(0.008, 0.008, 0.006, 0.001), [0, WELD.socket[1] + 0.004, WELD.socket[2] - 0.024]); // release latch
    var c = 0.034 + 0.002, ax = [0, Math.cos(WELD.LEAN), Math.sin(WELD.LEAN)];
    K.plasmaCell(b, 'tank', [ax[0] * c, ax[1] * c, ax[2] * c], 0.017, 0.068, [WELD.LEAN, 0, 0]);
    return finish(b, 'welder-C');
  }

  // ======================================================== Pulse Cannon C (reference 1)
  function pulseCannon() {
    var b = K.builder(), W = 'sciWhite', D = 'sciDark', BY = 0.046, i, w = 0.046;
    lower(b, { grip: ['plastic', W], guard: ['plastic', W], gripW: 0.033 });
    b.pivot('mag', 'root', [0, -0.012, -0.14]);
    b.pivot('muzzle', 'root', [0, BY, -0.466]);
    // Receiver block behind the window
    b.add('root', 'plastic', W, K.profile([[0.07, -0.004], [0.07, 0.068], [0.055, 0.078], [-0.1, 0.078], [-0.1, -0.012], [-0.012, -0.012], [0.044, -0.004]], w, 0.004));
    // Top and bottom bars across the window, the front block with a sloped nose
    b.add('root', 'plastic', W, K.box(w, 0.02, 0.212, 0.003), [0, 0.068, -0.205]);
    b.add('root', 'plastic', W, K.box(w, 0.022, 0.212, 0.003), [0, -0.001, -0.205]);
    b.add('root', 'plastic', W, K.profile([[-0.31, -0.012], [-0.31, 0.078], [-0.44, 0.078], [-0.462, 0.058], [-0.462, 0.004], [-0.45, -0.012]], w, 0.004));
    // Dark lining inside the window (top and bottom faces)
    b.add('root', 'paint', D, K.box(w - 0.006, 0.003, 0.21), [0, 0.0565, -0.205]);
    b.add('root', 'paint', D, K.box(w - 0.006, 0.003, 0.21), [0, 0.0115, -0.205]);
    // The coil: steel discs on a plasma core, a cone at the back, a rod forward into the front block
    var CY = 0.034;
    b.add('root', 'plasma', 'plasma', K.cyl(0.012, 0.13, 10), [0, CY, -0.205], null, { noWear: true });
    for (i = 0; i < 9; i++) b.add('root', 'steel', 'coilSilver', K.cyl(0.02, 0.0085, 14), [0, CY, -0.145 - i * 0.015]);
    b.add('root', 'steel', 'coilSilver', K.cyl(0.004, 0.034, 12, 0.017), [0, CY, -0.122]);
    b.add('root', 'steel', 'coilSilver', K.cyl(0.006, 0.05, 8), [0, CY, -0.29]);
    // Glowing panel lines on both sides
    [1, -1].forEach(function (s) {
      var x = s * (w / 2 + 0.0004);
      function line(z0, y0, z1, y1) { var dz = z1 - z0, dy = y1 - y0, L = Math.hypot(dz, dy); b.add('root', 'plasma', 'plasma', K.box(0.0012, 0.0026, L), [x, (y0 + y1) / 2, (z0 + z1) / 2], [Math.atan2(dy, -dz), 0, 0], { noWear: true }); }
      line(0.06, 0.05, -0.02, 0.05); line(-0.02, 0.05, -0.04, 0.062); line(-0.04, 0.062, -0.44, 0.062);
      line(-0.1, 0.006, -0.3, 0.006); line(-0.3, 0.006, -0.32, 0.03); line(-0.32, 0.03, -0.42, 0.03);
      line(0.11, 0.039, 0.24, 0.036);
      // vents on the receiver, a caution plate and chevrons
      for (var k = 0; k < 5; k++) b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.016, 0.004), [x, 0.03, -0.035 - k * 0.011], [0.5, 0, 0], { noWear: true });
      b.add('root', 'paint', 'flareOrange', K.box(0.0012, 0.012, 0.016), [x, 0.0, -0.082], null, { noWear: true });
      for (k = 0; k < 3; k++) b.add('root', 'paint', 'sciRed', K.box(0.0012, 0.006, 0.0025), [x, 0.045, -0.34 - k * 0.008], [0.6, 0, 0], { noWear: true });
      b.add('root', 'paint', 'black', K.box(0.0012, 0.015, 0.015), [x, 0.06, -0.422], null, { noWear: true });
    });
    // Dark toothed handguard under the front block, the muzzle face
    b.add('root', 'paint', D, K.box(0.05, 0.028, 0.16, 0.003), [0, -0.024, -0.385]);
    for (i = 0; i < 4; i++) b.add('root', 'paint', D, K.box(0.05, 0.01, 0.02, 0.002), [0, -0.042, -0.33 - i * 0.034]);
    b.add('root', 'paint', D, K.box(0.04, 0.056, 0.006, 0.002), [0, 0.03, -0.463]);
    b.add('root', 'steel', 'steel', K.cyl(0.012, 0.008, 12), [0, BY, -0.465]);
    bore(b, 'root', [0, BY, -0.4695], 0.0085);
    b.add('root', 'plasma', 'plasma', K.cyl(0.005, 0.002, 8), [0, BY, -0.469], null, { noWear: true });
    // Top rail, flip sights at its ends (line 0.096)
    b.add('root', 'steel', D, K.box(0.018, 0.006, 0.44, 0.001), [0, 0.081, -0.16]);
    for (i = 0; i < 15; i++) b.add('root', 'steel', D, K.box(0.02, 0.0025, 0.007), [0, 0.0845, 0.045 - i * 0.029]);
    sights(b, 'root', 'steel', D, -0.37, 0.045, 0.096, ['plasma', 'plasma']);
    b.add('root', 'steel', D, K.box(0.012, 0.008, 0.014, 0.001), [0, 0.088, -0.37]);
    b.add('root', 'steel', D, K.box(0.024, 0.008, 0.014, 0.001), [0, 0.088, 0.045]);
    // Skeleton stock: top bar, lower bar from the grip, a dark butt; a ring knob each side
    // (its top kept low, 0.05, so it stays out of the view when aiming: the eye is over it)
    b.add('root', 'plastic', W, K.profile([[0.07, 0.026], [0.07, 0.052], [0.25, 0.048], [0.25, 0.024]], 0.04, 0.004));
    b.add('root', 'plastic', W, K.profile([[0.05, -0.04], [0.068, -0.08], [0.24, -0.07], [0.235, -0.045]], 0.034, 0.004));
    b.add('root', 'plastic', W, K.profile([[0.22, 0.048], [0.26, 0.048], [0.26, -0.072], [0.235, -0.072], [0.22, -0.04]], 0.038, 0.003));
    b.add('root', 'polymer', D, K.box(0.044, 0.128, 0.016, 0.004), [0, -0.012, 0.266]);
    b.add('root', 'steel', 'coilSilver', K.cyl(0.011, 0.046, 12), [0, 0.04, 0.1], SIDE);
    b.add('root', 'plasma', 'plasma', K.cyl(0.005, 0.0475, 8), [0, 0.04, 0.1], SIDE, { noWear: true });
    // The Plasma Charge under the receiver in front of the guard: collar, cell (terminal up)
    b.add('root', 'steel', D, K.cyl(0.021, 0.01, 14), [0, -0.017, -0.14], [PI / 2, 0, 0]);
    K.plasmaCell(b, 'mag', [0, -0.042, 0], 0.017, 0.068);
    return finish(b, 'pulseCannon-C');
  }

  // ======================================================== Pocket shotgun C (reference 2)
  // 2026-11-21 (Laurent: "fix the floating design so that it looks more realistic", "colour scheme more grounded"):
  // one solid break action. The steel frame runs from the grip to a hinge knuckle just ahead of the trigger guard;
  // the barrels, chamber block, shroud and forend are one unit that tips muzzle-down on that hinge. The shells sit in
  // the chamber block (seen through a slot each side) against a steel standing breech. Colours: parkerized steel,
  // olive-grey polymer shroud and back strap, black grip, steel sights with a white dot, red-hulled brass-based shells.
  // Recoloured the same day from Laurent's reference picture (a yellow and black toy blaster): yellow shroud, black
  // frame, chamber block, barrels and forend, a light grey breech drum, brown bakelite grip (no wood), a red break lever.
  // (Before-copy: history/pocket-shotgun-c-before-grounded-2026-11-21.js.) Positions below are gun space; bp() moves them into the barrel pivot.
  var PS = { H: [0, 0.001, -0.074], R0: [0, 0, 0.02] };    // H: the hinge pin; R0: the breech face (the shells' rims)
  function pocketShotgun() {
    var b = K.builder(), H = PS.H, R0 = PS.R0, St = 'pocketSteel', Sh = 'pocketShroud', i;
    function bp(p) { return [p[0] - H[0], p[1] - H[1], p[2] - H[2]]; }
    function bpts(pts) { return pts.map(function (p) { return [p[0] - H[2], p[1] - H[1]]; }); }
    lower(b, { grip: ['plastic', 'pocketBrown'], guard: ['steel', 'steel'], trig: ['steel', 'steel'], gripW: 0.032 });
    b.pivot('barrel', 'root', H);
    b.pivot('muzzle', 'barrel', bp([0, 0.03, -0.24]));
    b.pivot('round', 'barrel', bp(R0));
    // ---- Frame (root): the action bar from the grip to the hinge knuckle, the standing breech, the tang over the hand
    b.add('root', 'steel', St, K.box(0.03, 0.016, 0.146, 0.002), [0, -0.003, -0.004]);                   // action bar, top at 0.005
    b.add('root', 'steel', St, K.cyl(0.0085, 0.03, 12), H, [0, PI / 2, 0]);                              // hinge knuckle
    b.add('root', 'steel', 'steel', K.cyl(0.0035, 0.034, 8), H, [0, PI / 2, 0]);                         // hinge pin
    b.add('root', 'paint', 'pocketGrey', K.cyl(0.023, 0.044, 14), [0, 0.031, 0.042]);                             // standing breech (the drum), face at z 0.02
    b.add('root', 'steel', St, K.box(0.034, 0.03, 0.05, 0.003), [0, 0.012, 0.045]);                      // breech foot, down into the action bar
    [0.019, 0.043].forEach(function (y) { b.add('root', 'steel', 'steel', K.cyl(0.0035, 0.002, 8), [0, y, 0.0195]); }); // firing pin bushings on the breech face
    // Tang over the hand with the rear notch on it (kept low, top 0.054, so the front sight shows between the blocks)
    b.add('root', 'steel', St, K.profile([[0.075, 0.03], [0.075, 0.044], [0.062, 0.054], [0.02, 0.054], [0.02, 0.03]], 0.028, 0.003));
    [1, -1].forEach(function (s) { b.add('root', 'steel', St, K.box(0.005, 0.022, 0.008, 0.001), [s * 0.007, 0.064, 0.03]); });
    // ---- Barrel unit (pivot 'barrel'): chamber block, two stacked barrels, shroud, forend
    // Chamber block from the breech face to the shroud: bottom, top, front wall, a bar between the chambers and a rear band
    // each side, which leaves a slot each side where the shells show
    b.add('barrel', 'steel', St, K.box(0.042, 0.006, 0.072, 0.0015), bp([0, 0.009, -0.016]));          // floor, on the action bar
    b.add('barrel', 'steel', St, K.box(0.042, 0.011, 0.072, 0.002), bp([0, 0.0595, -0.016]));          // roof, top 0.065
    b.add('barrel', 'steel', St, K.box(0.042, 0.056, 0.012, 0.002), bp([0, 0.037, -0.046]));           // front wall (the barrels' breech ends)
    b.add('barrel', 'steel', St, K.box(0.042, 0.056, 0.009, 0.0015), bp([0, 0.037, 0.0155]));          // rear band at the breech face
    [1, -1].forEach(function (s) { b.add('barrel', 'steel', St, K.box(0.004, 0.007, 0.06, 0.001), bp([s * 0.019, 0.031, -0.016])); }); // bar between the chambers
    // Barrel lug from the chamber block's floor down round the hinge pin
    b.add('barrel', 'steel', St, K.box(0.014, 0.014, 0.03, 0.002), bp([0, 0.004, -0.06]));
    // Two stacked barrels from the front wall to the muzzles, a steel crown at each muzzle
    [0.019, 0.043].forEach(function (y) {
      b.add('barrel', 'steel', St, K.cyl(0.0105, 0.19, 12), bp([0, y, -0.145]));
      b.add('barrel', 'steel', 'steel', K.cyl(0.0115, 0.006, 12), bp([0, y, -0.238]));
      bore(b, 'barrel', bp([0, y, -0.2425]), 0.0085);
    });
    // Shells in the chambers: brass head and rim at the breech face, red hull forward
    [0.019, 0.043].forEach(function (y) {
      b.add('round', 'steel', 'brass', K.cyl(0.0106, 0.002, 10), [0, y - R0[1], -0.001]);
      b.add('round', 'steel', 'brassCase', K.cyl(0.0097, 0.013, 10), [0, y - R0[1], -0.0085]);
      b.add('round', 'plastic', 'pocketRed', K.cyl(0.0094, 0.056, 10), [0, y - R0[1], -0.043]);
    });
    // Polymer shroud over both barrels from the chamber block to the sloped nose; hexagon recesses moulded in its sides
    b.add('barrel', 'plastic', Sh, K.profile(bpts([[-0.05, 0.026], [-0.05, 0.069], [-0.212, 0.069], [-0.236, 0.05], [-0.236, 0.026]]), 0.044, 0.004));
    [1, -1].forEach(function (s) {
      [[-0.118, 0.052, 0.0095], [-0.148, 0.046, 0.0125], [-0.178, 0.054, 0.008], [-0.2, 0.046, 0.0075]].forEach(function (h) {
        b.add('barrel', 'plastic', 'pocketHex', hex(h[2], 0.002), bp([s * 0.0215, h[1], h[0]]), SIDE, { noWear: true });
      });
    });
    // Forend under the barrels from the hinge to the nose (the hand presses here to close it), three grip ribs at its front
    b.add('barrel', 'plastic', 'polymer', K.box(0.04, 0.024, 0.178, 0.003), bp([0, 0.018, -0.146]));
    for (i = 0; i < 3; i++) b.add('barrel', 'polymer', 'polymer', K.box(0.043, 0.02, 0.009, 0.002), bp([0, 0.016, -0.175 - i * 0.017]));
    // Front sight: a steel blade on the shroud's nose with a white dot facing the eye (line 0.075)
    b.add('barrel', 'steel', St, K.box(0.012, 0.004, 0.02, 0.0012), bp([0, 0.07, -0.205]));
    b.add('barrel', 'steel', St, K.box(0.005, 0.006, 0.012, 0.001), bp([0, 0.072, -0.205]));
    b.add('barrel', 'paint', 'lysWhite', K.box(0.0022, 0.0022, 0.001), bp([0, 0.0735, -0.1988]), null, { noWear: true });
    // Grip: a brown back strap
    b.add('root', 'plastic', 'pocketBrown', K.profile([[0.046, 0.0], [0.074, -0.102], [0.08, -0.1], [0.052, 0.0]], 0.026, 0.002));
    return finish(b, 'pocketShotgun-C');
  }

  // ======================================================== Gremlin C (reference 3)
  function bullpup() {
    var b = K.builder(), BY = 0.045, Bk = 'black', i;
    lower(b, { grip: ['polymer', Bk], guard: ['plastic', Bk], trig: ['paint', 'sciRed'], gripW: 0.032 });
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', [0, -0.05, -0.09]);
    b.pivot('muzzle', 'root', [0, BY, -0.366]);
    NewWeapons.mag(b, 'mag', [0, 0.03, 0], 0.024, 0.15, 0.036, 0, null);
    // Upper receiver and lower, magwell in front of the guard
    b.add('root', 'steel', Bk, K.box(0.034, 0.042, 0.3, 0.003), [0, 0.054, -0.06]);
    b.add('root', 'plastic', Bk, K.profile([[0.09, 0.034], [0.09, -0.002], [0.044, -0.002], [-0.012, -0.012], [-0.07, -0.012], [-0.07, -0.004], [-0.115, -0.004], [-0.115, 0.034]], 0.036, 0.003));
    b.add('root', 'plastic', Bk, K.box(0.034, 0.03, 0.046, 0.003), [0, -0.014, -0.09]);
    // Handguard with a stepped bottom and a hook at its front
    b.add('root', 'plastic', Bk, K.profile([[-0.115, 0.034], [-0.115, -0.004], [-0.15, -0.004], [-0.16, 0.006], [-0.2, 0.006], [-0.212, -0.002], [-0.252, -0.002],
      [-0.262, -0.026], [-0.274, -0.026], [-0.27, 0.034]], 0.036, 0.003));
    // Slotted shroud forward of the receiver, barrel, a muzzle device with red dots
    b.add('root', 'steel', Bk, K.box(0.03, 0.03, 0.1, 0.003), [0, 0.05, -0.255]);
    [1, -1].forEach(function (s) { for (var k = 0; k < 5; k++) [0.056, 0.044].forEach(function (y) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.004, 0.012), [s * 0.0152, y, -0.22 - k * 0.017], null, { noWear: true }); }); });
    b.add('root', 'steel', 'steel', K.cyl(0.006, 0.04, 8), [0, BY, -0.32]);
    b.add('root', 'steel', Bk, K.cyl(0.0105, 0.03, 10), [0, BY, -0.351]);
    [1, -1].forEach(function (s) { [-0.345, -0.357].forEach(function (z) { b.add('root', 'paint', 'sciRed', K.cyl(0.0028, 0.002, 8), [s * 0.0105, BY, z], SIDE, { noWear: true }); }); });
    bore(b, 'root', [0, BY, -0.3665], 0.0045);
    // Top rail, its teeth, rear block and the front tick sight (line 0.092)
    b.add('root', 'steel', Bk, K.box(0.02, 0.006, 0.33, 0.001), [0, 0.078, -0.07]);
    for (i = 0; i < 13; i++) b.add('root', 'steel', Bk, K.box(0.022, 0.0025, 0.007), [0, 0.0815, 0.08 - i * 0.025]);
    sights(b, 'root', 'steel', Bk, -0.225, 0.072, 0.092);
    b.add('root', 'steel', Bk, K.box(0.01, 0.006, 0.012, 0.001), [0, 0.083, -0.225]);
    // Charging handle (right), ejection port, a few screws
    b.add('slide', 'steel', 'steel', K.box(0.008, 0.01, 0.018, 0.002), [0.021, 0.06, -0.12]);
    b.add('root', 'polymer', 'polymer', K.box(0.0015, 0.012, 0.036), [0.0172, 0.05, -0.01], null, { noWear: true });
    [[-0.04, 0.02], [0.03, 0.015], [-0.14, 0.02], [0.07, 0.046]].forEach(function (p) { [1, -1].forEach(function (s) { b.add('root', 'steel', 'steel', K.cyl(0.0025, 0.0015, 6), [s * 0.0185, p[1], p[0]], SIDE, { noWear: true }); }); });
    // Skeleton stock: a top arm with a window, a lower arm from the grip closing the thumbhole, an angled butt
    // (its top kept low, 0.05, so it stays out of the view when aiming: the eye is over it)
    b.add('root', 'plastic', Bk, K.profile([[0.09, 0.012], [0.09, 0.05], [0.3, 0.044], [0.3, 0.008]], 0.034, 0.003));
    [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.014, 0.09), [s * 0.0172, 0.028, 0.19], null, { noWear: true }); });
    b.add('root', 'plastic', Bk, K.profile([[0.06, -0.06], [0.072, -0.09], [0.29, -0.06], [0.29, -0.035]], 0.032, 0.003));
    b.add('root', 'plastic', Bk, K.profile([[0.28, 0.044], [0.315, 0.044], [0.34, 0.0], [0.33, -0.09], [0.28, -0.075]], 0.036, 0.004));
    b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.03, 0.02), [0.0182, -0.02, 0.31], null, { noWear: true });
    return finish(b, 'bullpup-C');
  }

  // ======================================================== Kestrel C (reference 4, no silencer; the magazine loads into the grip)
  // The Mag model in the grip along its slant (as the Clip in a pistol); bottom face at gun [0, -0.149, 0.063]
  function smg() {
    var b = K.builder(), BY = 0.04, T = 'smgTan', O = 'smgOlive', i;
    lower(b, { guard: ['plastic', T], trig: ['steel', 'steel'] });
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', [0, -0.05, 0.03]);
    b.pivot('muzzle', 'root', [0, BY, -0.222]);
    b.pivot('stock', 'root', [0, 0, 0]);
    NewWeapons.mag(b, 'mag', [0, 0.05, -0.012], 0.024, 0.15, 0.034, -0.29, null);
    // Grip (olive) with black rubber panels, holding the magazine
    b.add('root', 'plastic', O, K.profile(GRIP, 0.033, 0.003));
    // Rubber panels follow the grip's slant and stop short of its base (2026-11-21, Laurent: the old panels, slanted the other way
    // and running to the bottom, read as the magazine passing through the grip)
    [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.profile([[0.007, -0.018], [0.024, -0.076], [0.056, -0.076], [0.04, -0.018]], 0.002, 0), [s * 0.0166, 0, 0], null, { noWear: true }); });
    // Magwell lip at the base of the grip: the magazine goes in here
    b.add('root', 'plastic', O, K.profile([[0.015, -0.088], [0.019, -0.111], [0.077, -0.108], [0.071, -0.088]], 0.037, 0.003));
    // Receiver: sand, angled front, dark slots, red selector and knob
    b.add('root', 'plastic', T, K.profile([[0.12, -0.002], [0.12, 0.07], [0.1, 0.078], [-0.17, 0.078], [-0.19, 0.06], [-0.19, -0.002]], 0.04, 0.004));
    [1, -1].forEach(function (s) {
      var x = s * 0.0204;
      b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.012, 0.05), [x, 0.05, 0.04], null, { noWear: true });
      b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.012, 0.035), [x, 0.05, -0.03], null, { noWear: true });
      for (var k = 0; k < 3; k++) b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.012, 0.004), [x, 0.05, -0.08 - k * 0.009], [0.4, 0, 0], { noWear: true });
      [[-0.15, 0.02], [-0.11, 0.065], [0.09, 0.02], [-0.03, 0.012]].forEach(function (p) { b.add('root', 'steel', 'black', K.cyl(0.0028, 0.002, 6), [x, p[1], p[0]], SIDE, { noWear: true }); });
    });
    b.add('root', 'paint', 'sciRed', K.box(0.004, 0.006, 0.014, 0.001), [0.0215, 0.016, 0.012]);
    b.add('root', 'paint', 'sciRed', K.cyl(0.006, 0.006, 10), [0.022, 0.05, 0.1], SIDE);
    b.add('root', 'paint', 'sciRed', K.box(0.003, 0.004, 0.008), [-0.0215, 0.035, -0.06]);
    // Front handle with a window: two legs and a foot, black rubber on the front leg (the left hand's grip)
    b.add('root', 'plastic', T, K.profile([[-0.088, 0.0], [-0.1, -0.08], [-0.112, -0.08], [-0.108, 0.0]], 0.03, 0.003));
    b.add('root', 'plastic', T, K.box(0.03, 0.012, 0.09, 0.003), [0, -0.082, -0.13]);
    gripBlock(b, 'root', [0, -0.004, -0.158], 'polymer', 'polymer', null);
    b.add('root', 'plastic', T, K.box(0.03, 0.01, 0.034, 0.003), [0, -0.003, -0.158]);
    // Squared barrel end (where the silencer would go), top rail, sights (line 0.095)
    b.add('root', 'steel', 'steel', K.box(0.026, 0.026, 0.032, 0.003), [0, BY, -0.205]);
    bore(b, 'root', [0, BY, -0.2215], 0.0045);
    b.add('root', 'steel', 'black', K.box(0.018, 0.006, 0.26, 0.001), [0, 0.081, -0.04]);
    for (i = 0; i < 10; i++) b.add('root', 'steel', 'black', K.box(0.02, 0.0025, 0.007), [0, 0.0845, 0.075 - i * 0.026]);
    sights(b, 'root', 'steel', 'black', -0.16, 0.075, 0.095);
    // Charging handle on the right
    b.add('slide', 'steel', 'steel', K.box(0.01, 0.01, 0.016, 0.002), [0.024, 0.06, -0.04]);
    // Folding stock: a steel frame with a window and a hinge block, black rubber pad
    // (its top kept low, 0.04, so it stays out of the view when aiming: the eye is over it)
    b.add('stock', 'steel', 'steel', K.box(0.03, 0.03, 0.02, 0.003), [0, 0.025, 0.13]);
    b.add('stock', 'steel', 'steel', K.profile([[0.13, 0.026], [0.13, 0.04], [0.31, 0.03], [0.31, 0.016]], 0.026, 0.002));
    b.add('stock', 'steel', 'steel', K.profile([[0.13, 0.008], [0.14, -0.006], [0.31, -0.085], [0.31, -0.065]], 0.024, 0.002));
    b.add('stock', 'steel', 'steel', K.box(0.03, 0.13, 0.012, 0.002), [0, -0.027, 0.315]);
    b.add('stock', 'polymer', 'polymer', K.box(0.034, 0.14, 0.016, 0.004), [0, -0.027, 0.329]);
    return finish(b, 'smg-C');
  }

  // ======================================================== Slate-1 (reference 5)
  function slate() {
    var b = K.builder(), Y = 0.028, S = 'slateDark', L = 'slateLight', i;
    lower(b, { guard: ['steel', S], trig: ['paint', 'flareOrange'] });
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', [0, -0.05, 0.03]);
    b.pivot('muzzle', 'root', [0, Y, -0.178]);
    NewWeapons.mag(b, 'mag', [0, 0.05, -0.012], 0.024, 0.112, 0.034, -0.29, null); // bottom face at gun [0, -0.113, 0.052]
    // Grip: black rubber, vertical ribs, a white triangle each side
    b.add('root', 'polymer', 'polymer', K.profile(GRIP, 0.032, 0.003));
    [1, -1].forEach(function (s) {
      for (var k = 0; k < 5; k++) b.add('root', 'polymer', 'polymer', K.box(0.002, 0.06, 0.003), [s * 0.0165, -0.058, 0.038 + k * 0.0045], [-0.29, 0, 0]);
      b.add('root', 'paint', 'lysWhite', K.cyl(0.0065, 0.001, 3), [s * 0.0166, -0.045, 0.022], SIDE, { noWear: true });
    });
    // Frame: the lower block runs to the front, a port with an orange ring in its face, a short rail under it
    b.add('root', 'steel', S, K.profile([[0.042, -0.002], [0.042, 0.012], [-0.178, 0.012], [-0.178, -0.026], [-0.168, -0.034], [-0.08, -0.034], [-0.07, -0.012], [-0.012, -0.012]], 0.031, 0.003));
    b.add('root', 'polymer', 'polymer', K.box(0.024, 0.014, 0.003, 0.004), [0, -0.004, -0.1785], null, { noWear: true });
    b.add('root', 'paint', 'flareOrange', K.cyl(0.0072, 0.003, 12), [0, -0.019, -0.1785]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.005, 0.003, 10), [0, -0.019, -0.1795], null, { noWear: true });
    for (i = 0; i < 4; i++) b.add('root', 'steel', 'black', K.box(0.02, 0.004, 0.008, 0.001), [0, -0.036, -0.095 - i * 0.02]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', 'black', K.cyl(0.004, 0.002, 8), [s * 0.0158, -0.014, -0.12], SIDE, { noWear: true }); });
    // Slide: the chunky slate housing at the front (chamfered), the lighter slide behind, serrations, a teal front sight
    b.add('slide', 'steel', S, K.box(0.036, 0.044, 0.134, 0.006), [0, 0.034, -0.111]);
    b.add('slide', 'paint', L, K.box(0.03, 0.036, 0.088, 0.003), [0, 0.03, -0.0]);
    for (i = 0; i < 5; i++) b.add('slide', 'paint', L, K.box(0.0315, 0.024, 0.0022), [0, 0.03, 0.036 - i * 0.005]);
    [1, -1].forEach(function (s) {
      b.add('slide', 'polymer', 'polymer', K.box(0.0012, 0.008, 0.02, 0.0005), [s * 0.0185, 0.042, -0.07], null, { noWear: true });
      b.add('slide', 'paint', L, K.box(0.0012, 0.012, 0.026, 0.0005), [s * 0.0185, 0.026, -0.12], null, { noWear: true });
    });
    b.add('slide', 'polymer', 'polymer', K.box(0.002, 0.014, 0.03), [0.0152, 0.036, -0.014], null, { noWear: true }); // ejection port
    b.add('slide', 'steel', 'steel', K.cyl(0.0075, 0.004, 12), [0, Y, -0.177]);
    bore(b, 'slide', [0, Y, -0.1795], 0.0045);
    // Sights: a notch at the back of the light slide (line 0.06), a teal-dot post on the housing
    [1, -1].forEach(function (s) { b.add('slide', 'steel', S, K.box(0.0065, 0.012, 0.008, 0.001), [s * 0.0068, 0.054, 0.034]); });
    b.add('slide', 'steel', S, K.box(0.004, 0.005, 0.008, 0.001), [0, 0.0575, -0.162]);
    b.add('slide', 'ember', 'slateTeal', K.box(0.0022, 0.0022, 0.0022), [0, 0.058, -0.1665], null, { noWear: true });
    return finish(b, 'simplePistol-C');
  }

  // ======================================================== Rifle C (reference 6)
  // p (2026-11-29, Ironwood XR, models/ironwood-slate-d.js): a palette { body, guard (handguard), guardKind, forend, forendKind, stock, stockKind, accent };
  // left out, look C's colours
  function rifle(p) {
    p = p || {};
    var b = K.builder(), BY = 0.035, Bk = p.body || 'black', Br = p.forend || 'rifleBrown', Fk = p.forendKind || 'bakelite', St = p.stock || Br, Sk = p.stockKind || 'bakelite', Hg = p.guard || Bk, Gk = p.guardKind || 'steel', Or = p.accent || 'flareOrange', i;
    lower(b, { guard: ['steel', Bk] });
    b.pivot('slide', 'root', [0, BY, 0.005]); // the bolt, on the bore axis: turns up about it and slides back (CONFIG.weapons.rifle.bolt)
    b.pivot('shell', 'root', [0, 0.05, -0.04]);
    b.pivot('muzzle', 'root', [0, BY, -0.815]);
    b.pivot('stock', 'root', [0, 0, 0]);
    // Wrist (stays when a Stock attachment replaces the butt) and the stock: brown bakelite, black butt plate
    // a semi-pistol wrist (no separate pistol grip, as in the reference): the hand closes round its slanted front
    b.add('root', Sk, St, K.profile([[0.04, 0.0], [-0.01, 0.0], [-0.008, -0.014], [0.016, -0.072], [0.095, -0.07], [0.095, 0.03], [0.03, 0.03], [0.03, 0.0]], 0.032, 0.003));
    b.add('stock', Sk, St, K.profile([[0.09, 0.03], [0.17, 0.034], [0.24, 0.045], [0.41, 0.045], [0.41, -0.095], [0.385, -0.095], [0.37, -0.08], [0.09, -0.068]], 0.034, 0.004));
    b.add('stock', 'polymer', 'polymer', K.box(0.037, 0.142, 0.012, 0.003), [0, -0.025, 0.415]);
    b.add('stock', 'steel', 'steel', new THREE.TorusGeometry(0.008, 0.0016, 4, 8).toNonIndexed(), [0, -0.075, 0.33], [0, PI / 2, 0]); // sling loop
    // Receiver: black steel, the top loading port, a lower block in front of the guard
    b.add('root', 'steel', Bk, K.box(0.034, 0.046, 0.2, 0.003), [0, 0.035, -0.06]);
    b.add('root', 'polymer', 'polymer', K.box(0.014, 0.0015, 0.05), [0, 0.0585, -0.04], null, { noWear: true });
    b.add('root', 'steel', Bk, K.box(0.032, 0.03, 0.09, 0.003), [0, 0.0, -0.115]);
    b.add('root', 'paint', Or, K.box(0.004, 0.008, 0.012, 0.001), [0.0185, 0.03, -0.12]);           // safety
    b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.004, 0.05), [0.0175, 0.04, -0.1], null, { noWear: true });
    // Bolt (shows behind the receiver when pulled back), its handle out to the right with an orange knob
    b.add('slide', 'steel', 'steel', K.cyl(0.0105, 0.13, 10), [0, 0, -0.03]);
    b.add('slide', 'steel', 'steel', K.cyl(0.012, 0.012, 10), [0, 0, 0.035]);
    b.add('slide', 'steel', 'steel', K.box(0.03, 0.006, 0.006, 0.001), [0.03, 0.005, 0], [0, 0, -0.35]);
    b.add('slide', 'paint', Or, K.cyl(0.0065, 0.012, 8), [0.045, -0.001, 0]);
    // Forend (brown) under a black handguard with long vents, an orange lever
    b.add('root', Fk, Br, K.profile([[-0.16, 0.024], [-0.16, -0.026], [-0.2, -0.02], [-0.56, -0.01], [-0.58, 0.0], [-0.58, 0.024]], 0.034, 0.004));
    b.add('root', Gk, Hg, K.box(0.036, 0.032, 0.36, 0.003), [0, 0.038, -0.34]);
    [1, -1].forEach(function (s) {
      b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.006, 0.12), [s * 0.0172, 0.042, -0.36], null, { noWear: true });
      for (var k = 0; k < 3; k++) b.add('root', 'polymer', 'polymer', K.cyl(0.0022, 0.0012, 6), [s * 0.0172, 0.035, -0.2 - k * 0.012], SIDE, { noWear: true });
    });
    b.add('root', 'paint', Or, K.box(0.004, 0.01, 0.02, 0.001), [0.0185, 0.03, -0.215]);
    b.add('root', 'ember', 'rifleGlow', K.box(0.0012, 0.0015, 0.2), [-0.0175, 0.032, -0.36], null, { noWear: true }); // a thin glowing line, left side (reference)
    // Top rail from the receiver over the handguard (the loading port stays open behind it)
    b.add('root', 'steel', Bk, K.box(0.018, 0.006, 0.24, 0.001), [0, 0.057, -0.2]);
    for (i = 0; i < 10; i++) b.add('root', 'steel', Bk, K.box(0.02, 0.0025, 0.007), [0, 0.0605, -0.09 - i * 0.024]);
    // Barrel, the gas tube under it, the front band with the sight, a slotted brake
    b.add('root', 'steel', Bk, K.cyl(0.0085, 0.32, 10), [0, BY, -0.65]);
    b.add('root', 'steel', Bk, K.cyl(0.0055, 0.22, 8), [0, BY - 0.019, -0.61]);
    b.add('root', 'steel', Bk, K.box(0.024, 0.04, 0.016, 0.002), [0, BY - 0.008, -0.72]);
    b.add('root', 'steel', Bk, K.cyl(0.012, 0.045, 10), [0, BY, -0.79]);
    for (i = 0; i < 3; i++) [1, -1].forEach(function (s) { b.add('root', 'polymer', 'polymer', K.box(0.0012, 0.012, 0.005), [s * 0.0122, BY, -0.78 - i * 0.01], null, { noWear: true }); });
    bore(b, 'root', [0, BY, -0.8125], 0.0045);
    // Sights: a rear notch on a block on the receiver, a post between ears on the band (line 0.078)
    b.add('root', 'steel', Bk, K.box(0.022, 0.012, 0.016, 0.002), [0, 0.064, 0.02]);
    sights(b, 'root', 'steel', Bk, -0.72, 0.02, 0.078);
    [1, -1].forEach(function (s) { b.add('root', 'steel', Bk, K.box(0.003, 0.028, 0.01, 0.001), [s * 0.008, 0.06, -0.72]); });
    b.add('root', 'steel', Bk, K.box(0.004, 0.024, 0.01, 0.001), [0, 0.058, -0.72]);
    // Loose round for the reload (hidden until needed)
    b.add('shell', 'steel', 'brass', K.cyl(0.0048, 0.05, 8), [0, 0, 0.0]);
    b.add('shell', 'steel', 'copper', K.cyl(0.0042, 0.012, 8, 0.0015), [0, 0, -0.03]);
    var g = finish(b, 'rifle-C'); g.userData.parts.shell.visible = false; return g;
  }

  // ---- Adding option C to each model ----
  function addOption(M, opt, make, grip) {
    var mk = M.make, gr = M.grip;
    M.options.C = opt;
    M.make = function (id) { return id === 'C' ? make() : mk(id); };
    M.grip = function (id) { return id === 'C' ? grip() : gr(id); };
  }
  function pistolGrip() { return P9Model.grip(); }
  addOption(BlasterModel, { name: 'C. Halo', note: 'A new shape (Laurent: "get really creative"): a graphite pistol with an off-white crest, heat-sink fins and a glowing seam; the emitter fires through an open steel ring held out front on two struts; a glass capacitor glows behind the crest; the full-size Plasma Charge stands in a copper-collared well in front of the guard.' },
    blaster, pistolGrip);
  addOption(WelderModel, { name: 'C. Swan-neck welder', note: 'Not the Torch\'s shape: a blue enamel welding gun with black rubber bumpers, cooling fins, a long neck that bends down to a ceramic cup with a blue pilot glow, copper windings, a black front grip, and the Plasma Charge leaning back in a socket on top.' },
    welder, function () { return { right: P9Model.grip().right, left: vGrip([0, -0.012, -0.118], [-0.34, -0.36, 0.12]) }; });
  addOption(PulseCannonModel, { name: 'C. Coil cannon', note: 'From Laurent\'s reference 1: a long off-white rifle with glowing blue panel lines, a ribbed steel coil on a glowing core in an open window, a top rail, a dark toothed handguard, a skeleton stock with ring knobs, the Plasma Charge under the receiver.' },
    pulseCannon, function () { return longGrip(-0.022, 0.025, -0.37, [-0.4, -0.32, 0.05]); });
  addOption(PocketShotgunModel, { name: 'C. Twin-shot', note: 'From Laurent\'s reference 2, made solid and grounded (2026-11-21): a parkerized steel frame from the grip to a hinge knuckle ahead of the guard, a steel chamber block with a slot each side showing the red shells, two stacked steel barrels under an yellow polymer shroud with moulded hexagon recesses over black steel, a black forend with ribs, a light grey breech drum, a brown bakelite grip, a red break lever, black sights with a white dot. Breaks open on the front hinge.' },
    pocketShotgun, pistolGrip);
  addOption(BullpupModel, { name: 'C. Black PDW', note: 'From Laurent\'s reference 3: black, a long straight Mag-model magazine in front of the guard, a red trigger, a slotted shroud and a muzzle device with red dots, a hook at the handguard\'s front, a closed skeleton stock.' },
    bullpup, function () { return longGrip(0.016, 0.018, -0.18, [-0.38, -0.32, 0.16]); });
  addOption(SmgModel, { name: 'C. Sand PDW', note: 'From Laurent\'s reference 4 without the silencer: a sand receiver with dark slots, an olive grip with rubber panels that takes the Mag-model magazine, a front handle with a window, red levers, a steel folding stock with a rubber pad.' },
    smg, function () { return { right: P9Model.grip().right, left: vGrip([0, -0.006, -0.158], [-0.36, -0.34, 0.14]) }; });
  addOption(SimplePistolModel, { name: 'C. Slate-1', note: 'From Laurent\'s reference 5: a chunky dark slate housing over a lighter slide, a lower block with an orange-ringed port and a short rail, an orange trigger, a black ribbed grip with a white triangle, a teal front dot.' },
    slate, pistolGrip);
  addOption(RifleModel, { name: 'C. Field rifle', note: 'From Laurent\'s reference 6: a black receiver and vented handguard with a long top rail over a brown bakelite stock and forend (no wood), orange safety, lever and bolt knob, a gas tube under the barrel, a slotted brake.' },
    rifle, function () { return longGrip(0.01, 0.019, -0.33, [-0.42, -0.3, 0.05]); });

  return { WELD: WELD, PS: PS, vGrip: vGrip, rifle: rifle };
})();
