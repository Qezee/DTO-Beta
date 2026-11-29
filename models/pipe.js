// Pipe (config id 'pipe', melee; Laurent 2026-11-28: "The Pipe becomes a melee weapon, like the crowbar but without the
// special uses of the crowbar to open doors"). The look is the Pipe item's picked look B (Salvaged, item-models.js upgradeB):
// a rusty pipe, a bolted flange at one end, a torn end at the other, a rag wrap. Same sizes (56 cm, radius 2.5 cm).
//   B. Salvaged: the item look, stood up in the hand: the torn end down, the rag wrap under the hand, the flange up (the end that hits).
//
// PipeModel.make(id) -> THREE.Group, real size (1 unit = 1 m). Built upright like the game's melee weapons: the grip,
// where the right hand closes, is at the origin; the flange is up (+y).
// PipeModel.grip(id) -> { right, left: null } (held in the right hand, like the game's melee weapons)
var PipeModel = (function () {
  var K = WeaponKit, PI = Math.PI;
  var OPTIONS = {
    B: { name: 'B. Salvaged', note: 'The Pipe item\'s look: rusty pipe, bolted flange at the top, torn end at the bottom, a rag wrap under the hand.' }
  };
  var UP = [PI / 2, 0, 0];   // turn a K.cyl (along z) to stand up along y
  var PR = 0.025, PL = 0.56; // m: radius and length (the item's)
  var BOTTOM = -0.18, TOP = BOTTOM + PL; // the hand on the rag wrap, 18 cm from the torn end (where the item's rag sits)

  function optionB() {
    var b = K.builder(), mid = (BOTTOM + TOP) / 2;
    b.add('root', 'rusty', 'scrap', K.cyl(PR, PL, 10), [0, mid, 0], UP);
    b.add('root', 'rusty', 'scrap', K.cyl(0.048, 0.012, 10), [0, TOP, 0], UP); // the flange
    for (var k = 0; k < 6; k++) { var a = k * PI / 3; b.add('root', 'steel', 'steel', K.cyl(0.005, 0.02, 6), [Math.cos(a) * 0.036, TOP, Math.sin(a) * 0.036], UP); } // its bolts
    b.add('root', 'mangled', 'scrap', K.cyl(PR * 1.02, 0.03, 10, PR * 0.7), [0.004, BOTTOM - 0.01, 0.003], [PI / 2 + 0.2, 0, 0.3]); // the torn end
    b.add('root', 'cloth', 'shivRag', K.cyl(PR * 1.12, 0.04, 9), [0, -0.015, 0], [PI / 2, 0.2, 0], { noWear: true }); // the rag wrap
    b.pivot('head', 'root', [0, TOP, 0]);
    return b.build('pipe-B');
  }

  // Right hand round the pipe (the Hammer's finger rows, opened out for the thicker pipe)
  var RIGHT = {
    grip: { top: [0, 0.03, 0], down: [0, -1, 0], hx: 0.027, hf: 0.027, r: 0.025 },
    rows: [-0.012, -0.031, -0.05, -0.067], side: 'right', knuckleBack: 0.036, palm: [-0.95, 0, -0.2],
    thumb: [[-0.014, 0.03, 0.03], [-0.034, 0.022, -0.004], [-0.016, 0.016, -0.034]], thumbUp: [-0.3, 1, 0],
    elbow: [0.1, -0.14, 0.36]
  };
  function gripSpec() { return { right: RIGHT, left: null }; }
  return { make: function () { return optionB(); }, grip: gripSpec, options: OPTIONS };
})();
