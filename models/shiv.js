// Shiv (config id 'shiv', melee): three look options for Laurent to pick from (3D Assets, Round 39, 2026-11-11).
// Laurent: "a piece of mangled metal that's in the shape of a knife/point". Shapes are Claude's proposals within that;
// the wrap colours (shivRag, shivTape) are placeholders in CONFIG.weaponModels.colours.
//
// ShivModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m). Built upright like the game's melee
// weapons (the box Shiv): the grip, where the right hand closes, is at the origin; the point is up (+y); the flat
// of the blade faces the player (+z / -z) and its width runs across x.
// Named pivots (userData.parts): tip (empty: the point, for effects)
// ShivModel.grip(id) -> { right, left: null, reverseLeft (the off-hand reverse grip) } (held in the right hand, like the game's melee weapons)
var ShivModel = (function () {
  var K = WeaponKit, PI = Math.PI;
  var OPTIONS = {
    A: { name: 'A. Bent strip', note: 'Picked (R158). A torn strip of scrap steel, ground to a point and bent a little part way up, its edges ragged. The bottom of the strip is folded over on itself to make a thicker bare-metal handle.' },
    B: { name: 'B. Rag wrapped', note: 'A wide jagged shard torn from a plate, twisted along its length, with a dirty rag wound round the bottom as the handle and a loose end hanging off it.' },
    C: { name: 'C. Taped spike', note: 'A long narrow spike of mangled metal with a kink near the point, the bottom bound in grey tape with a twist of wire under the blade.' }
  };
  var TURN = [0, PI / 2, 0]; // a K.profile outline (drawn as [x, y]) turned so it lies flat in the x-y plane, thickness along z

  // A flat jagged piece: pts are [x, y] round the outline (counter-clockwise seen from +z), t = thickness
  function plate(b, pivot, kind, colour, pts, t, pos, rot) {
    var g = K.profile(pts, t, Math.min(0.0008, t / 3)); // profile reads [z, y]: turned a quarter about y, z becomes x
    g.rotateY(TURN[1]);
    b.add(pivot, kind, colour, g, pos || [0, 0, 0], rot); // rot x bends forward (-) or back, y twists along the length, z leans
  }
  // Wraps round the handle: rough bands, each turned a little so they read as wound by hand
  function wraps(b, kind, colour, y0, y1, n, w, d, rand) {
    var h = (y1 - y0) / n;
    for (var i = 0; i < n; i++) {
      var y = y0 + h * (i + 0.5), j = rand(i);
      b.add('root', kind, colour, K.box(w + j * 0.003, h * 1.25, d + j * 0.002, 0.002), [0, y, 0], [j * 0.12, 0, (j - 0.5) * 0.18]);
    }
  }
  function jitter(i) { var x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); }

  // ---- A. Bent strip ----
  function optionA() {
    var b = K.builder(), M = 'mangled', S = 'steel';
    b.pivot('tip', 'root', [0.004, 0.252, -0.012]);
    // Folded handle: two layers of the strip with a ragged rolled edge
    plate(b, 'root', M, S, [[-0.013, -0.095], [0.012, -0.093], [0.014, -0.06], [0.012, -0.02], [0.013, 0.03], [-0.012, 0.03], [-0.014, -0.01], [-0.012, -0.05]], 0.006, [0, 0, 0.003]);
    plate(b, 'root', M, S, [[-0.012, -0.09], [0.011, -0.095], [0.013, -0.04], [0.012, 0.022], [-0.013, 0.025], [-0.012, -0.03]], 0.006, [0, 0, -0.003], [0, 0, 0.03]);
    b.add('root', M, S, K.cyl(0.0045, 0.12, 6), [0.0135, -0.033, 0], [PI / 2, 0, 0]);             // the rolled fold on one side
    // Lower blade: torn edges, a notch where it ripped
    plate(b, 'root', M, S, [[-0.014, 0.028], [0.013, 0.028], [0.016, 0.06], [0.011, 0.075], [0.015, 0.1], [0.012, 0.135], [-0.01, 0.135], [-0.013, 0.11], [-0.009, 0.098], [-0.015, 0.07]], 0.004);
    // Upper blade: bent forward and twisted a little, ground to a point (the edge wear shows the grind)
    b.pivot('upper', 'root', [0, 0.132, 0]);
    plate(b, 'upper', M, S, [[-0.0105, -0.004], [0.012, -0.004], [0.01, 0.03], [0.012, 0.055], [0.0075, 0.085], [0.004, 0.12], [-0.002, 0.098], [-0.007, 0.06], [-0.011, 0.032]], 0.0035, [0, 0, 0], [-0.16, 0.18, 0.04]);
    return b.build('shiv-A');
  }

  // ---- B. Rag wrapped ----
  function optionB() {
    var b = K.builder(), M = 'mangled', S = 'steel';
    b.pivot('tip', 'root', [-0.004, 0.245, 0.006]);
    plate(b, 'root', M, S, [[-0.012, -0.09], [0.012, -0.09], [0.013, 0.03], [-0.013, 0.03]], 0.004);  // tang under the rag
    wraps(b, 'cloth', 'shivRag', -0.092, 0.026, 7, 0.03, 0.02, jitter);
    b.add('root', 'cloth', 'shivRag', K.box(0.012, 0.05, 0.003, 0.001), [0.017, -0.105, 0.006], [0.15, 0.3, 0.35]); // loose end
    // Wide shard in three twisted pieces
    plate(b, 'root', M, S, [[-0.029, 0.022], [0.0247, 0.022], [0.0319, 0.05], [0.0232, 0.072], [0.0275, 0.095], [-0.0203, 0.095], [-0.0261, 0.075], [-0.0319, 0.05]], 0.0035, [0, 0, 0], [0, -0.1, 0]);
    plate(b, 'root', M, S, [[-0.0232, 0.092], [0.0275, 0.092], [0.0217, 0.125], [0.0232, 0.15], [0.013, 0.165], [-0.0174, 0.165], [-0.0203, 0.135]], 0.0035, [0, 0, 0.001], [0, 0.08, 0]);
    plate(b, 'root', M, S, [[-0.0174, 0.162], [0.0145, 0.162], [0.0116, 0.19], [0.0058, 0.215], [-0.0043, 0.245], [-0.0087, 0.21], [-0.0159, 0.185]], 0.003, [0, 0, 0.002], [0, 0.28, 0]);
    return b.build('shiv-B');
  }

  // ---- C. Taped spike ----
  function optionC() {
    var b = K.builder(), M = 'mangled', S = 'steel';
    b.pivot('tip', 'root', [0.012, 0.268, 0]);
    plate(b, 'root', M, S, [[-0.009, -0.092], [0.009, -0.092], [0.01, 0.03], [-0.01, 0.03]], 0.006);
    wraps(b, 'polymer', 'shivTape', -0.094, 0.022, 5, 0.026, 0.017, function (i) { return jitter(i + 7) * 0.5; });
    // Wire twist under the blade
    b.add('root', 'steel', 'steel', new THREE.TorusGeometry(0.014, 0.0014, 4, 10).toNonIndexed(), [0, 0.026, 0], [PI / 2, 0, 0]);
    b.add('root', 'steel', 'steel', new THREE.TorusGeometry(0.0135, 0.0014, 4, 10).toNonIndexed(), [0, 0.031, 0], [PI / 2 + 0.15, 0, 0]);
    // Long narrow spike, kinked near the point
    plate(b, 'root', M, S, [[-0.011, 0.02], [0.01, 0.02], [0.009, 0.07], [0.011, 0.1], [0.007, 0.13], [0.008, 0.17], [-0.007, 0.17], [-0.009, 0.12], [-0.008, 0.08], [-0.012, 0.05]], 0.0045);
    b.pivot('kink', 'root', [0, 0.168, 0]);
    plate(b, 'kink', M, S, [[-0.0075, -0.003], [0.008, -0.003], [0.006, 0.04], [0.003, 0.07], [0.0005, 0.1], [-0.003, 0.06], [-0.006, 0.03]], 0.004, [0, 0, 0], [0.05, 0.1, -0.12]);
    return b.build('shiv-C');
  }

  // Right hand on the upright grip (the Hammer's hold, sized to the thinner handle)
  var RIGHT = {
    grip: { top: [0, 0.02, 0], down: [0, -1, 0], hx: 0.015, hf: 0.011, r: 0.006 },
    rows: [-0.018, -0.036, -0.054, -0.07], side: 'right', knuckleBack: 0.026, palm: [-0.95, 0, -0.2],
    thumb: [[-0.012, 0.02, 0.018], [-0.026, 0.014, -0.004], [-0.012, 0.01, -0.022]], thumbUp: [-0.3, 1, 0],
    elbow: [0.1, -0.14, 0.36]
  };
  // 2026-11-12: the off-hand Shiv (left hand, reverse grip: index by the pommel, the blade out past the little finger).
  // The right hand's hold mirrored top to bottom about the middle of the hand (y -> -0.048 - y), which is a left hand.
  var REVERSE_LEFT = {
    grip: { top: [0, -0.068, 0], down: [0, 1, 0], hx: 0.015, hf: 0.011, r: 0.006 },
    rows: [0.018, 0.036, 0.054, 0.07], side: 'left', knuckleBack: 0.026, palm: [-0.95, 0, -0.2], knuckleSide: 1, walk: 1,
    thumb: [[-0.012, -0.068, 0.018], [-0.026, -0.062, -0.004], [-0.012, -0.058, -0.022]], thumbUp: [-0.3, -1, 0],
    elbow: [0.1, 0.092, 0.36]
  };
  function grip() { return { right: RIGHT, left: null, reverseLeft: REVERSE_LEFT }; }
  var made = { A: optionA, B: optionB, C: optionC };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
