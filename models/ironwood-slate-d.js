// Ironwood D and Slate-1 D (3D Assets, 2026-11-29): new looks from Laurent's pictures. Code models. Viewer only: Laurent kept
// the original looks in game (Variation X on both, 2026-11-29). Also here: Ironwood R, look C repainted in D's colours, the base
// of the viewer look XR (variation-x.js).
//   Ironwood D, Red Lance (picture 1, a long red and black rifle): a long red bar out front that carries the bore (dark red at
//                the muzzle, bright red toward the body, white diamond pips in groups of 1 to 4 along it), a black layered body:
//                a flat top deck that slants down onto the bar, a tapered wedge under the bar with white tally marks, a red loop
//                in front of the trigger, an open triangle skeleton stock with crossed struts and a flat butt plate, screw dots.
//                Still the bolt action loaded a round at a time through the top: the bolt, its handle and knob are look C's (the
//                right hand works the knob at the same place in the bolt's space), the loading port is a gap in the deck.
//                Bore y 0.045, sight line 0.086, muzzle z -0.802. Pivots: slide (bolt), shell, stock, trigger, muzzle.
//   Slate-1 D, Slab (picture 2, a boxy black and grey pistol): a long flat near-black upper with a groove along its top and a
//                slider tab, three raised slashes on its sides, a square front window with a glowing orange grille round the
//                bore; a stippled grey lower block at the front with a glowing orange triangle and an LED in a slot; a wide square
//                trigger opening closed by a bar under it, a chunky orange trigger, a stippled grey grip with an orange cap at its
//                heel. The Clip still loads into the grip (look C's place), sight line 0.06 and muzzle as C, so the aim is unchanged.
//                Pivots: slide (the upper), mag, trigger, muzzle.
// Shapes and shades [CLAUDE, from the pictures]; no lettering or brand marks from the pictures.
// Load after new-weapons-c.js (uses NewWeaponsC.vGrip) and before variation-x.js.
var IronwoodSlateD = (function () {
  var K = WeaponKit, PI = Math.PI, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  function finish(b, name) { var g = b.build(name); g.userData.muzzle = g.userData.parts.muzzle; return g; }
  // a flat strut in the side plane from (z1, y1) to (z2, y2), w across, t thick
  function strut(b, pv, kind, col, z1, y1, z2, y2, w, t) {
    var dz = z2 - z1, dy = y2 - y1, L = Math.sqrt(dz * dz + dy * dy);
    b.add(pv, kind, col, K.box(w, t, L, 0.002), [0, (y1 + y2) / 2, (z1 + z2) / 2], [Math.atan2(-dy, dz), 0, 0]);
  }
  function strutBox(b, pv, kind, col, z1, y1, z2, y2, w, t) { strut(b, pv, kind, col, z1, y1, z2, y2, w, t); }
  function dot(b, pv, x, y, z, col) { // a screw: a dark disc with a steel centre, both sides
    [1, -1].forEach(function (s) {
      b.add(pv, 'steel', col || 'spearBlack', K.cyl(0.0034, 0.0014, 10), [s * x, y, z], SIDE, { noWear: true });
      b.add(pv, 'steel', 'steel', K.cyl(0.0016, 0.0018, 8), [s * x, y, z], SIDE, { noWear: true });
    });
  }

  // ======================================================== Ironwood D, Red Lance
  function lance() {
    var b = K.builder(), BY = 0.045, MUZ = -0.802, Bk = 'spearBlack', i;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('slide', 'root', [0, BY, 0.005]); // the bolt (CONFIG.weapons.rifle.bolt): turns up about the bore and slides back
    b.pivot('shell', 'root', [0, 0.066, -0.04]);
    b.pivot('muzzle', 'root', [0, BY, MUZ]);
    b.pivot('stock', 'root', [0, 0, 0]);

    // The red bar: the bore runs through it; three reds from the muzzle back (the picture's fade), a lighter top edge
    b.add('root', 'paint', 'spearDeep', K.box(0.026, 0.036, 0.18, 0.002), [0, BY, -0.71]);
    b.add('root', 'paint', 'spearMid', K.box(0.026, 0.036, 0.2, 0.002), [0, BY, -0.52]);
    b.add('root', 'paint', 'spearRed', K.box(0.026, 0.036, 0.38, 0.002), [0, BY, -0.23]);
    b.add('root', 'paint', 'spearTop', K.box(0.02, 0.0015, 0.56, 0.0005), [0, BY + 0.0181, -0.32], null, { noWear: true });
    b.add('root', 'polymer', 'polymer', K.cyl(0.0048, 0.003, 10), [0, BY, MUZ + 0.0015], null, { noWear: true });
    // white diamond pips along both sides: groups of one, two, three and four, toward the body
    var D = 0.0024, groups = [[[0, 0]], [[-1, 0], [1, 0]], [[0, 1], [-1, -0.6], [1, -0.6]], [[0, 1.2], [-1, 0], [1, 0], [0, -1.2]]];
    groups.forEach(function (g, gi) {
      g.forEach(function (p) {
        [1, -1].forEach(function (s) { b.add('root', 'paint', 'lysWhite', K.box(0.001, D, D), [s * 0.0131, BY + 0.004 + p[1] * 0.0033, -0.66 + gi * 0.11 + p[0] * 0.0036], [PI / 4, 0, 0], { noWear: true }); });
      });
    });

    // The black wedge under the bar, from a point out front down to the trigger; panel lines and white tally marks
    b.add('root', 'steel', Bk, K.profile([[-0.52, 0.027], [-0.035, 0.027], [-0.035, -0.012], [-0.13, -0.012]], 0.028, 0.003));
    [1, -1].forEach(function (s) {
      b.add('root', 'polymer', 'polymer', K.box(0.001, 0.0012, 0.3), [s * 0.0141, 0.019, -0.21], [-0.035, 0, 0], { noWear: true });
      b.add('root', 'paint', 'lysWhite', K.box(0.001, 0.0016, 0.07), [s * 0.0142, 0.009, -0.255], null, { noWear: true });
      for (var t = 0; t < 4; t++) b.add('root', 'paint', 'lysWhite', K.box(0.001, 0.011, 0.0022), [s * 0.0142, 0.009, -0.27 + t * 0.01], null, { noWear: true });
    });
    // a red loop hanging in front of the trigger, the trigger dark
    [1, -1].forEach(function (s) { b.add('root', 'paint', 'spearRed', K.box(0.0044, 0.012, 0.0044, 0.001), [0, -0.018, -0.064 + s * 0.009]); });
    var loop = new THREE.TorusGeometry(0.009, 0.0022, 4, 8, PI).toNonIndexed(); loop.rotateZ(PI); loop.rotateY(PI / 2); loop.userData.round = true;
    b.add('root', 'paint', 'spearRed', loop, [0, -0.024, -0.064]);
    b.add('trigger', 'steel', Bk, K.profile(TRIG, 0.006, 0.001));

    // Receiver round the bolt, the grip (P-9 outline, so the right hand fits), a slot on the right for the bolt handle
    b.add('root', 'steel', Bk, K.box(0.03, 0.065, 0.11, 0.003), [0, 0.0315, 0.015]);
    b.add('root', 'steel', Bk, K.profile(GRIP, 0.03, 0.003));
    b.add('root', 'polymer', 'polymer', K.box(0.0014, 0.014, 0.05), [0.0152, BY, 0.0], null, { noWear: true });
    // The bolt (look C's): shows behind the receiver when pulled back; its handle out to the right with a red knob
    b.add('slide', 'steel', 'steel', K.cyl(0.0105, 0.13, 10), [0, 0, -0.03]);
    b.add('slide', 'steel', 'steel', K.cyl(0.012, 0.012, 10), [0, 0, 0.035]);
    b.add('slide', 'steel', 'steel', K.box(0.03, 0.006, 0.006, 0.001), [0.03, 0.005, 0], [0, 0, -0.35]);
    b.add('slide', 'paint', 'spearRed', K.cyl(0.0065, 0.012, 8), [0.045, -0.001, 0]);

    // The top deck: slants down onto the bar in front, a gap over the loading port, layered lines along its sides
    b.add('root', 'steel', Bk, K.profile([[-0.25, 0.063], [-0.15, 0.08], [-0.075, 0.08], [-0.075, 0.063]], 0.032, 0.002));
    b.add('root', 'steel', Bk, K.box(0.032, 0.017, 0.075, 0.002), [0, 0.0715, 0.033]);
    [1, -1].forEach(function (s) {
      b.add('root', 'steel', Bk, K.box(0.004, 0.017, 0.072), [s * 0.014, 0.0715, -0.04]);                       // the port's walls
      [0.068, 0.075].forEach(function (y) { b.add('root', 'polymer', 'polymer', K.box(0.001, 0.0008, 0.15), [s * 0.0161, y, -0.04], null, { noWear: true }); });
    });
    b.add('root', 'polymer', 'polymer', K.box(0.022, 0.001, 0.07), [0, 0.0632, -0.04], null, { noWear: true });   // the port's floor
    dot(b, 'root', 0.0162, 0.071, -0.12); dot(b, 'root', 0.0152, 0.018, -0.12); dot(b, 'root', 0.0152, 0.012, 0.045); dot(b, 'root', 0.0142, 0.012, -0.36);

    // Skeleton stock: the deck runs back to a flat butt plate, a triangle under it from the grip's heel, two crossed struts
    b.add('stock', 'steel', Bk, K.box(0.032, 0.017, 0.215, 0.002), [0, 0.0715, 0.178]);
    [1, -1].forEach(function (s) { [0.068, 0.075].forEach(function (y) { b.add('stock', 'polymer', 'polymer', K.box(0.001, 0.0008, 0.2), [s * 0.0161, y, 0.178], null, { noWear: true }); }); });
    strut(b, 'stock', 'steel', Bk, 0.06, -0.096, 0.17, 0.0, 0.024, 0.012);
    strut(b, 'stock', 'steel', Bk, 0.165, 0.0, 0.29, 0.0, 0.024, 0.012);
    strut(b, 'stock', 'steel', Bk, 0.062, -0.09, 0.285, 0.07, 0.022, 0.01);
    strut(b, 'stock', 'steel', Bk, 0.065, 0.04, 0.29, -0.002, 0.022, 0.01);
    b.add('stock', 'steel', Bk, K.box(0.034, 0.094, 0.02, 0.003), [0, 0.033, 0.297]);
    for (i = 0; i < 5; i++) b.add('stock', 'polymer', 'polymer', K.box(0.035, 0.002, 0.0205), [0, -0.004 + i * 0.018, 0.297], null, { noWear: true });
    dot(b, 'stock', 0.0125, 0.0, 0.17); dot(b, 'stock', 0.0125, -0.09, 0.064); dot(b, 'stock', 0.0125, 0.0, 0.285); dot(b, 'stock', 0.0115, 0.0255, 0.205);

    // Sights: a notch on the deck behind the port, a post between ears on the bar near the muzzle (line 0.086)
    [1, -1].forEach(function (s) { b.add('root', 'steel', Bk, K.box(0.0065, 0.008, 0.008, 0.001), [s * 0.0068, 0.084, 0.03]); });
    b.add('root', 'steel', Bk, K.box(0.004, 0.025, 0.008, 0.001), [0, 0.0745, -0.74]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', Bk, K.box(0.003, 0.028, 0.01, 0.001), [s * 0.008, 0.076, -0.74]); });
    b.add('root', 'steel', Bk, K.box(0.022, 0.006, 0.018, 0.001), [0, 0.065, -0.74]);

    // Loose round for the reload (hidden until needed)
    b.add('shell', 'steel', 'brass', K.cyl(0.0048, 0.05, 8), [0, 0, 0.0]);
    b.add('shell', 'steel', 'copper', K.cyl(0.0042, 0.012, 8, 0.0015), [0, 0, -0.03]);
    var g = finish(b, 'rifle-D'); g.userData.parts.shell.visible = false; return g;
  }

  // ======================================================== Slate-1 D, Slab
  // 2026-11-29 (Laurent, a third picture: a white pistol with a tall front block): "should have the longer front element, the
  // reload should load the clip into the front part of the pistol, keep the colours dark". The front block now runs from under the
  // upper down past the trigger opening and holds the Clip (leaned as before, so the pistols' reload axis still fits); a bar from
  // its foot to the grip's heel closes a tall trigger opening; the front is 2.4 cm longer (z -0.205).
  var MAGP = [0, -0.05, -0.135], MAGTOP = [0, 0.056, -0.015], LEAN = -0.29, FZ = -0.205;
  function slab() {
    var b = K.builder(), Y = 0.028, Dk = 'slabDark', Gy = 'slabGrey', i;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('slide', 'root', [0, 0, 0]);
    b.pivot('mag', 'root', MAGP);
    b.pivot('muzzle', 'root', [0, Y, FZ - 0.001]);
    NewWeapons.mag(b, 'mag', MAGTOP, 0.024, 0.112, 0.034, LEAN, null); // the Clip in the front block, top at gun [0, 0.006, -0.15]

    // Grip: grey (P-9 outline), an orange cap at its heel
    b.add('root', 'plastic', Gy, K.profile(GRIP, 0.032, 0.003));
    b.add('root', 'paint', 'slabOrange', K.box(0.034, 0.03, 0.014, 0.003), [0, -0.086, 0.066], [-0.29, 0, 0]);
    // The front block: grey, from under the upper down past the opening, a chamfered foot; the Clip's floor plate shows under it
    b.add('root', 'plastic', Gy, K.profile([[-0.09, 0.006], [FZ, 0.006], [FZ, -0.076], [FZ + 0.012, -0.088], [-0.1, -0.088], [-0.09, -0.078]], 0.034, 0.004));
    [1, -1].forEach(function (s) {
      var x = s * 0.0172;
      b.add('root', 'polymer', 'polymer', K.box(0.001, 0.014, 0.04, 0.002), [x, -0.03, -0.15], null, { noWear: true });                 // label plate
      for (var k = 0; k < 3; k++) b.add('root', 'steel', 'slabMid', K.box(0.001, 0.0012, 0.03), [s * 0.0176, -0.025 - k * 0.004, -0.15], null, { noWear: true });
      b.add('root', 'ember', 'slabGlow', K.cyl(0.0045, 0.001, 3), [x, -0.054, -0.16], [0, PI / 2, PI / 2], { noWear: true });     // glowing triangle
      b.add('root', 'steel', 'steel', K.cyl(0.004, 0.002, 10), [x, -0.07, -0.118], SIDE);                                         // round button
      b.add('root', 'ember', 'slabGlow', K.cyl(0.0016, 0.0012, 8), [s * 0.0175, -0.006, -0.19], SIDE, { noWear: true });           // LED
      b.add('root', 'polymer', 'polymer', K.box(0.001, 0.0008, 0.1), [x, -0.004, -0.15], null, { noWear: true });                 // seam under the upper
      [[-0.098, -0.01], [-0.098, -0.07], [-0.197, -0.01], [-0.197, -0.07]].forEach(function (p) { b.add('root', 'steel', 'steel', K.cyl(0.0016, 0.001, 6), [x, p[1], p[0]], SIDE, { noWear: true }); });
    });
    // A bar from the block's foot to the grip's heel closes the tall trigger opening; a chunky orange trigger
    strutBox(b, 'root', 'plastic', Gy, -0.1, -0.083, 0.026, -0.099, 0.026, 0.01);
    b.add('trigger', 'paint', 'slabOrange', K.box(0.009, 0.026, 0.011, 0.002), [0, -0.006, 0.0]);

    // The upper (moves back on a shot): near-black, chamfered top edges front and back, a groove along the top with a slider tab,
    // an orange strip along its underside over the opening, a switch at the back
    b.add('slide', 'steel', Dk, K.profile([[0.046, 0.006], [0.046, 0.05], [0.04, 0.056], [FZ + 0.007, 0.056], [FZ, 0.049], [FZ, 0.006]], 0.034, 0.004));
    b.add('slide', 'polymer', 'polymer', K.box(0.006, 0.0012, 0.21), [0, 0.0562, -0.075], null, { noWear: true });
    b.add('slide', 'steel', 'steel', K.box(0.0045, 0.003, 0.0012), [0, 0.0565, -0.12], null, { noWear: true });
    b.add('slide', 'steel', 'steel', K.box(0.008, 0.004, 0.01, 0.001), [0, 0.0575, 0.012]);
    b.add('slide', 'paint', 'slabOrange', K.box(0.03, 0.003, 0.088), [0, 0.0055, -0.046]);
    [1, -1].forEach(function (s) {
      for (var k = 0; k < 3; k++) b.add('slide', 'steel', 'slabMid', K.box(0.0012, 0.026, 0.0045, 0.0005), [s * 0.0172, 0.031, -0.12 + k * 0.011], [0.45, 0, 0]);
      b.add('slide', 'polymer', 'polymer', K.box(0.001, 0.0008, 0.22), [s * 0.0171, 0.047, -0.08], null, { noWear: true });
      b.add('slide', 'polymer', 'polymer', K.box(0.001, 0.008, 0.024, 0.002), [s * 0.0171, 0.032, -0.03], null, { noWear: true });   // switch slot
      b.add('slide', 'paint', 'slabOrange', K.box(0.002, 0.005, 0.006, 0.001), [s * 0.0176, 0.032, -0.036]);                     // switch
    });
    b.add('slide', 'polymer', 'polymer', K.box(0.002, 0.014, 0.03), [0.0163, 0.034, 0.014], null, { noWear: true }); // ejection port
    // Front window: a dark square recess, an orange glowing grille, the bore in the middle
    b.add('slide', 'polymer', 'polymer', K.box(0.026, 0.034, 0.003, 0.002), [0, 0.031, FZ], null, { noWear: true });
    for (i = 0; i < 6; i++) b.add('slide', 'ember', 'slabGlow', K.box(0.003, 0.028, 0.0012), [-0.0095 + i * 0.0038, 0.031, FZ - 0.0012], null, { noWear: true });
    b.add('slide', 'steel', Dk, K.cyl(0.0068, 0.003, 12), [0, Y, FZ - 0.0018]);
    b.add('slide', 'polymer', 'polymer', K.cyl(0.0044, 0.003, 10), [0, Y, FZ - 0.0025], null, { noWear: true });
    // Sights: a notch at the back, a post with an orange dot at the front (line 0.06)
    [1, -1].forEach(function (s) { b.add('slide', 'steel', Dk, K.box(0.0065, 0.008, 0.008, 0.001), [s * 0.0068, 0.058, 0.036]); });
    b.add('slide', 'steel', Dk, K.box(0.004, 0.006, 0.008, 0.001), [0, 0.058, FZ + 0.017]);
    b.add('slide', 'ember', 'slabGlow', K.box(0.0022, 0.0022, 0.0022), [0, 0.059, FZ + 0.0125], null, { noWear: true });
    return finish(b, 'simplePistol-D');
  }

  function addD(M, opt, make, grip) {
    var mk = M.make, gr = M.grip;
    M.options.D = opt;
    M.make = function (id) { return id === 'D' ? make() : mk(id); };
    M.grip = function (id) { return id === 'D' ? grip() : gr(id); };
  }
  addD(RifleModel, { name: 'D. Red Lance', note: 'From Laurent\'s red and black rifle picture: a long red bar out front carrying the bore (dark at the muzzle, bright toward the body) with white diamond pips in groups of one to four, a black layered body with a top deck sloping onto the bar, a tapered wedge with white tally marks, a red loop in front of the trigger, an open triangle skeleton stock with crossed struts. Still the bolt action loaded through the top.' },
    lance, function () { var L = PirateKit.leftHand(0.034, 0.017, -0.36); L.elbow = [-0.42, -0.3, 0.05]; return { right: P9Model.grip().right, left: L }; });
  addD(SimplePistolModel, { name: 'D. Slab', note: 'From Laurent\'s boxy pistol picture: a long flat near-black upper with a top groove, a slider tab and three raised slashes, a square front window with a glowing orange grille, a stippled grey lower block with a glowing triangle and an LED, a long grey front block that holds the Clip (the reload loads it there) and reaches down past a tall trigger opening, a bar from its foot to the grip\'s heel, a chunky orange trigger, an orange strip under the upper, an orange cap at the grip\'s heel.' },
    slab, function () { return P9Model.grip(); });
  // ======================================================== Ironwood R: look C in the Red Lance colours
  // 2026-11-29 (Laurent: "Keep the Ironwood the old model but with the new colours"): look C's shape, pivots and hands, painted
  // as look D: a red handguard and forend with white diamond pips in groups of 1 to 4 (the front, as D's red bar), a black
  // receiver, barrel, rail, wrist and stock, red safety, lever and bolt knob, white tally marks on the lower block, no glowing line.
  // No options entry: the base of XR (variation-x.js, Variation X detail on it), which the game shows.
  function redC() {
    var g = NewWeaponsC.rifle({ body: 'spearBlack', guard: 'spearRed', guardKind: 'paint', forend: 'spearRed', forendKind: 'paint', stock: 'spearBlack', stockKind: 'steel', accent: 'spearRed' });
    NewWeapons.repaint(g, { rifleGlow: null }); // no glowing line on the handguard: the pips are the marks there
    NewWeapons.graft(g, function (b) {
      var groups = [[[0, 0]], [[-1, 0], [1, 0]], [[0, 1], [-1, -0.6], [1, -0.6]], [[0, 1.2], [-1, 0], [1, 0], [0, -1.2]]], D = 0.0024;
      groups.forEach(function (gr, gi) {
        gr.forEach(function (p) {
          [1, -1].forEach(function (s) { b.add('root', 'paint', 'lysWhite', K.box(0.001, D, D), [s * 0.0186, 0.03 + p[1] * 0.0033, -0.49 + gi * 0.07 + p[0] * 0.0036], [PI / 4, 0, 0], { noWear: true }); });
        });
      });
      [1, -1].forEach(function (s) {
        b.add('root', 'paint', 'lysWhite', K.box(0.001, 0.0016, 0.05), [s * 0.0166, 0.0, -0.115], null, { noWear: true });
        for (var t = 0; t < 4; t++) b.add('root', 'paint', 'lysWhite', K.box(0.001, 0.011, 0.0022), [s * 0.0166, 0.0, -0.13 + t * 0.01], null, { noWear: true });
      });
    });
    g.name = 'rifle-R'; return g;
  }
  (function () {
    var M = RifleModel, mk = M.make, gr = M.grip;
    M.make = function (id) { return id === 'R' ? redC() : mk(id); };
    M.grip = function (id) { return gr(id === 'R' ? 'C' : id); };
  })();
  return { lance: lance, slab: slab, redC: redC };
})();
