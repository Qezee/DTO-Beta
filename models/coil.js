// Coil Rifle (config id 'coil', COIL RIFLE, Plasma Charge family): three look options for Laurent to pick from
// (3D Assets, Round 41, 2026-11-11). Laurent: "frankenstein-esque weapon built from salvage and tesla coils".
// Rework after "not up to my expectations" (R164, R166): built from the parts of a mad scientist's lab, salvaged and
// bolted together: a Tesla coil with its ring on top, glass tubes and jars, glazed ceramic insulators, old brown
// Bakelite, enamelled copper wire, brass fittings, knife switches and gauges. Shapes and colours are Claude's
// proposals within Laurent's words; colours are placeholders in CONFIG.weaponModels.colours.
//
// CoilModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m), forward = -z, up = +y.
// Origin: top of the pistol grip (the P-9's grip outline), so the right hand uses the P-9's grip pose;
// the left hand holds the barrel just ahead of the receiver (PirateKit.leftHand). Bore axis at y = 0.045.
// Named pivots (userData.parts):
//   ring0 .. ring4  the five charge lights, back to front (glowing coil gaps, tube filaments or seams); the game lights
//                   them one by one while the charged shot builds. Each ring pivot holds only plasma parts.
//   mag             the power jars or battery under the receiver (drops on a reload)
//   hammer          a knife switch (A) or lever (B) that throws back on a shot; trigger, muzzle
var CoilModel = (function () {
  var K = WeaponKit, PK = PirateKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Tesla coil', note: 'The barrel is a Tesla coil: fine copper wire wound between two ceramic flanges, five glowing gaps, and the coil\'s big metal ring round the muzzle. Bakelite receiver with brass bands, a gauge, a knife switch and a spark gap; two glass jars underneath are the power cells.' },
    B: { name: 'B. Tube bank', note: 'A rack of five glass tubes along the right side lights up one tube at a time as it charges. The barrel is a ribbed ceramic insulator ending in a short copper coil and ring. Riveted copper and steel receiver, a Bakelite battery, a brass frame stock.' },
    C: { name: 'C. Stitched', note: 'Frankenstein\'s monster as a gun: grey-green leather stitched over the receiver with crossed wire stitches and glowing seams, scrap patches, two ceramic electrode bolts sticking out of the sides like neck bolts, copper coils on the barrel, one big glass jar underneath.' },
    // Loop 4 (2026-11-11): from Laurent's two reference pictures (an open-frame rifle with taped-on boxes and loose wires;
    // a rifle with glowing coils in a glass tube, a wooden stock and claw prongs at the muzzle). Original shapes, not copies.
    D: { name: 'D. Open frame', note: 'From reference 1: two long pale green rails with drilled holes run from the receiver to the muzzle, the coil barrel bare between them. Two scrap boxes are zip-tied on top, red and green wires loop along the rails, a bent steel rod runs from the front of the frame under the grip to the stock, and the power cell sits behind the grip.' },
    E: { name: 'E. Glass tube', note: 'From reference 2: the five charge coils glow inside a clear glass tube on top of a dark reddish bakelite forend. Dark blued steel receiver with a ring on top, bakelite stock and grip, three curved claw prongs at the muzzle, a steel power canister underneath.' },
    F: { name: 'F. Claw cage', note: 'Both references mixed with the lab parts of A to C: a glass coil tube held in an open cage of four brass rods between two ceramic rings, three copper claw prongs on ceramic insulators at the front, a ceramic capacitor box zip-tied to the left side with red and green wires, a Bakelite receiver and a bent rod skeleton stock.' },
    G: { name: 'G. Picture', note: 'From Laurent\'s picture (2026-11-21): olive thumbhole stock, grey receiver on an olive lower with a top rail (the scope is an attachment), a glowing tube in an open steel spiral, copper pipes, a finned black capacitor under the coil, a front bracket with a loop, the Plasma Charge cell in a black well in front of the guard.' }
  };
  var Y = 0.045;
  var UP = [PI / 2, 0, 0]; // turns a K.cyl (along z) upright

  function round(g) { g = g.index ? g.toNonIndexed() : g; g.userData.round = true; return g; }
  function ball(r) { return round(new THREE.IcosahedronGeometry(r, 0)); }
  function torus(R, r, rs, ts) { return round(new THREE.TorusGeometry(R, r, rs || 6, ts || 12)); }
  // A ribbed insulator (lathe) running forward (-z) from its origin over 'len': radius r, ridges r + d
  function ribbed(r, d, len, ribs, segs) {
    var pts = [new THREE.Vector2(0.0001, 0)], n = ribs * 2;
    for (var i = 0; i <= n; i++) pts.push(new THREE.Vector2(i % 2 ? r + d : r, i / n * len));
    pts.push(new THREE.Vector2(0.0001, len));
    var g = new THREE.LatheGeometry(pts, segs || 10); g.rotateX(-PI / 2); // lathe height -> -z (forward)
    return round(g);
  }
  function cable(b, pivot, colour, pts, r) {
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    b.add(pivot, 'polymer', colour, round(new THREE.TubeGeometry(curve, 6, r || 0.0028, 4, false)));
  }
  // A glass jar standing up: copper foil on the lower half, brass cap and terminal, a glowing core inside
  function jar(b, pivot, x, y, z, r, h) { // y = the jar's centre
    b.add(pivot, 'glass', 'glass', K.cyl(r, h, 10), [x, y, z], UP, { noWear: true });
    b.add(pivot, 'glass', 'glass', K.cyl(r * 0.55, 0.008, 10, r), [x, y - h / 2 - 0.004, z], UP, { noWear: true }); // rounded bottom
    b.add(pivot, 'paint', 'copperSheet', K.cyl(r + 0.0006, h * 0.3, 10), [x, y - h * 0.32, z], UP);               // copper foil band
    b.add(pivot, 'steel', 'brass', K.cyl(r + 0.0015, 0.006, 10), [x, y + h / 2, z], UP);                           // brass cap
    b.add(pivot, 'plasma', 'plasma', K.cyl(0.0048, h * 0.78, 6), [x, y + 0.002, z], UP, { noWear: true });          // glowing core
    b.add(pivot, 'plasma', 'plasma', ball(0.0075), [x, y + h * 0.18, z], null, { noWear: true });                   // its bright knot
  }
  function rivets(b, pivot, side, x, pts) { pts.forEach(function (q) { b.add(pivot, 'steel', 'brass', K.cyl(0.0022, 0.002, 5), [side * (x + 0.0008), q[0], q[1]], [0, PI / 2, 0]); }); }
  // A crossed wire stitch on a side face (x), centred at (y, z)
  function stitch(b, side, x, y, z, s) {
    [0.75, -0.75].forEach(function (a) { b.add('root', 'steel', 'galv', K.box(0.0022, 0.0024, s), [side * (x + 0.0008), y, z], [a, 0, 0]); });
  }
  // Sights: a brass ring at the back, a post with a ceramic bead at the front; sight line at 'top'
  function sights(b, rearZ, rearBase, frontZ, frontBase, top) {
    b.add('root', 'steel', 'brass', torus(0.0065, 0.0016, 4, 10), [0, top, rearZ]);
    b.add('root', 'steel', 'brass', K.box(0.004, top - 0.0065 - rearBase, 0.005), [0, (top - 0.0065 + rearBase) / 2, rearZ]);
    b.add('root', 'steel', 'brass', K.box(0.0026, top - 0.002 - frontBase, 0.004), [0, (top - 0.002 + frontBase) / 2, frontZ]);
    b.add('root', 'porcelain', 'porcelain', ball(0.0022), [0, top, frontZ]);
  }
  function common(b, o) {
    PK.lower(b, { grip: o.grip || ['bakelite', 'bakelite'], guard: o.guard || ['steel', 'brass'] });
    b.pivot('mag', 'root', o.mag || [0, -0.05, -0.1]);
    b.pivot('muzzle', 'root', [0, Y, o.muzzleZ]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.0045, 0.003, 8), [0, Y, o.muzzleZ + 0.001], null, { noWear: true }); // bore
  }
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }
  var RINGS = [-0.262, -0.307, -0.352, -0.397, -0.442];

  // ---- A. Tesla coil ----
  function optionA() {
    var b = K.builder(), i;
    common(b, { muzzleZ: -0.585 });
    // Receiver: a round Bakelite housing (like an old motor or radio case) on a lower frame, brass end bands,
    // a big ceramic gauge on the left
    b.add('root', 'bakelite', 'bakelite', K.cyl(0.029, 0.2, 14), [0, 0.046, -0.04]);
    b.add('root', 'bakelite', 'bakelite', K.box(0.04, 0.03, 0.2, 0.004), [0, 0.022, -0.04]);
    [0.06, -0.14].forEach(function (z) { b.add('root', 'steel', 'brass', K.cyl(0.0305, 0.012, 14), [0, 0.046, z]); });
    b.add('root', 'steel', 'brass', K.cyl(0.0305, 0.004, 14), [0, 0.046, -0.04]);           // centre band
    b.add('root', 'steel', 'brass', K.cyl(0.018, 0.006, 14), [-0.03, 0.044, -0.09], [0, PI / 2, 0]); // gauge bezel
    b.add('root', 'porcelain', 'porcelain', K.cyl(0.015, 0.003, 14), [-0.0335, 0.044, -0.09], [0, PI / 2, 0]);
    b.add('root', 'polymer', 'polymer', K.box(0.001, 0.0018, 0.013), [-0.0352, 0.047, -0.093], [0.7, 0, 0], { noWear: true }); // needle
    b.add('root', 'steel', 'brass', K.cyl(0.0035, 0.004, 6), [-0.0352, 0.044, -0.09], [0, PI / 2, 0]);
    rivets(b, 'root', 1, 0.02, [[0.016, 0.03], [0.016, -0.11]]); rivets(b, 'root', -1, 0.02, [[0.016, 0.03], [0.016, -0.11]]);
    // Knife switch on the right side (throws back on a shot): ceramic base, copper blade, Bakelite knob
    b.add('root', 'porcelain', 'porcelain', K.box(0.007, 0.014, 0.034, 0.002), [0.031, 0.03, -0.07]);
    b.pivot('hammer', 'root', [0.0355, 0.032, -0.06]);
    b.add('hammer', 'steel', 'wire', K.box(0.0024, 0.006, 0.04), [0, 0.004, -0.018], [0.35, 0, 0]);
    b.add('hammer', 'bakelite', 'bakelite', K.cyl(0.004, 0.016, 6), [0.004, 0.011, -0.038], [0, PI / 2, 0]);
    // Spark gap on top, right of the sight line: two brass balls on ceramic posts, a glow between
    [0.03, -0.005].forEach(function (z) {
      b.add('root', 'porcelain', 'porcelain', K.cyl(0.0035, 0.02, 6), [0.018, 0.076, z], UP);
      b.add('root', 'steel', 'brass', ball(0.0055), [0.018, 0.09, z + (z > 0 ? -0.004 : 0.004)]);
    });
    b.add('root', 'plasma', 'plasma', K.box(0.0016, 0.0016, 0.016), [0.018, 0.09, 0.0125], null, { noWear: true });
    // Hand grip ahead of the receiver: a smooth Bakelite tube with a brass ferrule at each end
    b.add('root', 'bakelite', 'bakelite', K.cyl(0.019, 0.085, 12), [0, Y, -0.19]);
    [-0.15, -0.229].forEach(function (z) { b.add('root', 'steel', 'brass', K.cyl(0.0205, 0.008, 12), [0, Y, z]); });
    // Barrel: a copper core through the Tesla coil
    b.add('root', 'steel', 'wire', K.cyl(0.007, 0.36, 8), [0, Y, -0.41]);
    // The coil: ceramic flanges at both ends, fine wire between, five glowing gaps (the charge rings)
    [-0.238, -0.475].forEach(function (z) { // glazed ceramic flanges with a rounded rim
      b.add('root', 'porcelain', 'porcelain', K.cyl(0.031, 0.01, 14), [0, Y, z]);
      b.add('root', 'porcelain', 'porcelain', torus(0.031, 0.0045, 3, 14), [0, Y, z]);
    });
    var edges = [-0.243].concat(RINGS, [-0.47]);
    for (i = 0; i < edges.length - 1; i++) {
      var a = edges[i] - (i ? 0.004 : 0), c = edges[i + 1] + (i < edges.length - 2 ? 0.004 : 0);
      b.add('root', 'coilwire', 'magnet', K.cyl(0.024, a - c, 12), [0, Y, (a + c) / 2]);
    }
    RINGS.forEach(function (z, j) { b.pivot('ring' + j, 'root', [0, Y, z]); b.add('ring' + j, 'plasma', 'plasma', K.cyl(0.0215, 0.008, 10), [0, 0, 0], null, { noWear: true }); });
    // The coil's ring (toroid) round the muzzle on a brass collar, a brass tip
    b.add('root', 'steel', 'brass', K.cyl(0.011, 0.05, 8), [0, Y, -0.505]);
    b.add('root', 'steel', 'steel', torus(0.034, 0.0115, 6, 16), [0, Y, -0.53]);   // the coil's ring
    [0, 1, 2, 3].forEach(function (k) { b.add('root', 'steel', 'brass', K.box(0.003, 0.024, 0.004), [0, Y, -0.53], [0, 0, k * PI / 4 + PI / 8]); }); // spokes
    b.add('root', 'steel', 'brass', K.cyl(0.009, 0.034, 8, 0.0055), [0, Y, -0.568]);
    // Cables: from the spark gap down the right side into the coil; a thick black one from the back of the receiver to the jars
    cable(b, 'root', 'cableRed', [[0.022, 0.084, -0.012], [0.03, 0.074, -0.06], [0.03, 0.066, -0.16], [0.024, 0.06, -0.238]], 0.0025);
    cable(b, 'root', 'polymer', [[-0.014, 0.01, 0.06], [-0.024, -0.012, 0.0], [-0.018, -0.02, -0.08]], 0.0035);
    // Two glass power jars under the receiver (the magazine)
    [0.0145, -0.0145].forEach(function (x) { jar(b, 'mag', x, 0.02, 0, 0.0135, 0.06); });
    b.add('mag', 'bakelite', 'bakelite', K.box(0.058, 0.007, 0.034, 0.002), [0, 0.0555, 0]); // jar holder
    // Bakelite stock with a brass butt plate
    b.add('root', 'bakelite', 'bakelite', K.profile([[0.30, -0.07], [0.305, 0.03], [0.29, 0.05], [0.2, 0.062], [0.12, 0.062], [0.085, 0.05], [0.068, 0.058], [0.068, 0.006], [0.1, 0.0], [0.16, -0.012], [0.21, -0.05], [0.25, -0.07]], 0.034, 0.004));
    b.add('root', 'steel', 'brass', K.box(0.036, 0.1, 0.006, 0.0015), [0, -0.02, 0.306], [0.05, 0, 0]);
    rivets(b, 'root', 1, 0.017, [[0.025, 0.12], [0.025, 0.2]]); rivets(b, 'root', -1, 0.017, [[0.025, 0.12], [0.025, 0.2]]);
    b.add('root', 'steel', 'brass', K.box(0.008, 0.005, 0.012, 0.001), [0, Y + 0.047, -0.53]); // front sight clamp on the ring
    sights(b, 0.045, 0.075, -0.53, Y + 0.049, 0.104);
    return finish(b, 'coil-A');
  }

  // ---- B. Tube bank ----
  function optionB() {
    var b = K.builder(), TZ = [-0.16, -0.205, -0.25, -0.295, -0.34];
    common(b, { muzzleZ: -0.57 });
    // Receiver: riveted copper over galvanised steel
    b.add('root', 'steel', 'galv', K.box(0.042, 0.058, 0.2, 0.003), [0, 0.04, -0.035]);
    [1, -1].forEach(function (s) {
      b.add('root', 'paint', 'copperSheet', K.box(0.002, 0.044, 0.14, 0.0008), [s * 0.0215, 0.04, -0.04]);
      rivets(b, 'root', s, 0.0225, [[0.058, 0.025], [0.022, 0.025], [0.058, -0.105], [0.022, -0.105], [0.04, 0.025], [0.04, -0.105]]);
    });
    // Brass lever on the left (throws back on a shot)
    b.pivot('hammer', 'root', [-0.024, 0.05, -0.02]);
    b.add('hammer', 'steel', 'brass', K.box(0.003, 0.03, 0.005), [-0.002, 0.012, 0], [-0.3, 0, 0]);
    b.add('hammer', 'bakelite', 'bakelite', ball(0.005), [-0.002, 0.026, -0.005]);
    // Barrel: a ribbed ceramic insulator, then a short coil and ring at the muzzle
    b.add('root', 'porcelain', 'porcelain', ribbed(0.019, 0.0035, 0.27, 8, 12), [0, Y, -0.135]);
    b.add('root', 'steel', 'wire', K.cyl(0.006, 0.17, 8), [0, Y, -0.48]);
    b.add('root', 'coilwire', 'magnet', K.cyl(0.02, 0.085, 12), [0, Y, -0.455]);
    b.add('root', 'steel', 'brass', K.cyl(0.023, 0.006, 12), [0, Y, -0.41]);
    b.add('root', 'steel', 'brass', K.cyl(0.023, 0.006, 12), [0, Y, -0.5]);
    b.add('root', 'steel', 'steel', torus(0.024, 0.008, 6, 12), [0, Y, -0.525]);
    b.add('root', 'steel', 'brass', K.cyl(0.0085, 0.03, 8, 0.005), [0, Y, -0.555]);
    // The tube bank: a brass rail on the right of the barrel, five glass tubes leaning out, filaments = charge rings
    b.add('root', 'steel', 'brass', K.box(0.012, 0.006, 0.22), [0.03, 0.058, -0.25]);
    b.add('root', 'steel', 'brass', K.box(0.012, 0.03, 0.006), [0.026, 0.045, -0.145], [0, 0, -0.5]);
    b.add('root', 'steel', 'brass', K.box(0.012, 0.03, 0.006), [0.026, 0.045, -0.355], [0, 0, -0.5]);
    TZ.forEach(function (z, j) {
      var lean = -0.35, h = 0.058, cx = 0.03 + Math.sin(-lean) * h / 2, cy = 0.064 + Math.cos(lean) * h / 2;
      b.add('root', 'bakelite', 'bakelite', K.cyl(0.012, 0.01, 10), [0.03, 0.064, z], [PI / 2, 0, lean]);
      b.add('root', 'glass', 'glass', K.cyl(0.0098, h, 10, 0.0075), [cx, cy, z], [PI / 2, 0, lean], { noWear: true });
      b.add('root', 'steel', 'brass', ball(0.004), [0.03 + Math.sin(-lean) * (h + 0.003), 0.064 + Math.cos(lean) * (h + 0.003), z]); // electrode tip
      b.pivot('ring' + j, 'root', [cx, cy, z]);
      b.add('ring' + j, 'plasma', 'plasma', K.cyl(0.0032, h * 0.78, 6), [0, 0, 0], [PI / 2, 0, lean], { noWear: true });
    });
    cable(b, 'root', 'cableRed', [[0.03, 0.055, -0.36], [0.024, 0.06, -0.39], [0.012, 0.065, -0.41]], 0.0022);
    // Bakelite battery with ceramic top, brass terminals and a glowing window
    b.add('mag', 'bakelite', 'bakelite', K.box(0.036, 0.056, 0.05, 0.004), [0, 0.03, 0]);
    b.add('mag', 'porcelain', 'porcelain', K.box(0.038, 0.006, 0.052, 0.002), [0, 0.058, 0]);
    [0.012, -0.012].forEach(function (z) { b.add('mag', 'steel', 'brass', K.box(0.0375, 0.054, 0.005, 0.001), [0, 0.03, z]); });
    [0.01, -0.01].forEach(function (x) { b.add('mag', 'steel', 'brass', K.cyl(0.0035, 0.008, 6), [x, 0.004, 0.016], UP); });
    b.add('mag', 'plasma', 'plasma', K.box(0.0012, 0.03, 0.008), [0.0186, 0.03, 0], null, { noWear: true });
    // Brass frame stock, Bakelite butt
    b.add('root', 'steel', 'brass', K.cyl(0.0065, 0.24, 8), [0, Y, 0.185]);
    b.add('root', 'steel', 'brass', K.cyl(0.0065, 0.25, 8), [0, -0.012, 0.178], [0.33, 0, 0]);
    b.add('root', 'bakelite', 'bakelite', K.box(0.036, 0.12, 0.018, 0.004), [0, -0.003, 0.305]);
    sights(b, 0.04, 0.069, -0.405, Y + 0.023, 0.098);
    return finish(b, 'coil-B');
  }

  // ---- C. Stitched ----
  function optionC() {
    var b = K.builder(), i;
    common(b, { muzzleZ: -0.56 });
    // Receiver: grey-green leather stitched over a frame, galvanised patches, glowing seams
    b.add('root', 'glove', 'hide', K.box(0.044, 0.06, 0.22, 0.013), [0, 0.04, -0.04]);
    [1, -1].forEach(function (s) {
      b.add('root', 'steel', 'galv', K.box(0.002, 0.036, 0.06, 0.0005), [s * 0.0225, 0.046, -0.105]);
      b.add('root', 'plasma', 'plasma', K.box(0.0012, 0.046, 0.003), [s * 0.0226, 0.042, -0.074], null, { noWear: true });
      b.add('root', 'plasma', 'plasma', K.box(0.0012, 0.003, 0.09), [s * 0.0226, 0.018, -0.03], null, { noWear: true });   // lower seam
      for (i = 0; i < 4; i++) stitch(b, s, 0.0232, 0.018, 0.0 - i * 0.022, 0.009);
      for (i = 0; i < 3; i++) stitch(b, s, 0.0232, 0.032 + i * 0.012, -0.074, 0.011);
    });
    b.add('root', 'steel', 'wire', K.box(0.03, 0.002, 0.07, 0.0005), [0, 0.0705, 0.0]);           // copper patch on top
    b.add('root', 'plasma', 'plasma', K.box(0.0016, 0.0012, 0.07), [0.0155, 0.0706, 0.0], null, { noWear: true });
    // Neck bolts: a ceramic insulator out of each side, a brass hex bolt head, a terminal ball; a small spark on the right
    [1, -1].forEach(function (s) {
      var ins = ribbed(0.011, 0.005, 0.03, 3, 10); ins.rotateY(-s * PI / 2); // turned to point out of the side
      b.add('root', 'porcelain', 'porcelain', ins, [s * 0.022, 0.052, 0.02], [0, 0, s * 0.25]);
      var tip = [s * (0.022 + 0.03 * Math.cos(0.25)), 0.052 + 0.03 * Math.sin(0.25), 0.02];
      b.add('root', 'steel', 'brass', K.cyl(0.012, 0.01, 6), tip, [0, PI / 2, s * 0.25]);                 // hex bolt head
      b.add('root', 'steel', 'brass', ball(0.006), [tip[0] + s * 0.009, tip[1] + 0.003, tip[2]]);
      b.add('root', 'plasma', 'plasma', K.box(0.0018, 0.016, 0.0018), [tip[0] + s * 0.012, tip[1] + 0.013, tip[2]], [0, 0, -s * 0.4], { noWear: true }); // spark
    });
    // Hand grip: leather wrap with stitches
    b.add('root', 'glove', 'hide', K.cyl(0.02, 0.075, 10), [0, Y, -0.19]);
    stitch(b, -1, 0.0195, Y, -0.175, 0.01); stitch(b, -1, 0.0195, Y, -0.205, 0.01);
    // Barrel: a dark pipe, three coils between ceramic rings, five glowing turns; brass bell muzzle
    b.add('root', 'scorch', 'soot', K.cyl(0.0105, 0.34, 10), [0, Y, -0.39]);
    b.add('root', 'porcelain', 'porcelain', K.cyl(0.023, 0.01, 12), [0, Y, -0.24]);
    b.add('root', 'porcelain', 'porcelain', K.cyl(0.023, 0.01, 12), [0, Y, -0.455]);
    [[-0.245, -0.3], [-0.31, -0.365], [-0.375, -0.45]].forEach(function (p) { b.add('root', 'coilwire', 'magnet', K.cyl(0.02, p[0] - p[1], 12), [0, Y, (p[0] + p[1]) / 2]); });
    [-0.262, -0.287, -0.337, -0.392, -0.43].forEach(function (z, j) {
      b.pivot('ring' + j, 'root', [0, Y, z]); b.add('ring' + j, 'plasma', 'plasma', K.cyl(0.0205, 0.004, 12), [0, 0, 0], null, { noWear: true });
    });
    b.add('root', 'steel', 'brass', K.cyl(0.012, 0.05, 10, 0.02), [0, Y, -0.535]);
    // One big glass jar under the receiver
    jar(b, 'mag', 0, 0.018, 0, 0.02, 0.062);
    b.add('mag', 'glove', 'hide', K.box(0.04, 0.008, 0.04, 0.003), [0, 0.054, 0]);
    // Stock: leather over a frame, a row of stitches, a galvanised butt plate
    b.add('root', 'glove', 'hide', K.profile([[0.29, -0.062], [0.29, 0.04], [0.275, 0.05], [0.075, 0.054], [0.068, 0.064], [0.068, 0.006], [0.10, 0.004], [0.23, -0.062]], 0.034, 0.005));
    for (i = 0; i < 3; i++) stitch(b, 1, 0.0172, 0.02, 0.12 + i * 0.045, 0.012);
    b.add('root', 'steel', 'galv', K.box(0.036, 0.11, 0.008, 0.002), [0, -0.007, 0.293]);
    sights(b, 0.045, 0.07, -0.46, Y + 0.012, 0.1);
    return finish(b, 'coil-C');
  }

  // ---- Loop 4 helpers ----
  function bent(b, pivot, kind, colour, pts, r, segs) { // a bent rod or wire through points
    var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
    b.add(pivot, kind, colour, round(new THREE.TubeGeometry(curve, segs || 6, r, 4, false)));
  }
  // A zip tie: a thin black loop round a box from x0 to x1, y0 to y1, at z
  function tie(b, x0, x1, y0, y1, z) {
    var w = x1 - x0, h = y1 - y0, t = 0.0014, d = 0.004;
    b.add('root', 'polymer', 'polymer', K.box(w + 2 * t, t, d), [(x0 + x1) / 2, y1 + t / 2, z], null, { noWear: true });
    b.add('root', 'polymer', 'polymer', K.box(w + 2 * t, t, d), [(x0 + x1) / 2, y0 - t / 2, z], null, { noWear: true });
    b.add('root', 'polymer', 'polymer', K.box(t, h, d), [x0 - t / 2, (y0 + y1) / 2, z], null, { noWear: true });
    b.add('root', 'polymer', 'polymer', K.box(t, h, d), [x1 + t / 2, (y0 + y1) / 2, z], null, { noWear: true });
    b.add('root', 'polymer', 'polymer', K.box(0.003, 0.003, 0.004), [x1 + t + 0.0015, y1 - 0.002, z], null, { noWear: true }); // the tie's head
  }
  // Three claw prongs from a collar of radius r0 at z0, curving out then in to their tips 'len' ahead
  function claw(b, kind, colour, z0, r0, len, angles, rt) {
    angles.forEach(function (a) {
      var c = Math.cos(a), s = Math.sin(a);
      var prof = [[r0, 0], [r0 + 0.012, -len * 0.35], [r0 + 0.01, -len * 0.75], [r0 - 0.003, -len]];
      bent(b, 'root', kind, colour, prof.map(function (q) { return [c * q[0], Y + s * q[0], z0 + q[1]]; }), rt || 0.0032, 6);
      b.add('root', 'steel', 'brass', ball(0.0045), [c * (r0 - 0.003), Y + s * (r0 - 0.003), z0 - len]); // electrode tip
    });
  }
  // Coil windings with five glowing turns (the charge rings) from z 'from' to 'to'
  function coilRings(b, rz, from, to, rCoil, rGlow, glowLen) {
    var edges = [from].concat(rz, [to]);
    for (var i = 0; i < edges.length - 1; i++) {
      var a = edges[i] - (i ? glowLen / 2 : 0), c = edges[i + 1] + (i < edges.length - 2 ? glowLen / 2 : 0);
      if (a - c > 0.002) b.add('root', 'coilwire', 'magnet', K.cyl(rCoil, a - c, 10), [0, Y, (a + c) / 2]);
    }
    rz.forEach(function (z, j) { b.pivot('ring' + j, 'root', [0, Y, z]); b.add('ring' + j, 'plasma', 'plasma', K.cyl(rGlow, glowLen, 10), [0, 0, 0], null, { noWear: true }); });
  }

  // ---- D. Open frame (reference 1) ----
  function optionD() {
    var b = K.builder(), i, RZ = [-0.2, -0.255, -0.31, -0.365, -0.42];
    common(b, { muzzleZ: -0.58, mag: [0, -0.04, 0.115], grip: ['polymer', 'polymer'], guard: ['steel', 'steel'] });
    // Receiver: dark steel box with a scrap side plate
    b.add('root', 'steel', 'steel', K.box(0.038, 0.05, 0.17, 0.003), [0, 0.035, -0.035]);
    b.add('root', 'rusty', 'scrap', K.box(0.002, 0.03, 0.08, 0.0006), [0.0195, 0.036, -0.06]);
    // Upper rail: an upside-down U channel, pale green paint, drilled holes; two brackets down to the receiver
    b.add('root', 'rusty', 'shroud', K.box(0.044, 0.003, 0.5, 0.001), [0, 0.0905, -0.25]);
    [1, -1].forEach(function (s) {
      b.add('root', 'rusty', 'shroud', K.box(0.0025, 0.022, 0.5, 0.0008), [s * 0.021, 0.0795, -0.25]);
      b.add('root', 'rusty', 'shroud', K.box(0.0025, 0.02, 0.37, 0.0008), [s * 0.021, 0.01, -0.315]);   // lower rail sides
    });
    PK.holes(b, 'root', 0.0222, 0.0795, [-0.06, -0.14, -0.22, -0.3, -0.38, -0.46], 0.0055);
    PK.holes(b, 'root', 0.0222, 0.01, [-0.17, -0.25, -0.33, -0.41], 0.005);
    b.add('root', 'rusty', 'shroud', K.box(0.044, 0.003, 0.37, 0.001), [0, 0.0, -0.315]);               // lower rail floor
    [-0.0, -0.1].forEach(function (z) { b.add('root', 'steel', 'steel', K.box(0.03, 0.01, 0.012), [0, 0.065, z]); });
    b.add('root', 'rusty', 'shroud', K.box(0.046, 0.094, 0.006, 0.0015), [0, 0.045, -0.5]);           // front plate
    b.add('root', 'polymer', 'polymer', flatDisc(0.012), [0, Y, -0.5035]);                              // its hole
    // Barrel: copper core, coil windings with five glowing turns, a brass tip
    b.add('root', 'steel', 'wire', K.cyl(0.0055, 0.45, 8), [0, Y, -0.345]);
    coilRings(b, RZ, -0.14, -0.475, 0.016, 0.0145, 0.008);
    b.add('root', 'steel', 'brass', K.cyl(0.0085, 0.07, 8, 0.006), [0, Y, -0.54]);
    // Scrap boxes zip-tied on top, right of the sight line: a galvanised capacitor box and a small Bakelite relay box
    b.add('root', 'steel', 'galv', K.box(0.026, 0.022, 0.06, 0.002), [0.026, 0.103, -0.1]);
    [-0.085, -0.115].forEach(function (z) { b.add('root', 'porcelain', 'porcelain', K.cyl(0.0035, 0.008, 6), [0.026, 0.117, z], UP); });
    tie(b, 0.013, 0.039, 0.089, 0.114, -0.075); tie(b, 0.013, 0.039, 0.089, 0.114, -0.125);
    b.add('root', 'bakelite', 'bakelite', K.box(0.02, 0.016, 0.034, 0.002), [0.024, 0.1, -0.31]);
    tie(b, 0.014, 0.034, 0.089, 0.108, -0.31);
    // Loose wires along the rails, looping out between the ties
    bent(b, 'root', 'polymer', 'cableRed', [[0.026, 0.121, -0.085], [0.035, 0.118, -0.13], [0.03, 0.1, -0.2], [0.027, 0.103, -0.3]], 0.0018, 8);
    bent(b, 'root', 'polymer', 'cableGreen', [[0.026, 0.121, -0.115], [0.02, 0.124, -0.17], [0.024, 0.094, -0.26], [0.023, 0.085, -0.4], [0.016, 0.07, -0.47]], 0.0018, 10);
    bent(b, 'root', 'polymer', 'cableRed', [[0.03, 0.093, -0.32], [0.03, 0.075, -0.36], [0.017, 0.06, -0.42]], 0.0018, 6);
    // Power cell behind the grip (the magazine): painted box with ribs, a glowing window
    // 2026-11-21 (Laurent): the Plasma Charge cell itself, terminal up under the stock (was a painted ribbed box). Option D only (the pick)
    K.plasmaCell(b, 'mag', [0, -0.002, 0], 0.0185, 0.074, [0.12, 0, 0]);
    // Stock: a big squared painted block over the cell, a black butt pad; its top kept low (R169 in the game: a tall stock filled the aimed view)
    b.pivot('stock', 'root', [0, 0, 0]); // 2026-11-21: its own pivot, so a Stock attachment can replace it
    b.add('stock', 'rusty', 'shroud', K.profile([[0.31, -0.085], [0.31, 0.05], [0.29, 0.054], [0.05, 0.054], [0.05, 0.004], [0.2, 0.004], [0.21, -0.085]], 0.036, 0.004));
    b.add('stock', 'polymer', 'polymer', K.box(0.038, 0.16, 0.014, 0.003), [0, -0.007, 0.317]);
    // The bent steel rod: from the lower rail, down under the grip, back to the stock
    bent(b, 'root', 'steel', 'steel', [[0, 0.0, -0.21], [0, -0.06, -0.12], [0, -0.118, -0.03], [0, -0.122, 0.1], [0, -0.1, 0.212]], 0.0035, 10);
    sights(b, -0.005, 0.092, -0.49, 0.092, 0.106);
    return finish(b, 'coil-D');
  }
  function flatDisc(r) { var g = new THREE.CircleGeometry(r, 10); return g.index ? g.toNonIndexed() : g; }

  // ---- E. Glass tube (reference 2) ----
  function optionE() {
    var b = K.builder(), RZ = [-0.175, -0.225, -0.275, -0.325, -0.375];
    common(b, { muzzleZ: -0.535, grip: ['bakelite', 'coilWood'], guard: ['steel', 'sciDark'] });
    // Dark blued steel receiver, rounded on top
    b.add('root', 'steel', 'sciDark', K.box(0.04, 0.042, 0.17, 0.004), [0, 0.03, -0.03]);
    b.add('root', 'steel', 'sciDark', K.cyl(0.02, 0.17, 12), [0, 0.05, -0.03]);
    // The ring on top (it carries the rear sight)
    var rg = torus(0.014, 0.0028, 4, 14); rg.rotateY(PI / 2);
    b.add('root', 'steel', 'steel', rg, [0, 0.076, -0.01]);
    b.add('root', 'steel', 'steel', K.box(0.006, 0.012, 0.01), [0, 0.066, -0.01]);
    // Glass tube with the coils glowing inside, brass end caps
    b.add('root', 'glass', 'glass', K.cyl(0.022, 0.3, 12), [0, Y, -0.275], null, { noWear: true });
    [-0.125, -0.425].forEach(function (z) { b.add('root', 'steel', 'brass', K.cyl(0.0245, 0.014, 12), [0, Y, z]); });
    b.add('root', 'steel', 'wire', K.cyl(0.0045, 0.34, 8), [0, Y, -0.28]);
    coilRings(b, RZ, -0.14, -0.41, 0.011, 0.016, 0.016);
    // Steel spine under the tube, bakelite forend under that (the left hand holds it)
    b.add('root', 'steel', 'sciDark', K.box(0.012, 0.008, 0.31, 0.002), [0, 0.02, -0.275]);
    b.add('root', 'bakelite', 'coilWood', K.box(0.032, 0.026, 0.2, 0.006), [0, 0.004, -0.235]);
    // Muzzle: steel collar, three curved claw prongs, a dim spark in the middle
    b.add('root', 'steel', 'sciDark', K.cyl(0.018, 0.03, 10), [0, Y, -0.445]);
    b.add('root', 'steel', 'steel', K.cyl(0.006, 0.07, 8), [0, Y, -0.495]);
    claw(b, 'steel', 'steel', -0.455, 0.016, 0.08, [PI / 6, 5 * PI / 6, -PI / 2]);
    // Steel power canister under the receiver (the magazine), a glass window
    b.add('mag', 'steel', 'steel', K.cyl(0.015, 0.065, 10), [0, 0.02, 0], UP);
    b.add('mag', 'glass', 'glass', K.box(0.003, 0.04, 0.012), [0.0145, 0.02, 0], null, { noWear: true });
    b.add('mag', 'plasma', 'plasma', K.box(0.0015, 0.034, 0.006), [0.0135, 0.02, 0], null, { noWear: true });
    b.add('mag', 'steel', 'brass', K.cyl(0.0165, 0.006, 10), [0, 0.052, 0], UP);
    // Bakelite rifle stock with a steel butt plate; a red wire from the receiver into the tube cap
    b.add('root', 'bakelite', 'coilWood', K.profile([[0.30, -0.072], [0.302, 0.03], [0.29, 0.045], [0.1, 0.06], [0.055, 0.062], [0.055, 0.006], [0.1, 0.0], [0.17, -0.02], [0.23, -0.06], [0.26, -0.072]], 0.034, 0.005));
    b.add('root', 'steel', 'sciDark', K.box(0.036, 0.105, 0.006, 0.0015), [0, -0.02, 0.302], [0.05, 0, 0]);
    bent(b, 'root', 'polymer', 'cableRed', [[0.019, 0.04, -0.1], [0.03, 0.03, -0.11], [0.024, 0.034, -0.125]], 0.0018, 5);
    sights(b, -0.01, 0.091, -0.445, Y + 0.018, 0.1);
    return finish(b, 'coil-E');
  }

  // ---- F. Claw cage (both references with the lab parts) ----
  function optionF() {
    var b = K.builder(), i, RZ = [-0.19, -0.24, -0.29, -0.34, -0.39];
    common(b, { muzzleZ: -0.55 });
    // Bakelite receiver with brass bands
    b.add('root', 'bakelite', 'bakelite', K.box(0.04, 0.056, 0.17, 0.005), [0, 0.038, -0.035]);
    [0.03, -0.1].forEach(function (z) { b.add('root', 'steel', 'brass', K.box(0.042, 0.058, 0.008, 0.001), [0, 0.038, z]); });
    // Two ceramic rings hold the cage; four brass rods between them; the glass coil tube inside
    [-0.135, -0.445].forEach(function (z) {
      b.add('root', 'porcelain', 'porcelain', K.cyl(0.034, 0.014, 14), [0, Y, z]);
      b.add('root', 'porcelain', 'porcelain', torus(0.034, 0.005, 3, 14), [0, Y, z]);
    });
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (q) { b.add('root', 'steel', 'brass', K.cyl(0.0032, 0.31, 6), [q[0] * 0.022, Y + q[1] * 0.022, -0.29]); });
    b.add('root', 'glass', 'glass', K.cyl(0.017, 0.296, 12), [0, Y, -0.29], null, { noWear: true });
    b.add('root', 'steel', 'wire', K.cyl(0.004, 0.36, 8), [0, Y, -0.3]);
    coilRings(b, RZ, -0.15, -0.43, 0.009, 0.0125, 0.014);
    // Bakelite hand grip under the cage on two brass brackets
    b.add('root', 'bakelite', 'bakelite', K.cyl(0.014, 0.11, 10), [0, -0.002, -0.25]);
    [-0.2, -0.3].forEach(function (z) { b.add('root', 'steel', 'brass', K.box(0.006, 0.026, 0.008), [0, 0.014, z]); });
    // Claw: three copper prongs on ceramic insulators out of the front ring
    claw(b, 'steel', 'wire', -0.452, 0.026, 0.085, [PI / 6, 5 * PI / 6, -PI / 2], 0.0035);
    [PI / 6, 5 * PI / 6, -PI / 2].forEach(function (a) { b.add('root', 'porcelain', 'porcelain', ball(0.007), [Math.cos(a) * 0.026, Y + Math.sin(a) * 0.026, -0.455]); });
    b.add('root', 'steel', 'brass', K.cyl(0.007, 0.06, 8, 0.005), [0, Y, -0.48]);
    // Ceramic capacitor box zip-tied to the left of the cage, red and green wires into the coil
    b.add('root', 'porcelain', 'porcelain', K.box(0.016, 0.03, 0.07, 0.003), [-0.039, 0.052, -0.215]);
    [-0.195, -0.235].forEach(function (z) { b.add('root', 'steel', 'brass', K.cyl(0.003, 0.008, 6), [-0.039, 0.07, z], UP); });
    tie(b, -0.047, -0.019, 0.035, 0.069, -0.19); tie(b, -0.047, -0.019, 0.035, 0.069, -0.245);
    bent(b, 'root', 'polymer', 'cableRed', [[-0.039, 0.073, -0.195], [-0.04, 0.085, -0.16], [-0.026, 0.074, -0.135]], 0.0018, 6);
    bent(b, 'root', 'polymer', 'cableGreen', [[-0.039, 0.073, -0.235], [-0.042, 0.088, -0.3], [-0.03, 0.074, -0.36], [-0.026, 0.072, -0.44]], 0.0018, 8);
    // Battery under the receiver (the magazine): galvanised box, ceramic top, glowing window
    b.add('mag', 'steel', 'galv', K.box(0.034, 0.056, 0.048, 0.003), [0, 0.03, 0]);
    b.add('mag', 'porcelain', 'porcelain', K.box(0.036, 0.006, 0.05, 0.002), [0, 0.058, 0]);
    b.add('mag', 'plasma', 'plasma', K.box(0.0012, 0.03, 0.01), [0.0176, 0.03, 0], null, { noWear: true });
    // Skeleton stock: bent brass rod frame, Bakelite butt pad
    bent(b, 'root', 'steel', 'brass', [[0, 0.055, 0.05], [0, 0.058, 0.16], [0, 0.045, 0.27], [0, 0.03, 0.29]], 0.0055, 6);
    bent(b, 'root', 'steel', 'brass', [[0, -0.04, 0.06], [0, -0.07, 0.17], [0, -0.075, 0.28]], 0.0055, 6);
    bent(b, 'root', 'steel', 'brass', [[0, 0.055, 0.12], [0, -0.01, 0.16], [0, -0.07, 0.2]], 0.004, 4);
    b.add('root', 'bakelite', 'bakelite', K.box(0.036, 0.12, 0.018, 0.004), [0, -0.022, 0.292]);
    sights(b, 0.02, 0.066, -0.445, Y + 0.039, 0.1);
    return finish(b, 'coil-F');
  }

  // A side silhouette with a hole (the thumbhole stock): like K.profile, points [z, y], extruded across x, centred
  function holeProfile(pts, hole, width, ch) {
    var s = new THREE.Shape(), h = new THREE.Path();
    pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    hole.forEach(function (p, i) { if (i) h.lineTo(p[0], p[1]); else h.moveTo(p[0], p[1]); });
    s.holes.push(h);
    var g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * ch, bevelEnabled: ch > 0, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: 1 });
    g.translate(0, 0, -(width - 2 * ch) / 2);
    g = g.index ? g.toNonIndexed() : g;
    var pos = g.attributes.position, i;
    for (i = 0; i < pos.count; i++) { var x = pos.getX(i); pos.setXYZ(i, pos.getZ(i), pos.getY(i), x); }
    for (i = 0; i < pos.count; i += 3) { // the swap mirrors the mesh: swap two corners of every triangle
      var ax = pos.getX(i + 1), ay = pos.getY(i + 1), az = pos.getZ(i + 1);
      pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2)); pos.setXYZ(i + 2, ax, ay, az);
    }
    return g;
  }

  // ---- G. Coil rifle from Laurent's picture (2026-11-21) ----
  // Olive thumbhole stock with a black butt pad and cheek pad, grey steel upper receiver on an olive lower, a top rail
  // (the scope stays an attachment), a charging lever on the right, black pistol grip; a glowing tube inside an open
  // steel spiral, a finned block behind it, copper pipes from the receiver into the coil, a thin rod over the coil to a
  // front bracket with a loop, a black finned capacitor under the coil, a steel muzzle with a glowing end.
  // The magazine is the Plasma Charge cell in a black well in front of the guard.
  function optionG() {
    var b = K.builder(), i, TZ = [-0.19, -0.243, -0.296, -0.349, -0.402], SEG = 0.053, OLIVE = 'coilOlive';
    common(b, { muzzleZ: -0.548, mag: [0, 0, -0.1], grip: ['polymer', 'polymer'], guard: ['steel', 'steel'] });
    b.add('trigger', 'steel', 'copper', K.box(0.0064, 0.008, 0.004), [0.0, -0.016, 0.005]);            // orange-copper trigger face
    // Receiver: olive lower, grey steel upper, ejection port and a charging lever on the right
    b.add('root', 'paint', OLIVE, K.box(0.043, 0.026, 0.2, 0.003), [0, 0.022, -0.04]);
    b.add('root', 'steel', 'steel', K.box(0.04, 0.032, 0.2, 0.003), [0, 0.05, -0.04]);
    b.add('root', 'polymer', 'polymer', K.box(0.002, 0.013, 0.046), [0.0201, 0.051, -0.03], null, { noWear: true }); // ejection port
    b.add('root', 'steel', 'steel', K.box(0.003, 0.004, 0.05), [0.0215, 0.0375, -0.03]);                // the seam strip
    b.pivot('hammer', 'root', [0.022, 0.05, 0.012]);
    b.add('hammer', 'steel', 'steel', K.box(0.004, 0.005, 0.034, 0.001), [0.004, -0.004, 0.012], [0.45, 0, 0]);
    b.add('hammer', 'polymer', 'polymer', K.cyl(0.0045, 0.012, 6), [0.009, -0.011, 0.027], [0, PI / 2, 0]); // its knob
    // Top rail (sight mount) with cross ribs
    b.add('root', 'steel', 'sciDark', K.box(0.02, 0.006, 0.17, 0.001), [0, 0.069, -0.035]);
    for (i = 0; i < 7; i++) b.add('root', 'steel', 'sciDark', K.box(0.022, 0.003, 0.008), [0, 0.0735, 0.04 - i * 0.024]);
    // Pipes: copper, from the receiver sides up into the finned block
    bent(b, 'root', 'steel', 'copper', [[0.021, 0.04, -0.05], [0.028, 0.041, -0.1], [0.027, 0.058, -0.14], [0.014, 0.074, -0.165]], 0.0028, 8);
    bent(b, 'root', 'steel', 'copper', [[-0.021, 0.028, -0.07], [-0.028, 0.03, -0.12], [-0.03, 0.04, -0.16], [-0.022, 0.048, -0.17]], 0.0028, 8);
    // Finned block between the receiver and the coil
    b.add('root', 'steel', 'steel', K.cyl(0.026, 0.04, 12), [0, Y, -0.16]);
    for (i = 0; i < 4; i++) b.add('root', 'steel', 'galv', K.cyl(0.031, 0.004, 10), [0, Y, -0.146 - i * 0.009]);
    // The coil: glowing tube in five segments (the charge rings), steel bands at the joins, an open spiral round it
    TZ.forEach(function (z, j) { b.pivot('ring' + j, 'root', [0, Y, z]); b.add('ring' + j, 'plasma', 'plasma', K.cyl(0.012, SEG - 0.004, 10), [0, 0, 0], null, { noWear: true }); });
    for (i = 0; i <= 5; i++) b.add('root', 'steel', 'steel', K.cyl(0.0135, 0.004, 8), [0, Y, -0.1635 - i * SEG]);
    var hp = [], turns = 8, z0 = -0.182, z1 = -0.44;
    for (i = 0; i <= turns * 8; i++) { var t = i / (turns * 8), a = t * turns * 2 * PI; hp.push([Math.cos(a) * 0.027, Y + Math.sin(a) * 0.027, z0 + (z1 - z0) * t]); }
    bent(b, 'root', 'steel', 'steel', hp, 0.0022, turns * 6);
    // Rod over the coil to the front bracket; the bracket ring and its loop on top
    b.add('root', 'steel', 'steel', K.cyl(0.0034, 0.33, 6), [0, 0.079, -0.31]);
    b.add('root', 'steel', 'steel', K.box(0.006, 0.01, 0.01), [0, 0.074, -0.15]);
    b.add('root', 'steel', 'steel', torus(0.031, 0.0035, 4, 14), [0, Y, -0.46]);
    b.add('root', 'steel', 'steel', K.cyl(0.031, 0.006, 14), [0, Y, -0.455]);
    var loop = torus(0.011, 0.0028, 4, 10); loop.rotateY(PI / 2);
    b.add('root', 'steel', 'steel', loop, [0, 0.087, -0.475]);
    b.add('root', 'steel', 'steel', K.box(0.005, 0.012, 0.008), [0, 0.078, -0.466]);
    // Muzzle: steel tube with a collar and a glowing end
    b.add('root', 'steel', 'sciDark', K.cyl(0.014, 0.08, 10), [0, Y, -0.505]);
    b.add('root', 'steel', 'steel', K.cyl(0.0165, 0.012, 10), [0, Y, -0.49]);
    b.add('root', 'steel', 'steel', K.cyl(0.0155, 0.008, 10), [0, Y, -0.542]);
    b.add('root', 'plasma', 'plasma', K.cyl(0.0095, 0.004, 10), [0, Y, -0.545], null, { noWear: true });
    b.add('root', 'steel', 'wire', K.cyl(0.004, 0.36, 6), [0, Y, -0.32]);                               // core through the tube
    // Olive handguard under the coil (the left hand holds it), vent slots
    b.add('root', 'paint', OLIVE, K.box(0.04, 0.028, 0.16, 0.004), [0, 0.0, -0.22]);
    [-0.18, -0.215, -0.25].forEach(function (z) { b.add('root', 'polymer', 'polymer', K.box(0.042, 0.006, 0.022), [0, 0.0, z], null, { noWear: true }); });
    // Black finned capacitor under the coil's front, a strut up to the bracket
    b.add('root', 'polymer', 'polymer', K.cyl(0.0125, 0.15, 8), [0, 0.002, -0.37]);
    for (i = 0; i < 6; i++) b.add('root', 'polymer', 'polymer', K.cyl(0.0148, 0.008, 8), [0, 0.002, -0.31 - i * 0.022]);
    b.add('root', 'steel', 'steel', K.box(0.006, 0.026, 0.008), [0, 0.012, -0.455]);
    // Magazine: a black well in front of the guard, the Plasma Charge cell in it (drops on a reload)
    b.add('root', 'polymer', 'polymer', K.box(0.044, 0.022, 0.05, 0.003), [0, 0.0, -0.1]);
    K.plasmaCell(b, 'mag', [0, -0.025, 0], 0.0185, 0.074, [0.1, 0, 0]);
    // Thumbhole stock (its own pivot, so a Stock attachment can replace it), black butt pad and cheek pad
    b.pivot('stock', 'root', [0, 0, 0]);
    b.add('stock', 'paint', OLIVE, holeProfile(
      [[0.06, 0.064], [0.06, 0.008], [0.03, -0.02], [0.03, -0.05], [0.1, -0.055], [0.2, -0.065], [0.255, -0.09], [0.3, -0.09], [0.3, 0.06], [0.27, 0.07], [0.12, 0.072]],
      [[0.085, 0.04], [0.2, 0.04], [0.23, 0.02], [0.23, -0.045], [0.2, -0.04], [0.1, -0.03], [0.08, 0.0]], 0.032, 0.004));
    b.add('stock', 'polymer', 'polymer', K.box(0.035, 0.16, 0.016, 0.003), [0, -0.015, 0.306]);
    b.add('stock', 'polymer', 'polymer', K.box(0.026, 0.006, 0.09, 0.002), [0, 0.074, 0.2]);
    b.add('stock', 'polymer', 'polymer', K.box(0.02, 0.022, 0.03, 0.003), [0, -0.1, 0.27]);         // the small foot under the butt
    sights(b, 0.03, 0.075, -0.475, 0.098, 0.1);
    return finish(b, 'coil-G');
  }

  var LEFT = { A: PK.leftHand(Y, 0.02, -0.205), G: PK.leftHand(0.014, 0.02, -0.225), B: PK.leftHand(Y, 0.022, -0.27), C: PK.leftHand(Y, 0.02, -0.205),
    D: PK.leftHand(0.012, 0.022, -0.235), E: PK.leftHand(0.006, 0.018, -0.235), F: PK.leftHand(-0.002, 0.014, -0.25) };
  function grip(id) { return { right: P9Model.grip().right, left: LEFT[id] || LEFT.A }; }
  var made = { A: optionA, B: optionB, C: optionC, D: optionD, E: optionE, F: optionF, G: optionG };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS, rings: 5 };
})();
