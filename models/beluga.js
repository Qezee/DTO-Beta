// The Beluga (2026-11-28, Laurent's three reference pictures; "an epic High Caliber weapon with this look"). Code model at the Coil Rifle
// look G standard (memory: weapon-model-quality-benchmark). An Epic Heavy Rounds gun built on the Military Carbine (like: 'carbine').
// From the pictures: a classic AK (stamped receiver, arched dust cover, long safety lever, curved ribbed magazine, slant brake, fixed
// stock) with a big boxy housing bolted over the barrel from the front trunnion to past the muzzle: a long flat-topped beam, a deeper
// front block with a vent grille, a dial, a red button, a laser lens in its front face and a hanger down to the gas block; a chunky
// lower handguard that drops into a raked front grip; tape round the magazine; a black cable looped round the handguard and tied.
// The furniture is bakelite, never wood (memory: no-wood). The red-dot sight in the pictures is the Sight slot (any sight mounts on
// the housing's top rail); the housing carries low iron sights for aiming without one.
//   A  "Red bakelite": picture 3. Worn blued steel with bright edges, red bakelite furniture, bone-white tape.
//   B  "Brown bakelite": pictures 1 and 2. Blackened steel, dark brown bakelite furniture, olive tape, a black grip.
//   C  "Orca" (2026-11-28, Laurent: B with no wood, black and white): blackened steel, white polymer furniture, black grip and tape.
//   D  "All white" (2026-11-28, Laurent): white painted steel, white polymer furniture and grip, bone tape, dark stencils.
//   E  "Orca, black and red" (2026-11-28, Laurent): blackened steel, red polymer furniture, black grip and tape.
// Same rules as carbine-mn.js: real size (1 unit = 1 m), forward = -z, up = +y, origin at the top of the pistol grip (the P-9's grip
// outline, so the right hand uses P9Model.grip().right). Bore y 0.045 and the Carbine P's magazine curve and pivot, so the Carbine's
// reload and Mag attachments fit. Sight line y 0.152 (the iron sights on the housing).
// Pivots: slide (charging handle), mag ([0, -0.05, -0.105] as the Carbine), stock (a Stock attachment hides it), trigger, muzzle.
// The laser lens (an Object3D, userData.laserLens) is where the built-in laser leaves the gun (CONFIG.weapons.beluga.laserBuiltIn).
var BelugaModel = (function () {
  var K = WeaponKit, PI = Math.PI, Y = 0.045, TOP = 0.152, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var HOLE = 'carbHole';
  // the housing: a side silhouette [z, y], 0.056 wide
  var SH = { w: 0.056, rear: -0.148, front: -0.668, top: 0.142, under: 0.098, chin: 0.058, chinBack: -0.5 };
  var GRIP_TOP = [0, -0.004, -0.318]; // the front grip's top centre (the left hand closes round it)
  var OPTIONS = {
    A: { name: 'A. Red bakelite', note: 'Laurent\'s picture 3: a classic AK in worn blued steel with bright edges, under a big boxy housing from the trunnion to past the muzzle (flat top rail, deep front block with a vent grille, dial, red button, laser lens, hanger to the gas block); red bakelite handguards, raked front grip and stock; bone-white tape round the ribbed magazine; a black cable looped round the handguard and tied; slant brake. Bakelite, never wood.' },
    B: { name: 'B. Brown bakelite', note: 'Laurent\'s pictures 1 and 2: the same gun in blackened steel with dark brown bakelite furniture, a black polymer grip, olive tape on the magazine and the cable tie.' },
    C: { name: 'C. Orca', note: 'Laurent 2026-11-28: look B with no wood look, in black and white. Blackened steel, white polymer handguards, front grip and stock, a black grip, black tape on the magazine, the cable tie and the stock; white stencils.' },
    D: { name: 'D. All white', note: 'Laurent 2026-11-28: an all white Beluga. White painted steel (receiver, housing, barrel, magazine), white polymer handguards, front grip, stock and grip, bone tape; dark stencils, the red button and lens kept.' },
    E: { name: 'E. Orca, black and red', note: 'Laurent 2026-11-28: the Orca in black and red. Blackened steel, red polymer handguards, front grip and stock, a black grip, black tape; white stencils.' }
  };

  function round(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
  function torus(R, r, rs, ts) { return round(new THREE.TorusGeometry(R, r, rs || 4, ts || 12)); }
  function both(fn) { fn(1); fn(-1); }
  function slot(b, pv, x, y, z, h, d) { both(function (s) { b.add(pv, 'polymer', HOLE, K.box(0.0008, h, d), [s * (x + 0.0003), y, z], null, { noWear: true }); }); }
  function slotL(b, pv, x, y, z, h, d) { b.add(pv, 'polymer', HOLE, K.box(0.0008, h, d), [-(x + 0.0003), y, z], null, { noWear: true }); } // the left side only
  function screw(b, pv, x, y, z, r, col) { both(function (s) { b.add(pv, 'steel', col || 'steel', K.cyl(r || 0.0021, 0.0014, 6), [s * (x + 0.0006), y, z], SIDE); }); }
  function bent(b, pv, kind, col, pts, r, segs, sides) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    b.add(pv, kind, col, round(new THREE.TubeGeometry(curve, segs || 7, r, sides || 5, false)));
  }
  // Curved box magazine (carbine-mn.js's curvedMag: look L's curve, so the Mag mounts match)
  function curvedMag(b, kind, col, a0, step, rib) {
    var ang = a0, my = 0.06, mz = 0;
    for (var i = 0; i < 4; i++) {
      var ln = i ? 0.045 : 0.05, cy = my - Math.cos(ang) * ln / 2, cz = mz - Math.sin(ang) * ln / 2;
      b.add('mag', kind, col, K.box(0.024, ln + 0.002, 0.044, 0.0025), [0, cy, cz], [ang, 0, 0]);
      if (rib) rib(i, [cy, cz], ang);
      my -= Math.cos(ang) * ln; mz -= Math.sin(ang) * ln; ang += step;
    }
    return { y: my, z: mz, ang: ang - step };
  }
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }

  // c: { steel, furn, grip, mag, tape, edge } each [kind, colour]
  function make(name, c) {
    var b = K.builder(), Bk = c.steel[1], i;
    function add(pv, k, geo, p, r, o) { b.add(pv, k[0], k[1], geo, p || null, r || null, o); }
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', [0, -0.05, -0.105]);
    b.pivot('muzzle', 'root', [0, Y, SH.front - 0.044]); // the brake's front end
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.add('trigger', 'steel', 'steel', K.profile(TRIG, 0.006, 0.001));

    // ---- Stamped receiver: box, trunnions, rivets, magwell dimple, trigger pins, the side dovetail ----
    add('root', c.steel, K.box(0.044, 0.052, 0.25, 0.004), [0, 0.029, -0.075]);
    add('root', c.steel, K.box(0.0456, 0.044, 0.03, 0.003), [0, 0.031, -0.186]);
    add('root', c.steel, K.box(0.0456, 0.036, 0.026, 0.003), [0, 0.026, 0.036]);
    [[0.042, -0.176], [0.02, -0.176], [0.031, -0.196], [0.036, 0.03], [0.016, 0.03], [0.026, 0.044], [0.012, -0.12], [0.012, -0.085]].forEach(function (p) { screw(b, 'root', 0.0228, p[0], p[1], 0.0021, Bk); });
    slot(b, 'root', 0.022, 0.043, -0.103, 0.01, 0.036);
    [-0.032, -0.008].forEach(function (z) { screw(b, 'root', 0.022, 0.018, z, 0.0024, 'steel'); });
    slot(b, 'root', 0.022, 0.006, -0.075, 0.0008, 0.24);
    add('root', c.steel, K.box(0.004, 0.013, 0.1, 0.001), [-0.0239, 0.036, -0.07]);
    b.add('root', 'polymer', HOLE, K.box(0.0008, 0.005, 0.094), [-0.0262, 0.036, -0.07], null, { noWear: true });
    // ---- Dust cover (arched), recoil spring button, cross ribs ----
    add('root', c.steel, K.cyl(0.0216, 0.205, 14), [0, 0.056, -0.0675]);
    add('root', c.steel, K.cyl(0.019, 0.016, 14, 0.0216), [0, 0.056, 0.043]);
    b.add('root', 'steel', 'steel', K.cyl(0.0055, 0.008, 8), [0, 0.06, 0.054]);
    for (i = 0; i < 3; i++) add('root', c.steel, K.box(0.034, 0.003, 0.005, 0.001), [0, 0.0765, 0.026 - i * 0.011]);
    // ---- Safety lever (right), charging handle, ejection port ----
    add('root', c.steel, K.box(0.003, 0.011, 0.088, 0.001), [0.0236, 0.044, -0.04], [0.1, 0, 0]);
    add('root', c.steel, K.box(0.007, 0.004, 0.012, 0.001), [0.026, 0.036, 0.004]);
    b.add('slide', 'steel', 'steel', K.box(0.006, 0.007, 0.042, 0.001), [0.024, 0.047, -0.11]);
    b.add('slide', 'steel', 'steel', K.cyl(0.0075, 0.016, 8), [0.032, 0.047, -0.132], SIDE);
    b.add('root', 'polymer', HOLE, K.box(0.0015, 0.013, 0.054), [0.0225, 0.044, -0.065], null, { noWear: true });

    // ---- The housing: a long flat-topped beam and a deeper front block, chamfered ends ----
    var S = SH, hw = S.w / 2;
    add('root', c.steel, K.profile([[S.rear, S.under + 0.006], [S.rear, 0.13], [S.rear - 0.014, S.top], [S.front + 0.014, S.top], [S.front, S.top - 0.014],
      [S.front, S.chin + 0.012], [S.front + 0.012, S.chin], [S.chinBack + 0.012, S.chin], [S.chinBack - 0.006, S.chin + 0.018], [S.chinBack - 0.012, S.under - 0.004],
      [S.chinBack - 0.03, S.under], [S.rear - 0.012, S.under]], S.w, 0.003));
    // the mount: a block on the front trunnion under the housing's rear, two cross bolts
    add('root', c.steel, K.box(0.04, 0.022, 0.05, 0.003), [0, 0.089, -0.178]);
    both(function (s) { [-0.165, -0.19].forEach(function (z) { b.add('root', 'steel', 'steel', K.cyl(0.0034, 0.004, 6), [s * (hw + 0.001), 0.108, z], SIDE); }); });
    // panel seams down both sides, the step line along the front block, a seam across the top
    slot(b, 'root', hw, 0.12, (S.rear + S.chinBack) / 2 - 0.02, 0.0012, -S.chinBack + S.rear - 0.07);
    slot(b, 'root', hw, 0.104, (S.chinBack + S.front) / 2, 0.0012, S.chinBack - S.front - 0.02);
    [-0.31, -0.49].forEach(function (z) { slot(b, 'root', hw, 0.12, z, 0.036, 0.0012); });
    b.add('root', 'polymer', HOLE, K.box(S.w - 0.006, 0.0008, 0.0012), [0, S.top + 0.0003, -0.49], null, { noWear: true });
    // a raised plate on each side of the front block (the "laser" panel), screws in its corners
    both(function (s) { add('root', c.steel, K.box(0.003, 0.03, 0.12, 0.0008), [s * (hw + 0.0012), 0.084, -0.592]); });
    [[0.096, -0.538], [0.072, -0.538], [0.096, -0.646], [0.072, -0.646]].forEach(function (p) { screw(b, 'root', hw + 0.0024, p[0], p[1], 0.0018, 'steel'); });
    // the vent grille behind the plate (five slots each side)
    for (i = 0; i < 5; i++) slot(b, 'root', hw, 0.083, -0.506 - i * 0.006, 0.022, 0.0026);
    // left side (the player's side): the dial and its pointer, the red button, the "BELUGA" and "LASER" stencils
    var dz = -0.452, dy = 0.121;
    b.add('root', 'steel', Bk, K.cyl(0.0085, 0.004, 12), [-(hw + 0.002), dy, dz], SIDE);
    b.add('root', 'steel', 'steel', K.cyl(0.0065, 0.003, 12), [-(hw + 0.0045), dy, dz], SIDE);
    b.add('root', 'plastic', c.edge[1], K.box(0.001, 0.0016, 0.007), [-(hw + 0.0062), dy + 0.002, dz], [0.6, 0, 0], { noWear: true });
    b.add('root', 'steel', Bk, K.cyl(0.0074, 0.003, 10), [-(hw + 0.0015), 0.106, -0.418], SIDE);
    b.add('root', 'plastic', 'belugaButton', K.cyl(0.0056, 0.004, 10), [-(hw + 0.0042), 0.106, -0.418], SIDE);
    b.add('root', 'decal:belugaName', c.edge[1], K.decal(0.084, 0.0168), [-(hw + 0.0029), 0.084, -0.592], [0, -PI / 2, 0]);
    b.add('root', 'decal:belugaLaser', c.edge[1], K.decal(0.034, 0.0075), [-(hw + 0.0009), 0.131, -0.43], [0, -PI / 2, 0]);
    // right side: a smaller dial
    b.add('root', 'steel', Bk, K.cyl(0.0068, 0.004, 10), [hw + 0.002, 0.121, -0.452], SIDE);
    // the front face: the laser lens (glowing red) in a collar, a second sensor port, a slot
    var lensZ = S.front - 0.0012, lensY = 0.123;
    b.add('root', 'steel', 'steel', K.cyl(0.0078, 0.004, 12), [0.012, lensY, S.front - 0.0005], [PI / 2, 0, 0]);
    b.add('root', 'plasma', 'belugaLaser', K.cyl(0.0042, 0.002, 10), [0.012, lensY, lensZ - 0.0015], [PI / 2, 0, 0], { noWear: true });
    b.add('root', 'steel', 'steel', K.cyl(0.0064, 0.003, 10), [-0.012, lensY, S.front - 0.0005], [PI / 2, 0, 0]);
    b.add('root', 'polymer', HOLE, K.cyl(0.0038, 0.002, 8), [-0.012, lensY, S.front - 0.0022], [PI / 2, 0, 0], { noWear: true });
    b.add('root', 'polymer', HOLE, K.box(0.034, 0.003, 0.0008), [0, 0.088, S.front - 0.0004], null, { noWear: true });
    // top: a short ribbed rail over the rear (the Sight slot), iron sights (rear notch, front post with ears)
    b.add('root', 'steel', Bk, K.box(0.022, 0.004, 0.13, 0.0008), [0, S.top + 0.002, -0.235]);
    for (i = 0; i < 11; i++) b.add('root', 'steel', Bk, K.box(0.025, 0.0026, 0.005), [0, S.top + 0.0052, -0.176 - i * 0.0118]);
    both(function (s) { add('root', c.steel, K.box(0.005, 0.008, 0.009, 0.001), [s * 0.0058, TOP - 0.004, -0.165]); });
    add('root', c.steel, K.box(0.003, 0.009, 0.004, 0.0005), [0, TOP - 0.0045, -0.648]);
    both(function (s) { add('root', c.steel, K.box(0.0026, 0.012, 0.008, 0.0006), [s * 0.0078, TOP - 0.003, -0.648]); });
    // the hanger: a slanted bracket from the housing's underside down onto the gas block
    add('root', c.steel, K.box(0.014, 0.004, 0.05, 0.001), [0, 0.088, -0.47], [0.62, 0, 0]);
    both(function (s) { add('root', c.steel, K.box(0.0035, 0.03, 0.02, 0.0008), [s * 0.0105, 0.086, -0.47], [0.62, 0, 0]); });

    // ---- Gas tube, gas block (under the front block), barrel, cleaning rod, slant brake ----
    add('root', c.steel, K.cyl(0.0125, 0.29, 10), [0, 0.072, -0.35]);
    add('root', c.steel, K.box(0.03, 0.04, 0.028, 0.003), [0, 0.063, -0.51]);
    add('root', c.steel, K.cyl(0.0095, 0.46, 8), [0, Y, -0.43]);
    b.add('root', 'steel', 'steel', K.cyl(0.0024, 0.27, 6), [0, 0.027, -0.52]);
    b.add('root', 'steel', 'steel', K.cyl(0.0034, 0.008, 6), [0, 0.027, -0.656]);
    add('root', c.steel, K.box(0.012, 0.012, 0.012, 0.001), [0, 0.031, -0.64]); // the rod's front lug
    b.add('root', 'steel', 'steel', K.cyl(0.0112, 0.006, 10), [0, Y, S.front + 0.006]);
    add('root', c.steel, K.cyl(0.0145, 0.052, 10), [0, Y, S.front - 0.018]);
    both(function (s) { b.add('root', 'polymer', HOLE, K.box(0.0008, 0.009, 0.012), [s * 0.0146, Y, S.front - 0.012], null, { noWear: true }); });
    b.add('root', 'polymer', HOLE, K.box(0.008, 0.0008, 0.016), [0, Y + 0.0146, S.front - 0.025], null, { noWear: true });
    add('root', c.steel, K.profile([[S.front - 0.03, Y - 0.016], [S.front - 0.046, Y - 0.016], [S.front - 0.046, Y - 0.004]], 0.022, 0.001)); // the slant lip under the brake
    b.add('root', 'polymer', HOLE, K.cyl(0.0058, 0.003, 8), [0, Y, S.front - 0.0445], null, { noWear: true });

    // ---- Upper handguard (bakelite) over the gas tube under the housing; the lower handguard dropping into a raked front grip ----
    add('root', c.furn, K.box(0.04, 0.026, 0.155, 0.008), [0, 0.078, -0.284]);
    add('root', c.furn, K.profile([[-0.2, 0.06], [-0.2, 0.014], [-0.214, 0.004], [-0.292, 0.004], [-0.3, -0.02], [-0.31, -0.082], [-0.322, -0.094], [-0.346, -0.094],
      [-0.352, -0.084], [-0.344, -0.02], [-0.346, 0.004], [-0.372, 0.0], [-0.386, 0.006], [-0.386, 0.06]], 0.05, 0.006));
    [0.024, 0.042].forEach(function (y) { add('root', c.furn, K.box(0.0516, 0.004, 0.08, 0.0012), [0, y, -0.25]); });
    for (i = 0; i < 3; i++) add('root', c.furn, K.box(0.0516, 0.0036, 0.034, 0.0012), [0, -0.04 - i * 0.016, -0.325 + i * 0.0026], [-0.12, 0, 0]); // finger grooves
    add('root', c.steel, K.box(0.0526, 0.062, 0.008, 0.002), [0, 0.033, -0.389]);  // retaining band
    add('root', c.steel, K.box(0.0526, 0.058, 0.006, 0.002), [0, 0.033, -0.203]);
    add('root', c.steel, K.box(0.004, 0.008, 0.02, 0.001), [0.0275, 0.03, -0.203]);
    // a sling swivel on the band, hanging
    var sw = torus(0.0075, 0.0015, 4, 8); sw.rotateY(PI / 2); add('root', c.steel, sw, [-0.029, 0.012, -0.389]);

    // ---- The cable: from the housing's left rear, down and round the handguard, tied under it with tape ----
    bent(b, 'root', 'polymer', 'polymer', [[-0.026, 0.112, -0.17], [-0.031, 0.088, -0.21], [-0.031, 0.05, -0.226], [-0.03, 0.012, -0.236],
      [-0.012, -0.006, -0.244], [0.016, -0.004, -0.25], [0.029, 0.02, -0.256], [0.028, 0.058, -0.262]], 0.0026, 9, 5);
    add('root', c.tape, K.box(0.054, 0.012, 0.012, 0.002), [0, 0.0, -0.246]); // the tie under the handguard

    // ---- Pistol grip (black polymer, the P-9 outline), base screw; trigger guard, mag release paddle ----
    add('root', c.grip, K.profile(GRIP, 0.033, 0.005));
    for (i = 0; i < 4; i++) both(function (s) { add('root', c.grip, K.box(0.0016, 0.004, 0.03), [s * 0.0168, -0.03 - i * 0.018, 0.032 + i * 0.006], [-0.28, 0, 0]); });
    b.add('root', 'steel', 'steel', K.cyl(0.003, 0.004, 6), [0, -0.105, 0.047], [PI / 2, 0, 0]);
    add('root', c.steel, K.box(0.015, 0.007, 0.072, 0.002), [0, -0.038, -0.046]);
    add('root', c.steel, K.box(0.015, 0.038, 0.009, 0.002), [0, -0.02, -0.08]);
    add('root', c.steel, K.box(0.014, 0.004, 0.02, 0.001), [0, -0.008, -0.084], [-0.5, 0, 0]);

    // ---- Magazine: the Carbine P's curve, a front spine, side ribs, a base plate; tape wrapped round its middle ----
    var mb = curvedMag(b, c.mag[0], c.mag[1], 0.05, 0.17, function (i2, p, a) {
      add('mag', c.mag, K.box(0.0256, 0.004, 0.03, 0.001), [0, p[0], p[1] - Math.cos(a) * 0.004], [a, 0, 0]);
      if (i2 === 1 || i2 === 2) add('mag', c.tape, K.box(0.0272, 0.034, 0.0464, 0.0015), [0, p[0] + Math.cos(a) * (i2 === 1 ? -0.008 : 0.01), p[1] + Math.sin(a) * (i2 === 1 ? -0.008 : 0.01)], [a, 0, 0]);
      if (i2 === 0 || i2 === 3) [-0.014, 0.012].forEach(function (d) { add('mag', c.mag, K.box(0.0262, 0.04, 0.003, 0.0006), [0, p[0] + Math.sin(a) * d, p[1] - Math.cos(a) * d], [a, 0, 0]); });
    });
    add('mag', c.steel, K.box(0.028, 0.008, 0.05, 0.002), [0, mb.y - 0.002, mb.z], [mb.ang, 0, 0]);

    // ---- Fixed stock (bakelite, its own pivot): the AK outline, the side groove, a rubber butt pad, a sling loop, tang screws ----
    b.pivot('stock', 'root', [0, 0, 0]);
    add('stock', c.furn, K.profile([[0.05, 0.012], [0.05, 0.052], [0.08, 0.05], [0.325, 0.012], [0.325, -0.092], [0.29, -0.092], [0.12, -0.012], [0.09, 0.006]], 0.042, 0.005));
    both(function (s) { b.add('stock', 'polymer', HOLE, K.box(0.0008, 0.009, 0.16), [s * 0.0213, -0.004, 0.205], [0.3, 0, 0], { noWear: true }); });
    b.add('stock', 'polymer', 'polymer', K.box(0.044, 0.11, 0.012, 0.003), [0, -0.04, 0.331]);
    for (i = 0; i < 4; i++) b.add('stock', 'polymer', 'polymer', K.box(0.0445, 0.002, 0.0125), [0, -0.078 + i * 0.024, 0.331], null, { noWear: true });
    add('stock', c.steel, K.box(0.046, 0.018, 0.008, 0.002), [0, 0.03, 0.322]); // the butt plate's top band
    var sl = torus(0.008, 0.0016, 4, 8); sl.rotateY(PI / 2); add('stock', c.steel, sl, [-0.023, 0.04, 0.072]);
    add('stock', c.steel, K.box(0.004, 0.008, 0.012, 0.001), [-0.0215, 0.034, 0.072]);
    // tape round the stock's wrist (picture 1)
    add('stock', c.tape, K.box(0.0446, 0.05, 0.022, 0.002), [0, 0.016, 0.3]);
    screw(b, 'stock', 0.021, 0.03, 0.066, 0.0024, 'steel'); screw(b, 'stock', 0.021, 0.008, 0.07, 0.0024, 'steel');

    var g = finish(b, name);
    var lens = new THREE.Object3D(); lens.name = 'laserLens'; lens.position.set(0.012, lensY, lensZ - 0.003); g.add(lens);
    g.userData.laserLens = lens;
    return g;
  }

  // Left hand closed round the raked front grip (new-weapons-c.js's vGrip: AttachModels.leftGrip's hand)
  function vGrip(top, elbow) {
    var base = P9Model.grip().left, ref = base.grip.top, dl = [top[0] - ref[0], top[1] - ref[1], top[2] - ref[2]], y = top[1];
    return { grip: { top: top, down: [0, -1, 0.12], hx: 0.0135, hf: 0.0135, r: 0.006 }, rows: [y - 0.014, y - 0.031, y - 0.048, y - 0.064], side: 'left', off: 0, knuckleBack: 0.024,
      palm: [0.97, 0, -0.05], thumb: base.thumb.map(function (p) { return [p[0] + dl[0], p[1] + dl[1], p[2] + dl[2]]; }), thumbUp: [-0.7, 1, 0], elbow: elbow };
  }
  var LOOKS = {
    A: function () { return make('beluga-A', { steel: ['steel', 'belugaBlued'], furn: ['bakelite', 'belugaRed'], grip: ['bakelite', 'belugaRed'], mag: ['steel', 'belugaBlued'], tape: ['cloth', 'belugaTapeBone'], edge: ['plastic', 'belugaStencil'] }); },
    B: function () { return make('beluga-B', { steel: ['steel', 'belugaBlack'], furn: ['bakelite', 'belugaBrown'], grip: ['polymer', 'polymer'], mag: ['steel', 'belugaBlack'], tape: ['cloth', 'belugaTapeOlive'], edge: ['plastic', 'belugaStencil'] }); },
    C: function () { return make('beluga-C', { steel: ['steel', 'belugaBlack'], furn: ['plastic', 'belugaOrcaWhite'], grip: ['polymer', 'polymer'], mag: ['steel', 'belugaBlack'], tape: ['cloth', 'belugaTapeBlack'], edge: ['plastic', 'belugaStencil'] }); },
    D: function () { return make('beluga-D', { steel: ['paint', 'belugaWhitePaint'], furn: ['plastic', 'belugaOrcaWhite'], grip: ['plastic', 'belugaOrcaWhite'], mag: ['paint', 'belugaWhitePaint'], tape: ['cloth', 'belugaTapeBone'], edge: ['plastic', 'belugaStencilDark'] }); },
    E: function () { return make('beluga-E', { steel: ['steel', 'belugaBlack'], furn: ['plastic', 'belugaOrcaRed'], grip: ['polymer', 'polymer'], mag: ['steel', 'belugaBlack'], tape: ['cloth', 'belugaTapeBlack'], edge: ['plastic', 'belugaStencil'] }); }
  };
  return {
    options: OPTIONS,
    make: function (id) { return (LOOKS[id] || LOOKS.A)(); },
    grip: function () { return { right: P9Model.grip().right, left: vGrip(GRIP_TOP, [-0.4, -0.42, -0.06]) }; },
    sightLine: TOP
  };
})();
