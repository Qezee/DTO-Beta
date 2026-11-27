// Hammer (config id 'hammer', melee): three look options for Laurent to pick from (3D Assets, Round 38, 2026-11-10).
// Laurent: "industrial pragmatism style", branded "LysCo" in white corporate font. Shapes and colours are
// Claude's proposals (LysCo set placeholders in CONFIG.weaponModels.colours).
//
// HammerModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m). Built upright like the game's melee
// weapons: the grip (where the right hand closes) is at the origin, the head points up (+y), the striking face -z.
// Named pivots (userData.parts): head (the head and its marks; Animation or effects can use its position)
// HammerModel.grip(id) -> { right, left: null } (held in the right hand, like the game's melee weapons)
var HammerModel = (function () {
  var K = WeaponKit, LK = LysKit, PI = Math.PI, UP = [PI / 2, 0, 0]; // turns a z cylinder upright (its rTop end up)
  var OPTIONS = {
    A: { name: 'A. Sledge', note: 'Picked (R154). A plain eight-sided steel sledge head with chamfered faces and a slate LysCo band; a safety orange handle with a steel guard under the head and a black rubber grip.' },
    B: { name: 'B. Breaker', note: 'A square demolition head: a wide flat striking face in front, a splitting wedge behind, an orange band with LysCo; a square slate steel handle with a welded collar and a ribbed grip, LysCo along the handle.' },
    C: { name: 'C. Maul', note: 'A safety orange head body with bolted-on steel striking plates at both ends (replaceable), LysCo on each side; a round steel handle with strap plates under the head and a flared rubber grip.' }
  };
  var HEAD_Y = 0.46;
  function oct(a, len, aTop) { return K.cyl(a / Math.cos(PI / 8), len, 8, (aTop === undefined ? a : aTop) / Math.cos(PI / 8)); }
  var OCT = [0, 0, PI / 8];

  // ---- A. Sledge ----
  function optionA() {
    var b = K.builder(), a = 0.042;
    b.pivot('head', 'root', [0, HEAD_Y, 0]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.0185, 0.2, 10), [0, -0.05, 0], UP);
    b.add('root', 'polymer', 'polymer', K.cyl(0.022, 0.016, 10, 0.0185), [0, -0.158, 0], UP);      // flared end
    b.add('root', 'paint', 'lysSafety', K.cyl(0.015, 0.39, 10), [0, 0.245, 0], UP);
    b.add('root', 'steel', 'steel', K.cyl(0.0185, 0.05, 10, 0.017), [0, 0.405, 0], UP);           // overstrike guard
    b.add('head', 'steel', 'steel', oct(a, 0.13), [0, 0, 0], OCT);
    b.add('head', 'steel', 'steel', oct(a, 0.016, a * 0.82), [0, 0, -0.073], OCT);                // chamfered faces
    b.add('head', 'steel', 'steel', oct(a * 0.82, 0.016, a), [0, 0, 0.073], OCT);
    b.add('head', 'paint', 'lysBody', oct(a + 0.0008, 0.07), [0, 0, 0], OCT, { noWear: true });
    [1, -1].forEach(function (s) { LK.mark(b, 'head', s, a + 0.0008, 0, 0, 0.017); });
    return b.build('hammer-A');
  }

  // ---- B. Breaker ----
  function optionB() {
    var b = K.builder(), i;
    b.pivot('head', 'root', [0, HEAD_Y, 0]);
    b.add('root', 'paint', 'lysBody', K.box(0.027, 0.47, 0.027, 0.003), [0, 0.19, 0]);
    b.add('root', 'polymer', 'polymer', K.box(0.033, 0.2, 0.033, 0.006), [0, -0.05, 0]);
    for (i = 0; i < 5; i++) b.add('root', 'polymer', 'polymer', K.box(0.036, 0.008, 0.036, 0.003), [0, -0.12 + i * 0.035, 0]); // grip ribs
    b.add('root', 'steel', 'steel', K.box(0.036, 0.012, 0.036, 0.002), [0, -0.156, 0]);           // end plate
    b.add('root', 'steel', 'steel', K.box(0.038, 0.03, 0.038, 0.003), [0, 0.405, 0]);             // welded collar
    b.add('root', 'rusty', 'soot', K.box(0.04, 0.005, 0.04, 0.001), [0, 0.39, 0]);                // weld seam
    LK.mark(b, 'root', 1, 0.0135, 0.25, 0, 0.018, PI / 2);
    LK.mark(b, 'root', -1, 0.0135, 0.25, 0, 0.018, -PI / 2);
    // Head: block, wide striking face forward, wedge behind
    b.add('head', 'steel', 'steel', K.box(0.056, 0.07, 0.12, 0.004), [0, 0, -0.01]);
    b.add('head', 'steel', 'steel', K.box(0.068, 0.084, 0.028, 0.005), [0, 0, -0.084]);
    b.add('head', 'steel', 'steel', K.profile([[0.13, 0.004], [0.05, 0.035], [0.05, -0.035], [0.13, -0.004]], 0.05, 0.002), [0, 0, 0]);
    b.add('head', 'paint', 'lysSafety', K.box(0.0572, 0.0712, 0.05, 0.001), [0, 0, -0.01], null, { noWear: true });
    [1, -1].forEach(function (s) { LK.mark(b, 'head', s, 0.0286, 0, -0.01, 0.013, 0, true); }); // orange plate: all-white logo
    return b.build('hammer-B');
  }

  // ---- C. Maul ----
  function optionC() {
    var b = K.builder();
    b.pivot('head', 'root', [0, HEAD_Y, 0]);
    b.add('root', 'polymer', 'polymer', K.cyl(0.02, 0.21, 10, 0.0175), [0, -0.055, 0], UP);
    b.add('root', 'polymer', 'polymer', K.cyl(0.025, 0.02, 10, 0.02), [0, -0.165, 0], UP);
    b.add('root', 'steel', 'steel', K.cyl(0.0155, 0.42, 10), [0, 0.24, 0], UP);
    [1, -1].forEach(function (s) {                                                                // strap plates under the head
      b.add('root', 'steel', 'steel', K.box(0.004, 0.09, 0.026, 0.001), [s * 0.0175, 0.385, 0]);
      b.add('root', 'steel', 'steel', K.cyl(0.0035, 0.004, 6), [s * 0.0198, 0.36, 0], [0, PI / 2, 0]);
    });
    b.add('head', 'paint', 'lysSafety', K.box(0.064, 0.08, 0.13, 0.004), [0, 0, 0]);
    [1, -1].forEach(function (s) {
      b.add('head', 'steel', 'steel', K.box(0.082, 0.094, 0.022, 0.004), [0, 0, s * 0.076]);     // bolt-on striking plates
      [[0.028, 0.034], [-0.028, 0.034], [0.028, -0.034], [-0.028, -0.034]].forEach(function (q) {
        b.add('head', 'steel', 'soot', K.cyl(0.0042, 0.004, 6), [q[0], q[1], s * 0.0885]);
      });
      LK.mark(b, 'head', s, 0.032, 0, 0, 0.019, 0, true); // orange head: all-white logo
    });
    return b.build('hammer-C');
  }

  // Right hand on the upright grip: thumb wraps over the index on the left, the arm runs down and back
  var RIGHT = {
    grip: { top: [0, 0.03, 0], down: [0, -1, 0], hx: 0.019, hf: 0.019, r: 0.015 },
    rows: [-0.012, -0.031, -0.05, -0.067], side: 'right', knuckleBack: 0.03, palm: [-0.95, 0, -0.2],
    thumb: [[-0.012, 0.03, 0.022], [-0.03, 0.022, -0.004], [-0.014, 0.016, -0.028]], thumbUp: [-0.3, 1, 0],
    elbow: [0.1, -0.14, 0.36]
  };
  function grip() { return { right: RIGHT, left: null }; }
  var made = { A: optionA, B: optionB, C: optionC };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: grip, options: OPTIONS };
})();
