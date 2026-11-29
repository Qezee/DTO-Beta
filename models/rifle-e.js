// Ironwood E, Marksman (3D Assets, 2026-11-29): from Laurent's picture of a worn grey steel rifle with a red-brown handguard,
// without the picture's fabric wraps [FIXED: Laurent]. Code model. Viewer only until Laurent picks.
// Shape [CLAUDE, from the picture]: a long worn grey receiver with side plates, screws and a top rail running forward over the
// handguard; a handguard of two stacked red-brown slabs (painted: nothing in the game is wood) with a steel strip between;
// a short barrel out front with a rod above and below it, into a big blocky muzzle brake with slatted vents; a fixed box under
// the receiver ahead of the guard (not a magazine: the Ironwood loads a round at a time, through the top port); a red-brown
// pistol grip; an open steel skeleton stock with a tall butt plate. The picture's scope is left out (scopes are Sight attachments).
// Same layout as look C, so the bolt, its hand, the reload and the aim work unchanged: bore y 0.035, sight line 0.078, top
// loading port at [0, 0.058, -0.04], bolt pivot [0, 0.035, 0.005]. Muzzle z -0.82. Pivots: slide, shell, stock, trigger, muzzle.
// Load after new-weapons-c.js and before variation-x.js.
var RifleE = (function () {
  var K = WeaponKit, PI = Math.PI, SIDE = [0, PI / 2, 0];
  var GRIP = [[0.040, 0.0], [-0.010, 0.0], [-0.008, -0.014], [0.022, -0.106], [0.072, -0.103], [0.044, 0.0]];
  var TRIG = [[0.004, 0.0], [0.0, -0.012], [0.003, -0.022], [0.007, -0.022], [0.005, -0.012], [0.008, 0.0]];
  var St = 'ironSteel', Dk = 'ironDark', Rd = 'ironRed';
  function strut(b, pv, kind, col, z1, y1, z2, y2, w, t) {
    var dz = z2 - z1, dy = y2 - y1, L = Math.sqrt(dz * dz + dy * dy);
    b.add(pv, kind, col, K.box(w, t, L, 0.002), [0, (y1 + y2) / 2, (z1 + z2) / 2], [Math.atan2(-dy, dz), 0, 0]);
  }
  function screws(b, pv, x, pts) { pts.forEach(function (p) { [1, -1].forEach(function (s) { b.add(pv, 'steel', 'steel', K.cyl(0.0024, 0.0015, 6), [s * x, p[1], p[0]], SIDE, { noWear: true }); }); }); }

  function make() {
    var b = K.builder(), BY = 0.035, MUZ = -0.82, i;
    b.pivot('trigger', 'root', [0, -0.006, -0.026]);
    b.pivot('slide', 'root', [0, BY, 0.005]);
    b.pivot('shell', 'root', [0, 0.05, -0.04]);
    b.pivot('muzzle', 'root', [0, BY, MUZ]);
    b.pivot('stock', 'root', [0, 0, 0]);

    // Grip (red-brown, the P-9 outline so the right hand fits), trigger, a steel guard
    b.add('root', 'paint', Rd, K.profile(GRIP, 0.03, 0.003));
    b.add('trigger', 'steel', 'steel', K.profile(TRIG, 0.006, 0.001));
    b.add('root', 'steel', St, K.box(0.012, 0.006, 0.062, 0.0018), [0, -0.036, -0.038]);
    b.add('root', 'steel', St, K.box(0.012, 0.03, 0.007, 0.0018), [0, -0.022, -0.07], [0.15, 0, 0]);

    // Receiver: worn grey steel, a lower part over the guard, raised side plates, panel lines, screws, the top loading port
    b.add('root', 'steel', St, K.box(0.036, 0.046, 0.24, 0.003), [0, 0.035, -0.06]);
    b.add('root', 'steel', St, K.box(0.032, 0.026, 0.17, 0.003), [0, 0.0, -0.075]);
    [1, -1].forEach(function (s) {
      b.add('root', 'steel', St, K.box(0.003, 0.026, 0.075, 0.001), [s * 0.0185, 0.032, -0.125]);
      b.add('root', 'steel', St, K.box(0.003, 0.018, 0.04, 0.001), [s * 0.0185, 0.03, 0.02]);
      b.add('root', 'polymer', 'polymer', K.box(0.001, 0.0008, 0.22), [s * 0.0181, 0.047, -0.06], null, { noWear: true });
      b.add('root', 'polymer', 'polymer', K.box(0.001, 0.0008, 0.15), [s * 0.0161, 0.009, -0.075], null, { noWear: true });
      b.add('root', 'polymer', 'polymer', K.box(0.001, 0.02, 0.0008), [s * 0.0181, 0.034, -0.075], null, { noWear: true });
    });
    screws(b, 'root', 0.0202, [[-0.15, 0.04], [-0.1, 0.022], [0.03, 0.036], [0.01, 0.024]]);
    screws(b, 'root', 0.0165, [[-0.03, 0.0], [-0.14, 0.0]]);
    b.add('root', 'polymer', 'polymer', K.box(0.016, 0.0015, 0.05), [0, 0.0583, -0.04], null, { noWear: true });          // loading port
    b.add('root', 'polymer', 'polymer', K.box(0.0015, 0.016, 0.04), [0.0185, 0.04, -0.01], null, { noWear: true });       // bolt slot (right)
    b.add('root', 'paint', 'flareOrange', K.box(0.004, 0.006, 0.01, 0.001), [0.0195, 0.012, -0.12]);                   // safety
    // A fixed box under the receiver ahead of the guard (no magazine: loaded through the top)
    b.add('root', 'steel', St, K.box(0.03, 0.04, 0.07, 0.003), [0, -0.032, -0.125]);
    [1, -1].forEach(function (s) { for (i = 0; i < 2; i++) b.add('root', 'polymer', 'polymer', K.box(0.001, 0.03, 0.0008), [s * 0.0151, -0.032, -0.105 - i * 0.04], null, { noWear: true }); });
    b.add('root', 'steel', Dk, K.box(0.032, 0.005, 0.074, 0.001), [0, -0.054, -0.125]);

    // Bolt (look C's, so the right hand works it the same): steel, a red-brown knob on the handle
    b.add('slide', 'steel', 'steel', K.cyl(0.0105, 0.13, 10), [0, 0, -0.03]);
    b.add('slide', 'steel', 'steel', K.cyl(0.012, 0.012, 10), [0, 0, 0.035]);
    b.add('slide', 'steel', 'steel', K.box(0.03, 0.006, 0.006, 0.001), [0.03, 0.005, 0], [0, 0, -0.35]);
    b.add('slide', 'paint', Rd, K.cyl(0.0065, 0.012, 8), [0.045, -0.001, 0]);

    // Top rail: from in front of the port forward over the handguard, teeth on top
    b.add('root', 'steel', St, K.box(0.02, 0.008, 0.29, 0.001), [0, 0.062, -0.215]);
    for (i = 0; i < 12; i++) b.add('root', 'steel', Dk, K.box(0.022, 0.0025, 0.007), [0, 0.0665, -0.085 - i * 0.022]);

    // Handguard: two stacked red-brown slabs, a steel strip between, a steel collar behind and a steel cap in front
    b.add('root', 'paint', Rd, K.box(0.04, 0.024, 0.38, 0.003), [0, 0.046, -0.37]);
    b.add('root', 'paint', Rd, K.box(0.04, 0.026, 0.38, 0.003), [0, 0.017, -0.37]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', Dk, K.box(0.002, 0.004, 0.38), [s * 0.0195, 0.032, -0.37], null, { noWear: true }); });
    b.add('root', 'steel', St, K.box(0.042, 0.06, 0.012, 0.002), [0, 0.03, -0.18]);
    b.add('root', 'steel', St, K.box(0.04, 0.056, 0.014, 0.002), [0, 0.031, -0.567]);
    screws(b, 'root', 0.0212, [[-0.18, 0.05], [-0.18, 0.01], [-0.567, 0.05], [-0.567, 0.012]]);

    // Barrel with a rod above and below it, into the muzzle brake
    b.add('root', 'steel', 'steel', K.cyl(0.0085, 0.18, 10), [0, BY, -0.66]);
    b.add('root', 'steel', St, K.cyl(0.011, 0.02, 10), [0, BY, -0.585]);
    [0.024, -0.024].forEach(function (d) { b.add('root', 'steel', 'steel', K.cyl(0.0032, 0.18, 6), [0, BY + d, -0.66]); });
    // The brake: a big block, its top and bottom halves slatted, the middle cut back to show the barrel, a collar out front
    [1, -1].forEach(function (u) {
      b.add('root', 'steel', St, K.box(0.042, 0.028, 0.085, 0.004), [0, BY + u * 0.024, -0.775]);
      [1, -1].forEach(function (s) { for (var k = 0; k < 4; k++) b.add('root', 'polymer', 'polymer', K.box(0.001, 0.002, 0.03), [s * 0.0211, BY + u * (0.016 + k * 0.0055), -0.762], null, { noWear: true }); });
      b.add('root', 'polymer', 'polymer', K.box(0.012, 0.001, 0.04), [0, BY + u * 0.0381, -0.775], null, { noWear: true });
    });
    b.add('root', 'steel', St, K.box(0.03, 0.022, 0.06, 0.002), [0, BY, -0.785]);
    b.add('root', 'steel', 'steel', K.cyl(0.013, 0.018, 10), [0, BY, -0.81]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.0048, 0.003, 10), [0, BY, MUZ + 0.001], null, { noWear: true });

    // Sights (line 0.078): a notch block at the back of the receiver, a post on the brake
    b.add('root', 'steel', St, K.box(0.022, 0.012, 0.016, 0.002), [0, 0.064, 0.025]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', Dk, K.box(0.0065, 0.008, 0.008, 0.001), [s * 0.0068, 0.074, 0.025]); });
    b.add('root', 'steel', Dk, K.box(0.004, 0.012, 0.008, 0.001), [0, 0.072, -0.775]);
    [1, -1].forEach(function (s) { b.add('root', 'steel', St, K.box(0.003, 0.014, 0.012, 0.001), [s * 0.008, 0.071, -0.775]); });

    // Wrist (stays under a Stock attachment) and the skeleton stock: a top bar, a lower bar, a tall butt plate with a rubber pad
    b.add('root', 'steel', St, K.box(0.03, 0.05, 0.04, 0.003), [0, 0.028, 0.078]);
    b.add('stock', 'steel', St, K.box(0.026, 0.02, 0.29, 0.003), [0, 0.042, 0.24]);
    strut(b, 'stock', 'steel', St, 0.095, 0.006, 0.37, -0.07, 0.024, 0.014);
    b.add('stock', 'steel', St, K.box(0.034, 0.14, 0.024, 0.003), [0, -0.016, 0.385]);
    b.add('stock', 'polymer', 'polymer', K.box(0.036, 0.142, 0.012, 0.003), [0, -0.016, 0.402]);
    b.add('stock', 'steel', Dk, K.box(0.028, 0.012, 0.06, 0.002), [0, 0.056, 0.25]); // cheek rest
    screws(b, 'stock', 0.0132, [[0.12, 0.042], [0.36, 0.042], [0.36, -0.065]]);
    var t = new THREE.TorusGeometry(0.008, 0.0016, 4, 8).toNonIndexed(); t.rotateY(PI / 2); t.userData.round = true;
    b.add('stock', 'steel', 'steel', t, [0, -0.05, 0.3]);

    // Loose round for the reload (hidden until needed)
    b.add('shell', 'steel', 'brass', K.cyl(0.0048, 0.05, 8), [0, 0, 0.0]);
    b.add('shell', 'steel', 'copper', K.cyl(0.0042, 0.012, 8, 0.0015), [0, 0, -0.03]);
    var g = b.build('rifle-E'); g.userData.muzzle = g.userData.parts.muzzle; g.userData.parts.shell.visible = false; return g;
  }
  function grip() { var L = PirateKit.leftHand(0.012, 0.021, -0.33); L.elbow = [-0.42, -0.3, 0.05]; return { right: P9Model.grip().right, left: L }; }

  var M = RifleModel, mk = M.make, gr = M.grip;
  M.options.E = { name: 'E. Marksman', note: 'From Laurent\'s worn grey and red-brown rifle picture, without the fabric wraps: a long grey steel receiver with side plates and a top rail running over a handguard of two stacked red-brown slabs, a barrel with rods above and below into a big slatted muzzle brake, a fixed box under the receiver (no magazine), a red-brown grip, an open steel skeleton stock with a tall butt plate. Same bolt, top loading port and sight line as look C.' };
  M.make = function (id) { return id === 'E' ? make() : mk(id); };
  M.grip = function (id) { return id === 'E' ? grip() : gr(id); };
  return { make: make, grip: grip };
})();
