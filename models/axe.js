// Axe (config id 'axe', melee): three look options for Laurent to pick from (3D Assets, Round 40, 2026-11-11).
// Laurent: "an ordinary fireman's axe". Shapes are Claude's proposals within that; colours are placeholders in
// CONFIG.weaponModels.colours (axeRed, axeWood, axeYellow).
//
// AxeModel.make('A' | 'B' | 'C') -> THREE.Group, real size (1 unit = 1 m). Built upright like the game's melee
// weapons (the box Axe): the grip, where the right hand closes, is at the origin; the head is up (+y) at HEAD_Y;
// the cutting edge faces -z, the pick or flat poll +z.
// Named pivots (userData.parts): head (the head; Animation or effects can use its position)
// AxeModel.grip(id) -> { right, left: null } (held in the right hand, like the game's melee weapons)
var AxeModel = (function () {
  var K = WeaponKit, PI = Math.PI, UP = [PI / 2, 0, 0];
  var OPTIONS = {
    A: { name: 'A. Pick head', note: 'The classic fire axe: a red painted head with a bare steel edge and a pick spike behind, on a worn black polymer handle with a slight swell at the end.' },
    B: { name: 'B. Flat head', note: 'Picked (R160). A red head with a flat striking poll behind instead of the pick, on a yellow fibreglass handle with a black rubber grip.' },
    C: { name: 'C. All red', note: 'Pick head and handle both painted red (the paint worn through on the edges), a bare steel edge and pick tip, a black rubber grip.' }
  };
  var HEAD_Y = 0.39;

  // Handle: an oval (deeper front to back), from y0 to y1, with an optional swell at the bottom
  function handle(b, kind, colour, y0, y1, swell) {
    var len = y1 - y0;
    b.add('root', kind, colour, K.cyl(0.016, len, 8, 0.0145), [0, (y0 + y1) / 2, 0], UP, { scale: [1, 1.3, 1] });
    if (swell) b.add('root', kind, colour, K.cyl(0.0195, 0.03, 8, 0.016), [0, y0 + 0.012, 0], UP, { scale: [1, 1.3, 1] });
  }
  function grip(b, y0, y1) { // black rubber sleeve with a flared end
    b.add('root', 'polymer', 'polymer', K.cyl(0.0185, y1 - y0, 8), [0, (y0 + y1) / 2, 0], UP, { scale: [1, 1.25, 1] });
    b.add('root', 'polymer', 'polymer', K.cyl(0.022, 0.016, 8, 0.0185), [0, y0 - 0.006, 0], UP, { scale: [1, 1.25, 1] });
  }
  // Head in the 'head' pivot (y relative to HEAD_Y): eye round the handle, a cheek widening to the edge, steel edge strip,
  // then 'pick' (spike) or 'poll' (flat striking face) behind. paint = [kind, colour] of the head body
  function head(b, paint, back) {
    var P = paint[0], C = paint[1];
    b.add('head', P, C, K.box(0.03, 0.075, 0.05, 0.004), [0, 0.0, 0.0]);                                         // eye
    b.add('head', P, C, K.profile([[-0.02, 0.03], [-0.02, -0.03], [-0.125, -0.07], [-0.125, 0.052]], 0.016, 0.002)); // cheek
    b.add('head', 'steel', 'steel', K.profile([[-0.124, 0.054], [-0.124, -0.072], [-0.148, -0.078], [-0.152, -0.01], [-0.148, 0.06]], 0.008, 0.0015)); // edge (curved)
    if (back === 'pick') {
      b.add('head', P, C, K.profile([[0.02, 0.026], [0.02, -0.022], [0.1, -0.008], [0.1, 0.014]], 0.018, 0.002));
      b.add('head', 'steel', 'steel', K.profile([[0.099, 0.014], [0.099, -0.008], [0.16, -0.026], [0.17, -0.03], [0.158, -0.018]], 0.012, 0.0015)); // pick tip, curving down
    } else {
      b.add('head', P, C, K.profile([[0.02, 0.03], [0.02, -0.03], [0.06, -0.026], [0.06, 0.026]], 0.024, 0.002));
      b.add('head', 'steel', 'steel', K.box(0.03, 0.058, 0.012, 0.002), [0, 0, 0.064]);                         // flat poll face
    }
    b.add('head', 'steel', 'steel', K.box(0.012, 0.004, 0.006, 0.001), [0, 0.038, 0.0]);                          // wedge in the top of the eye
  }

  // ---- A. Pick head (red head, black polymer handle; was wood until 2026-11-17) ----
  function optionA() {
    var b = K.builder();
    b.pivot('head', 'root', [0, HEAD_Y, 0]);
    handle(b, 'polymer', 'black', -0.17, 0.43, true); // 2026-11-17: no wood (was a varnished wooden handle)
    head(b, ['paint', 'axeRed'], 'pick');
    return b.build('axe-A');
  }
  // ---- B. Flat head (red head, yellow fibreglass handle, rubber grip) ----
  function optionB() {
    var b = K.builder();
    b.pivot('head', 'root', [0, HEAD_Y, 0]);
    handle(b, 'plastic', 'axeYellow', -0.06, 0.43);
    grip(b, -0.16, 0.035);
    head(b, ['paint', 'axeRed'], 'poll');
    return b.build('axe-B');
  }
  // ---- C. All red (red head and handle, rubber grip) ----
  function optionC() {
    var b = K.builder();
    b.pivot('head', 'root', [0, HEAD_Y, 0]);
    handle(b, 'paint', 'axeRed', -0.06, 0.43);
    grip(b, -0.16, 0.035);
    head(b, ['paint', 'axeRed'], 'pick');
    return b.build('axe-C');
  }

  // Right hand on the upright handle (the Hammer's hold, sized to the oval handle)
  var RIGHT = {
    grip: { top: [0, 0.03, 0], down: [0, -1, 0], hx: 0.017, hf: 0.021, r: 0.012 },
    rows: [-0.012, -0.031, -0.05, -0.067], side: 'right', knuckleBack: 0.03, palm: [-0.95, 0, -0.2],
    thumb: [[-0.012, 0.03, 0.022], [-0.03, 0.022, -0.004], [-0.014, 0.016, -0.028]], thumbUp: [-0.3, 1, 0],
    elbow: [0.1, -0.14, 0.36]
  };
  function gripSpec() { return { right: RIGHT, left: null }; }
  var made = { A: optionA, B: optionB, C: optionC };
  return { make: function (id) { return (made[id] || optionA)(); }, grip: gripSpec, options: OPTIONS };
})();
